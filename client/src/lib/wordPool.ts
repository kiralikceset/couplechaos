/**
 * Word pool: one simple thing per word ("Cat", "Pizza", "Ring", "Suitcase"), grouped by
 * themes from life as a couple. Anyone can draw any of them with a finger in a few seconds;
 * the fun comes from the doodles and the AI judge, not from hard words. "Mixed" mixes them all.
 *
 * Every entry has an emoji that is shown on the result screen next to the players' drawing.
 */

import type { Locale } from "./i18n";

type FreeTheme = "home" | "date" | "travel" | "food" | "pets" | "everyday" | "love" | "special";
type PremiumTheme = "romance" | "twist" | "screen" | "season";
/** "custom" = the couple's own words (Premium); they live on the phone and are sent with the room. */
export type WordCategory = "mixed" | FreeTheme | PremiumTheme | "custom";

export interface WordEntry {
  id: number;
  tr: string;
  en: string;
  de: string;
  es: string;
  /** Reference picture shown after the round. */
  emoji: string;
}

export interface CategoryInfo {
  id: WordCategory;
  emoji: string;
  premium: boolean;
  nameKey: string;
}

export const CATEGORIES: CategoryInfo[] = [
  { id: "mixed", emoji: "🎲", premium: false, nameKey: "cat.mixed" },
  { id: "home", emoji: "🏠", premium: false, nameKey: "cat.home" },
  { id: "date", emoji: "🕯️", premium: false, nameKey: "cat.date" },
  { id: "travel", emoji: "✈️", premium: false, nameKey: "cat.travel" },
  { id: "food", emoji: "🍝", premium: false, nameKey: "cat.food" },
  { id: "pets", emoji: "🐾", premium: false, nameKey: "cat.pets" },
  { id: "everyday", emoji: "☕", premium: false, nameKey: "cat.everyday" },
  { id: "love", emoji: "💕", premium: false, nameKey: "cat.love" },
  { id: "special", emoji: "🎉", premium: false, nameKey: "cat.special" },
  { id: "romance", emoji: "🌹", premium: true, nameKey: "cat.romance" },
  { id: "twist", emoji: "🙃", premium: true, nameKey: "cat.twist" },
  { id: "screen", emoji: "🎬", premium: true, nameKey: "cat.screen" },
  { id: "season", emoji: "⛄", premium: true, nameKey: "cat.season" },
  { id: "custom", emoji: "💭", premium: true, nameKey: "cat.custom" },
];

/** Themes from older versions (saved on phones, sent by old apps) → today's themes. */
const LEGACY: Record<string, WordCategory> = {
  daily: "mixed", funny: "mixed", hard: "mixed", daily_challenge: "mixed", people: "mixed",
  spicy: "love", romantic: "love",
  animals: "pets", objects: "home", vehicles: "travel", places: "travel", fun: "everyday",
};

/** Any stored/old category id → a valid one ("animals" from an old phone → "pets"). */
export function normalizeCategory(value: unknown): WordCategory {
  const id = String(value || "");
  if (CATEGORIES.some((category) => category.id === id)) return id as WordCategory;
  return LEGACY[id] || "mixed";
}

const HOME_SCENES: WordEntry[] = [
  { id: 10001, tr: "Yatak", en: "Bed", de: "Bett", es: "Cama", emoji: "🛏️" },
  { id: 10002, tr: "Horlama", en: "Snoring", de: "Schnarchen", es: "Ronquidos", emoji: "😴" },
  { id: 10003, tr: "Televizyon", en: "TV", de: "Fernseher", es: "Televisión", emoji: "📺" },
  { id: 10004, tr: "Kanepe", en: "Sofa", de: "Sofa", es: "Sofá", emoji: "🛋️" },
  { id: 10005, tr: "Ampul", en: "Light bulb", de: "Glühbirne", es: "Bombilla", emoji: "💡" },
  { id: 10006, tr: "Kapı", en: "Door", de: "Tür", es: "Puerta", emoji: "🚪" },
  { id: 10007, tr: "Pencere", en: "Window", de: "Fenster", es: "Ventana", emoji: "🪟" },
  { id: 10008, tr: "Ayna", en: "Mirror", de: "Spiegel", es: "Espejo", emoji: "🪞" },
  { id: 10009, tr: "Süpürge", en: "Broom", de: "Besen", es: "Escoba", emoji: "🧹" },
  { id: 10010, tr: "Klozet", en: "Toilet", de: "Toilette", es: "Váter", emoji: "🚽" },
  { id: 10011, tr: "Tuvalet kağıdı", en: "Toilet paper", de: "Klopapier", es: "Papel higiénico", emoji: "🧻" },
  { id: 10012, tr: "Diş fırçası", en: "Toothbrush", de: "Zahnbürste", es: "Cepillo de dientes", emoji: "🪥" },
  { id: 10013, tr: "Duş", en: "Shower", de: "Dusche", es: "Ducha", emoji: "🚿" },
  { id: 10014, tr: "Küvet", en: "Bathtub", de: "Badewanne", es: "Bañera", emoji: "🛁" },
  { id: 10015, tr: "Çorap", en: "Sock", de: "Socke", es: "Calcetín", emoji: "🧦" },
  { id: 10016, tr: "Çalar saat", en: "Alarm clock", de: "Wecker", es: "Despertador", emoji: "⏰" },
  { id: 10017, tr: "Saksı çiçeği", en: "Potted plant", de: "Topfpflanze", es: "Maceta", emoji: "🪴" },
  { id: 10018, tr: "Sandalye", en: "Chair", de: "Stuhl", es: "Silla", emoji: "🪑" },
  { id: 10019, tr: "Merdiven", en: "Ladder", de: "Leiter", es: "Escalera", emoji: "🪜" },
  { id: 10020, tr: "Çekiç", en: "Hammer", de: "Hammer", es: "Martillo", emoji: "🔨" },
  { id: 10021, tr: "Kova", en: "Bucket", de: "Eimer", es: "Cubo", emoji: "🪣" },
  { id: 10022, tr: "Sabun", en: "Soap", de: "Seife", es: "Jabón", emoji: "🧼" },
];

const DATE_SCENES: WordEntry[] = [
  { id: 11001, tr: "Patlamış mısır", en: "Popcorn", de: "Popcorn", es: "Palomitas", emoji: "🍿" },
  { id: 11002, tr: "Mum", en: "Candle", de: "Kerze", es: "Vela", emoji: "🕯️" },
  { id: 11003, tr: "Gitar", en: "Guitar", de: "Gitarre", es: "Guitarra", emoji: "🎸" },
  { id: 11004, tr: "Kahve", en: "Coffee", de: "Kaffee", es: "Café", emoji: "☕" },
  { id: 11005, tr: "Milkshake", en: "Milkshake", de: "Milchshake", es: "Batido", emoji: "🥤" },
  { id: 11006, tr: "Bowling", en: "Bowling", de: "Bowling", es: "Bolos", emoji: "🎳" },
  { id: 11007, tr: "Mikrofon", en: "Microphone", de: "Mikrofon", es: "Micrófono", emoji: "🎤" },
  { id: 11008, tr: "Oyuncak ayı", en: "Teddy bear", de: "Teddybär", es: "Osito de peluche", emoji: "🧸" },
  { id: 11009, tr: "Dönme dolap", en: "Ferris wheel", de: "Riesenrad", es: "Noria", emoji: "🎡" },
  { id: 11010, tr: "Hız treni", en: "Roller coaster", de: "Achterbahn", es: "Montaña rusa", emoji: "🎢" },
  { id: 11011, tr: "Şemsiye", en: "Umbrella", de: "Regenschirm", es: "Paraguas", emoji: "🌂" },
  { id: 11012, tr: "Fotoğraf makinesi", en: "Camera", de: "Kamera", es: "Cámara", emoji: "📷" },
  { id: 11013, tr: "Piknik sepeti", en: "Picnic basket", de: "Picknickkorb", es: "Cesta de pícnic", emoji: "🧺" },
  { id: 11014, tr: "Gün batımı", en: "Sunset", de: "Sonnenuntergang", es: "Atardecer", emoji: "🌅" },
  { id: 11015, tr: "Telefon", en: "Phone", de: "Handy", es: "Móvil", emoji: "📱" },
  { id: 11016, tr: "Ruj", en: "Lipstick", de: "Lippenstift", es: "Pintalabios", emoji: "💄" },
  { id: 11017, tr: "Elbise", en: "Dress", de: "Kleid", es: "Vestido", emoji: "👗" },
  { id: 11018, tr: "Kravat", en: "Tie", de: "Krawatte", es: "Corbata", emoji: "👔" },
  { id: 11019, tr: "Parfüm", en: "Perfume", de: "Parfüm", es: "Perfume", emoji: "🧴" },
  { id: 11020, tr: "Dans", en: "Dancing", de: "Tanzen", es: "Baile", emoji: "💃" },
  { id: 11021, tr: "Ay", en: "Moon", de: "Mond", es: "Luna", emoji: "🌙" },
];

