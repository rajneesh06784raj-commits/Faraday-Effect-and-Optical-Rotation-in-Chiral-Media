"""
Physics Engine for:
Faraday Effect and Optical Rotation in Chiral Media

Implements:
- Biot's Law for natural optical activity in chiral media
- Drude single-term optical rotatory dispersion
- Magneto-optical Faraday rotation and Becquerel dispersion
- Combined chiral + Faraday superposition
- Double-pass reciprocity (chiral cancels, Faraday doubles)
- Malus's Law analyzer intensity transmission
"""

from __future__ import annotations

import math
from dataclasses import dataclass, asdict
from typing import Dict, List


CHIRAL_MEDIA: Dict[str, dict] = {
    "sucrose": {"name": "Sucrose (aq)", "alpha589": 66.5},
    "glucose": {"name": "D-Glucose (aq)", "alpha589": 52.7},
    "fructose": {"name": "L-Fructose (aq)", "alpha589": -92.0},
    "tartaric": {"name": "(+)-Tartaric Acid (aq)", "alpha589": 12.0},
    "turpentine": {"name": "Turpentine (pure)", "alpha589": -37.0},
}

# Verdet constant at 589 nm in rad / (T * m)
FARADAY_MEDIA: Dict[str, dict] = {
    "sf57": {"name": "SF-57 Flint Glass", "v589": 21.5},
    "tgg": {"name": "TGG Crystal", "v589": -134.0},
    "bk7": {"name": "BK7 Crown Glass", "v589": 4.2},
    "water": {"name": "Distilled Water", "v589": 3.8},
}


@dataclass
class SimulationResult:
    mode: str
    wavelength_nm: float
    length_cm: float
    concentration_g_ml: float
    b_field_tesla: float
    analyzer_deg: float
    double_pass: bool
    alpha_lambda: float
    verdet_rad_per_tm: float
    theta_chiral_single_deg: float
    theta_faraday_single_deg: float
    theta_chiral_out_deg: float
    theta_faraday_out_deg: float
    theta_net_deg: float
    circular_birefringence_dn: float
    transmittance: float
    power_mw: float

    def to_dict(self) -> dict:
        return asdict(self)


def specific_rotation(medium_key: str, wavelength_nm: float = 589.0) -> float:
    """Return specific rotation [alpha]_lambda in deg / (dm * g/mL) using Drude dispersion."""
    if medium_key not in CHIRAL_MEDIA:
        raise ValueError(f"Unknown chiral medium: {medium_key}")
    base = CHIRAL_MEDIA[medium_key]["alpha589"]
    lambda0 = 210.0
    ratio = (589.0**2 - lambda0**2) / (wavelength_nm**2 - lambda0**2)
    return base * ratio


def verdet_constant_rad(medium_key: str, wavelength_nm: float = 589.0) -> float:
    """Return Verdet constant V(lambda) in rad / (T * m) using Becquerel dispersion."""
    if medium_key not in FARADAY_MEDIA:
        raise ValueError(f"Unknown Faraday medium: {medium_key}")
    base = FARADAY_MEDIA[medium_key]["v589"]
    lambda0 = 180.0
    ratio = (589.0**2 - lambda0**2) / (wavelength_nm**2 - lambda0**2)
    return base * ratio


