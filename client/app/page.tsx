import Link from "next/link";
import HeroVisual from "@/components/HeroVisual";
import LandingNav from "@/components/LandingNav";
import Logo from "@/components/Logo";

const LAYERS = [
  {
    icon: "⚡",
    title: "Rules engine",
    body: "Deterministic checks fire first — extreme amounts, pile-ups of out-of-range signals. Cheap, explainable, and instant.",
    accent: "from-brand-cyan/20 to-transparent",
  },
  {
    icon: "🧠",
    title: "Machine learning",
    body: "An Isolation Forest trained on legitimate traffic scores every payment 0–99 against the normal profile — no fraud labels needed.",
    accent: "from-brand-violet/20 to-transparent",
  },
  {
    icon: "👁",
    title: "Manual review",
    body: "Borderline payments route to a human queue with a one-line reason and full score breakdown. Reviewers reshape the precision–recall curve with business knowledge the model can't see.",
    accent: "from-brand-fuchsia/20 to-transparent",
  },
];

const METRICS = [
  { value: "0.95", label: "ROC-AUC on 284,807 real card transactions" },
  { value: "76%", label: "of fraud caught at the review threshold" },
  { value: "23 ms", label: "median decision time per payment" },
  { value: "<1%", label: "of legitimate traffic ever flagged" },
];

const STEPS = [
  { n: "01", title: "Stream", body: "Payments flow through Kafka the moment they happen." },
  { n: "02", title: "Score", body: "Rules + ML produce a 0–99 risk score in milliseconds." },
  { n: "03", title: "Route", body: "Safe approves. High risk blocks. Borderline queues for review." },
  { n: "04", title: "Review", body: "Analysts approve or block with the full picture in seconds." },
];

