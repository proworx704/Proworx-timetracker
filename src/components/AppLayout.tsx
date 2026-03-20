import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { OrgProvider, useOrg } from "@/contexts/OrgContext";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "./ui/sidebar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from "./ui/sidebar";
import { Skeleton } from "./ui/skeleton";

/** Admin-only paths that workers should not access */
const ADMIN_ONLY_PATHS = ["/dashboard", "/workers", "/time-entries", "/payouts", "/tax-settings"];

/** Worker-only paths that admins can access but default redirects use */
const WORKER_PATHS = ["/my-hours", "/my-pay"];

function AppLayoutInner() {
  const { membership, isLoading } = useOrg();
  const location = useLocation();

  // Loading state
  if (isLoading) {
    return (
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-2.5 px-2 py-1">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="h-5 w-24" />
            </div>
          </SidebarHeader>
          <SidebarContent>
            <div className="p-2">
              <SidebarMenu>
                <SidebarMenuItem><SidebarMenuSkeleton showIcon /></SidebarMenuItem>
                <SidebarMenuItem><SidebarMenuSkeleton showIcon /></SidebarMenuItem>
                <SidebarMenuItem><SidebarMenuSkeleton showIcon /></SidebarMenuItem>
              </SidebarMenu>
            </div>
          </SidebarContent>
          <SidebarFooter className="border-t border-sidebar-border">
            <div className="flex items-center gap-3 p-2">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <header className="flex h-14 items-center gap-2 border-b px-4">
            <Skeleton className="size-7 rounded-md" />
          </header>
          <main className="flex-1 p-4 lg:p-6 space-y-6">
            <Skeleton className="h-8 w-48" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-32 rounded-lg" />
              <Skeleton className="h-32 rounded-lg" />
              <Skeleton className="h-32 rounded-lg" />
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  // No membership → redirect to onboarding
  if (!membership) {
    return <Navigate to="/onboarding" replace />;
  }

  // Role-based redirects
  const isAdmin = membership.role === "admin";

  // Workers accessing admin-only pages → redirect to /my-hours
  if (!isAdmin && ADMIN_ONLY_PATHS.includes(location.pathname)) {
    return <Navigate to="/my-hours" replace />;
  }

  // Admins accessing worker-only pages → redirect to /dashboard
  // (Optionally, admins could view worker pages too, but let's keep it clean)
  if (isAdmin && WORKER_PATHS.includes(location.pathname)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-12 items-center px-4 md:hidden">
          <SidebarTrigger />
        </header>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function AppLayout() {
  return (
    <OrgProvider>
      <AppLayoutInner />
    </OrgProvider>
  );
}
