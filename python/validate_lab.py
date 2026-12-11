"""
Validation & Unit Test Suite for:
Faraday-Effect-and-Optical-Rotation-in-chiral-Media

Verifies:
1. Virtual Labs Phase-3 repository folder structure & required files
2. JSON schema validity for experiment/pretest.json and experiment/posttest.json
3. Physics calculations (Biot's Law, Faraday Effect, Double-Pass reciprocity, Malus's Law)
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "python"))

from physics_engine import simulate_polarimetry  # noqa: E402


REQUIRED_FILES = [
    "README.md",
    "LICENSE",
    "index.html",
    "portal/portal.css",
    "portal/portal.js",
    "portal/virtual-labs-logo.jpg",
    "experiment/aim.md",
    "experiment/experiment-name.md",
    "experiment/theory.md",
    "experiment/procedure.md",
    "experiment/references.md",
    "experiment/contributors.md",
    "experiment/pretest.json",
    "experiment/posttest.json",
    "experiment/simulation/index.html",
    "experiment/simulation/css/main.css",
    "experiment/simulation/js/main.js",
    "experiment/simulation/js/three.min.js",
    "experiment/simulation/js/OrbitControls.js",
    "pedagogy/README.md",
    "storyboard/README.md",
]


def check_structure() -> None:
    missing = [rel for rel in REQUIRED_FILES if not (ROOT / rel).is_file()]
    if missing:
        raise AssertionError(f"Missing required files: {missing}")
    print(f"[PASS] All {len(REQUIRED_FILES)} required project files exist.")


def check_quiz_json(rel_path: str) -> None:
    path = ROOT / rel_path
    data = json.loads(path.read_text(encoding="utf-8"))
    assert "questions" in data and isinstance(data["questions"], list), f"{rel_path}: missing 'questions' list"
    assert len(data["questions"]) >= 3, f"{rel_path}: expected at least 3 questions"
    for i, q in enumerate(data["questions"], start=1):
        assert "question" in q and q["question"].strip(), f"{rel_path} Q{i}: empty question"
        if isinstance(q.get("options"), list):
            assert len(q["options"]) >= 2, f"{rel_path} Q{i}: need at least 2 options"
            idx = q.get("correctAnswer")
            assert isinstance(idx, int) and 0 <= idx < len(q["options"]), f"{rel_path} Q{i}: invalid integer correctAnswer"
        else:
            assert "answers" in q and isinstance(q["answers"], dict), f"{rel_path} Q{i}: missing answers/options"
            assert q.get("correctAnswer") in q["answers"], f"{rel_path} Q{i}: invalid correctAnswer"
    print(f"[PASS] {rel_path}: valid JSON with {len(data['questions'])} questions.")


def check_physics() -> None:
    # 1. Biot's law: Sucrose 0.25 g/mL, 20 cm (2 dm), 589 nm -> +33.25 deg
    r1 = simulate_polarimetry(mode="chiral", chiral_key="sucrose", concentration_g_ml=0.25, length_cm=20.0)
    assert math.isclose(r1.theta_net_deg, 33.25, rel_tol=1e-4), f"Expected 33.25, got {r1.theta_net_deg}"

    # 2. Faraday law: SF-57 (V=21.5 rad/T*m), B=0.8 T, L=10 cm (0.1 m) -> 1.72 rad = 98.5487 deg
    r2 = simulate_polarimetry(mode="faraday", faraday_key="sf57", b_field_tesla=0.80, length_cm=10.0)
    expected_deg = math.degrees(21.5 * 0.80 * 0.10)
    assert math.isclose(r2.theta_net_deg, expected_deg, rel_tol=1e-4), f"Expected {expected_deg}, got {r2.theta_net_deg}"

    # 3. Double-pass combined: Chiral cancels to 0, Faraday doubles to 2*theta_F
    r3_single = simulate_polarimetry(mode="combined", concentration_g_ml=0.25, b_field_tesla=0.50, length_cm=15.0, double_pass=False)
    r3_double = simulate_polarimetry(mode="combined", concentration_g_ml=0.25, b_field_tesla=0.50, length_cm=15.0, double_pass=True)
    assert math.isclose(r3_double.theta_chiral_out_deg, 0.0, abs_tol=1e-9)
    assert math.isclose(r3_double.theta_faraday_out_deg, 2.0 * r3_single.theta_faraday_single_deg, rel_tol=1e-6)

    # 4. Malus's law at peak and crossed extinction
    r_peak = simulate_polarimetry(mode="chiral", concentration_g_ml=0.20, length_cm=10.0, analyzer_deg=66.5 * 0.20 * 1.0)
    assert math.isclose(r_peak.transmittance, 1.0, abs_tol=1e-6)
    r_null = simulate_polarimetry(mode="chiral", concentration_g_ml=0.20, length_cm=10.0, analyzer_deg=66.5 * 0.20 * 1.0 + 90.0)
    assert math.isclose(r_null.transmittance, 0.0, abs_tol=1e-6)

    print("[PASS] Physics engine unit assertions passed (Biot, Faraday, Double-Pass, Malus).")


if __name__ == "__main__":
    check_structure()
    check_quiz_json("experiment/pretest.json")
    check_quiz_json("experiment/posttest.json")
    check_physics()
    print("\nALL VALIDATION CHECKS PASSED!")
