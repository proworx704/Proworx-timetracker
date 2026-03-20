import { Authenticated, Unauthenticated } from "convex/react";
import { Clock, DollarSign, Users, Shield } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { APP_NAME } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <>
      <Authenticated>
        <Navigate to="/dashboard" replace />
      </Authenticated>
      <Unauthenticated>
        <div className="min-h-[calc(100vh-4rem)]">
          {/* Hero */}
          <section className="py-20 px-4">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
                <Clock className="h-4 w-4" />
                Simple Payroll Tracking
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
                Track Hours.{" "}
                <span className="text-emerald-600">Calculate Pay.</span>
                <br />
                Stay Organized.
              </h1>
              <p className="text-lg text-muted-foreground max-w-xl mx-auto">
                {APP_NAME} makes it easy to log work hours, auto-calculate pay
                with tax deductions, and manage weekly payouts — all in one place.
              </p>
              <div className="flex gap-3 justify-center pt-4">
                <Link to="/signup">
                  <Button size="lg">Get Started</Button>
                </Link>
                <Link to="/login">
                  <Button size="lg" variant="outline">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </section>

          {/* Features */}
          <section className="py-16 px-4 bg-muted/30">
            <div className="max-w-4xl mx-auto">
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <FeatureCard
                  icon={<Clock className="h-6 w-6" />}
                  title="Time Tracking"
                  desc="Log daily start/end times with auto-calculated hours"
                />
                <FeatureCard
                  icon={<DollarSign className="h-6 w-6" />}
                  title="Pay Calculator"
                  desc="Instant gross & net pay with tax withholding breakdown"
                />
                <FeatureCard
                  icon={<Users className="h-6 w-6" />}
                  title="Multi-Worker"
                  desc="Track multiple team members with individual rates"
                />
                <FeatureCard
                  icon={<Shield className="h-6 w-6" />}
                  title="Tax Deductions"
                  desc="Federal, state, Social Security & Medicare withholding"
                />
              </div>
            </div>
          </section>
        </div>
      </Unauthenticated>
    </>
  );
}

function FeatureCard({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="text-center space-y-3 p-6 rounded-xl bg-background border">
      <div className="mx-auto w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
        {icon}
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
