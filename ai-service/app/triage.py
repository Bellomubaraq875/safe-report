"""
Explainable, rule-based report triage.

This ORDERS the dashboard so likely-urgent reports are seen first. It never rejects, hides or auto-closes a report,
and every score comes with plain-language reasons so staff can see (and overrule) why. It is intentionally not a
black-box model: for a safety workflow, "why is this critical?" must always have an answer.

Known limits: keyword based (no negation handling: "there is no fire" still matches "fire"), English-centric, and a
reporter can game it by stuffing keywords. Humans make the real decision.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache

from . import lexicon as L

SEVERITY_CAP = 40
BASE = {"EMERGENCY": 30, "NON_EMERGENCY": 5}

THRESHOLDS = [(70, "CRITICAL"), (50, "HIGH"), (25, "MEDIUM"), (0, "LOW")]


@dataclass
class TriageResult:
    score: int
    priority: str
    reasons: list[str] = field(default_factory=list)
    suggested_category: str | None = None


@lru_cache(maxsize=None)
def _pattern(term: str) -> re.Pattern[str]:
    whole = term.endswith("!")
    core = re.escape(term.rstrip("!"))
    return re.compile(rf"\b{core}\b" if whole else rf"\b{core}", re.IGNORECASE)


def _hits(text: str, terms: list[str]) -> list[str]:
    return [t.rstrip("!") for t in terms if _pattern(t).search(text)]


def priority_for(score: int) -> str:
    return next(label for floor, label in THRESHOLDS if score >= floor)


def triage(report_type: str, category: str, title: str, description: str) -> TriageResult:
    text = f"{title}. {description}"
    reasons: list[str] = []

    score = BASE.get(report_type, 5)
    if report_type == "EMERGENCY":
        reasons.append("Reported as an emergency")

    cat_weight = L.CATEGORY_WEIGHT.get(category, 0)
    if cat_weight:
        score += cat_weight
        reasons.append(f"Category “{category.replace('_', ' ').lower()}” carries higher risk (+{cat_weight})")

    high, med, low = _hits(text, L.SEVERITY_HIGH), _hits(text, L.SEVERITY_MEDIUM), _hits(text, L.SEVERITY_LOW)
    severity = min(SEVERITY_CAP, 30 * len(high) + 20 * len(med) + 10 * len(low))
    if severity:
        score += severity
        if high:
            reasons.append(f"Mentions weapons or serious violence: {', '.join(high[:4])}")
        if med:
            reasons.append(f"Mentions people at risk or immediate danger: {', '.join(med[:4])}")
        if low and not (high or med):
            reasons.append(f"Mentions injury or threat: {', '.join(low[:4])}")

    urgent = _hits(text, L.URGENT_CUES)
    if urgent:
        score += 10
        reasons.append("Suggests it is happening now")
    past = _hits(text, L.PAST_CUES)
    if past:
        score -= 10
        reasons.append("Reads like a past incident")

    score = max(0, min(100, score))

    # Suggest a better category only when the text clearly points somewhere else.
    counts = {c: len(_hits(text, kws)) for c, kws in L.CATEGORY_KEYWORDS.items()}
    best = max(L.CATEGORY_ORDER, key=lambda c: (counts[c], -L.CATEGORY_ORDER.index(c)))
    suggested = best if counts[best] > 0 and best != category else None
    if suggested:
        reasons.append(f"Text looks more like “{suggested.replace('_', ' ').lower()}”")

    return TriageResult(score=score, priority=priority_for(score), reasons=reasons[:8], suggested_category=suggested)
