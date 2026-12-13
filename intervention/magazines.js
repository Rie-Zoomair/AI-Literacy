/*
 * Magazine für den Stapel.
 *
 * Ohne Quelle bestehen die Hefte aus weißen Seiten (`pages` = Seitenzahl).
 *
 * PDF einbinden: Datei z. B. nach collage/magazines/ legen und eintragen:
 *   { title: "Heft 1", pdf: "magazines/heft-1.pdf" }
 * Bilder (eine Datei pro Seite) gehen auch:
 *   { title: "Heft 2", images: ["magazines/heft-2/01.jpg", "magazines/heft-2/02.jpg"] }
 *
 * Die Dateien müssen vom selben Server kommen wie die Seite (nicht per file:// öffnen).
 * Alternativ PDFs oder Bilder im Browser hochladen: über „PDF hinzufügen“ in der
 * Magazin-Übersicht oder per Drag & Drop auf den Stapel (gilt nur für die aktuelle Sitzung).
 */
window.MAGAZINES = [
  // oben im Stapel zuerst; abwechselnd mit und ohne roten TIME-Rand
  { title: "TIME Special – The Magic of Lego", pdf: "magazines/time-special-lego.pdf" },
  { title: "TIME Special – Artificial Intelligence 2024", pdf: "magazines/time-special-ai-2024.pdf" },
  { title: "TIME – 14. Oktober 2024", pdf: "magazines/time-2024-10-14.pdf" },
  { title: "TIME – Cats 2024", pdf: "magazines/time-cats-2024.pdf" },
  { title: "TIME – 8. April 2024", pdf: "magazines/time-2024-04-08.pdf" },
];
