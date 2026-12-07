import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertOctagon, ArrowUpRight, Loader2, MapPin, Trees } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLandPulse } from "@/lib/landpulse-store";
import type { LandProject } from "@/lib/landpulse-data";
import { getRiskCategory, type ProjectType } from "@/lib/risk-engine";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "GIS Corridor Risk Map — LandPulse AI" },
      {
        name: "description",
        content:
          "Interactive geospatial risk map plotting Indian infrastructure land acquisition corridors with color-coded risk pins and filters.",
      },
      { property: "og:title", content: "GIS Corridor Risk Map — LandPulse AI" },
      {
        property: "og:description",
        content: "Geospatial monitoring for Maharashtra, Gujarat, and Karnataka corridors.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GisMapPage,
});

// Mercator-like projection tuned for Western & Southern India (Lat 12..24, Lng 70..81)
function projectCoord(lat: number, lng: number) {
  const minLng = 70.5;
  const maxLng = 80.8;
  const minLat = 12.2;
  const maxLat = 23.4;
  const x = ((lng - minLng) / (maxLng - minLng)) * 720 + 40;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 460 + 30;
  return { x: Math.max(40, Math.min(760, x)), y: Math.max(30, Math.min(490, y)) };
}

function GisMapPage() {
  const { projects, projectsLoading, settings } = useLandPulse();
  const [riskFilter, setRiskFilter] = useState<"All" | "High" | "Medium" | "Low">("All");
  const [typeFilter, setTypeFilter] = useState<"All" | ProjectType>("All");
  const [selectedProject, setSelectedProject] = useState<LandProject | null>(null);

  const lowT = settings.lowRiskThreshold;
  const highT = settings.highRiskThreshold;

  const visibleProjects = projects.filter((p) => {
    const cat = getRiskCategory(p.riskScore, lowT, highT);
    const matchRisk = riskFilter === "All" || cat === riskFilter;
    const matchType = typeFilter === "All" || p.type === typeFilter;
    return matchRisk && matchType;
  });

  return (
    <AppShell
      title="GIS Corridor Risk Map"
      subtitle="Interactive Western & Southern India corridor overlay — click any pin for project telemetry"
    >
      <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 font-display text-base">
                <span>Geospatial Acquisition Overlay ({visibleProjects.length} corridors)</span>
                {projectsLoading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </CardTitle>
              <CardDescription>
                Filter pins by risk severity or infrastructure sector
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v as "All" | ProjectType)}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Sectors</SelectItem>
                  <SelectItem value="Highway">Highway</SelectItem>
                  <SelectItem value="Rail">Rail</SelectItem>
                  <SelectItem value="Metro">Metro</SelectItem>
                  <SelectItem value="Industrial">Industrial</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-hidden rounded-xl border border-border bg-muted/40">
              <svg
                viewBox="0 0 800 520"
                className="h-[460px] w-full select-none sm:h-[520px]"
                role="img"
                aria-label="Interactive GIS Risk Map of Indian Infrastructure Projects"
              >
                {/* Graticule grid */}
                {[100, 200, 300, 400, 500, 600, 700].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={520}
                    stroke="var(--border)"
                    strokeDasharray="3 4"
                  />
                ))}
                {[80, 160, 240, 320, 400, 480].map((y) => (
                  <line
                    key={y}
                    x1={0}
                    y1={y}
                    x2={800}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3 4"
                  />
                ))}

                {/* Stylized Western & Peninsular India Region Polygons */}
                <path
                  d="M 110 70 L 265 65 L 315 135 L 250 185 L 175 180 L 125 140 Z"
                  fill="var(--card)"
                  stroke="var(--border)"
                  strokeWidth="1.5"
                />
                <text x="175" y="128" className="fill-muted-foreground text-[11px] font-semibold">
                  GUJARAT
                </text>

                <path
                  d="M 190 182 L 320 140 L 660 155 L 700 220 L 600 295 L 440 315 L 295 355 L 220 330 L 195 250 Z"
                  fill="var(--accent)"
                  fillOpacity="0.45"
                  stroke="var(--primary)"
                  strokeOpacity="0.45"
                  strokeWidth="1.75"
                />
                <text x="415" y="230" className="fill-primary text-xs font-bold tracking-widest">
                  MAHARASHTRA
                </text>

                <path
                  d="M 275 355 L 440 318 L 570 340 L 650 455 L 540 495 L 355 470 L 295 405 Z"
                  fill="var(--card)"
                  stroke="var(--border)"
                  strokeWidth="1.5"
                />
                <text x="435" y="425" className="fill-muted-foreground text-[11px] font-semibold">
                  KARNATAKA
                </text>

                {/* Corridor polylines connecting key Maharashtra hubs */}
                <polyline
                  points={`${projectCoord(19.9975, 73.7898).x},${projectCoord(19.9975, 73.7898).y} ${projectCoord(19.8762, 75.3433).x},${projectCoord(19.8762, 75.3433).y} ${projectCoord(21.1458, 79.0882).x},${projectCoord(21.1458, 79.0882).y}`}
                  fill="none"
                  stroke="var(--primary)"
                  strokeOpacity="0.3"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />

                {/* Project Pins */}
                {visibleProjects.map((proj) => {
                  const { x, y } = projectCoord(proj.lat, proj.lng);
                  const cat = getRiskCategory(proj.riskScore, lowT, highT);
                  const fill =
                    cat === "High"
                      ? "var(--risk-high)"
                      : cat === "Medium"
                        ? "var(--risk-medium)"
                        : "var(--risk-low)";
                  const isSelected = selectedProject?.id === proj.id;

                  return (
                    <g
                      key={proj.id}
                      transform={`translate(${x}, ${y})`}
                      onClick={() => setSelectedProject(proj)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`${proj.name} (${cat} risk, score ${proj.riskScore})`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setSelectedProject(proj);
                      }}
                    >
                      {cat === "High" && <circle r={16} fill={fill} fillOpacity={0.18} />}
                      <circle
                        r={isSelected ? 11 : 8.5}
                        fill={fill}
                        stroke="var(--card)"
                        strokeWidth="2.5"
                      />
                      <text x={12} y={4} className="fill-foreground text-[10px] font-semibold">
                        {proj.district}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card/90 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-risk-high" />
                    High Risk (&ge;{highT}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-risk-medium" />
                    Medium Risk ({lowT}–{highT - 1}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-risk-low" />
                    Low Risk (&lt;{lowT}%)
                  </span>
                </div>
                <span className="text-muted-foreground">
                  Click any pin to open slide-over details
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Sheet
        open={Boolean(selectedProject)}
        onOpenChange={(open) => !open && setSelectedProject(null)}
      >
        <SheetContent className="overflow-y-auto sm:max-w-md">
          {selectedProject && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <span className="font-mono text-xs text-muted-foreground">
                    {selectedProject.projectCode}
                  </span>
                </div>
                <SheetTitle className="font-display text-lg">{selectedProject.name}</SheetTitle>
                <SheetDescription>
                  {selectedProject.district}, {selectedProject.state} ·{" "}
                  {selectedProject.rawProjectType}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-5">
                {selectedProject.corruptionFlag && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    Valuation Anomaly ({selectedProject.deviationPct > 0 ? "+" : ""}
                    {selectedProject.deviationPct.toFixed(1)}% vs Circle Rate)
                  </div>
                )}

                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">ML Delay Prediction</p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums">
                      {selectedProject.predictedDelayMonths} months
                    </p>
                  </div>
                  <RiskBadge
                    score={selectedProject.riskScore}
                    lowThreshold={lowT}
                    highThreshold={highT}
                    showScore
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Land Area</p>
                    <p className="mt-1 font-semibold">{selectedProject.landAreaHectares} ha</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Affected Families</p>
                    <p className="mt-1 font-semibold">
                      {selectedProject.affectedFamilies.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Active Legal Disputes</p>
                    <p className="mt-1 font-semibold">{selectedProject.activeLegalDisputes}</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-muted-foreground">Lifecycle Stage</p>
                    <p className="mt-1 font-semibold">{selectedProject.lifecycleStage}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-muted-foreground">Compensation Disbursed</span>
                      <span className="font-semibold">
                        {selectedProject.compensationDisbursed}%
                      </span>
                    </div>
                    <Progress value={selectedProject.compensationDisbursed} className="h-2" />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-muted-foreground">Documentation Score</span>
                      <span className="font-semibold">{selectedProject.documentationScore}%</span>
                    </div>
                    <Progress value={selectedProject.documentationScore} className="h-2" />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Trees className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Eco-Health Score
                  </span>
                  <span className="font-semibold text-foreground">
                    {selectedProject.ecoSustainabilityScore}/100 · {selectedProject.ecoVerdict}
                  </span>
                </div>

                <Button asChild className="w-full">
                  <Link to="/projects/$projectId" params={{ projectId: selectedProject.id }}>
                    Open Full SHAP Explainability Report
                    <ArrowUpRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