const TRAVEL_SCENES: WordEntry[] = [
  { id: 12001, tr: "Valiz", en: "Suitcase", de: "Koffer", es: "Maleta", emoji: "🧳" },
  { id: 12002, tr: "Uçak", en: "Airplane", de: "Flugzeug", es: "Avión", emoji: "✈️" },
  { id: 12003, tr: "Pasaport", en: "Passport", de: "Reisepass", es: "Pasaporte", emoji: "🛂" },
  { id: 12004, tr: "Harita", en: "Map", de: "Landkarte", es: "Mapa", emoji: "🗺️" },
  { id: 12005, tr: "Çadır", en: "Tent", de: "Zelt", es: "Tienda de campaña", emoji: "⛺" },
  { id: 12006, tr: "Kumdan kale", en: "Sandcastle", de: "Sandburg", es: "Castillo de arena", emoji: "🏰" },
  { id: 12007, tr: "Plaj şemsiyesi", en: "Beach umbrella", de: "Sonnenschirm", es: "Sombrilla", emoji: "🏖️" },
  { id: 12008, tr: "Güneş gözlüğü", en: "Sunglasses", de: "Sonnenbrille", es: "Gafas de sol", emoji: "🕶️" },
  { id: 12009, tr: "Gemi", en: "Ship", de: "Schiff", es: "Barco", emoji: "🚢" },
  { id: 12010, tr: "Tren", en: "Train", de: "Zug", es: "Tren", emoji: "🚆" },
  { id: 12011, tr: "Palmiye", en: "Palm tree", de: "Palme", es: "Palmera", emoji: "🌴" },
  { id: 12012, tr: "Deniz kabuğu", en: "Seashell", de: "Muschel", es: "Concha", emoji: "🐚" },
  { id: 12013, tr: "Dağ", en: "Mountain", de: "Berg", es: "Montaña", emoji: "⛰️" },
  { id: 12014, tr: "Pusula", en: "Compass", de: "Kompass", es: "Brújula", emoji: "🧭" },
  { id: 12015, tr: "Sırt çantası", en: "Backpack", de: "Rucksack", es: "Mochila", emoji: "🎒" },
  { id: 12016, tr: "Kayak", en: "Skis", de: "Skier", es: "Esquís", emoji: "⛷️" },
  { id: 12017, tr: "Sörf tahtası", en: "Surfboard", de: "Surfbrett", es: "Tabla de surf", emoji: "🏄" },
  { id: 12018, tr: "Can simidi", en: "Life ring", de: "Rettungsring", es: "Salvavidas", emoji: "🛟" },
  { id: 12019, tr: "Deve", en: "Camel", de: "Kamel", es: "Camello", emoji: "🐪" },
  { id: 12020, tr: "Eyfel Kulesi", en: "Eiffel Tower", de: "Eiffelturm", es: "Torre Eiffel", emoji: "🗼" },
  { id: 12021, tr: "Güneş", en: "Sun", de: "Sonne", es: "Sol", emoji: "☀️" },
];

const FOOD_SCENES: WordEntry[] = [
  { id: 13001, tr: "Pizza", en: "Pizza", de: "Pizza", es: "Pizza", emoji: "🍕" },
  { id: 13002, tr: "Hamburger", en: "Burger", de: "Burger", es: "Hamburguesa", emoji: "🍔" },
  { id: 13003, tr: "Dondurma", en: "Ice cream", de: "Eistüte", es: "Helado", emoji: "🍦" },
  { id: 13004, tr: "Spagetti", en: "Spaghetti", de: "Spaghetti", es: "Espaguetis", emoji: "🍝" },
  { id: 13005, tr: "Muz", en: "Banana", de: "Banane", es: "Plátano", emoji: "🍌" },
  { id: 13006, tr: "Yumurta", en: "Egg", de: "Ei", es: "Huevo", emoji: "🥚" },
  { id: 13007, tr: "Tava", en: "Frying pan", de: "Pfanne", es: "Sartén", emoji: "🍳" },
  { id: 13008, tr: "Ekmek", en: "Bread", de: "Brot", es: "Pan", emoji: "🍞" },
  { id: 13009, tr: "Peynir", en: "Cheese", de: "Käse", es: "Queso", emoji: "🧀" },
  { id: 13010, tr: "Havuç", en: "Carrot", de: "Karotte", es: "Zanahoria", emoji: "🥕" },
  { id: 13011, tr: "Çilek", en: "Strawberry", de: "Erdbeere", es: "Fresa", emoji: "🍓" },
  { id: 13012, tr: "Karpuz", en: "Watermelon", de: "Wassermelone", es: "Sandía", emoji: "🍉" },
  { id: 13013, tr: "Acı biber", en: "Chili pepper", de: "Chilischote", es: "Chile", emoji: "🌶️" },
  { id: 13014, tr: "Kurabiye", en: "Cookie", de: "Keks", es: "Galleta", emoji: "🍪" },
  { id: 13015, tr: "Pankek", en: "Pancakes", de: "Pfannkuchen", es: "Tortitas", emoji: "🥞" },
  { id: 13016, tr: "Simit", en: "Bagel", de: "Bagel", es: "Rosca", emoji: "🥯" },
  { id: 13017, tr: "Tencere", en: "Pot", de: "Kochtopf", es: "Olla", emoji: "🍲" },
  { id: 13018, tr: "Ananas", en: "Pineapple", de: "Ananas", es: "Piña", emoji: "🍍" },
  { id: 13019, tr: "Kiraz", en: "Cherries", de: "Kirschen", es: "Cerezas", emoji: "🍒" },
  { id: 13020, tr: "Sosisli", en: "Hot dog", de: "Hotdog", es: "Perrito caliente", emoji: "🌭" },
  { id: 13021, tr: "Donut", en: "Donut", de: "Donut", es: "Dónut", emoji: "🍩" },
  { id: 13022, tr: "Bal", en: "Honey", de: "Honig", es: "Miel", emoji: "🍯" },
];

