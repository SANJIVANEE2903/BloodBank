import math
from dataclasses import dataclass
from datetime import date
from typing import List

from app.ml.compatibility_rules import (
    MEDICAL_COMPATIBILITY_DISCLAIMER,
    get_compatible_donor_groups,
    is_cooldown_satisfied,
)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)


@dataclass
class DonorCandidate:
    donor_id: str
    profile_id: str
    display_alias: str
    blood_group: str
    is_available: bool
    medical_eligibility_confirmed: bool
    last_donation_date: date | None
    response_rate: float
    preferred_channel: str
    latitude: float
    longitude: float
    district: str


def rank_donors_for_request(
    candidates: List[DonorCandidate],
    recipient_group: str,
    component_code: str,
    target_lat: float,
    target_lon: float,
    max_distance_km: float = 50.0,
) -> List[dict]:
    compatible_groups = get_compatible_donor_groups(recipient_group, component_code)
    ranked = []

    for c in candidates:
        if not c.is_available:
            continue
        if c.blood_group not in compatible_groups:
            continue

        cooldown_ok, days_since = is_cooldown_satisfied(c.last_donation_date, component_code)
        if not cooldown_ok:
            continue

        dist = haversine_km(target_lat, target_lon, c.latitude, c.longitude)
        if dist > max_distance_km:
            continue

        distance_score = max(0.0, 1.0 - (dist / max_distance_km)) * 40.0
        response_score = min(1.0, max(0.0, c.response_rate)) * 25.0
        exact_match_bonus = 20.0 if c.blood_group == recipient_group else 12.0
        verified_bonus = 10.0 if c.medical_eligibility_confirmed else 4.0
        channel_bonus = 5.0 if c.preferred_channel in ('push', 'all') else 3.0

        total_score = round(
            min(100.0, distance_score + response_score + exact_match_bonus + verified_bonus + channel_bonus),
            2,
        )

        reasons = [
            f'{"Exact" if c.blood_group == recipient_group else "Compatible"} {c.blood_group} match for {component_code}',
            f'{dist} km from hospital',
            f'{int(c.response_rate * 100)}% historical response rate',
            'Cooldown elapsed' if c.last_donation_date else 'No recent donation recorded',
        ]
        if not c.medical_eligibility_confirmed:
            reasons.append('Pending on-site medical screening by blood bank')

        ranked.append(
            {
                'donor_id': c.donor_id,
                'display_alias': c.display_alias,
                'blood_group': c.blood_group,
                'district': c.district,
                'distance_km': dist,
                'match_score': total_score,
                'days_since_last_donation': days_since,
                'explanation': {
                    'reasons': reasons,
                    'disclaimer': MEDICAL_COMPATIBILITY_DISCLAIMER,
                },
            }
        )

    ranked.sort(key=lambda item: (-item['match_score'], item['distance_km']))
    return ranked
