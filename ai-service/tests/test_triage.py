import pytest

from app.triage import priority_for, triage


def t(type_, category, title, description=""):
    return triage(type_, category, title, description)


def test_armed_robbery_in_progress_is_critical():
    r = t("EMERGENCY", "ROBBERY", "Armed robbery", "Two gunmen are robbing people right now at the junction")
    assert r.priority == "CRITICAL"
    assert r.score >= 70
    assert any("weapons" in x for x in r.reasons)
    assert any("now" in x for x in r.reasons)


def test_fire_with_children_trapped_is_critical():
    r = t("EMERGENCY", "FIRE", "House on fire", "Children are trapped inside, flames everywhere")
    assert r.priority == "CRITICAL"


def test_plain_emergency_with_no_detail_is_medium_not_ignored():
    r = t("EMERGENCY", "OTHER", "Please come to our street", "Something is wrong here")
    assert r.priority == "MEDIUM"


def test_minor_old_theft_is_low():
    r = t("NON_EMERGENCY", "THEFT", "Phone stolen", "My phone was stolen yesterday at the market")
    assert r.priority == "LOW"
    assert any("past" in x.lower() for x in r.reasons)


def test_fraud_non_emergency_is_low():
    assert t("NON_EMERGENCY", "FRAUD", "Fake online seller", "Paid and never received the item").priority == "LOW"


def test_injury_emergency_is_at_least_high():
    assert t("EMERGENCY", "MEDICAL", "Road accident", "Driver is injured and bleeding").priority in {"HIGH", "CRITICAL"}


def test_suggests_better_category_when_text_disagrees():
    r = t("EMERGENCY", "OTHER", "Help", "There is a fire and thick smoke coming from the building")
    assert r.suggested_category == "FIRE"


def test_no_suggestion_when_category_already_fits():
    r = t("EMERGENCY", "FIRE", "Fire", "Building on fire with smoke")
    assert r.suggested_category is None


def test_whole_word_matching_avoids_false_positives():
    # "gun!" must not match "gunmen"-style prefixes via other words, and "fire!" must not match "fireworks"
    assert not any("weapons" in x for x in t("NON_EMERGENCY", "OTHER", "Fireworks at a wedding", "Loud fireworks tonight").reasons)
    # prefix terms still catch inflections
    assert any("weapons" in x for x in t("EMERGENCY", "VIOLENCE", "Kidnapped", "Kidnappers took a neighbour").reasons)


def test_severity_is_capped_so_keyword_stuffing_has_limits():
    stuffed = "gun gunmen gunshot armed weapon machete knife bomb kidnap murder rape killed hostage"
    r = t("NON_EMERGENCY", "OTHER", "x" * 5, stuffed)
    assert r.score <= 5 + 40  # base + capped severity (no urgency/category bonus)


def test_scores_are_bounded():
    r = t("EMERGENCY", "VIOLENCE", "gunmen", "gunmen armed children trapped right now urgent please help bleeding")
    assert 0 <= r.score <= 100
    assert len(r.reasons) <= 8


@pytest.mark.parametrize("score,label", [(0, "LOW"), (24, "LOW"), (25, "MEDIUM"), (49, "MEDIUM"), (50, "HIGH"), (69, "HIGH"), (70, "CRITICAL"), (100, "CRITICAL")])
def test_thresholds(score, label):
    assert priority_for(score) == label
