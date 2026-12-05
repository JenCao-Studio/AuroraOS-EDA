import json, re, collections
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
# usage: python build_pinmap.py <path to extracted auroraos-all.epru>
EPRU = sys.argv[1]
epru = open(EPRU, encoding="utf-8", errors="ignore").read().split("\n")
net = json.load(open(os.path.join(ROOT, "manufacturing", "Netlist_auroraos-all_V1.0.enet"), encoding="utf-8"))

# part -> parentId -> {key: value}
attrs = collections.defaultdict(lambda: collections.defaultdict(dict))
for l in epru:
    if not l.startswith('{"type":"ATTR"'): continue
    try:
        _, body = l.split("||", 1)
        o = json.loads(body.rstrip("\r|"))
    except Exception:
        continue
    k = o.get("key")
    if k in ("Pin Name", "Pin Number"):
        attrs[o.get("partId")][o.get("parentId")][k] = o.get("value")

# part name (no .1) -> {number: name}
pinname = collections.defaultdict(dict)
for part, d in attrs.items():
    base = part.rsplit(".", 1)[0] if part else part
    for pid, kv in d.items():
        if "Pin Number" in kv and "Pin Name" in kv:
            pinname[base][str(kv["Pin Number"])] = kv["Pin Name"]

out = {}
for cid, c in net["components"].items():
    des = c["props"].get("Designator")
    dev = c["props"].get("Manufacturer Part") or c["props"].get("Value") or ""
    pins = {}
    for num, p in c.get("pinInfoMap", {}).items():
        pins[num] = {"net": p.get("net") or "", "name": p.get("name") or ""}
    out[des] = {"part": dev, "pins": pins}

# match symbol pin names by Manufacturer Part (partId begins with part)
def lookup(part, num):
    for b, m in pinname.items():
        if b.upper().startswith(part.upper().split("/")[0].split(",")[0]) or part.upper().startswith(b.upper()):
            if num in m: return m[num]
    return ""

for des, v in out.items():
    for num, p in v["pins"].items():
        if not p["name"]:
            p["name"] = lookup(v["part"], num)

json.dump({"parts_found": sorted(pinname.keys())[:80], "U1_sample": dict(list(out["U1"]["pins"].items())[:5])},
          open(os.devnull, "w"), ensure_ascii=False, indent=1)
json.dump(out, open(os.path.join(HERE, "pinmap.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(len(out), "components;", "parts with pin names:", len(pinname))
print(out["U1"]["pins"].get("34"), out["U1"]["pins"].get("2"))