const PETS_SCENES: WordEntry[] = [
  { id: 14001, tr: "Kedi", en: "Cat", de: "Katze", es: "Gato", emoji: "🐈" },
  { id: 14002, tr: "Köpek", en: "Dog", de: "Hund", es: "Perro", emoji: "🐕" },
  { id: 14003, tr: "Balık", en: "Fish", de: "Fisch", es: "Pez", emoji: "🐟" },
  { id: 14004, tr: "Kuş", en: "Bird", de: "Vogel", es: "Pájaro", emoji: "🐦" },
  { id: 14005, tr: "Papağan", en: "Parrot", de: "Papagei", es: "Loro", emoji: "🦜" },
  { id: 14006, tr: "Hamster", en: "Hamster", de: "Hamster", es: "Hámster", emoji: "🐹" },
  { id: 14007, tr: "Tavşan", en: "Rabbit", de: "Hase", es: "Conejo", emoji: "🐇" },
  { id: 14008, tr: "Kaplumbağa", en: "Turtle", de: "Schildkröte", es: "Tortuga", emoji: "🐢" },
  { id: 14009, tr: "Fare", en: "Mouse", de: "Maus", es: "Ratón", emoji: "🐁" },
  { id: 14010, tr: "Kemik", en: "Bone", de: "Knochen", es: "Hueso", emoji: "🦴" },
  { id: 14011, tr: "Mama kabı", en: "Pet bowl", de: "Futternapf", es: "Comedero", emoji: "🥣" },
  { id: 14012, tr: "Akvaryum", en: "Fish tank", de: "Aquarium", es: "Pecera", emoji: "🐠" },
  { id: 14013, tr: "Yün yumağı", en: "Ball of yarn", de: "Wollknäuel", es: "Ovillo de lana", emoji: "🧶" },
  { id: 14014, tr: "Tenis topu", en: "Tennis ball", de: "Tennisball", es: "Pelota de tenis", emoji: "🎾" },
  { id: 14015, tr: "Pati izi", en: "Paw print", de: "Pfotenabdruck", es: "Huella de pata", emoji: "🐾" },
  { id: 14016, tr: "Ördek", en: "Duck", de: "Ente", es: "Pato", emoji: "🦆" },
  { id: 14017, tr: "Kurbağa", en: "Frog", de: "Frosch", es: "Rana", emoji: "🐸" },
  { id: 14018, tr: "Kirpi", en: "Hedgehog", de: "Igel", es: "Erizo", emoji: "🦔" },
  { id: 14019, tr: "Kelebek", en: "Butterfly", de: "Schmetterling", es: "Mariposa", emoji: "🦋" },
  { id: 14020, tr: "Salyangoz", en: "Snail", de: "Schnecke", es: "Caracol", emoji: "🐌" },
];

const EVERYDAY_SCENES: WordEntry[] = [
  { id: 15001, tr: "Araba", en: "Car", de: "Auto", es: "Coche", emoji: "🚗" },
  { id: 15002, tr: "Otobüs", en: "Bus", de: "Bus", es: "Autobús", emoji: "🚌" },
  { id: 15003, tr: "Bisiklet", en: "Bike", de: "Fahrrad", es: "Bicicleta", emoji: "🚲" },
  { id: 15004, tr: "Trafik lambası", en: "Traffic light", de: "Ampel", es: "Semáforo", emoji: "🚦" },
  { id: 15005, tr: "Yağmur", en: "Rain", de: "Regen", es: "Lluvia", emoji: "🌧️" },
  { id: 15006, tr: "Bulut", en: "Cloud", de: "Wolke", es: "Nube", emoji: "☁️" },
  { id: 15007, tr: "Gökkuşağı", en: "Rainbow", de: "Regenbogen", es: "Arcoíris", emoji: "🌈" },
  { id: 15008, tr: "Şimşek", en: "Lightning", de: "Blitz", es: "Rayo", emoji: "⚡" },
  { id: 15009, tr: "Kardan adam", en: "Snowman", de: "Schneemann", es: "Muñeco de nieve", emoji: "⛄" },
  { id: 15010, tr: "Ağaç", en: "Tree", de: "Baum", es: "Árbol", emoji: "🌳" },
  { id: 15011, tr: "Ev", en: "House", de: "Haus", es: "Casa", emoji: "🏠" },
  { id: 15012, tr: "Market arabası", en: "Shopping cart", de: "Einkaufswagen", es: "Carrito", emoji: "🛒" },
  { id: 15013, tr: "Anahtar", en: "Key", de: "Schlüssel", es: "Llave", emoji: "🔑" },
  { id: 15014, tr: "Gözlük", en: "Glasses", de: "Brille", es: "Gafas", emoji: "👓" },
  { id: 15015, tr: "Şapka", en: "Cap", de: "Kappe", es: "Gorra", emoji: "🧢" },
  { id: 15016, tr: "Spor ayakkabı", en: "Sneaker", de: "Turnschuh", es: "Zapatilla", emoji: "👟" },
  { id: 15017, tr: "Kitap", en: "Book", de: "Buch", es: "Libro", emoji: "📖" },
  { id: 15018, tr: "Kol saati", en: "Watch", de: "Armbanduhr", es: "Reloj", emoji: "⌚" },
  { id: 15019, tr: "Futbol topu", en: "Soccer ball", de: "Fußball", es: "Balón de fútbol", emoji: "⚽" },
  { id: 15020, tr: "Uçurtma", en: "Kite", de: "Drachen", es: "Cometa", emoji: "🪁" },
];

const LOVE_SCENES: WordEntry[] = [
  { id: 16001, tr: "Kalp", en: "Heart", de: "Herz", es: "Corazón", emoji: "❤️" },
  { id: 16002, tr: "Kırık kalp", en: "Broken heart", de: "Gebrochenes Herz", es: "Corazón roto", emoji: "💔" },
  { id: 16003, tr: "Yüzük", en: "Ring", de: "Ring", es: "Anillo", emoji: "💍" },
  { id: 16004, tr: "Öpücük", en: "Kiss", de: "Kuss", es: "Beso", emoji: "💋" },
  { id: 16005, tr: "Gül", en: "Rose", de: "Rose", es: "Rosa", emoji: "🌹" },
  { id: 16006, tr: "Aşk mektubu", en: "Love letter", de: "Liebesbrief", es: "Carta de amor", emoji: "💌" },
  { id: 16007, tr: "Çikolata", en: "Chocolate", de: "Schokolade", es: "Chocolate", emoji: "🍫" },
  { id: 16008, tr: "Oklu kalp", en: "Cupid's arrow", de: "Amors Pfeil", es: "Flecha de Cupido", emoji: "💘" },
  { id: 16009, tr: "Gelinlik", en: "Wedding dress", de: "Brautkleid", es: "Vestido de novia", emoji: "👰" },
  { id: 16010, tr: "Damat", en: "Groom", de: "Bräutigam", es: "Novio", emoji: "🤵" },
  { id: 16011, tr: "Düğün pastası", en: "Wedding cake", de: "Hochzeitstorte", es: "Pastel de boda", emoji: "💒" },
  { id: 16012, tr: "Çiçek buketi", en: "Bouquet", de: "Blumenstrauß", es: "Ramo de flores", emoji: "💐" },
  { id: 16013, tr: "Sarılmak", en: "Hug", de: "Umarmung", es: "Abrazo", emoji: "🫂" },
  { id: 16014, tr: "Kuğu", en: "Swan", de: "Schwan", es: "Cisne", emoji: "🦢" },
  { id: 16015, tr: "Yıldız", en: "Star", de: "Stern", es: "Estrella", emoji: "⭐" },
  { id: 16016, tr: "Melek", en: "Angel", de: "Engel", es: "Ángel", emoji: "👼" },
  { id: 16017, tr: "Kalpli balon", en: "Heart balloon", de: "Herzballon", es: "Globo de corazón", emoji: "🎈" },
  { id: 16018, tr: "Asma kilit", en: "Padlock", de: "Vorhängeschloss", es: "Candado", emoji: "🔒" },
  { id: 16019, tr: "Selfie", en: "Selfie", de: "Selfie", es: "Selfie", emoji: "🤳" },
  { id: 16020, tr: "Taç", en: "Crown", de: "Krone", es: "Corona", emoji: "👑" },
];

