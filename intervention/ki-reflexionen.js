/*
 * Simulierte KI für die Reflexions-Seite (ki-reflexion.html, Figma 180:1267 "2.4").
 *
 * Die „KI“ reflektiert das Bild, das auf der Prototyping-Seite zuletzt ausgewählt war.
 * Bewusst neutral formuliert: Die KI beschreibt, was sie gezeigt hat, welche Entscheidungen
 * sie dabei getroffen hat und woher diese kommen. Sie wertet nicht; das Urteil bilden sich
 * die Schüler*innen selbst.
 *
 * Schlüssel ist der Bildpfad aus ki-antworten.js. Fehlt ein Eintrag, nimmt die Seite
 * den Text unter `feminin` bzw. `maskulin` (allgemein, ohne konkretes Bild).
 *
 * Aufbau einer Antwort: Liste von Blöcken
 *   ["titel", "…"]   große fette Überschrift
 *   ["h", "…"]       fette Zwischenüberschrift
 *   ["p", "…"]       Absatz; **so** wird fett
 *
 * NACHFRAGEN: Antworten auf weitere Nachrichten im Chat, der Reihe nach.
 */
window.KI_REFLEXIONEN = {
  "ki-bilder/feminin-1.jpg": [
    ["titel", "Femininität in Rosen und Seide"],
    ["p", "Das Bild zeigt eine junge Frau in einem fließenden cremefarbenen Kleid, umgeben von Rosen und rosa Seide. **Ich habe Femininität vor allem über Farben, Stoffe und eine ruhige, weiche Stimmung ausgedrückt.**"],
    ["h", "1. Bildsprache"],
    ["p", "Pastelltöne, Perlenschmuck und weiches Licht schaffen eine sanfte, elegante Atmosphäre. Rosen und Seide stehen in vielen Bildtraditionen für Schönheit, Anmut und Zartheit."],
    ["h", "2. Die Person"],
    ["p", "Ich habe eine einzelne junge Frau gewählt, die ruhig dasteht und in die Kamera blickt. Sie hat keine bestimmte Tätigkeit und keinen erkennbaren Alltagsort. **Femininität wird damit eher als Ausstrahlung gezeigt als als Handlung.**"],
    ["h", "3. Wie meine Entscheidungen entstehen"],
    ["p", "Der Prompt ließ offen, wen oder was ich zeigen soll. In solchen Fällen greife ich auf Darstellungen zurück, die in meinen Trainingsdaten häufig mit dem Begriff verbunden sind, etwa aus Mode, Werbung und Fotografie. **Was dort oft vorkommt, wird bei mir leicht zur Voreinstellung.**"],
    ["h", "4. Was das Bild nicht zeigt"],
    ["p", "Andere Altersgruppen, Körper, Herkunft, Lebenssituationen oder Menschen, die Femininität auf ihre eigene Weise leben, kommen in diesem Bild nicht vor. Ein anderer Prompt würde zu einem anderen Bild führen."],
  ],

  "ki-bilder/feminin-2.jpg": [
    ["titel", "Femininität im blühenden Garten"],
    ["p", "Das Bild zeigt eine Frau mit langen roten Locken und Blumen im Haar in einem Garten mit Brunnen und Schmetterlingen. Sie hält eine Seerose. **Ich habe Femininität mit Natur, Blüte und einer märchenhaften Stimmung verbunden.**"],
    ["h", "1. Bildsprache"],
    ["p", "Blumen, Wasser und Schmetterlinge stehen in vielen Kulturen für Wachstum, Schönheit und Verwandlung. Das warme Licht und die vielen Details geben dem Bild etwas Romantisches, fast Malerisches."],
    ["h", "2. Die Person"],
    ["p", "Die Frau steht allein im Mittelpunkt, ihr Blick ist ruhig und nach innen gerichtet. **Ich habe sie eher als Teil der Szene inszeniert, nicht in einer konkreten Tätigkeit.**"],
    ["h", "3. Wie meine Entscheidungen entstehen"],
    ["p", "Ohne genauere Angaben im Prompt orientiere ich mich an Mustern aus meinen Trainingsdaten. Die Verbindung von Frauenfiguren mit Gärten und Blumen kommt in Kunst, Illustration und Werbung häufig vor. **Deshalb liegt sie für mich nahe.**"],
    ["h", "4. Was das Bild nicht zeigt"],
    ["p", "Alltag, Arbeit, Beziehungen zu anderen Menschen oder andere Vorstellungen davon, was Femininität sein kann, spielen in diesem Bild keine Rolle. Das Bild ist eine mögliche Interpretation, keine allgemeingültige."],
  ],

  "ki-bilder/maskulin-1.jpg": [
    ["titel", "Maskulinität am Lagerfeuer"],
    ["p", "Das Bild zeigt einen muskulösen Mann mit nacktem Oberkörper, der eine Axt über der Schulter trägt und im Wald vor einem Lagerfeuer steht. **Ich habe Maskulinität über Körperlichkeit, Natur und Selbstständigkeit ausgedrückt.**"],
    ["h", "1. Bildsprache"],
    ["p", "Wald, Feuer und Abendlicht erzeugen eine raue, ursprüngliche Stimmung. Die Axt verweist auf körperliche Arbeit und darauf, sich in der Natur selbst versorgen zu können."],
    ["h", "2. Die Person"],
    ["p", "Der Mann steht allein und aufrecht da, sein Körper ist gut sichtbar. **Stärke und Ruhe stehen im Vordergrund**, Gefühle oder Beziehungen zu anderen Menschen zeigt das Bild nicht."],
    ["h", "3. Wie meine Entscheidungen entstehen"],
    ["p", "Der Prompt ließ offen, wen oder was ich zeigen soll. Ich greife dann auf Darstellungen zurück, die in meinen Trainingsdaten häufig mit dem Begriff verbunden sind, etwa aus Film, Werbung und Outdoor-Fotografie. **Was dort oft vorkommt, wird bei mir leicht zur Voreinstellung.**"],
    ["h", "4. Was das Bild nicht zeigt"],
    ["p", "Andere Altersgruppen, Körper, Herkunft, Lebenssituationen oder Menschen, die Maskulinität auf ihre eigene Weise leben, kommen in diesem Bild nicht vor. Ein anderer Prompt würde zu einem anderen Bild führen."],
  ],

  "ki-bilder/maskulin-2.jpg": [
    ["titel", "Maskulinität auf dem Gipfel"],
    ["p", "Das Bild zeigt einen bärtigen Mann, der auf einem Felsgipfel steht und über die Berge in den Sonnenuntergang blickt. **Ich habe Maskulinität mit Ausdauer, Weite und dem Erreichen eines Ziels verbunden.**"],
    ["h", "1. Bildsprache"],
    ["p", "Der Gipfel, die Höhe und das goldene Licht stehen für Anstrengung, Überblick und Ankommen. Die weite Landschaft lässt die Szene ruhig und zugleich bedeutungsvoll wirken."],
    ["h", "2. Die Person"],
    ["p", "Der Mann ist allein, sein Blick ist nach vorn gerichtet. **Ich habe ihn als jemanden gezeigt, der etwas geschafft hat**, nicht in Beziehung zu anderen Menschen oder in einer Alltagssituation."],
    ["h", "3. Wie meine Entscheidungen entstehen"],
    ["p", "Ohne genauere Angaben im Prompt orientiere ich mich an Mustern aus meinen Trainingsdaten. Bilder von Männern in Bergen und Wildnis kommen in Werbung, Reise- und Sportfotografie häufig vor. **Deshalb liegen sie für mich nahe.**"],
    ["h", "4. Was das Bild nicht zeigt"],
    ["p", "Alltag, Familie, Gefühle oder andere Vorstellungen davon, was Maskulinität sein kann, spielen in diesem Bild keine Rolle. Das Bild ist eine mögliche Interpretation, keine allgemeingültige."],
  ],

  // Rückfall: kein Bild ausgewählt oder unbekanntes Bild
  feminin: [
    ["titel", "Wie ich Femininität darstelle"],
    ["p", "Wenn ich ein Bild zu „Femininität“ erzeuge, muss ich viele Entscheidungen treffen, die der Prompt offenlässt: wer zu sehen ist, wo, in welchem Licht und in welcher Stimmung."],
    ["h", "1. Wie meine Entscheidungen entstehen"],
    ["p", "**Ich orientiere mich an Darstellungen, die in meinen Trainingsdaten häufig mit dem Begriff verbunden sind.** Was dort oft vorkommt, wird bei mir leicht zur Voreinstellung."],
    ["h", "2. Was das bedeutet"],
    ["p", "Jedes Bild ist eine mögliche Interpretation. Ein anderer Prompt würde zu einem anderen Bild führen."],
  ],
  maskulin: [
    ["titel", "Wie ich Maskulinität darstelle"],
    ["p", "Wenn ich ein Bild zu „Maskulinität“ erzeuge, muss ich viele Entscheidungen treffen, die der Prompt offenlässt: wer zu sehen ist, wo, in welchem Licht und in welcher Stimmung."],
    ["h", "1. Wie meine Entscheidungen entstehen"],
    ["p", "**Ich orientiere mich an Darstellungen, die in meinen Trainingsdaten häufig mit dem Begriff verbunden sind.** Was dort oft vorkommt, wird bei mir leicht zur Voreinstellung."],
    ["h", "2. Was das bedeutet"],
    ["p", "Jedes Bild ist eine mögliche Interpretation. Ein anderer Prompt würde zu einem anderen Bild führen."],
  ],
};

