import { Navigate, Outlet, useLocation } from "react-router-dom";
import AppShellSkeleton from "@/components/AppShellSkeleton";
import { useAuth } from "../context/useAuth";
import getDefaultPagePath from "../utils/getDefaultPagePath";
import DashboardSkeleton from "@/features/dashboard/components/DashboardSkeleton";
import SettingsSkeleton from "@/features/settings/components/SettingsSkeleton";

function ProtectedPageSkeleton({ pathname }) {
  if (pathname === "/dashboard") {
    return (
      <AppShellSkeleton label="Loading dashboard">
        <DashboardSkeleton />
      </AppShellSkeleton>
    );
  }

  if (pathname === "/settings") {
    return (
      <AppShellSkeleton label="Loading settings">
        <SettingsSkeleton />
      </AppShellSkeleton>
    );
  }

  return null;
}

// Wraps pages that need a signed-in user.
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <ProtectedPageSkeleton pathname={location.pathname} />;
  if (status === "unauthenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

// Wraps login/register so signed-in users skip them.
export function GuestRoute() {
  const { status, user } = useAuth();

  if (status === "loading") return null;
  if (status === "authenticated") return <Navigate to={getDefaultPagePath(user)} replace />;
  return <Outlet />;
}

// Signed in but not onboarded yet: send them to /onboarding.
export function OnboardedRoute() {
  const { user } = useAuth();
  if (!user?.onboarded_at) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

// /onboarding is only for users who haven't finished it.
export function OnboardingRoute() {
  const { user } = useAuth();
  if (user?.onboarded_at) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}