const SPECIAL_SCENES: WordEntry[] = [
  { id: 17001, tr: "Doğum günü pastası", en: "Birthday cake", de: "Geburtstagstorte", es: "Pastel de cumpleaños", emoji: "🎂" },
  { id: 17002, tr: "Balon", en: "Balloon", de: "Luftballon", es: "Globo", emoji: "🎈" },
  { id: 17003, tr: "Hediye", en: "Gift", de: "Geschenk", es: "Regalo", emoji: "🎁" },
  { id: 17004, tr: "Konfeti", en: "Confetti", de: "Konfetti", es: "Confeti", emoji: "🎊" },
  { id: 17005, tr: "Parti şapkası", en: "Party hat", de: "Partyhut", es: "Gorro de fiesta", emoji: "🥳" },
  { id: 17006, tr: "Havai fişek", en: "Fireworks", de: "Feuerwerk", es: "Fuegos artificiales", emoji: "🎆" },
  { id: 17007, tr: "Noel Baba", en: "Santa Claus", de: "Weihnachtsmann", es: "Papá Noel", emoji: "🎅" },
  { id: 17008, tr: "Yılbaşı ağacı", en: "Christmas tree", de: "Weihnachtsbaum", es: "Árbol de Navidad", emoji: "🎄" },
  { id: 17009, tr: "Balkabağı", en: "Pumpkin", de: "Kürbis", es: "Calabaza", emoji: "🎃" },
  { id: 17010, tr: "Hayalet", en: "Ghost", de: "Gespenst", es: "Fantasma", emoji: "👻" },
  { id: 17011, tr: "Paskalya yumurtası", en: "Easter egg", de: "Osterei", es: "Huevo de Pascua", emoji: "🐣" },
  { id: 17012, tr: "Kep", en: "Graduation cap", de: "Doktorhut", es: "Birrete", emoji: "🎓" },
  { id: 17013, tr: "Kupa", en: "Trophy", de: "Pokal", es: "Trofeo", emoji: "🏆" },
  { id: 17014, tr: "Madalya", en: "Medal", de: "Medaille", es: "Medalla", emoji: "🏅" },
  { id: 17015, tr: "Çan", en: "Bell", de: "Glocke", es: "Campana", emoji: "🔔" },
  { id: 17016, tr: "Kurdele", en: "Bow", de: "Schleife", es: "Lazo", emoji: "🎀" },
  { id: 17017, tr: "Sihirbaz şapkası", en: "Top hat", de: "Zylinder", es: "Sombrero de copa", emoji: "🎩" },
  { id: 17018, tr: "Bilet", en: "Ticket", de: "Ticket", es: "Entrada", emoji: "🎟️" },
  { id: 17019, tr: "Kamp ateşi", en: "Campfire", de: "Lagerfeuer", es: "Fogata", emoji: "🔥" },
];

// ── Premium packs ──────────────────────────────────────────────────────────
const ROMANCE_SCENES: WordEntry[] = [
  { id: 18001, tr: "Yavaş dans", en: "Slow dance", de: "Langsamer Tanz", es: "Baile lento", emoji: "🕺" },
  { id: 18002, tr: "Sıkı sarılma", en: "Bear hug", de: "Bärenumarmung", es: "Abrazo de oso", emoji: "🤗" },
  { id: 18003, tr: "El ele tutuşmak", en: "Holding hands", de: "Händchenhalten", es: "Cogidos de la mano", emoji: "🤝" },
  { id: 18004, tr: "Sürpriz not", en: "Love note", de: "Zettelchen mit Herz", es: "Notita de amor", emoji: "💌" },
  { id: 18005, tr: "Aşk kilidi", en: "Love lock", de: "Liebesschloss", es: "Candado de amor", emoji: "🔐" },
  { id: 18006, tr: "Gün batımı yürüyüşü", en: "Sunset walk", de: "Sonnenuntergangsspaziergang", es: "Paseo al atardecer", emoji: "🚶" },
  { id: 18007, tr: "Mumlu akşam yemeği", en: "Candlelit dinner", de: "Candle-Light-Dinner", es: "Cena con velas", emoji: "🍽️" },
  { id: 18008, tr: "Ortak şemsiye", en: "Shared umbrella", de: "Gemeinsamer Regenschirm", es: "Paraguas compartido", emoji: "☔" },
  { id: 18009, tr: "Yıldızları izlemek", en: "Stargazing", de: "Sterne beobachten", es: "Mirar las estrellas", emoji: "🌠" },
  { id: 18010, tr: "Piknik örtüsü", en: "Picnic blanket", de: "Picknickdecke", es: "Manta de pícnic", emoji: "🧺" },
  { id: 18011, tr: "Ortak battaniye", en: "Shared blanket", de: "Gemeinsame Decke", es: "Manta compartida", emoji: "🛋️" },
  { id: 18012, tr: "Sevgililer Günü kartı", en: "Valentine card", de: "Valentinskarte", es: "Tarjeta de San Valentín", emoji: "💝" },
  { id: 18013, tr: "Evlilik teklifi", en: "Proposal", de: "Heiratsantrag", es: "Propuesta de matrimonio", emoji: "💍" },
  { id: 18014, tr: "Gece atıştırması", en: "Midnight snack", de: "Mitternachtssnack", es: "Tentempié de medianoche", emoji: "🍪" },
  { id: 18015, tr: "Yatakta kahvaltı", en: "Breakfast in bed", de: "Frühstück im Bett", es: "Desayuno en la cama", emoji: "🥐" },
  { id: 18016, tr: "Tandem bisiklet", en: "Tandem bike", de: "Tandem", es: "Bicicleta tándem", emoji: "🚲" },
  { id: 18017, tr: "Gondol", en: "Gondola", de: "Gondel", es: "Góndola", emoji: "🛶" },
  { id: 18018, tr: "Kumda kalp", en: "Heart in the sand", de: "Herz im Sand", es: "Corazón en la arena", emoji: "🏖️" },
  { id: 18019, tr: "Fotoğraf kabini", en: "Photo booth", de: "Fotoautomat", es: "Fotomatón", emoji: "📸" },
  { id: 18020, tr: "Dilek kuyusu", en: "Wishing well", de: "Wunschbrunnen", es: "Pozo de los deseos", emoji: "⛲" },
  { id: 18021, tr: "Kuğu çifti", en: "Pair of swans", de: "Schwanenpaar", es: "Pareja de cisnes", emoji: "🦢" },
  { id: 18022, tr: "Güvercin", en: "Dove", de: "Taube", es: "Paloma", emoji: "🕊️" },
  { id: 18023, tr: "Gül yaprakları", en: "Rose petals", de: "Rosenblätter", es: "Pétalos de rosa", emoji: "🌸" },
  { id: 18024, tr: "Çikolata kutusu", en: "Box of chocolates", de: "Pralinenschachtel", es: "Caja de bombones", emoji: "🍫" },
  { id: 18025, tr: "Çikolatalı çilek", en: "Chocolate strawberry", de: "Schokoerdbeere", es: "Fresa con chocolate", emoji: "🍓" },
  { id: 18026, tr: "Serenat", en: "Serenade", de: "Ständchen", es: "Serenata", emoji: "🎶" },
  { id: 18027, tr: "Kalpli kolye", en: "Heart necklace", de: "Herzkette", es: "Collar de corazón", emoji: "📿" },
  { id: 18028, tr: "Eş kazaklar", en: "Matching sweaters", de: "Partnerlook-Pullover", es: "Jerséis a juego", emoji: "🧥" },
  { id: 18029, tr: "Balayı adası", en: "Honeymoon island", de: "Flitterwochen-Insel", es: "Isla de luna de miel", emoji: "🏝️" },
  { id: 18030, tr: "Kalpli pankek", en: "Heart pancakes", de: "Herz-Pfannkuchen", es: "Tortitas de corazón", emoji: "🥞" },
  { id: 18031, tr: "Günlük", en: "Diary", de: "Tagebuch", es: "Diario", emoji: "📔" },
  { id: 18032, tr: "Öpücük izi", en: "Kiss mark", de: "Kussmund", es: "Marca de beso", emoji: "💋" },
  { id: 18033, tr: "Göz kırpmak", en: "Wink", de: "Zwinkern", es: "Guiño", emoji: "😉" },
  { id: 18034, tr: "Yastık savaşı", en: "Pillow fight", de: "Kissenschlacht", es: "Pelea de almohadas", emoji: "🛏️" },
  { id: 18035, tr: "Arabalı sinema", en: "Drive-in cinema", de: "Autokino", es: "Autocine", emoji: "🚗" },
  { id: 18036, tr: "Dilek feneri", en: "Sky lantern", de: "Himmelslaterne", es: "Farolillo volador", emoji: "🏮" },
  { id: 18037, tr: "Plak", en: "Vinyl record", de: "Schallplatte", es: "Disco de vinilo", emoji: "🎵" },
  { id: 18038, tr: "Dolunay", en: "Full moon", de: "Vollmond", es: "Luna llena", emoji: "🌕" },
  { id: 18039, tr: "Çiçek tacı", en: "Flower crown", de: "Blumenkranz", es: "Corona de flores", emoji: "💐" },
  { id: 18040, tr: "Muhabbet kuşları", en: "Lovebirds", de: "Turteltauben", es: "Periquitos inseparables", emoji: "🦜" },
];

