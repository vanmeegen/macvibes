import { describe, expect, test } from 'bun:test';
import { DEFAULT_UPLOAD_LIMITS } from '@macvibes/shared';
import { checkUpload, sanitizeUploadName } from '../uploadCheck';
import {
  buildZip,
  concat,
  docx,
  gif,
  jpeg,
  pdf,
  png,
  pptx,
  rels,
  svg,
  text,
  webp,
  xlsx,
} from './fixtures';

const limits = DEFAULT_UPLOAD_LIMITS;
const check = (name: string, bytes: Uint8Array) => checkUpload({ name, bytes, limits });

function expectRejected(name: string, bytes: Uint8Array, reasonPart: string): void {
  const result = check(name, bytes);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.reason).toContain(reasonPart);
}

describe('checkUpload — angenommene Dateien', () => {
  test.each([
    ['bild.png', png(640, 480), 'png'],
    ['foto.JPG', jpeg(1024, 768), 'jpeg'],
    ['foto.jpeg', jpeg(1024, 768), 'jpeg'],
    ['anim.gif', gif(100, 100), 'gif'],
    ['bild.webp', webp(300, 200), 'webp'],
    ['logo.svg', svg(), 'svg'],
    ['brief.pdf', pdf(), 'pdf'],
    ['brief.docx', docx(), 'docx'],
    ['tabelle.xlsx', xlsx(), 'xlsx'],
    ['folien.pptx', pptx(), 'pptx'],
  ] as const)('%s wird als %s erkannt', (name, bytes, kind) => {
    const result = check(name, bytes);
    expect(result).toMatchObject({ ok: true, kind });
  });

  test('Bildmaße werden gemeldet', () => {
    expect(check('a.png', png(640, 480))).toMatchObject({ ok: true, width: 640, height: 480 });
    expect(check('a.jpg', jpeg(1024, 768))).toMatchObject({ ok: true, width: 1024, height: 768 });
    expect(check('a.gif', gif(12, 34))).toMatchObject({ ok: true, width: 12, height: 34 });
    expect(check('a.webp', webp(300, 200))).toMatchObject({ ok: true, width: 300, height: 200 });
  });

  test('Hyperlinks, eingebettete Bilder und eingebettete Office-Dateien sind erlaubt', () => {
    const bytes = pptx([
      {
        name: 'ppt/slides/_rels/slide1.xml.rels',
        content: rels('hyperlink', 'https://example.org', true),
      },
      { name: 'ppt/media/image1.png', content: png(10, 10) },
      { name: 'ppt/embeddings/Microsoft_Excel_Sheet1.xlsx', content: xlsx() },
    ]);
    expect(check('folien.pptx', bytes)).toMatchObject({ ok: true, kind: 'pptx' });
  });

  test('SVG mit internem Verweis und eingebettetem Bild ist erlaubt', () => {
    const inner =
      '<defs><g id="a"/></defs><use href="#a"/><image href="data:image/png;base64,AAAA"/>';
    expect(check('logo.svg', svg(inner))).toMatchObject({ ok: true, kind: 'svg' });
  });
});

describe('checkUpload — Typ und Endung', () => {
  test('unbekannte Endung', () => expectRejected('skript.exe', text('MZ'), 'nicht unterstützt'));
  test('alte Office-Formate', () => expectRejected('alt.doc', text('x'), '.docx'));
  test('Makro-Endung', () => expectRejected('makro.docm', docx(), 'nicht unterstützt'));
  test('ohne Endung', () => expectRejected('datei', png(1, 1), 'nicht unterstützt'));
  test('leere Datei', () => expectRejected('leer.png', new Uint8Array(), 'leer'));
  test('zu groß', () =>
    expect(
      checkUpload({ name: 'a.png', bytes: png(1, 1), limits: { ...limits, maxFileBytes: 10 } }),
    ).toMatchObject({
      ok: false,
    }));
  test('Inhalt passt nicht zur Endung (PNG als .jpg)', () =>
    expectRejected('bild.jpg', png(1, 1), 'Inhalt'));
  test('Inhalt passt nicht zur Endung (PDF als .png)', () =>
    expectRejected('bild.png', pdf(), 'Inhalt'));
  test('Inhalt passt nicht zur Endung (Text als .pdf)', () =>
    expectRejected('a.pdf', text('hallo'), 'Inhalt'));
  test('docx-Inhalt mit .xlsx-Endung', () => expectRejected('a.xlsx', docx(), 'Inhalt'));
  test('beliebiges ZIP als .docx', () =>
    expectRejected('a.docx', buildZip([{ name: 'readme.txt', content: 'x' }]), 'Inhalt'));
});

