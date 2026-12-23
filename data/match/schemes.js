// Defensive schemes. The coach picks one for the team at the start of a game and between quarters (see coach.js); there are no
// calls inside a possession (match.md). First guesses, to tune in the harness. A scheme changes a few numbers of the defense:
//   gapScale      multiplies how deep off-ball defenders stand in the gap (0 = tight on their men, no gap)
//   sagBelow      a defender sags off a man on the three-point line with a three-point rating below this (0 = never sags)
//   helpReachScale  multiplies how far a defender can come from to help on a drive
//   helpTriggerFeet help is called when a drive step leaves the handler this many feet clear (overrides helpConfig.js)
//   cardFeetScale multiplies the separation the handler's isolation, post and pick and roll cards give him
//   turnoverScale multiplies the handler's chance of losing the ball
//   offBallOpenFeet  feet added to how open the handler's teammates are (defenders leave them to pressure the ball)
//   pnr           on a pick and roll: "standard" (the defenders never switch), "read" (they switch when it lowers what the two matchups are worth,
//                 as well as their defensiveIQ lets them see) or "switch" (the handler's and the screener's defenders always swap men)
//   postDouble    on a low post: "never", "read" (they double when it lowers what the offense gets, as well as the defensiveIQ of the two defenders
//                 lets them see) or "always"
//   press         the press on an inbound (see inboundConfig.js): "retreat" (default), "ball", "deny" or "full"
//   pnrHandlerFeet, pnrRollerFeet  feet added to the handler's and the screener's separation on a pick and roll
import { SAG_THREE_POINT_BELOW } from "./defenseConfig.js";
import { HELP_TRIGGER_SEPARATION_FEET } from "./helpConfig.js";

export const defaultSchemeId = "standard";

export const schemes = {
  standard: {
    label: "Man to man",
    gapScale: 1, sagBelow: SAG_THREE_POINT_BELOW, helpReachScale: 1, helpTriggerFeet: HELP_TRIGGER_SEPARATION_FEET, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "read", pnr: "read", pnrHandlerFeet: 0, pnrRollerFeet: 0,
  },
  tight: {
    label: "Stay home on shooters",
    gapScale: 0, sagBelow: 0, helpReachScale: 0.7, helpTriggerFeet: 3, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "never", pnr: "read", pnrHandlerFeet: 0, pnrRollerFeet: 0,
  },
  packed: {
    label: "Pack the paint",
    gapScale: 1.5, sagBelow: SAG_THREE_POINT_BELOW + 10, helpReachScale: 1.35, helpTriggerFeet: 1, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "read", pnr: "read", pnrHandlerFeet: 0, pnrRollerFeet: 0,
  },
  drop: {
    label: "Drop coverage",
    gapScale: 1, sagBelow: SAG_THREE_POINT_BELOW, helpReachScale: 1, helpTriggerFeet: HELP_TRIGGER_SEPARATION_FEET, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "never", pnr: "standard", pnrHandlerFeet: 1.2, pnrRollerFeet: -1.5,
  },
  hedge: {
    label: "Hedge and recover",
    gapScale: 1, sagBelow: SAG_THREE_POINT_BELOW, helpReachScale: 1, helpTriggerFeet: HELP_TRIGGER_SEPARATION_FEET, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "never", pnr: "standard", pnrHandlerFeet: -1.2, pnrRollerFeet: 1.5,
  },
  switch: {
    label: "Switch everything",
    gapScale: 1, sagBelow: SAG_THREE_POINT_BELOW, helpReachScale: 0.8, helpTriggerFeet: HELP_TRIGGER_SEPARATION_FEET, cardFeetScale: 1, turnoverScale: 1, offBallOpenFeet: 0,
    postDouble: "never", pnr: "switch", pnrHandlerFeet: -0.8, pnrRollerFeet: 0, press: "ball",
  },
  trap: {
    label: "Trap the ball",
    gapScale: 1, sagBelow: SAG_THREE_POINT_BELOW, helpReachScale: 1, helpTriggerFeet: HELP_TRIGGER_SEPARATION_FEET, cardFeetScale: 0.7, turnoverScale: 1.25, offBallOpenFeet: 2.2,
    postDouble: "always", pnr: "standard", pnrHandlerFeet: -1, pnrRollerFeet: 0.5, press: "deny",
  },
};

export const schemeIds = Object.keys(schemes);
