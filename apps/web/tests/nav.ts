import type { Page } from "@playwright/test";

/** Opens a section from the sidebar (desktop) or, on phones, from the bottom tabs or the "Więcej" menu. */
export async function goTo(page: Page, name: string) {
  const link = page.getByRole("link", { name, exact:true }).first();
  const more = page.getByRole("button", { name:"Więcej" });
  await link.or(more).first().waitFor();
  if (!(await link.isVisible())) await more.click();
  await link.click();
}
