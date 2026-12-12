import type { Page } from '@playwright/test';
import { createOwnProject, expect, test } from './fixtures';

// Scroll-Verhalten des Chats:
//  1. Wer während einer Antwort hochscrollt, bleibt dort — ein Pfeil führt
//     zurück ans Ende.
//  2. Es scrollt nur die Nachrichtenliste, nie das ganze Fenster: die Toolbar
//     bleibt immer erreichbar.

/** Langer Prompt → der Fake-Agent streamt ihn Wort für Wort zurück (viele Zeilen). */
function langerPrompt(woerter: number): string {
  return Array.from({ length: woerter }, (_, i) => `wort${i}`).join(' ');
}

interface Fenstermasse {
  scrollY: number;
  dokumentHoehe: number;
  fensterHoehe: number;
}

async function fenstermasse(page: Page): Promise<Fenstermasse> {
  // Als Ausdruck im Browser ausgewertet — die E2E-Typen kennen kein DOM.
  return page.evaluate<Fenstermasse>(
    '({ scrollY: window.scrollY, dokumentHoehe: document.documentElement.scrollHeight, fensterHoehe: window.innerHeight })',
  );
}

async function abstandZumEnde(page: Page): Promise<number> {
  return page
    .getByTestId('chat-scroll')
    .evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
}

test('Hochscrollen während der Antwort bleibt stehen; der Pfeil führt ans Ende', async ({
  page,
  chatPage,
}) => {
  test.setTimeout(90_000);
  await createOwnProject(page, 'Scroll Halten');
  const liste = page.getByTestId('chat-scroll');
  const pfeil = page.getByTestId('chat-scroll-to-end');

  await chatPage.send(langerPrompt(900));
  // Warten, bis die Antwort die Liste überfüllt — bis dahin folgt sie dem Ende.
  await expect
    .poll(() => liste.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 30_000 })
    .toBeGreaterThan(300);
  expect(await abstandZumEnde(page)).toBeLessThan(40);
  await expect(pfeil).toBeHidden();

  // Hochscrollen wie ein Nutzer (Mausrad), während die Antwort weiter streamt.
  await liste.hover();
  await page.mouse.wheel(0, -250);
  await expect(pfeil).toBeVisible();
  const oben = await liste.evaluate((el) => el.scrollTop);
  const laengeVorher = await liste.evaluate((el) => el.scrollHeight);
  await expect
    .poll(() => liste.evaluate((el) => el.scrollHeight), { timeout: 15_000 })
    .toBeGreaterThan(laengeVorher + 100);
  // Die Antwort ist gewachsen, die Position nicht mitgewandert.
  expect(await liste.evaluate((el) => el.scrollTop)).toBe(oben);
  await expect(pfeil).toBeVisible();

  // Pfeil → ans Ende, Pfeil weg, und die Liste folgt wieder.
  await pfeil.click();
  await expect(pfeil).toBeHidden();
  await expect.poll(() => abstandZumEnde(page)).toBeLessThan(40);
  const laengeNachher = await liste.evaluate((el) => el.scrollHeight);
  await expect
    .poll(() => liste.evaluate((el) => el.scrollHeight), { timeout: 15_000 })
    .toBeGreaterThan(laengeNachher + 50);
  await expect.poll(() => abstandZumEnde(page)).toBeLessThan(40);
});

for (const groesse of [
  { name: 'Desktop', width: 1280, height: 800 },
  { name: 'Phone', width: 390, height: 844 },
  // Phone mit offener Tastatur bzw. sehr kleines Fenster.
  { name: 'Niedrig', width: 390, height: 420 },
]) {
  test(`${groesse.name}: nur die Nachrichtenliste scrollt, die Toolbar bleibt sichtbar`, async ({
    page,
    chatPage,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: groesse.width, height: groesse.height });
    await createOwnProject(page, 'Scroll Fenster');

    await chatPage.send(langerPrompt(500));
    await expect(chatPage.stopButton).toBeHidden({ timeout: 60_000 });
    // Mehrzeiliger Entwurf: die Eingabe wächst, darf das Fenster aber nicht sprengen.
    await chatPage.chatInput.fill('a\nb\nc\nd\ne\nf\ng\nh');

    const masse = await fenstermasse(page);
    expect(masse.dokumentHoehe).toBeLessThanOrEqual(masse.fensterHoehe);
    expect(masse.scrollY).toBe(0);
    await expect(chatPage.backButton).toBeInViewport();
    await expect(chatPage.chatInput).toBeInViewport();

    // Auch ein Scroll-Versuch am Fenster bewegt die Seite nicht.
    await page.mouse.move(groesse.width / 2, 20);
    await page.mouse.wheel(0, 600);
    expect((await fenstermasse(page)).scrollY).toBe(0);
    await expect(chatPage.backButton).toBeInViewport();
  });
}
