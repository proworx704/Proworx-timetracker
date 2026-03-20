import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { InstallBanner } from "./components/InstallBanner";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PublicLayout } from "./components/PublicLayout";
import { PublicOnlyRoute } from "./components/PublicOnlyRoute";
import { Toaster } from "./components/ui/sonner";
import { ThemeProvider } from "./contexts/ThemeContext";
import {
  DashboardPage,
  LandingPage,
  LoginPage,
  SettingsPage,
  SignupPage,
  WorkersPage,
  TimeEntriesPage,
  PayoutsPage,
  TaxSettingsPage,
  OnboardingPage,
  WorkerDashboardPage,
  MyPayPage,
} from "./pages";

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <Toaster />
        <InstallBanner />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute />}>
            {/* Onboarding - no sidebar */}
            <Route path="/onboarding" element={<OnboardingPage />} />

            {/* App with sidebar - requires org membership */}
            <Route element={<AppLayout />}>
              {/* Admin pages */}
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/workers" element={<WorkersPage />} />
              <Route path="/time-entries" element={<TimeEntriesPage />} />
              <Route path="/payouts" element={<PayoutsPage />} />
              <Route path="/tax-settings" element={<TaxSettingsPage />} />

              {/* Worker pages */}
              <Route path="/my-hours" element={<WorkerDashboardPage />} />
              <Route path="/my-pay" element={<MyPayPage />} />

              {/* Shared pages */}
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
