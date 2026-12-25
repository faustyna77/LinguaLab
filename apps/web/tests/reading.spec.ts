import { test, expect } from "@playwright/test";
import { goTo } from "./nav";

// Safari and iOS get live highlighting from our API instead of the browser, and the "mobile" project introduces itself as an iPhone.
const asAgent = (agent: string) => `Object.defineProperty(navigator, "userAgent", { get: () => ${JSON.stringify(agent)} })`;
const asChrome = { content: asAgent("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36") };
const asSafari = { content: asAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Safari/605.1.15") };

test("czytanie na głos: podświetlenie słów, wymowa wzorcowa po najechaniu i usuwanie", async ({ page }) => {
  const email = `czytanie-${Date.now()}-${test.info().project.name}@example.test`;
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(email);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await goTo(page, "Materiały");
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain",
    buffer:Buffer.from("Learning English makes technical discussions easier. Practice every day to improve your skills. Reading articles builds vocabulary quickly.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });

  await goTo(page, "Czytanie");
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
  await expect(page.getByText(/rozpoznanych słów zgodnych z tekstem/)).toBeVisible({ timeout:30000 });
  await expect(text.locator(".rword.recognized")).toHaveText(["Learning", "English"]);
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

test("czytanie na żywo: słowa podświetlają się w trakcie, a dokładny wynik zastępuje podgląd", async ({ page }) => {
  await page.addInitScript(asChrome);
  // Stand-in for the browser's speech recogniser: the test decides what it "hears".
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = ""; continuous = false; interimResults = false;
      onresult: ((event: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((event: unknown) => void) | null = null;
      start() { (window as unknown as { fakeSpeech: FakeRecognition }).fakeSpeech = this; }
      stop() { setTimeout(() => this.onend?.(), 0); }
      say(text: string) { this.onresult?.({ results: [{ 0: { transcript: text } }] }); }
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
  });
  const say = (text: string) => page.evaluate(value => (window as unknown as { fakeSpeech: { say(t: string): void } }).fakeSpeech.say(value), text);
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`czytanie-live-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await goTo(page, "Materiały");
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain",
    buffer:Buffer.from("Learning English makes technical discussions easier. Practice every day to improve your skills. Reading articles builds vocabulary quickly.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });
  await goTo(page, "Czytanie");
  await expect(page.getByLabel("Podświetlaj słowa na żywo")).toBeChecked();
  await page.getByRole("combobox").first().selectOption({ label:"notes.txt" });
  await page.getByRole("button", { name:"Przygotuj tekst" }).click();
  const text = page.getByLabel("Tekst do przeczytania");
  await expect(text).toContainText("Learning English makes", { timeout:30000 });

  await page.getByRole("button", { name:"Zacznij czytać" }).click();
  await expect(page.getByRole("button", { name:/Zakończ czytanie/ })).toBeVisible();
  await expect(text.locator(".rword.current")).toHaveText("Learning");
  await say("learning english makes technical");
  await expect(text.locator(".rword.recognized")).toHaveText(["Learning", "English", "makes", "technical"]);
  await expect(text.locator(".rword.current")).toHaveText("discussions");
  // A half-heard word is not judged yet...
  await say("learning english makes technical dis");
  await expect(text.locator(".rword.bad")).toHaveCount(0);
  // ...but once the student has read on, it is marked wrong and shows what was heard.
  await say("learning english makes technical dis easier");
  const wrong = text.locator(".rword.bad");
  await expect(wrong).toHaveCount(1);
  await expect(wrong).toContainText("discussions");
  await wrong.hover();
  await expect(wrong.getByRole("tooltip")).toContainText("dis");
  await expect(text.locator(".rword.recognized")).toHaveText(["Learning", "English", "makes", "technical", "easier."]);

  // The accurate server check (fake microphone, test-mode recogniser hears "I am learning English.") replaces the preview.
  await page.waitForTimeout(800);
  await page.getByRole("button", { name:/Zakończ czytanie/ }).click();
  await expect(page.getByText(/rozpoznanych słów zgodnych z tekstem/)).toBeVisible({ timeout:30000 });
  await expect(text.locator(".rword.recognized")).toHaveText(["Learning", "English"]);
  await expect(text.locator(".rword.bad")).toHaveCount(16);
  await expect(page.locator(".speak-sentence")).toHaveCount(3);
});

test("podświetlanie na żywo można wyłączyć", async ({ page }) => {
  await page.addInitScript(asChrome);
  await page.addInitScript(() => {
    class Stub { start() { /* never listens */ } stop() { /* nothing to stop */ } }
    Object.assign(window, { SpeechRecognition: Stub, webkitSpeechRecognition: Stub });
  });
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`czytanie-off-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await goTo(page, "Czytanie");
  await expect(page.getByText(/dźwięk jest wtedy wysyłany do jej dostawcy/)).toBeVisible();
  await page.getByLabel("Podświetlaj słowa na żywo").uncheck();
  await page.reload();
  await expect(page.getByLabel("Podświetlaj słowa na żywo")).not.toBeChecked();
});

test("po czytaniu można odsłuchać siebie i porównać słowo ze wzorem", async ({ page }) => {
  // Record every sound the page plays, and give the test-mode result the word times a real check returns.
  await page.addInitScript(() => {
    const played: number[] = []; Object.assign(window, { played });
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { this.addEventListener("loadedmetadata", () => played.push(this.duration), { once: true }); return original.call(this); };
  });
  await page.route("**/v1/readings/*/attempts", async route => {
    const response = await route.fetch(); const body = await response.json();
    Object.assign(body.sentences[0].tokens[0], { status: "mispronounced", start: 0.2, end: 0.7 });
    Object.assign(body.sentences[0].tokens[1], { start: 0.7, end: 1.1 });
    await route.fulfill({ response, json: body });
  });
  const played = () => page.evaluate(() => (window as unknown as { played: number[] }).played.map(x => Math.round(x * 10) / 10));
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`czytanie-own-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await goTo(page, "Materiały");
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain", buffer:Buffer.from("Learning English makes technical discussions easier.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });
  await goTo(page, "Czytanie");
  await page.getByRole("combobox").first().selectOption({ label:"notes.txt" });
  await page.getByRole("button", { name:"Przygotuj tekst" }).click();
  await page.getByRole("button", { name:"Zacznij czytać" }).click();
  await page.waitForTimeout(1800);
  await page.getByRole("button", { name:/Zakończ czytanie/ }).click();
  await expect(page.getByText(/Nagrania nie zapisujemy/)).toBeVisible({ timeout:30000 });

  const reference = page.waitForResponse(r => r.url().includes("/audio?word=1") && r.status() === 200);
  await page.getByRole("button", { name:/^English — porównaj/ }).click();
  await expect(page.getByRole("group", { name:"Porównanie słowa English" })).toBeVisible();
  await reference; // the student first, then the model voice
  await expect.poll(async () => (await played()).length).toBe(2);
  expect((await played())[0]).toBe(0.4);
  await page.getByRole("button", { name:/^Learning — Wymowa do poprawy/ }).click();
  const panel = page.getByRole("group", { name:"Porównanie słowa Learning" });
  await panel.getByRole("button", { name:"Moje nagranie" }).click();
  await expect.poll(async () => (await played()).at(-1)).toBe(0.5);
  // The model voice plays on its own, also when it interrupts another sound; "Porównaj" always starts with the student.
  const before = (await played()).length;
  await panel.getByRole("button", { name:"Wzór" }).click();
  await expect.poll(async () => (await played()).length).toBe(before + 1);
  expect((await played()).at(-1)).not.toBe(0.5);
  await panel.getByRole("button", { name:"Porównaj" }).click();
  await expect.poll(async () => (await played()).length).toBe(before + 2);
  await page.waitForTimeout(150);
  expect(await played()).toHaveLength(before + 2); // the student is still being played
  expect((await played()).at(-1)).toBe(0.5);
  await expect.poll(async () => (await played()).length).toBe(before + 3);
  await page.getByRole("button", { name:"Odsłuchaj całe swoje nagranie" }).click();
  await expect.poll(async () => (await played()).at(-1)!).toBeGreaterThan(1.2);
  await page.getByRole("button", { name:"Stop", exact:true }).click();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.locator("body").evaluate(el => el.clientWidth));
  await page.screenshot({ path:"/shots/own-" + test.info().project.name + ".png", fullPage:true }).catch(() => undefined);

  // Reopening the text, also after visiting another page, still has the recording; reloading the page drops it.
  await page.getByRole("button", { name:"Otwórz" }).first().click();
  await expect(page.getByRole("group", { name:/Porównanie słowa/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name:"Odsłuchaj całe swoje nagranie" })).toBeVisible();
  await goTo(page, "Materiały");
  await goTo(page, "Czytanie");
  await page.getByRole("button", { name:"Otwórz" }).first().click();
  await expect(page.getByRole("button", { name:"Odsłuchaj całe swoje nagranie" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name:"Otwórz" }).first().click();
  await expect(page.getByText(/Tego nagrania już nie ma/)).toBeVisible();
  await expect(page.getByRole("button", { name:"Odsłuchaj całe swoje nagranie" })).toHaveCount(0);
});

test("w Safari słowa podświetla na żywo nasz serwer, a rozpoznawanie przeglądarki nie wycisza nagrania", async ({ page }) => {
  await page.addInitScript(asSafari);
  await page.addInitScript(() => {
    class Stub { start() { Object.assign(window, { recogniserStarted: true }); } stop() { /* nothing to stop */ } }
    Object.assign(window, { SpeechRecognition: Stub, webkitSpeechRecognition: Stub });
  });
  await page.goto("/logowanie");
  await page.getByLabel("Email", { exact:true }).fill(`czytanie-safari-${Date.now()}-${test.info().project.name}@example.test`);
  await page.getByRole("button", { name:"Wejdź na konto testowe" }).click();
  await goTo(page, "Materiały");
  await page.getByLabel("Wybierz materiał", { exact:true }).setInputFiles({ name:"notes.txt", mimeType:"text/plain", buffer:Buffer.from("Learning English makes technical discussions easier.") });
  await expect(page.getByText("Materiał jest gotowy. Możesz rozpocząć dyktando.")).toBeVisible({ timeout:30000 });
  await goTo(page, "Czytanie");
  await expect(page.getByText(/wysyłamy krótkie fragmenty nagrania/)).toBeVisible();
  await page.getByRole("combobox").first().selectOption({ label:"notes.txt" });
  await page.getByRole("button", { name:"Przygotuj tekst" }).click();
  await page.getByRole("button", { name:"Zacznij czytać" }).click();
  // The test-mode recogniser hears "I am learning English." in every piece.
  await expect(page.getByLabel("Tekst do przeczytania").locator(".rword.recognized")).toHaveText(["Learning", "English"], { timeout:10000 });
  await expect(page.getByRole("button", { name:/Zakończ czytanie/ })).toBeVisible(); // still recording
  await page.getByRole("button", { name:/Zakończ czytanie/ }).click();
  await expect(page.getByRole("button", { name:"Odsłuchaj całe swoje nagranie" })).toBeVisible({ timeout:30000 });
  expect(await page.evaluate(() => "recogniserStarted" in window)).toBe(false);
});
