import { describe, expect, it } from 'vite-plus/test';
import { ChatScrollModel } from '../ChatScrollModel';

/** Liste mit 1000 px Inhalt in einem 400 px hohen Fenster — Ende bei scrollTop 600. */
function bei(
  scrollTop: number,
  scrollHeight = 1000,
): {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
} {
  return { scrollTop, scrollHeight, clientHeight: 400 };
}

describe('ChatScrollModel', () => {
  it('folgt anfangs dem Ende und zeigt keinen Pfeil', () => {
    const model = new ChatScrollModel();
    expect(model.following).toBe(true);
    expect(model.showJumpToEnd).toBe(false);
  });

  it('hört auf zu folgen, sobald der Nutzer hochscrollt — auch nur ein paar Pixel', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    model.onScroll(bei(590));
    expect(model.following).toBe(false);
    expect(model.showJumpToEnd).toBe(true);
  });

  it('bleibt abgekoppelt, wenn der Inhalt weiterwächst', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    model.onScroll(bei(400));
    // Inhalt wächst, Position bleibt: der Browser meldet höchstens dieselbe Position.
    model.onScroll(bei(400, 1500));
    expect(model.following).toBe(false);
  });

  it('folgt weiter, wenn nur der Inhalt wächst (eigenes Nachscrollen)', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    model.onScroll(bei(900, 1300));
    expect(model.following).toBe(true);
  });

  it('koppelt wieder an, wenn der Nutzer bis kurz vors Ende herunterscrollt', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    model.onScroll(bei(300));
    model.onScroll(bei(450));
    expect(model.following).toBe(false);
    model.onScroll(bei(580));
    expect(model.following).toBe(true);
    expect(model.showJumpToEnd).toBe(false);
  });

  it('schrumpft der Inhalt, gilt das Zurückspringen ans Ende nicht als Hochscrollen', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    // Verlauf neu geladen: kürzer, der Browser klemmt die Position ans neue Ende.
    model.onScroll(bei(100, 500));
    expect(model.following).toBe(true);
  });

  it('jumpToEnd koppelt wieder an, reset ebenso', () => {
    const model = new ChatScrollModel();
    model.onScroll(bei(600));
    model.onScroll(bei(100));
    model.jumpToEnd();
    expect(model.following).toBe(true);

    model.onScroll(bei(600));
    model.onScroll(bei(100));
    model.reset();
    expect(model.following).toBe(true);
    // Nach reset zählt die alte Position nicht mehr als Vergleich.
    model.onScroll(bei(50, 450));
    expect(model.following).toBe(true);
  });
});
