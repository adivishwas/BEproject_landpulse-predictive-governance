import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Loader2, RotateCcw, Save, ShieldAlert } from "lucide-react";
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
import { api, type MLPredictResult } from "@/lib/api";
import { useLandPulse } from "@/lib/landpulse-store";
import { getRiskCategory } from "@/lib/risk-engine";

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
  loading = false,
}: {
  label: string;
  score: number;
  delayProb: number;
  delayMonths: number;
  lowT: number;
  highT: number;
  loading?: boolean;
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
  const clamped = Math.max(0, Math.min(100, score));
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative flex flex-col items-center rounded-xl border border-border bg-card p-5 text-center">
      <div className="flex items-center gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
      </div>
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
          {Math.round(score)}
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
  const { projects, projectsLoading, currentUser, settings, logAudit } = useLandPulse();
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    if (projects.length > 0 && !projects.some((p) => p.id === selectedId)) {
      const first = projects[0];
      if (first) setSelectedId(first.id);
    }
  }, [projects, selectedId]);

  const selected = projects.find((p) => p.id === selectedId) ?? projects[0];

  const [comp, setComp] = useState(selected?.compensationDisbursed ?? 44);
  const [disputes, setDisputes] = useState(selected?.activeLegalDisputes ?? 27);
  const [docs, setDocs] = useState(selected?.documentationScore ?? 58);
  const [responsiveness, setResponsiveness] = useState(selected?.stakeholderResponsiveness ?? 4);

  const [simResult, setSimResult] = useState<MLPredictResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const lastSyncedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selected || lastSyncedIdRef.current === selected.id) return;
    lastSyncedIdRef.current = selected.id;
    setComp(selected.compensationDisbursed);
    setDisputes(selected.activeLegalDisputes);
    setDocs(selected.documentationScore);
    setResponsiveness(selected.stakeholderResponsiveness);
    setSimResult({
      riskScore: selected.riskScore,
      delayProbability: selected.delayProbability / 100,
      delayProbabilityPct: selected.delayProbability,
      predictedDelayMonths: selected.predictedDelayMonths,
      riskLevel: getRiskCategory(
        selected.riskScore,
        settings.lowRiskThreshold,
        settings.highRiskThreshold,
      ),
      mitigationRecommendations: [],
      modelVersion: "XGBoost",
    });
  }, [selected, settings.lowRiskThreshold, settings.highRiskThreshold]);

  // Debounced 250ms call to live POST /api/ml/predict
  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setIsSimulating(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await api.predictRisk({
          area_hectares: selected.landAreaHectares,
          acquired_hectares: Number(((selected.landAreaHectares * comp) / 100).toFixed(1)),
          affected_families: selected.affectedFamilies,
          sia_completed: selected.siaCompleted,
          sia_skipped: selected.siaSkipped,
          section_11_issued: selected.section11Issued,
          consent_percentage: Math.min(99, Math.max(10, responsiveness * 10)),
          litigation_cases: disputes,
          pending_mutation_pct: Math.max(0, 100 - docs),
          environmental_clearance_status: selected.environmentalClearanceStatus,
          forest_land_pct: selected.forestLandPct,
          wildlife_corridor_km: selected.wildlifeCorridorKm,
          agricultural_land_pct: selected.agriculturalLandPct,
          circle_rate_per_hectare: selected.circleRatePerHectare,
          compensation_per_hectare: selected.compensationPerHectare,
          compensation_deviation_pct: selected.deviationPct,
        });
        if (!cancelled) {
          setSimResult(res);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Live ML prediction unavailable";
          toast.error(msg, { id: "sim-predict-err" });
        }
      } finally {
        if (!cancelled) setIsSimulating(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selected, comp, disputes, docs, responsiveness]);

  if (currentUser?.role === "public") {
    return (
      <AppShell title="What-If Simulation Sandbox">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <ShieldAlert className="h-8 w-8 text-risk-medium" />
            <p className="font-display text-base font-bold">
              Restricted to Admin &amp; Government Officer Roles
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

  if (projectsLoading && !selected) {
    return (
      <AppShell
        title="What-If Simulation Sandbox"
        subtitle="Adjust policy levers to forecast real-time delay probability and risk score shifts"
      >
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading corridors for XGBoost simulation...
        </div>
      </AppShell>
    );
  }

  if (!selected) return null;

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const simulatedRisk = simResult?.riskScore ?? selected.riskScore;
  const simulatedDelayProb = simResult?.delayProbabilityPct ?? selected.delayProbability;
  const simulatedDelayMonths = simResult?.predictedDelayMonths ?? selected.predictedDelayMonths;

  const delta = Number((simulatedRisk - selected.riskScore).toFixed(1));
  const monthsSaved = Number((selected.predictedDelayMonths - simulatedDelayMonths).toFixed(1));

  const handleReset = () => {
    setComp(selected.compensationDisbursed);
    setDisputes(selected.activeLegalDisputes);
    setDocs(selected.documentationScore);
    setResponsiveness(selected.stakeholderResponsiveness);
  };

  const handleSaveSimulation = async () => {
    setIsLogging(true);
    try {
      await logAudit({
        action: "SIMULATION",
        projectId: selected.numericId,
        details: `Simulated Comp ${comp}%, Disputes ${disputes}, Docs ${docs}%, Stakeholder ${responsiveness}/10 -> Live XGBoost Risk ${simulatedRisk}/100 (Delay ${simulatedDelayMonths} mo, Delta ${delta > 0 ? "+" : ""}${delta} pts).`,
      });
      toast.success("Simulation scenario saved to History & Audit Logs.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to log simulation scenario.");
    } finally {
      setIsLogging(false);
    }
  };

  return (
    <AppShell
      title="What-If Simulation Sandbox"
      subtitle="Adjust policy levers to forecast real-time XGBoost delay probability and risk score shifts"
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
              <Select value={selected.id} onValueChange={setSelectedId}>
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
              <Slider
                value={[comp]}
                min={0}
                max={100}
                step={1}
                onValueChange={(v) => setComp(v[0] ?? comp)}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Active Legal Disputes (0–60)</span>
                <span className="font-mono font-semibold text-primary">{disputes}</span>
              </div>
              <Slider
                value={[disputes]}
                min={0}
                max={60}
                step={1}
                onValueChange={(v) => setDisputes(v[0] ?? disputes)}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Documentation Completeness (%)</span>
                <span className="font-mono font-semibold text-primary">{docs}%</span>
              </div>
              <Slider
                value={[docs]}
                min={0}
                max={100}
                step={1}
                onValueChange={(v) => setDocs(v[0] ?? docs)}
              />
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
              <Button
                onClick={() => void handleSaveSimulation()}
                disabled={isLogging}
                className="flex-1"
              >
                {isLogging ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" />
                )}
                {isLogging ? "Logging..." : "Log Scenario"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <RiskGauge
              label="Original Baseline Risk"
              score={selected.riskScore}
              delayProb={selected.delayProbability}
              delayMonths={selected.predictedDelayMonths}
              lowT={lowT}
              highT={highT}
            />
            <RiskGauge
              label="Simulated Risk Outcome"
              score={simulatedRisk}
              delayProb={simulatedDelayProb}
              delayMonths={simulatedDelayMonths}
              lowT={lowT}
              highT={highT}
              loading={isSimulating}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Simulation Impact Summary</CardTitle>
              <CardDescription>
                Live XGBoost delta against {selected.name} baseline ({selected.district})
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xs text-muted-foreground">Risk Score Delta</p>
                  <p
                    className={`mt-1 font-display text-2xl font-bold tabular-nums ${
                      delta < 0 ? "text-risk-low" : delta > 0 ? "text-risk-high" : "text-foreground"
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta} pts
                  </p>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xs text-muted-foreground">Delay Months Saved</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                    {monthsSaved.toFixed(1)} mo
                  </p>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <p className="text-xs text-muted-foreground">Projected Category</p>
                  <div className="mt-2">
                    <RiskBadge score={simulatedRisk} lowThreshold={lowT} highThreshold={highT} />
                  </div>
                </div>
              </div>

              {simResult && simResult.mitigationRecommendations.length > 0 && (
                <div className="border-t border-border pt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Live Policy Recommendations ({simResult.modelVersion})
                  </p>
                  <ul className="space-y-2">
                    {simResult.mitigationRecommendations.slice(0, 3).map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground/90">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
