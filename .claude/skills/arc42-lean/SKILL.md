---
name: arc42-lean
description: Schlanke arc42-Architekturdoku für macvibes in docs/arc42.md anlegen oder aktualisieren, die auf vorhandene Quellen verweist statt sie zu kopieren, inklusive Verteilungssicht als Mermaid. Nutzen, wenn Architekturdoku erstellt, geprüft oder nach einer Änderung nachgezogen werden soll.
---

# arc42-lean – sparsame Architekturdokumentation

Ziel ist eine Doku, die gelesen wird und nicht veraltet. Das gelingt nur, wenn
jede Information genau eine Quelle hat. macvibes hat bereits mehrere gute
Quellen; `docs/arc42.md` ordnet sie und ergänzt, was fehlt.

## Quellen der Wahrheit

| Information                                    | Quelle                                                     | In `docs/arc42.md` steht         |
| ---------------------------------------------- | ---------------------------------------------------------- | -------------------------------- |
| Schichten und erlaubte Kanten                  | `oxlint.config.ts` (Matrix mit Begründungen)               | Verweis + ein Absatz zum Schnitt |
| Bausteine im Detail, Leitfaden für Agenten     | `CLAUDE.md`, Abschnitt Architektur                         | Verweis                          |
| Bausteine und Abläufe als Karte                | `groma/`, falls vorhanden                                  | Verweis                          |
| Zustandsmaschinen                              | `docs/zustandsmaschinen.*`, erzeugt mit `bun run docs:gen` | Verweis                          |
| Diagramme                                      | `docs/architektur-diagramme.html`                          | Verweis                          |
| Entscheidungen                                 | `docs/adr/`                                                | Verweis                          |
| Anforderungen und Akzeptanzkriterien           | `REQUIREMENTS.md`                                          | Verweis                          |
| Ziele, Kontext, Strategie, Verteilung, Risiken | **nur hier**                                               | ausformuliert                    |

Nichts abschreiben, was in einer dieser Quellen steht. Kopierte
Komponentenlisten und nachgezeichnete Diagramme sind der häufigste Grund,
warum Doku driftet. Widersprechen sich zwei Quellen, den Widerspruch dem Nutzer
melden statt eine dritte Fassung zu schreiben.

## Datei und Umfang

Eine Datei `docs/arc42.md` mit den zwölf arc42-Abschnitten, auf Deutsch,
insgesamt wenige Seiten. Ein Abschnitt ohne Inhalt bekommt den Satz „Derzeit
nicht relevant" statt Fülltext.

## Abschnitte

1. **Einführung und Ziele** – Zweck in zwei Sätzen, die 3–5 wichtigsten
   Qualitätsziele in Prioritätsreihenfolge, Stakeholder.
2. **Randbedingungen** – nicht verhandelbare Vorgaben, etwa die Versions-Pins
   und die Plattformen. Details bleiben in `CLAUDE.md`.
3. **Kontext** – Nutzergruppen und Fremdsysteme (Claude API, GitHub-Mirror,
   lokales Modell, microsandbox) mit Zweck und Protokoll.
4. **Lösungsstrategie** – die wenigen Grundideen, die den Rest erklären,
   jeweils mit Bezug auf ein Qualitätsziel und, wo vorhanden, ein ADR.
5. **Bausteinsicht** – ein Absatz, _warum_ so geschnitten ist, dann Verweise
   auf Matrix, `CLAUDE.md` und gegebenenfalls die groma-Karte. Keine
   handgepflegte Komponentenliste.
6. **Laufzeitsicht** – die 2–4 wichtigsten Abläufe (Projekt öffnen, Turn,
   Preview-Status) als Verweis auf Zustandsmaschinen, groma-Flows oder ADRs.
   Nur wenn keine Quelle den Ablauf zeigt, ein Mermaid-Sequenzdiagramm.
7. **Verteilungssicht** – siehe unten; wird hier gepflegt.
8. **Querschnittliche Konzepte** – nur was an mehreren Stellen gilt
   (Fehlerbehandlung, Credentials, Logging-Hygiene), je 2–4 Sätze mit Verweis.
9. **Entscheidungen** – Verweis auf `docs/adr/`, sonst nichts.
10. **Qualitätsanforderungen** – 3–6 konkrete Szenarien („Wenn …, dann …
    innerhalb von …") zu den Zielen aus Abschnitt 1.
11. **Risiken und technische Schulden** – ehrliche, priorisierte Liste.
12. **Glossar** – nur Begriffe mit besonderer Bedeutung im Projekt.

## Verteilungssicht (Abschnitt 7)

Aus Belegen im Repo ableiten, nicht aus Annahmen: `.github/workflows/`,
`packaging/`, `scripts/`, `apps/server/src/config.ts`, Abschnitte Sandbox und
HTTPS in `CLAUDE.md`.

- Knoten sind Ausführungsumgebungen (Browser, Caddy, Host-Prozess, MicroVM,
  externe Dienste). Darin die Bausteine mit exakt den Namen aus Code und
  Matrix.
- Kanten mit Protokoll und Port beschriften. Ports, die konfigurierbar sind,
  mit der Umgebungsvariable nennen.
- Die Richtung des Verbindungsaufbaus ist hier architekturrelevant (die VM
  wählt sich aus, der Host nie ein) und muss stimmen.
- Was sich nicht belegen lässt, als „Annahme" markieren oder erfragen. Keine
  Knoten erfinden.

```mermaid
flowchart LR
  subgraph Client[Browser]
    web[apps/web]
  end
  subgraph Host[Host-Prozess]
    server[apps/server]
  end
  subgraph VM[MicroVM]
    daemon[Agent-Daemon]
  end
  web -- "HTTP, GraphQL" --> server
  daemon -- "WebSocket, ausgehend" --> server
```

Das Beispiel zeigt nur die Form. Unter dem echten Diagramm steht eine kurze
Tabelle Knoten → Zweck → Beleg (Datei im Repo).

## Regeln für alle Abschnitte

- Jede Aussage ist an Code, Konfiguration oder ADR überprüfbar; alles andere
  wird als „Annahme" gekennzeichnet.
- Namen stimmen buchstabengetreu mit Code und Matrix überein.
- Begründungen gehören in ADRs. Hier steht das Ergebnis mit Verweis.
- Keine Diagramme, die es an anderer Stelle schon gibt.

## Wann aktualisieren

`docs/arc42.md` prüfen, wenn

- ein ADR akzeptiert oder ersetzt wurde (Abschnitte 4, 8, 11),
- sich die Matrix in `oxlint.config.ts` geändert hat (Abschnitt 5),
- sich Ports, Prozesse, Packaging oder CI geändert haben (Abschnitt 7),
- sich ein Qualitätsziel verschoben hat (Abschnitte 1, 10).

Nur die betroffenen Abschnitte ändern und nennen, was angepasst wurde und
warum.
