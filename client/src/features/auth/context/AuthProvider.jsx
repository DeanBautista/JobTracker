import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  refreshSession,
  setAccessToken,
  setAuthFailureHandler,
  setExpectedUserId,
} from "@/lib/api";
import { authChannel, broadcastAuth } from "@/lib/authChannel";
import { forceReload } from "@/lib/leaveGuard";
import { queryClient } from "@/lib/queryClient";
import {
  applyTheme,
  cacheThemePreference,
  clearCachedThemePreference,
} from "@/lib/theme";
import { setUserTimezone } from "@/lib/userTimezone";
import * as authApi from "../api/authApi";
import { AuthContext } from "./AuthContext";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "authenticated" | "unauthenticated"

  // Latest values for the channel listener, which is registered once.
  const userRef = useRef(null);
  const statusRef = useRef("loading");

  useEffect(() => {
    userRef.current = user;
    statusRef.current = status;
    setExpectedUserId(user?.id ?? null);
  }, [user, status]);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "authenticated") {
      const theme = user?.theme ?? "system";
      applyTheme(theme);
      cacheThemePreference(theme);
    } else {
      applyTheme("light");
      clearCachedThemePreference();
    }
  }, [status, user?.theme]);

  useEffect(() => {
    setUserTimezone(user?.timezone);
  }, [user?.timezone]);

  // Restore the session on page load from the refresh cookie.
  useEffect(() => {
    let active = true;

    setAuthFailureHandler(() => {
      queryClient.clear();
      setUser(null);
      setStatus("unauthenticated");
    });

    refreshSession()
      .then(({ user }) => {
        if (!active) return;
        setUser(user);
        setStatus("authenticated");
        // Covers OAuth, which lands here after a full-page redirect.
        // Tabs already signed in as this user ignore it.
        broadcastAuth("login", { userId: user.id });
      })
      .catch(() => {
        if (!active) return;
        setStatus("unauthenticated");
      });

    return () => {
      active = false;
    };
  }, []);

  // Keep this tab in sync with login/logout in other tabs.
  useEffect(() => {
    if (!authChannel) return;

    const onMessage = (e) => {
      const { type, userId } = e.data || {};

      if (type === "logout") {
        queryClient.clear();
        setAccessToken(null);
        setUser(null);
        setStatus("unauthenticated");
        return;
      }

      if (type === "login") {
        if (statusRef.current === "loading") return; // already restoring from the cookie
        const current = userRef.current;
        // Signed out here, or signed in as someone else: re-sync from the cookie.
        if (!current || String(current.id) !== String(userId)) {
          queryClient.clear();
          forceReload();
        }
      }
    };

    authChannel.addEventListener("message", onMessage);
    return () => authChannel.removeEventListener("message", onMessage);
  }, []);

  const signIn = useCallback(({ accessToken, user }) => {
    const previousUser = userRef.current;
    if (!previousUser || String(previousUser.id) !== String(user.id)) {
      queryClient.clear();
    }
    setAccessToken(accessToken);
    setUserTimezone(user?.timezone);
    setUser(user);
    setStatus("authenticated");
    broadcastAuth("login", { userId: user.id });
    return user;
  }, []);

  const login = useCallback(
    async (credentials) => signIn(await authApi.login(credentials)),
    [signIn]
  );

  const demoLogin = useCallback(
    async () => signIn(await authApi.demoLogin()),
    [signIn]
  );

  const verifyEmail = useCallback(
    async (token) => signIn(await authApi.verifyEmail(token)),
    [signIn]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Clear locally even if the request failed
      queryClient.clear();
      setAccessToken(null);
      setUser(null);
      setStatus("unauthenticated");
      broadcastAuth("logout");
    }
  }, []);

  const completeOnboarding = useCallback(async () => {
    const user = await authApi.completeOnboarding();
    setUser(user); // onboarded_at is now set, so the guards let them through
    return user;
  }, []);

  const updateUser = useCallback((updates) => {
    if (updates?.timezone) setUserTimezone(updates.timezone);
    setUser((current) => (current ? { ...current, ...updates } : current));
  }, []);

  const value = useMemo(
    () => ({ user, status, login, demoLogin, logout, verifyEmail, completeOnboarding, updateUser }),
    [user, status, login, demoLogin, logout, verifyEmail, completeOnboarding, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}