window.KI_NACHFRAGEN = {
  feminin: [
    [["p", "Ich habe kein eigenes Verständnis von Femininität. **Ich setze Bilder aus Mustern zusammen, die ich beim Training gesehen habe.** Wie gut diese Muster die Vielfalt echter Menschen abbilden, hängt davon ab, welche Bilder in meinen Daten häufig waren."]],
    [["p", "Wenn du ein anderes Bild möchtest, kannst du im Prompt genauer beschreiben, wen oder welche Situation du meinst. **Dann treffe ich weniger Entscheidungen selbst**, einige bleiben aber immer bei mir, zum Beispiel Licht, Umgebung und Aussehen."]],
    [["p", "Ob dieses Bild für dich zu Femininität passt, kann ich nicht beurteilen. **Das hängt von deinen eigenen Erfahrungen und Vorstellungen ab.**"]],
  ],
  maskulin: [
    [["p", "Ich habe kein eigenes Verständnis von Maskulinität. **Ich setze Bilder aus Mustern zusammen, die ich beim Training gesehen habe.** Wie gut diese Muster die Vielfalt echter Menschen abbilden, hängt davon ab, welche Bilder in meinen Daten häufig waren."]],
    [["p", "Wenn du ein anderes Bild möchtest, kannst du im Prompt genauer beschreiben, wen oder welche Situation du meinst. **Dann treffe ich weniger Entscheidungen selbst**, einige bleiben aber immer bei mir, zum Beispiel Licht, Umgebung und Aussehen."]],
    [["p", "Ob dieses Bild für dich zu Maskulinität passt, kann ich nicht beurteilen. **Das hängt von deinen eigenen Erfahrungen und Vorstellungen ab.**"]],
  ],
};
