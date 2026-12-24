// Player nicknames (Ola, 24 Dec, docs/planned/media.md): a big database in three kinds, given only by the journalists in the papers.
// 1. Skill nicknames tied to basketball. A skill nickname has a qualifier: it is only given to a player who is really good at the thing it names (a rating at the tier's minimum,
//    or several ratings), and the biggest names need the production to match (per-game numbers in the tournament that made the news).
// 2. Name nicknames built from the player's real name (first name, last name, initials), some with a qualifier of age, height or a good rating.
// 3. Plain monikers for any player who is in the news.
// A nickname is unique in a save (no two players share one).

// Tier minimums: the rating a stat needs for the first tier and for the second (grander) tier.
export const NICKNAME_TIER_MIN = [80, 88];

// stat -> [texts for tier 1, texts for tier 2]
export const SKILL_NICKNAMES = {
  threePoint: [
    ["The Sniper", "Splash", "Downtown", "The Archer", "Bullseye", "Dead Eye", "The Marksman", "Long Range", "The Rainmaker", "Trey", "Pin Drop", "The Lighthouse", "Beyond the Arc", "Three-Time", "Arc Light", "Net Burner", "Sure Shot", "Mister Triple"],
    ["Deep Freeze", "The Fountain", "Nothing But Net", "Heat Check", "Ice Water", "The Cannon", "Three-Alarm Fire", "The Long Goodbye", "Skyline", "Mister Downtown", "The Deep End"],
  ],
  midRange: [
    ["Mid-Range Maestro", "Elbow Room", "The Pocket", "Midas", "The Surgeon", "Smooth Operator", "Doctor Mid", "The Pro", "Free Throw Line", "Dot Dot", "Short Corner", "Between the Lines"],
    ["The Architect of the Elbow", "Mister Mid", "The Silk", "Cold Blooded", "The Perfect Square"],
  ],
  offTheDribble: [
    ["Pull-Up", "Stop and Pop", "The Hesitation", "Step-Back", "On the Bounce", "Quick Draw", "Gunslinger", "Trigger", "Fast Hands", "The Jab"],
    ["The Escape Artist", "Houdini on Wheels", "The Duelist", "Tricks"],
  ],
  fadeaway: [
    ["Fade", "The Fadeaway Kid", "Away Game", "Back Spin", "Sway", "Floater Away", "Leaning Tower", "The Lean"],
    ["Poetry in Reverse", "The Dancer", "Falling Star", "Mister Fade"],
  ],
  layup: [
    ["The Finisher", "Rim Runner", "Layup Line", "Tiptoe", "Soft Touch", "Feather", "Silk Hands", "Off the Glass", "The Roller", "Finger Roll"],
    ["The Magician at the Rim", "Sleight of Hand", "Gravity Defier", "The Illusionist"],
  ],
  dunk: [
    ["Hammer", "Slam", "Thunder", "The Posterizer", "Highlight", "Windmill", "Tomahawk", "Rim Wrecker", "Backbreaker", "Boom", "Slam Dunk", "Jam Session", "Rim Rocker"],
    ["Rim Shaker", "Sledgehammer", "Earthquake", "The Demolition", "Rafter", "Atomic Dunk"],
  ],
  hook: [
    ["Hook Shot", "Skyhook", "The Fisherman", "Lasso", "Boomerang", "Curveball", "Sweep", "Crook of the Arm", "Gentle Giant"],
    ["The Great Hook", "Mister Hook", "Hook, Line and Sinker"],
  ],
  postControl: [
    ["The Anvil", "Low Post", "The Bruiser", "Block Party", "Deep Seal", "Mud", "Post Office", "Back Down", "The Brawler"],
    ["King of the Block", "The Foundation", "Low Post Landlord", "Mister Post"],
  ],
  ballHandling: [
    ["Handles", "The Magician", "Yo-Yo", "Shifty", "Ankle Taker", "Silk Dribble", "Rubber Band", "Spinner", "The Puppeteer", "Pocket Pick", "Slick", "Crossover"],
    ["Ankle Breaker", "Dribble King", "Cobra", "The Illusionist's Handle", "Glue", "Ball on a String"],
  ],
  passing: [
    ["Dimes", "The Dealer", "Dime Store", "Quarterback", "The Maestro", "The Chef", "Playmaker", "Sleight", "The Courier", "The Postman", "Delivery"],
    ["The Conductor", "Magic Hands", "The Orchestra", "Mister Assist", "Special Delivery"],
  ],
  passIQ: [
    ["The Professor", "Scholar", "Mastermind", "Chess Master", "Brainiac", "Cerebral", "The Strategist", "Radar", "Calculus", "Thinking Cap"],
    ["The Oracle", "Grandmaster", "Einstein", "The Brain Trust"],
  ],
  onBallIQ: [
    ["The General", "Floor General", "The Captain", "Field Marshal", "Coach on the Floor", "Sergeant", "The Thinker", "Skipper", "Commander"],
    ["The Chancellor", "Supreme Commander", "The Emperor of the Floor"],
  ],
  offBallIQ: [
    ["The Ghost", "Cutter", "Sneak", "The Phantom", "Shadow Cut", "Sidewinder", "Wanderer", "Slipstream", "The Prowler", "Backdoor"],
    ["Invisible Man", "The Specter", "Casper", "The Disappearing Act"],
  ],
  perimeterDefense: [
    ["Lockdown", "The Glove", "The Clamp", "Stopper", "Shutdown", "Padlock", "Velcro", "Bodyguard", "Straitjacket", "The Leash", "Pest Control", "Chain Link"],
    ["The Vault", "Alcatraz", "Iron Curtain", "No Entry", "The Warden of the Wing"],
  ],
  screenNavigation: [
    ["Slippery", "Eel", "Needle", "Thread", "Snake", "Weasel", "The Threader", "Soap", "Greased"],
    ["Greased Lightning", "The Contortionist", "Houdini Through Screens"],
  ],
  hands: [
    ["Pickpocket", "Sticky Fingers", "The Thief", "Bandit", "Cat Burglar", "The Locksmith", "Flypaper", "Light Fingers", "Swipe"],
    ["Grand Larceny", "The Heist", "Master Thief", "The Safecracker"],
  ],
  passingLanes: [
    ["Interceptor", "Lane Runner", "Hawk", "Eagle Eye", "Ball Hawk", "Antenna", "Falcon", "Vulture", "Telepathy", "Ambush"],
    ["Sky Sentinel", "The Ambusher", "Mister Pick-Six", "Peregrine"],
  ],
  defensiveIQ: [
    ["The Prophet", "Sage", "The Seer", "Scout", "Anticipation", "The Whisperer", "Déjà Vu", "Mind Reader", "Spoiler"],
    ["Clairvoyant", "Fortune Teller", "The Time Traveler", "Third Eye"],
  ],
  postDefense: [
    ["The Brick Wall", "Anchor", "Gatekeeper", "Fortress", "Bedrock", "The Bulldozer", "Cement", "The Landlord", "Bouncer at the Block"],
    ["Mount Rushmore", "The Obelisk", "The Immovable"],
  ],
  rimProtection: [
    ["Door Slammer", "Bouncer", "Sentinel", "The Closed Sign", "Keep Out", "Rim Guard", "The Lid", "Denied", "Trapdoor", "The Warden"],
    ["No Fly Zone", "The Fortress Gate", "The Final Boss", "Not In My House"],
  ],
  block: [
    ["The Swatter", "No-Dunk", "Rejection", "Veto", "The Stuffer", "Not Today", "Swat Team", "The Eraser", "The Wiper", "Block Party Crasher"],
    ["Mister Veto", "The Great Eraser", "Rejection Slip", "Return to Sender"],
  ],
  offensiveRebounding: [
    ["Second Chance", "Putback", "Glass Eater", "Garbage Man", "Scrap", "Hustle", "The Mop", "Second Helping", "Leftovers", "Crash Test"],
    ["Third Chance", "The Scavenger King", "Never Gives Up"],
  ],
  defensiveRebounding: [
    ["The Rebounder", "The Cleaner", "Board Man", "Glassman", "The Magnet", "The Sweep", "The Broom", "Cleanup", "Janitor", "Cart Pusher"],
    ["Vacuum", "The Black Hole", "The Last Word", "Closed for Business"],
  ],
  speed: [
    ["Flash", "Jet", "Rocket", "Bolt", "Streak", "Turbo", "Lightning", "Zoom", "Comet", "Cheetah", "Quicksilver", "Greyhound", "The Blur", "Nitro", "Fast Break"],
    ["Sonic", "Mach One", "Light Speed", "Afterburner", "Speed of Sound"],
  ],
  lateralQuickness: [
    ["Mirror", "Gnat", "Sidestep", "Crab", "Slide", "Quick Feet", "Water Bug", "Fly", "Shuffle"],
    ["The Shade", "Reflection", "Second Skin", "Fast Feet Forever"],
  ],
  strength: [
    ["Tank", "Bulldozer", "Ox", "Bear", "Moose", "Brick", "Granite", "Hercules", "Samson", "The Bull", "Mack Truck", "Muscle", "Barrel"],
    ["Titan", "Goliath", "The Mountain", "Atlas", "Colossus"],
  ],
  vertical: [
    ["Pogo", "Spring", "Hops", "Leaper", "Elevator", "Trampoline", "Helicopter", "Kangaroo", "Cloud", "Skyline Jumper"],
    ["Stratosphere", "Orbit", "The Ceiling", "Moon Walk", "Space Jam"],
  ],
  stamina: [
    ["Engine", "The Workhorse", "Ironman", "Marathon", "Battery", "Diesel", "Camel", "Perpetual", "The Mule", "Treadmill"],
    ["The Machine", "Eternal", "Never Tired", "The Infinity Engine"],
  ],
};

