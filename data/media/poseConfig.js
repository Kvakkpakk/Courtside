// The pose database (Ola): every portrait on a player card or a front page is a pose from here. Tuning and content only; the code is js/media/poses.js.
// A single pose: { id, moods, expression, arms, prop, framing, who }.
//   moods: which mood of the story it fits. expression: a key of EXPRESSION_PARTS. arms: "stand", "hold" or one of the arm poses of avatarBody.js.
//   prop: "trophy" for the hands (hold only). framing: "full" or "bust" (head to waist). who: "player", "coach" or "both".
// A group pose (layout): { id, count, moods, slots: [{ role, x, y, width, front }] } in a 400 x 300 picture. Roles: "star" (the most impactful player),
//   "second" (the next), "third", "coach", "player" (any). A slot with front: false is drawn first (behind the others).
export const MOODS = ["triumph", "joy", "pride", "neutral", "grim", "anger", "shock", "doubt"];

export const POSES = [
  { id: "stand-calm", moods: ["neutral"], expression: "neutral", arms: "stand", framing: "full", who: "both" },
  { id: "stand-set", moods: ["neutral", "pride"], expression: "intense", arms: "stand", framing: "full", who: "both" },
  { id: "stand-smug", moods: ["pride", "joy"], expression: "smug", arms: "stand", framing: "full", who: "both" },
  { id: "stand-cold", moods: ["grim", "doubt"], expression: "cold", arms: "stand", framing: "full", who: "both" },
  { id: "stand-hurt", moods: ["grim"], expression: "hurt", arms: "stand", framing: "full", who: "player" },
  { id: "hold-smug", moods: ["pride", "neutral"], expression: "smug", arms: "hold", framing: "full", who: "player" },
  { id: "hold-intense", moods: ["neutral", "pride"], expression: "intense", arms: "hold", framing: "full", who: "player" },
  { id: "hold-laugh", moods: ["joy"], expression: "laughing", arms: "hold", framing: "full", who: "player" },
  { id: "trophy-laugh", moods: ["triumph"], expression: "laughing", arms: "hold", prop: "trophy", framing: "full", who: "player" },
  { id: "trophy-celebrate", moods: ["triumph"], expression: "celebrating", arms: "hold", prop: "trophy", framing: "full", who: "player" },
  { id: "cheer-celebrate", moods: ["triumph", "joy"], expression: "celebrating", arms: "cheer", framing: "full", who: "both" },
  { id: "cheer-laugh", moods: ["triumph", "joy"], expression: "laughing", arms: "cheer", framing: "full", who: "both" },
  { id: "fist-intense", moods: ["triumph", "pride"], expression: "intense", arms: "fist", framing: "full", who: "both" },
  { id: "fist-celebrate", moods: ["triumph", "joy"], expression: "celebrating", arms: "fist", framing: "full", who: "both" },
  { id: "hips-smug", moods: ["pride", "joy"], expression: "smug", arms: "hips", framing: "full", who: "both" },
  { id: "hips-intense", moods: ["pride", "neutral"], expression: "intense", arms: "hips", framing: "full", who: "both" },
  { id: "hips-gassed", moods: ["grim"], expression: "gassed", arms: "hips", framing: "full", who: "player" },
  { id: "crossed-intense", moods: ["pride", "neutral", "anger"], expression: "intense", arms: "crossed", framing: "full", who: "both" },
  { id: "crossed-cold", moods: ["doubt", "grim"], expression: "cold", arms: "crossed", framing: "full", who: "both" },
  { id: "crossed-smug", moods: ["pride"], expression: "smug", arms: "crossed", framing: "full", who: "both" },
  { id: "crossed-angry", moods: ["anger"], expression: "angry", arms: "crossed", framing: "full", who: "both" },
  { id: "point-intense", moods: ["pride", "anger"], expression: "intense", arms: "point", framing: "full", who: "both" },
  { id: "point-laugh", moods: ["joy"], expression: "laughing", arms: "point", framing: "full", who: "both" },
  { id: "clap-celebrate", moods: ["joy", "triumph"], expression: "celebrating", arms: "clap", framing: "full", who: "both" },
  { id: "clap-angry", moods: ["anger"], expression: "angry", arms: "clap", framing: "full", who: "both" },
  { id: "shrug-disbelief", moods: ["doubt", "shock"], expression: "disbelief", arms: "shrug", framing: "full", who: "both" },
  { id: "shrug-frustrated", moods: ["anger", "doubt"], expression: "frustrated", arms: "shrug", framing: "full", who: "both" },
  { id: "fist-shocked", moods: ["shock"], expression: "shocked", arms: "fist", framing: "full", who: "both" },
  { id: "stand-shocked", moods: ["shock"], expression: "shocked", arms: "stand", framing: "full", who: "both" },
  { id: "stand-angry", moods: ["anger"], expression: "angry", arms: "stand", framing: "full", who: "both" },
  { id: "stand-frustrated", moods: ["grim", "anger"], expression: "frustrated", arms: "stand", framing: "full", who: "both" },
  { id: "bust-intense", moods: ["neutral", "pride"], expression: "intense", arms: "crossed", framing: "bust", who: "both" },
  { id: "bust-smug", moods: ["pride", "joy"], expression: "smug", arms: "hips", framing: "bust", who: "both" },
  { id: "bust-shock", moods: ["shock"], expression: "shocked", arms: "stand", framing: "bust", who: "both" },
  { id: "bust-grim", moods: ["grim", "doubt"], expression: "cold", arms: "stand", framing: "bust", who: "both" },
  { id: "bust-laugh", moods: ["joy", "triumph"], expression: "laughing", arms: "stand", framing: "bust", who: "both" },
];

