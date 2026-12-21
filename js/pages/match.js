import { defaultOptionCards, EXTRA_CARD_SLOTS } from "../../data/player/optionCards.js";

const optionForm = document.getElementById("option-form");
const defaultCardList = document.getElementById("default-card-list");
const extraCardList = document.getElementById("extra-card-list");
const selectedOption = document.getElementById("selected-option");

// Returns a card: a radio button inside a label, so only one can be chosen.
function createOptionCard(name, description, isPlaceholder) {
  const card = document.createElement("label");
  card.className = "option-card";

  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "option";
  radio.value = name;
  radio.className = "option-card__input";
  radio.disabled = isPlaceholder;

  const body = document.createElement("span");
  body.className = "option-card__body";

  const cardName = document.createElement("span");
  cardName.className = "option-card__name";
  cardName.textContent = name;

  const cardDescription = document.createElement("span");
  cardDescription.className = "option-card__description";
  cardDescription.textContent = description;

  body.append(cardName, cardDescription);
  card.append(radio, body);

  if (isPlaceholder) {
    card.classList.add("option-card--placeholder");
  }

  return card;
}

// Draws the default cards and the empty extra card slots.
function renderCards() {
  for (const card of defaultOptionCards) {
    defaultCardList.append(createOptionCard(card.name, card.description, false));
  }

  for (let number = 1; number <= EXTRA_CARD_SLOTS; number++) {
    extraCardList.append(
      createOptionCard("Extra card " + number, "Empty slot", true),
    );
  }
}

// Shows which option is chosen.
optionForm.addEventListener("change", function (event) {
  selectedOption.textContent = "Selected: " + event.target.value;
});

renderCards();
