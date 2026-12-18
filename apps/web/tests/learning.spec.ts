import { test, expect } from "@playwright/test";

test("prywatny materiał, dyktando i historia", async ({ page }) => {
  const email = `uczen-${Date.now()}-${test.info().project.name}@example.test`;
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(email);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await expect(page.getByRole("heading", { name:"Twój angielski, krok po kroku." })).toBeVisible();
  await expect(page.getByText("Tutaj zacznie się Twoja historia")).toBeVisible();
  await page.screenshot({ path:test.info().outputPath("dashboard.png"), fullPage:true });
  await page.getByRole("link", { name:"Materiały", exact:true }).click();
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({
    name:"english-notes.txt", mimeType:"text/plain",
    buffer:Buffer.from("Learning English makes technical discussions easier. Practice every day to improve your skills.")
  });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });
  await page.getByRole("link", { name:"Ćwicz", exact:true }).click();
  await page.getByRole("button", { name:"Przygotuj dyktando" }).click();
  await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/, { timeout:30000 });
  await expect(page.getByText("Learning English makes technical discussions easier.", { exact:true })).toHaveCount(0);
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate((el:HTMLAudioElement) => el.readyState)).toBeGreaterThanOrEqual(1);
  await page.getByLabel("Co słyszysz?").fill("Learning English makes technical discussions easier.");
  await page.getByRole("button", { name:"Sprawdź odpowiedź" }).click();
  await expect(page.getByRole("heading", { name:"Zdanie wzorcowe" })).toBeVisible();
  await expect(page.locator(".reference")).toHaveText("Learning English makes technical discussions easier.");
  await expect(page.locator(".result-summary")).toContainText("100");
  await page.getByRole("link", { name:"Historia", exact:true }).click();
  await expect(page.locator("summary")).toContainText("english-notes.txt");
  await page.locator("summary").click();
  await expect(page.getByRole("heading", { name:"Zdanie wzorcowe" })).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.getByRole("link", { name:"Materiały", exact:true }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name:"Usuń english-notes.txt" }).click();
  await expect(page.getByText("Materiał został usunięty.")).toBeVisible();
});

test("niedozwolony plik i niedostępne API", async ({ page }) => {
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`error-${Date.now()}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await page.getByRole("link", { name:"Materiały", exact:true }).click();
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"file.exe", mimeType:"application/octet-stream", buffer:Buffer.from("bad") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Wybierz PDF, DOCX, PPTX lub TXT.");
  await page.route("**/v1/history", route => route.fulfill({ status:503, contentType:"application/json", body:JSON.stringify({ detail:"Usługa jest chwilowo niedostępna." }) }));
  await page.getByRole("link", { name:"Historia", exact:true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Usługa jest chwilowo niedostępna.");
});
