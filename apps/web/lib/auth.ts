"use client";
import { createAuthClient } from "@neon/auth/next";
export const authClient = createAuthClient();
export const localMode = process.env.NEXT_PUBLIC_LOCAL_MODE === "true";

export async function accessToken(): Promise<string> {
  if (localMode) return sessionStorage.getItem("lingualab-token") || "";
  const result = await authClient.getSession();
  return result.data?.session?.token || "";
}
