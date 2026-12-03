export type Locale = "tr" | "en" | "de" | "es";
export type Quality = "good" | "so-so" | "terrible";

/** Word in each game language. The judge receives the word in the case's locale. */
export const WORDS: Record<string, Record<Locale, string>> = {
  cat: { tr: "Kedi", en: "Cat", de: "Katze", es: "Gato" },
  house: { tr: "Ev", en: "House", de: "Haus", es: "Casa" },
  pizza: { tr: "Pizza", en: "Pizza", de: "Pizza", es: "Pizza" },
  heart: { tr: "Kalp", en: "Heart", de: "Herz", es: "Corazón" },
  sun: { tr: "Güneş", en: "Sun", de: "Sonne", es: "Sol" },
  car: { tr: "Araba", en: "Car", de: "Auto", es: "Coche" },
  tree: { tr: "Ağaç", en: "Tree", de: "Baum", es: "Árbol" },
  guitar: { tr: "Gitar", en: "Guitar", de: "Gitarre", es: "Guitarra" },
  rocket: { tr: "Roket", en: "Rocket", de: "Rakete", es: "Cohete" },
  "ice-cream": { tr: "Dondurma", en: "Ice cream", de: "Eis", es: "Helado" },
  bicycle: { tr: "Bisiklet", en: "Bicycle", de: "Fahrrad", es: "Bicicleta" },
  umbrella: { tr: "Şemsiye", en: "Umbrella", de: "Regenschirm", es: "Paraguas" },
};

/** Expected score band (inclusive) per quality level. */
export const BANDS: Record<Quality, [number, number]> = {
  good: [60, 100],
  "so-so": [25, 75],
  terrible: [1, 35],
};
export const QUALITY_RANK: Record<Quality, number> = { terrible: 1, "so-so": 2, good: 3 };
