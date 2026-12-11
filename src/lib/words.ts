// Built-in English words, each with an emoji that is shown to the drawer as a reference picture.
// Entries may contain alternative accepted answers separated by "|" (first one is displayed).
const CARDS: [string, string][] = [
  ["cat", "🐱"], ["dog", "🐶"], ["house", "🏠"], ["tree", "🌳"], ["sun", "☀️"], ["moon", "🌙"], ["star", "⭐"],
  ["car", "🚗"], ["bicycle|bike", "🚲"], ["airplane|plane", "✈️"], ["boat", "⛵"], ["train", "🚆"],
  ["pizza", "🍕"], ["banana", "🍌"], ["apple", "🍎"], ["ice cream", "🍦"], ["hamburger|burger", "🍔"],
  ["coffee", "☕"], ["cake", "🍰"], ["egg", "🥚"], ["fish", "🐟"], ["bird", "🐦"], ["elephant", "🐘"],
  ["giraffe", "🦒"], ["monkey", "🐵"], ["snake", "🐍"], ["butterfly", "🦋"], ["spider", "🕷️"],
  ["flower", "🌸"], ["mountain", "⛰️"], ["beach", "🏖️"], ["rainbow", "🌈"], ["umbrella", "☂️"],
  ["guitar", "🎸"], ["piano", "🎹"], ["camera", "📷"], ["phone", "📱"], ["computer|laptop", "💻"],
  ["clock", "🕒"], ["key", "🔑"], ["glasses", "👓"], ["hat", "🎩"], ["shoe", "👟"], ["shirt", "👕"],
  ["backpack", "🎒"], ["book", "📖"], ["pencil", "✏️"], ["scissors", "✂️"], ["chair", "🪑"], ["bed", "🛏️"],
  ["door", "🚪"], ["window", "🪟"], ["bridge", "🌉"], ["castle", "🏰"], ["robot", "🤖"], ["ghost", "👻"],
  ["dragon", "🐉"], ["pirate", "🏴‍☠️"], ["astronaut", "🧑‍🚀"], ["doctor", "🧑‍⚕️"], ["wedding", "💒"],
  ["birthday", "🎂"], ["fireworks", "🎆"], ["snowman", "⛄"], ["rain", "🌧️"], ["volcano", "🌋"],
  ["rocket", "🚀"], ["crown", "👑"], ["treasure", "💰"], ["bottle", "🍾"], ["candle", "🕯️"],
  ["balloon", "🎈"], ["football|soccer", "⚽"], ["swimming", "🏊"], ["dancing", "💃"], ["sleeping", "😴"],
  ["crying", "😭"], ["laughing", "😂"], ["fishing", "🎣"], ["camping", "⛺"], ["karaoke", "🎤"],
  ["selfie", "🤳"], ["traffic jam", "🚦"], ["tuk tuk", "🛺"],
  ["pineapple", "🍍"], ["watermelon", "🍉"], ["mushroom", "🍄"], ["penguin", "🐧"], ["octopus", "🐙"],
  ["turtle", "🐢"], ["whale", "🐳"], ["lion", "🦁"], ["rabbit|bunny", "🐰"], ["frog", "🐸"], ["shark", "🦈"],
  ["cactus", "🌵"], ["sunflower", "🌻"], ["trophy", "🏆"], ["headphones", "🎧"], ["light bulb|lightbulb", "💡"],
  ["heart", "❤️"], ["skull", "💀"], ["teeth|tooth", "🦷"]
];

