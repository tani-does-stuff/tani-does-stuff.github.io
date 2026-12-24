#!/usr/bin/env python3
"""Builds the Codex's extra data (arcade/satisfactory/codex.json) and its icon sheet (codex-icons.png).

Source: greeny/SatisfactoryTools (data/data1.0.json and the item icons). The icons are Coffee Stain's in-game
art, restyled here into small pixel stickers. Space Elevator phase costs are from satisfactory.wiki.gg
(Template:Project Assembly phases). Needs Pillow. usage: python3 tools/satcodex.py
"""
import io, json, os, urllib.request
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "arcade", "satisfactory")
RAW = "https://raw.githubusercontent.com/greeny/SatisfactoryTools/master/"
get = lambda p: urllib.request.urlopen(urllib.request.Request(RAW + p, headers={"User-Agent": "codex-build"}), timeout=30).read()

game = json.loads(get("data/data1.0.json"))
data = json.load(open(os.path.join(OUT, "data.json")))
by_name = {v["name"]: v for v in game["items"].values()}
recipe_by_name = {r["name"]: c for c, r in game["recipes"].items()}

PHASES = [
    ("Distribution Platform", "Tiers 3 and 4", [("Smart Plating", 50)]),
    ("Construction Dock", "Tiers 5 and 6", [("Smart Plating", 1000), ("Versatile Framework", 1000), ("Automated Wiring", 100)]),
    ("Main Body", "Tiers 7 and 8", [("Versatile Framework", 2500), ("Modular Engine", 500), ("Adaptive Control Unit", 100)]),
    ("Propulsion", "Tier 9", [("Assembly Director System", 500), ("Magnetic Field Generator", 500), ("Thermal Propulsion Rocket", 250), ("Nuclear Pasta", 100)]),
    ("Assembly", "Project Assembly launch", [("Nuclear Pasta", 1000), ("Biochemical Sculptor", 1000), ("AI Expansion Server", 256), ("Ballistic Warp Drive", 200)]),
]
ids = {v["n"]: k for k, v in data["items"].items()}

# items: description, stack, sink points, energy
items, missing = {}, []
for i, v in data["items"].items():
    g = by_name.get(v["n"])
    if not g:
        missing.append(v["n"]); continue
    items[i] = {"d": g.get("description", "").replace("\r", "").strip(), "s": g.get("stackSize", 0),
                "k": g.get("sinkPoints", 0), "e": g.get("energyValue", 0)}

# milestones per tier, and what unlocks each recipe
name_of = lambda cls: game["items"].get(cls, {}).get("name", "")
cls_to_id = {game["recipes"][c]["name"]: c for c in game["recipes"]}
rec_by_cls = {}
for r in data["recipes"]:
    c = recipe_by_name.get(r["n"]) or recipe_by_name.get("Alternate: " + r["n"])
    if c: rec_by_cls[c] = r["id"]
tiers, unlock = [], {}
for s in sorted(game["schematics"].values(), key=lambda s: (s.get("tier", 0), s.get("time", 0), s["name"])):
    t, tier = s["type"], s.get("tier", 0)
    where = {"EST_Milestone": f"Tier {tier}: ", "EST_Tutorial": "HUB upgrade: ", "EST_MAM": "MAM research: ",
             "EST_Alternate": "Hard drive: ", "EST_ResourceSink": "AWESOME Shop: "}.get(t, "")
    got = [rec_by_cls[c] for c in s.get("unlock", {}).get("recipes", []) if c in rec_by_cls]
    for r in got:
        unlock.setdefault(r, "Hard drive" if t == "EST_Alternate" else where + s["name"])
    if t == "EST_Milestone":
        tiers.append({"t": tier, "n": s["name"],
                      "c": [[ids[name_of(c["item"])], int(c["amount"])] for c in s["cost"] if name_of(c["item"]) in ids],
                      "r": got})

# icons: one sheet, 48px cells. Shrunk, colour-reduced, hard edged, black outline.
CELL, COLS = 48, 13
order = sorted(data["items"], key=lambda i: data["items"][i]["n"])
sheet = Image.new("RGBA", (CELL * COLS, CELL * ((len(order) + COLS - 1) // COLS)), (0, 0, 0, 0))
at = {}
for i in order:
    g = by_name.get(data["items"][i]["n"])
    try:
        im = Image.open(io.BytesIO(get(f"www/assets/images/items/{g['icon']}_64.png"))).convert("RGBA")
    except Exception:
        missing.append("icon: " + data["items"][i]["n"]); continue
    im = im.crop(im.getbbox()); im.thumbnail((CELL - 6, CELL - 6), Image.LANCZOS)
    a = im.getchannel("A").point(lambda v: 255 if v > 110 else 0)
    col = im.convert("RGB").quantize(20, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    pos = ((CELL - im.width) // 2, (CELL - im.height) // 2)
    mask = Image.new("L", (CELL, CELL), 0); mask.paste(a, pos)
    edge = mask.filter(ImageFilter.MaxFilter(5))
    cell.paste((29, 20, 12, 255), (0, 0), edge)
    cell.paste(col, pos, a)
    n = len(at); at[i] = n
    sheet.paste(cell, (n % COLS * CELL, n // COLS * CELL))
sheet.quantize(255, method=Image.FASTOCTREE).save(os.path.join(OUT, "codex-icons.png"), optimize=True)

json.dump({"cols": COLS, "rows": sheet.height // CELL, "icon": at, "items": items, "unlock": unlock, "tiers": tiers,
           "phases": [{"n": n, "u": u, "c": [[ids[x], q] for x, q in c]} for n, u, c in PHASES]},
          open(os.path.join(OUT, "codex.json"), "w"), separators=(",", ":"))
print(len(at), "icons,", len(items), "items,", len(unlock), "of", len(data["recipes"]), "recipes with an unlock,", len(tiers), "milestones")
print("missing:", missing)
print("recipes without unlock:", [r["n"] for r in data["recipes"] if r["id"] not in unlock][:30])
