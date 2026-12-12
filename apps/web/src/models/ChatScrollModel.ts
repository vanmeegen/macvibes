import { makeAutoObservable } from 'mobx';

/** Maße der Nachrichtenliste, wie das DOM sie beim Scroll-Ereignis liefert. */
export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * Entscheidet, ob die Nachrichtenliste dem Ende folgt. Die Komponente meldet
 * nur Scroll-Ereignisse und scrollt, solange `following` gilt.
 */
/** So nah am Ende koppelt Herunterscrollen wieder an. */
const ANKOPPEL_ABSTAND_PX = 40;

export class ChatScrollModel {
  following = true;
  /** Letzte gemeldete Position — Vergleichswert fürs Hochscrollen, nicht observable. */
  private lastTop: number | null = null;

  constructor() {
    makeAutoObservable<this, 'lastTop'>(this, { lastTop: false }, { autoBind: true });
  }

  get showJumpToEnd(): boolean {
    return !this.following;
  }

  onScroll(metrics: ScrollMetrics): void {
    const abstand = metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight;
    const hochgescrollt = this.lastTop !== null && metrics.scrollTop < this.lastTop - 0.5;
    this.lastTop = metrics.scrollTop;
    // Hochscrollen koppelt sofort ab — auch wenige Pixel, sonst zieht die
    // nächste Antwortzeile die Liste dem Finger wieder weg. Steht die Liste
    // dabei trotzdem am Ende, ist der Inhalt geschrumpft, nicht der Nutzer
    // gescrollt.
    if (hochgescrollt && abstand > 1) {
      this.following = false;
    } else if (abstand <= ANKOPPEL_ABSTAND_PX) {
      this.following = true;
    }
  }

  /** Pfeil geklickt oder selbst gesendet: wieder dem Ende folgen. */
  jumpToEnd(): void {
    this.following = true;
  }

  /** Anderes Projekt geöffnet: von vorn, ohne Vergleichswert der alten Liste. */
  reset(): void {
    this.following = true;
    this.lastTop = null;
  }
}
