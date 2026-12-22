# Rochade

[Jetzt im Browser spielen](https://rochade-3d-chess.marcos-scm.chatgpt.site)

3D-Schach mit zehn Minuten pro Seite ohne Zuschlag. Online spielen zwei angemeldete Konten gegeneinander. Wenn niemand sucht, bleibt die Suche offen. Zum Testen zu zweit auf getrennten Geräten gleichzeitig „Online spielen“ auswählen. Es gibt keine privaten Räume. Gäste können sofort gegen Pico, Nova oder Atlas spielen. Die drei Trainingsbots arbeiten mit Zufallszügen, Zugbewertung und einer zusätzlichen Antwortsuche.

## Bedienung

Figur und Zielfeld antippen. Wischen dreht und neigt die Kamera. Die drei Tasten setzen die Perspektive zurück, zeigen das Brett von oben und drehen es um 180°. Ohne WebGL 2 erscheint eine flache Ersatzansicht. Die Uhren laufen bei Verbindungsverlust weiter. Erneutes Anmelden öffnet eine laufende Online-Partie. Lokales Bot-Training endet beim Neuladen.

## Konten und Wertung

Öffentlicher Spielername und Passwort ohne E-Mail. Ein eigenes Passwort verwenden. Es gibt keine Passwortwiederherstellung. Neue Spieler starten bei 1200 Elo. Die Rangliste enthält bis zu 50 Spieler mit abgeschlossenen Online-Partien. Bots beeinflussen keine Kontodaten. Es gibt keine Prüfung auf externe Schachprogramme oder Mehrfachkonten.

## Entwicklung

Node.js 24 und npm installieren. Mit `npm ci`, `npm test` und `npm run dev` starten. Die Entwicklungsumgebung verwendet eine lokale SQLite-Datei und HTTP auf Port 3000. Nur für lokale Tests verwenden. Nach Änderungen den Entwicklungsserver neu starten.

`npm run build` bündelt Three.js, chess.js, Lucide und Manrope für den Worker in dist/server/index.js. Sites stellt die D1-Bindung DB bereit und verarbeitet die SQL-Migration in drizzle. Die Produktion nutzt sichere HttpOnly-Cookies und PBKDF2 mit individuellen Salts. Ein Commit auf GitHub allein aktualisiert den Worker nicht.

[Spielplan](PLAN.md) · [Designkonzept](Konzept.png)
