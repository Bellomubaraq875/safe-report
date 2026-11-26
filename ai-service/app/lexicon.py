"""
Keyword lists used by the triage scorer. Plain data on purpose: easy to review, translate and extend.

Matching rules (see triage._pattern):
  * "kidnap"  -> matches at the start of a word, so it also catches "kidnapped", "kidnappers"
  * "gun!"    -> trailing "!" means whole word only (matches "gun", not "gunmen"/"gunner")
Add local terms (Pidgin, Yoruba, Hausa, Igbo slang) here; nothing else needs to change.
"""

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "FIRE": ["fire!", "fires!", "burning", "flames", "smoke", "explosion", "explode", "blast", "gas leak", "inferno", "burnt", "on fire"],
    "MEDICAL": ["injured", "injury", "unconscious", "bleeding", "not breathing", "collapsed", "heart attack", "accident", "crash", "overdose",
                "poison", "seizure", "ambulance", "drowning", "fainted"],
    "ROBBERY": ["robbery", "robbed", "robber", "gunmen", "gunman", "hijack", "carjack", "mugging", "mugged", "at gunpoint", "armed"],
    "VIOLENCE": ["assault", "attack", "stab", "shot!", "shooting", "gunshot", "gunfire", "kill", "murder", "beat", "beaten", "rape", "kidnap",
                 "abduct", "violence", "harass", "threat", "fight", "lynch", "mob"],
    "NATURAL_DISASTER": ["flood", "landslide", "building collapse", "collapsed building", "earthquake", "storm", "erosion", "tornado", "windstorm"],
    "THEFT": ["theft", "stole", "stolen", "thief", "thieves", "burglar", "burgled", "pickpocket", "break-in", "broke into", "snatch", "shoplift"],
    "FRAUD": ["fraud", "scam", "419", "phishing", "impersonat", "ponzi", "hacked", "forged", "counterfeit", "fake"],
    "VANDALISM": ["vandal", "graffiti", "smashed", "destroyed property", "damaged property", "defaced"],
}

# Base score contributed by the chosen category.
CATEGORY_WEIGHT: dict[str, int] = {
    "VIOLENCE": 15, "ROBBERY": 15, "FIRE": 15,
    "MEDICAL": 10, "NATURAL_DISASTER": 10,
    "THEFT": 5,
    "FRAUD": 0, "VANDALISM": 0, "OTHER": 0,
}

# Tie-break order when several categories match equally.
CATEGORY_ORDER = ["FIRE", "MEDICAL", "ROBBERY", "VIOLENCE", "NATURAL_DISASTER", "THEFT", "FRAUD", "VANDALISM"]

SEVERITY_HIGH = [  # +30 each (total severity capped)
    "gun!", "guns!", "gunmen", "gunman", "gunshot", "gunfire", "gunpoint", "firearm", "ak47", "ak-47", "armed", "weapon", "machete", "cutlass",
    "knife", "bomb", "explosive", "explosion", "kidnap", "abduct", "hostage", "rape", "murder", "killed", "dead body", "stabbed", "shot!",
    "shooting", "terrorist", "bandit", "lynch", "acid attack",
]
SEVERITY_MEDIUM = [  # +20 each
    "bleeding", "unconscious", "not breathing", "trapped", "burning", "flames", "fire!", "collapsed building", "building collapse", "child",
    "children", "minor", "baby", "pregnant", "elderly", "screaming", "overdose", "poison", "drowning", "carjack", "hijack", "assault", "stab",
    "dying",
]
SEVERITY_LOW = [  # +10 each
    "injured", "injury", "threat", "threaten", "several", "multiple", "many people", "crowd", "mob", "riot", "fight", "robbed",
]

URGENT_CUES = [
    "right now", "currently", "ongoing", "in progress", "happening now", "as we speak", "just now", "at the moment", "still there",
    "still here", "please help", "help me", "hurry", "immediately", "urgent",
]
PAST_CUES = [
    "last week", "last month", "last year", "yesterday", "days ago", "weeks ago", "months ago", "years ago", "happened earlier", "long ago",
]
