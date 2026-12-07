import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Shield, Users, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { PublicNavbar } from "@/components/PublicNavbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLandPulse } from "@/lib/landpulse-store";
import type { UserRole } from "@/lib/landpulse-data";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Portal Login & Registration — LandPulse AI" },
      {
        name: "description",
        content:
          "Sign in to LandPulse AI as an Admin, Government Officer, or Citizen with email/password or one-click demo access.",
      },
      { property: "og:title", content: "Portal Login & Registration — LandPulse AI" },
      {
        property: "og:description",
        content: "Role-based access to LandPulse AI predictive land acquisition analytics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { currentUser, hydrated, login, register, demoLogin } = useLandPulse();
  const navigate = useNavigate();

  const [email, setEmail] = useState("admin@landpulse.gov.in");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("officer");
  const [regDistrict, setRegDistrict] = useState("Pune");

  useEffect(() => {
    if (hydrated && currentUser) {
      void navigate({ to: "/dashboard" });
    }
  }, [hydrated, currentUser, navigate]);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error ?? "Sign-in failed.");
      return;
    }
    toast.success("Signed in to LandPulse AI");
    void navigate({ to: "/dashboard" });
  };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!regName.trim() || !regEmail.trim() || regPassword.length < 6) {
      setError("Please fill all fields (password must be at least 6 characters).");
      return;
    }
    const res = register({
      name: regName,
      email: regEmail,
      password: regPassword,
      role: regRole,
      district: regDistrict,
    });
    if (!res.ok) {
      setError(res.error ?? "Registration failed.");
      return;
    }
    toast.success("Account created and signed in");
    void navigate({ to: "/dashboard" });
  };

  const handleDemo = (role: UserRole) => {
    demoLogin(role);
    const label =
      role === "admin"
        ? "Admin (ML Ops)"
        : role === "officer"
          ? "Government Officer (LAO)"
          : "Public (Citizen)";
    toast.success(`Signed in as ${label}`);
    void navigate({ to: "/dashboard" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicNavbar />

      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Quick Demo Login
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Jump directly into any governance persona with pre-loaded data and role permissions.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => handleDemo("admin")}
              className="flex w-full items-start gap-3.5 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-accent/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Shield className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-foreground">
                  1. Admin (System & ML Administrator)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Executive KPIs, Model Ops retraining, What-If Simulator, full audit logs & API
                  controls.
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => handleDemo("officer")}
              className="flex w-full items-start gap-3.5 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-accent/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-risk-medium-bg text-risk-medium">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-foreground">
                  2. Government Officer (District Collector / LAO)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  District risk queue, Bottleneck analytics, Add Project Assessment modal & What-If
                  Sandbox.
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => handleDemo("public")}
              className="flex w-full items-start gap-3.5 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-accent/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-risk-low-bg text-risk-low">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-foreground">
                  3. Public (Citizen / Affected Landowner)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Project transparency search, compensation & R&R progress bars, and grievance
                  submission.
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display text-xl">Portal Authentication</CardTitle>
              <CardDescription>
                Sign in with your credentials or register a local prototype account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="login">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Sign In</TabsTrigger>
                  <TabsTrigger value="register">Register</TabsTrigger>
                </TabsList>

                {error && (
                  <div className="mt-4 rounded-lg border border-risk-high/30 bg-risk-high-bg px-3.5 py-2.5 text-xs font-medium text-risk-high">
                    {error}
                  </div>
                )}

                <TabsContent value="login" className="mt-4">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">Official / Citizen Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@landpulse.gov.in"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      Sign In to Portal
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                      Demo credentials pre-filled: admin@landpulse.gov.in / admin123
                    </p>
                  </form>
                </TabsContent>

                <TabsContent value="register" className="mt-4">
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-name">Full Name</Label>
                        <Input
                          id="reg-name"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="e.g. Sanjay Joshi"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-district">District</Label>
                        <Input
                          id="reg-district"
                          required
                          value={regDistrict}
                          onChange={(e) => setRegDistrict(e.target.value)}
                          placeholder="e.g. Nashik"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-email">Email Address</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="sanjay@maharashtra.gov.in"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-role">Governance Role</Label>
                        <Select value={regRole} onValueChange={(v) => setRegRole(v as UserRole)}>
                          <SelectTrigger id="reg-role">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin (ML Ops)</SelectItem>
                            <SelectItem value="officer">Government Officer (LAO)</SelectItem>
                            <SelectItem value="public">Public (Citizen)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reg-password">Password</Label>
                        <Input
                          id="reg-password"
                          type="password"
                          required
                          minLength={6}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 6 characters"
                        />
                      </div>
                    </div>
                    <Button type="submit" className="w-full">
                      Create Account & Enter Portal
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}