def simulate_polarimetry(
    mode: str = "chiral",
    chiral_key: str = "sucrose",
    faraday_key: str = "sf57",
    wavelength_nm: float = 589.0,
    concentration_g_ml: float = 0.25,
    b_field_tesla: float = 0.50,
    length_cm: float = 15.0,
    analyzer_deg: float = 0.0,
    double_pass: bool = False,
    input_power_mw: float = 10.0,
) -> SimulationResult:
    """Compute optical rotation angles, circular birefringence, and Malus's Law power."""
    if mode not in {"chiral", "faraday", "combined"}:
        raise ValueError(f"Invalid mode: {mode}")

    l_dm = length_cm / 10.0
    l_m = length_cm / 100.0

    alpha_lambda = 0.0
    verdet_rad = 0.0
    theta_chiral_single = 0.0
    theta_faraday_single = 0.0

    if mode in {"chiral", "combined"}:
        alpha_lambda = specific_rotation(chiral_key, wavelength_nm)
        theta_chiral_single = alpha_lambda * concentration_g_ml * l_dm

    if mode in {"faraday", "combined"}:
        verdet_rad = verdet_constant_rad(faraday_key, wavelength_nm)
        verdet_deg = math.degrees(verdet_rad)
        theta_faraday_single = verdet_deg * b_field_tesla * l_m

    theta_chiral_out = 0.0 if double_pass else theta_chiral_single
    theta_faraday_out = 2.0 * theta_faraday_single if double_pass else theta_faraday_single
    theta_net = theta_chiral_out + theta_faraday_out

    # Effective circular birefringence (n_L - n_R) for single pass: theta_rad = pi * dn * L / lambda
    theta_single_rad = math.radians(theta_chiral_single + theta_faraday_single)
    lambda_m = wavelength_nm * 1e-9
    dn = (theta_single_rad * lambda_m) / (math.pi * l_m) if l_m > 0 else 0.0

    delta_rad = math.radians(analyzer_deg - theta_net)
    transmittance = math.cos(delta_rad) ** 2
    power_mw = input_power_mw * transmittance

    return SimulationResult(
        mode=mode,
        wavelength_nm=wavelength_nm,
        length_cm=length_cm,
        concentration_g_ml=concentration_g_ml,
        b_field_tesla=b_field_tesla,
        analyzer_deg=analyzer_deg,
        double_pass=double_pass,
        alpha_lambda=alpha_lambda,
        verdet_rad_per_tm=verdet_rad,
        theta_chiral_single_deg=theta_chiral_single,
        theta_faraday_single_deg=theta_faraday_single,
        theta_chiral_out_deg=theta_chiral_out,
        theta_faraday_out_deg=theta_faraday_out,
        theta_net_deg=theta_net,
        circular_birefringence_dn=dn,
        transmittance=transmittance,
        power_mw=power_mw,
    )


def generate_sweep_table(mode: str = "chiral") -> List[dict]:
    """Generate a sample physics calibration dataset for demonstration or lab verification."""
    rows: List[dict] = []
    if mode == "chiral":
        for c in [0.05, 0.10, 0.20, 0.30, 0.40]:
            res = simulate_polarimetry(mode="chiral", concentration_g_ml=c, length_cm=20.0)
            rows.append(
                {
                    "c_g_ml": c,
                    "theta_deg": round(res.theta_net_deg, 3),
                    "dn": f"{res.circular_birefringence_dn:.3e}",
                }
            )
    else:
        for b in [-1.0, -0.5, 0.0, 0.5, 1.0]:
            res = simulate_polarimetry(mode="faraday", faraday_key="sf57", b_field_tesla=b, length_cm=10.0)
            rows.append(
                {
                    "b_tesla": b,
                    "theta_deg": round(res.theta_net_deg, 3),
                    "dn": f"{res.circular_birefringence_dn:.3e}",
                }
            )
    return rows


if __name__ == "__main__":
    print("=== Faraday Effect & Optical Rotation in Chiral Media (Python Physics Engine) ===")
    sample = simulate_polarimetry(
        mode="combined",
        chiral_key="sucrose",
        faraday_key="sf57",
        wavelength_nm=589.0,
        concentration_g_ml=0.25,
        b_field_tesla=0.50,
        length_cm=15.0,
        analyzer_deg=0.0,
        double_pass=False,
    )
    print("Single-pass Combined:", sample.to_dict())
    dp = simulate_polarimetry(
        mode="combined",
        chiral_key="sucrose",
        faraday_key="sf57",
        wavelength_nm=589.0,
        concentration_g_ml=0.25,
        b_field_tesla=0.50,
        length_cm=15.0,
        analyzer_deg=0.0,
        double_pass=True,
    )
    print("Double-pass Combined (Chiral cancels, Faraday doubles):", dp.to_dict())
