// Team identity: colors, cities and nicknames. Every save draws its own (see js/generation/teamIdentity.js).
// A team name follows the NBA convention: a place and a nickname ("Redmont Panthers"). Nicknames are plural
// nouns (Bulls, Hawks), mass nouns (Heat, Thunder, Magic) or compounds (Trail Blazers). Each nickname is tied to
// the color families it fits, so a team in purple and gold is likely to be the Mystics or the Jazz and not the Flames.

// Colors that teams use in sport. family groups shades (the nickname lists are tied to families), weight is how common
// the color is as a team color (relative), light marks a color that is only used as the second color or the away
// jersey (it can't carry white numbers), word is the one word used in a color nickname ("Purple Panthers").
export const TEAM_COLORS = [
  { id: "black", name: "Black", hex: "#1d1d1d", family: "black", weight: 5, word: "Black" },
  { id: "jet-black", name: "Jet black", hex: "#0b0b0d", family: "black", weight: 1, word: "Jet" },
  { id: "onyx", name: "Onyx", hex: "#26262b", family: "black", weight: 1, word: "Onyx" },
  { id: "midnight", name: "Midnight", hex: "#10131f", family: "black", weight: 1, word: "Midnight" },
  { id: "graphite", name: "Graphite", hex: "#383c43", family: "black", weight: 1, word: "Graphite" },
  { id: "charcoal", name: "Charcoal", hex: "#3b3f4a", family: "black", weight: 2, word: "Charcoal" },
  { id: "slate", name: "Slate", hex: "#4a5560", family: "black", weight: 1, word: "Slate" },
  { id: "grey", name: "Grey", hex: "#7a8590", family: "grey", weight: 2, word: "Grey" },
  { id: "steel", name: "Steel", hex: "#6b7b8c", family: "grey", weight: 1, word: "Steel" },
  { id: "gunmetal", name: "Gunmetal", hex: "#53585e", family: "grey", weight: 1, word: "Gunmetal" },
  { id: "ash", name: "Ash", hex: "#9aa0a6", family: "grey", weight: 1, word: "Ash" },
  { id: "pewter", name: "Pewter", hex: "#8e9196", family: "grey", weight: 1, word: "Pewter" },
  { id: "storm-grey", name: "Storm grey", hex: "#69727d", family: "grey", weight: 1, word: "Storm" },
  { id: "silver", name: "Silver", hex: "#a9b2bb", family: "silver", weight: 3, light: true, word: "Silver" },
  { id: "platinum", name: "Platinum", hex: "#c9cdd2", family: "silver", weight: 1, light: true, word: "Platinum" },
  { id: "chrome", name: "Chrome", hex: "#bcc3cc", family: "silver", weight: 1, light: true, word: "Chrome" },
  { id: "white", name: "White", hex: "#ffffff", family: "white", weight: 4, light: true, word: "White" },
  { id: "ivory", name: "Ivory", hex: "#f7f3e3", family: "white", weight: 1, light: true, word: "Ivory" },
  { id: "pearl", name: "Pearl", hex: "#f1eee9", family: "white", weight: 1, light: true, word: "Pearl" },
  { id: "snow", name: "Snow", hex: "#f6f9fc", family: "white", weight: 1, light: true, word: "Snow" },
  { id: "bone", name: "Bone", hex: "#e8e0d0", family: "white", weight: 1, light: true, word: "Bone" },
  { id: "cream", name: "Cream", hex: "#f4efe0", family: "tan", weight: 1, light: true, word: "Cream" },
  { id: "sand", name: "Sand", hex: "#d9c59a", family: "tan", weight: 1, light: true, word: "Sand" },
  { id: "khaki", name: "Khaki", hex: "#c3b091", family: "tan", weight: 1, light: true, word: "Khaki" },
  { id: "caramel", name: "Caramel", hex: "#b9824a", family: "tan", weight: 1, word: "Caramel" },
  { id: "tan", name: "Tan", hex: "#c8a77c", family: "tan", weight: 1, light: true, word: "Tan" },
  { id: "navy", name: "Navy", hex: "#1b2a5c", family: "navy", weight: 5, word: "Navy" },
  { id: "midnight-blue", name: "Midnight blue", hex: "#152046", family: "navy", weight: 1, word: "Midnight" },
  { id: "ink-blue", name: "Ink blue", hex: "#1c2d4f", family: "navy", weight: 1, word: "Ink" },
  { id: "indigo", name: "Indigo", hex: "#2d2a6e", family: "navy", weight: 1, word: "Indigo" },
  { id: "sapphire", name: "Sapphire", hex: "#1f3a93", family: "navy", weight: 1, word: "Sapphire" },
  { id: "royal-blue", name: "Royal blue", hex: "#2c63c4", family: "blue", weight: 5, word: "Royal" },
  { id: "cobalt", name: "Cobalt", hex: "#2054b0", family: "blue", weight: 1, word: "Cobalt" },
  { id: "electric-blue", name: "Electric blue", hex: "#1f7ae0", family: "blue", weight: 1, word: "Electric" },
  { id: "ultramarine", name: "Ultramarine", hex: "#2a3fb5", family: "blue", weight: 1, word: "Ultramarine" },
  { id: "azure", name: "Azure", hex: "#2f80d0", family: "blue", weight: 1, word: "Azure" },
  { id: "denim", name: "Denim", hex: "#3b5f8f", family: "blue", weight: 1, word: "Denim" },
  { id: "cerulean", name: "Cerulean", hex: "#2b8bb8", family: "blue", weight: 1, word: "Cerulean" },
  { id: "sky-blue", name: "Sky blue", hex: "#6cb4e8", family: "lightblue", weight: 3, word: "Sky" },
  { id: "columbia-blue", name: "Columbia blue", hex: "#8fb8de", family: "lightblue", weight: 1, word: "Columbia" },
  { id: "carolina-blue", name: "Carolina blue", hex: "#7ba7d7", family: "lightblue", weight: 1, word: "Carolina" },
  { id: "powder-blue", name: "Powder blue", hex: "#aecde8", family: "lightblue", weight: 1, light: true, word: "Powder" },
  { id: "ice-blue", name: "Ice blue", hex: "#bfe3f2", family: "lightblue", weight: 1, light: true, word: "Ice" },
  { id: "teal", name: "Teal", hex: "#16a0a0", family: "teal", weight: 3, word: "Teal" },
  { id: "aqua", name: "Aqua", hex: "#3cc7c0", family: "teal", weight: 1, word: "Aqua" },
  { id: "turquoise", name: "Turquoise", hex: "#25b7b0", family: "teal", weight: 2, word: "Turquoise" },
  { id: "cyan", name: "Cyan", hex: "#1fb8d3", family: "teal", weight: 1, word: "Cyan" },
  { id: "seafoam", name: "Seafoam", hex: "#6cc9a8", family: "teal", weight: 1, word: "Seafoam" },
  { id: "peacock", name: "Peacock", hex: "#106b7a", family: "teal", weight: 1, word: "Peacock" },
  { id: "jade", name: "Jade", hex: "#1e9c78", family: "teal", weight: 1, word: "Jade" },
  { id: "kelly-green", name: "Kelly green", hex: "#1f8a4c", family: "green", weight: 3, word: "Kelly" },
  { id: "emerald", name: "Emerald", hex: "#0f9d58", family: "green", weight: 2, word: "Emerald" },
  { id: "shamrock", name: "Shamrock", hex: "#2fa04a", family: "green", weight: 1, word: "Shamrock" },
  { id: "grass-green", name: "Grass green", hex: "#4c9a2a", family: "green", weight: 1, word: "Grass" },
  { id: "clover", name: "Clover", hex: "#3a8d3f", family: "green", weight: 1, word: "Clover" },
  { id: "forest-green", name: "Forest green", hex: "#0e4d34", family: "darkgreen", weight: 3, word: "Forest" },
  { id: "hunter-green", name: "Hunter green", hex: "#235c3a", family: "darkgreen", weight: 2, word: "Hunter" },
  { id: "pine", name: "Pine", hex: "#1d4a3a", family: "darkgreen", weight: 1, word: "Pine" },
  { id: "olive", name: "Olive", hex: "#6b6e2a", family: "darkgreen", weight: 1, word: "Olive" },
  { id: "moss", name: "Moss", hex: "#58683a", family: "darkgreen", weight: 1, word: "Moss" },
  { id: "spruce", name: "Spruce", hex: "#2c5545", family: "darkgreen", weight: 1, word: "Spruce" },
  { id: "lime", name: "Lime", hex: "#9be83a", family: "lime", weight: 1, word: "Lime" },
  { id: "neon-green", name: "Neon green", hex: "#39ff5a", family: "lime", weight: 1, word: "Neon" },
  { id: "chartreuse", name: "Chartreuse", hex: "#b7e33a", family: "lime", weight: 1, word: "Chartreuse" },
  { id: "volt", name: "Volt", hex: "#ceff00", family: "lime", weight: 1, word: "Volt" },
  { id: "mint", name: "Mint", hex: "#8be0b0", family: "lime", weight: 1, word: "Mint" },
  { id: "red", name: "Red", hex: "#c8232c", family: "red", weight: 6, word: "Red" },
  { id: "scarlet", name: "Scarlet", hex: "#d4262f", family: "red", weight: 2, word: "Scarlet" },
  { id: "cardinal-red", name: "Cardinal red", hex: "#b2222f", family: "red", weight: 2, word: "Cardinal" },
  { id: "cherry", name: "Cherry", hex: "#bf1d3a", family: "red", weight: 1, word: "Cherry" },
  { id: "ruby", name: "Ruby", hex: "#b01040", family: "red", weight: 1, word: "Ruby" },
  { id: "vermilion", name: "Vermilion", hex: "#e04a2f", family: "red", weight: 1, word: "Vermilion" },
  { id: "brick", name: "Brick", hex: "#a8392c", family: "red", weight: 1, word: "Brick" },
  { id: "crimson", name: "Crimson", hex: "#a51c30", family: "darkred", weight: 3, word: "Crimson" },
  { id: "maroon", name: "Maroon", hex: "#6e1423", family: "darkred", weight: 3, word: "Maroon" },
  { id: "burgundy", name: "Burgundy", hex: "#7a1f34", family: "darkred", weight: 2, word: "Burgundy" },
  { id: "garnet", name: "Garnet", hex: "#7b1e2b", family: "darkred", weight: 1, word: "Garnet" },
  { id: "wine", name: "Wine", hex: "#5e1a2b", family: "darkred", weight: 1, word: "Wine" },
  { id: "oxblood", name: "Oxblood", hex: "#4a1119", family: "darkred", weight: 1, word: "Oxblood" },
  { id: "orange", name: "Orange", hex: "#e8782a", family: "orange", weight: 4, word: "Orange" },
  { id: "tangerine", name: "Tangerine", hex: "#f28a1c", family: "orange", weight: 1, word: "Tangerine" },
  { id: "safety-orange", name: "Safety orange", hex: "#ff6a13", family: "orange", weight: 1, word: "Safety" },
  { id: "amber", name: "Amber", hex: "#e89a1c", family: "orange", weight: 1, word: "Amber" },
  { id: "burnt-orange", name: "Burnt orange", hex: "#bf5700", family: "orange", weight: 2, word: "Burnt" },
  { id: "rust", name: "Rust", hex: "#a14a1f", family: "orange", weight: 1, word: "Rust" },
  { id: "sunset", name: "Sunset", hex: "#ef6c3b", family: "orange", weight: 1, word: "Sunset" },
  { id: "gold", name: "Gold", hex: "#f2b82a", family: "gold", weight: 5, word: "Golden" },
  { id: "athletic-gold", name: "Athletic gold", hex: "#fcb514", family: "gold", weight: 2, word: "Athletic" },
  { id: "vegas-gold", name: "Vegas gold", hex: "#c5b358", family: "gold", weight: 1, word: "Vegas" },
  { id: "old-gold", name: "Old gold", hex: "#c9a24a", family: "gold", weight: 1, word: "Old" },
  { id: "honey", name: "Honey", hex: "#e5a823", family: "gold", weight: 1, word: "Honey" },
  { id: "mustard", name: "Mustard", hex: "#d4a017", family: "gold", weight: 1, word: "Mustard" },
  { id: "yellow", name: "Yellow", hex: "#ffd400", family: "yellow", weight: 2, word: "Yellow" },
  { id: "canary", name: "Canary", hex: "#ffe34a", family: "yellow", weight: 1, word: "Canary" },
  { id: "lemon", name: "Lemon", hex: "#f3e03a", family: "yellow", weight: 1, word: "Lemon" },
  { id: "sunflower", name: "Sunflower", hex: "#f7c600", family: "yellow", weight: 1, word: "Sunflower" },
  { id: "purple", name: "Purple", hex: "#6a3cb0", family: "purple", weight: 4, word: "Purple" },
  { id: "royal-purple", name: "Royal purple", hex: "#5b2a9a", family: "purple", weight: 2, word: "Royal" },
  { id: "violet", name: "Violet", hex: "#4b2a86", family: "purple", weight: 1, word: "Violet" },
  { id: "plum", name: "Plum", hex: "#6b2d63", family: "purple", weight: 1, word: "Plum" },
  { id: "eggplant", name: "Eggplant", hex: "#3e1f47", family: "purple", weight: 1, word: "Eggplant" },
  { id: "grape", name: "Grape", hex: "#7a3fa0", family: "purple", weight: 1, word: "Grape" },
  { id: "lavender", name: "Lavender", hex: "#a58bd6", family: "purple", weight: 1, light: true, word: "Lavender" },
  { id: "orchid", name: "Orchid", hex: "#b366c4", family: "purple", weight: 1, word: "Orchid" },
  { id: "amethyst", name: "Amethyst", hex: "#8a5cc0", family: "purple", weight: 1, word: "Amethyst" },
  { id: "pink", name: "Pink", hex: "#e86aa8", family: "pink", weight: 2, word: "Pink" },
  { id: "hot-pink", name: "Hot pink", hex: "#f0309a", family: "pink", weight: 1, word: "Hot" },
  { id: "magenta", name: "Magenta", hex: "#c2257a", family: "pink", weight: 1, word: "Magenta" },
  { id: "fuchsia", name: "Fuchsia", hex: "#d4309e", family: "pink", weight: 1, word: "Fuchsia" },
  { id: "rose", name: "Rose", hex: "#d9577a", family: "pink", weight: 1, word: "Rose" },
  { id: "coral", name: "Coral", hex: "#f2706a", family: "pink", weight: 1, word: "Coral" },
  { id: "salmon", name: "Salmon", hex: "#f08a7a", family: "pink", weight: 1, word: "Salmon" },
  { id: "blush", name: "Blush", hex: "#f3b3bf", family: "pink", weight: 1, light: true, word: "Blush" },
  { id: "brown", name: "Brown", hex: "#4a3a2a", family: "brown", weight: 2, word: "Brown" },
  { id: "chocolate", name: "Chocolate", hex: "#5a3825", family: "brown", weight: 1, word: "Chocolate" },
  { id: "coffee", name: "Coffee", hex: "#4b3426", family: "brown", weight: 1, word: "Coffee" },
  { id: "mocha", name: "Mocha", hex: "#7b5a44", family: "brown", weight: 1, word: "Mocha" },
  { id: "chestnut", name: "Chestnut", hex: "#7a3e22", family: "brown", weight: 1, word: "Chestnut" },
  { id: "walnut", name: "Walnut", hex: "#5d4630", family: "brown", weight: 1, word: "Walnut" },
  { id: "taupe", name: "Taupe", hex: "#8b7765", family: "brown", weight: 1, word: "Taupe" },
  { id: "copper", name: "Copper", hex: "#b4693a", family: "copper", weight: 2, word: "Copper" },
  { id: "bronze", name: "Bronze", hex: "#a56b2b", family: "copper", weight: 2, word: "Bronze" },
  { id: "brass", name: "Brass", hex: "#b5944a", family: "copper", weight: 1, word: "Brass" },
  { id: "terracotta", name: "Terracotta", hex: "#c06a4a", family: "copper", weight: 1, word: "Terracotta" },
  { id: "clay", name: "Clay", hex: "#a85f43", family: "copper", weight: 1, word: "Clay" },];

