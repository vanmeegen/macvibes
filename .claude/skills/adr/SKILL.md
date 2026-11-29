---
name: adr
description: Architekturentscheidungen in macvibes als ADR unter docs/adr festhalten oder ersetzen. Nutzen bei Technologie- und Strukturentscheidungen, schwer umkehrbaren Weichenstellungen, neuen Schichtkanten oder Abweichung von einem bestehenden ADR.
---

# ADR – Architekturentscheidungen in macvibes

Ein ADR hält das _Warum_ fest. Das _Was_ steht im Code und in der Regelmatrix
von `oxlint.config.ts`, die Durchsetzung übernimmt der Skill `arch-guard`. Ein
ADR wiederholt beides nicht, sondern verweist darauf.

Grundformat und die Kriterien, wann ein ADR lohnt, stehen in
`.claude/skills/domain-modeling/ADR-FORMAT.md`. Dieser Skill ergänzt sie um
das, was in diesem Repo zusätzlich gilt.

## Wann

Zusätzlich zu den drei Kriterien aus `ADR-FORMAT.md` (schwer umkehrbar,
überraschend ohne Kontext, echter Trade-off) braucht es hier ein ADR, wenn

- eine Schichtkante in `oxlint.config.ts` neu erlaubt oder eine Regel dort
  gelockert werden soll,
- sich der Host↔VM-Vertrag, der Agent-Transport oder der VM-Lebenszyklus
  grundsätzlich ändert,
- ein Versions-Pin (Bun, microsandbox) aufgehoben oder verschoben wird,
- von einem bestehenden ADR abgewichen wird.

Fällt dir während einer Coding-Aufgabe eine solche Entscheidung auf, halte an
und schlage das ADR vor, statt stillschweigend zu entscheiden.

## Ablauf

1. **Bestand lesen.** Alle Dateien unter `docs/adr/` (es sind wenige) und die
   Stellen in `CLAUDE.md`, die das Thema berühren.
2. **Betroffene Schichten benennen.** Mit den Namen aus der Matrix in
   `oxlint.config.ts` (`core`, `preview`, `sandbox`, `agent`, `services`,
   `schema`, `http`, im Web `pages`, `models`, `api`). Existiert ein Ordner
   `groma/`, zusätzlich `groma view <datei> --plain` für die betroffenen
   Dateien; Befehle im Zweifel mit `groma --help` prüfen.
3. **Lücken klären.** Nur nachfragen, was sich nicht aus Gespräch und Code
   ergibt. Keine Alternativen oder Begründungen erfinden, um Abschnitte zu
   füllen. Messwerte und Live-Befunde mit Datum nennen, wie in den
   bestehenden ADRs.
4. **Schreiben.** `docs/adr/NNNN-kebab-titel.md`, vierstellig fortlaufend, auf
   Deutsch. Status zunächst `proposed`.
5. **Freigabe.** ADR zeigen; Status erst nach ausdrücklicher Zustimmung auf
   `accepted` setzen.
6. **Durchsetzung übergeben.** Enthält das ADR eine prüfbare Regel, den Skill
   `arch-guard` anwenden.
7. **Verweise nachziehen.** Beschreibt `CLAUDE.md` den geänderten Sachverhalt,
   dort die Aussage anpassen und die ADR-Nummer nennen.

## Form

Kurz bleiben; ein ADR darf ein Absatz sein. Bewährt hat sich:

```md
---
status: proposed
---

# <Entscheidung als kurzer Aussagesatz>

<Kontext und Auslöser, 3–6 Sätze, mit Befund und Datum.>

**Entscheidung:** <Was gilt jetzt, und der ausschlaggebende Grund.>

**Bewusst NICHT:** <Was naheliegend wäre, aber ausgeschlossen ist.>

## Konsequenzen

- <Folge, auch die unbequeme.>

## Durchsetzung

- Automatisch: <Regel in oxlint.config.ts oder Test, der bricht.>
- Nur per Review: <Was sich nicht mechanisch prüfen lässt.>
```

`Bewusst NICHT` und `Konsequenzen` nur aufnehmen, wenn sie etwas sagen. Der
Abschnitt `Durchsetzung` entfällt nie: Entweder steht dort eine prüfbare Regel
oder ausdrücklich „nur per Review".

## Regeln

- **Akzeptierte ADRs werden inhaltlich nicht umgeschrieben.** Ändert sich die
  Entscheidung, entsteht ein neues ADR; im alten ändert sich nur der Status auf
  `superseded by ADR-NNNN`.
- Ein ADR pro Entscheidung.
- Jedes ADR nennt mindestens einen Preis. Eine Entscheidung ohne Nachteil ist
  meist keine Architekturentscheidung.
