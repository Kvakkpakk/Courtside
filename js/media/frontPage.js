import { PAPER_TYPES, FRONT_PAGE_STORIES, MIN_NEWSWORTHINESS, FIXATION_BOOST, LEAD_REPUTATION } from "../../data/media/paperConfig.js";
import { getStoryReach, getReadersFromReach, getAttentionShares, recordIssue, ensureFans } from "./fans.js";
import { HEADLINES, BLURBS } from "../../data/media/headlineBanks.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { chooseNickname } from "./nicknames.js";
import { pickVariant, fillSlots, hasOpenSlot } from "./text.js";
import { getTournamentEvents, getOffseasonEvents, getOffseasonPartEvents, getRiserEvent } from "./events.js";
import { getShortName } from "../shared/names.js";

// Front pages (docs/planned/media.md): after every tournament, the Cup and the offseason each paper prints a front page: a lead and a few smaller stories.
// All papers read the same events; each ranks them by what its type values, with its home team boosted and with the fixations of its journalists.
// The text comes from the banks in data/media/headlineBanks.js, in the paper's voice. Everything is seeded, so the same save gives the same pages.

const MAX_YEARS_KEPT = 4;

export function ensureMedia(save) {
  if (save.media === undefined) {
    save.media = { issues: [], used: {}, nicknames: [] };
  }
  return save.media;
}

function typeOf(paper) {
  return PAPER_TYPES.find(function (type) { return type.id === paper.type; });
}

// A player's name in a headline: the short name, or with the nickname (more often in the loud papers).
function formatWho(player, nickname, voice, random) {
  const short = getShortName(player);
  if (nickname === undefined) {
    return short;
  }
  const chance = voice === "tabloid" ? 0.8 : voice === "contrarian" ? 0.5 : 0.3;
  return random() < chance ? player.firstName.charAt(0) + '. "' + nickname + '" ' + player.lastName : short;
}

function getPerGame(save, number, playerId) {
  const entry = save.season.tournamentStats && save.season.tournamentStats["t" + number] ? save.season.tournamentStats["t" + number][playerId] : undefined;
  if (entry === undefined || entry.totals.games === 0) {
    return undefined;
  }
  const games = entry.totals.games;
  return { points: entry.totals.points / games, assists: entry.totals.assists / games, rebounds: (entry.totals.oreb + entry.totals.dreb) / games, steals: entry.totals.steals / games, blocks: entry.totals.blocks / games };
}

// A journalist who writes about someone often gets fixated on him or his team: a fixation lasts for a few issues. A negative sign (a hater) writes in the contrarian voice.
function updateFixations(save, events, random) {
  const journalists = save.journalists || [];
  for (const journalist of journalists) {
    const paper = save.papers.find(function (entry) { return entry.id === journalist.paperId; });
    if (journalist.fixation && journalist.fixation.left > 0) {
      journalist.fixation.left -= 1;
      continue;
    }
    journalist.fixation = null;
    if (random() < typeOf(paper).fixationChance && events.length > 0) {
      const event = events[Math.floor(random() * events.length)];
      const subject = event.playerId !== undefined && random() < 0.6 ? { kind: "player", id: event.playerId } : event.teamId !== null && event.teamId !== undefined ? { kind: "team", id: event.teamId } : null;
      if (subject) {
        journalist.fixation = { kind: subject.kind, id: subject.id, sign: random() < 0.35 ? -1 : 1, left: 2 };
      }
    }
  }
}

function fixationHit(journalist, event) {
  const fixation = journalist.fixation;
  if (!fixation) {
    return 0;
  }
  if (fixation.kind === "player" && event.playerId === fixation.id) {
    return fixation.sign;
  }
  if (fixation.kind === "team" && (event.teamId === fixation.id || event.opponentId === fixation.id)) {
    return fixation.sign;
  }
  return 0;
}

// The journalists coin nicknames for players in the news (once per player, in the order the papers are read), and the coining paper runs it as a story.
function coinNicknames(save, events, issueKey, number, random) {
  const media = ensureMedia(save);
  const taken = new Set(save.playerDatabase.filter(function (player) { return player.nickname; }).map(function (player) { return player.nickname.text.toLowerCase(); }));
  const extra = {};
  const candidates = events.filter(function (event) { return event.playerId !== undefined && ["star", "scoringNight", "leaderPoints", "leaderAssists", "leaderBoards", "leaderDefense", "topPick"].includes(event.type); });
  const papers = save.papers.slice().sort(function () { return random() - 0.5; });
  const done = new Set();
  for (const event of candidates) {
    if (done.has(event.playerId)) {
      continue;
    }
    const player = save.playerDatabase.find(function (entry) { return entry.id === event.playerId; });
    if (player.nickname) {
      continue;
    }
    for (const paper of papers) {
      const weight = typeOf(paper).weights.nickname === undefined ? 1 : typeOf(paper).weights.nickname;
      const quality = event.base;
      if (random() < 0.22 * weight * quality * 1.6) {
        const journalists = save.journalists.filter(function (entry) { return entry.paperId === paper.id; });
        const journalist = journalists[Math.floor(random() * journalists.length)];
        const nickname = chooseNickname(player, number === "offseason" ? undefined : getPerGame(save, number, player.id), taken, random);
        if (nickname === null) {
          break;
        }
        taken.add(nickname.text.toLowerCase());
        player.nickname = { text: nickname.text, kind: nickname.kind, paperId: paper.id, journalistId: journalist.id, year: save.year, issue: issueKey };
        media.nicknames.push({ playerId: player.id, text: nickname.text, paperId: paper.id, year: save.year });
        done.add(player.id);
        if (extra[paper.id] === undefined) {
          extra[paper.id] = [];
        }
        extra[paper.id].push({ type: "nickname", base: 0.4 + event.base * 0.3, teamId: event.teamId, playerId: player.id, slots: Object.assign({}, event.slots, { nick: nickname.text }) });
        break;
      }
    }
  }
  return extra;
}

