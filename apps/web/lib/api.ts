"use client";
import { useCallback, useEffect, useState } from "react";
import { accessToken } from "./auth";
export const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await accessToken();
  if (!token) { window.location.assign(new URL("/logowanie", window.location.origin).href); throw new Error("Zaloguj się, aby kontynuować."); }
  const response = await fetch(apiBase + path, { ...init,
    headers: { "Content-Type": "application/json", ...init?.headers, Authorization: `Bearer ${token}` } });
  if (response.status === 401) { window.location.assign(new URL("/logowanie", window.location.origin).href); throw new Error("Zaloguj się, aby kontynuować."); }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "Nie udało się wykonać operacji. Spróbuj ponownie.");
  }
  return response.status === 204 ? undefined as T : response.json();
}
export function useRemote<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion(v => v + 1), []);
  useEffect(() => {
    let live = true;
    request<T>(path).then(value => { if (live) { setData(value); setError(""); } })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [path, version]);
  return { data, error, loading, reload };
}
export type Material = { id: string; filename: string; size_bytes: number; status: string; error: string | null; created_at: string };
export type Operation = { type: "equal" | "insertion" | "deletion" | "substitution"; expected: string; actual: string; spelling: boolean };
export type Result = { id: string; dictation_id: string; filename: string; level: string; reference: string; answer: string;
  created_at: string; accuracy: number; wer: number; errors: number; operations: Operation[]; explanation: string };
export type Dashboard = { documents: number; exercises: number; average_accuracy: number | null; frequent_mistakes: { word: string; count: number }[]; vocab?: { total: number; due: number; learned: number }; ai_mode: string };
