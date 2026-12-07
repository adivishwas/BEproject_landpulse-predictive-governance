import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  Clock,
  Database,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  UserPlus,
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
import { GrievanceResolutionPanel } from "@/components/GrievanceResolutionPanel";
import { RiskBadge, RoleBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { api } from "@/lib/api";
import { useLandPulse } from "@/lib/landpulse-store";
import { getRiskCategory } from "@/lib/risk-engine";

interface DistrictDelayPoint {
  id: string;
  district: string;
  projectName: string;
  delayMonths: number;
  riskScore: number;
}

function DistrictDelayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: DistrictDelayPoint }>;
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-display font-bold text-foreground">{item.district} District</p>
      <p className="mt-0.5 text-muted-foreground">{item.projectName}</p>
      <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-border pt-1.5">
        <span className="text-muted-foreground">Predicted Delay:</span>
        <span className="font-mono font-bold text-foreground">{item.delayMonths} months</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Risk Score:</span>
        <span className="font-mono font-semibold text-primary">{item.riskScore}/100</span>
      </div>
    </div>
  );
}

export function AdminDashboardView() {
  const queryClient = useQueryClient();
  const { projects, projectsLoading, modelMetrics, retrainModel, settings } = useLandPulse();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isRetraining, setIsRetraining] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [showProvPassword, setShowProvPassword] = useState(false);
  const [provRole, setProvRole] = useState<"officer" | "admin" | "public">("officer");
  const [provName, setProvName] = useState("");
  const [provEmail, setProvEmail] = useState("");
  const [provPassword, setProvPassword] = useState("");
  const [provDistrict, setProvDistrict] = useState("Pune");
  const [provDepartment, setProvDepartment] = useState("");
  const [provDesignation, setProvDesignation] = useState("");
  const [resetTarget, setResetTarget] = useState<{
    id: number;
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const adminDbQuery = useQuery({
    queryKey: ["adminDatabase"],
    queryFn: api.getAdminDatabase,
    staleTime: 10_000,
    retry: 1,
  });

  const dbUsers = (adminDbQuery.data?.users ?? []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      (u.district ?? "").toLowerCase().includes(q) ||
      String(u.id).includes(q)
    );
  });

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  // Strictly filter High-Risk Interventions to riskScore >= 70
  const highRiskProjects = projects
    .filter((p) => p.riskScore >= 70)
    .sort((a, b) => b.riskScore - a.riskScore);

  const avgDelay =
    projects.length > 0
      ? (projects.reduce((sum, p) => sum + p.predictedDelayMonths, 0) / projects.length).toFixed(1)
      : "0.0";
  const totalDisputes = projects.reduce((sum, p) => sum + p.activeLegalDisputes, 0);

  const districtDelayData: DistrictDelayPoint[] = projects.slice(0, 8).map((p) => ({
    id: p.id,
    district: p.district,
    projectName: p.name,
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
    {
      name: `Medium (${lowT}-${highT - 1}%)`,
      value: riskCounts.Medium,
      color: "var(--risk-medium)",
    },
    { name: `Low (<${lowT}%)`, value: riskCounts.Low, color: "var(--risk-low)" },
  ];

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleRetrain = async () => {
    if (!selectedFile) {
      toast.error("Please choose a .csv training batch file before retraining.");
      return;
    }
    setIsRetraining(true);
    try {
      const res = await retrainModel(selectedFile);
      toast.success(
        `Model retrained to ${res.metrics.version} (+${res.addedRows} rows) · Accuracy ${res.metrics.accuracy}% · ROC-AUC ${res.metrics.rocAuc}`,
      );
      setSelectedFile(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Model retraining failed.");
    } finally {
      setIsRetraining(false);
    }
  };

  const resetProvisionForm = () => {
    setProvRole("officer");
    setProvName("");
    setProvEmail("");
    setProvPassword("");
    setProvDistrict("Pune");
    setProvDepartment("");
    setProvDesignation("");
    setShowProvPassword(false);
  };

  const handleProvisionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (provName.trim().length < 2 || !provEmail.trim() || provPassword.length < 6) {
      toast.error("Please fill full name, valid email, and a password of at least 6 characters.");
      return;
    }

    setProvisioning(true);
    try {
      const created = await api.createOfficialUser({
        name: provName.trim(),
        email: provEmail.trim(),
        password: provPassword,
        role: provRole,
        district: provDistrict.trim() || undefined,
        department: provDepartment.trim() || undefined,
        designation: provDesignation.trim() || undefined,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
        queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
      ]);
      toast.success(`Provisioned ${created.role} account '${created.email}' in SQL database.`);
      resetProvisionForm();
      setProvisionOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to provision official account.");
    } finally {
      setProvisioning(false);
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 6) {
      toast.error("New password must be at least 6 characters.");
      return;
    }

    setResettingPassword(true);
    try {
      await api.resetUserPassword(resetTarget.id, resetPassword);
      await queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
      toast.success(`Password updated for '${resetTarget.email}' in cloud database.`);
      setResetTarget(null);
      setResetPassword("");
      setShowResetPassword(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setResettingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Governance Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div>
          <p className="font-display text-sm font-semibold text-foreground">
            Governance Access &amp; Official Provisioning
          </p>
          <p className="text-xs text-muted-foreground">
            Add new Government Officers (District Collector / LAO) or System Administrators directly
            into the cloud database.
          </p>
        </div>
        <Button size="sm" onClick={() => setProvisionOpen(true)}>
          <UserPlus className="mr-1.5 h-4 w-4" />
          Add Government Officer / Admin
        </Button>
      </div>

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
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {modelMetrics.version} · ROC-AUC {modelMetrics.rocAuc}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="font-display text-base">
              District-wise Delay Trend (Months)
            </CardTitle>
            <CardDescription>Predicted schedule slippage across priority districts</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {projectsLoading ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading district projections...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={districtDelayData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 45 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="district"
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                    height={65}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip content={<DistrictDelayTooltip />} />
                  <Bar dataKey="delayMonths" name="Predicted Delay (Months)" radius={[6, 6, 0, 0]}>
                    {districtDelayData.map((entry) => (
                      <Cell
                        key={entry.id}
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
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="font-display text-base">Risk Category Distribution</CardTitle>
            <CardDescription>Portfolio split by governance risk threshold</CardDescription>
          </CardHeader>
          <CardContent className="flex h-80 flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height={205}>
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
                <span
                  key={d.name}
                  className="inline-flex items-center gap-1.5 text-muted-foreground"
                >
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
            <CardTitle className="font-display text-base">
              High-Risk Projects Requiring Intervention ({highRiskProjects.length})
            </CardTitle>
            <CardDescription>
              Strictly filtered to corridors with Risk Score &ge; 70 · Click any project for SHAP
              &amp; Eco-Health breakdown
            </CardDescription>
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
                {highRiskProjects.map((p) => (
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
                {highRiskProjects.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      {projectsLoading
                        ? "Loading high-risk corridors..."
                        : "No corridors currently exceed Risk Score >= 70."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="font-display text-base">Model Ops &amp; Retraining</CardTitle>
            <CardDescription>
              {modelMetrics.version} · {modelMetrics.trainingRows.toLocaleString("en-IN")} parcels
            </CardDescription>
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
                <span className="truncate">
                  {selectedFile ? selectedFile.name : "Select RFCTLARR CSV training batch..."}
                </span>
                <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
              </label>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Attach a `.csv` file with RFCTLARR features + `delay_months` / `is_delayed` to
                retrain XGBoost live.
              </p>
            </div>

            <Button
              className="w-full"
              onClick={() => void handleRetrain()}
              disabled={isRetraining || !selectedFile}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isRetraining ? "animate-spin" : ""}`} />
              {isRetraining ? "Training XGBoost Models..." : "Retrain Model"}
            </Button>

            <p className="text-[11px] text-muted-foreground">
              Last trained: {modelMetrics.lastTrainedAt}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Live SQL Database Storage & Registered Users Inspector */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              <CardTitle className="font-display text-base">
                Database Storage Inspector (Live SQL Rows)
              </CardTitle>
              {adminDbQuery.data && (
                <>
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    {adminDbQuery.data.databaseEngine}
                  </span>
                  {adminDbQuery.data.objectStorage?.configured && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                        adminDbQuery.data.objectStorage.connected
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      S3 Bucket: {adminDbQuery.data.objectStorage.bucket} (
                      {adminDbQuery.data.objectStorage.connected ? "Connected" : "Degraded"})
                    </span>
                  )}
                </>
              )}
            </div>
            <CardDescription>
              Inspect live rows committed to the backend SQL database, including newly registered
              accounts
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user ID, email, name..."
                className="w-56 pl-8"
              />
            </div>
            <Button size="sm" onClick={() => setProvisionOpen(true)}>
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
              Provision Officer / Admin
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void adminDbQuery.refetch()}
              disabled={adminDbQuery.isFetching}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${adminDbQuery.isFetching ? "animate-spin" : ""}`}
              />
              Refresh Rows
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {adminDbQuery.data && (
            <div className="grid gap-3 text-xs sm:grid-cols-5">
              <div className="rounded-lg bg-muted/70 p-3">
                <span className="font-mono text-muted-foreground">users</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {adminDbQuery.data.tables.users} rows
                </p>
              </div>
              <div className="rounded-lg bg-muted/70 p-3">
                <span className="font-mono text-muted-foreground">projects</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {adminDbQuery.data.tables.projects} rows
                </p>
              </div>
              <div className="rounded-lg bg-muted/70 p-3">
                <span className="font-mono text-muted-foreground">grievances</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {adminDbQuery.data.tables.grievances} rows
                </p>
              </div>
              <div className="rounded-lg bg-muted/70 p-3">
                <span className="font-mono text-muted-foreground">audit_logs</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {adminDbQuery.data.tables.auditLogs} rows
                </p>
              </div>
              <div className="rounded-lg bg-muted/70 p-3">
                <span className="font-mono text-muted-foreground">model_metadata</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {adminDbQuery.data.tables.modelMetadata} rows
                </p>
              </div>
            </div>
          )}

          {adminDbQuery.isLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Querying live SQL database rows...
            </div>
          ) : adminDbQuery.error ? (
            <p className="py-6 text-center text-xs text-risk-high">
              Unable to load SQL database summary.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>District</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created At (UTC)</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dbUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-mono text-xs font-semibold">#{u.id}</TableCell>
                      <TableCell className="text-xs font-medium">{u.name}</TableCell>
                      <TableCell className="font-mono text-xs">{u.email}</TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell className="text-xs">{u.district || "—"}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            u.isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">
                        {u.createdAt.replace("T", " ").slice(0, 19)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setResetTarget({
                              id: u.id,
                              name: u.name,
                              email: u.email,
                              role: u.role,
                            });
                            setResetPassword("");
                            setShowResetPassword(false);
                          }}
                        >
                          <KeyRound className="mr-1 h-3 w-3" />
                          Reset Password
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {dbUsers.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-6 text-center text-xs text-muted-foreground"
                      >
                        No matching user rows found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={provisionOpen}
        onOpenChange={(open) => {
          setProvisionOpen(open);
          if (!open) resetProvisionForm();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Provision Governance Account</DialogTitle>
            <DialogDescription>
              Create an official Government Officer or System Administrator account directly in the
              cloud database and log it to the SHA-256 audit chain.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => void handleProvisionSubmit(e)}
            autoComplete="off"
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prov-role">Account Role</Label>
                <Select
                  value={provRole}
                  onValueChange={(v) => setProvRole(v as "officer" | "admin" | "public")}
                >
                  <SelectTrigger id="prov-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="officer">Government Officer (LAO)</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                    <SelectItem value="public">Public Citizen</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-district">Assigned District</Label>
                <Input
                  id="prov-district"
                  value={provDistrict}
                  onChange={(e) => setProvDistrict(e.target.value)}
                  placeholder="e.g. Pune, Nashik"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prov-name">Full Name</Label>
                <Input
                  id="prov-name"
                  name="provision_official_name"
                  autoComplete="off"
                  data-lpignore="true"
                  required
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="e.g. Meera Kulkarni"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-email">Official Email</Label>
                <Input
                  id="prov-email"
                  name="provision_official_email"
                  type="email"
                  autoComplete="off"
                  data-lpignore="true"
                  required
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                  placeholder="officer.pune@landpulse.gov.in"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prov-dept">Department (Optional)</Label>
                <Input
                  id="prov-dept"
                  value={provDepartment}
                  onChange={(e) => setProvDepartment(e.target.value)}
                  placeholder="State Land Acquisition Authority"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-desig">Designation (Optional)</Label>
                <Input
                  id="prov-desig"
                  value={provDesignation}
                  onChange={(e) => setProvDesignation(e.target.value)}
                  placeholder="District Collector / LAO"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prov-password">Initial Password</Label>
              <div className="relative">
                <Input
                  id="prov-password"
                  name="provision_initial_password"
                  type={showProvPassword ? "text" : "password"}
                  autoComplete="new-password"
                  data-lpignore="true"
                  required
                  minLength={6}
                  value={provPassword}
                  onChange={(e) => setProvPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowProvPassword((v) => !v)}
                  aria-label={showProvPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showProvPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProvisionOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={provisioning}>
                {provisioning ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="mr-1.5 h-4 w-4" />
                )}
                {provisioning ? "Provisioning..." : "Create Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null);
            setResetPassword("");
            setShowResetPassword(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          {resetTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display">Reset User Password</DialogTitle>
                <DialogDescription>
                  Set a new password for {resetTarget.name} ({resetTarget.email} · {resetTarget.role}
                  ).
                </DialogDescription>
              </DialogHeader>
              <form
                onSubmit={(e) => void handleResetPasswordSubmit(e)}
                autoComplete="off"
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="reset-user-password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="reset-user-password"
                      name="admin_reset_password"
                      type={showResetPassword ? "text" : "password"}
                      autoComplete="new-password"
                      data-lpignore="true"
                      required
                      minLength={6}
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((v) => !v)}
                      aria-label={showResetPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showResetPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setResetTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={resettingPassword}>
                    {resettingPassword ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="mr-1.5 h-4 w-4" />
                    )}
                    {resettingPassword ? "Updating..." : "Update Password"}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      <GrievanceResolutionPanel />
    </div>
  );
}
