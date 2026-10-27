"""Onboarding step tracking and completion percentage."""

from __future__ import annotations

import json
from typing import Any

from app.models.user import Profile

ONBOARDING_STEPS = ("profile", "accounts", "snapshot", "tour")


def default_onboarding_state() -> dict[str, Any]:
    return {
        "current_step": 1,
        "steps_completed": {key: False for key in ONBOARDING_STEPS},
        "completion_percentage": 0,
        "primary_goal": None,
    }


def parse_onboarding_state(raw: str | None) -> dict[str, Any]:
    base = default_onboarding_state()
    if not raw:
        return base
    try:
        parsed = json.loads(raw)
    except Exception:
        return base
    if not isinstance(parsed, dict):
        return base

    steps = base["steps_completed"].copy()
    incoming_steps = parsed.get("steps_completed") or {}
    if isinstance(incoming_steps, dict):
        for key in ONBOARDING_STEPS:
            if key in incoming_steps:
                steps[key] = bool(incoming_steps[key])

    current_step = parsed.get("current_step", base["current_step"])
    try:
        current_step = max(1, min(4, int(current_step)))
    except (TypeError, ValueError):
        current_step = 1

    state = {
        "current_step": current_step,
        "steps_completed": steps,
        "completion_percentage": compute_completion_percentage(steps),
        "primary_goal": parsed.get("primary_goal"),
    }
    return state


def compute_completion_percentage(steps_completed: dict[str, bool]) -> int:
    completed = sum(1 for key in ONBOARDING_STEPS if steps_completed.get(key))
    return int(round((completed / len(ONBOARDING_STEPS)) * 100))


def get_onboarding_state(profile: Profile) -> dict[str, Any]:
    state = parse_onboarding_state(profile.onboarding_state)
    state["onboarding_completed"] = bool(profile.onboarding_completed)
    return state


def update_onboarding_state(profile: Profile, patch: dict[str, Any]) -> dict[str, Any]:
    state = parse_onboarding_state(profile.onboarding_state)

    if patch.get("current_step") is not None:
        try:
            state["current_step"] = max(1, min(4, int(patch["current_step"])))
        except (TypeError, ValueError):
            pass

    if patch.get("steps_completed"):
        incoming = patch["steps_completed"]
        if isinstance(incoming, dict):
            for key in ONBOARDING_STEPS:
                if key in incoming:
                    state["steps_completed"][key] = bool(incoming[key])

    if patch.get("primary_goal") is not None:
        state["primary_goal"] = patch["primary_goal"]

    state["completion_percentage"] = compute_completion_percentage(state["steps_completed"])
    profile.onboarding_state = json.dumps(
        {
            "current_step": state["current_step"],
            "steps_completed": state["steps_completed"],
            "primary_goal": state["primary_goal"],
        }
    )
    return state