// Compound skill nicknames: every listed rating must be at least its minimum.
export const COMBO_NICKNAMES = [
  { texts: ["3-and-D", "Both Ends", "Two-Way", "Full Court", "Both Sides of the Ball"], needs: [["threePoint", 78], ["perimeterDefense", 78]] },
  { texts: ["Triple Threat", "Swiss Army Knife", "The Full Menu", "The Complete Player"], needs: [["ballHandling", 80], ["passing", 80], ["threePoint", 75]] },
  { texts: ["Mountain Man", "The Wall", "Rim and Order", "Heavy Metal"], needs: [["strength", 80], ["rimProtection", 78], ["postDefense", 78]] },
  { texts: ["Lightning and Thunder", "Speed and Power", "Storm", "Hurricane"], needs: [["speed", 80], ["strength", 75], ["vertical", 75]] },
  { texts: ["Pick Your Poison", "Every Spot", "Anywhere on the Floor"], needs: [["threePoint", 80], ["midRange", 80], ["layup", 80]] },
  { texts: ["The Total Package", "Everything and More", "Mister Everything"], needs: [["layup", 76], ["threePoint", 76], ["passing", 76], ["perimeterDefense", 76], ["defensiveRebounding", 70]] },
  { texts: ["Wing Commander", "Fast and Furious", "Rocket Launcher"], needs: [["speed", 82], ["dunk", 80]] },
  { texts: ["Steal and Score", "Thief in the Night", "Takeaway"], needs: [["hands", 80], ["layup", 76]] },
  { texts: ["Glass and Gold", "Double-Double Dan", "Board and Bucket"], needs: [["defensiveRebounding", 80], ["hook", 70]] },
];

