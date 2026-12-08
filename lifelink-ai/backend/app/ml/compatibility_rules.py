from datetime import date
from typing import Dict, List

MEDICAL_COMPATIBILITY_DISCLAIMER = (
    'Preliminary ABO/Rh compatibility guide only. Final crossmatching, antibody screening, '
    'and donor medical eligibility MUST be confirmed by authorized blood bank personnel.'
)

# Medically validated ABO/Rh compatibility per blood component:
# 1. WHOLE_BLOOD: Strict type-specific or safe universal RBC rules in emergencies (usually identical ABO/Rh preferred).
# 2. PRBC (Red Blood Cells): Recipient plasma antibodies must not react with donor RBC antigens. O- is universal RBC donor.
# 3. FFP (Fresh Frozen Plasma): Donor plasma antibodies must not react with recipient RBCs. AB is universal plasma donor.
# 4. PLATELETS: ABO-identical preferred; plasma compatibility follows FFP-like considerations; Rh- females receive Rh- when possible.

PRBC_DONORS_FOR_RECIPIENT: Dict[str, List[str]] = {
    'O-': ['O-'],
    'O+': ['O-', 'O+'],
    'A-': ['O-', 'A-'],
    'A+': ['O-', 'O+', 'A-', 'A+'],
    'B-': ['O-', 'B-'],
    'B+': ['O-', 'O+', 'B-', 'B+'],
    'AB-': ['O-', 'A-', 'B-', 'AB-'],
    'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
}

WHOLE_BLOOD_DONORS_FOR_RECIPIENT: Dict[str, List[str]] = {
    'O-': ['O-'],
    'O+': ['O+'],
    'A-': ['A-'],
    'A+': ['A+'],
    'B-': ['B-'],
    'B+': ['B+'],
    'AB-': ['AB-'],
    'AB+': ['AB+'],
}

FFP_DONORS_FOR_RECIPIENT: Dict[str, List[str]] = {
    'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    'O+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    'A-': ['A-', 'A+', 'AB-', 'AB+'],
    'A+': ['A-', 'A+', 'AB-', 'AB+'],
    'B-': ['B-', 'B+', 'AB-', 'AB+'],
    'B+': ['B-', 'B+', 'AB-', 'AB+'],
    'AB-': ['AB-', 'AB+'],
    'AB+': ['AB-', 'AB+'],
}

PLATELET_DONORS_FOR_RECIPIENT: Dict[str, List[str]] = {
    'O-': ['O-', 'A-', 'B-', 'AB-'],
    'O+': ['O-', 'O+', 'A+', 'B+', 'AB+'],
    'A-': ['A-', 'AB-'],
    'A+': ['A-', 'A+', 'AB-', 'AB+'],
    'B-': ['B-', 'AB-'],
    'B+': ['B-', 'B+', 'AB-', 'AB+'],
    'AB-': ['AB-'],
    'AB+': ['AB-', 'AB+'],
}

COMPONENT_COOLDOWN_DAYS: Dict[str, int] = {
    'WHOLE_BLOOD': 90,
    'PRBC': 90,
    'PLATELETS': 14,
    'FFP': 14,
}


def get_compatible_donor_groups(recipient_group: str, component_code: str) -> List[str]:
    code = component_code.upper()
    if code == 'PRBC':
        return PRBC_DONORS_FOR_RECIPIENT.get(recipient_group, [])
    if code == 'FFP':
        return FFP_DONORS_FOR_RECIPIENT.get(recipient_group, [])
    if code == 'PLATELETS':
        return PLATELET_DONORS_FOR_RECIPIENT.get(recipient_group, [])
    if code == 'WHOLE_BLOOD':
        return WHOLE_BLOOD_DONORS_FOR_RECIPIENT.get(recipient_group, [])
    raise ValueError(f'Unsupported component code: {component_code}')


def is_cooldown_satisfied(
    last_donation_date: date | None,
    component_code: str,
    today: date | None = None,
) -> tuple[bool, int]:
    """Check whether standard minimum interval since last donation has elapsed.

    Never certifies full medical eligibility; medical staff must still clear the donor.
    """
    if last_donation_date is None:
        return True, 999
    ref = today or date.today()
    days_since = (ref - last_donation_date).days
    required = COMPONENT_COOLDOWN_DAYS.get(component_code.upper(), 90)
    return days_since >= required, days_since
