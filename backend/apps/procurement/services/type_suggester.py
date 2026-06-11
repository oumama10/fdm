import re
import unicodedata


def normalize_for_matching(text: str) -> str:
    """Normalize text for reliable keyword matching.

    Lowercases, removes accents, strips punctuation, collapses whitespace,
    and removes common French noise words that interfere with matching.
    """
    text = text.lower()

    # Remove accents (é→e, à→a, ç→c, etc.)
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")

    # Remove punctuation
    text = re.sub(r"[^\w\s]", " ", text)

    # Collapse whitespace
    text = re.sub(r"\s+", " ", text).strip()

    # Remove common noise words that interfere with matching
    NOISE_WORDS = {
        "de", "du", "des", "le", "la", "les",
        "un", "une", "pour", "avec", "sans",
        "type", "modele", "ref", "reference",
        "lot", "pack", "kit", "set", "boite",
    }
    words = text.split()
    # Keep noise words only when the phrase is very short (≤ 2 words),
    # so single-word designations like "boite" are not erased.
    words = [w for w in words if w not in NOISE_WORDS or len(words) <= 2]

    return " ".join(words)


CONSOMMABLE_KEYWORDS = [
    "papier", "ramette", "stylo", "crayon",
    "cartouche", "encre", "toner", "chemise",
    "classeur", "enveloppe", "gant", "masque",
    "desinfectant", "savon", "seringue",
    "compresse", "sparadrap", "coton",
    "cafe", "sucre", "nettoyant", "produit",
    "feuille", "cahier", "agrafe", "scotch",
    "ruban", "pile", "ampoule", "detergent",
    "liquide", "poudre", "gel", "tube",
    "flacon", "recharge", "consommable",
    "fourniture", "stylet", "correcteur",
    "surligneur", "trombone", "punaise",
    "colle", "ciseaux", "regle", "gomme",
]

BIEN_INVENTAIRE_KEYWORDS = [
    "ordinateur", "laptop", "portable",
    "imprimante", "scanner", "ecran",
    "moniteur", "clavier", "souris",
    "bureau", "chaise", "armoire",
    "climatiseur", "projecteur", "tableau",
    "telephone", "serveur", "onduleur",
    "switch", "routeur", "appareil",
    "microscope", "centrifugeuse",
    "autoclave", "balance", "refrigerateur",
    "congelateur", "four", "machine",
    "pompe", "moteur", "generateur",
    "camera", "television", "meuble",
    "etagere", "rack", "batterie",
    "disque", "stockage", "tablette",
    "photocopieur", "fax", "lampe",
    "ventilateur", "ups", "hub",
]


def suggest_type(designation_normalisee: str) -> str:
    """Suggest a type_detecte value from a normalized designation.

    Checks bien_inventaire keywords first (more specific), then consommable.
    Returns "" when no keyword matches — gestionnaire must classify manually.
    Purely deterministic; no ML or LLM involved.
    """
    text = normalize_for_matching(designation_normalisee)

    # Check bien_inventaire first (more specific)
    for keyword in BIEN_INVENTAIRE_KEYWORDS:
        if keyword in text:
            return "bien_inventaire"

    # Then check consommable
    for keyword in CONSOMMABLE_KEYWORDS:
        if keyword in text:
            return "consommable"

    return ""
