import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Landmark,
  Loader2,
  MessageSquareText,
  Paperclip,
  Search,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { EvidenceAttachmentButton } from "@/components/EvidenceAttachmentButton";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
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
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useLandPulse } from "@/lib/landpulse-store";

function formatInrPerHa(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function PublicDashboardView() {
  const { projects, projectsLoading, grievances, grievancesLoading, submitGrievance, settings } =
    useLandPulse();
  const [query, setQuery] = useState("");
  const [ledgerQuery, setLedgerQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [category, setCategory] = useState("Compensation Dispute");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const ledgerQueryResult = useQuery({
    queryKey: ["publicLedger"],
    queryFn: () => api.getPublicLedger(),
    staleTime: 30_000,
    retry: 1,
  });

  useEffect(() => {
    if (projects.length > 0 && !projects.some((p) => p.id === selectedProjectId)) {
      const first = projects[0];
      if (first) setSelectedProjectId(first.id);
    }
  }, [projects, selectedProjectId]);

  const matched = projects.filter(
    (p) =>
      p.id.toLowerCase().includes(query.toLowerCase()) ||
      p.projectCode.toLowerCase().includes(query.toLowerCase()) ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.district.toLowerCase().includes(query.toLowerCase()),
  );

  const ledgerRecords = (ledgerQueryResult.data?.records ?? []).filter((r) => {
    const q = ledgerQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.district.toLowerCase().includes(q) ||
      r.projectName.toLowerCase().includes(q) ||
      r.projectCode.toLowerCase().includes(q) ||
      r.state.toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4) {
      toast.error("Please enter a concise subject title (at least 4 characters).");
      return;
    }
    if (description.trim().length < 10) {
      toast.error("Please describe your grievance in at least 10 characters.");
      return;
    }
    const targetProject = projects.find((p) => p.id === selectedProjectId);
    setSubmitting(true);
    try {
      let evidenceUrl: string | null = null;
      if (evidenceFile) {
        const uploaded = await api.uploadStorageFile(evidenceFile, "grievances");
        evidenceUrl = uploaded.objectKey;
      }

      await submitGrievance({
        projectId: targetProject?.numericId ?? null,
        category,
        title: title.trim(),
        description: description.trim(),
        evidenceUrl,
        priority: "Medium",
      });
      setTitle("");
      setDescription("");
      setEvidenceFile(null);
      setFileInputKey((k) => k + 1);
      toast.success("Grievance submitted to the District LAO desk and recorded in audit chain.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit grievance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Citizen Transparency Tracker</CardTitle>
              <CardDescription>
                Search infrastructure projects by Code or District to view public compensation &amp;
                R&amp;R progress.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by Project Code (MH-SAM-002) or District (Pune, Kolhapur, Palghar)..."
                  className="pl-9"
                />
              </div>

              {projectsLoading ? (
                <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading public project tracker...
                </div>
              ) : (
                <div className="space-y-3">
                  {matched.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link
                            to="/projects/$projectId"
                            params={{ projectId: p.id }}
                            className="font-display text-sm font-bold text-foreground hover:text-primary hover:underline"
                          >
                            {p.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {p.projectCode} · {p.district}, {p.state} · Stage: {p.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <RiskBadge
                            score={p.riskScore}
                            lowThreshold={settings.lowRiskThreshold}
                            highThreshold={settings.highRiskThreshold}
                          />
                          <Button asChild size="sm" variant="ghost">
                            <Link to="/projects/$projectId" params={{ projectId: p.id }}>
                              View
                              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-muted-foreground">Compensation Disbursed</span>
                            <span className="font-semibold tabular-nums">
                              {p.compensationDisbursed}%
                            </span>
                          </div>
                          <Progress value={p.compensationDisbursed} className="h-2" />
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-muted-foreground">
                              Rehabilitation (R&amp;R) Progress
                            </span>
                            <span className="font-semibold tabular-nums">{p.rehabProgress}%</span>
                          </div>
                          <Progress value={p.rehabProgress} className="h-2" />
                        </div>
                      </div>
                    </div>
                  ))}
                  {matched.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No projects match "{query}".
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Submit Grievance / Feedback</CardTitle>
              <CardDescription>
                File a compensation, valuation, or rehabilitation ticket directly with the LAO desk.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Select Project</Label>
                  <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a project..." />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.projectCode} — {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Grievance Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Compensation Dispute">Compensation Dispute</SelectItem>
                      <SelectItem value="Skipped SIA / Consent">Skipped SIA / Consent</SelectItem>
                      <SelectItem value="Environmental / Water Impact">
                        Environmental / Water Impact
                      </SelectItem>
                      <SelectItem value="R&R Entitlement">R&amp;R Entitlement</SelectItem>
                      <SelectItem value="Land Record / 7-12 Mismatch">
                        7/12 Land Record Mismatch
                      </SelectItem>
                      <SelectItem value="Corruption / Bribery Allegation">
                        Corruption / Valuation Irregularity
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="grievance-title">Subject Title</Label>
                  <Input
                    id="grievance-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Pending solatium award for Survey No. 142"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="grievance-desc">Details &amp; Survey Number</Label>
                  <Textarea
                    id="grievance-desc"
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Include survey number, award reference, and issue details..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="grievance-evidence">
                    Supporting Evidence Document (Optional · Cloud S3 Storage)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      key={fileInputKey}
                      id="grievance-evidence"
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx"
                      onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                      className="text-xs file:mr-2 file:rounded file:border-0 file:bg-primary/10 file:px-2 file:py-1 file:text-xs file:font-medium file:text-primary"
                    />
                    {evidenceFile && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 shrink-0"
                        onClick={() => {
                          setEvidenceFile(null);
                          setFileInputKey((k) => k + 1);
                        }}
                        aria-label="Clear selected evidence file"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {evidenceFile && (
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Paperclip className="h-3 w-3 text-primary" />
                      {evidenceFile.name} ({Math.max(1, Math.round(evidenceFile.size / 1024))} KB)
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  {submitting ? "Submitting..." : "Submit Grievance"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Citizen's Live Submitted Grievances & Officer Opinions */}
          <Card className="mt-6">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-primary" />
                  <CardTitle className="font-display text-base">
                    My Grievances &amp; Official Responses ({grievances.length})
                  </CardTitle>
                </div>
                <Button asChild size="sm" variant="ghost">
                  <Link to="/history">
                    All
                    <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
              <CardDescription>
                Live ticket status and official opinions issued by the District Collector / LAO
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {grievancesLoading ? (
                <div className="flex items-center justify-center py-6 text-xs text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading your grievance tickets...
                </div>
              ) : grievances.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No grievances submitted yet. Use the form above to file one.
                </p>
              ) : (
                grievances.slice(0, 4).map((g) => (
                  <div
                    key={g.id}
                    className="rounded-lg border border-border bg-muted/30 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-primary">{g.trackingCode}</span>
                      <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold">
                        {g.status}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-foreground">{g.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {g.projectName} · {g.submittedAt}
                    </p>
                    {g.evidenceUrl && (
                      <div className="mt-2">
                        <EvidenceAttachmentButton evidenceKey={g.evidenceUrl} />
                      </div>
                    )}
                    {g.resolutionNotes ? (
                      <p className="mt-2 rounded bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-900 dark:text-emerald-200">
                        <strong>Officer Opinion:</strong> {g.resolutionNotes}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] italic text-muted-foreground">
                        Awaiting District Collector / LAO opinion
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Public Compensation Transparency Ledger */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-primary" />
              <CardTitle className="font-display text-base">
                Public Compensation Transparency Ledger
              </CardTitle>
            </div>
            <CardDescription>
              Verify official District Circle Rates against Approved &amp; Disbursed compensation
              payouts across corridors
            </CardDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={ledgerQuery}
              onChange={(e) => setLedgerQuery(e.target.value)}
              placeholder="Filter district or project..."
              className="w-60 pl-8"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {ledgerQueryResult.data && (
            <div className="grid gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-muted/60 p-3">
                <span className="text-muted-foreground">Published Corridors</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  {ledgerQueryResult.data.totalProjects}
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <span className="text-muted-foreground">Parity / SIA Flags</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {ledgerQueryResult.data.flaggedProjects}
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <span className="text-muted-foreground">Total Approved Value</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                  ₹{ledgerQueryResult.data.totalApprovedCrores.toLocaleString("en-IN")} Cr
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <span className="text-muted-foreground">Total Disbursed</span>
                <p className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  ₹{ledgerQueryResult.data.totalDisbursedCrores.toLocaleString("en-IN")} Cr
                </p>
              </div>
            </div>
          )}

          {ledgerQueryResult.isLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading Public Compensation Transparency Ledger...
            </div>
          ) : ledgerQueryResult.error ? (
            <p className="py-6 text-center text-xs text-risk-high">
              Unable to load Public Compensation Transparency Ledger.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>District</TableHead>
                    <TableHead>Project Name</TableHead>
                    <TableHead>Official Circle Rate (INR/ha)</TableHead>
                    <TableHead>Approved Rate (INR/ha)</TableHead>
                    <TableHead>Disbursed %</TableHead>
                    <TableHead>Fairness Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledgerRecords.map((r) => (
                    <TableRow key={r.projectId}>
                      <TableCell className="text-xs font-medium">
                        {r.district}
                        <span className="block text-[11px] text-muted-foreground">{r.state}</span>
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        <Link
                          to="/projects/$projectId"
                          params={{ projectId: String(r.projectId) }}
                          className="hover:text-primary hover:underline"
                        >
                          {r.projectName}
                        </Link>
                        <span className="block font-mono text-[11px] text-muted-foreground">
                          {r.projectCode}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {formatInrPerHa(r.circleRatePerHectare)}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {formatInrPerHa(r.approvedCompensationPerHectare)}
                        <span className="block text-[11px] text-muted-foreground">
                          {r.deviationPct > 0 ? "+" : ""}
                          {r.deviationPct.toFixed(1)}% vs circle rate
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold tabular-nums">
                        {r.disbursementRatioPct}%
                      </TableCell>
                      <TableCell>
                        {r.corruptionFlag ? (
                          <span
                            title={r.anomalyReason ?? "Flagged valuation or SIA irregularity"}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                          >
                            <AlertOctagon className="h-3 w-3" />
                            Flagged Anomaly
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            Fair Parity
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {ledgerRecords.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        No ledger records match "{ledgerQuery}".
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
