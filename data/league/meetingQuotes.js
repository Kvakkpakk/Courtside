// What an owner says about a rule vote in the news (Ola, 24 Dec). The speaker is the owner on the winning side with the strongest reason; the reason (driver) sets the line.
// drivers: fans (the pool, the fans' wishes), team (what it does to his own team), standing (his team is doing fine as it is), money (the league's income).
// Slots: {value} the fan value (lowercase), {rule} the rule in short, {team} the nickname of his team. Short, and several to pick from so they do not wear out.
export const QUOTES = {
  passed: {
    fans: ["The fans asked for {value} and we have to give it to them.", "We are losing the fans. Doing nothing is the real risk.", "People want more {value}. This is how we get it.", "If the fans leave, there is no league. I vote for it."],
    team: ["It suits the {team}, and I will not pretend otherwise.", "Good for the league and good for my team. Easy vote.", "My roster is built for this. Let it come."],
    money: ["The fans are the income. {value} brings them back.", "Fewer fans, less money for everyone. We act."],
    standing: ["We have not got much to lose, so we vote to try something.", "Things are not working. Change it."],
  },
  failed: {
    fans: ["The fans want {value}, but this is not the way.", "A rule change will not give the fans what they want."],
    team: ["It would hurt the {team}, and I will not vote for that.", "I look after my own team first. This is bad for it.", "Fix the product, not the rules, and not at my team's cost."],
    money: ["Changing the rules again costs us more than it brings.", "No one has shown me the money in this."],
    standing: ["The {team} are doing fine under these rules. Why change them?", "We are at the top. Leave the rules alone.", "I am not in a hurry. Give it another season."],
  },
};
