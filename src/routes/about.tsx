import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BrainCircuit,
  Database,
  FileCheck2,
  Gavel,
  Layers,
  Scale,
  ShieldAlert,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About & SIAS Architecture — LandPulse AI" },
      {
        name: "description",
        content:
          "Understand the RFCTLARR 2013 land acquisition lifecycle, SIAS bottlenecks, and LandPulse AI's XGBoost + SHAP predictive architecture.",
      },
      { property: "og:title", content: "About & SIAS Architecture — LandPulse AI" },
      {
        property: "og:description",
        content:
          "4-stage land acquisition timeline and Explainable AI architecture for Indian infrastructure governance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

const LIFECYCLE_STAGES = [
  {
    step: "Stage 01",
    title: "Social Impact Assessment (SIA)",
    statute: "Sections 4–8 · RFCTLARR Act 2013",
    description:
      "Public hearings, Gram Sabha consultations, and appraisal of affected families, livelihood impact, and public purpose.",
    riskSignal: "Low stakeholder participation & delayed SIA appraisal reports.",
  },
  {
    step: "Stage 02",
    title: "Sec 11 / 19 Notification",
    statute: "Preliminary & Final Declaration",
    description:
      "Gazette publication of preliminary notification (Sec 11), Joint Measurement Surveys (JMS), objection hearings, and Sec 19 declaration.",
    riskSignal: "Unupdated 7/12 extracts, boundary disputes, and stay orders.",
  },
  {
    step: "Stage 03",
    title: "Award & Compensation",
    statute: "Sections 23–31 · Solatium & R&R",
    description:
      "Market-value determination, 100% solatium award calculation, Direct Benefit Transfer (DBT) disbursement, and R&R package delivery.",
    riskSignal: "Escrow disbursal lag, title fragmentation, and valuation petitions.",
  },
  {
    step: "Stage 04",
    title: "Possession & Handover",
    statute: "Section 38 · Corridor Clearance",
    description:
      "Formal physical possession after full monetary compensation and R&R compliance, enabling civil contractor mobilization.",
    riskSignal: "Encumbrance clearance delays and residual court injunctions.",
  },
];

function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <section className="border-b border-border bg-card py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Problem Statement · SIAS & Infrastructure Delays
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Why Proactive Land Acquisition Analytics Matters in India
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
            Over 60% of schedule overruns on Indian highways, railways, and industrial corridors
            stem from reactive land acquisition tracking. Fragmented revenue records, pending court
            disputes, and uneven compensation disbursal surface only after civil tenders are already
            awarded. LandPulse AI shifts governance from post-mortem reporting to proactive,
            explainable risk mitigation.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          4-Stage Land Acquisition Lifecycle
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Every project in LandPulse AI is tracked across statutory RFCTLARR 2013 stages.
        </p>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {LIFECYCLE_STAGES.map((stage, idx) => (
            <Card key={stage.step} className="relative border-border bg-card">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-primary/10 px-2.5 py-1 font-mono text-xs font-semibold text-primary">
                    {stage.step}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">0{idx + 1}/04</span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">
                  {stage.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-primary">{stage.statute}</p>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {stage.description}
                </p>
                <div className="mt-4 rounded-lg bg-muted p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground">
                    Key Delay Signal
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{stage.riskSignal}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-muted/40 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            AI / ML & Explainable AI (SHAP) Architecture
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Designed for institutional accountability—every risk score is backed by additive SHAP
            feature attributions rather than black-box predictions.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <Card className="border-border bg-card">
              <CardContent className="p-6">
                <Database className="h-6 w-6 text-primary" />
                <h3 className="mt-4 font-display text-base font-bold">
                  1. Multi-Source Ingestion
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Unifies 7/12 land records, Joint Measurement Survey completion, DBT escrow
                  ledgers, e-Courts petition counts, and Gram Sabha responsiveness scores.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardContent className="p-6">
                <BrainCircuit className="h-6 w-6 text-primary" />
                <h3 className="mt-4 font-display text-base font-bold">
                  2. Gradient Boosted Prediction
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  XGBoost-SHAP v3.4 predicts Delay Probability (%), Risk Score (0–100), and
                  Expected Slippage (Months) with 94.2% accuracy and 0.95 ROC-AUC.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardContent className="p-6">
                <Scale className="h-6 w-6 text-primary" />
                <h3 className="mt-4 font-display text-base font-bold">
                  3. SHAP & Actionable Playbooks
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  TreeSHAP decomposes each project score into positive and negative drivers,
                  automatically generating targeted collectorate mitigation steps.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  Experience all 3 Governance Roles Immediately
                </h3>
                <p className="text-sm text-muted-foreground">
                  Try Admin ML Ops, District Officer Assessment, or Citizen Transparency views with
                  one-click demo logins.
                </p>
              </div>
            </div>
            <Button asChild>
              <Link to="/login">
                Launch Portal / Login
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}