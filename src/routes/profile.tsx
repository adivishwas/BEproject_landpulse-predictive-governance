import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { KeyRound, Save } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { RoleBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLandPulse } from "@/lib/landpulse-store";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "User Profile — LandPulse AI" },
      { name: "description", content: "Manage your LandPulse AI governance profile and password." },
      { property: "og:title", content: "User Profile — LandPulse AI" },
      { property: "og:description", content: "Role profile, district details, and security settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { currentUser, auditLogs, grievances, updateProfile, changePassword } = useLandPulse();
  const [name, setName] = useState(currentUser?.name ?? "");
  const [district, setDistrict] = useState(currentUser?.district ?? "");
  const [department, setDepartment] = useState(currentUser?.department ?? "");
  const [phone, setPhone] = useState(currentUser?.phone ?? "");

  const [currPwd, setCurrPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setDistrict(currentUser.district);
    setDepartment(currentUser.department);
    setPhone(currentUser.phone);
  }, [currentUser]);

  if (!currentUser) return null;

  const userAudits = auditLogs.filter((a) => a.actorName === currentUser.name).length;

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name cannot be empty.");
      return;
    }
    updateProfile({ name, district, department, phone });
    toast.success("Profile changes saved");
  };

  const handleChangePassword = (e: FormEvent) => {
    e.preventDefault();
    const res = changePassword(currPwd, newPwd);
    if (!res.ok) {
      toast.error(res.error ?? "Password update failed");
      return;
    }
    setCurrPwd("");
    setNewPwd("");
    toast.success("Password updated successfully");
  };

  return (
    <AppShell
      title="Profile & Account"
      subtitle="Manage your governance identity, district assignment, and credentials"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardContent className="flex flex-col items-center p-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary font-display text-2xl font-bold text-primary-foreground">
              {currentUser.initials}
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-foreground">
              {currentUser.name}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{currentUser.email}</p>
            <div className="mt-3">
              <RoleBadge role={currentUser.role} />
            </div>

            <div className="mt-6 w-full space-y-2 border-t border-border pt-4 text-left text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">District</span>
                <span className="font-medium text-foreground">{currentUser.district}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Department</span>
                <span className="max-w-44 truncate font-medium text-foreground">
                  {currentUser.department}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {currentUser.role === "public" ? "Submitted Grievances" : "Logged Actions"}
                </span>
                <span className="font-mono font-semibold text-primary">
                  {currentUser.role === "public" ? grievances.length : userAudits}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Edit Profile Details</CardTitle>
              <CardDescription>Changes persist locally across sessions</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Full Name</Label>
                  <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-district">District</Label>
                  <Input
                    id="prof-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prof-dept">Department / Office</Label>
                  <Input
                    id="prof-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prof-phone">Contact Phone</Label>
                  <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit">
                    <Save className="mr-1.5 h-4 w-4" />
                    Save Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Change Password</CardTitle>
              <CardDescription>Update your portal login password</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="curr-pwd">Current Password</Label>
                  <Input
                    id="curr-pwd"
                    type="password"
                    required
                    value={currPwd}
                    onChange={(e) => setCurrPwd(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-pwd">New Password</Label>
                  <Input
                    id="new-pwd"
                    type="password"
                    required
                    minLength={6}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" variant="outline">
                    <KeyRound className="mr-1.5 h-4 w-4" />
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}