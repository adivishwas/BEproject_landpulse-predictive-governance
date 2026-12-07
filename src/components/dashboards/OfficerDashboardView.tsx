import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AlertOctagon, ArrowUpRight, Loader2, Plus, Search, Trees } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { GrievanceResolutionPanel } from "@/components/GrievanceResolutionPanel";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, type MLPredictResult } from "@/lib/api";
import { useLandPulse } from "@/lib/landpulse-store";
import { getRiskCategory, type LifecycleStage, type ProjectType } from "@/lib/risk-engine";

const newProjectSchema = z.object({
  name: z.string().trim().min(3, "Project name must be at least 3 characters"),
  district: z.string().trim().min(2, "District is required"),
  state: z.string().trim().min(2, "State is required"),
  type: z.enum(["Highway", "Rail", "Metro", "Industrial"]),
  lifecycleStage: z.enum(["SIA", "Sec 11/19 Notification", "Award & Compensation", "Possession"]),
  landAreaHectares: z.number().min(1, "Area must be at least 1 hectare"),
  affectedFamilies: z.number().int().min(0, "Cannot be negative"),
  compensationDisbursed: z.number().min(0).max(100),
  activeLegalDisputes: z.number().int().min(0).max(200),
  documentationScore: z.number().min(0).max(100),
  circleRatePerHectare: z.number().min(1000, "Enter valid Circle Rate (INR/ha)"),
  compensationPerHectare: z.number().min(1000, "Enter valid Compensation Rate (INR/ha)"),
  siaSkipped: z.boolean(),
  // 4 Ecological fields
  wildlifeCorridorKm: z.number().min(0, "Distance cannot be negative"),
  agriculturalLandPct: z.number().min(0).max(100, "Must be 0–100%"),
  nearWaterBody: z.boolean(),
  pollutionRiskLevel: z.enum(["Low", "Medium", "High"]),
});

type NewProjectFormValues = z.infer<typeof newProjectSchema>;

function mapTypeToBackend(type: ProjectType): string {
  switch (type) {
    case "Highway":
      return "Expressway";
    case "Rail":
      return "High-Speed Rail";
    case "Metro":
      return "Metro Rail";
    case "Industrial":
      return "Industrial Corridor";
  }
}

function mapStageToBackendStatus(stage: LifecycleStage): string {
  switch (stage) {
    case "SIA":
      return "SIA Stage";
    case "Sec 11/19 Notification":
      return "Section 11";
    case "Award & Compensation":
      return "Award Declared";
    case "Possession":
      return "Completed";
  }
}

