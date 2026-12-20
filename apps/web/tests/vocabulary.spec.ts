import { test, expect, type Page } from "@playwright/test";

async function prepare(page: Page, label: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`slowka-${label}-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await page.getByRole("link", { name:"Materiały", exact:true }).click();
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain",
    buffer:Buffer.from("Learning English makes technical discussions easier. Practice every day to improve your skills. Reading articles builds vocabulary quickly.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });
  await page.getByRole("link", { name:"Słówka", exact:true }).click();
  await expect(page.getByRole("heading", { name:"Słówka i fiszki" })).toBeVisible();
  await expect(page.getByText("Twoja lista jest jeszcze pusta")).toBeVisible();
  await page.getByRole("button", { name:"Wybierz słówka z materiału" }).click();
  await expect(page.getByText(/Dodano \d+ nowych słówek\./)).toBeVisible({ timeout:30000 });
  const rows = await page.locator(".vocab-list li").evaluateAll(list => list.map(li => ({
    term: li.querySelector("strong")?.textContent || "", translation: li.querySelector(".vocab-main span")?.textContent || "",
    example: li.querySelector("small")?.textContent || "" })));
  expect(rows.length).toBeGreaterThanOrEqual(3);
  await page.getByRole("tab", { name:/Ćwicz/ }).click();
  return rows;
}

test("słówka: wybór z materiału, fiszki, quiz, luki i tłumaczenie", async ({ page }) => {
  const rows = await prepare(page, "pelny");
  // Flashcards: flip, rate, finish the session.
  await page.getByLabel("Liczba pytań").selectOption("5");
  await page.getByRole("button", { name:"Rozpocznij" }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name:"Pokaż odpowiedź" }).first().click();
    await page.getByRole("button", { name: i % 2 ? "Nie znam" : "Znam", exact:true }).click();
  }
  await expect(page.getByRole("heading", { name:"Gotowe!" })).toBeVisible();
  await expect(page.locator(".vocab-score")).toContainText("/ 5");

  // Quiz: pick the right translation; the page marks it as correct.
  await page.getByLabel("Kierunek").selectOption("en-pl");
  await page.getByRole("radio", { name:/Quiz/ }).check({ force:true });
  await page.getByRole("button", { name:"Rozpocznij" }).click();
  const prompt = (await page.locator(".exercise-prompt").textContent())!.trim();
  const translation = rows.find(r => r.term === prompt)!.translation;
  await page.getByRole("button", { name:translation, exact:true }).click();
  await expect(page.getByText("Dobrze!", { exact:true })).toBeVisible();
  await page.getByRole("button", { name:"Dalej" }).click();

  // Cloze: the hint carries the translation, from which the test derives the missing word.
  await page.getByRole("button", { name:"Zacznij od nowa" }).click();
  await page.getByRole("radio", { name:/Uzupełnianie luk/ }).check({ force:true });
  await page.getByRole("button", { name:"Zacznij od nowa" }).click();
  await expect(page.locator(".exercise-prompt")).toContainText("_____");
  const hint = (await page.getByText(/^Podpowiedź:/).textContent())!.replace("Podpowiedź:", "").trim();
  await page.getByRole("textbox", { name:"Brakujące słowo" }).fill(rows.find(r => r.translation === hint)!.term);
  await page.getByRole("button", { name:"Sprawdź" }).click();
  await expect(page.getByText("Dobrze!", { exact:true })).toBeVisible();
  await page.getByRole("button", { name:"Dalej" }).click();

  // Translation: Polish -> English using the stored example sentence.
  await page.getByRole("button", { name:"Zacznij od nowa" }).click();
  await page.getByRole("radio", { name:/Tłumaczenie zdań/ }).check({ force:true });
  await page.getByLabel("Kierunek").selectOption("pl-en");
  await page.getByRole("button", { name:"Zacznij od nowa" }).click();
  const polish = (await page.locator(".exercise-prompt").textContent())!.trim();
  const reference = rows.find(r => `Zdanie testowe: ${r.example}` === polish)!.example;
  await page.getByLabel("Twoje tłumaczenie").fill(reference);
  await page.getByRole("button", { name:"Sprawdź" }).click();
  await expect(page.getByText("Ocena: 100/100.")).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.screenshot({ path:test.info().outputPath("slowka.png"), fullPage:true });
});

test("słówka: pulpit pokazuje powtórki, a słówko można usunąć", async ({ page }) => {
  const rows = await prepare(page, "pulpit");
  await page.getByRole("link", { name:"Pulpit", exact:true }).click();
  await expect(page.getByText(`${rows.length} słówek czeka na powtórkę`)).toBeVisible({ timeout:15000 });
  await page.getByRole("link", { name:"Powtórz teraz" }).click();
  await expect(page.getByRole("tab", { name:/Ćwicz/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name:"Moje słówka" }).click();
  await page.getByRole("button", { name:`Usuń słówko ${rows[0].term}` }).click();
  await expect(page.locator(".vocab-list li")).toHaveCount(rows.length - 1);
});
