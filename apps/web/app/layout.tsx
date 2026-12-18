import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "@/components/shell";
export const metadata: Metadata = { title: "LinguaLab AI", description: "Angielski z Twoich materiałów" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pl"><body><Shell>{children}</Shell></body></html>;
}
