// Poses of the round figure: only the hands move. Each side is { x, y, variant, rot, front }: the middle of the hand in the picture (x is
// negative on the left), the kind of hand, a turn in degrees and front: true to draw the hand over the head (a hand on the head or at the face).
// A side that is left out hangs down as when standing. Variants: fist, thumbsUp, thumbsDown, flat (anything else is a plain ball). Peace, shush and point up were dropped (no fingers).
// These come in addition to the old arm poses (stand, hold, cheer, fist, point, clap, rest, shrug, hips) of avatarBody.js.
export const ROUND_POSES = {
  thumbsUp: { right: { x: 62, y: 72, variant: "thumbsUp", rot: 0, front: true } },
  wave: { right: { x: 84, y: -4, variant: "open", rot: -12, front: true } },
  salute: { right: { x: 36, y: -8, variant: "flat", rot: -4, front: true } },
  handsOnHead: { left: { x: -62, y: -50, variant: "open", rot: -25, front: true }, right: { x: 62, y: -50, variant: "open", rot: 25, front: true } },
  handOnForehead: { right: { x: 10, y: -16, variant: "open", rot: -35, front: true } },
  armsWide: { left: { x: -84, y: 76, variant: "open", rot: -20 }, right: { x: 84, y: 76, variant: "open", rot: 20 } },
  flex: { left: { x: -72, y: 58, variant: "fist", rot: 0 }, right: { x: 72, y: 58, variant: "fist", rot: 0 } },
  earCup: { right: { x: 70, y: 6, variant: "open", rot: -15, front: true } },
  followThrough: { right: { x: 60, y: -74, variant: "open", rot: 30 } },
  crown: { left: { x: -32, y: -96, variant: "open", rot: -30, front: true }, right: { x: 32, y: -96, variant: "open", rot: 30, front: true } },
  pointingAtYou: { right: { x: 22, y: 66, variant: "fist", rot: 0, front: true } },
  handsOnCheeks: { left: { x: -42, y: 46, variant: "fist", rot: 0, front: true }, right: { x: 42, y: 46, variant: "fist", rot: 0, front: true } },
  calmDown: { left: { x: -62, y: 100, variant: "flat", rot: 0 }, right: { x: 62, y: 100, variant: "flat", rot: 0 } },
  thumbsDown: { right: { x: 62, y: 72, variant: "thumbsDown", rot: 0, front: true } },
  coverMouth: { right: { x: 8, y: 46, variant: "fist", rot: 0, front: true } },
  facepalm: { right: { x: 0, y: 14, variant: "fist", rot: 0, front: true } },
  contest: { left: { x: -58, y: -88, variant: "open", rot: -15, front: true }, right: { x: 58, y: -88, variant: "open", rot: 15, front: true } },
  whistle: { right: { x: 80, y: -24, variant: "fist", rot: 0, front: true } },
  knocked: { left: { x: -100, y: 20, variant: "open", rot: -40 }, right: { x: 100, y: 20, variant: "open", rot: 40 } },
  reach: { left: { x: -88, y: -14, variant: "open", rot: -30 }, right: { x: 88, y: -14, variant: "open", rot: 30 } },
  headScratch: { right: { x: 44, y: -66, variant: "fist", rot: 0, front: true } },
};
