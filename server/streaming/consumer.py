"""Score transactions from Kafka via the FastAPI service.

transactions -> POST /score -> scored-transactions (+ fraud-alerts for
elevated/high risk). The API is the single scoring authority and persists
every scored transaction for the review dashboard; this consumer only
moves data.

Run from server/:  python -m streaming.consumer
"""

import json
import signal
import sys
import time

import httpx
from confluent_kafka import Consumer, Producer

from config import env

running = True


def stop(*_args):
    global running
    running = False


def main() -> None:
    consumer = Consumer({
        "bootstrap.servers": env.KAFKA_BOOTSTRAP,
        "group.id": "fraud-radar-scorer",
        "auto.offset.reset": "earliest",
    })
    consumer.subscribe([env.TOPIC_TRANSACTIONS])
    producer = Producer({"bootstrap.servers": env.KAFKA_BOOTSTRAP, "linger.ms": 5})
    client = httpx.Client(base_url=env.API_URL, timeout=10.0,
                          headers={"X-API-Key": env.INTERNAL_API_KEY})

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)

    processed = 0
    alerts = 0
    start = time.monotonic()
    print(f"consuming '{env.TOPIC_TRANSACTIONS}' -> scoring via {env.API_URL}")
    while running:
        msg = consumer.poll(0.5)
        if msg is None:
            continue
        if msg.error():
            print(f"kafka error: {msg.error()}", file=sys.stderr)
            continue

        txn = json.loads(msg.value())
        payload = {c: txn[c] for c in env.FEATURE_COLUMNS}
        payload["transaction_id"] = txn["transaction_id"]
        payload["actual_label"] = txn.get("actual_label")
        scored = None
        while running and scored is None:
            try:
                resp = client.post("/score", json=payload)
                resp.raise_for_status()
                scored = resp.json()
            except (httpx.HTTPError, httpx.TransportError) as exc:
                # Transient API outage (restart, deploy): back off and retry
                # rather than dying — Kafka holds our place either way.
                print(f"score failed for {txn['transaction_id']}: {exc}; retrying in 2s",
                      file=sys.stderr)
                time.sleep(2)
        if scored is None:
            break
        scored["actual_label"] = txn.get("actual_label")
        scored["scored_at"] = time.time()

        value = json.dumps(scored)
        producer.produce(env.TOPIC_SCORED, key=txn["transaction_id"], value=value)
        if scored["category"] != "safe":
            producer.produce(env.TOPIC_ALERTS, key=txn["transaction_id"], value=value)
            alerts += 1
        producer.poll(0)

        processed += 1
        if processed % 500 == 0:
            rate = processed / (time.monotonic() - start)
            print(f"scored {processed:,} ({rate:.0f}/s), {alerts} alerts")

    print(f"shutting down: {processed:,} scored, {alerts} alerts")
    producer.flush(10)
    consumer.close()


if __name__ == "__main__":
    main()