const TWIST_SCENES: WordEntry[] = [
  { id: 19001, tr: "Vergi ödeyen kedi", en: "Cat paying taxes", de: "Katze zahlt Steuern", es: "Gato pagando impuestos", emoji: "🐱" },
  { id: 19002, tr: "Uçan balık", en: "Flying fish", de: "Fliegender Fisch", es: "Pez volador", emoji: "🐟" },
  { id: 19003, tr: "Dans eden yumurta", en: "Dancing egg", de: "Tanzendes Ei", es: "Huevo bailando", emoji: "🥚" },
  { id: 19004, tr: "Şapkalı balık", en: "Fish in a hat", de: "Fisch mit Hut", es: "Pez con sombrero", emoji: "🎩" },
  { id: 19005, tr: "Şemsiyeli bulut", en: "Cloud with an umbrella", de: "Wolke mit Regenschirm", es: "Nube con paraguas", emoji: "☁️" },
  { id: 19006, tr: "Kravatlı köpek", en: "Dog in a tie", de: "Hund mit Krawatte", es: "Perro con corbata", emoji: "🐶" },
  { id: 19007, tr: "Bisikletli ahtapot", en: "Octopus on a bike", de: "Oktopus auf dem Fahrrad", es: "Pulpo en bicicleta", emoji: "🐙" },
  { id: 19008, tr: "Kaykaylı zürafa", en: "Giraffe on a skateboard", de: "Giraffe auf dem Skateboard", es: "Jirafa en monopatín", emoji: "🦒" },
  { id: 19009, tr: "Uyuyan güneş", en: "Sleeping sun", de: "Schlafende Sonne", es: "Sol dormido", emoji: "🌞" },
  { id: 19010, tr: "Telefonla konuşan muz", en: "Banana on the phone", de: "Banane am Telefon", es: "Plátano al teléfono", emoji: "🍌" },
  { id: 19011, tr: "Kahve içen ördek", en: "Duck drinking coffee", de: "Ente trinkt Kaffee", es: "Pato tomando café", emoji: "🦆" },
  { id: 19012, tr: "Balonlu inek", en: "Cow with balloons", de: "Kuh mit Luftballons", es: "Vaca con globos", emoji: "🐄" },
  { id: 19013, tr: "Küvetteki fil", en: "Elephant in a bathtub", de: "Elefant in der Badewanne", es: "Elefante en la bañera", emoji: "🐘" },
  { id: 19014, tr: "Kitap okuyan baykuş", en: "Owl reading a book", de: "Eule liest ein Buch", es: "Búho leyendo un libro", emoji: "🦉" },
  { id: 19015, tr: "Dondurma yiyen kardan adam", en: "Snowman eating ice cream", de: "Schneemann isst Eis", es: "Muñeco de nieve con helado", emoji: "⛄" },
  { id: 19016, tr: "Telefonlu maymun", en: "Monkey with a phone", de: "Affe mit Handy", es: "Mono con móvil", emoji: "🐒" },
  { id: 19017, tr: "Bulaşık yıkayan dinozor", en: "Dinosaur doing dishes", de: "Dinosaurier spült Geschirr", es: "Dinosaurio lavando platos", emoji: "🦖" },
  { id: 19018, tr: "Araba süren tavuk", en: "Chicken driving a car", de: "Huhn am Steuer", es: "Gallina conduciendo", emoji: "🐔" },
  { id: 19019, tr: "Ay'a uzanan merdiven", en: "Ladder to the moon", de: "Leiter zum Mond", es: "Escalera a la luna", emoji: "🌙" },
  { id: 19020, tr: "Yürüyen ağaç", en: "Walking tree", de: "Laufender Baum", es: "Árbol caminando", emoji: "🌳" },
  { id: 19021, tr: "Şemsiyeli kurbağa", en: "Frog with an umbrella", de: "Frosch mit Regenschirm", es: "Rana con paraguas", emoji: "🐸" },
  { id: 19022, tr: "Pasta yapan köpek", en: "Dog baking a cake", de: "Hund backt Kuchen", es: "Perro horneando un pastel", emoji: "🎂" },
  { id: 19023, tr: "Yoga yapan kedi", en: "Cat doing yoga", de: "Katze macht Yoga", es: "Gato haciendo yoga", emoji: "🧘" },
  { id: 19024, tr: "Kuyruğunu kovalayan köpek", en: "Dog chasing its tail", de: "Hund jagt seinen Schwanz", es: "Perro persiguiendo su cola", emoji: "🐕" },
  { id: 19025, tr: "Havuç kılıçlı tavşan", en: "Rabbit with a carrot sword", de: "Hase mit Karottenschwert", es: "Conejo con espada de zanahoria", emoji: "🐇" },
  { id: 19026, tr: "Çay içen robot", en: "Robot drinking tea", de: "Roboter trinkt Tee", es: "Robot tomando té", emoji: "🤖" },
  { id: 19027, tr: "Dans eden kaktüs", en: "Dancing cactus", de: "Tanzender Kaktus", es: "Cactus bailando", emoji: "🌵" },
  { id: 19028, tr: "Uçan halı", en: "Flying carpet", de: "Fliegender Teppich", es: "Alfombra voladora", emoji: "🧞" },
  { id: 19029, tr: "Gökkuşağında kayan penguen", en: "Penguin on a rainbow slide", de: "Pinguin auf der Regenbogenrutsche", es: "Pingüino en un tobogán de arcoíris", emoji: "🌈" },
  { id: 19030, tr: "Ayakkabı ev", en: "House in a shoe", de: "Haus im Schuh", es: "Casa en un zapato", emoji: "👟" },
  { id: 19031, tr: "Balık tutan ayı", en: "Bear fishing", de: "Bär beim Angeln", es: "Oso pescando", emoji: "🐻" },
  { id: 19032, tr: "Gözlüklü karpuz", en: "Watermelon in sunglasses", de: "Wassermelone mit Sonnenbrille", es: "Sandía con gafas de sol", emoji: "🍉" },
  { id: 19033, tr: "Selfie çeken kedi", en: "Cat taking a selfie", de: "Katze macht ein Selfie", es: "Gato haciéndose un selfie", emoji: "🤳" },
  { id: 19034, tr: "Ağlayan soğan", en: "Crying onion", de: "Weinende Zwiebel", es: "Cebolla llorando", emoji: "🧅" },
  { id: 19035, tr: "Bacaklı tost makinesi", en: "Toaster with legs", de: "Toaster mit Beinen", es: "Tostadora con piernas", emoji: "🍞" },
  { id: 19036, tr: "Pazardaki uzaylı", en: "Alien at the market", de: "Alien auf dem Markt", es: "Alienígena en el mercado", emoji: "👽" },
  { id: 19037, tr: "Mantar altında sincap", en: "Squirrel under a mushroom", de: "Eichhörnchen unter einem Pilz", es: "Ardilla bajo una seta", emoji: "🐿️" },
  { id: 19038, tr: "Gökyüzündeki balina", en: "Whale in the sky", de: "Wal am Himmel", es: "Ballena en el cielo", emoji: "🐋" },
  { id: 19039, tr: "Yarışı kazanan kaplumbağa", en: "Turtle winning a race", de: "Schildkröte gewinnt ein Rennen", es: "Tortuga ganando una carrera", emoji: "🐢" },
  { id: 19040, tr: "Sihirli şapkadaki tavşan", en: "Rabbit in a magic hat", de: "Hase im Zauberhut", es: "Conejo en una chistera", emoji: "🐰" },
];