export function OfficerDashboardView() {
  const { projects, projectsLoading, addProject, settings } = useLandPulse();
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"All" | "High" | "Medium" | "Low">("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [mlPreview, setMlPreview] = useState<MLPredictResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const form = useForm<NewProjectFormValues>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: {
      name: "",
      district: settings.defaultDistrict || "Pune",
      state: "Maharashtra",
      type: "Highway",
      lifecycleStage: "Award & Compensation",
      landAreaHectares: 650,
      affectedFamilies: 820,
      compensationDisbursed: 55,
      activeLegalDisputes: 14,
      documentationScore: 68,
      circleRatePerHectare: 5000000,
      compensationPerHectare: 5750000,
      siaSkipped: false,
      wildlifeCorridorKm: 6.5,
      agriculturalLandPct: 42,
      nearWaterBody: false,
      pollutionRiskLevel: "Medium",
    },
  });

  const watched = form.watch();

  // Debounced live XGBoost preview when modal is open
  useEffect(() => {
    if (!modalOpen) return;
    let cancelled = false;
    setPreviewLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const area = Math.max(1, Number(watched.landAreaHectares) || 500);
        const compPct = Math.max(0, Math.min(100, Number(watched.compensationDisbursed) || 0));
        const res = await api.predictRisk({
          area_hectares: area,
          acquired_hectares: Number(((area * compPct) / 100).toFixed(1)),
          affected_families: Math.max(0, Number(watched.affectedFamilies) || 0),
          sia_completed: watched.lifecycleStage !== "SIA" && !watched.siaSkipped,
          sia_skipped: Boolean(watched.siaSkipped),
          section_11_issued: watched.lifecycleStage !== "SIA",
          consent_percentage: watched.siaSkipped ? 38 : 68,
          litigation_cases: Math.max(0, Number(watched.activeLegalDisputes) || 0),
          pending_mutation_pct: Math.max(0, 100 - (Number(watched.documentationScore) || 0)),
          environmental_clearance_status: "Pending",
          forest_land_pct: watched.wildlifeCorridorKm < 3 ? 18 : 4,
          wildlife_corridor_km: Math.max(0, Number(watched.wildlifeCorridorKm) || 0),
          agricultural_land_pct: Math.max(
            0,
            Math.min(100, Number(watched.agriculturalLandPct) || 0),
          ),
          circle_rate_per_hectare: Math.max(1000, Number(watched.circleRatePerHectare) || 5000000),
          compensation_per_hectare: Math.max(
            1000,
            Number(watched.compensationPerHectare) || 5500000,
          ),
        });
        if (!cancelled) setMlPreview(res);
      } catch {
        // Keep previous preview quietly while typing
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    modalOpen,
    watched.landAreaHectares,
    watched.affectedFamilies,
    watched.compensationDisbursed,
    watched.activeLegalDisputes,
    watched.documentationScore,
    watched.lifecycleStage,
    watched.siaSkipped,
    watched.wildlifeCorridorKm,
    watched.agriculturalLandPct,
    watched.circleRatePerHectare,
    watched.compensationPerHectare,
  ]);

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const filtered = projects.filter((p) => {
    const matchesText =
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.district.toLowerCase().includes(query.toLowerCase()) ||
      p.projectCode.toLowerCase().includes(query.toLowerCase()) ||
      p.id.toLowerCase().includes(query.toLowerCase());
    const cat = getRiskCategory(p.riskScore, lowT, highT);
    const matchesRisk = riskFilter === "All" || cat === riskFilter;
    return matchesText && matchesRisk;
  });

  const bottleneckData = [
    {
      driver: "Legal Disputes",
      severity: Math.round(
        projects.reduce((s, p) => s + Math.min(100, p.activeLegalDisputes * 2.5), 0) /
          Math.max(1, projects.length),
      ),
    },
    {
      driver: "Compensation Lag",
      severity: Math.round(
        projects.reduce((s, p) => s + (100 - p.compensationDisbursed), 0) /
          Math.max(1, projects.length),
      ),
    },
    {
      driver: "SIA & Stakeholder",
      severity: Math.round(
        projects.reduce((s, p) => s + (10 - p.stakeholderResponsiveness) * 10, 0) /
          Math.max(1, projects.length),
      ),
    },
    {
      driver: "Documentation",
      severity: Math.round(
        projects.reduce((s, p) => s + (100 - p.documentationScore), 0) /
          Math.max(1, projects.length),
      ),
    },
  ];

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const acquired = Number(
        ((values.landAreaHectares * values.compensationDisbursed) / 100).toFixed(1),
      );
      const disbursedRate = Math.round(
        (values.compensationPerHectare * values.compensationDisbursed) / 100,
      );
      const created = await addProject({
        name: values.name,
        district: values.district,
        state: values.state,
        project_type: mapTypeToBackend(values.type),
        status: mapStageToBackendStatus(values.lifecycleStage),
        area_hectares: values.landAreaHectares,
        acquired_hectares: acquired,
        affected_families: values.affectedFamilies,
        sia_completed: values.lifecycleStage !== "SIA" && !values.siaSkipped,
        sia_skipped: values.siaSkipped,
        section_11_issued: values.lifecycleStage !== "SIA",
        consent_percentage: values.siaSkipped ? 38 : 68,
        litigation_cases: values.activeLegalDisputes,
        pending_mutation_pct: Math.max(0, 100 - values.documentationScore),
        environmental_clearance_status:
          values.wildlifeCorridorKm < 3 || values.pollutionRiskLevel === "High"
            ? "Pending"
            : "Approved",
        forest_land_pct: values.wildlifeCorridorKm < 3 ? 18 : 4,
        rr_package_status: values.compensationDisbursed >= 75 ? "Disbursed" : "Approved",
        circle_rate_per_hectare: values.circleRatePerHectare,
        compensation_per_hectare: values.compensationPerHectare,
        disbursed_compensation_per_hectare: disbursedRate,
        wildlife_corridor_km: values.wildlifeCorridorKm,
        agricultural_land_pct: values.agriculturalLandPct,
        near_water_body: values.nearWaterBody,
        pollution_risk_level: values.pollutionRiskLevel,
      });

      toast.success(
        `Saved "${created.name}" (${created.projectCode}) · XGBoost Risk ${created.riskScore}/100 · Eco-Score ${created.ecoSustainabilityScore}/100`,
      );
      form.reset();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save project assessment.");
    }
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">
            District Collector &amp; LAO Risk Queue
          </h2>
          <p className="text-xs text-muted-foreground">
            Monitor land acquisition bottlenecks and log field assessments with automatic XGBoost,
            Eco-Health &amp; Valuation Anomaly scoring.
          </p>
        </div>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              Add New Project Assessment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="font-display">
                New Project Risk &amp; Eco-Health Assessment
              </DialogTitle>
              <DialogDescription>
                Enter RFCTLARR acquisition, valuation, and ecological parameters for live XGBoost
                &amp; sustainability scoring.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="proj-name">Project Name</Label>
                  <Input
                    id="proj-name"
                    placeholder="e.g. Pune-Nashik Semi High-Speed Rail Pkg 1"
                    {...form.register("name")}
                  />
                  {form.formState.errors.name && (
                    <p className="text-xs text-risk-high">{form.formState.errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-district">District</Label>
                  <Input id="proj-district" {...form.register("district")} />
                  {form.formState.errors.district && (
                    <p className="text-xs text-risk-high">
                      {form.formState.errors.district.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-state">State</Label>
                  <Input id="proj-state" {...form.register("state")} />
                  {form.formState.errors.state && (
                    <p className="text-xs text-risk-high">{form.formState.errors.state.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Project Type</Label>
                  <Controller
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Highway">Highway</SelectItem>
                          <SelectItem value="Rail">Rail</SelectItem>
                          <SelectItem value="Metro">Metro</SelectItem>
                          <SelectItem value="Industrial">Industrial</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Lifecycle Stage</Label>
                  <Controller
                    control={form.control}
                    name="lifecycleStage"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SIA">SIA</SelectItem>
                          <SelectItem value="Sec 11/19 Notification">
                            Sec 11/19 Notification
                          </SelectItem>
                          <SelectItem value="Award & Compensation">
                            Award &amp; Compensation
                          </SelectItem>
                          <SelectItem value="Possession">Possession</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-area">Land Area (Hectares)</Label>
                  <Input
                    id="proj-area"
                    type="number"
                    min={1}
                    {...form.register("landAreaHectares", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-families">Affected Families</Label>
                  <Input
                    id="proj-families"
                    type="number"
                    min={0}
                    {...form.register("affectedFamilies", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-comp">Compensation Disbursed (%)</Label>
                  <Input
                    id="proj-comp"
                    type="number"
                    min={0}
                    max={100}
                    {...form.register("compensationDisbursed", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-disputes">Active Legal Disputes</Label>
                  <Input
                    id="proj-disputes"
                    type="number"
                    min={0}
                    max={200}
                    {...form.register("activeLegalDisputes", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proj-docs">Documentation Score (%)</Label>
                  <Input
                    id="proj-docs"
                    type="number"
                    min={0}
                    max={100}
                    {...form.register("documentationScore", { valueAsNumber: true })}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                  <div>
                    <Label htmlFor="sia-skipped" className="text-xs font-medium">
                      SIA Stage Skipped?
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Triggers compliance audit flag
                    </p>
                  </div>
                  <Controller
                    control={form.control}
                    name="siaSkipped"
                    render={({ field }) => (
                      <Switch
                        id="sia-skipped"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="circle-rate">District Circle Rate (INR/ha)</Label>
                  <Input
                    id="circle-rate"
                    type="number"
                    min={1000}
                    {...form.register("circleRatePerHectare", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="comp-rate">Approved Compensation (INR/ha)</Label>
                  <Input
                    id="comp-rate"
                    type="number"
                    min={1000}
                    {...form.register("compensationPerHectare", { valueAsNumber: true })}
                  />
                </div>
              </div>

              {/* 4 Ecological Fields Section */}
              <div className="space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Trees className="h-4 w-4" />
                  Eco-Health &amp; Sustainability Parameters
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="eco-wildlife">Wildlife Corridor Distance (km)</Label>
                    <Input
                      id="eco-wildlife"
                      type="number"
                      step="0.1"
                      min={0}
                      {...form.register("wildlifeCorridorKm", { valueAsNumber: true })}
                    />
                    {form.formState.errors.wildlifeCorridorKm && (
                      <p className="text-xs text-risk-high">
                        {form.formState.errors.wildlifeCorridorKm.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="eco-agri">Agricultural / Irrigated Land (%)</Label>
                    <Input
                      id="eco-agri"
                      type="number"
                      min={0}
                      max={100}
                      {...form.register("agriculturalLandPct", { valueAsNumber: true })}
                    />
                    {form.formState.errors.agriculturalLandPct && (
                      <p className="text-xs text-risk-high">
                        {form.formState.errors.agriculturalLandPct.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label>Dust/Noise Pollution Risk Level</Label>
                    <Controller
                      control={form.control}
                      name="pollutionRiskLevel"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2">
                    <div>
                      <Label htmlFor="eco-water" className="text-xs font-medium">
                        Near Water Body
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        River, lake, or coastal zone
                      </p>
                    </div>
                    <Controller
                      control={form.control}
                      name="nearWaterBody"
                      render={({ field }) => (
                        <Switch
                          id="eco-water"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 p-3.5">
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-foreground">
                      Live XGBoost ML Risk Preview
                    </p>
                    {previewLoading && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Delay Probability {mlPreview?.delayProbabilityPct ?? 0}% · Est.{" "}
                    {mlPreview?.predictedDelayMonths ?? 0} months
                  </p>
                </div>
                <RiskBadge score={mlPreview?.riskScore ?? 50} showScore />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  {form.formState.isSubmitting ? "Saving..." : "Save Assessment"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Bottleneck Breakdown Index</CardTitle>
          <CardDescription>
            Average risk severity (0–100) across the four primary land acquisition bottlenecks
          </CardDescription>
        </CardHeader>
        <CardContent className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bottleneckData} layout="vertical" margin={{ left: 24, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <YAxis
                type="category"
                dataKey="driver"
                width={118}
                tick={{ fontSize: 12, fill: "var(--foreground)" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="severity"
                name="Bottleneck Index"
                fill="var(--chart-1)"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-base">District Projects Table</CardTitle>
            <CardDescription>
              Filter by risk severity or search by project code / district
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search project or district..."
                className="w-56 pl-8"
              />
            </div>
            <Select
              value={riskFilter}
              onValueChange={(v) => setRiskFilter(v as "All" | "High" | "Medium" | "Low")}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Risks</SelectItem>
                <SelectItem value="High">High Risk</SelectItem>
                <SelectItem value="Medium">Medium Risk</SelectItem>
                <SelectItem value="Low">Low Risk</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>District</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Comp %</TableHead>
                <TableHead>Disputes</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to="/projects/$projectId"
                        params={{ projectId: p.id }}
                        className="hover:text-primary hover:underline"
                      >
                        {p.name}
                      </Link>
                      {p.corruptionFlag && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-400">
                          <AlertOctagon className="h-3 w-3" />
                          Valuation Anomaly
                        </span>
                      )}
                    </div>
                    <span className="block font-mono text-[11px] text-muted-foreground">
                      {p.projectCode}
                    </span>
                  </TableCell>
                  <TableCell>{p.district}</TableCell>
                  <TableCell className="text-xs">{p.status}</TableCell>
                  <TableCell className="tabular-nums">{p.compensationDisbursed}%</TableCell>
                  <TableCell className="tabular-nums">{p.activeLegalDisputes}</TableCell>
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
                        SHAP
                        <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                    {projectsLoading ? "Loading projects..." : "No matching corridors found."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <GrievanceResolutionPanel />
    </div>
  );
}
