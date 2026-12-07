import { useState, type ChangeEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BrainCircuit,
  Clock,
  FolderKanban,
  RefreshCw,
  Upload,
  ArrowUpRight,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLandPulse } from "@/lib/landpulse-store";
import { getRiskCategory } from "@/lib/risk-engine";

export function AdminDashboardView() {
  const { projects, modelMetrics, retrainModel, settings } = useLandPulse();
  const [selectedCsv, setSelectedCsv] = useState<string>("mh_district_parcels_q4_2026.csv");
  const [isRetraining, setIsRetraining] = useState(false);

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const highRiskProjects = projects
    .filter((p) => getRiskCategory(p.riskScore, lowT, highT) === "High")
    .sort((a, b) => b.riskScore - a.riskScore);

  const avgDelay =
    projects.length > 0
      ? (projects.reduce((sum, p) => sum + p.predictedDelayMonths, 0) / projects.length).toFixed(1)
      : "0.0";
  const totalDisputes = projects.reduce((sum, p) => sum + p.activeLegalDisputes, 0);

  const districtDelayData = projects.slice(0, 8).map((p) => ({
    district: p.district.length > 10 ? `${p.district.slice(0, 9)}…` : p.district,
    delayMonths: p.predictedDelayMonths,
    riskScore: p.riskScore,
  }));

  const riskCounts = projects.reduce(
    (acc, p) => {
      const cat = getRiskCategory(p.riskScore, lowT, highT);
      acc[cat] += 1;
      return acc;
    },
    { Low: 0, Medium: 0, High: 0 },
  );

  const donutData = [
    { name: `High (>=${highT}%)`, value: riskCounts.High, color: "var(--risk-high)" },
    { name: `Medium (${lowT}-${highT - 1}%)`, value: riskCounts.Medium, color: "var(--risk-medium)" },
    { name: `Low (<${lowT}%)`, value: riskCounts.Low, color: "var(--risk-low)" },
  ];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedCsv(file.name);
  };

  const handleRetrain = () => {
    setIsRetraining(true);
    setTimeout(() => {
      const updated = retrainModel(selectedCsv, 640);
      setIsRetraining(false);
      toast.success(
        `Model retrained to ${updated.version} · Accuracy ${updated.accuracy}% (audit logged)`,
      );
    }, 650);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Projects</span>
              <FolderKanban className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums">{projects.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">Active RFCTLARR packages</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">High-Risk Corridors</span>
              <AlertTriangle className="h-4 w-4 text-risk-high" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-risk-high">
              {highRiskProjects.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {totalDisputes} active court disputes across state
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Avg Predicted Delay</span>
              <Clock className="h-4 w-4 text-risk-medium" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums">{avgDelay} mo</p>
            <p className="mt-1 text-xs text-muted-foreground">Across all monitored corridors</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Model Accuracy</span>
              <BrainCircuit className="h-4 w-4 text-risk-low" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-risk-low">
              {modelMetrics.accuracy.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {modelMetrics.version} · ROC-AUC {modelMetrics.rocAuc}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="font-display text-base">District-wise Delay Trend (Months)</CardTitle>
            <CardDescription>Predicted schedule slippage across priority districts</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={districtDelayData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="district" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="delayMonths" name="Predicted Delay (Months)" radius={[6, 6, 0, 0]}>
                  {districtDelayData.map((entry) => (
                    <Cell
                      key={entry.district}
                      fill={
                        entry.riskScore >= highT
                          ? "var(--risk-high)"
                          : entry.riskScore >= lowT
                            ? "var(--risk-medium)"
                            : "var(--chart-1)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="font-display text-base">Risk Category Distribution</CardTitle>
            <CardDescription>Portfolio split by governance risk threshold</CardDescription>
          </CardHeader>
          <CardContent className="flex h-72 flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {donutData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs">
              {donutData.map((d) => (
                <span key={d.name} className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}: <strong className="text-foreground">{d.value}</strong>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="font-display text-base">High-Risk Projects Requiring Intervention</CardTitle>
            <CardDescription>Click any project to open Explainable AI (SHAP) risk breakdown</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>District</TableHead>
                  <TableHead>Disputes</TableHead>
                  <TableHead>Delay</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead className="text-right">XAI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.slice(0, 6).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      <Link
                        to="/projects/$projectId"
                        params={{ projectId: p.id }}
                        className="hover:text-primary hover:underline"
                      >
                        {p.name}
                      </Link>
                      <span className="block font-mono text-[11px] text-muted-foreground">{p.id}</span>
                    </TableCell>
                    <TableCell>{p.district}</TableCell>
                    <TableCell className="tabular-nums">{p.activeLegalDisputes}</TableCell>
                    <TableCell className="tabular-nums">{p.predictedDelayMonths} mo</TableCell>
                    <TableCell>
                      <RiskBadge
                        score={p.riskScore}
                        lowThreshold={lowT}
                        highThreshold={highT}
                        showScore
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="ghost">
                        <Link to="/projects/$projectId" params={{ projectId: p.id }}>
                          Inspect
                          <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="font-display text-base">Model Ops & Retraining</CardTitle>
            <CardDescription>{modelMetrics.version} · {modelMetrics.trainingRows.toLocaleString("en-IN")} parcels</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-[11px] text-muted-foreground">Accuracy</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {modelMetrics.accuracy.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-[11px] text-muted-foreground">F1-Score</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {modelMetrics.f1Score.toFixed(2)}
                </p>
              </div>
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-[11px] text-muted-foreground">ROC-AUC</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {modelMetrics.rocAuc.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-dashed border-border p-3.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                <Upload className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate">{selectedCsv}</span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Click to attach a district parcel CSV batch for incremental retraining.
              </p>
            </div>

            <Button className="w-full" onClick={handleRetrain} disabled={isRetraining}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isRetraining ? "animate-spin" : ""}`} />
              {isRetraining ? "Retraining Ensemble..." : "Retrain Model"}
            </Button>

            <p className="text-[11px] text-muted-foreground">
              Last trained: {modelMetrics.lastTrainedAt}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}