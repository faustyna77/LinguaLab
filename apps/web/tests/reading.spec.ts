import { test, expect } from "@playwright/test";

test("czytanie na głos: podświetlenie słów, wymowa wzorcowa po najechaniu i usuwanie", async ({ page }) => {
  const email = `czytanie-${Date.now()}-${test.info().project.name}@example.test`;
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(email);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await page.getByRole("link", { name:"Materiały", exact:true }).click();
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain",
    buffer:Buffer.from("Learning English makes technical discussions easier. Practice every day to improve your skills. Reading articles builds vocabulary quickly.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });

  await page.getByRole("link", { name:"Czytanie", exact:true }).click();
  await expect(page.getByRole("heading", { name:"Czytanie na głos" })).toBeVisible();
  await expect(page.getByRole("button", { name:"Przygotuj tekst" })).toBeDisabled();
  await page.getByRole("combobox").first().selectOption({ label:"notes.txt" });
  await page.getByRole("button", { name:"Przygotuj tekst" }).click();
  const text = page.getByLabel("Tekst do przeczytania");
  await expect(text).toContainText("Learning English makes technical discussions easier.", { timeout:30000 });
  await expect(page.locator(".rword.good, .rword.bad")).toHaveCount(0);

  // Fake microphone: the test-mode recogniser hears only "I am learning English."
  await page.getByRole("button", { name:"Zacznij czytać" }).click();
  await expect(page.getByRole("button", { name:/Zakończ czytanie/ })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name:/Zakończ czytanie/ }).click();
  await expect(page.getByText(/poprawnie przeczytanych słów/)).toBeVisible({ timeout:30000 });
  await expect(text.locator(".rword.good")).toHaveText(["Learning", "English"]);
  const missed = text.locator(".rword.bad");
  await expect(missed).toHaveCount(16);
  await expect(page.locator(".speak-sentence")).toHaveCount(3);

  // Hovering a wrong word shows what was heard and plays the reference pronunciation.
  const first = missed.first();
  const audio = page.waitForResponse(r => r.url().includes("/audio?word=2") && r.status() === 200);
  await first.hover();
  await expect(first.getByRole("tooltip")).toBeVisible();
  await expect(first.getByRole("tooltip")).toContainText("Nie usłyszano tego słowa");
  expect((await audio).headers()["content-type"]).toContain("audio");
  const sentence = page.waitForResponse(r => r.url().includes("/audio?sentence=0") && r.status() === 200);
  await page.getByRole("button", { name:"Posłuchaj całego zdania 1" }).click();
  await sentence;
  await page.getByText("Co usłyszał program").click();
  await expect(page.getByText("I am learning English.", { exact:true })).toBeVisible();

  await expect(page.getByRole("heading", { name:"Ostatnie teksty" })).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.screenshot({ path:test.info().outputPath("czytanie.png"), fullPage:true });
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name:/Usuń tekst/ }).click();
  await expect(page.getByRole("heading", { name:"Ostatnie teksty" })).toHaveCount(0);
});
