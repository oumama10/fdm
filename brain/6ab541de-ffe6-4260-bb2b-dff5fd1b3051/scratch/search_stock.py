import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

filepath = r"c:\Users\n\fdm\frontend\src\pages\gestionnaire\StockPage.jsx"
with open(filepath, "r", encoding="utf-8") as f:
    lines = f.readlines()

patterns = ["affectation", "reaffectation", "destinataire", "etablissement", "batiment", "suivi"]

for i, line in enumerate(lines, 1):
    matched = [p for p in patterns if re.search(r'\b' + p + r'\b', line, re.IGNORECASE)]
    if matched:
        print(f"Line {i}: {line.strip()} (Matched: {', '.join(matched)})")
