import type { NextConfig } from "next";
if (process.env.VERCEL && process.env.NEXT_PUBLIC_LOCAL_MODE === "true") {
  throw new Error("Tryb kont testowych jest zabroniony na Vercel.");
}
const config: NextConfig = { output: "standalone" };
export default config;