export default function Home() {
  return (
    <div className="flex-1">
      <LandingNav />

      {/* ---- hero ---- */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(60% 45% at 70% 0%, rgba(139,92,246,0.28) 0%, transparent 70%), radial-gradient(45% 40% at 15% 20%, rgba(34,211,238,0.18) 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-white/70">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-cyan animate-pulse" />
              Real-time risk scoring on live payment streams
            </p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Fight fraud with the strength of{" "}
              <span className="text-gradient">machine learning</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/60 lg:mx-0">
              Fraud hides in 1 of every 1,000 payments. Fraud Radar scores each one
              0–99 in milliseconds — layering rules, anomaly detection, and human
              review to stop fraud without sinking your approval rate.
            </p>
            <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row lg:justify-start justify-center">
              <Link
                href="/signup"
                className="w-full sm:w-auto rounded-full bg-gradient-to-r from-brand-violet to-brand-fuchsia px-7 py-3.5 text-center font-medium text-white hover:opacity-90 transition-opacity glow-ring"
              >
                Start reviewing free →
              </Link>
              <a
                href="#layers"
                className="w-full sm:w-auto rounded-full border border-white/15 px-7 py-3.5 text-center font-medium text-white/80 hover:bg-white/5 transition-colors"
              >
                See how it works
              </a>
            </div>
            <p className="mt-6 text-xs text-white/40">
              Kafka-native · 0–99 granular scores · built-in review queue
            </p>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* ---- layered defense ---- */}
      <section id="layers" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 scroll-mt-16">
        <p className="text-center text-sm font-medium uppercase tracking-widest text-brand-cyan">
          Layered defense
        </p>
        <h2 className="mx-auto mt-3 max-w-2xl text-center text-3xl font-semibold tracking-tight sm:text-4xl">
          No single method catches everything. Layers do.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-white/55">
          Each layer contributes a signal to the final decision — in sequence, on
          every single payment, fast and cheap.
        </p>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {LAYERS.map((l) => (
            <div
              key={l.title}
              className={`rounded-2xl border border-white/10 bg-gradient-to-b ${l.accent} bg-ink-raised p-7 transition-transform hover:-translate-y-1`}
            >
              <span className="text-3xl" aria-hidden>{l.icon}</span>
              <h3 className="mt-4 text-xl font-semibold">{l.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-white/55">{l.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- how it works ---- */}
      <section className="border-y border-white/5 bg-ink-raised/40 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <span className="text-sm font-semibold text-gradient">{s.n}</span>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/55">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- score bands ---- */}
      <section id="scores" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24 scroll-mt-16">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="text-sm font-medium uppercase tracking-widest text-brand-fuchsia">
              Granular by design
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Every payment gets a score from 0 to 99
            </h2>
            <p className="mt-4 leading-relaxed text-white/55">
              Not a coin flip — a percentile against legitimate traffic. Blocking
              1% of good customers to stop 0.1% of fraud is a losing trade, so the
              cutoffs are calibrated to keep false positives as rare as the fraud
              itself.
            </p>
            <ul className="mt-8 space-y-4">
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-6 w-14 items-center justify-center rounded-full border border-safe/40 bg-safe/10 text-xs font-semibold text-safe">
                  0–64
                </span>
                <p className="text-sm text-white/70">
                  <strong className="text-white">Safe.</strong> Approved instantly — the overwhelming majority of traffic.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-6 w-14 items-center justify-center rounded-full border border-elevated/40 bg-elevated/10 text-xs font-semibold text-elevated">
                  65–74
                </span>
                <p className="text-sm text-white/70">
                  <strong className="text-white">Elevated risk.</strong> Routed to manual review with a
                  one-line reason a reviewer can read in seconds.
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-6 w-14 items-center justify-center rounded-full border border-risk/40 bg-risk/10 text-xs font-semibold text-risk">
                  75–99
                </span>
                <p className="text-sm text-white/70">
                  <strong className="text-white">High risk.</strong> Blocked automatically — too risky to let through.
                </p>
              </li>
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ink-raised p-7 glow-ring">
            <p className="text-xs uppercase tracking-wider text-white/40">Decision bands</p>
            <div className="mt-6 flex h-40 items-end gap-1" aria-hidden>
              {[4, 7, 12, 19, 30, 44, 30, 18, 11, 7, 5, 4, 3, 2.5, 2, 3, 4.5, 7, 10, 14].map(
                (h, i) => {
                  const score = (i / 19) * 99;
                  const color =
                    score >= 75 ? "bg-risk/80" : score >= 65 ? "bg-elevated/80" : "bg-brand-blue/70";
                  return (
                    <div
                      key={i}
                      className={`flex-1 rounded-t ${color}`}
                      style={{ height: `${h * 2.2}%` }}
                    />
                  );
                },
              )}
            </div>
            <div className="mt-3 flex justify-between text-[11px] text-white/40">
              <span>score 0</span>
              <span className="text-elevated">65 · review</span>
              <span className="text-risk">75 · block</span>
              <span>99</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---- metrics ---- */}
      <section id="metrics" className="border-y border-white/5 bg-ink-raised/40 py-20 sm:py-24 scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Measured on real transactions, not slideware
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-white/55">
            Trained and validated on 284,807 anonymized European card payments —
            492 of them fraud. False positives are as costly as fraud, so we report both sides.
          </p>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((m) => (
              <div key={m.label} className="rounded-2xl border border-white/10 bg-ink-raised p-6 text-center">
                <p className="text-4xl font-semibold text-gradient">{m.value}</p>
                <p className="mt-2 text-sm leading-snug text-white/55">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- CTA ---- */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 p-10 text-center sm:p-16 glow-ring">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(80% 120% at 50% 0%, rgba(139,92,246,0.35) 0%, rgba(232,121,249,0.12) 45%, transparent 100%)",
            }}
          />
          <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">
            Stop fraud. Keep customers.
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/60">
            Open the live queue and watch payments get scored, routed, and
            reviewed in real time.
          </p>
          <Link
            href="/signup"
            className="relative mt-8 inline-block rounded-full bg-white px-8 py-3.5 font-medium text-ink hover:bg-white/90 transition-colors"
          >
            Create your account →
          </Link>
        </div>
      </section>

      {/* ---- footer ---- */}
      <footer className="border-t border-white/5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <Logo />
          <p className="text-xs text-white/40">
            Isolation Forest + Kafka + FastAPI · a Stripe Radar-inspired demo
          </p>
        </div>
      </footer>
    </div>
  );
}