// "Complicated" set for the DEMO / serious rounds: scenes, actions and combos, with composite emoji pictures.
const HARD_CARDS: [string, string][] = [
  ["lighthouse", "🗼🌊"], ["submarine", "🚢🌊🐟"], ["space station", "🛰️🧑‍🚀"], ["time machine", "⏳🚪"], ["hot air balloon", "🎈🧺☁️"],
  ["haunted house", "🏚️👻🌙"], ["roller coaster", "🎢😱"], ["fire station", "🚒🏢🔥"], ["wind turbine", "🌬️⚡"], ["waterfall", "💧⛰️🌲"],
  ["northern lights", "🌌💚"], ["desert island", "🏝️🌴🥥"], ["snow globe", "🔮❄️🏠"], ["music festival", "🎪🎶🎸"], ["night market", "🏮🍢🌙"],
  ["floating market", "🛶🍍🧺"], ["elephant parade", "🐘🐘🎉"], ["chef cooking", "🧑‍🍳🍳🔥"], ["robot barista", "🤖☕"], ["dentist visit", "🦷🧑‍⚕️"],
  ["lost in a maze", "🌽🧍❓"], ["treasure map", "🗺️❌🏴‍☠️"], ["pirate ship", "🏴‍☠️⛵🌊"], ["magic show", "🎩🐇✨"], ["circus tent", "🎪🤹"],
  ["tennis match", "🎾🏟️"], ["marathon", "🏃🏅"], ["scuba diving", "🤿🐠"], ["rock climbing", "🧗⛰️"], ["surfing", "🏄🌊"],
  ["skiing", "⛷️🏔️"], ["yoga class", "🧘☮️"], ["birthday party", "🎂🎈🎁"], ["thai massage", "💆🌿"], ["songkran", "💦🐘🎉"],
  ["loy krathong", "🪔🌕🛶"], ["street food", "🍜🛺🔥"], ["mango sticky rice", "🥭🍚"], ["tom yum", "🍲🦐🌶️"], ["traffic police", "👮🚦"],
  ["airport security", "✈️🛃🧳"], ["power outage", "💡❌🌩️"], ["flat tire", "🚗🛞💨"], ["moving house", "📦🚚🏠"], ["rainy commute", "🌧️🚇🌂"],
  ["video call", "💻👥📞"], ["online shopping", "🛒📦📱"], ["selfie stick", "🤳🪄"], ["karaoke night", "🎤🌃🍻"], ["board game night", "🎲♟️🍕"],
  ["science lab", "🧪🔬"], ["mass spectrometer", "⚗️📈"], ["dna double helix", "🧬"], ["blood test", "🩸💉"], ["microscope", "🔬🦠"],
  ["newborn baby", "👶🍼"], ["x-ray", "🩻🦴"], ["hospital bed", "🏥🛏️"], ["barcode scanner", "▮▯▮📡"], ["label printer", "🖨️🏷️"]
];

/** built-in word entries ("word" or "word|alt|alt") */
export const EASY_WORDS: string[] = CARDS.map(([w]) => w);
export const HARD_WORDS: string[] = HARD_CARDS.map(([w]) => w);
export const WORDS = EASY_WORDS;
export type WordSet = "easy" | "hard" | "both";
export function builtinWords(set: WordSet): string[] {
  return set === "easy" ? EASY_WORDS : set === "hard" ? HARD_WORDS : [...EASY_WORDS, ...HARD_WORDS];
}

const EMOJI = new Map<string, string>([...CARDS, ...HARD_CARDS].map(([w, e]) => [normalizeGuess(w.split("|")[0]), e]));

/** emoji reference picture for a built-in word, if it has one */
export function emojiFor(display: string): string | undefined {
  return EMOJI.get(normalizeGuess(display));
}

export function normalizeGuess(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

export function parseEntry(entry: string): { display: string; accepted: string[] } {
  const parts = entry.split("|");
  return { display: parts[0], accepted: parts.map(normalizeGuess) };
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Parse the host's custom word box: one word per line (or comma separated); "word|alternative" accepts alternatives. */
export function parseCustomWords(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\n,;]+/)) {
    const entry = raw
      .split("|")
      .map((x) => x.replace(/\s+/g, " ").trim().slice(0, 40))
      .filter(Boolean)
      .join("|");
    const key = normalizeGuess(entry.split("|")[0] ?? "");
    if (!entry || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
    if (out.length >= 300) break;
  }
  return out;
}
