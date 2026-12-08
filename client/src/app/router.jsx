import { createBrowserRouter } from "react-router-dom";
import {
  SignInPage,
  SignUpPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "@/features/auth";
import {
  GuestRoute,
  ProtectedRoute,
  OnboardedRoute,
  OnboardingRoute,
} from "@/features/auth/components/RouteGuards";
import AppShell from "@/components/AppShell";
import DashboardPage from "@/features/dashboard/pages/DashboardPage";
import { JobsListPage } from "@/features/jobs";
import { JobDetailPage } from "@/features/job-detail";
import { OnboardingPage } from "@/features/onboarding";
import { LandingPage } from "@/features/landing";
import { BoardPage } from "@/features/board";
import { TrashPage } from "@/features/trash";
import { RemindersPage } from "@/features/reminders";
import { SettingsPage } from "@/features/settings";
import { NotFoundPage } from "@/features/not-found";
import PageTitleLayout from "./PageTitleLayout";

const router = createBrowserRouter([
  {
    element: <PageTitleLayout />,
    children: [
      // Outside GuestRoute on purpose: verifying signs the user in, and GuestRoute
      // would redirect them to the dashboard before the success screen shows.
      {
        path: "/verify-email",
        element: <VerifyEmailPage />,
        handle: { title: "Verify email | Job Tracker" },
      },
      {
        path: "/reset-password",
        element: <ResetPasswordPage />,
        handle: { title: "Reset password | Job Tracker" },
      },
      {
        path: "*",
        element: <NotFoundPage />,
        handle: { title: "Page not found | Job Tracker" },
      },
      {
        element: <GuestRoute />,
        children: [
          {
            path: "/",
            element: <LandingPage />,
            handle: { title: "Job Tracker" },
          },
          {
            path: "/register",
            element: <SignUpPage />,
            handle: { title: "Create account | Job Tracker" },
          },
          {
            path: "/login",
            element: <SignInPage />,
            handle: { title: "Sign in | Job Tracker" },
          },
          {
            path: "/forgot-password",
            element: <ForgotPasswordPage />,
            handle: { title: "Forgot password | Job Tracker" },
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <OnboardingRoute />,
            children: [
              {
                path: "/onboarding",
                element: <OnboardingPage />,
                handle: { title: "Get started | Job Tracker" },
              },
            ],
          },
          {
            element: <OnboardedRoute />,
            children: [
              {
                element: <AppShell />,
                children: [
                  {
                    path: "/dashboard",
                    element: <DashboardPage />,
                    handle: { title: "Dashboard | Job Tracker" },
                  },
                  {
                    path: "/jobs",
                    element: <JobsListPage />,
                    handle: { title: "Jobs | Job Tracker" },
                  },
                  {
                    path: "/board",
                    element: <BoardPage />,
                    handle: { title: "Board | Job Tracker" },
                  },
                  {
                    path: "/jobs/:id",
                    element: <JobDetailPage />,
                    handle: { title: "Job details | Job Tracker" },
                  },
                  {
                    path: "/reminders",
                    element: <RemindersPage />,
                    handle: { title: "Reminders | Job Tracker" },
                  },
                  {
                    path: "/trash",
                    element: <TrashPage />,
                    handle: { title: "Trash | Job Tracker" },
                  },
                  {
                    path: "/settings",
                    element: <SettingsPage />,
                    handle: { title: "Settings | Job Tracker" },
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);

export default router;