describe('checkUpload — Bilder', () => {
  test('Pixelbombe', () => expectRejected('riesig.png', png(60000, 60000), 'Bildpunkte'));
  test('Maße 0', () => expectRejected('null.png', png(0, 10), 'Maße'));
  test('abgeschnittenes PNG', () => expectRejected('kaputt.png', png(10, 10).slice(0, 12), 'Maße'));
  test('JPEG ohne Rahmen-Segment', () =>
    expectRejected('kaputt.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 'Maße'));
});

describe('checkUpload — Office', () => {
  test('Makros (vbaProject.bin)', () =>
    expectRejected('a.docx', docx([{ name: 'word/vbaProject.bin', content: 'x' }]), 'Makros'));
  test('eingebettetes OLE-Objekt', () =>
    expectRejected(
      'a.docx',
      docx([{ name: 'word/embeddings/oleObject1.bin', content: 'x' }]),
      'OLE',
    ));
  test('ActiveX', () =>
    expectRejected('a.xlsx', xlsx([{ name: 'xl/activeX/activeX1.bin', content: 'x' }]), 'ActiveX'));
  test('externe Dokumentvorlage', () =>
    expectRejected(
      'a.docx',
      docx([
        {
          name: 'word/_rels/settings.xml.rels',
          content: rels('attachedTemplate', 'https://evil.example/t.dotm', true),
        },
      ]),
      'extern',
    ));
  test('extern verknüpftes OLE-Objekt', () =>
    expectRejected(
      'a.docx',
      docx([
        {
          name: 'word/_rels/document.xml.rels',
          content: rels('oleObject', 'file:///c:/x.exe', true),
        },
      ]),
      'extern',
    ));
  test('Pfad mit ..', () =>
    expectRejected('a.docx', docx([{ name: '../../etc/passwd', content: 'x' }]), 'Pfad'));
  test('absoluter Pfad', () =>
    expectRejected('a.docx', docx([{ name: '/etc/passwd', content: 'x' }]), 'Pfad'));
  test('ZIP-Bombe (angebliche Größe)', () =>
    expectRejected(
      'a.xlsx',
      xlsx([{ name: 'xl/big.xml', content: 'x', declaredSize: 2_000_000_000 }]),
      'entpackt',
    ));
  test('zu viele Einträge', () =>
    expectRejected(
      'a.xlsx',
      xlsx(Array.from({ length: 6000 }, (_, i) => ({ name: `xl/f${i}.xml`, content: '' }))),
      'Einträge',
    ));
  test('verschlüsselter Eintrag', () =>
    expectRejected(
      'a.docx',
      docx([{ name: 'word/geheim.xml', content: 'x', flags: 1 }]),
      'verschlüsselt',
    ));
  test('kaputtes ZIP (nur Kopf)', () =>
    expectRejected('a.docx', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]), 'beschädigt'));
});

