import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Shell } from "@/components/shell";
import { PwaRegister } from "@/components/pwa";
export const metadata: Metadata = { title: "LinguaLab AI", description: "Angielski z Twoich materiałów",
  applicationName: "LinguaLab AI", appleWebApp: { capable: true, title: "LinguaLab", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#2459df" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pl"><body><Shell>{children}</Shell><PwaRegister/></body></html>;
}
