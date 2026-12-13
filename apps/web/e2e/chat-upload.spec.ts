import { createOwnProject, expect, test } from './fixtures';

// Datei-Anhänge im Chat: hochladen, prüfen lassen, mit der Nachricht senden.
// Geprüft wird auf dem Server — der Test sieht, was beim Nutzer ankommt.

/** Kleinstes PNG, das die Kopfprüfung besteht (Signatur + IHDR mit Maßen). */
function png(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'latin1');

test('Dateien anhängen und senden — der Agent bekommt sie, die Nachricht zeigt sie', async ({
  page,
  chatPage,
}) => {
  await createOwnProject(page, 'Upload Senden');
  const anhaenge = page.getByTestId('chat-attachment');

  await page.getByTestId('chat-attach-input').setInputFiles([
    { name: 'Skizze.png', mimeType: 'image/png', buffer: png(640, 480) },
    { name: 'Bericht.pdf', mimeType: 'application/pdf', buffer: PDF },
  ]);
  await expect(anhaenge).toHaveCount(2);
  await expect(anhaenge.nth(0)).toHaveAttribute('data-status', 'ready');
  await expect(anhaenge.nth(1)).toHaveAttribute('data-status', 'ready');

  await chatPage.send('Was ist das?');

  // Die eigene Nachricht trägt beide Anhänge, das Eingabefeld ist wieder leer.
  await expect(page.getByTestId('chat-message-attachment')).toHaveCount(2);
  await expect(anhaenge).toHaveCount(0);
  // Der Fake-Agent nennt im Echo, welche Anhänge bei ihm ankamen.
  await expect(chatPage.messagesByRole('assistant').last()).toContainText(
    'Skizze.png, Bericht.pdf',
    { timeout: 20_000 },
  );

  // Nach einem Reload stehen die Anhänge weiter an der Nachricht.
  await page.reload();
  await expect(page.getByTestId('chat-message-attachment')).toHaveCount(2);
});

test('nur ein Anhang, kein Text: Senden ist möglich', async ({ page, chatPage }) => {
  await createOwnProject(page, 'Upload Ohne Text');
  await expect(chatPage.sendButton).toBeDisabled();

  await page
    .getByTestId('chat-attach-input')
    .setInputFiles([{ name: 'Bericht.pdf', mimeType: 'application/pdf', buffer: PDF }]);
  await expect(page.getByTestId('chat-attachment')).toHaveAttribute('data-status', 'ready');
  await expect(chatPage.sendButton).toBeEnabled();
  await chatPage.sendButton.click();

  await expect(page.getByTestId('chat-message-attachment')).toHaveCount(1);
});

test('eine abgelehnte Datei zeigt ihren Grund und wird nicht gesendet', async ({
  page,
  chatPage,
}) => {
  await createOwnProject(page, 'Upload Abgelehnt');

  // Text, der sich als Bild ausgibt — der Server erkennt es am Inhalt.
  await page
    .getByTestId('chat-attach-input')
    .setInputFiles([
      { name: 'getarnt.png', mimeType: 'image/png', buffer: Buffer.from('kein Bild') },
    ]);

  const anhang = page.getByTestId('chat-attachment');
  await expect(anhang).toHaveAttribute('data-status', 'error');
  await expect(page.getByTestId('chat-attachment-error')).toBeVisible();
  // Ohne Text und ohne gültigen Anhang gibt es nichts zu senden.
  await expect(chatPage.sendButton).toBeDisabled();

  // Der abgelehnte Eintrag lässt sich wegklicken.
  await anhang.locator('.MuiChip-deleteIcon').click();
  await expect(anhang).toHaveCount(0);
});

test('hochgeladen, aber noch nicht gesendet: nach einem Reload ist der Anhang noch da', async ({
  page,
}) => {
  await createOwnProject(page, 'Upload Reload');
  await page
    .getByTestId('chat-attach-input')
    .setInputFiles([{ name: 'Skizze.png', mimeType: 'image/png', buffer: png(10, 10) }]);
  await expect(page.getByTestId('chat-attachment')).toHaveAttribute('data-status', 'ready');

  await page.reload();
  await expect(page.getByTestId('chat-attachment')).toHaveCount(1);
  await expect(page.getByTestId('chat-attachment')).toHaveAttribute('data-status', 'ready');
});
