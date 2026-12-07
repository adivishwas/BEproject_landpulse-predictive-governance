import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Search, Send, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { useLandPulse } from "@/lib/landpulse-store";
import type { GrievanceRecord } from "@/lib/landpulse-data";

export function PublicDashboardView() {
  const { projects, submitGrievance, settings } = useLandPulse();
  const [query, setQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? "LP-MH-001");
  const [category, setCategory] = useState<GrievanceRecord["category"]>("Compensation Delay");
  const [description, setDescription] = useState("");

  const matched = projects.filter(
    (p) =>
      p.id.toLowerCase().includes(query.toLowerCase()) ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.district.toLowerCase().includes(query.toLowerCase()),
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      toast.error("Please describe your grievance in at least 10 characters.");
      return;
    }
    const created = submitGrievance({
      projectId: selectedProjectId,
      category,
      description,
    });
    setDescription("");
    toast.success(`Grievance ${created.id} submitted to the District LAO desk.`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">Citizen Transparency Tracker</CardTitle>
            <CardDescription>
              Search infrastructure projects by ID or District to view public compensation & R&R
              progress.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by Project ID (LP-MH-001) or District (Nashik, Pune, Kolhapur)..."
                className="pl-9"
              />
            </div>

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
                        {p.id} · {p.district}, {p.state} · Stage: {p.lifecycleStage}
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
                        <span className="font-semibold tabular-nums">{p.compensationDisbursed}%</span>
                      </div>
                      <Progress value={p.compensationDisbursed} className="h-2" />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-muted-foreground">Rehabilitation (R&R) Progress</span>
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
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Select Project</Label>
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.id} — {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Grievance Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as GrievanceRecord["category"])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Compensation Delay">Compensation Delay</SelectItem>
                    <SelectItem value="Land Valuation">Land Valuation</SelectItem>
                    <SelectItem value="Rehabilitation">Rehabilitation & Resettlement</SelectItem>
                    <SelectItem value="Title Dispute">7/12 Title Dispute</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="grievance-desc">Details & Survey Number</Label>
                <Textarea
                  id="grievance-desc"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Include survey number, award reference, and issue details..."
                />
              </div>

              <Button type="submit" className="w-full">
                <Send className="mr-2 h-4 w-4" />
                Submit Grievance
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}