export const LAYOUTS = [
  { id: "solo", count: 1, moods: MOODS, slots: [{ role: "star", x: 100, y: 0, width: 184, front: true }] },
  { id: "pair", count: 2, moods: MOODS, slots: [{ role: "star", x: 30, y: 0, width: 184, front: true }, { role: "second", x: 186, y: 0, width: 184, front: true }] },
  { id: "pair-coach", count: 2, moods: MOODS, slots: [{ role: "coach", x: 30, y: 0, width: 184, front: true }, { role: "star", x: 186, y: 0, width: 184, front: true }] },
  // Two stars and the coach between and behind them: the team is doing great.
  { id: "trio-coach-middle", count: 3, moods: MOODS, slots: [{ role: "coach", x: 108, y: 0, width: 184, front: false }, { role: "star", x: 0, y: 14, width: 170, front: true }, { role: "second", x: 230, y: 14, width: 170, front: true }] },
  { id: "trio-line", count: 3, moods: MOODS, slots: [{ role: "star", x: 0, y: 8, width: 160, front: true }, { role: "coach", x: 120, y: 0, width: 160, front: true }, { role: "second", x: 240, y: 8, width: 160, front: true }] },
  { id: "trio-players", count: 3, moods: MOODS, slots: [{ role: "third", x: 0, y: 14, width: 160, front: true }, { role: "star", x: 120, y: 0, width: 160, front: false }, { role: "second", x: 240, y: 14, width: 160, front: true }] },
];

// How a story type looks: its mood by outcome, and which layouts and who it shows. "side": "win" (the winning side's mood), "lose", "any".
export const STORY_PORTRAITS = {
  cupChampion: { mood: ["triumph"], subject: "team", prefer: ["trio-coach-middle", "trio-line", "pair-coach"] },
  champion: { mood: ["triumph", "joy"], subject: "team", prefer: ["trio-coach-middle", "trio-line", "pair-coach", "pair"] },
  cinderella: { mood: ["joy", "pride"], subject: "team", prefer: ["trio-line", "pair", "trio-players"] },
  flop: { mood: ["grim", "doubt", "anger"], subject: "team", prefer: ["pair-coach", "solo"] },
  winless: { mood: ["grim", "doubt"], subject: "team", prefer: ["pair-coach", "solo"] },
  upset: { mood: ["joy", "pride"], subject: "team", prefer: ["pair", "solo"] },
  blowout: { mood: ["pride", "neutral"], subject: "team", prefer: ["pair", "trio-players"] },
  thriller: { mood: ["shock", "joy", "doubt"], subject: "team", prefer: ["solo", "pair"] },
  retirement: { mood: ["pride", "neutral"], subject: "player", prefer: ["solo"] },
  topPick: { mood: ["pride", "joy"], subject: "player", prefer: ["solo"] },
  ownerBuys: { mood: ["neutral", "pride"], subject: "team", prefer: ["pair", "solo"] },
  leagueMeeting: { mood: ["neutral", "doubt"], subject: "team", prefer: ["solo"] },
  megaStar: { mood: ["pride", "triumph"], subject: "player", prefer: ["solo"] },
  fanCrisis: { mood: ["doubt", "shock"], subject: "team", prefer: ["solo"] },
  roughPlay: { mood: ["anger", "pride"], subject: "player", prefer: ["solo"] },
  ownerQuiet: { mood: ["neutral", "pride"], subject: "team", prefer: ["solo"] },
  boardShift: { mood: ["doubt", "shock"], subject: "team", prefer: ["solo"] },
  newCoach: { mood: ["pride", "neutral"], subject: "team", prefer: ["pair-coach", "solo"] },
  nickname: { mood: ["pride", "joy", "neutral"], subject: "player", prefer: ["solo"] },
  trade: { mood: ["neutral", "doubt"], subject: "player", prefer: ["solo"] },
};

// Player card: the pose follows how the player is doing (see js/media/poses.js getCardMood).
export const CARD_MOODS = { hot: "pride", cold: "grim", injured: "grim", maxed: "pride", default: "neutral" };
