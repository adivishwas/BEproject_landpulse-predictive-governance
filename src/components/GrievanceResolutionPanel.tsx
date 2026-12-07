import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, MessageSquareText, Search } from "lucide-react";
import { toast } from "sonner";
import { EvidenceAttachmentButton } from "@/components/EvidenceAttachmentButton";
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
import { Textarea } from "@/components/ui/textarea";
import type { GrievanceRecord } from "@/lib/landpulse-data";
import { useLandPulse } from "@/lib/landpulse-store";

const GRIEVANCE_STATUSES = [
  "Submitted",
  "Under Review",
  "Investigating",
  "Escalated",
  "Resolved",
  "Rejected",
] as const;

const GRIEVANCE_PRIORITIES = ["Low", "Medium", "High", "Critical"] as const;

function GrievanceStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Submitted: "bg-risk-medium-bg text-risk-medium border-risk-medium/25",
    "Under Review": "bg-primary/15 text-primary border-primary/25",
    Investigating: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400",
    Escalated: "bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400",
    Resolved: "bg-risk-low-bg text-risk-low border-risk-low/25",
    Rejected: "bg-muted text-muted-foreground border-border",
  };
  const cls = map[status] ?? "bg-muted text-foreground border-border";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}
    >
      {status}
    </span>
  );
}

function PriorityPill({ priority }: { priority?: string | undefined }) {
  const p = priority || "Medium";
  const map: Record<string, string> = {
    Critical: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
    High: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
    Medium: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    Low: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${map[p] ?? map["Medium"]}`}
    >
      {p}
    </span>
  );
}

export function GrievanceResolutionPanel() {
  const { grievances, grievancesLoading, updateGrievance } = useLandPulse();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selected, setSelected] = useState<GrievanceRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<string>("Under Review");
  const [nextPriority, setNextPriority] = useState<"Low" | "Medium" | "High" | "Critical">(
    "Medium",
  );
  const [resolutionNotes, setResolutionNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const openModal = (g: GrievanceRecord) => {
    setSelected(g);
    setNextStatus(g.status);
    setNextPriority((g.priority as "Low" | "Medium" | "High" | "Critical") || "Medium");
    setResolutionNotes(g.resolutionNotes ?? "");
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected?.numericId) {
      toast.error("Unable to identify grievance ID.");
      return;
    }
    setSaving(true);
    try {
      await updateGrievance(selected.numericId, {
        status: nextStatus,
        priority: nextPriority,
        resolution_notes: resolutionNotes.trim(),
      });
      toast.success(
        `Updated ${selected.trackingCode} -> ${nextStatus} (logged in SHA-256 audit chain)`,
      );
      setSelected(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update grievance decision.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = grievances.filter((g) => {
    const q = query.trim().toLowerCase();
    const matchesText =
      !q ||
      g.trackingCode.toLowerCase().includes(q) ||
      g.projectName.toLowerCase().includes(q) ||
      g.citizenName.toLowerCase().includes(q) ||
      g.title.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "All" || g.status === statusFilter;
    return matchesText && matchesStatus;
  });

  const submittedCount = grievances.filter((g) => g.status === "Submitted").length;
  const activeCount = grievances.filter((g) =>
    ["Under Review", "Investigating", "Escalated"].includes(g.status),
  ).length;
  const resolvedCount = grievances.filter((g) => g.status === "Resolved").length;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-primary" />
              <CardTitle className="font-display text-base">
                Citizen Grievance Redressal Desk ({grievances.length})
              </CardTitle>
            </div>
            <CardDescription>
              Review citizen petitions, issue official authority opinions, and update resolution
              status (synced to citizen portal &amp; SHA-256 audit chain)
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ID, citizen, project..."
                className="w-52 pl-8"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Statuses</SelectItem>
                {GRIEVANCE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-muted/60 p-3">
              <span className="text-muted-foreground">Total Grievances</span>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                {grievances.length}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <span className="text-muted-foreground">Awaiting First Review</span>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {submittedCount}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <span className="text-muted-foreground">Active Investigation</span>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-primary">
                {activeCount}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <span className="text-muted-foreground">Resolved</span>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {resolvedCount}
              </p>
            </div>
          </div>

          {grievancesLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading citizen grievances...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Citizen</TableHead>
                    <TableHead>Project &amp; Issue</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Authority Opinion / Note</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs font-semibold">
                        {g.trackingCode}
                        <span className="block font-sans text-[11px] font-normal text-muted-foreground">
                          {g.submittedAt}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium text-foreground">{g.citizenName}</span>
                        {g.citizenEmail && (
                          <span className="block text-[11px] text-muted-foreground">
                            {g.citizenEmail}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-xs text-xs">
                        <p className="font-semibold text-foreground">{g.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {g.projectName} · {g.category}
                          {g.evidenceUrl ? " · 📎 Attachment" : ""}
                        </p>
                      </TableCell>
                      <TableCell>
                        <PriorityPill priority={g.priority} />
                      </TableCell>
                      <TableCell>
                        <GrievanceStatusBadge status={g.status} />
                      </TableCell>
                      <TableCell className="max-w-xs text-xs text-muted-foreground">
                        {g.resolutionNotes ? (
                          <span className="line-clamp-2 text-foreground/90">
                            {g.resolutionNotes}
                          </span>
                        ) : (
                          <span className="italic">Pending official review</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openModal(g)}>
                          Review / Resolve
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        No grievances match your current filter.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display">
                  Review Grievance · {selected.trackingCode}
                </DialogTitle>
                <DialogDescription>
                  {selected.projectName} · Submitted by {selected.citizenName} (
                  {selected.submittedAt})
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                <div className="space-y-1.5 rounded-lg border border-border bg-muted/50 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{selected.title}</span>
                    <span className="rounded bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {selected.category}
                    </span>
                  </div>
                  <p className="leading-relaxed text-muted-foreground">{selected.description}</p>
                  {selected.evidenceUrl && (
                    <div className="pt-1">
                      <EvidenceAttachmentButton evidenceKey={selected.evidenceUrl} />
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Resolution Status</Label>
                    <Select value={nextStatus} onValueChange={setNextStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {GRIEVANCE_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Priority</Label>
                    <Select
                      value={nextPriority}
                      onValueChange={(v) =>
                        setNextPriority(v as "Low" | "Medium" | "High" | "Critical")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {GRIEVANCE_PRIORITIES.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="authority-opinion">
                    Official Authority Opinion / Resolution Notes
                  </Label>
                  <Textarea
                    id="authority-opinion"
                    rows={4}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Enter field inspection findings, Section 26 recalculation order, or official opinion visible to the citizen..."
                  />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    )}
                    {saving ? "Saving Decision..." : "Save Official Decision"}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
