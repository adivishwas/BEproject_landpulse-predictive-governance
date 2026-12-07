import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Droplets,
  FileCheck2,
  Gavel,
  HeartPulse,
  Leaf,
  Loader2,
  MapPin,
  PawPrint,
  ShieldCheck,
  SlidersHorizontal,
  Trees,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import type { EcoVerdict } from "@/lib/landpulse-data";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/projects/$projectId")({
  head: () => ({
    meta: [
      { title: "Project Explainable AI (SHAP) — LandPulse AI" },
      {
        name: "description",
        content:
          "Detailed SHAP feature attribution, Eco-Health Advisor, and automated mitigation playbook for an Indian infrastructure land acquisition project.",
      },
      { property: "og:title", content: "Project Explainable AI (SHAP) — LandPulse AI" },
      {
        property: "og:description",
        content:
          "Transparent ML risk decomposition, Eco-Health score, and anti-corruption parity audit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectDetailPage,
});

function EcoVerdictBadge({ verdict }: { verdict: EcoVerdict }) {
  const styles: Record<EcoVerdict, string> = {
    Sustainable: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400",
    "Needs Mitigation": "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400",
    "Unsustainable - Realignment Recommended":
      "bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${styles[verdict]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {verdict}
    </span>
  );
}

function SeverityPill({ severity }: { severity: "Low" | "Moderate" | "High" | "Critical" }) {
  const map: Record<"Low" | "Moderate" | "High" | "Critical", string> = {
    Low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    Moderate: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    High: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
    Critical: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
  };
  return (
    <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${map[severity]}`}>
      {severity} Impact
    </span>
  );
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const { projects, projectsLoading, settings, currentUser } = useLandPulse();

  const project = projects.find(
    (p) => p.id === projectId || p.projectCode === projectId || String(p.numericId) === projectId,
  );

  const explainQuery = useQuery({
    queryKey: ["mlExplain", project?.numericId],
    queryFn: () => api.explainProject(project!.numericId),
    enabled: Boolean(project),
    staleTime: 30_000,
  });

  const ecoQuery = useQuery({
    queryKey: ["ecoHealth", project?.numericId],
    queryFn: () => api.getEcoHealth(project!.numericId),
    enabled: Boolean(project),
    staleTime: 30_000,
  });

  if (projectsLoading && !project) {
    return (
      <AppShell title="Loading Project Intelligence...">
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Fetching project telemetry, SHAP attributions, and Eco-Health report...
        </div>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell title="Project Not Found">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No project found with ID <span className="font-mono">{projectId}</span>.
            </p>
            <Button asChild className="mt-4">
              <Link to="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const shapDrivers = explainQuery.data?.shapDrivers ?? [];
  const mitigations = explainQuery.data?.tailoredMitigations ?? [];
  const riskScore = explainQuery.data?.riskScore ?? project.riskScore;
  const delayProbPct = explainQuery.data?.delayProbabilityPct ?? project.delayProbability;
  const delayMonths = explainQuery.data?.predictedDelayMonths ?? project.predictedDelayMonths;
  const eco = ecoQuery.data;

  return (
    <AppShell
      title={project.name}
      subtitle={`${project.projectCode} · ${project.district}, ${project.state} · ${project.rawProjectType}`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {project.corruptionFlag && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-700 dark:text-rose-400">
                <AlertOctagon className="h-3.5 w-3.5" />
                Valuation Anomaly ({project.deviationPct > 0 ? "+" : ""}
                {project.deviationPct.toFixed(1)}%)
              </span>
            )}
            <RiskBadge
              score={riskScore}
              lowThreshold={settings.lowRiskThreshold}
              highThreshold={settings.highRiskThreshold}
              showScore
            />
            {currentUser?.role !== "public" && (
              <Button asChild size="sm">
                <Link to="/simulator">
                  <SlidersHorizontal className="mr-1.5 h-4 w-4" />
                  Run What-If Simulation
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Valuation Anomaly Alert Banner */}
        {project.corruptionFlag && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm">
            <div className="flex flex-wrap items-start gap-3">
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display font-bold text-rose-800 dark:text-rose-300">
                    Anti-Corruption Valuation &amp; Compliance Anomaly Flagged
                  </p>
                  <span className="rounded-md bg-rose-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-700 dark:text-rose-300">
                    Deviation: {project.deviationPct > 0 ? "+" : ""}
                    {project.deviationPct.toFixed(1)}% vs Circle Rate
                  </span>
                </div>
                <div className="grid gap-3 rounded-lg border border-rose-500/25 bg-card/80 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Official District Circle Rate</span>
                    <p className="mt-0.5 font-mono font-bold text-foreground">
                      {formatInr(project.circleRatePerHectare)} / ha
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Approved Compensation Rate</span>
                    <p className="mt-0.5 font-mono font-bold text-rose-700 dark:text-rose-400">
                      {formatInr(project.compensationPerHectare)} / ha
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">RFCTLARR SIA Status</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {project.siaSkipped
                        ? "SIA Stage Skipped (Violation)"
                        : project.siaCompleted
                          ? "SIA Completed"
                          : "SIA Pending"}
                    </p>
                  </div>
                </div>
                {project.anomalyReason && (
                  <p className="text-xs leading-relaxed text-rose-900/90 dark:text-rose-200">
                    <strong>Reason:</strong> {project.anomalyReason}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">Predicted Risk Score</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {riskScore}
                <span className="text-base font-normal text-muted-foreground">/100</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delay Probability: {delayProbPct}%
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Predicted Delay</p>
                <Clock className="h-4 w-4 text-risk-medium" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">{delayMonths} mo</p>
              <p className="mt-1 text-xs text-muted-foreground">Stage: {project.status}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Active Legal Disputes</p>
                <Gavel className="h-4 w-4 text-risk-high" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {project.activeLegalDisputes}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {project.affectedFamilies.toLocaleString("en-IN")} affected families
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Land Parcel Scope</p>
                <MapPin className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {project.landAreaHectares} ha
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {project.lat.toFixed(4)}°N, {project.lng.toFixed(4)}°E
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Real SHAP Explainability + Tailored Mitigations */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="font-display text-base">
                Explainable AI (SHAP) Risk Driver Attribution
              </CardTitle>
              <CardDescription>
                Live XGBoost TreeExplainer contributions · Positive bars (+) increase delay risk;
                negative bars (-) reduce predicted slippage
              </CardDescription>
            </CardHeader>
            <CardContent className="h-96">
              {explainQuery.isLoading ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Computing real SHAP TreeExplainer values...
                </div>
              ) : explainQuery.error ? (
                <div className="flex h-full items-center justify-center text-xs text-risk-high">
                  Unable to load SHAP attributions from ML backend.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={shapDrivers.slice(0, 10)}
                    layout="vertical"
                    margin={{ top: 8, right: 28, left: 10, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      type="number"
                      domain={[
                        (dataMin: number) => Math.min(-25, Math.floor(dataMin - 5)),
                        (dataMax: number) => Math.max(35, Math.ceil(dataMax + 5)),
                      ]}
                      tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="featureName"
                      width={195}
                      tick={{ fontSize: 11, fill: "var(--foreground)" }}
                    />
                    <ReferenceLine x={0} stroke="var(--foreground)" strokeOpacity={0.4} />
                    <Tooltip
                      formatter={(
                        value: number,
                        _name: string,
                        props: { payload?: { featureValue?: number; effect?: string } },
                      ) => [
                        `${value > 0 ? "+" : ""}${value}% (${props.payload?.effect ?? "SHAP"}) · Value: ${props.payload?.featureValue ?? ""}`,
                        "SHAP Impact",
                      ]}
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="signedImpactPct" radius={[4, 4, 4, 4]}>
                      {shapDrivers.slice(0, 10).map((d) => (
                        <Cell
                          key={d.featureKey}
                          fill={d.direction === "positive" ? "var(--risk-high)" : "var(--risk-low)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="font-display text-base">
                Automated Mitigation Recommendations
              </CardTitle>
              <CardDescription>
                Tailored RFCTLARR governance actions from XGBoost SHAP drivers (
                {explainQuery.data?.modelVersion ?? "v1.0.0"})
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {explainQuery.isLoading ? (
                <div className="flex items-center py-6 text-xs text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Synthesizing policy mitigations...
                </div>
              ) : (
                <ul className="space-y-3">
                  {mitigations.map((rec, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 p-3.5 text-sm leading-relaxed text-foreground"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-3 border-t border-border pt-4">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" /> Compensation Disbursed
                    </span>
                    <span className="font-semibold tabular-nums">
                      {project.compensationDisbursed}%
                    </span>
                  </div>
                  <Progress value={project.compensationDisbursed} className="h-2" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <FileCheck2 className="h-3.5 w-3.5" /> Documentation Completeness
                    </span>
                    <span className="font-semibold tabular-nums">
                      {project.documentationScore}%
                    </span>
                  </div>
                  <Progress value={project.documentationScore} className="h-2" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Eco-Health & Nature Sustainability Advisor Card */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Trees className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <CardTitle className="font-display text-base">
                  Eco-Health &amp; Nature Sustainability Advisor
                </CardTitle>
              </div>
              <CardDescription>
                Biodiversity corridor, agricultural preservation, water-runoff &amp; public health
                assessment
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-right">
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Eco-Sustainability Score
                </span>
                <span className="font-display text-lg font-bold tabular-nums text-foreground">
                  {eco?.ecoSustainabilityScore ?? project.ecoSustainabilityScore}/100
                </span>
              </div>
              <EcoVerdictBadge verdict={eco?.sustainabilityVerdict ?? project.ecoVerdict} />
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <span className="text-muted-foreground">Wildlife Corridor Distance</span>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">
                  {project.wildlifeCorridorKm} km
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <span className="text-muted-foreground">Agricultural / Irrigated Land</span>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">
                  {project.agriculturalLandPct}%
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Droplets className="h-3.5 w-3.5 text-primary" /> Near Water Body
                </span>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">
                  {project.nearWaterBody ? "Yes (Buffer Mandated)" : "No"}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <span className="text-muted-foreground">Dust / Noise Pollution Risk</span>
                <p className="mt-1 font-mono text-sm font-bold text-foreground">
                  {project.pollutionRiskLevel}
                </p>
              </div>
            </div>

            {ecoQuery.isLoading ? (
              <div className="flex items-center py-6 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Evaluating ecological advisories...
              </div>
            ) : eco ? (
              <div className="grid gap-4 lg:grid-cols-3">
                {/* 1. Animal & Wildlife Impact */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-foreground">
                      <PawPrint className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      Animal &amp; Wildlife Impact
                    </span>
                    <SeverityPill severity={eco.animalWildlifeImpact.severity} />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {eco.animalWildlifeImpact.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs text-foreground/90">
                    {eco.animalWildlifeImpact.mandatedInterventions.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 2. Human Health Impact */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-foreground">
                      <HeartPulse className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      Human Health Impact
                    </span>
                    <SeverityPill severity={eco.humanHealthImpact.severity} />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {eco.humanHealthImpact.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs text-foreground/90">
                    {eco.humanHealthImpact.mandatedInterventions.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3. Recommended Ecological Mitigations */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-foreground">
                      <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Recommended Ecological Mitigations
                    </span>
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {eco.agriculturalSoilImpact.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs text-foreground/90">
                    {eco.officerAdvisories.map((adv, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{adv}</span>
                      </li>
                    ))}
                    {eco.agriculturalSoilImpact.mandatedInterventions
                      .slice(0, 2)
                      .map((item, idx) => (
                        <li key={`agri-${idx}`} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                          <span>{item}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
