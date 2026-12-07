import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { AdminDashboardView } from "@/components/dashboards/AdminDashboardView";
import { OfficerDashboardView } from "@/components/dashboards/OfficerDashboardView";
import { PublicDashboardView } from "@/components/dashboards/PublicDashboardView";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Governance Dashboard — LandPulse AI" },
      {
        name: "description",
        content: "Role-based predictive land acquisition analytics dashboard.",
      },
      { property: "og:title", content: "Governance Dashboard — LandPulse AI" },
      {
        property: "og:description",
        content: "Dynamic Admin, Officer, and Citizen workspaces for LandPulse AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardRoute,
});

function DashboardRoute() {
  const { currentUser } = useLandPulse();
  const role = currentUser?.role ?? "public";

  const titleMap = {
    admin: "Executive & ML Operations Dashboard",
    officer: "District Officer Assessment Dashboard",
    public: "Citizen Land Acquisition Transparency Portal",
  };

  const subtitleMap = {
    admin: "State-wide delay analytics, risk distribution, and XGBoost retraining controls",
    officer: "District bottleneck diagnostics, risk queue, and field assessment scoring",
    public: "Track compensation & rehabilitation milestones or submit a land acquisition grievance",
  };

  return (
    <AppShell title={titleMap[role]} subtitle={subtitleMap[role]}>
      {role === "admin" && <AdminDashboardView />}
      {role === "officer" && <OfficerDashboardView />}
      {role === "public" && <PublicDashboardView />}
    </AppShell>
  );
}