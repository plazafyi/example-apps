"""Parse OSM maxheight and maxweight tag values into metric numbers."""

import re

# Pattern for imperial heights like 14'6", 15', 14'6
_IMPERIAL_RE = re.compile(r"""(\d+)'(?:\s*(\d+)(?:"|''|in)?)?""")


def parse_height(value: str) -> float | None:
    """Parse a maxheight tag value into meters.

    Handles formats:
      "4.5"       -> 4.5
      "4.5 m"     -> 4.5
      "14'6\""    -> 4.42 (approx)
      "15'"       -> 4.572
      "none"      -> None (no restriction)
      "default"   -> None (no restriction)
    """
    if not value:
        return None

    value = value.strip().lower()

    if value in ("none", "default", "unsigned", "below_default"):
        return None

    # Try imperial: feet'inches"
    m = _IMPERIAL_RE.match(value)
    if m:
        feet = int(m.group(1))
        inches = int(m.group(2)) if m.group(2) else 0
        return feet * 0.3048 + inches * 0.0254

    # Strip metric suffix
    cleaned = value.replace("m", "").replace("meter", "").replace("metres", "").strip()

    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_weight(value: str) -> float | None:
    """Parse a maxweight tag value into metric tonnes.

    Handles formats:
      "7.5"       -> 7.5
      "7.5 t"     -> 7.5
      "7.5t"      -> 7.5
      "16000 lbs" -> 7.26 (approx)
      "none"      -> None
    """
    if not value:
        return None

    value = value.strip().lower()

    if value in ("none", "default"):
        return None

    # Pounds
    if "lb" in value:
        cleaned = value.replace("lbs", "").replace("lb", "").replace(",", "").strip()
        try:
            return float(cleaned) * 0.000453592
        except ValueError:
            return None

    # Short tons (US)
    if "st" in value and "t" not in value.replace("st", ""):
        cleaned = value.replace("st", "").strip()
        try:
            return float(cleaned) * 0.907185
        except ValueError:
            return None

    # Strip metric suffix
    cleaned = value.replace("t", "").replace("tonne", "").replace("tonnes", "").strip()

    try:
        return float(cleaned)
    except ValueError:
        return None


def meters_to_imperial(meters: float) -> str:
    """Convert meters to feet and inches string, e.g. 4.42 -> 14'6\"."""
    total_inches = meters / 0.0254
    feet = int(total_inches // 12)
    inches = int(round(total_inches % 12))
    if inches == 12:
        feet += 1
        inches = 0
    if inches == 0:
        return f"{feet}'"
    return f"""{feet}'{inches}\" """


def meters_to_display(meters: float) -> str:
    """Format height for display: metric + imperial."""
    imperial = meters_to_imperial(meters).strip()
    return f"{meters:.1f}m ({imperial})"
