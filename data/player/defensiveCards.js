// Defensive cards (Ola, 24 Dec: 3 offensive cards and 3 defensive cards). A player carries up to DEFENSIVE_SLOTS of these in player.defLoadout, picked by how well his stats fit.
// stats: the fit, weights adding to 1 (same shape as data/player/playtypes.js). effect: what the card does at its top fit (scaled by the card's strength, 0 to 1).
// First guesses. Cards of the proposal in docs/planned/coaching.md not built yet: roamer, wall, post denier, switch defender.
export const DEFENSIVE_SLOTS = 3;
export const EMPTY_DEF_SLOT_CHANCES = [0, 0.2, 0.4];
export const defensiveCards = {
  rimAnchor: {
    label: "Rim anchor",
    abbreviation: "ANCH",
    text: "Protects the rim: more rim protection and more blocks.",
    stats: { rimProtection: 0.5, vertical: 0.2, height: 0.2, strength: 0.1 },
    effect: { rimProtection: 0.15, blockMultiplier: 0.25 },
  },
  closeoutArtist: {
    label: "Closeout artist",
    abbreviation: "CLOSE",
    text: "Runs at shooters and contests from closer on threes and mid-range shots.",
    stats: { perimeterDefense: 0.4, lateralQuickness: 0.3, speed: 0.3 },
    effect: { feet: 1.4, kinds: ["three", "mid"] },
  },
  ballHawk: {
    label: "Ball hawk",
    abbreviation: "HAWK",
    text: "Goes for the ball: more steals on the dribble and in the lanes, more reach-in fouls.",
    stats: { hands: 0.4, passingLanes: 0.3, speed: 0.15, lateralQuickness: 0.15 },
    effect: { stealMultiplier: 0.35, reachFoulMultiplier: 0.2 },
  },
  stopper: {
    label: "Stopper",
    abbreviation: "STOP",
    text: "Sticks to his man and contests every shot, and it wears him out.",
    stats: { perimeterDefense: 0.4, lateralQuickness: 0.25, strength: 0.15, defensiveIQ: 0.2 },
    effect: { feet: 1.0, kinds: ["three", "mid", "rim", "post"], drain: 0.15 },
  },
  glassCleaner: {
    label: "Glass cleaner",
    abbreviation: "GLASS",
    text: "Boxes out: wins more defensive rebounds.",
    stats: { defensiveRebounding: 0.6, strength: 0.2, height: 0.2 },
    effect: { reboundMultiplier: 0.3 },
  },
  screenNavigator: {
    label: "Screen navigator",
    abbreviation: "NAV",
    text: "Fights over screens: gets through them with less loss of ground.",
    stats: { screenNavigation: 0.6, lateralQuickness: 0.2, strength: 0.2 },
    effect: { navigation: 18 },
  },
};
export const defensiveCardIds = Object.keys(defensiveCards);

// New offensive cards where the offence was thin (mid-range, drawing contact, finishing at the rim without the ball). Their stats and bonuses are in playtypes.js and passiveBonuses.
