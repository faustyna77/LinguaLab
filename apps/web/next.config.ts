import type { NextConfig } from "next";
if (process.env.VERCEL && process.env.NEXT_PUBLIC_LOCAL_MODE === "true") {
  throw new Error("Tryb kont testowych jest zabroniony na Vercel.");
}
const config: NextConfig = {
  output: "standalone",
  async headers() {
    // A service worker must always be re-checked, otherwise a broken one could outlive its fix.
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }, { key: "Service-Worker-Allowed", value: "/" }] }];
  },
};
export default config;
