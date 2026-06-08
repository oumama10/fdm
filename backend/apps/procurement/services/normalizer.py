import re


def normalize_designation(raw: str) -> str:
    """Clean and normalize a raw designation for storage in designation_normalisee.

    Keeps designation_brute unchanged — only the result of this function is stored
    in designation_normalisee.
    """
    if not raw:
        return ""

    text = str(raw).strip()

    # Collapse multiple spaces into one
    text = re.sub(r"\s+", " ", text)

    # Remove leading/trailing special chars
    text = text.strip(".-_/\\|*#@").strip()

    # Remove repeated special chars inside text (e.g. "--" → "-", "//" → "/")
    text = re.sub(r"([.\-_/\\|*#@])\1+", r"\1", text)

    # Lowercase everything, then capitalize first letter only
    if text:
        text = text[0].upper() + text[1:].lower()

    return text[:255]