describe('checkUpload — PDF', () => {
  test('JavaScript', () =>
    expectRejected(
      'a.pdf',
      pdf('/OpenAction << /S /JavaScript /JS (app.alert(1)) >>'),
      'JavaScript',
    ));
  test('JavaScript, Name hex-maskiert', () =>
    expectRejected('a.pdf', pdf('/OpenAction << /S /J#61vaScript >>'), 'JavaScript'));
  test('Launch-Aktion', () =>
    expectRejected('a.pdf', pdf('/OpenAction << /S /Launch /F (cmd.exe) >>'), 'Programme'));
  test('eingebettete Datei', () =>
    expectRejected(
      'a.pdf',
      pdf('/Names << /EmbeddedFiles 2 0 R >> /Type /EmbeddedFile'),
      'eingebettete',
    ));
  test('verschlüsselt', () =>
    expectRejected(
      'a.pdf',
      text('%PDF-1.7\ntrailer\n<< /Root 1 0 R /Encrypt 5 0 R >>\n%%EOF'),
      'verschlüsselt',
    ));
  test('harmloses Wort im Text löst nichts aus', () =>
    expect(check('a.pdf', pdf('/Title (JavaScript lernen und Launch feiern)'))).toMatchObject({
      ok: true,
    }));
});

describe('checkUpload — SVG', () => {
  test('script', () => expectRejected('a.svg', svg('<script>alert(1)</script>'), 'Skript'));
  test('Event-Handler', () => expectRejected('a.svg', svg('<rect onload="alert(1)"/>'), 'Skript'));
  test('javascript:-Verweis', () =>
    expectRejected('a.svg', svg('<a href="javascript:alert(1)"><rect/></a>'), 'Skript'));
  test('javascript: per Zeichenreferenz', () =>
    expectRejected('a.svg', svg('<a href="&#x6A;avascript:alert(1)"><rect/></a>'), 'Skript'));
  test('foreignObject', () =>
    expectRejected('a.svg', svg('<foreignObject><body/></foreignObject>'), 'foreignObject'));
  test('externer Verweis', () =>
    expectRejected('a.svg', svg('<image href="https://evil.example/x.png"/>'), 'extern'));
  test('externer Verweis über xlink:href', () =>
    expectRejected('a.svg', svg('<use xlink:href="http://evil.example/x.svg#a"/>'), 'extern'));
  test('externes CSS', () =>
    expectRejected(
      'a.svg',
      svg('<style>@import url(https://evil.example/a.css);</style>'),
      'extern',
    ));
  test('DOCTYPE/Entities', () =>
    expectRejected('a.svg', svg('<rect/>', '<!DOCTYPE svg [<!ENTITY a "aaaa">]>'), 'DOCTYPE'));
  test('kein SVG', () => expectRejected('a.svg', text('<html><body/></html>'), 'Inhalt'));
  test('kein UTF-8', () =>
    expectRejected('a.svg', concat([new Uint8Array([0xff, 0xfe]), svg()]), 'UTF-8'));
});

describe('sanitizeUploadName', () => {
  test('behält normale Namen', () =>
    expect(sanitizeUploadName('Bericht 2026 (final).pdf')).toBe('Bericht 2026 (final).pdf'));
  test('Umlaute bleiben', () =>
    expect(sanitizeUploadName('Übersicht Größe.xlsx')).toBe('Übersicht Größe.xlsx'));
  test('Pfadanteile fallen weg', () => {
    expect(sanitizeUploadName('../../etc/passwd.png')).toBe('passwd.png');
    expect(sanitizeUploadName('C:\\Users\\x\\bild.png')).toBe('bild.png');
  });
  test('Steuer- und Sonderzeichen werden ersetzt', () =>
    expect(sanitizeUploadName('a\u0000b<c>|d?.png')).toBe('a_b_c_d_.png'));
  test('führende Punkte fallen weg', () =>
    expect(sanitizeUploadName('...versteckt.png')).toBe('versteckt.png'));
  test('Endung wird klein geschrieben', () =>
    expect(sanitizeUploadName('FOTO.JPG')).toBe('FOTO.jpg'));
  test('überlange Namen werden gekürzt, Endung bleibt', () => {
    const name = sanitizeUploadName(`${'x'.repeat(300)}.docx`);
    expect(name.length).toBeLessThanOrEqual(120);
    expect(name.endsWith('.docx')).toBe(true);
  });
  test('leerer Rest bekommt einen Namen', () =>
    expect(sanitizeUploadName('???.png')).toBe('datei.png'));
});
