import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

filepath = r"c:\Users\n\fdm\frontend\src\pages\gestionnaire\StockPage.jsx"
with open(filepath, "r", encoding="utf-8") as f:
    lines = f.readlines()

for i, line in enumerate(lines, 1):
    if "getBatiments" in line or "batsQ" in line:
        print(f"Line {i}: {line.strip()}")