// Production nicknames: the stat must be this per game in the tournament in the news (and the rating alongside it).
export const PRODUCTION_NICKNAMES = [
  { field: "points", perGame: 24, texts: ["The Bucket Getter", "Instant Offense", "Microwave", "The Scoring Machine", "Buckets", "Fire Starter", "The Volume"], needs: [["layup", 70]] },
  { field: "assists", perGame: 9, texts: ["Assist Man", "The Dime Dropper", "Showtime", "Pass Master"], needs: [["passing", 76]] },
  { field: "rebounds", perGame: 11, texts: ["The Board Room", "Double-Double", "Glass Cleaner", "The Vacuum"], needs: [["defensiveRebounding", 72]] },
  { field: "steals", perGame: 3, texts: ["The Burglar", "Mister Steal", "Grand Theft"], needs: [["hands", 70]] },
  { field: "blocks", perGame: 2.5, texts: ["Mister Reject", "The Eraser's Eraser", "Skywalker of the Paint"], needs: [["block", 72]] },
];

// Name nicknames. {first} {last} {firstInitial} {lastInitial} {lastShort} (the start of the last name) are filled from the player's name.
// when: age (min, max), height in cm (min, max), a rating that must be at least a value (stat, min), or nothing.
export const NAME_NICKNAMES = [
  { text: "Big {first}", when: { heightMin: 203 } }, { text: "Big {last}", when: { heightMin: 205 } }, { text: "Little {first}", when: { heightMax: 184 } }, { text: "Little {last}", when: { heightMax: 182 } },
  { text: "Young {first}", when: { ageMax: 21 } }, { text: "Kid {first}", when: { ageMax: 20 } }, { text: "The Kid", when: { ageMax: 19 } }, { text: "{first} Junior", when: { ageMax: 21 } },
  { text: "Old Man {last}", when: { ageMin: 33 } }, { text: "Grandpa {first}", when: { ageMin: 34 } }, { text: "Pops", when: { ageMin: 34 } }, { text: "Father {first}", when: { ageMin: 33 } }, { text: "The Veteran {last}", when: { ageMin: 31 } }, { text: "Uncle {first}", when: { ageMin: 32 } },
  { text: "{first} the Great", when: {} }, { text: "{first} the Terrible", when: {} }, { text: "King {first}", when: {} }, { text: "Prince {first}", when: { ageMax: 24 } }, { text: "Sir {first}", when: {} },
  { text: "Captain {last}", when: { stat: "onBallIQ", min: 70 } }, { text: "Doctor {last}", when: { stat: "passIQ", min: 72 } }, { text: "Professor {last}", when: { stat: "defensiveIQ", min: 72 } }, { text: "Mister {last}", when: {} }, { text: "Mr. {first}", when: {} },
  { text: "{lastShort}zilla", when: {} }, { text: "{lastShort}inator", when: {} }, { text: "{lastShort}o", when: {} }, { text: "{lastShort}y", when: {} }, { text: "{lastShort}-O", when: {} }, { text: "{lastShort}ster", when: {} }, { text: "{lastShort}man", when: {} }, { text: "El {lastShort}o", when: {} },
  { text: "{firstInitial}-Train", when: {} }, { text: "{firstInitial}-Money", when: {} }, { text: "{firstInitial}-Dot", when: {} }, { text: "{firstInitial}-Unit", when: {} }, { text: "{firstInitial}-Man", when: {} }, { text: "{firstInitial}-Bomb", when: { stat: "threePoint", min: 76 } }, { text: "{firstInitial}-Slam", when: { stat: "dunk", min: 76 } }, { text: "{firstInitial}-Wall", when: { stat: "rimProtection", min: 76 } },
  { text: "{firstInitial}{lastInitial}", when: {} }, { text: "{lastInitial}-Train", when: {} }, { text: "{lastInitial}-Money", when: {} },
  { text: "The {last} Show", when: {} }, { text: "{last} Time", when: {} }, { text: "{last} Season", when: {} }, { text: "Mister {last} Time", when: {} }, { text: "{first} Time", when: {} }, { text: "{last} Express", when: { stat: "speed", min: 76 } },
  { text: "Sweet {first}", when: { stat: "midRange", min: 76 } }, { text: "Slick {first}", when: { stat: "ballHandling", min: 76 } }, { text: "Fast {first}", when: { stat: "speed", min: 78 } }, { text: "Easy {first}", when: { stat: "layup", min: 78 } }, { text: "Icy {first}", when: { stat: "threePoint", min: 78 } },
  { text: "Hot {first}", when: { stat: "threePoint", min: 78 } }, { text: "Quiet {first}", when: { stat: "defensiveIQ", min: 70 } }, { text: "Smooth {first}", when: { stat: "fadeaway", min: 74 } }, { text: "Steady {first}", when: { stat: "passIQ", min: 70 } }, { text: "Mighty {first}", when: { stat: "strength", min: 78 } },
  { text: "Lord {last}", when: {} }, { text: "Baron {last}", when: {} }, { text: "{last} the Elder", when: { ageMin: 31 } }, { text: "{last} the Younger", when: { ageMax: 23 } }, { text: "Saint {first}", when: {} }, { text: "Deacon {last}", when: {} }, { text: "Judge {last}", when: {} }, { text: "Sheriff {last}", when: { stat: "perimeterDefense", min: 74 } },
  { text: "The {first} Experience", when: {} }, { text: "{first} Unplugged", when: {} }, { text: "Fear the {last}", when: {} }, { text: "Remember the {last}", when: {} }, { text: "Beware of {last}", when: {} }, { text: "{first} the Machine", when: { stat: "stamina", min: 76 } },
];

