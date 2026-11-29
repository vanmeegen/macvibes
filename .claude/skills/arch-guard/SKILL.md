---
name: arch-guard
description: Architekturregeln in macvibes als ausführbare Checks durchsetzen (Regelmatrix in oxlint.config.ts, bun run ci). Nutzen nach neuen ADRs, wenn der Lint eine Schichtverletzung meldet, vor einer neuen Import-Kante und vor Abschluss von Code-Änderungen.
---

# arch-guard – Architektur durchsetzen statt beschreiben

Grundsatz: Eine Regel, die nur als Text existiert, gilt als nicht durchgesetzt.
In macvibes ist das Architektur-Gate bereits vorhanden: `oxlint` mit
`eslint-plugin-boundaries`, konfiguriert in `oxlint.config.ts`, ausgeführt von
`bun run lint` und damit von `bun run ci`. Dieser Skill beschreibt, wie man
damit arbeitet. Er führt kein zweites Werkzeug ein.

## Wo die Regeln stehen

| Art der Regel                                                           | Ort in `oxlint.config.ts`            |
| ----------------------------------------------------------------------- | ------------------------------------ |
| Schichtkanten Server und Web (wer darf wen importieren)                 | Matrix `serverRules` / `webRules`    |
| Zuordnung Datei → Schicht                                               | `serverElements` / `webElements`     |
| npm-Grenzen (z. B. GraphQL nur in `schema`/`http`, kein DB-Wert-Import) | Blöcke mit `no-restricted-imports`   |
| Alles Übrige                                                            | verboten, weil `default: 'disallow'` |

Die Matrix ist zugleich die Architektur-Doku: Jede erlaubte Kante trägt einen
Kommentar, warum sie existiert.

## Regel aus einem ADR übersetzen

1. Abschnitt „Durchsetzung" des ADR lesen (Skill `adr`).
2. Passende Stelle wählen: Projekt-Kante → Matrix, npm-Paket →
   `no-restricted-imports`. oxlint mischt die Optionen einer Regel über mehrere
   Blöcke nicht, der letzte Treffer gewinnt; deshalb trägt jeder Block die
   vollständige Liste für seine Dateimenge.
3. Kommentar an die Regel schreiben: ein Satz Begründung plus ADR-Nummer.
4. Beweisen, dass die Regel greift: einen absichtlichen Verstoß einbauen,
   `bun run lint` rot sehen, Verstoß wieder entfernen. Eine Regel, die nie
   rot war, ist ungeprüft.
5. Was sich nicht als Import-Regel ausdrücken lässt, als Test absichern. Geht
   auch das nicht, bleibt es im ADR unter „nur per Review" stehen. Keine
   Schein-Checks bauen.

## Wenn der Lint eine Schichtverletzung meldet

- **Der Code wird angepasst, nicht die Regel.** Übliche Auswege: Typ oder
  Konstante in die tiefere Schicht ziehen (`core`, `preview`), Abhängigkeit
  umdrehen, Fähigkeit über den Kontext hereinreichen statt zu importieren
  (Vorbild: Session-Cookies über `ctx.session.*`).
- Eine neue Kante erlauben, eine Regel lockern oder eine Datei einer anderen
  Schicht zuordnen ist eine Architekturentscheidung. Nie stillschweigend:
  anhalten, Konflikt erklären, und nur mit Zustimmung über ein ADR ändern.
- **Kein `eslint-disable` / `oxlint-disable` für `boundaries/*` oder
  `no-restricted-imports`.** Der Lint läuft mit
  `--report-unused-disable-directives`; Ausnahmen gehören begründet in die
  Matrix, nicht in die Datei.
- Sandbox und Agent sind Geschwister und importieren einander nicht. `preview`
  importiert gar nichts, weil es ins VM-Bundle gebündelt wird. Diese beiden
  Grenzen sind besonders teuer zu brechen.

## Erlaubnisse aufräumen

Jede ungenutzte Erlaubnis ist ein Loch im Gate. Fällt beim Arbeiten auf, dass
eine erlaubte Kante im Importgraphen nicht mehr vorkommt, dem Nutzer
vorschlagen, sie zu streichen, mit Kommentar, warum sie entfiel. Das Vorgehen
ist in der Matrix mehrfach belegt.

## Optional: groma.md

Nur wenn ein Ordner `groma/` existiert:

- `groma scan` ausführen; zeigt `git status groma/` danach Änderungen, ist das
  neue Architektur. Nach `groma agent-instructions` kuratieren und `groma/`
  zusammen mit dem Code committen.
- `groma lint` ausführen und Funde (doppelte Logik) entweder zusammenführen
  oder begründet stehen lassen.

Die groma-CLI ändert sich schnell: Befehle mit `groma --help` prüfen, Version
in der CI pinnen. Existiert `groma/` nicht, diesen Abschnitt überspringen und
groma nicht eigenmächtig einführen.

## Vor Abschluss jeder Code-Aufgabe

`bun run ci` ausführen und das Ergebnis ehrlich berichten. Eine Aufgabe mit
rotem Architektur-Gate ist nicht fertig; das ausdrücklich sagen, statt sie als
erledigt zu melden. Bei Änderungen an Turn-Handling, Agent-Transport oder
VM-Lebenszyklus gelten zusätzlich die Pflichten aus `CLAUDE.md`
(`bun run stress`, Echt-VM-Test).