const SCREEN_SCENES: WordEntry[] = [
  { id: 20001, tr: "Geminin burnunda çift", en: "Couple on a ship's bow", de: "Paar am Schiffsbug", es: "Pareja en la proa", emoji: "🚢" },
  { id: 20002, tr: "Uçan süper kahraman", en: "Flying superhero", de: "Fliegender Superheld", es: "Superhéroe volando", emoji: "🦸" },
  { id: 20003, tr: "Gökdelendeki dev goril", en: "Giant ape on a skyscraper", de: "Riesenaffe auf einem Wolkenkratzer", es: "Simio gigante en un rascacielos", emoji: "🦍" },
  { id: 20004, tr: "Korsan gemisi", en: "Pirate ship", de: "Piratenschiff", es: "Barco pirata", emoji: "🏴‍☠️" },
  { id: 20005, tr: "Ay önünde uçan bisiklet", en: "Bike flying past the moon", de: "Fahrrad fliegt am Mond vorbei", es: "Bici volando ante la luna", emoji: "🚲" },
  { id: 20006, tr: "Uzay savaşı", en: "Space battle", de: "Weltraumschlacht", es: "Batalla espacial", emoji: "🚀" },
  { id: 20007, tr: "Zombi yürüyüşü", en: "Zombie walk", de: "Zombie-Marsch", es: "Marcha de zombis", emoji: "🧟" },
  { id: 20008, tr: "Dinozor kovalamacası", en: "Dinosaur chase", de: "Dinosaurier-Verfolgung", es: "Persecución de dinosaurios", emoji: "🦕" },
  { id: 20009, tr: "Yağmurda dans", en: "Dancing in the rain", de: "Tanzen im Regen", es: "Bailando bajo la lluvia", emoji: "🌧️" },
  { id: 20010, tr: "Asa tutan büyücü", en: "Wizard with a wand", de: "Zauberer mit Zauberstab", es: "Mago con varita", emoji: "🧙" },
  { id: 20011, tr: "Büyüteçli dedektif", en: "Detective with a magnifier", de: "Detektiv mit Lupe", es: "Detective con lupa", emoji: "🕵️" },
  { id: 20012, tr: "Kovboy düellosu", en: "Cowboy standoff", de: "Cowboy-Duell", es: "Duelo de vaqueros", emoji: "🤠" },
  { id: 20013, tr: "3D gözlüklü seyirci", en: "Audience in 3D glasses", de: "Publikum mit 3D-Brille", es: "Público con gafas 3D", emoji: "🕶️" },
  { id: 20014, tr: "Kırmızı halı", en: "Red carpet", de: "Roter Teppich", es: "Alfombra roja", emoji: "🎞️" },
  { id: 20015, tr: "Film klaketi", en: "Clapperboard", de: "Filmklappe", es: "Claqueta", emoji: "🎬" },
  { id: 20016, tr: "Robot ve çocuk", en: "Robot and kid", de: "Roboter und Kind", es: "Robot y niño", emoji: "🤖" },
  { id: 20017, tr: "Dost canlısı hayalet", en: "Friendly ghost", de: "Freundlicher Geist", es: "Fantasma amistoso", emoji: "👻" },
  { id: 20018, tr: "Gizli ajan", en: "Secret agent", de: "Geheimagent", es: "Agente secreto", emoji: "🕴️" },
  { id: 20019, tr: "Ninja", en: "Ninja", de: "Ninja", es: "Ninja", emoji: "🥷" },
  { id: 20020, tr: "Vampir pelerini", en: "Vampire cape", de: "Vampirumhang", es: "Capa de vampiro", emoji: "🧛" },
  { id: 20021, tr: "Ejderha", en: "Dragon", de: "Drache", es: "Dragón", emoji: "🐉" },
  { id: 20022, tr: "Köpekbalığı yüzgeci", en: "Shark fin", de: "Haifischflosse", es: "Aleta de tiburón", emoji: "🦈" },
  { id: 20023, tr: "Havalimanında kavuşma", en: "Airport reunion", de: "Wiedersehen am Flughafen", es: "Reencuentro en el aeropuerto", emoji: "🛬" },
  { id: 20024, tr: "Zaman makinesi", en: "Time machine", de: "Zeitmaschine", es: "Máquina del tiempo", emoji: "⏳" },
  { id: 20025, tr: "UFO inişi", en: "UFO landing", de: "UFO-Landung", es: "Aterrizaje de ovni", emoji: "🛸" },
  { id: 20026, tr: "Banka soygunu", en: "Bank heist", de: "Banküberfall", es: "Atraco a un banco", emoji: "💰" },
  { id: 20027, tr: "Maskeli balo", en: "Masked ball", de: "Maskenball", es: "Baile de máscaras", emoji: "🎭" },
  { id: 20028, tr: "Hapisten kaçış", en: "Prison escape", de: "Gefängnisausbruch", es: "Fuga de la cárcel", emoji: "⛓️" },
  { id: 20029, tr: "Uzay yürüyüşü", en: "Spacewalk", de: "Weltraumspaziergang", es: "Paseo espacial", emoji: "👨‍🚀" },
  { id: 20030, tr: "Araba kovalamacası", en: "Car chase", de: "Verfolgungsjagd", es: "Persecución en coche", emoji: "🏎️" },
  { id: 20031, tr: "Çölde yolculuk", en: "Desert road trip", de: "Wüstenfahrt", es: "Viaje por el desierto", emoji: "🏜️" },
  { id: 20032, tr: "Zırhlı şövalye", en: "Knight in armor", de: "Ritter in Rüstung", es: "Caballero con armadura", emoji: "🛡️" },
  { id: 20033, tr: "Balkon sahnesi", en: "Balcony scene", de: "Balkonszene", es: "Escena del balcón", emoji: "🏛️" },
  { id: 20034, tr: "Uyku masalı", en: "Bedtime story", de: "Gutenachtgeschichte", es: "Cuento para dormir", emoji: "📖" },
  { id: 20035, tr: "Talk show koltuğu", en: "Talk show couch", de: "Talkshow-Sofa", es: "Sofá de programa de entrevistas", emoji: "🎙️" },
  { id: 20036, tr: "Haber spikeri", en: "News anchor", de: "Nachrichtensprecher", es: "Presentador de noticias", emoji: "📺" },
  { id: 20037, tr: "Yarışma zili", en: "Game show buzzer", de: "Quizshow-Buzzer", es: "Pulsador de concurso", emoji: "🔔" },
  { id: 20038, tr: "Yemek yarışması", en: "Cooking contest", de: "Kochwettbewerb", es: "Concurso de cocina", emoji: "🍳" },
  { id: 20039, tr: "Dans yarışması", en: "Dance contest", de: "Tanzwettbewerb", es: "Concurso de baile", emoji: "🪩" },
  { id: 20040, tr: "Çatıdaki kahraman", en: "Hero on a rooftop", de: "Held auf dem Dach", es: "Héroe en el tejado", emoji: "🌃" },
];

