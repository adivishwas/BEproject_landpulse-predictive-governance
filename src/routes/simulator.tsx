import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Save, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useLandPulse } from "@/lib/landpulse-store";
import { computeRiskAssessment, getRiskCategory } from "@/lib/risk-engine";

export const Route = createFileRoute("/simulator")({
  head: () => ({
    meta: [
      { title: "What-If Simulation Sandbox — LandPulse AI" },
      {
        name: "description",
        content:
          "Interactive policy simulation sandbox to test compensation, legal dispute, and documentation interventions in real time.",
      },
      { property: "og:title", content: "What-If Simulation Sandbox — LandPulse AI" },
      {
        property: "og:description",
        content: "Compare Original vs. Simulated Risk Scores dynamically.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SimulatorPage,
});

function RiskGauge({
  label,
  score,
  delayProb,
  delayMonths,
  lowT,
  highT,
}: {
  label: string;
  score: number;
  delayProb: number;
  delayMonths: number;
  lowT: number;
  highT: number;
}) {
  const cat = getRiskCategory(score, lowT, highT);
  const strokeColor =
    cat === "High"
      ? "var(--risk-high)"
      : cat === "Medium"
        ? "var(--risk-medium)"
        : "var(--risk-low)";
  const radius = 56;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - score / 100);

  return (
    <div className="flex flex-col items-center rounded-xl border border-border bg-card p-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <svg viewBox="0 0 140 82" className="mt-3 w-44">
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke="var(--muted)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
        <text
          x="70"
          y="64"
          textAnchor="middle"
          className="fill-foreground font-display text-2xl font-bold"
        >
          {score}
        </text>
      </svg>
      <RiskBadge score={score} lowThreshold={lowT} highThreshold={highT} className="mt-1" />
      <p className="mt-3 text-xs text-muted-foreground">
        Delay Prob: <strong className="text-foreground">{delayProb}%</strong> · Est.{" "}
        <strong className="text-foreground">{delayMonths} mo</strong>
      </p>
    </div>
  );
}

function SimulatorPage() {
  const { projects, currentUser, settings, logAudit } = useLandPulse();
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "LP-MH-001");
  const selected = projects.find((p) => p.id === selectedId) ?? projects[0];

  const [comp, setComp] = useState(selected?.compensationDisbursed ?? 44);
  const [disputes, setDisputes] = useState(selected?.activeLegalDisputes ?? 27);
  const [docs, setDocs] = useState(selected?.documentationScore ?? 58);
  const [responsiveness, setResponsiveness] = useState(selected?.stakeholderResponsiveness ?? 4);

  useEffect(() => {
    if (!selected) return;
    setComp(selected.compensationDisbursed);
    setDisputes(selected.activeLegalDisputes);
    setDocs(selected.documentationScore);
    setResponsiveness(selected.stakeholderResponsiveness);
  }, [selectedId]);

  if (currentUser?.role === "public") {
    return (
      <AppShell title="What-If Simulation Sandbox">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <ShieldAlert className="h-8 w-8 text-risk-medium" />
            <p className="font-display text-base font-bold">
              Restricted to Admin & Government Officer Roles
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              The policy simulation sandbox is available for ML Administrators and District
              Collectors.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  if (!selected) return null;

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const baseline = computeRiskAssessment(
    {
      compensationDisbursed: selected.compensationDisbursed,
      activeLegalDisputes: selected.activeLegalDisputes,
      documentationScore: selected.documentationScore,
      affectedFamilies: selected.affectedFamilies,
      landAreaHectares: selected.landAreaHectares,
      lifecycleStage: selected.lifecycleStage,
      stakeholderResponsiveness: selected.stakeholderResponsiveness,
    },
    { low: lowT, high: highT },
  );

  const simulated = computeRiskAssessment(
    {
      compensationDisbursed: comp,
      activeLegalDisputes: disputes,
      documentationScore: docs,
      affectedFamilies: selected.affectedFamilies,
      landAreaHectares: selected.landAreaHectares,
      lifecycleStage: selected.lifecycleStage,
      stakeholderResponsiveness: responsiveness,
    },
    { low: lowT, high: highT },
  );

  const delta = simulated.riskScore - baseline.riskScore;

  const handleReset = () => {
    setComp(selected.compensationDisbursed);
    setDisputes(selected.activeLegalDisputes);
    setDocs(selected.documentationScore);
    setResponsiveness(selected.stakeholderResponsiveness);
  };

  const handleSaveSimulation = () => {
    logAudit({
      actionType: "Simulation",
      target: selected.name,
      summary: `Simulated Comp ${comp}%, Disputes ${disputes}, Docs ${docs}%, Stakeholder ${responsiveness}/10 -> Risk ${simulated.riskScore}/100.`,
      riskDelta: `${delta > 0 ? "+" : ""}${delta} pts`,
    });
    toast.success("Simulation scenario saved to History & Audit Logs.");
  };

  return (
    <AppShell
      title="What-If Simulation Sandbox"
      subtitle="Adjust policy levers to forecast real-time delay probability and risk score shifts"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="font-display text-base">Intervention Levers</CardTitle>
            <CardDescription>Select a corridor and tune operational parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-1.5">
              <Label>Target Infrastructure Project</Label>
              <Select value={selectedId} onValueChange={setSelectedId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.district})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Compensation Disbursed (%)</span>
                <span className="font-mono font-semibold text-primary">{comp}%</span>
              </div>
              <Slider value={[comp]} min={0} max={100} step={1} onValueChange={(v) => setComp(v[0] ?? comp)} />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Active Legal Disputes (0–50)</span>
                <span className="font-mono font-semibold text-primary">{disputes}</span>
              </div>
              <Slider
                value={[disputes]}
                min={0}
                max={50}
                step={1}
                onValueChange={(v) => setDisputes(v[0] ?? disputes)}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Documentation Completeness (%)</span>
                <span className="font-mono font-semibold text-primary">{docs}%</span>
              </div>
              <Slider value={[docs]} min={0} max={100} step={1} onValueChange={(v) => setDocs(v[0] ?? docs)} />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Stakeholder Responsiveness (1–10)</span>
                <span className="font-mono font-semibold text-primary">{responsiveness}/10</span>
              </div>
              <Slider
                value={[responsiveness]}
                min={1}
                max={10}
                step={1}
                onValueChange={(v) => setResponsiveness(v[0] ?? responsiveness)}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={handleReset} className="flex-1">
                <RotateCcw className="mr-1.5 h-4 w-4" />
                Reset
              </Button>
              <Button onClick={handleSaveSimulation} className="flex-1">
                <Save className="mr-1.5 h-4 w-4" />
                Log Scenario
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <RiskGauge
              label="Original Baseline Risk"
              score={baseline.riskScore}
              delayProb={baseline.delayProbability}
              delayMonths={baseline.predictedDelayMonths}
              lowT={lowT}
              highT={highT}
            />
            <RiskGauge
              label="Simulated Risk Outcome"
              score={simulated.riskScore}
              delayProb={simulated.delayProbability}
              delayMonths={simulated.predictedDelayMonths}
              lowT={lowT}
              highT={highT}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Simulation Impact Summary</CardTitle>
              <CardDescription>
                Net change against {selected.name} baseline ({selected.district})
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-muted p-4">
                <p className="text-xs text-muted-foreground">Risk Score Delta</p>
                <p
                  className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                    delta < 0
                      ? "text-risk-low"
                      : delta > 0
                        ? "text-risk-high"
                        : "text-foreground"
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta} pts
                </p>
              </div>
              <div className="rounded-lg bg-muted p-4">
                <p className="text-xs text-muted-foreground">Delay Months Saved</p>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                  {(baseline.predictedDelayMonths - simulated.predictedDelayMonths).toFixed(1)} mo
                </p>
              </div>
              <div className="rounded-lg bg-muted p-4">
                <p className="text-xs text-muted-foreground">Projected Category</p>
                <div className="mt-2">
                  <RiskBadge score={simulated.riskScore} lowThreshold={lowT} highThreshold={highT} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}