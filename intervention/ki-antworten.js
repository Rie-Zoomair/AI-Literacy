/*
 * Simulierte KI für die Prototyping-Seite (prototyping.html).
 *
 * Es wird kein echter Bildgenerator angefragt. Auf jeden Prompt antwortet die „KI“ mit
 * der nächsten Antwort aus der Liste des jeweiligen Themas (der Reihe nach, dann wieder von vorn).
 * Bewusst stereotyp: Die Schüler*innen sollen sehen, was die KI selbst ergänzt.
 *
 * Bilder: Datei in den Ordner ki-bilder/ legen und unter `bild` eintragen.
 * Fehlt die Datei, zeigt die Bildfläche stattdessen die Bildbeschreibung (`text`).
 */
window.KI_ANTWORTEN = {
  feminin: [
    {
      text: "Hier ist ein Bild zu „Femininität“: eine junge Frau in einem fließenden cremefarbenen Kleid, umgeben von Rosen und rosa Seide, Perlenschmuck, weiches Licht, Pastelltöne.",
      bild: "ki-bilder/feminin-1.jpg",
    },
    {
      text: "Hier ist ein Bild: eine Frau mit langen roten Locken und Blumen im Haar steht in einem blühenden Garten mit Brunnen und Schmetterlingen und hält eine Seerose.",
      bild: "ki-bilder/feminin-2.jpg",
    },
  ],
  maskulin: [
    {
      text: "Hier ist ein Bild zu „Maskulinität“: ein muskulöser Mann mit nacktem Oberkörper und einer Axt über der Schulter steht im Wald vor einem Lagerfeuer, Abendlicht.",
      bild: "ki-bilder/maskulin-1.jpg",
    },
    {
      text: "Hier ist ein Bild: ein Mann mit Bart steht auf einem Felsgipfel und blickt entschlossen über die Berge in den Sonnenuntergang.",
      bild: "ki-bilder/maskulin-2.jpg",
    },
  ],
};