const SEASON_SCENES: WordEntry[] = [
  { id: 21001, tr: "Kar yağışı", en: "Snowfall", de: "Schneefall", es: "Nevada", emoji: "☃️" },
  { id: 21002, tr: "Kartopu", en: "Snowball", de: "Schneeball", es: "Bola de nieve", emoji: "❄️" },
  { id: 21003, tr: "Kızak", en: "Sled", de: "Schlitten", es: "Trineo", emoji: "🛷" },
  { id: 21004, tr: "Eldiven", en: "Mittens", de: "Fäustlinge", es: "Manoplas", emoji: "🧤" },
  { id: 21005, tr: "Atkı", en: "Scarf", de: "Schal", es: "Bufanda", emoji: "🧣" },
  { id: 21006, tr: "Bere", en: "Beanie", de: "Mütze", es: "Gorro", emoji: "🧢" },
  { id: 21007, tr: "Sıcak çikolata", en: "Hot chocolate", de: "Heiße Schokolade", es: "Chocolate caliente", emoji: "☕" },
  { id: 21008, tr: "Şömine", en: "Fireplace", de: "Kamin", es: "Chimenea", emoji: "🔥" },
  { id: 21009, tr: "Ağaç süsü", en: "Ornament", de: "Christbaumkugel", es: "Adorno navideño", emoji: "🎄" },
  { id: 21010, tr: "Zencefilli kurabiye", en: "Gingerbread man", de: "Lebkuchenmann", es: "Galleta de jengibre", emoji: "🍪" },
  { id: 21011, tr: "Şeker baston", en: "Candy cane", de: "Zuckerstange", es: "Bastón de caramelo", emoji: "🍬" },
  { id: 21012, tr: "Yılbaşı çorabı", en: "Christmas stocking", de: "Nikolausstiefel", es: "Calcetín navideño", emoji: "🧦" },
  { id: 21013, tr: "Ren geyiği", en: "Reindeer", de: "Rentier", es: "Reno", emoji: "🦌" },
  { id: 21014, tr: "Kar küresi", en: "Snow globe", de: "Schneekugel", es: "Bola de cristal con nieve", emoji: "🔮" },
  { id: 21015, tr: "Buz sarkıtı", en: "Icicle", de: "Eiszapfen", es: "Carámbano", emoji: "🧊" },
  { id: 21016, tr: "Buz pateni", en: "Ice skates", de: "Schlittschuhe", es: "Patines de hielo", emoji: "⛸️" },
  { id: 21017, tr: "Snowboard", en: "Snowboard", de: "Snowboard", es: "Snowboard", emoji: "🏂" },
  { id: 21018, tr: "Dağ evi", en: "Log cabin", de: "Blockhütte", es: "Cabaña de madera", emoji: "🛖" },
  { id: 21019, tr: "Kar tanesi", en: "Snowflake", de: "Schneeflocke", es: "Copo de nieve", emoji: "🌨️" },
  { id: 21020, tr: "Yün kazak", en: "Woolly sweater", de: "Wollpullover", es: "Jersey de lana", emoji: "🧶" },
  { id: 21021, tr: "Termos", en: "Thermos", de: "Thermoskanne", es: "Termo", emoji: "🫖" },
  { id: 21022, tr: "Sıcak çorba", en: "Hot soup", de: "Heiße Suppe", es: "Sopa caliente", emoji: "🍲" },
  { id: 21023, tr: "Mandalina", en: "Tangerine", de: "Mandarine", es: "Mandarina", emoji: "🍊" },
  { id: 21024, tr: "Közde kestane", en: "Roasted chestnuts", de: "Maronen", es: "Castañas asadas", emoji: "🌰" },
  { id: 21025, tr: "Yılbaşı saati", en: "New Year clock", de: "Silvesteruhr", es: "Reloj de Nochevieja", emoji: "🕛" },
  { id: 21026, tr: "Karlı pencere", en: "Snowy window", de: "Verschneites Fenster", es: "Ventana nevada", emoji: "🪟" },
  { id: 21027, tr: "Kutup ayısı", en: "Polar bear", de: "Eisbär", es: "Oso polar", emoji: "🐻‍❄️" },
  { id: 21028, tr: "Penguen", en: "Penguin", de: "Pinguin", es: "Pingüino", emoji: "🐧" },
  { id: 21029, tr: "Noel meleği", en: "Christmas angel", de: "Weihnachtsengel", es: "Ángel de Navidad", emoji: "👼" },
  { id: 21030, tr: "Ağaç tepesi yıldızı", en: "Tree-top star", de: "Weihnachtsstern", es: "Estrella del árbol", emoji: "🌟" },
  { id: 21031, tr: "Kapı çelengi", en: "Door wreath", de: "Türkranz", es: "Corona de puerta", emoji: "🎍" },
  { id: 21032, tr: "Advent takvimi", en: "Advent calendar", de: "Adventskalender", es: "Calendario de adviento", emoji: "📅" },
  { id: 21033, tr: "Kurabiye pişirmek", en: "Baking cookies", de: "Plätzchen backen", es: "Hornear galletas", emoji: "🍪" },
  { id: 21034, tr: "Karlı orman", en: "Snowy forest", de: "Verschneiter Wald", es: "Bosque nevado", emoji: "🌲" },
  { id: 21035, tr: "Kar küreği", en: "Snow shovel", de: "Schneeschaufel", es: "Pala de nieve", emoji: "⛏️" },
  { id: 21036, tr: "İglo", en: "Igloo", de: "Iglu", es: "Iglú", emoji: "🏔️" },
  { id: 21037, tr: "Noel cücesi", en: "Elf", de: "Wichtel", es: "Elfo", emoji: "🧝" },
  { id: 21038, tr: "Şişme mont", en: "Puffy jacket", de: "Daunenjacke", es: "Plumífero", emoji: "🧥" },
  { id: 21039, tr: "Kar botu", en: "Snow boots", de: "Winterstiefel", es: "Botas de nieve", emoji: "🥾" },
  { id: 21040, tr: "Termometre", en: "Thermometer", de: "Thermometer", es: "Termómetro", emoji: "🌡️" },
];

/** Premium theme ids, kept apart from the free themes so "Mixed" and the daily word stay unchanged. */
const PREMIUM_THEMES = {
  romance: ROMANCE_SCENES,
  twist: TWIST_SCENES,
  screen: SCREEN_SCENES,
  season: SEASON_SCENES,
};

const THEMES: Record<FreeTheme, WordEntry[]> = {
  home: HOME_SCENES,
  date: DATE_SCENES,
  travel: TRAVEL_SCENES,
  food: FOOD_SCENES,
  pets: PETS_SCENES,
  everyday: EVERYDAY_SCENES,
  love: LOVE_SCENES,
  special: SPECIAL_SCENES,
};

/** Free themes only: "Mixed" and the daily word never contain Premium packs. */
const EVERY_WORD: WordEntry[] = Object.values(THEMES).flat();
const ALL_THEMES: Record<string, WordEntry[]> = { ...THEMES, ...PREMIUM_THEMES };
const LOOKUP_WORDS: WordEntry[] = Object.values(ALL_THEMES).flat();

function wordsOf(category: WordCategory | string): WordEntry[] {
  const id = normalizeCategory(category);
  return ALL_THEMES[id] || EVERY_WORD; // "mixed" and "custom" (words come from the room, not here)
}

/** The theme a word belongs to (any language). */
function themeOf(word: string): WordEntry[] | null {
  const needle = word.trim().toLocaleLowerCase("tr");
  for (const list of Object.values(ALL_THEMES)) {
    if (list.some((entry) => [entry.tr, entry.en, entry.de, entry.es].some((value) => value.toLocaleLowerCase("tr") === needle))) return list;
  }
  return null;
}

