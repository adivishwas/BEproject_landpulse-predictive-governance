import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — LandPulse AI" },
      {
        name: "description",
        content: "Configure notifications, ML risk thresholds, FastAPI endpoint, and Dark Mode.",
      },
      { property: "og:title", content: "Settings — LandPulse AI" },
      {
        property: "og:description",
        content: "Role-specific governance controls and appearance preferences.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { currentUser, settings, updateSettings } = useLandPulse();
  const isAdmin = currentUser?.role === "admin";

  return (
    <AppShell
      title="Settings & Governance Controls"
      subtitle="Manage alert delivery, role-specific ML parameters, and display theme"
    >
      <Tabs defaultValue="notifications" className="space-y-4">
        <TabsList>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="role-controls">
            {isAdmin ? "ML & Risk Controls" : "Workspace Preferences"}
          </TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
        </TabsList>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Alert & Escalation Channels</CardTitle>
              <CardDescription>Choose how high-risk land acquisition alerts are delivered</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-sm font-medium">Email Risk Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Send notifications when a project crosses the High Risk band.
                  </p>
                </div>
                <Switch
                  checked={settings.emailAlerts}
                  onCheckedChange={(v) => {
                    updateSettings({ emailAlerts: v });
                    toast.success("Notification preferences updated");
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-sm font-medium">High-Risk SMS Escalations</Label>
                  <p className="text-xs text-muted-foreground">
                    Trigger urgent SMS dispatch for court stay orders and tribunal deadlines.
                  </p>
                </div>
                <Switch
                  checked={settings.highRiskSms}
                  onCheckedChange={(v) => {
                    updateSettings({ highRiskSms: v });
                    toast.success("SMS escalation preference saved");
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-sm font-medium">Weekly Governance Digest</Label>
                  <p className="text-xs text-muted-foreground">
                    Summary of district compensation disbursal and R&R milestones every Monday.
                  </p>
                </div>
                <Switch
                  checked={settings.weeklyDigest}
                  onCheckedChange={(v) => {
                    updateSettings({ weeklyDigest: v });
                    toast.success("Digest schedule updated");
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="role-controls">
          {isAdmin ? (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">
                  Admin ML Endpoint & Risk Thresholds
                </CardTitle>
                <CardDescription>
                  Configure external FastAPI inference endpoint and portfolio risk bands
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-1.5">
                  <Label htmlFor="fastapi-url">External FastAPI ML Endpoint URL</Label>
                  <Input
                    id="fastapi-url"
                    value={settings.apiEndpointUrl}
                    onChange={(e) => updateSettings({ apiEndpointUrl: e.target.value })}
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span>Low / Medium Threshold</span>
                    <span className="font-mono font-semibold text-primary">
                      {settings.lowRiskThreshold}%
                    </span>
                  </div>
                  <Slider
                    value={[settings.lowRiskThreshold]}
                    min={20}
                    max={55}
                    step={1}
                    onValueChange={(v) =>
                      updateSettings({ lowRiskThreshold: v[0] ?? settings.lowRiskThreshold })
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span>Medium / High Threshold</span>
                    <span className="font-mono font-semibold text-risk-high">
                      {settings.highRiskThreshold}%
                    </span>
                  </div>
                  <Slider
                    value={[settings.highRiskThreshold]}
                    min={60}
                    max={85}
                    step={1}
                    onValueChange={(v) =>
                      updateSettings({ highRiskThreshold: v[0] ?? settings.highRiskThreshold })
                    }
                  />
                </div>

                <Button onClick={() => toast.success("ML configuration saved")}>
                  Save ML Configuration
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">District & Display Preferences</CardTitle>
                <CardDescription>Customize your default district and table density</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="def-district">Default District Filter</Label>
                  <Input
                    id="def-district"
                    value={settings.defaultDistrict}
                    onChange={(e) => updateSettings({ defaultDistrict: e.target.value })}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label className="text-sm font-medium">Compact Table Rows</Label>
                    <p className="text-xs text-muted-foreground">
                      Display denser rows in project and grievance tables.
                    </p>
                  </div>
                  <Switch
                    checked={settings.compactTables}
                    onCheckedChange={(v) => updateSettings({ compactTables: v })}
                  />
                </div>
                <Button onClick={() => toast.success("Workspace preferences saved")}>
                  Save Preferences
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="appearance">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Theme & Visual Mode</CardTitle>
              <CardDescription>Switch between Crisp Light GovTech and Dark Mode</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <div>
                <Label className="text-sm font-medium">Dark Mode</Label>
                <p className="text-xs text-muted-foreground">
                  Applies across all dashboards, charts, and GIS overlays.
                </p>
              </div>
              <Switch
                checked={settings.darkMode}
                onCheckedChange={(v) => {
                  updateSettings({ darkMode: v });
                  toast.success(v ? "Dark mode enabled" : "Light mode enabled");
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}