import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Download, Loader2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { EvidenceAttachmentButton } from "@/components/EvidenceAttachmentButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { api, type AuditVerifyResult } from "@/lib/api";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "History & Audit Logs — LandPulse AI" },
      {
        name: "description",
        content:
          "SHA-256 tamper-evident governance audit trail, CSV export, and citizen grievance history.",
      },
      { property: "og:title", content: "History & Audit Logs — LandPulse AI" },
      {
        property: "og:description",
        content:
          "Track predictions, simulations, retraining events, and cryptographic chain integrity.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    Submitted: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    Pending: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    "Under Review": "bg-primary/15 text-primary border-primary/25",
    Investigating: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400",
    Escalated: "bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400",
    Resolved: "bg-risk-low-bg text-risk-low border-risk-low/25",
    Rejected: "bg-muted text-muted-foreground border-border",
  };
  const cls = map[status] ?? "bg-muted text-foreground border-border";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}

function HistoryPage() {
  const { currentUser, auditLogs, auditLogsLoading, grievances, grievancesLoading } =
    useLandPulse();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("All");
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<AuditVerifyResult | null>(null);

  if (currentUser?.role === "public") {
    const myGrievances = grievances.filter(
      (g) =>
        g.projectName.toLowerCase().includes(query.toLowerCase()) ||
        g.id.toLowerCase().includes(query.toLowerCase()) ||
        g.title.toLowerCase().includes(query.toLowerCase()) ||
        g.category.toLowerCase().includes(query.toLowerCase()),
    );

    return (
      <AppShell
        title="My Grievance & Activity History"
        subtitle="Track status updates on your submitted land acquisition grievances"
      >
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-display text-base">
                Submitted Grievances ({myGrievances.length})
              </CardTitle>
              <CardDescription>Live status from the District LAO Grievance Desk</CardDescription>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search grievance ID or project..."
                className="w-60 pl-8"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {grievancesLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading submitted grievances...
              </div>
            ) : (
              <>
                {myGrievances.map((g) => (
                  <div key={g.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold text-foreground">
                          {g.projectName} ·{" "}
                          <span className="font-mono text-xs text-primary">{g.id}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {g.category} · {g.district} District · Filed {g.submittedAt}
                        </p>
                      </div>
                      <StatusPill status={g.status} />
                    </div>
                    {g.title && (
                      <p className="mt-2 text-xs font-semibold text-foreground">{g.title}</p>
                    )}
                    <p className="mt-1 text-sm text-foreground/90">{g.description}</p>
                    {g.evidenceUrl && (
                      <div className="mt-2">
                        <EvidenceAttachmentButton evidenceKey={g.evidenceUrl} />
                      </div>
                    )}
                    {g.resolutionNotes && (
                      <p className="mt-2 rounded-md bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
                        <strong>Officer Note:</strong> {g.resolutionNotes}
                      </p>
                    )}
                  </div>
                ))}
                {myGrievances.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No matching grievances found.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const filteredLogs = auditLogs.filter((entry) => {
    const matchesText =
      entry.target.toLowerCase().includes(query.toLowerCase()) ||
      entry.summary.toLowerCase().includes(query.toLowerCase()) ||
      entry.actorName.toLowerCase().includes(query.toLowerCase()) ||
      (entry.recordHash ?? "").toLowerCase().includes(query.toLowerCase());
    const matchesType = typeFilter === "All" || entry.actionType === typeFilter;
    return matchesText && matchesType;
  });

  const handleVerifyIntegrity = async () => {
    setVerifying(true);
    try {
      const res = await api.verifyAuditChain();
      setVerifyResult(res);
      if (res.valid) {
        toast.success(
          `Cryptographic Integrity Verified — All ${res.checkedRecords} audit records intact.`,
        );
      } else {
        toast.error(
          `Integrity Breach Detected at Record #${res.brokenAtId ?? "?"} — Tampering flagged!`,
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify SHA-256 audit chain.");
    } finally {
      setVerifying(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      "ID",
      "Timestamp",
      "Actor",
      "Role",
      "Action",
      "Target",
      "Summary",
      "SHA-256 Hash",
      "Outcome",
    ];
    const rows = filteredLogs.map((l) => [
      l.id,
      l.timestamp,
      l.actorName,
      l.actorRole,
      l.actionType,
      l.target,
      `"${l.summary.replace(/"/g, '""')}"`,
      l.recordHash ?? "",
      l.riskDelta ?? "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "landpulse-audit-logs.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredLogs.length} audit entries to CSV`);
  };

  return (
    <AppShell
      title="History & Audit Logs"
      subtitle="Cryptographically chained SHA-256 governance trail of assessments, simulations, and retraining"
    >
      <div className="space-y-4">
        {verifyResult && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              verifyResult.valid
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                : "border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {verifyResult.valid ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <div>
                <p className="font-display font-bold">
                  {verifyResult.valid
                    ? `Cryptographic Integrity Verified — All ${verifyResult.checkedRecords} audit records intact (SHA-256 chain unbroken).`
                    : `Integrity Breach Detected at Record #${verifyResult.brokenAtId ?? "?"} — Unauthorized database modification flagged.`}
                </p>
                <p className="text-xs opacity-90">{verifyResult.message}</p>
              </div>
            </div>
            {verifyResult.latestHash && (
              <span className="rounded-md bg-background/60 px-2.5 py-1 font-mono text-[11px]">
                head: {verifyResult.latestHash.slice(0, 14)}...
              </span>
            )}
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-display text-base">
                Tamper-Evident Audit Trail ({filteredLogs.length})
              </CardTitle>
              <CardDescription>
                Verify full SHA-256 hash chain integrity or export audit logs for compliance review
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search logs or hash..."
                  className="w-48 pl-8"
                />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Events</SelectItem>
                  <SelectItem value="Assessment">Assessment</SelectItem>
                  <SelectItem value="Simulation">Simulation</SelectItem>
                  <SelectItem value="Model Retrain">Model Retrain</SelectItem>
                  <SelectItem value="Grievance">Grievance</SelectItem>
                  <SelectItem value="Anomaly Alert">Anomaly Alert</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="default"
                onClick={() => void handleVerifyIntegrity()}
                disabled={verifying}
              >
                {verifying ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="mr-1.5 h-4 w-4" />
                )}
                {verifying ? "Verifying Chain..." : "Verify Chain Integrity"}
              </Button>
              <Button variant="outline" size="sm" onClick={exportCsv}>
                <Download className="mr-1.5 h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {auditLogsLoading ? (
              <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading SHA-256 audit ledger...
              </div>
            ) : (
              <TooltipProvider>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Summary</TableHead>
                      <TableHead>SHA-256 Hash</TableHead>
                      <TableHead className="text-right">Action Code</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="font-mono text-xs">{l.id}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {l.timestamp}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{l.actorName}</TableCell>
                        <TableCell>
                          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                            {l.actionType}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-medium">{l.target}</TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">
                          {l.summary}
                        </TableCell>
                        <TableCell>
                          {l.recordHash ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex cursor-help items-center rounded-md border border-border bg-muted/70 px-2 py-0.5 font-mono text-[11px] text-foreground">
                                  sha256: {l.recordHash.slice(0, 8)}...
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-sm space-y-1 font-mono text-[11px]">
                                <p>
                                  <strong>record_hash:</strong> {l.recordHash}
                                </p>
                                {l.prevHash && (
                                  <p>
                                    <strong>prev_hash:</strong> {l.prevHash}
                                  </p>
                                )}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold">
                          {l.riskDelta ?? "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TooltipProvider>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
