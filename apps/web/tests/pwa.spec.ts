import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, label: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`pwa-${label}-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await expect(page.getByRole("heading", { level:1 }).first()).toBeVisible();
}

test("manifest, ikony, service worker i strona offline są dostępne", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name:"LinguaLab AI", short_name:"LinguaLab", lang:"pl", display:"standalone", start_url:"/", theme_color:"#2459df" });
  expect(manifest.icons.map((icon: { sizes: string; purpose: string }) => `${icon.sizes}:${icon.purpose}`)).toEqual(["192x192:any", "512x512:any", "512x512:maskable"]);
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  expect((await request.get("/icons/apple-touch-icon.png")).status()).toBe(200);
  const worker = await request.get("/sw.js");
  expect(worker.status()).toBe(200);
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  expect(await (await request.get("/offline.html")).text()).toContain("Brak połączenia");
});

test("aplikacja rejestruje service worker i bez sieci pokazuje stronę offline", async ({ page, context }) => {
  await page.goto("/logowanie");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto("/rozmowa").catch(() => undefined);
  await expect(page.getByRole("heading", { name:"Brak połączenia" })).toBeVisible();
  await context.setOffline(false);
});

test("podpowiedź instalacji pojawia się po zdarzeniu przeglądarki i uruchamia instalację", async ({ page }) => {
  await login(page, "install");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
    event.prompt = () => { (window as unknown as { installPrompted: boolean }).installPrompted = true; return Promise.resolve(); };
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);
  });
  const banner = page.getByRole("complementary", { name:"Instalacja aplikacji" });
  await expect(banner).toContainText("Zainstaluj LinguaLab");
  await banner.getByRole("button", { name:"Zainstaluj" }).click();
  expect(await page.evaluate(() => (window as unknown as { installPrompted?: boolean }).installPrompted)).toBe(true);
  await expect(banner).toHaveCount(0);
});

test("telefon: dolne menu zamiast bocznego, reszta pod Więcej", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "układ telefonu");
  await login(page, "tabs");
  const tabs = page.getByRole("navigation", { name:"Menu dolne" });
  await expect(tabs).toBeVisible();
  await expect(page.getByRole("navigation", { name:"Główna nawigacja" })).toBeHidden();
  for (const name of ["Pulpit", "Dyktando", "Rozmowa", "Czytanie", "Słówka"]) await expect(tabs.getByRole("link", { name, exact:true })).toBeVisible();
  const box = await tabs.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.y + box!.height).toBeCloseTo(viewport.height, 0);
  await tabs.getByRole("button", { name:"Więcej" }).click();
  const sheet = page.getByRole("dialog", { name:"Więcej" });
  for (const name of ["Materiały", "Historia"]) await expect(sheet.getByRole("link", { name, exact:true })).toBeVisible();
  await expect(sheet.getByRole("button", { name:"Wyloguj się" })).toBeVisible();
  await sheet.getByRole("link", { name:"Materiały", exact:true }).click();
  await expect(page.getByRole("heading", { name:"Materiały" }).first()).toBeVisible();
  await expect(sheet).toHaveCount(0);
  await tabs.getByRole("link", { name:"Czytanie", exact:true }).click();
  await expect(page.getByRole("heading", { name:"Czytanie na głos" })).toBeVisible();
  await expect(tabs.getByRole("link", { name:"Czytanie", exact:true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.screenshot({ path:test.info().outputPath("telefon.png") });
});

test("komputer: dolne menu jest ukryte", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "układ komputera");
  await login(page, "desktop");
  await expect(page.getByRole("navigation", { name:"Menu dolne" })).toBeHidden();
  await expect(page.getByRole("navigation", { name:"Główna nawigacja" })).toBeVisible();
});
