import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  Gavel,
  MapPin,
  SlidersHorizontal,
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
import { useLandPulse } from "@/lib/landpulse-store";
import { computeRiskAssessment } from "@/lib/risk-engine";

export const Route = createFileRoute("/projects/$projectId")({
  head: () => ({
    meta: [
      { title: "Project Explainable AI (SHAP) — LandPulse AI" },
      {
        name: "description",
        content:
          "Detailed SHAP feature attribution and automated mitigation playbook for an Indian infrastructure land acquisition project.",
      },
      { property: "og:title", content: "Project Explainable AI (SHAP) — LandPulse AI" },
      {
        property: "og:description",
        content: "Transparent ML risk decomposition and mitigation recommendations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProjectDetailPage,
});

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const { projects, settings, currentUser } = useLandPulse();
  const project = projects.find((p) => p.id === projectId);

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

  const analysis = computeRiskAssessment(
    {
      compensationDisbursed: project.compensationDisbursed,
      activeLegalDisputes: project.activeLegalDisputes,
      documentationScore: project.documentationScore,
      affectedFamilies: project.affectedFamilies,
      landAreaHectares: project.landAreaHectares,
      lifecycleStage: project.lifecycleStage,
      stakeholderResponsiveness: project.stakeholderResponsiveness,
    },
    { low: settings.lowRiskThreshold, high: settings.highRiskThreshold },
  );

  return (
    <AppShell
      title={project.name}
      subtitle={`${project.id} · ${project.district}, ${project.state} · ${project.type}`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <RiskBadge
              score={analysis.riskScore}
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">Predicted Risk Score</p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {analysis.riskScore}
                <span className="text-base font-normal text-muted-foreground">/100</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delay Probability: {analysis.delayProbability}%
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Predicted Delay</p>
                <Clock className="h-4 w-4 text-risk-medium" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {analysis.predictedDelayMonths} mo
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Stage: {project.lifecycleStage}</p>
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

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="font-display text-base">
                Explainable AI (SHAP) Risk Driver Attribution
              </CardTitle>
              <CardDescription>
                Positive bars (+) increase delay risk; negative bars (-) reduce predicted slippage
              </CardDescription>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analysis.shapDrivers}
                  layout="vertical"
                  margin={{ top: 8, right: 24, left: 20, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    type="number"
                    domain={[-25, 40]}
                    tickFormatter={(v: number) => `${v > 0 ? "+" : ""}${v}%`}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={158}
                    tick={{ fontSize: 11, fill: "var(--foreground)" }}
                  />
                  <ReferenceLine x={0} stroke="var(--foreground)" strokeOpacity={0.4} />
                  <Tooltip
                    formatter={(value: number) => [
                      `${value > 0 ? "+" : ""}${value}% SHAP impact`,
                      "Contribution",
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="impact" radius={[4, 4, 4, 4]}>
                    {analysis.shapDrivers.map((d) => (
                      <Cell
                        key={d.feature}
                        fill={d.impact >= 0 ? "var(--risk-high)" : "var(--risk-low)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="font-display text-base">
                Automated Mitigation Recommendations
              </CardTitle>
              <CardDescription>
                Tailored governance actions synthesized from top SHAP risk drivers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-3">
                {analysis.recommendations.map((rec, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 p-3.5 text-sm leading-relaxed text-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>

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
                    <span className="font-semibold tabular-nums">{project.documentationScore}%</span>
                  </div>
                  <Progress value={project.documentationScore} className="h-2" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}