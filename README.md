# Rochade

[Im Browser spielen](https://rochade-3d-chess.marcos-scm.chatgpt.site)

## Spielarten

| Modus | Zeit pro Seite |
|---|---|
| Bullet | 1 Minute |
| Blitz | 5 Minuten |
| Rapid | 10 Minuten |
| Unbegrenzt | keine Uhr |

Kein Zeitaufschlag. Online wählt die automatische Suche bevorzugt Gegner mit ähnlicher Wertung im selben Modus. Jedes Konto hat vier unabhängige Wertungen mit 1200 Startpunkten und K-Faktor 32. Bestehende Wertungen bleiben für Rapid erhalten. Die Rangliste zeigt je Modus bis zu 50 Spieler mit abgeschlossenen gewerteten Partien.

Für eine private Partie einen Modus wählen, „Freunde einladen“ öffnen und den Link weitergeben. Der erste andere angemeldete Spieler, der die Einladung annimmt, startet die Partie. Den Link nur mit der gewünschten Person teilen. Er ist 30 Minuten gültig und widerrufbar. Die Uhr läuft ab Annahme auch bei geschlossener Seite. Freundschaftspartien und Bot-Training sind immer ungewertet.

Gäste können sofort gegen Pico, Nova oder Atlas spielen. Die drei Trainingsbots arbeiten mit Zufallszügen, Zugbewertung und einer zusätzlichen Antwortsuche.

## Bedienung

Figur und Zielfeld antippen. Wischen dreht und neigt die Kamera. Die drei Tasten setzen die Perspektive zurück, zeigen das Brett von oben und drehen es um 180°. Die Draufsicht nutzt klare Symbole. Ohne WebGL 2 erscheint eine flache Ersatzansicht. Die Skinwahl wird im Browser gespeichert. Für beide Seiten gibt es eine helle und eine dunkle Variante jedes Sets.

Der Partiechat bietet Schnellantworten und Texte mit bis zu 200 Zeichen. Er zeigt die letzten 50 Nachrichten. Die Nachrichten werden beim Abschluss der Partie gelöscht. Bei abgebrochenen Partien erfolgt die Zeitprüfung beim nächsten Zugriff. Pro Konto ist eine laufende Partie möglich. Bei unbegrenzter Zeit gibt es keine automatische Beendigung durch Zeitablauf. Erneutes Anmelden öffnet eine laufende Online-Partie. Lokales Bot-Training endet beim Neuladen.

## Analyse

Nach der Partie öffnet „Partieanalyse“ die Zugliste. Die Stellung nach jedem Zug lässt sich direkt oder mit „Zurück“ und „Weiter“ aufrufen. Stockfish 10 analysiert lokal im Web Worker mit bis zu 12 Halbzügen Suchtiefe und einem Budget von 65.000 Knoten pro Stellung. Kurze Berechnungen können taktische oder strategische Feinheiten übersehen. Eine kleine Sammlung bekannter Eröffnungsfolgen kennzeichnet Buchzüge.

Die eigene Bewertung vergleicht die Engine-Werte vor und nach jedem Zug aus Spielersicht. Die Grenzen für sehr gut, gut, Ungenauigkeit und Fehler liegen bei 20, 55, 110 und 220 Hundertstelbauern. Höhere Verluste gelten als grobe Fehler. Die Prozentzahl mittelt pro Seite 100 × exp(−Verlust / 230). Beste Züge und Buchzüge zählen mit 100 Prozent. Die Analyse verändert die Elo nicht.

[Stockfish.js 10.0.2](https://github.com/niklasf/stockfish.js) wird unverändert als separater Worker unter [GPLv3](https://rochade-3d-chess.marcos-scm.chatgpt.site/stockfish-license) bereitgestellt.

## Konten und Entwicklung

Öffentlicher Spielername und Passwort ohne E-Mail. Ein eigenes Passwort verwenden. Es gibt keine Passwortwiederherstellung oder Prüfung auf externe Schachprogramme.

Node.js 24 und npm installieren. Mit `npm ci`, `npm test` und `npm run dev` starten. Die Entwicklungsumgebung verwendet eine lokale SQLite-Datei und HTTP auf Port 3000. Nur für lokale Tests verwenden. Nach Änderungen den Entwicklungsserver neu starten.

`npm run build` bündelt den Worker in dist/server/index.js. Sites stellt die D1-Bindung DB bereit und verarbeitet die SQL-Migrationen in drizzle. Die Produktion nutzt sichere HttpOnly-Cookies und PBKDF2 mit individuellen Salts. Ein Commit auf GitHub allein aktualisiert den Worker nicht.

[Ursprünglicher Spielplan](PLAN.md) · [Designkonzept](Konzept.png)

## 3D-Modelle und Arena-Panoramen

Die Figuren liegen als GLB unter `assets/models/<thema>/<seite>-<figur>.glb`. Die Arena-Panoramen nutzen `assets/models/<thema>/horizon.jpg`. `npm run dev` liefert diese Dateien automatisch mit aus. Die Bildvorlagen für die Figuren wurden lokal mit TripoSR rekonstruiert. Die Panoramen wurden mit ImageGen aus den Arena-Referenzen abgeleitet.

Für eine gehostete Version können die Dateien unter einer statischen HTTPS-Adresse mit derselben Ordnerstruktur ausgeliefert werden. Beim Build setzt `ROCHADE_MODEL_BASE` die Basisadresse. Bei einer anderen Domain muss der Asset-Host Abrufe von der Rochade-Origin erlauben. Die Spiellogik und der Partiedienst bleiben im Worker.
