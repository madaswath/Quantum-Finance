"""Credit cycles add goal slots on capped plans."""

from app.core.entitlements import PLAN_LIMITS, earned_csv_import_bonus, engagement_level_from_xp, goal_slots_from_cycles
from app.services.engagement_service import pulse_direction


def test_free_uploads_are_five_a_month():
    assert PLAN_LIMITS["free"]["csv_imports_per_month"] == 5
    assert PLAN_LIMITS["pro"]["csv_imports_per_month"] is None


def test_levels_add_statement_uploads_and_a_weekly_simulation_gate():
    assert engagement_level_from_xp(0) == 1
    assert engagement_level_from_xp(299) == 3
    assert earned_csv_import_bonus(1) == 0
    assert earned_csv_import_bonus(3) == 1
    assert earned_csv_import_bonus(5) == 2
    assert earned_csv_import_bonus(12) == 2
    assert pulse_direction(None) is None
    assert pulse_direction(0) == "flat"
    assert pulse_direction(25) == "up"
    assert pulse_direction(-40) == "down"
    assert goal_slots_from_cycles(2, 0) == 2
    assert goal_slots_from_cycles(2, 1) == 3
    assert goal_slots_from_cycles(2, 2) == 4
    assert goal_slots_from_cycles(2, 9) == 4
    assert goal_slots_from_cycles(None, 3) is None