// Two primary colors in the same league must differ at least this much (Lab distance, see colorDifference in kit.js), so the sixteen teams can be told apart.
// The league tries to keep this and relaxes it by TEAM_PRIMARY_RELAX per round when it runs out of colors.
export const TEAM_MIN_PRIMARY_DIFFERENCE = 28;
export const TEAM_PRIMARY_RELAX = 4;
// A team's second color must differ at least this much from its first.
export const TEAM_MIN_SECONDARY_DIFFERENCE = 40;

// The chance that a nickname is a color word and a noun that start with the same letter ("Purple Panthers", "Red Rockets").
export const TEAM_COLOR_NAME_CHANCE = 0.18;
// How much more likely a nickname that fits the first color's family is than one that only fits the second's.
export const TEAM_NICKNAME_PRIMARY_WEIGHT = 3;

// Nicknames by color family. A nickname in several groups fits all of them.
export const TEAM_NICKNAME_GROUPS = {
  black: ["Panthers", "Ravens", "Stallions", "Shadows", "Knights", "Raiders", "Vipers", "Eclipse", "Night Owls", "Crows", "Jaguars", "Bats", "Spiders", "Scorpions", "Wraiths", "Outlaws", "Bandits", "Cobras", "Black Bears", "Pirates", "Buccaneers", "Reapers", "Specters", "Stealth", "Blackbirds", "Obsidian", "Cavalry", "Renegades", "Marauders", "Gargoyles", "Nightfall", "Wolverines", "Orcas", "Rooks", "Ghosts", "Hellhounds", "Dark Horses", "Barracudas", "Tarantulas", "Black Mambas"],
  grey: ["Wolves", "Granite", "Mountaineers", "Ironworks", "Foundry", "Anvils", "Elephants", "Storm", "Whales", "Rhinos", "Smoke", "Seals", "Badgers", "Sentries", "Garrison", "Fortress", "Monoliths", "Boulders", "Hammers", "Barons", "Gunners", "Bunkers", "Pigeons", "Gray Wolves", "Cloudbreakers", "Fog", "Steelhawks", "Ironclads", "Bulldogs", "Dreadnoughts", "Cobblestones", "Quarry", "Basalt", "Timber Wolves"],
  silver: ["Stingers", "Comets", "Blades", "Sharks", "Meteors", "Rockets", "Arrows", "Jets", "Spears", "Lancers", "Chrome", "Mirage", "Mercury", "Sabres", "Silverbacks", "Starlings", "Satellites", "Orbit", "Voyagers", "Cyclones", "Zephyrs", "Ice Wolves", "Skyhawks", "Swords", "Argent", "Glint", "Flash", "Lunars", "Moonrise", "Daggers", "Rapiers", "Platinum", "Quicksilver", "Foxes"],
  white: ["Polar Bears", "Avalanche", "Frost", "Glaciers", "Swans", "Snowhawks", "Doves", "Egrets", "Snow Leopards", "Blizzard", "Whiteouts", "Angels", "Cranes", "Spirits", "Arctic Foxes", "Yetis", "Lilies", "Pearls", "Ice", "Flurries", "Peaks", "Snowdrifts", "Albatross", "Seagulls", "Unicorns", "Ermines", "Clouds", "Wraiths", "Seraphs", "Marble", "Glacial", "Snowshoes", "Saints"],
  tan: ["Pioneers", "Settlers", "Sandpipers", "Dunes", "Camels", "Nomads", "Bison", "Caravans", "Wranglers", "Drifters", "Oxen", "Canyoneers", "Tumbleweeds", "Prairie Dogs", "Mesas", "Frontiersmen", "Pilgrims", "Scribes", "Deserters", "Sandstorm", "Mirage", "Lions", "Cougars", "Pumas", "Coyotes", "Roadrunners", "Sphinx", "Scarabs", "Armadillos", "Meerkats", "Dromedaries", "Saharans"],
  navy: ["Admirals", "Mariners", "Captains", "Thunder", "Nighthawks", "Hawks", "Monarchs", "Navigators", "Titans", "Seafarers", "Corsairs", "Destroyers", "Fleet", "Anchors", "Commodores", "Skippers", "Midnight", "Constellations", "Orions", "Galaxies", "Cosmos", "Eagles", "Sentinels", "Guardians", "Regents", "Marshals", "Generals", "Senators", "Dukes", "Lords", "Patriots", "Lighthouses", "Deepwater", "Krakens", "Dreadnoughts", "Blue Jackets", "Voyagers"],
  blue: ["Skyliners", "Waves", "Rapids", "Surge", "Current", "Huskies", "Jays", "Tides", "Bluebirds", "Whales", "Storm", "Lightning", "Cyclones", "Bolts", "Jets", "Voltage", "Rivermen", "Falcons", "Vikings", "Kings", "Dolphins", "Dynamos", "Gryphons", "Griffins", "Colts", "Hurricanes", "Typhoons", "Cobalts", "Sharks", "Wolves", "Horizon", "Riptide", "Torrent", "Blues", "Thunderbirds", "Mavericks", "Condors"],
  lightblue: ["Dolphins", "Breeze", "Skyhawks", "Drift", "Pelicans", "Seagulls", "Cloudriders", "Zephyrs", "Bluebirds", "Penguins", "Icebergs", "Cirrus", "Horizons", "Skylarks", "Songbirds", "Heavens", "Dreamers", "Angels", "Mermaids", "Narwhals", "Beluga", "Sea Otters", "Starfish", "Cumulus", "Daybreak", "Dawn", "Halcyons", "Kites", "Gliders", "Sailfish", "Swallows", "Aviators", "Parasols", "Polar Foxes"],
  teal: ["Lagoon", "Barracudas", "Manta Rays", "Reefs", "Kingfishers", "Seahorses", "Sea Turtles", "Marlins", "Mermen", "Coral", "Tidepool", "Mariners", "Orcas", "Stingrays", "Octopus", "Jellyfish", "Swordfish", "Anglers", "Sea Dragons", "Atlantis", "Sirens", "Wavecrest", "Undertow", "Dragonflies", "Peacocks", "Iguanas", "Geckos", "Jadehawks", "Tritons", "Naiads", "Currents", "Cormorants", "Sharks", "Panthers"],
  green: ["Clovers", "Harvest", "Gators", "Mambas", "Rattlers", "Jungle Cats", "Frogs", "Pythons", "Chameleons", "Iguanas", "Turtles", "Mantises", "Grasshoppers", "Crocodiles", "Vines", "Meadows", "Emeralds", "Shamrocks", "Basilisks", "Treefrogs", "Caimans", "Anacondas", "Boas", "Sprouts", "Greenbacks", "Fields", "Orchards", "Verdants", "Dragons", "Lizards", "Hornets", "Wildcats", "Leopards", "Green Giants"],
  darkgreen: ["Pines", "Evergreens", "Rangers", "Timberwolves", "Woodsmen", "Lumberjacks", "Grizzlies", "Sequoias", "Spruces", "Firs", "Hemlocks", "Elks", "Moose", "Stags", "Wildcats", "Foresters", "Pathfinders", "Scouts", "Trappers", "Hunters", "Archers", "Woodpeckers", "Owls", "Bobcats", "Lynx", "Wolverines", "Cedars", "Mossbacks", "Groves", "Thickets", "Bears", "Druids", "Outlaws", "Treekeepers", "Foxes"],
  lime: ["Hornets", "Volts", "Mantis", "Vipers", "Neon", "Radiation", "Sprites", "Aliens", "Martians", "Glowworms", "Fireflies", "Leapers", "Jolt", "Electric Eels", "Overdrive", "Pulse", "Glitch", "Voltage", "Cyber", "Mutants", "Limelights", "Greenlights", "Toxic", "Acid Rain", "Reactors", "Spark Plugs", "Hyperdrive", "Tree Frogs", "Grasshoppers", "Lightning Bugs"],
  red: ["Rockets", "Heat", "Bulls", "Cardinals", "Flames", "Dragons", "Firebirds", "Rebels", "Spartans", "Warhawks", "Blaze", "Phoenix Fire", "Lancers", "Devils", "Demons", "Rubies", "Red Hawks", "Roadrunners", "Redcoats", "Matadors", "Crusaders", "Inferno", "Scorchers", "Stampede", "Rhinos", "Wildfire", "Torches", "Cyclones", "Foxes", "Hot Rods", "Firecrackers", "Chargers", "Raging Bulls", "Mustangs", "Hellcats", "Arsenal", "Cobras", "Gladiators", "Wolves"],
  darkred: ["Crimson Tide", "Foxes", "Roses", "Sentinels", "Vanguard", "Cavaliers", "Vintners", "Redwoods", "Burgundy Kings", "Falcons", "Bloodhounds", "Vampires", "Gladiators", "Garnets", "Wine Barons", "Vultures", "Vixens", "Warlords", "Cardinals", "Lords", "Reapers", "Dukes", "Mercenaries", "Berserkers", "Vikings", "Conquistadors", "Sabertooths", "Executioners", "Pomegranates", "Claret Kings", "Hearts", "Thorns", "Raptors", "Wolves"],
  orange: ["Sun Kings", "Suns", "Tigers", "Monarch Butterflies", "Foxfire", "Pumpkins", "Canyons", "Clay Hounds", "Longhorns", "Rustlers", "Bobcats", "Sunsets", "Embers", "Campfires", "Hammerheads", "Orioles", "Clownfish", "Goldfish", "Koi", "Hurricanes", "Dunes", "Bonfires", "Harvesters", "Lava", "Magma", "Blazers", "Trail Blazers", "Vulcans", "Volcanoes", "Cheetahs", "Peppers", "Fire Foxes", "Salamanders", "Ambers", "Heat", "Flames", "Wildcats"],
  gold: ["Warriors", "Golden Eagles", "Lions", "Jazz", "Prospectors", "Gladiators", "Pharaohs", "Saints", "Kings", "Midas", "Treasure", "Conquerors", "Champions", "Emperors", "Caesars", "Crowns", "Chariots", "Argonauts", "Pyramids", "Golden Bears", "Golden Hawks", "Honey Badgers", "Bees", "Legends", "Sultans", "Mirages", "Oasis", "Doubloons", "Galleons", "Idols", "Dynasty", "Gold Rush", "Sun Gods", "Sphinx", "Griffins", "Orioles", "Titans", "Nuggets of Fire"],
  yellow: ["Bees", "Yellowjackets", "Sunbirds", "Canaries", "Lightning", "Sparks", "Wasps", "Daffodils", "Sunflowers", "Sunbeams", "Buzz", "Honeycombs", "Stingers", "Goldfinches", "Warblers", "Electricity", "Static", "Sunshine", "Daybreak", "Lightbulbs", "Flashes", "Sparklers", "Solar", "Helios", "Rays", "Hives", "Hornets", "Cheetahs", "Taxis", "Bolts", "Thunder", "Tigers"],
  purple: ["Magic", "Kings", "Wizards", "Amethyst", "Mystics", "Orchids", "Panthers", "Phantoms", "Sorcerers", "Nebula", "Twilight", "Violets", "Lilacs", "Royals", "Emperors", "Illusionists", "Enchanters", "Warlocks", "Witches", "Oracles", "Prophets", "Seers", "Dreamers", "Mirage", "Cosmos", "Galaxy", "Dusk", "Aurora", "Plumes", "Jesters", "Jokers", "Mages", "Mystery", "Hex", "Voodoo", "Alchemists", "Spellbinders", "Lunatics", "Moonshadows", "Jazz", "Monarchs", "Ravens"],
  pink: ["Flamingos", "Blossoms", "Dreamers", "Mavericks", "Pulse", "Fury", "Roses", "Cherry Blossoms", "Peonies", "Dahlias", "Cupids", "Sweethearts", "Sirens", "Valkyries", "Flamenco", "Pearls", "Rosebuds", "Camellias", "Petals", "Salmon", "Starlets", "Divas", "Hearts", "Lovebirds", "Peaches", "Sakuras", "Pegasus", "Unicorns", "Roller Derby", "Spritz", "Coral Snakes", "Pelicans"],
  brown: ["Bears", "Mustangs", "Oaks", "Badgers", "Beavers", "Bison", "Moose", "Buffalo", "Bulldogs", "Barn Owls", "Otters", "Mudcats", "Sparrows", "Foxhounds", "Acorns", "Chestnuts", "Walnuts", "Hickories", "Woodchucks", "Gophers", "Groundhogs", "Wolverines", "Mules", "Donkeys", "Packers", "Wranglers", "Cowboys", "Ranchers", "Stagecoaches", "Trailblazers", "Carpenters", "Lumbermen", "Barnstormers", "Logjam", "Grizzlies", "Timber"],
  copper: ["Coppers", "Smelters", "Clippers", "Miners", "Foundry", "Blacksmiths", "Forgers", "Coppersmiths", "Rustbelt", "Steamers", "Locomotives", "Engineers", "Pistons", "Gears", "Cogs", "Boilers", "Furnace", "Kilns", "Potters", "Terracotta Warriors", "Pennies", "Centurions", "Hoplites", "Legionnaires", "Bronzebacks", "Scarabs", "Armadillos", "Foxes", "Cougars", "Pumas", "Roadrunners", "Desert Hawks", "Scorpions", "Sandstorm", "Cannons", "Bells"],
};

