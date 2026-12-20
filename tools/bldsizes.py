#!/usr/bin/env python3
"""Corrects building footprints in arcade/satisfactory/buildings.json with the sizes on the Satisfactory Wiki.

The game's clearance boxes (from satisfactory-logistics) are often only part of a building (the Space Elevator's
covers a third of it). For every building (not foundations/walls) whose wiki page has an infobox size, the box is
resized to the wiki's width x length around the box's own centre, keeping its long side on the same axis.
Run from the repo root:  python3 tools/bldsizes.py  (add --dry to only print the changes)."""
import json, re, sys, urllib.parse, urllib.request

PATH = "arcade/satisfactory/buildings.json"
API = "https://satisfactory.wiki.gg/api.php"
# the wiki's size here is the whole well area, not the extractor
SKIP = {"Resource Well Extractor"}
# boxes that sit on the building's pivot (the clearance box leans to one side; foundation pads built around a Space
# Elevator are centred on the pivot)
CENTRE = {"Space Elevator"}

def fetch(titles):
    q = urllib.parse.urlencode({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main",
                                "redirects": 1, "format": "json", "titles": "|".join(titles)})
    req = urllib.request.Request(API + "?" + q, headers={"User-Agent": "tds-production-line-map/1.0"})
    d = json.load(urllib.request.urlopen(req, timeout=60))["query"]
    back = {}
    for r in d.get("normalized", []) + d.get("redirects", []):
        back[r["to"]] = back.get(r["from"], r["from"])
    out = {}
    for p in d.get("pages", {}).values():
        if "revisions" not in p:
            continue
        t = p["revisions"][0]["slots"]["main"]["*"]
        w = re.search(r"size_width\s*=\s*([\d.]+)", t)
        l = re.search(r"size_length\s*=\s*([\d.]+)", t)
        if w and l:
            name = p["title"]
            while name in back and back[name] != name:
                name = back[name]
            out[name] = (float(w.group(1)), float(l.group(1)))
    return out

def main():
    dry = "--dry" in sys.argv
    data = json.load(open(PATH))
    B = data["b"]
    names = sorted({v[5] for v in B.values() if v[4] not in (7,)})
    sizes = {}
    for i in range(0, len(names), 40):
        sizes.update(fetch(names[i:i + 40]))
    changed = 0
    for k, v in B.items():
        if v[4] == 7 or v[5] not in sizes or v[5] in SKIP:
            continue
        w, l = sizes[v[5]]
        x0, y0, x1, y1 = v[:4]
        cx, cy = (0, 0) if v[5] in CENTRE else ((x0 + x1) / 2, (y0 + y1) / 2)
        a, b = sorted((w * 100, l * 100))
        sx, sy = (a, b) if (x1 - x0) <= (y1 - y0) else (b, a)
        nb = [round(cx - sx / 2), round(cy - sy / 2), round(cx + sx / 2), round(cy + sy / 2)]
        if max(abs(p - q) for p, q in zip(nb, v[:4])) > 50:
            print(f"{v[5]:34s} {(x1-x0)/100:5.1f} x {(y1-y0)/100:5.1f}  ->  {sx/100:5.1f} x {sy/100:5.1f}")
            changed += 1
        v[:4] = nb
    print(f"{changed} footprints changed, {len(sizes)} sizes found on the wiki")
    if not dry:
        data["src"] = ("Building footprints and names from the game's Docs file as shipped in satisfactory-logistics (MIT); "
                       "sizes corrected from the Satisfactory Wiki infoboxes (CC BY-NC-SA 3.0) by tools/bldsizes.py.")
        json.dump(data, open(PATH, "w"), separators=(",", ":"))

main()