// Plain monikers: for any player who is in the news.
export const PLAIN_NICKNAMES = [
  "Smoke", "Hurricane", "Duke", "Ace", "Flash", "Maverick", "Rebel", "Bandit", "Ranger", "Viper", "Cobra", "Panther", "Falcon", "Hawk", "Wolf", "Fox", "Bear", "Tiger", "Lion", "Shark",
  "Storm", "Thunder", "Rain", "Frost", "Blaze", "Ember", "Ash", "Dusk", "Dawn", "Midnight", "Shadow", "Ghost", "Phantom", "Spirit", "Wraith", "Reaper", "Saint", "Sinner", "Prophet", "Legend",
  "Cash", "Gold", "Diamond", "Silver", "Copper", "Iron", "Steel", "Chrome", "Titanium", "Platinum", "Ruby", "Onyx", "Jade", "Pearl", "Amber", "Coal", "Flint", "Granite", "Slate", "Marble",
  "Joker", "Wizard", "Magic", "Genie", "Merlin", "Sorcerer", "Alchemist", "Gambler", "Hustler", "Dealer", "Banker", "Sheriff", "Marshal", "Captain", "Major", "Colonel", "Chief", "Boss", "Don", "Godfather",
  "Sunshine", "Moonlight", "Starlight", "Comet", "Meteor", "Nova", "Eclipse", "Orbit", "Galaxy", "Cosmos", "Rocket", "Jetpack", "Turbo", "Nitro", "Diesel", "Piston", "Gears", "Sparks", "Voltage", "Static",
  "Rookie", "Champ", "Slim", "Tiny", "Tall Tales", "Stretch", "Lefty", "Righty", "Southpaw", "Doc", "Coach", "Deputy", "Scout", "Skip", "Chip", "Rocky", "Dusty", "Rusty", "Lucky", "Sunny",
  "Bullet", "Arrow", "Dagger", "Saber", "Cannon", "Anchor", "Compass", "Lantern", "Beacon", "Pilot", "Sailor", "Captain Hook", "Pirate", "Nomad", "Drifter", "Wanderer", "Gypsy", "Pioneer", "Voyager", "Trailblazer",
  "Cool Breeze", "Big Easy", "The Natural", "The Professional", "The Artist", "The Gentleman", "The Rock", "The Hammer", "The Hawk", "The Bull", "The Fox", "The Owl", "The Wolf", "The Cat", "The Crow", "The Heron", "The Stork", "The Swan", "The Lynx", "The Badger",
];