// Places. Most are made of a start and an ending ("Redmont", "Ironvale"), some from a pattern ("Port Calder", "Alder Falls"), a few are regions as in the NBA ("Utah", "Golden State"), and a few are written out.
export const PLACE_STARTS = [
  "Red", "Iron", "Stone", "Cedar", "Alder", "Ash", "Oak", "Elm", "Pine", "Birch", "Maple", "Willow", "Fox", "Wolf", "Raven", "Hawk", "Eagle", "Bear", "Elk", "Heron",
  "Crane", "Swan", "Gold", "Silver", "Copper", "Coal", "Salt", "Sand", "Clay", "Flint", "Slate", "Marble", "Amber", "Bright", "Clear", "Cold", "Warm", "Fair", "Grey", "Green",
  "Blue", "White", "Black", "High", "Low", "North", "South", "East", "West", "King", "Queen", "Duke", "Bishop", "Lark", "Wren", "Finch", "Sparrow", "Thorn", "Briar", "Hazel",
  "Holly", "Ivy", "Fern", "Moss", "Heath", "Moor", "Glen", "Brook", "Mill", "Harbor", "Cliff", "Rock", "Ridge", "Summit", "Crest", "Peak", "Hollow", "Meadow", "Prairie", "Lake",
  "River", "Spring", "Rapid", "Tide", "Storm", "Wind", "Sun", "Moon", "Star", "Dawn", "Dusk", "Frost", "Snow", "Ember", "Cobble", "Garnet", "Jasper", "Opal", "Onyx", "Thistle",
  "Kestrel", "Osprey", "Falcon", "Badger", "Otter", "Beaver", "Stag", "Hart", "Lynx", "Marten", "Rowan", "Aspen", "Linden", "Larch", "Sycamore", "Hickory", "Juniper", "Laurel",
];
export const PLACE_ENDINGS = [
  "vale", "mont", "ford", "port", "ton", "field", "bridge", "haven", "wick", "burg", "ham", "wood", "land", "side", "stead", "worth", "mouth", "cliff", "view", "gate",
  "crest", "hill", "ridge", "point", "bay", "shore", "dale", "brook", "holm", "borough", "ville", "mere", "combe", "stow", "bury", "den", "ley", "thorpe",
];
// A pattern with % where the start goes ("Port %" gives "Port Calder"); Fort, Mount and the like take a name from PLACE_NAMES.
export const PLACE_PATTERNS = ["Port %", "Fort %", "Mount %", "Lake %", "% Falls", "% Springs", "% Heights", "% Harbor", "New %", "% Junction", "% Bluffs", "% Crossing", "% Landing", "% Hollow", "Saint %", "% Park"];
export const PLACE_NAMES = [
  "Calder", "Larkin", "Marlowe", "Ashby", "Harlow", "Whitmore", "Kessler", "Draper", "Holloway", "Pembroke", "Sutton", "Garrick", "Mercer", "Tolland", "Wexford", "Bellamy", "Corwin", "Dalton", "Everett", "Fenwick",
  "Gresham", "Hartley", "Irving", "Jarrow", "Kingsley", "Langford", "Montrose", "Norwood", "Oswin", "Prescott", "Quincy", "Rutherford", "Stanton", "Thornton", "Underhill", "Vance", "Winslow", "Yardley", "Alder", "Cedar",
  "Birch", "Maple", "Willow", "Aspen", "Hazel", "Rowan", "Larch", "Juniper", "Laurel", "Ember", "Granite", "Cobalt", "Amber", "Opal", "Jasper", "Garnet", "Cinder", "Falcon", "Osprey", "Heron",
];
export const TEAM_REGIONS = [
  "Tri-Valley", "Great Basin", "Iron Coast", "Cascade", "Midland", "Sunbelt", "Lakeland", "Big Sky", "Old Dominion", "High Plains", "Gold Coast", "Twin Rivers", "Red Mesa", "Blue Ridge Country", "Salt Flats", "Evergreen State",
  "Golden Shore", "Prairie State", "Granite State", "North Shore", "South Bay", "Bayou", "Highlands", "Lowlands", "Badlands", "Outer Banks", "Painted Desert", "Silver Coast", "Heartland", "Frontier",
];
export const TEAM_FIXED_CITIES = [
  "Crown Heights", "Foxhollow", "Granite Bay", "Hollowell", "Kestrel Bay", "Mistral", "Opaline", "Stormpoint", "Skyline", "Rockport", "Summit City", "Harbor City", "Crescent City", "Bay Harbor", "Fort Larkin", "Port Calder", "Alder Falls", "Cedar Point", "Ironvale", "Redmont",
];
// How a team's place is drawn: the chances of a start and an ending, a pattern, a region and a written out city (they add up to 1).
export const PLACE_KIND_CHANCES = { compound: 0.5, pattern: 0.25, region: 0.1, fixed: 0.15 };
