import { test, expect } from "@playwright/test";

test("rozmowa z avatarem: powitanie, wiadomość tekstowa, nagranie i poprawki", async ({ page }) => {
  const email = `rozmowa-${Date.now()}-${test.info().project.name}@example.test`;
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(email);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await page.getByRole("link", { name:"Rozmowa", exact:true }).click();
  await expect(page.getByRole("heading", { name:"Rozmowa z avatarem AI" })).toBeVisible();
  await expect(page.getByText("Avatar przywita się głosem")).toBeVisible();
  await page.getByRole("button", { name:"Rozpocznij rozmowę" }).click();
  await expect(page.getByText("Hello! I am your English tutor.")).toBeVisible({ timeout:30000 });

  // Typed message: a one-word answer gets a correction from the (test-mode) tutor.
  await page.getByLabel("Twoja wiadomość").fill("Hello");
  await page.getByRole("button", { name:"Wyślij" }).click();
  await expect(page.getByText("Jak powiedzieć naturalniej")).toBeVisible({ timeout:30000 });
  await expect(page.getByText("That sounds good. Can you tell me more about it?")).toBeVisible();

  // Voice message: fake microphone -> WAV conversion -> server transcript.
  await page.getByRole("button", { name:"Nagraj wypowiedź" }).click();
  await expect(page.getByRole("button", { name:/Zakończ nagranie/ })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name:/Zakończ nagranie/ }).click();
  await expect(page.getByText("I am learning English.", { exact:true })).toBeVisible({ timeout:30000 });
  await expect(page.getByText("Brak błędów — świetnie!")).toBeVisible();
  await expect(page.getByRole("button", { name:"Odtwórz odpowiedź 2" })).toBeVisible();

  await expect(page.getByRole("heading", { name:"Ostatnie rozmowy" })).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.screenshot({ path:test.info().outputPath("rozmowa.png"), fullPage:true });
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name:/Usuń rozmowę/ }).click();
  await expect(page.getByRole("heading", { name:"Ostatnie rozmowy" })).toHaveCount(0);
});

test("rozmowa bez zgody na mikrofon nie blokuje pisania", async ({ page, context }) => {
  await context.clearPermissions();
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied", "NotAllowedError")); });
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`bez-mikrofonu-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await page.getByRole("link", { name:"Rozmowa", exact:true }).click();
  await page.getByRole("button", { name:"Rozpocznij rozmowę" }).click();
  await page.getByRole("button", { name:"Nagraj wypowiedź" }).click();
  await expect(page.getByText("Brak zgody na mikrofon.")).toBeVisible();
  await page.getByLabel("Twoja wiadomość").fill("I like music very much");
  await page.getByRole("button", { name:"Wyślij" }).click();
  await expect(page.getByText("I like music very much")).toBeVisible({ timeout:30000 });
});
