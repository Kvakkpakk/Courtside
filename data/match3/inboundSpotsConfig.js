// Where the ten stand for an inbound (flow/inbound.js). The attacker's frame: x sideways from the middle, y feet from the baseline of the basket he attacks (so his own
// baseline is at y = 94). The numbers are the old court view's (archive/match-v2/data/match/courtViewConfig.js, COURT_INBOUND_SPOTS, Ola's drawing: after a made basket the inbounder behind
// the baseline, the receivers at the free-throw line extended, a runner up the court; after a dead ball the inbounder on the sideline), now the engine's own. `mirror`:
// a sideline inbound goes in on the side where the ball went out (x flipped when the ball is on the left).
export const INBOUND_SPOTS = {
  baseline: { mirror: false, inbounder: { x: 0, y: 96.5 }, handler: { x: -9, y: 80 }, second: { x: 9, y: 80 }, runner: { x: 13, y: 54 }, others: [{ x: -17, y: 66 }, { x: 17, y: 66 }] },
  sideline: { mirror: true, inbounder: { x: 27.5, y: 62 }, handler: { x: 14, y: 54 }, second: { x: -5, y: 56 }, runner: { x: -9, y: 34 }, others: [{ x: -17, y: 64 }, { x: 4, y: 72 }] },
};
// The inbounder is the player (not the best handler) with the best passing less this share of his ball handling (a big who passes well): the old INBOUND_HANDLING_SHARE.
export const INBOUND_HANDLING_SHARE = 0.5;

// A sideline inbound is taken at the spot nearest where the ball went out (27 Dec; NBA): the inbounder's y follows the ball, between these (the formation keeps its shape and is held on the court).
export const SIDELINE_Y_MIN = 14;
export const SIDELINE_Y_MAX = 80;
export const COURT_Y_MIN = 4;
export const COURT_Y_MAX = 90;
