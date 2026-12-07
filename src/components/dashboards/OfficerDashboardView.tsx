import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLandPulse } from "@/lib/landpulse-store";
import {
  computeRiskAssessment,
  getRiskCategory,
  type LifecycleStage,
  type ProjectType,
} from "@/lib/risk-engine";

export function OfficerDashboardView() {
  const { projects, addProject, settings } = useLandPulse();
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"All" | "High" | "Medium" | "Low">("All");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [district, setDistrict] = useState(settings.defaultDistrict || "Pune");
  const [stateName, setStateName] = useState("Maharashtra");
  const [type, setType] = useState<ProjectType>("Highway");
  const [landArea, setLandArea] = useState(650);
  const [families, setFamilies] = useState(820);
  const [compDisbursed, setCompDisbursed] = useState(55);
  const [disputes, setDisputes] = useState(14);
  const [docScore, setDocScore] = useState(68);
  const [stage, setStage] = useState<LifecycleStage>("Award & Compensation");

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const filtered = projects.filter((p) => {
    const matchesText =
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.district.toLowerCase().includes(query.toLowerCase()) ||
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

  const livePreview = computeRiskAssessment({
    compensationDisbursed: compDisbursed,
    activeLegalDisputes: disputes,
    documentationScore: docScore,
    affectedFamilies: families,
    landAreaHectares: landArea,
    lifecycleStage: stage,
    stakeholderResponsiveness: 6,
  });

  const handleAddProject = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !district.trim()) {
      toast.error("Please enter a project name and district.");
      return;
    }
    const created = addProject({
      name: name.trim(),
      district: district.trim(),
      state: stateName.trim() || "Maharashtra",
      type,
      landAreaHectares: Math.max(1, Number(landArea) || 100),
      affectedFamilies: Math.max(1, Number(families) || 100),
      compensationDisbursed: Math.max(0, Math.min(100, Number(compDisbursed) || 0)),
      activeLegalDisputes: Math.max(0, Math.min(60, Number(disputes) || 0)),
      documentationScore: Math.max(0, Math.min(100, Number(docScore) || 0)),
      stakeholderResponsiveness: 6,
      lifecycleStage: stage,
      lat: 18.8 + ((projects.length % 5) - 2) * 0.65,
      lng: 74.1 + ((projects.length % 4) - 1.5) * 0.85,
    });
    toast.success(`Added "${created.name}" · Auto-calculated Risk Score ${created.riskScore}/100`);
    setName("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">
            District Collector & LAO Risk Queue
          </h2>
          <p className="text-xs text-muted-foreground">
            Monitor land acquisition bottlenecks and log field assessments with automatic ML scoring.
          </p>
        </div>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 h-4 w-4" />
              Add New Project Assessment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle className="font-display">New Project Risk Assessment</DialogTitle>
              <DialogDescription>
                Enter field metrics to auto-compute Risk Score, Delay Probability, and SHAP drivers.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddProject} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="proj-name">Project Name</Label>
                  <Input
                    id="proj-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Pune-Nashik Semi High-Speed Rail Pkg 1"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-district">District</Label>
                  <Input
                    id="proj-district"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-state">State</Label>
                  <Input
                    id="proj-state"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Project Type</Label>
                  <Select value={type} onValueChange={(v) => setType(v as ProjectType)}>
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
                </div>
                <div className="space-y-1.5">
                  <Label>Lifecycle Stage</Label>
                  <Select value={stage} onValueChange={(v) => setStage(v as LifecycleStage)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SIA">SIA</SelectItem>
                      <SelectItem value="Sec 11/19 Notification">Sec 11/19 Notification</SelectItem>
                      <SelectItem value="Award & Compensation">Award & Compensation</SelectItem>
                      <SelectItem value="Possession">Possession</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-area">Land Area (Hectares)</Label>
                  <Input
                    id="proj-area"
                    type="number"
                    min={1}
                    value={landArea}
                    onChange={(e) => setLandArea(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-families">Affected Families</Label>
                  <Input
                    id="proj-families"
                    type="number"
                    min={1}
                    value={families}
                    onChange={(e) => setFamilies(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-comp">Compensation Disbursed (%)</Label>
                  <Input
                    id="proj-comp"
                    type="number"
                    min={0}
                    max={100}
                    value={compDisbursed}
                    onChange={(e) => setCompDisbursed(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="proj-disputes">Active Legal Disputes</Label>
                  <Input
                    id="proj-disputes"
                    type="number"
                    min={0}
                    max={60}
                    value={disputes}
                    onChange={(e) => setDisputes(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="proj-docs">Documentation Score (%)</Label>
                  <Input
                    id="proj-docs"
                    type="number"
                    min={0}
                    max={100}
                    value={docScore}
                    onChange={(e) => setDocScore(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 p-3.5">
                <div>
                  <p className="text-xs font-semibold text-foreground">Live ML Risk Preview</p>
                  <p className="text-xs text-muted-foreground">
                    Delay Probability {livePreview.delayProbability}% · Est.{" "}
                    {livePreview.predictedDelayMonths} months
                  </p>
                </div>
                <RiskBadge score={livePreview.riskScore} showScore />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Assessment</Button>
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
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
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
              <Bar dataKey="severity" name="Bottleneck Index" fill="var(--chart-1)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-base">District Projects Table</CardTitle>
            <CardDescription>Filter by risk severity or search by project ID / district</CardDescription>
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
                  <TableCell className="text-xs">{p.lifecycleStage}</TableCell>
                  <TableCell className="tabular-nums">{p.compensationDisbursed}%</TableCell>
                  <TableCell className="tabular-nums">{p.activeLegalDisputes}</TableCell>
                  <TableCell>
                    <RiskBadge score={p.riskScore} lowThreshold={lowT} highThreshold={highT} showScore />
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
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}