// The one counter for the ids of people: players, coaches, commentators, referees, journalists, staff (owners and GMs) and the owner pool share it, so no two
// people ever have the same id (relations, bonds and promises are keyed by id). Every place that makes a person takes its id from here.
const PERSON_LISTS = ["playerDatabase", "coaches", "commentators", "referees", "journalists", "staff", "ownerPool"];

export function getAllPeople(save) {
  const people = [];
  for (const name of PERSON_LISTS) {
    for (const person of save[name] || []) {
      people.push(person);
    }
  }
  return people;
}

// An id range that is made but not in any list yet (the draft class waits outside the lists until the draft) is held back in save.reservedIdsUpTo.
export function reserveIds(save, lastId) {
  save.reservedIdsUpTo = Math.max(save.reservedIdsUpTo || 0, lastId);
}

export function nextId(save) {
  let max = save.reservedIdsUpTo || 0;
  for (const person of getAllPeople(save)) {
    max = Math.max(max, person.id);
  }
  return max + 1;
}
