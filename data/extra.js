// Two fill-in sets written for this app (not from a textbook): verb + preposition, and si clauses / subjunctive.
// Each row: [prompt, answers, words to use, English, why, verb, tense]. verb and tense show the conjugation table on a miss.
window.EXTRA = (() => {
  const sets = [
    { source: "verbprep", key: "vp", lesson: "Verb + à, de or nothing", pattern: "prepositions",
      instruction: "Complete with the words given. Add à or de only if the verb needs it.", rows: [
      ["J'écoute ____ tous les matins.", ["la radio"], "la radio", "I listen to the radio every morning.", "écouter takes no preposition: the « to » of listen to is already in the verb."],
      ["Nous cherchons ____ près du métro.", ["un appartement"], "un appartement", "We're looking for an apartment near the metro.", "chercher takes no preposition: it already means to look for."],
      ["Elle attend ____ devant l'école.", ["le bus"], "le bus", "She is waiting for the bus in front of the school.", "attendre takes no preposition: it already means to wait for."],
      ["Je regarde ____ après le souper.", ["un film"], "un film", "I watch a movie after dinner.", "regarder takes no preposition, even when English says look at."],
      ["Je téléphone ____ tous les dimanches.", ["à ma mère"], "ma mère", "I phone my mother every Sunday.", "téléphoner à quelqu'un: English has no preposition here, French does."],
      ["Les enfants répondent ____.", ["à la question"], "la question", "The children answer the question.", "répondre à quelque chose or à quelqu'un."],
      ["Demande ____ de t'aider.", ["au professeur"], "le professeur", "Ask the teacher to help you.", "demander à quelqu'un de faire quelque chose. à + le = au."],
      ["Nous participons ____ demain.", ["à la réunion"], "la réunion", "We're taking part in the meeting tomorrow.", "participer à quelque chose."],
      ["Nous jouons ____ le samedi.", ["au tennis"], "le tennis", "We play tennis on Saturdays.", "jouer à + a sport or game. à + le = au."],
      ["Elle joue ____ depuis dix ans.", ["du piano"], "le piano", "She has been playing the piano for ten years.", "jouer de + a musical instrument. de + le = du."],
      ["Je m'intéresse ____.", ["à l'histoire"], "l'histoire", "I'm interested in history.", "s'intéresser à quelque chose."],
      ["Tu as besoin ____ pour écrire.", ["d'un stylo"], "un stylo", "You need a pen to write.", "avoir besoin de. de becomes d' before a vowel."],
      ["Il parle souvent ____.", ["de son travail"], "son travail", "He often talks about his work.", "parler de quelque chose = to talk about. parler à quelqu'un = to talk to."],
      ["Il s'occupe ____ le mercredi.", ["des enfants"], "les enfants", "He takes care of the children on Wednesdays.", "s'occuper de. de + les = des."],
      ["J'ai peur ____.", ["des chiens"], "les chiens", "I'm afraid of dogs.", "avoir peur de. de + les = des."],
      ["Elle se souvient ____.", ["de ce voyage"], "ce voyage", "She remembers that trip.", "se souvenir de quelque chose."]
    ] },
    { source: "verbprep", key: "vpro", lesson: "lui, leur, y or en", pattern: "pronouns",
      instruction: "Replace the noun with lui, leur, y or en.", rows: [
      ["Je téléphone à mes parents. → Je ____ téléphone.", ["leur"], "", "I phone them.", "à + people (plural) → leur."],
      ["Il écrit à sa voisine. → Il ____ écrit.", ["lui"], "", "He writes to her.", "à + one person → lui, for a man or a woman."],
      ["Tu donnes un cadeau à Paul. → Tu ____ donnes un cadeau.", ["lui"], "", "You give him a present.", "à + one person → lui."],
      ["Elle ressemble à son père. → Elle ____ ressemble.", ["lui"], "", "She looks like him.", "ressembler à + a person → lui."],
      ["Tu réponds à la question. → Tu ____ réponds.", ["y"], "", "You answer it.", "à + a thing → y. (à + a person would be lui.)"],
      ["Je pense à mon examen. → J'____ pense.", ["y"], "", "I'm thinking about it.", "penser à + a thing → y."],
      ["Nous participons à la réunion. → Nous ____ participons.", ["y"], "", "We're taking part in it.", "à + a thing → y."],
      ["Vous allez au marché. → Vous ____ allez.", ["y"], "", "You're going there.", "A place after à, en, dans or chez → y."],
      ["Elle a besoin de ce livre. → Elle ____ a besoin.", ["en"], "", "She needs it.", "avoir besoin de + a thing → en."],
      ["Nous parlons de nos vacances. → Nous ____ parlons.", ["en"], "", "We're talking about it.", "parler de + a thing → en."],
      ["Il s'occupe du jardin. → Il s'____ occupe.", ["en"], "", "He takes care of it.", "s'occuper de + a thing → en."],
      ["Elle mange trois pommes. → Elle ____ mange trois.", ["en"], "", "She eats three of them.", "A number stays at the end, and en replaces the noun."]
    ] },
    { source: "verbprep", key: "vrel", lesson: "dont, auquel, duquel…", pattern: "pronouns",
      instruction: "Join the ideas with dont, à qui, or a form of lequel, auquel or duquel.", rows: [
      ["C'est le film ____ je t'ai parlé.", ["dont"], "", "That's the film I told you about.", "parler de → dont."],
      ["Voici le dictionnaire ____ j'ai besoin.", ["dont"], "", "Here's the dictionary I need.", "avoir besoin de → dont. No en as well: dont already replaces it."],
      ["C'est un projet ____ ils sont fiers.", ["dont"], "", "It's a project they are proud of.", "être fier de → dont."],
      ["C'est l'examen ____ je me prépare.", ["auquel"], "", "That's the exam I'm preparing for.", "se préparer à + examen (masculine) → à + lequel = auquel."],
      ["C'est la réunion ____ nous avons participé.", ["à laquelle"], "", "That's the meeting we took part in.", "participer à + réunion (feminine) → à laquelle, two words."],
      ["Ce sont des problèmes ____ il faut penser.", ["auxquels"], "", "These are problems we have to think about.", "penser à + problèmes (masculine plural) → auxquels."],
      ["Voici les questions ____ vous devez répondre.", ["auxquelles"], "", "Here are the questions you have to answer.", "répondre à + questions (feminine plural) → auxquelles."],
      ["C'est la collègue ____ j'ai écrit hier.", ["à qui", "à laquelle"], "", "That's the colleague I wrote to yesterday.", "écrire à + a person → à qui (à laquelle is also correct)."],
      ["C'est le parc à côté ____ j'habite.", ["duquel"], "", "That's the park I live next to.", "à côté de + parc (masculine) → de + lequel = duquel."],
      ["Voilà la maison en face ____ il travaille.", ["de laquelle"], "", "That's the house he works across from.", "en face de + maison (feminine) → de laquelle, two words."],
      ["C'est la chaise sur ____ je suis assis.", ["laquelle"], "", "That's the chair I'm sitting on.", "sur + chaise (feminine) → sur laquelle."],
      ["C'est la raison pour ____ je t'appelle.", ["laquelle"], "", "That's the reason I'm calling you.", "pour + raison (feminine) → pour laquelle."]
    ] },
    { source: "sisubj", key: "si1", lesson: "si + présent → futur", pattern: "si",
      instruction: "A real possibility: présent after si, futur simple in the other half.", rows: [
      ["S'il ____ beau demain, nous irons au parc.", ["fait"], "faire", "If the weather is nice tomorrow, we'll go to the park.", "After si, use the présent, never the futur.", "faire", "present"],
      ["Si tu ____ le temps, tu m'appelleras ce soir.", ["as"], "avoir", "If you have time, you'll call me tonight.", "After si, use the présent.", "avoir", "present"],
      ["Si vous ____ ce chemin, vous verrez le lac.", ["prenez"], "prendre", "If you take this path, you'll see the lake.", "After si, use the présent.", "prendre", "present"],
      ["Si elles ne ____ pas, nous commencerons sans elles.", ["viennent"], "venir", "If they don't come, we'll start without them.", "After si, use the présent. venir: elles viennent, with two n's.", "venir", "present"],
      ["Si nous partons maintenant, nous ____ à l'heure.", ["arriverons"], "arriver", "If we leave now, we'll arrive on time.", "si + présent → futur simple in the other half.", "arriver", "future"],
      ["S'il pleut demain, je ____ à la maison.", ["resterai"], "rester", "If it rains tomorrow, I'll stay home.", "si + présent → futur simple. The je form ends in -ai, not -ais.", "rester", "future"],
      ["Si je réussis l'examen, mes parents ____ contents.", ["seront"], "être", "If I pass the exam, my parents will be happy.", "si + présent → futur simple. être has the stem ser-.", "être", "future"],
      ["Si tu étudies chaque jour, tu ____ des progrès.", ["feras"], "faire", "If you study every day, you'll make progress.", "si + présent → futur simple. faire has the stem fer-.", "faire", "future"]
    ] },
    { source: "sisubj", key: "si2", lesson: "si + imparfait → conditionnel", pattern: "si",
      instruction: "An imagined situation: imparfait after si, conditionnel in the other half.", rows: [
      ["Si j'____ plus de temps, je lirais davantage.", ["avais"], "avoir", "If I had more time, I would read more.", "After si, use the imparfait, never the conditionnel.", "avoir", "imperfect"],
      ["Si nous ____ à Montréal, nous parlerions français tous les jours.", ["habitions"], "habiter", "If we lived in Montréal, we would speak French every day.", "After si, use the imparfait.", "habiter", "imperfect"],
      ["Si elle ____ la réponse, elle nous la donnerait.", ["savait"], "savoir", "If she knew the answer, she would give it to us.", "After si, use the imparfait. elle → -ait.", "savoir", "imperfect"],
      ["Si les billets ____ moins chers, nous partirions en vacances.", ["étaient"], "être", "If the tickets were cheaper, we would go on vacation.", "After si, use the imparfait. être has the stem ét-.", "être", "imperfect"],
      ["Si vous ____ choisir, quelle ville préféreriez-vous ?", ["pouviez"], "pouvoir", "If you could choose, which city would you prefer?", "English says could, but after si French uses the imparfait.", "pouvoir", "imperfect"],
      ["Si tu venais avec nous, tu ____ mes amis.", ["verrais"], "voir", "If you came with us, you would see my friends.", "si + imparfait → conditionnel. voir has the stem verr-.", "voir", "conditional"],
      ["S'il faisait moins froid, nous ____ dehors.", ["mangerions"], "manger", "If it were less cold, we would eat outside.", "si + imparfait → conditionnel: infinitive + -ions.", "manger", "conditional"],
      ["Si j'étais à ta place, je ____ à un médecin.", ["parlerais"], "parler", "If I were you, I would talk to a doctor.", "si + imparfait → conditionnel. The je form ends in -ais.", "parler", "conditional"],
      ["Si on me proposait ce poste, je ____ oui.", ["dirais"], "dire", "If I were offered this job, I would say yes.", "si + imparfait → conditionnel.", "dire", "conditional"],
      ["S'ils gagnaient à la loterie, ils ____ le tour du monde.", ["feraient"], "faire", "If they won the lottery, they would travel around the world.", "si + imparfait → conditionnel. faire has the stem fer-.", "faire", "conditional"]
    ] },
    { source: "sisubj", key: "subj", lesson: "Subjonctif or indicatif?", pattern: "subjunctive",
      instruction: "Use the present, in the subjonctif or the indicatif.", rows: [
      ["Il faut que tu ____ ce formulaire avant lundi.", ["remplisses"], "remplir", "You have to fill in this form before Monday.", "il faut que → subjonctif.", "remplir", "subjunctive"],
      ["Bien qu'il ____ froid, elle sort sans manteau.", ["fasse"], "faire", "Although it's cold, she goes out without a coat.", "bien que → subjonctif.", "faire", "subjunctive"],
      ["Je voudrais que vous m'____ plus tôt.", ["appeliez"], "appeler", "I would like you to call me earlier.", "vouloir que → subjonctif. The vous form looks like the imparfait.", "appeler", "subjunctive"],
      ["Il est important que nous ____ à l'heure.", ["soyons"], "être", "It's important that we be on time.", "il est important que → subjonctif.", "être", "subjunctive"],
      ["Nous sommes contents que tu ____ là.", ["sois"], "être", "We're happy that you're here.", "A feeling + que → subjonctif.", "être", "subjunctive"],
      ["Elle a peur que son fils ____ malade.", ["soit", "ne soit"], "être", "She's afraid that her son is sick.", "avoir peur que → subjonctif.", "être", "subjunctive"],
      ["Téléphone-moi avant que je ____.", ["parte", "ne parte"], "partir", "Phone me before I leave.", "avant que → subjonctif. (après que takes the indicatif.)", "partir", "subjunctive"],
      ["Je t'explique la règle pour que tu ____ répondre.", ["puisses"], "pouvoir", "I'm explaining the rule so that you can answer.", "pour que → subjonctif.", "pouvoir", "subjunctive"],
      ["Il est possible qu'elle ____ le train.", ["prenne"], "prendre", "It's possible that she's taking the train.", "il est possible que → subjonctif.", "prendre", "subjunctive"],
      ["Je pense qu'il ____ raison.", ["a"], "avoir", "I think he's right.", "penser que (affirmative) states an opinion as a fact → indicatif.", "avoir", "present"],
      ["Il est certain que le magasin ____ fermé aujourd'hui.", ["est"], "être", "It's certain that the store is closed today.", "il est certain que → indicatif: no doubt.", "être", "present"],
      ["On reste à la maison parce qu'il ____.", ["pleut"], "pleuvoir", "We're staying home because it's raining.", "parce que gives a fact → indicatif.", "pleuvoir", "present"]
    ] }
  ];
  return sets.flatMap(s => s.rows.map(([prompt, answers, clue, english, tip, verb, tense], i) =>
    ({ id: `${s.key}-${i + 1}`, source: s.source, lesson: s.lesson, pattern: s.pattern, instruction: s.instruction, prompt, answers, clue, english, tip, verb, tense })));
})();
