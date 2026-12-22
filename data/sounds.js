// Pronunciation sets: short sentences grouped by the sound they train.
// The app also lets you practise any model answer or fill-in sentence aloud.
window.SOUNDS = [
  { group: "u vs ou", tip: "u: say 'ee' with your lips rounded like a whistle. ou: like English 'oo' in food. tu ≠ tout, dessus ≠ dessous.",
    items: [
      { fr: "Tu as vu la rue ?", en: "Did you see the street?" },
      { fr: "Tout est sur la table.", en: "Everything is on the table." },
      { fr: "Nous avons voulu venir plus tôt.", en: "We wanted to come earlier." },
      { fr: "J'ai reçu une bonne nouvelle.", en: "I received good news." }
    ] },
  { group: "Nasal vowels (an / on / in)", tip: "Don't pronounce the n. Let the air go through your nose. an/en (vent), on (bon), in/un (vin).",
    items: [
      { fr: "Il y a du vent en Alberta.", en: "It's windy in Alberta." },
      { fr: "Mon enfant mange du pain.", en: "My child is eating bread." },
      { fr: "Nous attendons le train de onze heures.", en: "We're waiting for the 11 o'clock train." },
      { fr: "C'est un bon vin blanc.", en: "It's a good white wine." }
    ] },
  { group: "The French r", tip: "Made at the back of the throat, close to a soft gargle. Keep the tip of your tongue down behind your bottom teeth.",
    items: [
      { fr: "Je voudrais un rendez-vous mardi.", en: "I'd like an appointment on Tuesday." },
      { fr: "Il fera très froid ce soir.", en: "It will be very cold tonight." },
      { fr: "Pourriez-vous répéter, s'il vous plaît ?", en: "Could you repeat, please?" },
      { fr: "Nous serions ravis de travailler ensemble.", en: "We would be delighted to work together." }
    ] },
  { group: "é vs è (and -ais / -ait)", tip: "é is closed, like 'ay' without the y glide. è / -ais / -ait is open, like 'e' in 'bed'. parlé (é) ≠ parlais (è).",
    items: [
      { fr: "J'ai parlé avec elle.", en: "I spoke with her." },
      { fr: "Je parlais avec elle.", en: "I was speaking with her." },
      { fr: "J'ai mangé, puis je suis allée au café.", en: "I ate, then I went to the café." },
      { fr: "Il faisait beau et elle était contente.", en: "The weather was nice and she was happy." }
    ] },
  { group: "Liaisons", tip: "Link a silent final consonant to the next vowel: vous‿avez (z), ils‿ont (z), un‿ami (n), c'est‿important (t).",
    items: [
      { fr: "Vous avez des enfants ?", en: "Do you have children?" },
      { fr: "Ils ont un appartement.", en: "They have an apartment." },
      { fr: "C'est un petit hôtel.", en: "It's a small hotel." },
      { fr: "Nous sommes arrivés en avance.", en: "We arrived early." }
    ] },
  { group: "Silent endings", tip: "Final -ent on verbs is silent: ils parlent = il parle. Final -s, -t, -d, -x are usually silent.",
    items: [
      { fr: "Ils parlent et elles mangent.", en: "They talk and they eat." },
      { fr: "Les étudiants attendent le bus.", en: "The students are waiting for the bus." },
      { fr: "Il prend deux grands cafés.", en: "He's having two large coffees." },
      { fr: "Mes amis travaillent beaucoup.", en: "My friends work a lot." }
    ] },
  { group: "Exam phrases", tip: "Phrases you'll reuse in speaking tasks 2 and 3. Say them until they come out smoothly.",
    items: [
      { fr: "À mon avis, c'est une bonne idée.", en: "In my opinion, it's a good idea." },
      { fr: "D'un côté… d'un autre côté…", en: "On one hand… on the other hand…" },
      { fr: "Je voudrais des renseignements, s'il vous plaît.", en: "I'd like some information, please." },
      { fr: "Est-ce que vous pourriez m'expliquer les conditions ?", en: "Could you explain the conditions to me?" },
      { fr: "Par exemple, dans ma ville, il y a beaucoup de parcs.", en: "For example, in my city there are lots of parks." },
      { fr: "En conclusion, je pense qu'il faut trouver un équilibre.", en: "In conclusion, I think we need to find a balance." }
    ] }
];
