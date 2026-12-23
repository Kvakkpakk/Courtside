// Player names (Ola): most views show the short form, "O. Grotnes"; the player card shows the full name, "Ola Grotnes".
export function getShortName(person) {
  return person.firstName.charAt(0) + ". " + person.lastName;
}

export function getFullName(person) {
  return person.firstName + " " + person.lastName;
}
