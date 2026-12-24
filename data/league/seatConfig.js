// The ways to play (Ola's design, docs/planned/league.md, staff seats). A save carries seat = { kind, teamIds, playerId }.
// teams says how many teams the seat controls ("one" or "many"), games says how the player's games are played by default.
export const SEATS = [
  { id: "coach", label: "Coach", teams: "one", games: "play", text: "You coach one team. You play its games (coach only, lock to a player or the whole team), set the lineup and the levers, and live with the GM and owner above you." },
  { id: "gm", label: "General manager", teams: "one", games: "sim", text: "You run one team's roster: draft, trades, free agents and contracts. The coach plays the games and you watch or simulate them." },
  { id: "owner", label: "Owner", teams: "one", games: "sim", text: "You own one team: money, ambition and patience, and you choose the GM. Games are simulated." },
  { id: "player", label: "Player", teams: "player", games: "lock", text: "You are one player. In games you lock to your own player; off the court you have the contract, free agency and development. Minutes are a request to the coach." },
  { id: "journalist", label: "Journalist", teams: "none", games: "sim", text: "You write for the world: a freelancer, or a journalist at one of the papers. You do not run a team; you follow the season and the stories. (What a journalist can do in the game is not built yet.)" },
  { id: "sandbox", label: "Sandbox (control all)", teams: "many", games: "play", text: "You control any set of teams and every seat on them. Everything you do not pick is run by the AI." },
];

// How a game is played when it comes up for the player (the full sim has speeds, see docs/planned/match.md).
export const SIM_SPEEDS = [
  { id: "watch", label: "Watch it progress" },
  { id: "fast", label: "As fast as possible" },
];