// Builds the front page of one paper from the events (and its own extra events).
function buildPage(save, paper, events, issueKey, random) {
  const media = ensureMedia(save);
  const shares = getAttentionShares(save);
  const type = typeOf(paper);
  const journalists = save.journalists.filter(function (entry) { return entry.paperId === paper.id; });
  const scored = events.map(function (event, index) {
    let best = null;
    for (const journalist of journalists) {
      const hit = fixationHit(journalist, event);
      const score = event.base * (type.weights[event.type] === undefined ? 1 : type.weights[event.type]) * (hit > 0 ? FIXATION_BOOST : hit < 0 ? FIXATION_BOOST : 1) * (0.9 + 0.2 * random());
      if (best === null || score > best.score) {
        best = { score: score, journalist: journalist, hit: hit };
      }
    }
    return { event: event, score: best.score, journalist: best.journalist, hit: best.hit, index: index };
  }).filter(function (entry) { return entry.event.base >= MIN_NEWSWORTHINESS; }).sort(function (a, b) { return b.score - a.score; });

  const stories = [];
  const seenSubjects = new Map();
  for (const entry of scored) {
    if (stories.length >= FRONT_PAGE_STORIES + 1) {
      break;
    }
    const subject = entry.event.playerId !== undefined ? "p" + entry.event.playerId : "t" + entry.event.teamId;
    if ((seenSubjects.get(subject) || 0) >= (subject.startsWith("p") ? 1 : 2) && entry.event.type !== "nickname") {
      continue;
    }
    seenSubjects.set(subject, (seenSubjects.get(subject) || 0) + 1);
    const event = entry.event;
    const voice = entry.hit < 0 ? "contrarian" : type.voice;
    const slots = Object.assign({}, event.slots);
    if (event.playerId !== undefined) {
      const player = save.playerDatabase.find(function (item) { return item.id === event.playerId; });
      if (player && player.nickname) {
        slots.who = formatWho(player, player.nickname.text, voice, random);
        slots.nick = slots.nick || player.nickname.text;
      }
    }
    const bank = (HEADLINES[event.type] || {})[voice];
    if (bank === undefined) {
      continue;
    }
    const headline = pickVariant(bank, slots, random, media.used, "h|" + paper.id + "|" + event.type + "|" + voice);
    if (headline === null) {
      continue;
    }
    const blurb = pickVariant(BLURBS[event.type] || [], slots, random, media.used, "b|" + paper.id + "|" + event.type);
    const reach = getStoryReach(save, paper, event, shares);
    stories.push({ reach: reach, readers: getReadersFromReach(ensureFans(save), reach), type: event.type, headline: headline, blurb: blurb === null ? "" : blurb, journalistId: entry.journalist.id, playerId: event.playerId === undefined ? null : event.playerId, teamId: event.teamId === undefined ? null : event.teamId, lead: stories.length === 0 });
  }
  if (stories.length > 0) {
    const lead = save.journalists.find(function (entry) { return entry.id === stories[0].journalistId; });
    lead.reputation = Math.min(100, lead.reputation + LEAD_REPUTATION);
    lead.leads += 1;
  }
  return { paperId: paper.id, stories: stories };
}

// Publishes an issue: kind "tournament" (number 1 to 4), "cup", or "offseason" (with the report of the offseason). Returns the issue.
export function publishIssue(save, kind, options = {}) {
  if (!save.papers || !save.journalists) {
    return null;
  }
  const media = ensureMedia(save);
  const number = kind === "tournament" ? options.number : kind;
  const issueKey = save.year + "|" + number;
  const random = createSeededRandom(hashText("news|" + issueKey));
  let events = [];
  let label = "";
  if (kind === "draftWatch" || kind === "extra") {
    events = getOffseasonPartEvents(save, options.report, kind);
    if (events.length === 0) {
      return null;
    }
    label = "Year " + (save.year - 1) + (kind === "draftWatch" ? ", before the draft" : ", extra, extra");
  } else if (kind === "offseason") {
    events = getOffseasonEvents(save, options.report);
    label = "Year " + (save.year - 1) + ", the draft";
  } else {
    events = getTournamentEvents(save, number);
    label = "Year " + save.year + ", " + (kind === "cup" ? "the Cup" : "tournament " + number);
    const riser = options.riser ? getRiserEvent(save, options.riser) : null;
    if (riser) {
      events.push(riser);
    }
  }
  updateFixations(save, events, random);
  const extra = coinNicknames(save, events, issueKey, number, random);
  const pages = save.papers.map(function (paper) {
    return buildPage(save, paper, events.concat(extra[paper.id] || []), issueKey, random);
  });
  const issue = { year: save.year, kind: kind, number: kind === "tournament" ? number : null, label: label, pages: pages };
  recordIssue(save, issue);
  media.issues.push(issue);
  const oldest = save.year - MAX_YEARS_KEPT;
  media.issues = media.issues.filter(function (entry) { return entry.year > oldest; });
  return issue;
}
