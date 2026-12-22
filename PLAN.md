# Rochade • Spiel- und UX-Plan

## Einstieg und Ablauf
Im Querformat steht links ein interaktives 3D-Brett, rechts die Spielauswahl. Im Hochformat folgt die Auswahl unter dem Brett. Ein heller Springer auf tiefem Blau, elfenbeinfarbene und blaue Felder sowie Mint für Aktionen und Ziele bestimmen die Optik. Die Kopfzeile bietet Konto und Rangliste. Das Brett bleibt beim Wechsel in die Partie sichtbar.

1. Gäste starten direkt ein Training gegen einen von drei Bots. Für Online-Schach öffnet sich die Anmeldung mit Registrierung. Spielernamen sind eindeutig. Das Konto zeigt Elo und abgeschlossene Online-Partien.
2. Online sucht der Server einen verfügbaren Gegner, bevorzugt mit ähnlicher Wertung. Die Suche ist abbrechbar und läuft bei Inaktivität aus. Keine Selbstpaarung, maximal eine aktive Partie pro Konto. Zufällige Farben. Beide Spieler erhalten dieselbe Partie, Schwarz sieht sein Lager unten.
3. Pro Seite 600 Sekunden ohne Zuschlag. Weiß beginnt. Aktive Uhr hervorheben, unter 30 Sekunden warnen. Nach dem Antippen einer eigenen Figur legale Ziele und Schlagfelder markieren. Ein zweiter Tipp zieht, wechselt die Figur oder hebt die Wahl auf. Bei Umwandlung zuerst Dame, Turm, Läufer oder Springer wählen.
4. Eine Wischgeste dreht die Kamera und ändert den Blickwinkel, ohne zu ziehen. Große Tasten für Draufsicht und Rückstellung. Figuren gleiten mit sanfter Beschleunigung, Springer springen im Bogen, geschlagene Figuren sinken, bei Rochade zieht der Turm mit. Reduzierte Bewegung berücksichtigen.
5. Zugliste in algebraischer Notation, letzter Zug, Schachwarnung, Aufgabe mit Bestätigung und online Remisangebot. Ergebnis mit Grund und Wertungsänderung. Rückkehr zur Auswahl.

## Regeln und Zustände
Lobby → Suche oder Training → laufende Partie → Ergebnis. Die Regelbibliothek prüft Zugrecht, Schachschutz, Rochade, en passant und Umwandlung. Matt gewinnt. Patt, unzureichendes Material, dritte Stellungswiederholung und 50-Züge-Regel beenden die Partie automatisch remis. Bei Zeitüberschreitung gewinnt der Gegner außer bei fehlendem Mattmaterial. Training lokal mit zufälligem, taktischem und vorausschauendem Spiel. Kein Schreibzugriff der Bots auf die Wertung.

## Server und Daten
Server prüft Sitzung, Beteiligung, Zugnummer, Farbe und Uhr bei jeder Aktion. Uhr aus gespeicherter Restzeit und Zeitstempel berechnen. Abbruch der Verbindung hält die Zeit nicht an. Beim Wiederverbinden Partie aus Zugfolge rekonstruieren. Kurze Abfragen synchronisieren die Clients. Veraltete Aktionen verwerfen. Ein bedingtes Update entscheidet konkurrierende Aktionen. Ergebnis und beide Wertungen atomar speichern. Abgelaufene Partien spätestens beim nächsten Zugriff abschließen.

Start 1200 Elo, Erwartung Weiß E = 1/(1+10^((Schwarz−Weiß)/400)), Änderung gerundet 32 × (Ergebnis−E), Schwarz erhält die Gegenbuchung. Sieg 1, Remis 0,5, Niederlage 0. Nur gewertete Online-Partien zählen.

Dauerhafte Datenbank für Nutzer, gehashte Passwörter, befristete Sitzungen, Suche und Partien. Nur öffentliche Spieldaten an Gegner ausgeben. Firebase bei verfügbarem Projekt, sonst integrierte Datenbank beim Hosting. Keine Zugangsdaten ins Repo. Tests mit zwei Sitzungen, konkurrierenden Zügen, Ablauf, Sonderzügen, Wiederanmeldung und Bot-Isolation.
