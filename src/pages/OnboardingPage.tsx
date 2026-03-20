import { useQuery, useMutation } from "convex/react";
import { Building2, Loader2, Clock } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/lib/constants";

export default function OnboardingPage() {
  const membership = useQuery(api.organizations.getUserMembership);
  const autoSetup = useMutation(api.organizations.autoSetup);
  const createOrg = useMutation(api.organizations.createOrganization);

  const [autoSetupDone, setAutoSetupDone] = useState(false);
  const [autoSetupRunning, setAutoSetupRunning] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const ranAutoSetup = useRef(false);

  // Auto-setup: try to auto-join or migrate on mount
  useEffect(() => {
    if (ranAutoSetup.current) return;
    if (membership !== undefined && !membership) {
      ranAutoSetup.current = true;
      setAutoSetupRunning(true);
      autoSetup()
        .then((result) => {
          setAutoSetupDone(true);
          setAutoSetupRunning(false);
          if (!result) {
            // No auto-join possible, user needs to create org
          }
          // If result is true, membership query will react and redirect
        })
        .catch(() => {
          setAutoSetupDone(true);
          setAutoSetupRunning(false);
        });
    }
  }, [membership, autoSetup]);

  // If membership exists, redirect based on role
  if (membership) {
    const target = membership.role === "admin" ? "/dashboard" : "/my-hours";
    return <Navigate to={target} replace />;
  }

  // Still loading or running auto-setup
  if (membership === undefined || autoSetupRunning || !autoSetupDone) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Setting up your account...</p>
        </div>
      </div>
    );
  }

  // No membership and auto-setup returned false → show org creation form
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) {
      setError("Please enter your business name");
      return;
    }
    setCreating(true);
    setError("");
    try {
      await createOrg({ name: orgName.trim() });
      // Membership query will react and redirect
    } catch (err) {
      setError("Could not create organization. Please try again.");
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-0 right-1/4 size-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 size-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto size-12 rounded-xl bg-emerald-600 flex items-center justify-center mb-4">
            <Clock className="size-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome to {APP_NAME}
          </h1>
          <p className="text-muted-foreground">
            Set up your business to start tracking hours and managing payroll
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Create Your Business
            </CardTitle>
            <CardDescription>
              This will be your organization name. You can change it later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <Label htmlFor="orgName">Business Name</Label>
                <Input
                  id="orgName"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. ProWorx Mobile Detailing"
                  className="h-11"
                  autoFocus
                />
              </div>
              {error && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full h-11" disabled={creating}>
                {creating && <Loader2 className="size-4 animate-spin mr-2" />}
                {creating ? "Creating..." : "Get Started"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          If your employer has already set up a business and added your email,
          your account will be automatically linked when you sign up with that email.
        </p>
      </div>
    </div>
  );
}
