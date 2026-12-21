# Builds forest-kit.js (computers) and forest-kit-s.js (phones): photographed plants, mossy rocks, bark, leaves
# and forest floor from Poly Haven (polyhaven.com, all CC0), packed as text so the page also works when opened from a folder.
#
#   python -I tools/forest_kit.py            downloads what is missing into tools/kit_cache, then builds both files
#
# Shapes are kept in compact form (positions as 16-bit steps within their box, normals as 8-bit, texture places as floats).
# Each leaf photograph is joined with its cut-out map into one picture with transparency; Chrome does the picture work.
import json, os, sys, struct, base64, math, urllib.request, subprocess, threading, tempfile, time, http.server, functools

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); CACHE = os.path.join(HERE, "kit_cache")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
API = "https://api.polyhaven.com/files/"
# name: (which shapes to keep, by index; None = all), leaves cut out? , for phones too?
MODELS = {
    "fern_02": (None, True, True),
    "calathea_orbifolia_01": (None, True, True),
    "anthurium_botany_01": ([3, 4, 5], True, False),
    "shrub_02": (None, True, False),
    "rock_moss_set_01": (None, False, True),
}
TEXTURES = {"leaves_forest_ground": ["Diffuse", "nor_gl"], "bark_platanus": ["Diffuse", "nor_gl"]}

def get(url, path):
    if os.path.exists(path) or os.path.exists(path + "_"): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; forest-kit-builder)"})
    with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f: f.write(r.read())

def local(path): return path if os.path.exists(path) else path + "_"

def fetch():
    for name in list(MODELS) + list(TEXTURES) + ["island_tree_01"]:
        info = os.path.join(CACHE, name, "files.json"); get(API + name, info); d = json.load(open(local(info), encoding="utf-8"))
        if name in MODELS:
            g = d["gltf"]["1k"]["gltf"]; get(g["url"], os.path.join(CACHE, name, name + ".gltf"))
            for k, v in g["include"].items(): get(v["url"], os.path.join(CACHE, name, k))
            if MODELS[name][1]: get(d["Alpha"]["1k"]["jpg"]["url"], os.path.join(CACHE, name, "textures", name + "_alpha_1k.jpg"))
        elif name in TEXTURES:
            for k in TEXTURES[name]: u = d[k]["1k"]["jpg"]["url"]; get(u, os.path.join(CACHE, name, u.split("/")[-1]))
        else: # the leaves of a tree, for the roof of the forest
            for k in ("leaves_diff", "leaves_nor_gl", "leaves_alpha"): u = d[k]["1k"]["jpg"]["url"]; get(u, os.path.join(CACHE, name, u.split("/")[-1]))

def quat(q, v):
    x, y, z, w = q; vx, vy, vz = v
    tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
    return (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))

def shapes(name, keep):
    path = local(os.path.join(CACHE, name, name + ".gltf")); j = json.load(open(path, encoding="utf-8"))
    buf = open(local(os.path.join(CACHE, name, j["buffers"][0]["uri"])), "rb").read()
    def read(ai):
        a = j["accessors"][ai]; bv = j["bufferViews"][a["bufferView"]]; o = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]; f = {5126: "f", 5123: "H", 5125: "I"}[a["componentType"]]
        size = struct.calcsize(f); stride = bv.get("byteStride", size * n)
        return [struct.unpack_from("<" + f * n, buf, o + i * stride) for i in range(a["count"])]
    rot = {n["mesh"]: n.get("rotation") for n in j["nodes"] if "mesh" in n}
    out = []
    for mi, m in enumerate(j["meshes"]):
        if keep is not None and mi not in keep: continue
        p = m["primitives"][0]; P = read(p["attributes"]["POSITION"]); Nn = read(p["attributes"]["NORMAL"]); U = read(p["attributes"]["TEXCOORD_0"]); I = [i[0] for i in read(p["indices"])]
        if rot.get(mi): q = rot[mi]; P = [quat(q, v) for v in P]; Nn = [quat(q, v) for v in Nn]
        lo = [min(v[k] for v in P) for k in range(3)]; hi = [max(v[k] for v in P) for k in range(3)]
        cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2; P = [(v[0] - cx, v[1] - lo[1], v[2] - cz) for v in P] # stands on its own foot, centred
        lo = [min(v[k] for v in P) for k in range(3)]; hi = [max(v[k] for v in P) for k in range(3)]; span = [max(1e-6, hi[k] - lo[k]) for k in range(3)]
        pos = b"".join(struct.pack("<3h", *[round((v[k] - lo[k]) / span[k] * 65535) - 32768 for k in range(3)]) for v in P)
        nrm = b"".join(struct.pack("<3b", *[max(-127, min(127, round(c / (math.sqrt(sum(x * x for x in n)) or 1) * 127))) for c in n]) for n in Nn)
        uv = b"".join(struct.pack("<2f", u[0], u[1]) for u in U)
        idx = struct.pack("<%dH" % len(I), *I) if len(P) < 65536 else struct.pack("<%dI" % len(I), *I)
        out.append({"n": len(P), "t": len(I), "lo": [round(x, 5) for x in lo], "span": [round(x, 5) for x in span], "big": len(P) >= 65536,
                    "data": base64.b64encode(pos + nrm + b"\0" * (-(len(pos) + len(nrm)) % 4) + uv + idx).decode()}) # texture places start on a 4-byte boundary
    return out

