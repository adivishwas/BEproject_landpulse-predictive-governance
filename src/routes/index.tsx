import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  BrainCircuit,
  Cpu,
  MapPinned,
  ShieldCheck,
  SlidersHorizontal,
  CheckCircle2,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LandPulse AI — Predictive Land Acquisition Governance" },
      {
        name: "description",
        content:
          "AI-powered predictive analytics for Indian infrastructure land acquisition delay prediction, Explainable AI (SHAP), and GIS risk mapping.",
      },
      { property: "og:title", content: "LandPulse AI — Predictive Land Acquisition Governance" },
      {
        property: "og:description",
        content:
          "Predict land acquisition delays months ahead with Explainable AI, GIS corridors, and What-If policy simulation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function useAnimatedNumber(target: number, durationMs = 900, decimals = 0) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Number((target * eased).toFixed(decimals)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, decimals]);
  return value;
}

const FEATURES = [
  {
    icon: BrainCircuit,
    title: "ML Delay Prediction",
    description:
      "XGBoost & ensemble models score every highway, rail, and metro package on RFCTLARR 2013 milestones.",
  },
  {
    icon: Cpu,
    title: "Explainable AI (SHAP)",
    description:
      "Transparent feature attributions quantify how court disputes, compensation lag, and 7/12 docs drive risk.",
  },
  {
    icon: MapPinned,
    title: "GIS Corridor Risk Map",
    description:
      "Interactive geospatial view plotting Maharashtra and national corridors with live risk pins and filters.",
  },
  {
    icon: SlidersHorizontal,
    title: "What-If Policy Simulator",
    description:
      "Stress-test Lok Adalat dispute resolution and DBT escrow acceleration to measure real-time risk reduction.",
  },
  {
    icon: BellRing,
    title: "Proactive Early Alerts",
    description:
      "Automated escalation alerts whenever district risk thresholds cross high-severity governance bands.",
  },
  {
    icon: ShieldCheck,
    title: "3-Tier RBAC Governance",
    description:
      "Dedicated workspaces for ML Administrators, District Collectors / LAOs, and Affected Citizens.",
  },
];

function HomePage() {
  const { projects, modelMetrics, currentUser } = useLandPulse();
  const monitoredCount = useAnimatedNumber(projects.length, 850, 0);
  const delayReduced = useAnimatedNumber(38, 950, 0);
  const accuracyCount = useAnimatedNumber(modelMetrics.accuracy, 1050, 1);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <section className="relative overflow-hidden bg-gov-navy text-gov-navy-foreground">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-sidebar-border bg-sidebar-accent/70 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground">
                Indian Infrastructure Governance · RFCTLARR 2013
              </p>
              <h1 className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                Predict Land Acquisition Delays Before Projects Stall.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-sidebar-foreground/80 sm:text-lg">
                LandPulse AI equips District Collectors, Land Acquisition Officers, and State
                Infrastructure teams with Explainable AI risk scoring, geospatial bottleneck
                tracking, and citizen transparency.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to={currentUser ? "/dashboard" : "/login"}>
                    Launch Portal / Login
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-sidebar-border bg-transparent text-gov-navy-foreground hover:bg-sidebar-accent hover:text-gov-navy-foreground"
                >
                  <Link to="/about">Explore SIAS & SHAP Architecture</Link>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-sidebar-foreground/75">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-risk-low" /> 12 Live Indian Corridors
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-risk-low" /> One-Click 3-Role Demo Access
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-risk-low" /> SHAP Auditability
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
                <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-sidebar-foreground/70">
                    Active Corridors Monitored
                  </p>
                  <p className="mt-2 font-display text-4xl font-bold tabular-nums">
                    {monitoredCount}
                  </p>
                  <p className="mt-1 text-xs text-sidebar-foreground/70">
                    Across Maharashtra, Gujarat & Karnataka packages
                  </p>
                </div>
                <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-sidebar-foreground/70">
                    Avg Acquisition Delay Reduced
                  </p>
                  <p className="mt-2 font-display text-4xl font-bold tabular-nums text-risk-low">
                    {delayReduced}%
                  </p>
                  <p className="mt-1 text-xs text-sidebar-foreground/70">
                    Via early tribunal & DBT intervention
                  </p>
                </div>
                <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-sidebar-foreground/70">
                    Ensemble Model Accuracy
                  </p>
                  <p className="mt-2 font-display text-4xl font-bold tabular-nums">
                    {accuracyCount.toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-sidebar-foreground/70">
                    {modelMetrics.version} · ROC-AUC {modelMetrics.rocAuc}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Enterprise Predictive Capabilities
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Built for end-to-end oversight from Social Impact Assessment to final land possession.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="border-border bg-card transition-shadow hover:shadow-md">
              <CardContent className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {f.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>LandPulse AI · Predictive Land Acquisition Governance Platform</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-foreground">
              About & SIAS Lifecycle
            </Link>
            <Link to="/login" className="hover:text-foreground">
              Portal Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
