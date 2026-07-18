"""Replay data/creditcard.csv into the `transactions` Kafka topic.

Each row becomes a JSON event. The ground-truth label rides along as
`actual_label` for demo/evaluation display only — the scoring path never
uses it.

Run from server/:
    python -m streaming.producer --tps 50 --limit 5000
    python -m streaming.producer --speed 600   # replay Time deltas, 600x
"""

import argparse
import csv
import json
import sys
import time

from confluent_kafka import Producer

from config import env


def iter_transactions():
    with open(env.DATASET_PATH, newline="") as f:
        for i, row in enumerate(csv.DictReader(f)):
            yield {
                "transaction_id": f"txn-{i:06d}",
                "dataset_time": float(row["Time"]),
                "actual_label": int(row["Class"]),
                **{col: float(row[col]) for col in env.FEATURE_COLUMNS},
            }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    pacing = parser.add_mutually_exclusive_group()
    pacing.add_argument("--tps", type=float, default=50.0,
                        help="fixed transactions per second (default: 50)")
    pacing.add_argument("--speed", type=float,
                        help="replay dataset Time deltas at this multiplier instead")
    parser.add_argument("--limit", type=int, help="stop after N transactions")
    parser.add_argument("--start", type=int, default=0, help="skip the first N rows")
    args = parser.parse_args()

    producer = Producer({
        "bootstrap.servers": env.KAFKA_BOOTSTRAP,
        "linger.ms": 5,
    })

    sent = 0
    prev_dataset_time = None
    start = time.monotonic()
    try:
        for txn in iter_transactions():
            if args.start and int(txn["transaction_id"][4:]) < args.start:
                continue
            if args.speed:
                if prev_dataset_time is not None:
                    time.sleep(max(0.0, (txn["dataset_time"] - prev_dataset_time) / args.speed))
                prev_dataset_time = txn["dataset_time"]
            else:
                # Fixed rate: sleep until this event's scheduled slot.
                target = start + sent / args.tps
                time.sleep(max(0.0, target - time.monotonic()))

            producer.produce(
                env.TOPIC_TRANSACTIONS,
                key=txn["transaction_id"],
                value=json.dumps(txn),
            )
            producer.poll(0)
            sent += 1
            if sent % 500 == 0:
                rate = sent / (time.monotonic() - start)
                print(f"produced {sent:,} transactions ({rate:.0f}/s)")
            if args.limit and sent >= args.limit:
                break
    except KeyboardInterrupt:
        print("\ninterrupted", file=sys.stderr)
    finally:
        producer.flush(10)
        print(f"done: {sent:,} transactions sent to '{env.TOPIC_TRANSACTIONS}'")


if __name__ == "__main__":
    main()