PAGE = """<!doctype html><meta charset=utf-8><script>
(async()=>{ const jobs=%s, out={};
  const pic=async(u)=>{ const r=await fetch(u); return await createImageBitmap(await r.blob()); };
  for(const [key,size,col,alpha,q] of jobs){ const c=new OffscreenCanvas(size,size), x=c.getContext('2d'); x.drawImage(await pic(col),0,0,size,size);
    if(alpha){ const a=new OffscreenCanvas(size,size), y=a.getContext('2d'); y.drawImage(await pic(alpha),0,0,size,size); const d=x.getImageData(0,0,size,size), m=y.getImageData(0,0,size,size).data; for(let i=0;i<d.data.length;i+=4) d.data[i+3]=m[i]; x.putImageData(d,0,0); }
    const b=await c.convertToBlob({type:'image/webp',quality:q}); out[key]=await new Promise(r=>{const f=new FileReader(); f.onload=()=>r(f.result); f.readAsDataURL(b);}); }
  await fetch('/done',{method:'POST',body:JSON.stringify(out)}); })();
</script>"""

def pictures(jobs):
    got = {}
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s):
            if s.path == "/page.html": b = (PAGE % json.dumps(jobs)).encode(); s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(b); return
            p = local(os.path.join(CACHE, s.path.lstrip("/").replace("/", os.sep)))
            if not os.path.exists(p): s.send_response(404); s.end_headers(); return
            s.send_response(200); s.send_header("Content-Type", "image/jpeg"); s.end_headers(); s.wfile.write(open(p, "rb").read())
        def do_POST(s): got.update(json.loads(s.rfile.read(int(s.headers["Content-Length"])))); s.send_response(200); s.end_headers()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    prof = tempfile.mkdtemp(); ch = subprocess.Popen([CHROME, "--headless=new", "--user-data-dir=" + prof, "--no-first-run", f"http://127.0.0.1:{srv.server_port}/page.html"], stderr=subprocess.DEVNULL)
    for _ in range(600):
        if got: break
        time.sleep(.2)
    ch.kill(); srv.shutdown()
    if not got: sys.exit("Chrome did not finish the pictures")
    return got

def build(phone):
    size = 512 if phone else 1024; jobs = []
    for name, (keep, cut, on_phone) in MODELS.items():
        if phone and not on_phone: continue
        jobs.append([name + ".col", size, f"{name}/textures/{name}_diff_1k.jpg", f"{name}/textures/{name}_alpha_1k.jpg" if cut else None, .82])
        jobs.append([name + ".nor", size // 2 if phone else size, f"{name}/textures/{name}_nor_gl_1k.jpg", None, .8])
    jobs += [["ground.col", size, "leaves_forest_ground/leaves_forest_ground_diff_1k.jpg", None, .8], ["ground.nor", size // 2, "leaves_forest_ground/leaves_forest_ground_nor_gl_1k.jpg", None, .78],
             ["bark.col", size // 2, "bark_platanus/bark_platanus_diff_1k.jpg", None, .8], ["bark.nor", size // 2, "bark_platanus/bark_platanus_nor_gl_1k.jpg", None, .78],
             ["leaves.col", size, "island_tree_01/island_tree_01_leaves_diff_1k.jpg", "island_tree_01/island_tree_01_leaves_alpha_1k.jpg", .82]]
    pics = pictures(jobs); kit = {"pics": pics, "models": {}}
    for name, (keep, cut, on_phone) in MODELS.items():
        if phone and not on_phone: continue
        kit["models"][name] = {"cut": cut, "shapes": shapes(name, keep)}
    out = os.path.join(ROOT, "forest-kit-s.js" if phone else "forest-kit.js")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Made by tools/forest_kit.py from Poly Haven (polyhaven.com), all CC0: " + ", ".join(list(MODELS) + list(TEXTURES) + ["island_tree_01 (leaves)"]) + ".\n")
        f.write("window.FOREST_KIT = " + json.dumps(kit, separators=(",", ":")) + ";\n")
    print(out, round(os.path.getsize(out) / 1e6, 2), "MB")

if __name__ == "__main__":
    if len(sys.argv) > 1: CACHE = os.path.abspath(sys.argv[1])
    fetch(); build(False); build(True)
