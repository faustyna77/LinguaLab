import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  timeout: 60000,
  retries: 0,
  use: { permissions: ["microphone"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name:"chromium", use:{ ...devices["Desktop Chrome"] } },
    { name:"mobile", use:{ ...devices["iPhone 13"], defaultBrowserType:"chromium" } }],
  reporter: [["list"]],
});