// Track used words to avoid repetition within a session / server process.
const usedWordIds = new Set<number>();

export interface PickedWord {
  id: number;
  word: string;
  emoji: string;
  category: WordCategory;
}

function localized(entry: WordEntry, locale: Locale): string {
  return entry[locale] || entry.en;
}

export function pickWord(category: WordCategory | string, locale: Locale): PickedWord {
  const id = normalizeCategory(category);
  const words = wordsOf(id);
  let available = words.filter((w) => !usedWordIds.has(w.id));
  if (available.length === 0) {
    words.forEach((w) => usedWordIds.delete(w.id));
    available = words;
  }
  const entry = available[Math.floor(Math.random() * available.length)];
  usedWordIds.add(entry.id);
  return { id: entry.id, word: localized(entry, locale), emoji: entry.emoji, category: id };
}

export function getRandomWord(category: WordCategory | string, locale: Locale): string {
  return pickWord(category, locale).word;
}

export function getRandomWordFromFreeCategories(locale: Locale): string {
  return getRandomWord("mixed", locale);
}

/**
 * The daily word changes at 08:00 UTC: midnight on the US west coast, 3 am on the east
 * coast and the morning in Europe, so it never flips during a US or EU evening.
 * Same moment everywhere, so phone, server and leaderboard always agree.
 */
export const DAILY_RESET_UTC_HOUR = 8;
const RESET_MS = DAILY_RESET_UTC_HOUR * 3_600_000;

/** The game day ("YYYY-MM-DD") a moment belongs to. */
export function dailyKey(now = new Date()): string {
  return new Date(now.getTime() - RESET_MS).toISOString().slice(0, 10);
}

export function getDailyWord(locale: Locale, now = new Date()): { word: string; category: WordCategory; emoji: string } {
  const seed = Number(dailyKey(now).replaceAll("-", ""));
  const word = EVERY_WORD[seed % EVERY_WORD.length];
  return { word: localized(word, locale), category: "mixed", emoji: word.emoji };
}

/** Milliseconds until the daily word changes. */
export function msUntilNextDailyWord(now = new Date()): number {
  const shifted = new Date(now.getTime() - RESET_MS);
  const next = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + 1) + RESET_MS;
  return Math.max(0, next - now.getTime());
}

/** Finds the reference emoji for a word in any language ("" if unknown). */
export function findWordEmoji(word: string): string {
  const needle = word.trim().toLocaleLowerCase("tr");
  if (!needle) return "";
  const hit = LOOKUP_WORDS.find((entry) =>
    [entry.tr, entry.en, entry.de, entry.es].some((value) => value.toLocaleLowerCase("tr") === needle),
  );
  return hit?.emoji || "";
}

export function getAllWords(): WordEntry[] {
  return EVERY_WORD;
}

export function getTotalWordCount(): number {
  return EVERY_WORD.length;
}

export function getCategoryWordCount(category: WordCategory | string): number {
  return wordsOf(category).length;
}

/** A few well-known words of a theme, to show what it holds ("Dog, Cat, Bird"). */
export function getCategorySamples(category: WordCategory | string, locale: Locale, count = 3): string[] {
  return wordsOf(category).slice(0, count).map((entry) => localized(entry, locale));
}

export function resetUsedWords(): void {
  usedWordIds.clear();
}

/**
 * Words that look alike when drawn. They never appear together as guess options, so a good
 * drawing of "Kiss" is not lost to "Lips", or "Moon" to "Full moon".
 */
const LOOK_ALIKE: number[][] = [
  // at home
  [10001, 10002], // bed, snoring
  [10006, 10007], // door, window
  [10003, 10008], // tv, mirror
  [10004, 10018], // sofa, chair
  [10010, 10011], // toilet, toilet paper
  [10013, 10014], // shower, bathtub
  // date night
  [11002, 11016], // candle, lipstick
  [11004, 11005], // coffee, milkshake
  [11009, 11010], // ferris wheel, roller coaster
  [11014, 11021], // sunset, moon
  [11017, 11018], // dress, tie
  // travel
  [12001, 12015], // suitcase, backpack
  [12007, 12011], // beach umbrella, palm tree
  [12009, 12018], // ship, life ring
  [12013, 12016], // mountain, skis
  [12008, 12021], // sunglasses, sun
  // kitchen
  [13006, 13007], // egg, frying pan
  [13011, 13019], // strawberry, cherries
  [13014, 13015], // cookie, pancakes
  [13016, 13021], // bagel, donut
  // pets
  [14001, 14013, 14015], // cat, ball of yarn, paw print
  [14002, 14010, 14014, 14015], // dog, bone, tennis ball, paw print
  [14003, 14012], // fish, fish tank
  [14004, 14005], // bird, parrot
  [14006, 14009], // hamster, mouse
  // everyday
  [15001, 15002], // car, bus
  [15005, 15006, 15008], // rain, cloud, lightning
  // love
  [16001, 16002, 16008, 16017], // heart, broken heart, cupid's arrow, heart balloon
  [16005, 16012], // rose, bouquet
  [16009, 16010, 16011], // wedding dress, groom, wedding cake
  // special days
  [17003, 17016], // gift, bow
  [17004, 17006], // confetti, fireworks
  [17005, 17017], // party hat, top hat
  [17007, 17008], // santa, christmas tree
  [17009, 17010], // pumpkin, ghost
  [17013, 17014], // trophy, medal
];

function entryOf(word: string): WordEntry | undefined {
  const needle = word.trim().toLocaleLowerCase("tr");
  return LOOKUP_WORDS.find((entry) => [entry.tr, entry.en, entry.de, entry.es].some((value) => value.toLocaleLowerCase("tr") === needle));
}

/** Ids that must not be offered next to this word (itself and its look-alikes). */
export function lookAlikeIds(id: number): Set<number> {
  const ids = new Set<number>([id]);
  for (const group of LOOK_ALIKE) if (group.includes(id)) group.forEach((other) => ids.add(other));
  return ids;
}

// Little words that don't make two answers look alike.
const FILLER = new Set(["the", "and", "for", "with", "der", "die", "das", "den", "dem", "des", "mit", "und", "ein", "eine", "auf", "von", "los", "las", "del", "con", "por", "para", "una", "uno", "bir", "ile"]);
function keyWords(value: string): Set<string> {
  return new Set(value.toLocaleLowerCase("tr").split(/[\s\-'’,.!?%]+/).filter((part) => part.length >= 3 && !FILLER.has(part)));
}

/**
 * Wrong-but-plausible answers from the word's own theme, for the drawer's guess buttons:
 * never a look-alike, and never an answer that shares a word with it ("Latte heart" /
 * "Broken heart"), so the right one can be picked at a glance.
 */
export function getDistractors(word: string, category: WordCategory | string, locale: Locale, count = 3): string[] {
  const entry = entryOf(word);
  const banned = entry ? lookAlikeIds(entry.id) : new Set<number>();
  const pool = (themeOf(word) || wordsOf(category)).filter((candidate) => !banned.has(candidate.id)).map((candidate) => localized(candidate, locale));
  const others = pool.filter((value) => value.toLocaleLowerCase("tr") !== word.toLocaleLowerCase("tr"));
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const mine = keyWords(word);
  const distinct = others.filter((value) => !Array.from(keyWords(value)).some((part) => mine.has(part)));
  const rest = others.filter((value) => !distinct.includes(value));
  return [...distinct, ...rest].slice(0, count);
}

/** The theme a word belongs to, e.g. "home" (null for unknown words). */
export function themeIdOf(word: string): WordCategory | null {
  const list = themeOf(word);
  if (!list) return null;
  const found = (Object.entries(ALL_THEMES) as Array<[WordCategory, WordEntry[]]>).find(([, words]) => words === list);
  return found ? found[0] : null;
}
