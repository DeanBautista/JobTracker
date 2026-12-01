import { api } from "@/lib/api";

export async function register({ name, email, password }) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const { data } = await api.post("/users", { name, email, password, timezone });
  return data;
}

export async function login({ email, password }) {
  const { data } = await api.post(
    "/auth/login",
    { email, password },
    { skipAuthRefresh: true }
  );
  return data; // { accessToken, user }
}

export async function logout() {
  await api.post("/auth/logout", {}, { skipAuthRefresh: true });
}

export async function verifyEmail(token) {
  const { data } = await api.post(
    "/auth/verify-email",
    { token },
    { skipAuthRefresh: true }
  );
  return data; // { accessToken, user }
}

export async function resendVerification(email) {
  await api.post("/auth/resend-verification", { email }, { skipAuthRefresh: true });
}

export async function forgotPassword(email) {
  await api.post("/auth/forgot-password", { email }, { skipAuthRefresh: true });
}

export async function resetPassword({ token, password }) {
  await api.post("/auth/reset-password", { token, password }, { skipAuthRefresh: true });
}

export async function completeOnboarding() {
  const { data } = await api.post("/users/me/onboarding");
  return data; // user
}

export async function demoLogin() {
  const { data } = await api.post("/auth/demo", {}, { skipAuthRefresh: true });
  return data; // { accessToken, user }
}