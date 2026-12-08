import re
from typing import Literal, Optional
from app.schemas.domain import ExtractedEmergencyIntent

SAFETY_DISCLAIMER = (
    'LifeLink AI Assistant helps coordinate emergency blood requests and locate verified blood banks. '
    'It does not provide medical diagnoses, guarantee blood availability, or make clinical transfusion decisions.'
)

BLOOD_GROUP_PATTERNS = [
    (r'\b(ab)\s*(positive|pos|\+|पॉझिटिव्ह|पॉजिटिव)\b', 'AB+'),
    (r'\b(ab)\s*(negative|neg|\-|निगेटिव्ह|नेगेटिव)\b', 'AB-'),
    (r'\b(a)\s*(positive|pos|\+|पॉझिटिव्ह|पॉजिटिव)\b', 'A+'),
    (r'\b(a)\s*(negative|neg|\-|निगेटिव्ह|नेगेटिव)\b', 'A-'),
    (r'\b(b)\s*(positive|pos|\+|पॉझिटिव्ह|पॉजिटिव)\b', 'B+'),
    (r'\b(b)\s*(negative|neg|\-|निगेटिव्ह|नेगेटिव)\b', 'B-'),
    (r'\b(o)\s*(positive|pos|\+|पॉझिटिव्ह|पॉजिटिव)\b', 'O+'),
    (r'\b(o)\s*(negative|neg|\-|निगेटिव्ह|नेगेटिव)\b', 'O-'),
    (r'(?<![A-Za-z])(AB\+|AB-|A\+|A-|B\+|B-|O\+|O-)(?![A-Za-z])', None),
]

COMPONENT_KEYWORDS = {
    'PLATELETS': ['platelet', 'platelets', 'प्लेटलेट', 'प्लेटलेट्स', 'sdp', 'rdp'],
    'FFP': ['ffp', 'plasma', 'प्लाझ्मा', 'प्लाज्मा'],
    'PRBC': ['prbc', 'rbc', 'packed red', 'red cell', 'red cells'],
    'WHOLE_BLOOD': ['whole blood', 'रक्त', 'खून', 'blood'],
}

URGENCY_KEYWORDS = {
    'Critical': ['critical', 'emergency', 'sos', 'icu', 'trauma', 'urgent', 'तत्काळ', 'तात्काळ', 'आपातकालीन', 'गंभीर'],
    'High': ['today', 'soon', 'high', 'surgery', 'आज'],
    'Planned': ['planned', 'scheduled', 'next week'],
}


def detect_language(text: str, explicit_lang: Optional[str] = None) -> Literal['en', 'hi', 'mr']:
    if explicit_lang in ('en', 'hi', 'mr'):
        return explicit_lang  # type: ignore[return-value]
    marathi_markers = ['आहे', 'पाहिजे', 'रक्त', 'तातडीचे', 'रुग्णालय', 'पुणे']
    hindi_markers = ['चाहिए', 'खून', 'अस्पताल', 'मदद', 'तुरंत', 'है']
    if any(m in text for m in marathi_markers):
        return 'mr'
    if any(h in text for h in hindi_markers):
        return 'hi'
    return 'en'


def parse_emergency_message(message: str, explicit_lang: Optional[str] = None) -> dict:
    lang = detect_language(message, explicit_lang)
    lower = message.lower()

    # Extract blood group
    blood_group = None
    for pattern, mapped in BLOOD_GROUP_PATTERNS:
        m = re.search(pattern, message, flags=re.IGNORECASE)
        if m:
            blood_group = mapped if mapped else m.group(1).upper()
            break

    # Extract component
    component_code = None
    for code, keywords in COMPONENT_KEYWORDS.items():
        if any(k in lower or k in message for k in keywords):
            component_code = code
            break

    # Extract units
    units_needed = None
    unit_match = re.search(r'\b(\d{1,2})\s*(unit|units|bag|bags|युनिट|यूनिट)\b', lower)
    if unit_match:
        val = int(unit_match.group(1))
        if 1 <= val <= 50:
            units_needed = val

    # Extract urgency
    urgency: Literal['Critical', 'High', 'Moderate', 'Planned'] = 'Critical'
    for level, keywords in URGENCY_KEYWORDS.items():
        if any(k in lower or k in message for k in keywords):
            urgency = level  # type: ignore[assignment]
            break

    # Extract hospital & district hints
    hospital_match = re.search(r'(?:at|in|hospital|रुग्णालय|अस्पताल)\s+([A-Za-z0-9\s\.]{3,45})', message, flags=re.IGNORECASE)
    hospital_name = hospital_match.group(1).strip(' .,') if hospital_match else None
    district = 'Pune' if 'pune' in lower or 'पुणे' in message else ('Mumbai' if 'mumbai' in lower else None)

    missing_fields = []
    if not blood_group:
        missing_fields.append('blood_group')
    if not component_code:
        missing_fields.append('component_code')
    if not units_needed:
        missing_fields.append('units_needed')
    if not hospital_name:
        missing_fields.append('hospital_name')

    extracted = ExtractedEmergencyIntent(
        language=lang,
        blood_group=blood_group,  # type: ignore[arg-type]
        component_code=component_code,  # type: ignore[arg-type]
        units_needed=units_needed,
        urgency=urgency,
        hospital_name=hospital_name,
        district=district,
        missing_fields=missing_fields,
        is_ready_for_sos=len(missing_fields) == 0,
        safety_disclaimer=SAFETY_DISCLAIMER,
    )

    reply = _build_localized_reply(extracted)
    return {
        'reply': reply,
        'extracted': extracted.model_dump(),
        'fallback_used': True,
    }


def _build_localized_reply(intent: ExtractedEmergencyIntent) -> str:
    summary = (
        f"Group: {intent.blood_group or '?'}, "
        f"Component: {intent.component_code or '?'}, "
        f"Units: {intent.units_needed or '?'}, "
        f"Hospital: {intent.hospital_name or '?'}"
    )

    if intent.language == 'mr':
        if intent.is_ready_for_sos:
            return (
                f"तुमची तातडीची माहिती मिळाली ({summary}). तुम्ही आता 'Submit SOS' वर क्लिक करू शकता; "
                f"पडताळणी केलेली रक्तपेढी आणि दात्यांना तात्काळ सूचना पाठवली जाईल. {SAFETY_DISCLAIMER}"
            )
        return (
            f"मला समजलेली माहिती: {summary}. कृपया गहाळ माहिती द्या: {', '.join(intent.missing_fields)}. "
            f"{SAFETY_DISCLAIMER}"
        )

    if intent.language == 'hi':
        if intent.is_ready_for_sos:
            return (
                f"आपकी आपातकालीन जानकारी प्राप्त हो गई है ({summary})। अब आप 'Submit SOS' दबा सकते हैं ताकि "
                f"सत्यापित ब्लड बैंक और डोनर्स को तुरंत अलर्ट भेजा जा सके। {SAFETY_DISCLAIMER}"
            )
        return (
            f"मुझे यह जानकारी मिली है: {summary}। कृपया शेष विवरण दें: {', '.join(intent.missing_fields)}। "
            f"{SAFETY_DISCLAIMER}"
        )

    if intent.is_ready_for_sos:
        return (
            f"Emergency details captured ({summary}). Click 'Submit SOS' to alert verified nearby blood banks "
            f"and eligible donors immediately. {SAFETY_DISCLAIMER}"
        )
    return (
        f"Captured so far — {summary}. Please provide the missing details: {', '.join(intent.missing_fields)}. "
        f"{SAFETY_DISCLAIMER}"
    )
