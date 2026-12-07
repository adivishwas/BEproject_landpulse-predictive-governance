import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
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
import { useLandPulse } from "@/lib/landpulse-store";
import type { AuditLogEntry, GrievanceRecord } from "@/lib/landpulse-data";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "History & Audit Logs — LandPulse AI" },
      {
        name: "description",
        content: "Governance audit trail, CSV export, and citizen grievance history.",
      },
      { property: "og:title", content: "History & Audit Logs — LandPulse AI" },
      {
        property: "og:description",
        content: "Track predictions, simulations, retraining events, and grievance status.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function StatusPill({ status }: { status: GrievanceRecord["status"] }) {
  const map: Record<GrievanceRecord["status"], string> = {
    Pending: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    "Under Review": "bg-primary/15 text-primary border-primary/25",
    Resolved: "bg-risk-low-bg text-risk-low border-risk-low/25",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${map[status]}`}>
      {status}
    </span>
  );
}

function HistoryPage() {
  const { currentUser, auditLogs, grievances } = useLandPulse();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"All" | AuditLogEntry["actionType"]>("All");

  if (currentUser?.role === "public") {
    const myGrievances = grievances.filter(
      (g) =>
        g.projectName.toLowerCase().includes(query.toLowerCase()) ||
        g.id.toLowerCase().includes(query.toLowerCase()) ||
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
              <CardTitle className="font-display text-base">Submitted Grievances ({myGrievances.length})</CardTitle>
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
            {myGrievances.map((g) => (
              <div key={g.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">
                      {g.projectName} · <span className="font-mono text-xs text-primary">{g.id}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {g.category} · {g.district} District · Filed {g.submittedAt}
                    </p>
                  </div>
                  <StatusPill status={g.status} />
                </div>
                <p className="mt-2.5 text-sm text-foreground/90">{g.description}</p>
              </div>
            ))}
            {myGrievances.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">No matching grievances found.</p>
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
      entry.actorName.toLowerCase().includes(query.toLowerCase());
    const matchesType = typeFilter === "All" || entry.actionType === typeFilter;
    return matchesText && matchesType;
  });

  const exportCsv = () => {
    const headers = ["ID", "Timestamp", "Actor", "Role", "Action", "Target", "Summary", "Delta"];
    const rows = filteredLogs.map((l) => [
      l.id,
      l.timestamp,
      l.actorName,
      l.actorRole,
      l.actionType,
      l.target,
      `"${l.summary.replace(/"/g, '""')}"`,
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
      subtitle="Immutable governance trail of predictions, What-If simulations, and model retraining"
    >
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-base">Audit Trail ({filteredLogs.length})</CardTitle>
            <CardDescription>Filter by event type or export to CSV for compliance review</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search logs..."
                className="w-48 pl-8"
              />
            </div>
            <Select
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as "All" | AuditLogEntry["actionType"])}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Events</SelectItem>
                <SelectItem value="Prediction">Prediction</SelectItem>
                <SelectItem value="Simulation">Simulation</SelectItem>
                <SelectItem value="Model Retrain">Model Retrain</SelectItem>
                <SelectItem value="Assessment">Assessment</SelectItem>
                <SelectItem value="Grievance">Grievance</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Summary</TableHead>
                <TableHead className="text-right">Outcome</TableHead>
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
                  <TableCell className="max-w-xs text-xs text-muted-foreground">{l.summary}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {l.riskDelta ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}