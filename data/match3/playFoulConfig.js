// The fouls that are not shooting fouls, by spot (the chances of data/match/foulSpotsConfig.js, first guesses). Each is the chance
// at that spot before the fouler's contact scale for the cause (fouls/contact.js). `screen` (an illegal screen) is read after an off-ball screen.
//   charge   a drive that is stopped by the defender in front of the handler: the handler runs him over (an offensive foul)
//   boardsDefense, boardsOffense   fighting for a missed shot's rebound: a defender or an offensive man fouls
//   screen   an off-ball screen: the screener moves (an illegal screen, an offensive foul by him)
//   offBallHold   an off-ball cut or a move off a screen: the defender chasing him holds or bumps (the "hold" cause;)
//   handCheck   a dribbling action (a drive, an isolation, a post move or a face-up): the defender on the ball hand-checks or reaches
export const SPOT_FOUL_CHANCE = { charge: 0.06, boardsDefense: 0.025, boardsOffense: 0.015, screen: 0.006, handCheck: 0.03, offBallHold: 0.01, pressBall: 0.01, pressDeny: 0.03, pressFull: 0.06 };
