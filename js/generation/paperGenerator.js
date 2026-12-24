import { createName } from "./nameGenerator.js";
import { randomBellAround, getRandomItem } from "../shared/utils.js";
import { PAPER_COUNT, JOURNALISTS_PER_PAPER, PAPER_TYPES, PAPER_PATTERNS, PAPER_NOUNS, PAPER_ADJECTIVES, PAPER_BASKETBALL_WORDS, JOURNALIST_SKILL } from "../../data/media/paperConfig.js";

// Newspapers and their journalists, made with the league (docs/planned/media.md). A paper has a type and three journalists; no home team.
// A journalist is a person like a commentator: a name from the name pools, an age, a skill at reading teams, a reputation.
// Names are made last, from the Math.random stream, so that nothing else in the league changes.

function shuffle(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makePaperName(pattern, noun) {
  return pattern
    .replace("{noun}", noun)
    .replace("{adjective}", getRandomItem(PAPER_ADJECTIVES))
    .replace("{basketball}", getRandomItem(PAPER_BASKETBALL_WORDS));
}

// Returns { papers, journalists, nextId }.
export function createPapers(teams, firstId, random = Math.random) {
  const types = shuffle(PAPER_TYPES, random).slice(0, PAPER_COUNT);
  const nouns = shuffle(PAPER_NOUNS, random);
  const patterns = shuffle(PAPER_PATTERNS, random);
  const papers = [];
  const journalists = [];
  const usedNames = new Set();
  let nextId = firstId;
  types.forEach(function (type, index) {
    let name = "";
    for (let attempt = 0; attempt < 20; attempt++) {
      name = makePaperName(patterns[(index + attempt * PAPER_COUNT) % patterns.length], nouns[(index * 7 + attempt) % nouns.length]);
      if (!usedNames.has(name)) {
        break;
      }
    }
    usedNames.add(name);
    const paper = { id: index + 1, name: name, type: type.id, journalistIds: [] };
    for (let n = 0; n < JOURNALISTS_PER_PAPER; n++) {
      const person = createName();
      const journalist = {
        id: nextId,
        firstName: person.firstName,
        lastName: person.lastName,
        region: person.region,
        age: randomBellAround(44, 9, 26, 68),
        paperId: paper.id,
        skill: randomBellAround(JOURNALIST_SKILL.average, JOURNALIST_SKILL.spread, JOURNALIST_SKILL.min, JOURNALIST_SKILL.max),
        reputation: 50,
        leads: 0,
        fixation: null,
      };
      nextId += 1;
      paper.journalistIds.push(journalist.id);
      journalists.push(journalist);
    }
    papers.push(paper);
  });
  return { papers: papers, journalists: journalists, nextId: nextId };
}
