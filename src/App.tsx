import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { PageTransition } from "@/components/PageTransition";
import { StartupScreen } from "@/components/StartupScreen";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Auth from "./pages/Auth";
import Welcome from "./pages/Welcome";
import Dashboard from "./pages/Dashboard";
import Members from "./pages/Members";
import Leadership from "./pages/Leadership";
import Hierarchy from "./pages/Hierarchy";
import Reports from "./pages/Reports";
import AuditLogs from "./pages/AuditLogs";
import NotFound from "./pages/NotFound";
import Summit from "./pages/Summit";
import Messages from "./pages/Messages";

const queryClient = new QueryClient();

function needsOnboarding(profile: any) {
  if (!profile) return true;
  return !profile.course || !profile.year_of_study;
}

function ProtectedRoute({ children, allowIncomplete = false }: { children: React.ReactNode; allowIncomplete?: boolean }) {
  const { user, profile, loading, profileLoaded } = useAuth();

  // 1. Auth session not resolved yet — never redirect here.
  if (loading) return <StartupScreen />;
  // 2. No session — go to the landing/auth page.
  if (!user) return <Navigate to="/auth" replace />;
  // 3. Session exists but profile still loading — wait, do NOT bounce.
  if (!profileLoaded) return <StartupScreen />;
  // 4. Session + profile ready: enforce onboarding for protected pages.
  if (!allowIncomplete && needsOnboarding(profile)) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, profileLoaded } = useAuth();

  if (loading) return <StartupScreen />;
  if (user) {
    if (!profileLoaded) return <StartupScreen />;
    if (needsOnboarding(profile)) return <Navigate to="/welcome" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <PageTransition>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PublicRoute><Auth /></PublicRoute>} />
        <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Auth initialForm="signup" /></PublicRoute>} />
        <Route path="/welcome" element={<ProtectedRoute allowIncomplete><Welcome /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/members" element={<ProtectedRoute><Members /></ProtectedRoute>} />
        <Route path="/leadership" element={<ProtectedRoute><Leadership /></ProtectedRoute>} />
        <Route path="/hierarchy" element={<ProtectedRoute><Hierarchy /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
        <Route path="/audit-logs" element={<ProtectedRoute><AuditLogs /></ProtectedRoute>} />
        <Route path="/summit" element={<ProtectedRoute><Summit /></ProtectedRoute>} />
        <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PageTransition>
  );
}


const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AnimatedRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
