"use client";
import { createAuthClient } from "@neon/auth/next";
export const authClient = createAuthClient();
export const localMode = process.env.NEXT_PUBLIC_LOCAL_MODE === "true";

export async function accessToken(): Promise<string> {
  if (localMode) return sessionStorage.getItem("lingualab-token") || "";
  // session.token is opaque; the API verifies the EdDSA JWT issued by Neon Auth.
  const response = await fetch("/api/auth/token", { credentials: "include", cache: "no-store" });
  if (!response.ok) return "";
  const body = (await response.json()) as { token?: string };
  return body.token || "";
}
