// The look of a coach (Ola): the same head as a player's (js/generation/look.js, with no headwear, earrings, mouthguard or wristband) in one of several outfits.
// An outfit is picked from the coach's identity by these weights. Suits and trousers take a color from the lists; ties, polos and jackets take the team's jersey color.
export const OUTFIT_WEIGHTS = { suit: 4, suitOpen: 2, polo: 2, jacket: 2, vest: 1 };
export const OUTFIT_LABELS = { suit: "suit and tie", suitOpen: "suit, open collar", polo: "team polo", jacket: "team jacket", vest: "vest and tie" };
export const SUIT_COLORS = ["#262b3a", "#30343a", "#3d4452", "#503f33", "#1f3550", "#3a2f3f"];
export const PANTS_COLORS = ["#25272c", "#33363d", "#4a4036", "#2b3445"];
export const SHIRT_COLORS = ["#f4f4f1", "#f4f4f1", "#cfe0f2", "#e8dcc8"];
export const COACH_SHOE_COLOR = "#1a1a1a";
export const CLIPBOARD_CHANCE = 0.7;
// The coach's face in the game: frustrated this many possessions after one of his players fouls out, intense this many after he calls a timeout.
export const COACH_FRUSTRATED_POSSESSIONS = 6;
export const COACH_TIMEOUT_POSSESSIONS = 2;

// The commentators (Ola): two fixed people at the desk with headsets. They react to the last play (js/pages/sidelines.js).
// Commentators are made with the game (js/generation/commentatorGenerator.js): always in a suit, of one of these types, aged like this. COMMENTATORS is only
// the fallback for saves made before they existed.
export const COMMENTATOR_OUTFIT_WEIGHTS = { suit: 4, suitOpen: 3, vest: 2 };
export const COMMENTATOR_AGE = { average: 50, spread: 9, min: 32, max: 72 };
export const COMMENTATOR_COUNT = 2;
export const COMMENTATORS = [
  { id: "commentator-1", firstName: "Dale", lastName: "Hart", region: "United States", age: 56, outfit: "suitOpen", suit: "#5a2f3a", shirt: "#f4f4f1" },
  { id: "commentator-2", firstName: "Mina", lastName: "Okafor", region: "Nigeria", age: 41, outfit: "vest", suit: "#1f3550", shirt: "#cfe0f2" },
];

// The referees (Ola): three officials on the court (the lead at the baseline, the center on the far side, the trail behind the play), made with the game
// like the commentators (js/generation/refereeGenerator.js): a name, a region, an age and a gray shirt. Black trousers and shoes. REFEREES is only the
// fallback for saves made before they existed.
export const REFEREE_COUNT = 3;
export const REFEREE_AGE = { average: 46, spread: 8, min: 28, max: 64 };
export const REFEREE_SHIRT_COLORS = ["#9aa0a6", "#aeb3b8", "#8b9298"];
export const REFEREE_PANTS_COLOR = "#1d1d1d";
export const REFEREE_TRIM_COLOR = "#1d1d1d";
export const REFEREES = [
  { id: "referee-1", firstName: "Tom", lastName: "Bellamy", region: "United States", age: 52, outfit: "referee", shirt: "#9aa0a6" },
  { id: "referee-2", firstName: "Ana", lastName: "Ribeiro", region: "Brazil", age: 41, outfit: "referee", shirt: "#aeb3b8" },
  { id: "referee-3", firstName: "Joel", lastName: "Lindqvist", region: "Sweden", age: 47, outfit: "referee", shirt: "#8b9298" },
];
