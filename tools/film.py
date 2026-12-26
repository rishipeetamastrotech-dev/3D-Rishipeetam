# film.py: records the film of the walk (round 34), the full-quality walk that weaker devices are shown instead of drawing the 3D themselves.
#
#   python -I -X utf8 tools/film.py                                   both formats, every clip, into film/ (about 10 minutes each on an RTX 4060, and as long again to make the films)
#   python -I -X utf8 tools/film.py --formats tall --clips walk3,stop4  only those clips of that format; the others stay as they are in film/manifest.json
#   python -I -X utf8 tools/film.py --encode-only                     the films again from the masters kept by an earlier --keep-masters (new quality settings, no new take)
#   options: --crf-hd 26 --crf-sd 27 (lower is sharper and larger), --max-hd 30000 / --max-sd 5000 (a ceiling in kbit/s for the busiest moments, 0: none;
#            30000 keeps every hd file under the preview's 32 MiB, and the falls as sharp as their master; sd is for slow lines),
#            --out <folder> (default: film/ in the project), --work <folder> for the temporary files and masters, --keep-masters (keep each clip's master),
#            --keep (keep the reference frames, the log of every frame and the masters in the work folder, for tools/film_check.py)
# Round 35: 60 frames a second, as smooth as the live walk; every clip is first kept as a master (the size drawn, lossless after the conversion to YUV), and each tier of
# the film is made from it: hd (the full size) and sd (smaller, for slow lines; film.js chooses). The tiers have the same frames, so the player may mix them.
# The 3D's lens grain (new on every pixel in every frame) is left out of the take: a film cannot keep it, and spent its bits on it; film.js lays a grain of its own over the film.
#   to compare two takes: RP_FILM_HASH=1 puts a fingerprint of every filmed frame into <work>/<format>/<format>-frames.jsonl ("h"); RP_FILM_DUMP=38,260 saves those frames
#   (numbered from the first frame of the take) as drawn, full size, as raw-<n>.png in the same folder
#
# It needs Chrome (with a graphics card: it uses the default one) and ffmpeg with libx264 on the PATH. Python only, no packages.
# How it works: the site is served from this folder with patches applied as the files are served (the files on disk are never changed; see PATCHES).
# The page gets a clock of its own (tools/film-rec.js): the browser's own frames draw nothing, and every frame is drawn when this script asks for it, 1/60 s after
# the last. Each frame is read back from the 3D view's canvas and posted to the local server, which pipes it into ffmpeg. One take per format, in this order:
#   intro, stop0, walk0, stop1, ... walk7, stop8, change, stop9, round
# (stops 1 to 7 are the rishis, 8 the Siddha, 9 the open bundle; walk k leads from stop k to stop k+1; the change from the Siddha to the open bundle;
# the round goes round the bundle as the page below the walk is scrolled, and is scrubbed by the scroll.)
# Round 36 (the owner: "I want the exact experience I get on a powerful pc 3d ... exact time & exact experience"): after the round the take goes back up into the walk
# and films the walks back, walk7b (the Siddha to Vasishtha) ... walk0b (the first rishi to the falls), so that going back shows time going on, as the 3D does (a walk
# played backwards would show the falls running upwards). Every walk and the change also say, frame by frame, where the walker stands: "at", the seconds of easy walking
# from the start (cave3d.js effort), and "mv", how far the eye has moved along its path from the clip's first frame. The manifest carries the 3D's own effort table
# ("walk"), so the player moves its walker exactly as the 3D moves its own, and shows the frame filmed at that place.
# Re-running some clips plays the whole take again, but only films those: the take is the same every time (the chance in the page has a fixed seed), so their joins
# to the clips already there still fit. (Two takes give the same frames: in the cave bit for bit; in the forest a few pixels of a frame may differ by 1 of 255, from the graphics card.)
# Round 36, the lens: walking past falling water leaves drops on the lens, and in the 3D they dry within seconds wherever the visitor stops. A film that stops shows its frame
# as it was filmed, drops and all, for as long as he stands there; so each walk with water on the lens is also filmed dry (--dry: the same take, drawn without the drops),
# and film.js fades from the one to the other as the 3D's drops would dry. Its films are the clip's "dry" files in the manifest; its frames and data are the clip's own.
#   python -I -X utf8 tools/film.py --dry                              the dry films of every walk whose frames have water on the lens
# No film is let grow past LIMIT (the preview's largest file): one that would is made again under a lower ceiling.
# The contract with the player (film.js) is FILM_SPEC: film/manifest.json, film/<format>/<clip>.<hash8>.mp4/.json.
from __future__ import annotations
import sys, os, json, time, math, hashlib, subprocess, threading, argparse, shutil, re, glob, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from film_cdp import Site, Browser

ROOT = os.path.dirname(HERE)
FPS = 60                  # frames a second: as smooth as the live walk on a usual screen
X = FPS // 2              # the crossfade at the seam of a loop, and the plain frames of a stop added to the end of the clip before it: 0.5 s
LOOP = 6 * FPS            # a stop's loop: 6 s
BREATHS = 4               # the Siddha's loop: four of his breaths (6.4 s each, though no breath is quite as long as the last)
RAMP = FPS                # the camera's idle sway ramps out over the last second of a walk, and in over the first second of the next
T0 = 1000.0               # the clock of the take starts here (ms)
FORMATS = {               # CSS size, device scale, phone; the size of each tier of the film (hd first, the one wanted)
    "wide": dict(css=(1920, 1080), scale=1, mobile=False, tiers={"hd": (1920, 1080), "sd": (1280, 720)}),
    "tall": dict(css=(400, 800), scale=2.7, mobile=True, tiers={"hd": (960, 1920), "sd": (720, 1440)}),  # drawn at 1080 x 2160; 960 x 1920 stays within H.264 level 4.2, which phones decode
}
LEVEL = {"hd": "4.2", "sd": "4.0"}
FIELDS = ["p", "u", "z", "step", "soaked", "here", "breath", "phase", "change", "thuds", "strikes", "opened"]
CLIPS = ["intro"] + [c for k in range(9) for c in (f"stop{k}", f"walk{k}" if k < 8 else "change")] + ["stop9", "round"] + [f"walk{k}b" for k in range(8)]
STEER = ("walk", "back", "change")  # the clips that follow the visitor's scroll (round 36): their keyframes are close together, so the player can go to any frame quickly; their data says where the walker stands in each frame ("at", "mv")
GOP = {"scrub": 6, "walk": X, "back": X, "change": X}  # frames from one keyframe to the next; the rest: 2 s
LIMIT = 33_000_000        # bytes: the largest film let stand (the preview takes files up to 32 MiB, 33,554,432 bytes)
DRY = ("${wet.glsl}", "vec3 wetLens(vec2 u){ return texture2D(a,u).rgb; }")  # --dry: the last pass draws the picture as it is, with no water on the lens; the water is still reckoned frame by frame, so the take stays the same

# ---- Patches, applied as the site's files are served (recording only) ----
# main.js: no frames of its own while window.__film is set; the walk can be put at a page position without scrolling (window.__p); draw, rooms, intro are reachable;
# the carvings, the Siddha and the poster report when they are in place; a phone at the end of the walk is not drawn half as often
# cave3d.js: the camera's time-based idle sway is multiplied by window.__idle (0..1); the sharpness ladder is off; the canvas has exactly the size of the screen;
# what the recorder needs to know of every frame is in window.__f
# lens-water.js: window.__wetK, 0 once nothing at all is on the lens; shrine3d.js: window.__writing, while the words of the palm leaves are written
PATCHES = {
    "main.js": [
        ("const p = progress(), c = Math.min(1, p * 9.4)", "const p = window.__p ?? progress(), c = Math.min(1, p * 9.4)"),
        ("function ask() { if (!queued) {", "function ask() { if (window.__film) return; if (!queued) {"),
        ("const draw = (t) => {", "const draw = window.__draw = (t) => {"),
        ("const rooms = () =>", "const rooms = window.__rooms = () =>"),
        ("const rest = (cave.phone || cave.q > 0) && p === 1", "const rest = !window.__film && (cave.phone || cave.q > 0) && p === 1"),
        ("cave.render(p, t, c * c * (3 - 2 * c), rooms(), rest, intro);", "window.__mj = { intro, warm, p }; cave.render(p, t, c * c * (3 - 2 * c), rooms(), rest, intro);"),
        ("view.carve(async", "window.__carved = view.carve(async"),
        ("view.enshrine(async", "window.__enshrined = view.enshrine(async"),
    ],
    "cave3d.js": [
        ("const took = last ? (t - last) / 1000 : 0, dt = Math.min(.1, took) || 0; last = t;", "const took = last ? (t - last) / 1000 : 0, dt = Math.min(.1, took) || 0; last = t; const idle = window.__idle ?? 1; window.__renders = (window.__renders || 0) + 1;"),
        ("turn = here * Math.sin(s * .25) * .06;", "turn = here * Math.sin(s * .25) * .06 * idle;"),
        ("+ Math.sin(s * 1.25) * .007 + noise(s * .4, 3, 1) * .016 * inside;", "+ (Math.sin(s * 1.25) * .007 + noise(s * .4, 3, 1) * .016 * inside) * idle;"),
        ("noise(s * .33, 7, 2) * .03 * inside", "noise(s * .33, 7, 2) * .03 * inside * idle"),
        ("look.x += (noise(s * .21, 1, 5) * .3 + ", "look.x += (noise(s * .21, 1, 5) * .3 * idle + "),
        ("look.y += (noise(s * .26, 6, 3) * .16 - .12) * inside;", "look.y += (noise(s * .26, 6, 3) * .16 * idle - .12) * inside;"),
        ("noise(s * .3, 2, 8) * .008 * inside) * (1 - here));", "noise(s * .3, 2, 8) * .008 * inside * idle) * (1 - here));"),
        ("Math.sin(s * .5) * .012", "Math.sin(s * .5) * .012 * idle"),
        ("if (took > 0 && took < .5 && !rest && ++frames > 12) {", "if (!window.__film && took > 0 && took < .5 && !rest && ++frames > 12) {"),
        ("if (frames < 1) dpr = Math.min(devicePixelRatio || 1, lite ? 1 : small ? 1.25 : 1.5);", "if (frames < 1) dpr = window.__film ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, lite ? 1 : small ? 1.25 : 1.5);"),
        ("const goal = spent(p);", "const goal = window.__goal = spent(p);"),
        ("let lo = 0, hi = PACES; while (hi - lo > 1)", "window.__at = at; window.__speed = speed; let lo = 0, hi = PACES; while (hi - lo > 1)"),
        ("opened: at.done || 0, IN, fires: passDeps };", "opened: at.done || 0, IN, fires: passDeps }; window.__f = { now: api.now, q, way: way(q), at: window.__at, goal: window.__goal, speed: window.__speed, seeing, drawn, pace, dwell, change, here, openK, round, spinning, after: after.slice(), exposure: gl.toneMappingExposure, pos: cam.position.toArray(), quat: cam.quaternion.toArray(), zoom: cam.zoom, ox, oy, ready: shrine.ready(), bookOnly, size: [W, H, dpr], tall };"),
        ("if (picture) picture().then(", "if (picture) window.__pictured = picture().then("),
        ("*43758.5453)-.5)*.02; }", "*43758.5453)-.5)*0.; }"),  # no lens grain in the film (see the top)
        ("const api = {", "window.__walk = { stops: () => line ? visits.map((v) => (1 - Math.pow(Math.max(0, 1 - v / line.total), 1 / 1.1)) * CAVE) : null, spentAt: (p) => effort ? spent(share(p)) : null, effort: () => effort ? Array.from(effort, (v) => Math.round(v * 1e4) / 1e4) : null, PACES, CAVE, HOLDS, CHANGE, QUICK }; const api = {"),
    ],
    "lens-water.js": [
        ("soaked.value = c > 0 || beads.k > 0 || sh.on ? Math.max(level, .01) : 0;", "soaked.value = c > 0 || beads.k > 0 || sh.on ? Math.max(level, .01) : 0; window.__wetK = soaked.value;"),
    ],
    "shrine3d.js": [
        ("writing = write(tall).then(", "writing = window.__writing = write(tall).then("),
    ],
}

smooth = lambda v: (lambda v: v * v * (3 - 2 * v))(min(1.0, max(0.0, v)))
def stroll(k, a=.14):  # as the button at the falls scrolls the page (main.js): sets out and comes to rest gently, an even pace between
    e = k * k / (2 * a) if k < a else 1 - a - (1 - k) * (1 - k) / (2 * a) if k > 1 - a else k - a / 2
    return e / (1 - a)
def page_of(q, CAVE):  # the walker's own progress (cave3d.js "share" units) back to the page position
    return q * CAVE / .82 if q < .82 else CAVE + (q - .82) * (1 - CAVE) / .18
HASH = bool(os.environ.get("RP_FILM_HASH"))
DUMP = {int(v) for v in os.environ.get("RP_FILM_DUMP", "").split(",") if v.strip()}
def r4(v): return round(float(v), 4)
def sha8(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()[:8]
def log(*a): print(time.strftime("%H:%M:%S"), *a, flush=True)


# ---- Encoding ----
# The canvas is sRGB: the film says so (BT.709 colours and matrix, sRGB tone curve), so that a browser that heeds it shows it as the canvas was. Chrome shows it the same either way
TAGS = "setparams=colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1:range=tv"
TOYUV = "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p," + TAGS
MASTER = ["-c:v", "libx264", "-preset", "veryfast", "-qp", "0", "-bf", "0", "-pix_fmt", "yuv420p", "-g", str(FPS), "-an"]  # lossless (after the conversion to YUV)
def fit(size, cap):  # from a master (YUV, the size drawn) to a tier's size
    return TAGS if tuple(size) == tuple(cap) else f"scale={size[0]}:{size[1]}:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p," + TAGS
def x264(q, gop, scrub=False, keys=None):
    """q: the tier's crf, level and ceiling (kbit/s, or 0); the scrubbed round, all keyframes and no ceiling, is given crf + 2"""
    a = ["-c:v", "libx264", "-preset", "slower", "-crf", str(q["crf"] + (2 if scrub else 0)), "-aq-mode", "3", "-profile:v", "high", "-level:v", q["level"], "-pix_fmt", "yuv420p", "-g", str(gop), "-forced-idr", "1"]
    if q.get("max") and not scrub: a += ["-maxrate", f"{q['max']}k", "-bufsize", f"{2 * q['max']}k"]
    if scrub: a += ["-bf", "0", "-keyint_min", "1", "-sc_threshold", "0"]
    if keys: a += ["-force_key_frames", "expr:" + "+".join(f"eq(n,{k})" for k in keys)]
    return a + ["-movflags", "+faststart", "-an"]

class Sink:
    """ffmpeg reading the raw frames as they are posted (RGBA, bottom row first, as WebGL reads them) into the clip's master, at the size drawn"""
    def __init__(self, path, cap, logf):
        self.path, self.n = path, 0
        self.err = open(logf, "wb")
        self.p = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb0", "-s", f"{cap[0]}x{cap[1]}", "-r", str(FPS), "-i", "-",
                                   "-vf", "vflip," + TOYUV, *MASTER, path], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=self.err)
    def write(self, b):
        self.p.stdin.write(b); self.n += 1
    def close(self):
        self.p.stdin.close(); rc = self.p.wait(); self.err.close()
        if rc: raise RuntimeError(f"ffmpeg failed ({rc}) for {self.path}: " + open(self.err.name, encoding="utf8", errors="replace").read()[-800:])

def run(cmd, what, stdin=None):
    r = subprocess.run(cmd, input=stdin, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode: raise RuntimeError(f"ffmpeg failed for {what}: " + r.stderr.decode("utf8", "replace")[-1200:])
    return r

def loop_encode(inter, out, L, vf, args):
    """the seamless loop from the stop's L + X frames (its master): F'[i] = mix(F[L+i], F[i], i/X) for i < X, then F[X..L); vf brings it to the tier's size"""
    # every branch is given the times of its frames afresh (N/30 s), so that the blend pairs F[L+i] with F[i] exactly: the times read back from the file are rounded
    # to the millisecond, and two branches rounded differently would make the blend add frames of its own
    n = f"settb=1/{FPS},setpts=N"
    g = (f"[0:v]trim=end_frame={X},{n}[t];[1:v]trim=end_frame={X},{n}[h];"
         f"[t][h]blend=all_expr='A+(B-A)*N/{X}+0.5'[m];[2:v]trim=end_frame={L - X},{n}[r];[m][r]concat=n=2:v=1:a=0,{n}[c];[c]{vf}[o]")
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{(L - .5) / FPS:.6f}", "-i", inter, "-i", inter, "-ss", f"{(X - .5) / FPS:.6f}", "-i", inter,
         "-filter_complex", g, "-map", "[o]", "-r", str(FPS), *args, out], out)

def encode_clip(fmt, name, kind, master, L, n, cap, quality, out, work):
    """the clip's film in each tier, made from its master, under hashed names: {tier: {file, bytes}}"""
    files = {}
    for tier, size in FORMATS[fmt]["tiers"].items():
        q = dict(quality[tier]); tmp = os.path.join(work, f"{fmt}-{name}-{tier}.part.mp4")
        even = int(LIMIT * .95 * 8 / (n / FPS) / 1000)  # the mean rate that fills LIMIT: as a ceiling it cannot be passed
        for tries in range(7):
            if kind == "loop": loop_encode(master, tmp, L, fit(size, cap), x264(q, 2 * FPS, keys=[0, X]))
            else: run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", master, "-vf", fit(size, cap), "-fps_mode", "passthrough",
                       *x264(q, GOP.get(kind, 2 * FPS), scrub=kind == "scrub"), tmp], tmp)
            got = os.path.getsize(tmp)
            if got <= LIMIT or kind == "scrub": break
            hi = q.get("max") or even * 4  # a ceiling too high; the even rate is low enough: the highest ceiling that fits is between, found by halving
            q["max"] = int(even * .9) if tries == 6 or hi <= even else max(even, int(hi * (LIMIT * .97 / got) ** 2)) if tries == 0 else (even + hi) // 2
            log(fmt, name, tier, got, "bytes is past the limit: again under", q["max"], "kbit/s")
        else: raise RuntimeError(f"{name} ({tier}): still {got} bytes")
        nf, w, h = frames_of(tmp)
        if nf != n: raise RuntimeError(f"{name} ({tier}): {nf} frames in the film, {n} rows of data")
        if (w, h) != tuple(size): raise RuntimeError(f"{name} ({tier}): {w}x{h}")
        h8 = sha8(tmp); os.makedirs(os.path.join(out, fmt, tier), exist_ok=True); dst = os.path.join(out, fmt, tier, f"{name}.{h8}.mp4"); os.replace(tmp, dst)
        files[tier] = {"file": f"{fmt}/{tier}/{os.path.basename(dst)}", "bytes": os.path.getsize(dst)}
        log(fmt, name, tier, nf, "frames", files[tier]["bytes"], "bytes")
    return files

def size_of(path):
    r = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", path], path)
    s = json.loads(r.stdout)["streams"][0]; return (s["width"], s["height"])

def frames_of(path):
    r = run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames,width,height", "-of", "json", path], path)
    s = json.loads(r.stdout)["streams"][0]
    return int(s["nb_read_frames"]), s["width"], s["height"]


# ---- The take ----
class Clip:
    def __init__(s, name, kind, **meta):
        s.name, s.kind, s.meta, s.rows, s.sink, s.L = name, kind, meta, [], None, None
        s.at, s.way = [], []  # per frame: the walker's effort (seconds of easy walking) and its path (x, z, heading) without the idle sway

class Take:
    def __init__(s, fmt, want, quality, out, work, keep=False, keep_masters=False, dry=False):
        s.fmt, s.F, s.want, s.quality, s.out, s.work, s.keep, s.keep_masters, s.dry = fmt, FORMATS[fmt], want, quality, out, work, keep, keep_masters, dry
        s.mdir = os.path.join(work, "masters"); os.makedirs(s.mdir, exist_ok=True)
        s.n = 0; s.open = []; s.got = None; s.done = {}; s.pool = ThreadPoolExecutor(2); s.jobs = []; s.prev = None; s.cap = None; s.ref = None; s.first = {}; s.lock = threading.Lock(); s.retries = 0
        s.stats = {"frames": 0, "captured": 0, "t0": time.time()}
        os.makedirs(work, exist_ok=True); os.makedirs(os.path.join(out, fmt), exist_ok=True)
        s.diag = open(os.path.join(work, f"{fmt}-frames.jsonl"), "w", encoding="utf8")

    # the server calls this, in its own thread, with each frame the page posts; the page waits for it before it goes on, so frames never overlap
    def frame(s, n, w, h, body):
        with s.lock:
            if s.got == n: return  # the page posted it again, not knowing it had come
            s.take_frame(n, w, h, body)

    def take_frame(s, n, w, h, body):
        if n != s.n: raise RuntimeError(f"frame {n} posted while {s.n} was expected")
        if len(body) != w * h * 4: raise RuntimeError(f"frame {n}: {len(body)} bytes for {w}x{h}")
        s.cap = (w, h)
        if HASH: s.hash = hashlib.sha1(body).hexdigest()[:12]  # RP_FILM_HASH=1: each filmed frame's fingerprint goes into <fmt>-frames.jsonl, to compare two takes
        if n in DUMP: run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb0", "-s", f"{w}x{h}", "-i", "-", "-vf", "vflip,format=rgb24", os.path.join(s.work, f"raw-{n}.png")], "dump", stdin=body)  # RP_FILM_DUMP=n,n: these frames as drawn
        for c in s.open:
            if c.sink: c.sink.write(body)
        if s.ref:  # a frame kept losslessly, to judge the film's compression by (tools/film_check.py)
            d = os.path.join(s.work, "refs"); os.makedirs(d, exist_ok=True)
            out = s.F["tiers"]["hd"]; name = f"{s.ref}-{n - s.first[s.ref]}"
            run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb0", "-s", f"{w}x{h}", "-i", "-", "-vf", f"vflip,scale={out[0]}:{out[1]}:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24",
                 os.path.join(d, name + ".png")], name, stdin=body)
            s.ref = None
        s.got = n

    def start(s):
        patches = {k: list(v) for k, v in PATCHES.items()}
        if s.dry: patches["cave3d.js"].append(DRY)
        s.site = Site(ROOT, patches, on_frame=s.frame)
        css = s.F["css"]
        s.b = Browser(css[0], css[1], s.F["scale"], s.F["mobile"], args=("--js-flags=--expose-gc",))  # the copies of the posted frames are only freed when the page collects its garbage: film-rec.js asks for it
        s.b.on_new_document(open(os.path.join(HERE, "film-rec.js"), encoding="utf8").read())
        s.b.go(s.site.url + "?quality=0&film=0")
        t0 = time.time()
        while not s.b.js("!!window.__draw && document.documentElement.classList.contains('deep')", fail=False):
            if time.time() - t0 > 180: raise RuntimeError("the 3D view did not come: " + "; ".join(s.b.problems()[-8:]))
            time.sleep(.25)
        # everything the walk will show is in place before the first frame: the seven carvings, the Siddha, the poster on the bundle
        s.b.js("Promise.all([window.__carved, window.__enshrined, window.__pictured].map((p) => p || Promise.reject(new Error('not begun'))))")
        time.sleep(1)
        s.b.js("__seed(1); 1")
        s.CAVE, s.HOLDS = s.b.js("__walk.CAVE"), s.b.js("__walk.HOLDS")
        probs = [p for p in s.b.problems() if "deprecated with r150" not in p]
        if any(("carving" in p or "siddha" in p or "plain title" in p or "EXCEPTION" in p) for p in probs): raise RuntimeError("the page is not whole: " + "; ".join(probs))
        log(s.fmt, "page ready in", round(time.time() - t0, 1), "s;", len(probs), "notes", probs[:3])

    def close(s):
        for j in s.jobs: j.result()
        s.pool.shutdown()
        s.diag.close()
        try: s.b.close()
        finally: s.site.close()

    def step(s, p, idle, y=None):
        capture = any(c.sink for c in s.open); n = s.n; s.got = None
        r = s.b.js("__filmStep(%s)" % json.dumps(dict(t=T0 + n * 1000 / FPS, p=p, idle=idle, y=y, n=n, capture=capture)))
        if r["rendered"] != 1: raise RuntimeError(f"frame {n}: {r['rendered']} renders instead of one")
        if r["renders"] != n + 1 + s.r0: raise RuntimeError(f"frame {n}: the walk was drawn {r['renders'] - s.r0} times for {n + 1} frames")
        if capture and s.got != n: raise RuntimeError(f"frame {n} was not received")
        if r.get("retries", 0) > s.retries: s.retries = r["retries"]; log(s.fmt, f"frame {n}: its post was tried again ({s.retries} in all)")
        f = r["f"]; now = f["now"]; s.last = r
        row = [r4(page_of(f["q"], s.CAVE)), 0] + [r4(now[k]) for k in FIELDS[2:]]
        for c in s.open:
            c.rows.append(row); c.at.append(f["at"]); c.way.append(f["way"])
            if c.name == "intro": c.intro.append(r4(r["mj"]["intro"]))
        s.diag.write(json.dumps(dict(n=n, clips=[c.name for c in s.open], cap=capture, p=p, idle=round(idle, 4), y=y, q=f["q"], at=f["at"], goal=f["goal"], speed=f["speed"], seeing=f["seeing"], drawn=f["drawn"],
                                     change=f["change"], here=f["here"], pos=f["pos"], quat=f["quat"], zoom=f["zoom"], ox=f["ox"], oy=f["oy"], exp=f["exposure"], wet=r["wetK"], soaked=now["soaked"],
                                     rooms=r["rooms"], after=f["after"], spin=f["spinning"], opened=now["opened"], phase=now["phase"], intro=r["mj"]["intro"], h=s.hash if capture and HASH else None)) + "\n")
        s.n += 1; s.stats["frames"] += 1; s.stats["captured"] += capture; s.ref = None
        return r

    def begin(s, name, kind, **meta):
        c = Clip(name, kind, **meta); s.first[name] = s.n
        if name == "intro": c.intro = []
        if s.want(name):
            c.sink = Sink(os.path.join(s.mdir, f"{name}.mp4"), s.size, os.path.join(s.work, f"{s.fmt}-{name}.ffmpeg.txt"))
        s.open.append(c); return c

    def end(s, c):
        s.open.remove(c)
        if not c.sink: return
        c.sink.close()
        s.jobs.append(s.pool.submit(s.finish, c))

    def finish(s, c):
        """the clip's films (each tier, from its master; a loop is made seamless) and its data, under their hashed names"""
        rows = loop_rows(c.rows, c.L) if c.kind == "loop" else c.rows
        files = encode_clip(s.fmt, c.name + ("-dry" if s.dry else ""), c.kind, c.sink.path, c.L, len(rows), s.size, s.quality, s.out, s.work)
        if not (s.keep or s.keep_masters): os.remove(c.sink.path)
        nf = len(rows)
        fields = list(FIELDS); data_rows = rows
        if c.name == "intro": fields = FIELDS + ["intro"]; data_rows = [r + [i] for r, i in zip(rows, c.intro)]
        if c.kind in STEER:  # where the walker stands: "at", and "mv", the metres the eye has gone along its path since the first frame (a radian of turn counts as a metre)
            mv, out = 0.0, []
            for i, w in enumerate(c.way):
                if i: a = c.way[i - 1]; mv += math.hypot(w[0] - a[0], w[1] - a[1]) + abs(math.atan2(math.sin(w[2] - a[2]), math.cos(w[2] - a[2])))
                out.append(round(mv, 5))
            fields = fields + ["at", "mv"]; data_rows = [r + [round(a, 4), m] for r, a, m in zip(data_rows, c.at, out)]
        now = s.last["f"]["now"]
        data = json.dumps({"fields": fields, "rows": data_rows, "IN": r4(now["IN"]), "fires": [r4(v) for v in now["fires"]]}, separators=(",", ":"))
        d8 = hashlib.sha256(data.encode()).hexdigest()[:8]; ddst = os.path.join(s.out, s.fmt, f"{c.name}.{d8}.json")
        if not s.dry: open(ddst, "w", encoding="utf8").write(data)  # dry: the data must be the clip's own (main checks the name, which is its fingerprint)
        e = {"kind": c.kind, **c.meta, "file": files["hd"]["file"], "data": f"{s.fmt}/{os.path.basename(ddst)}", "frames": nf, "bytes": files["hd"]["bytes"], "files": files}
        s.done[c.name] = e
        return e

    # -- the parts of the take --
    def settled(s, r, need):
        f, now = r["f"], r["f"]["now"]
        ok = abs(f["goal"] - f["at"]) < 1e-5 and abs(f["speed"]) < 1e-4 and f["seeing"] in (0, 1) and abs(f["drawn"] - s.drawn0) < 1e-5 and now["opened"] in (0, 1)
        ok = ok and all(abs(a - b) < 1e-4 for a, b in zip(f["after"], r["rooms"] or [0] * 5)) and abs(f["spinning"]) < 1e-4
        s.drawn0 = f["drawn"]
        return ok and need(r)

    def arrive(s, p, name, need=lambda r: True, most=None):
        """after the walker has come to rest, the lens is dry and everything slow has settled, the idle sway ramps out over one second; then the camera is still"""
        s.drawn0 = -1; k = 0; dry = False; most = most or 40 * FPS
        while True:
            r = s.step(p, 1); k += 1
            if s.settled(r, need):
                if r["wetK"] == 0: break
                if r["f"]["now"]["soaked"] < .01 and k > 12 * FPS: dry = True; break  # drops that never quite go: the plan's own threshold
            if k > most: raise RuntimeError(f"{name}: not at rest after {k} frames: {json.dumps(r['f'])[:600]}")
        for i in range(RAMP): r = s.step(p, 1 - smooth((i + 1) / RAMP))
        prev = r; k2 = 0
        while True:  # the camera must now be quite still
            r = s.step(p, 0); k2 += 1
            if still(prev["f"], r["f"]): break
            prev = r
            if k2 > 5 * FPS: raise RuntimeError(f"{name}: the camera does not come still: {json.dumps(r['f'])[:600]}")
        if k2 > 1: log(s.fmt, name, f"needed {k2} more frames to be still")
        if dry: log(s.fmt, name, "the lens still has a trace of water (soaked < .01)")
        return k

    def stop(s, k, p):
        """stop k: L + X frames with the camera still; the first X also end the clip before it"""
        c = s.begin(f"stop{k}", "loop", stop=k, entry=X / FPS)
        before = s.prev; L = LOOP if k != 8 else None; ph0 = None; turns = 0; last = None; last_u = 0; i = 0
        while L is None or i < L + X:
            if i == X + 60: s.ref = c.name
            r = s.step(p, 0); ph = r["f"]["now"]["phase"]
            if ph0 is None: ph0 = ph
            if k == 8 and L is None:  # four of his breaths, as they come: the loop closes where his breath is where it was at the start
                if last is not None and ph < last - .5: turns += 1
                u = turns + ph - ph0
                if u >= BREATHS: L = i if abs(u - BREATHS) < abs(last_u - BREATHS) else i - 1
                last_u = u
            last = ph; i += 1
            if i == X and before: s.end(before); s.prev = None
        c.L = L
        s.stops[k]["dep"] = r4(-s.last["f"]["now"]["z"])
        s.end(c)
        return c

    def walk(s, k, p0, p1, name=None):
        c = s.begin(name or f"walk{k}", "walk" if not name else "change", **{"from": k, "to": k + 1})
        at = s.last["f"]["at"]; secs = abs(s.b.js(f"__walk.spentAt({p1})") - at); T = max(1.5, secs * 1.15); N = math.ceil(T * FPS)
        for i in range(N):
            if i == 90: s.ref = c.name
            s.step(p0 + (p1 - p0) * stroll((i + 1) / N), smooth(i / RAMP))
        s.arrive(p1, c.name)
        s.prev = c
        return c

    def change(s, p8):
        """from the Siddha: the visitor moves on, he turns to light, the bundle comes down; the visitor then goes up to it, and it opens"""
        c = s.begin("change", "change", **{"from": 8, "to": 9})
        RITE = s.b.js("window.RITE"); hold = s.CAVE + (s.HOLDS - .82) * (1 - s.CAVE) / .18
        at = s.last["f"]["at"]; secs = abs(s.b.js(f"__walk.spentAt({hold})") - at); N = math.ceil(max(1.5, secs * 1.15) * FPS); i = 0
        for i in range(N): s.step(p8 + (hold - p8) * stroll((i + 1) / N), smooth(i / RAMP))
        i = N
        while s.last["f"]["change"] < RITE["land"] + .35:  # he is held while the Siddha turns to light
            if i == 150: s.ref = c.name
            s.step(hold, smooth(i / RAMP)); i += 1
        at = s.last["f"]["at"]; secs = abs(s.b.js("__walk.spentAt(1)") - at); N = math.ceil(max(1.5, secs * 1.15) * FPS)
        for j in range(N): s.step(hold + (1 - hold) * stroll((j + 1) / N), 1)
        s.arrive(1, "change", need=lambda r: r["f"]["now"]["opened"] == 1 and r["f"]["change"] >= 20)
        s.prev = c
        return c

    def round(s):
        """the eye goes round the open bundle as the page below the walk is scrolled: about 600 frames, evenly by u = the mean of rooms()"""
        c = s.begin("round", "scrub")
        b = s.b
        y0 = b.js("document.querySelector('.walk').offsetTop + document.querySelector('.walk').offsetHeight - innerHeight")
        y1 = b.js("document.scrollingElement.scrollHeight - innerHeight")
        table = b.js("""(() => { const out = [], a = %s, b = %s, n = 1500; for (let i = 0; i <= n; i++) { const y = a + (b - a) * i / n; scrollTo({ top: y, behavior: "instant" }); const r = __rooms(); out.push([scrollY, r.reduce((x, v) => x + v, 0) / 5]); }
                         scrollTo({ top: a, behavior: "instant" }); return out; })()""" % (y0, y1))
        umax = max(u for _, u in table); N = 600
        def y_for(u):
            for (ya, ua), (yb, ub) in zip(table, table[1:]):
                if ub >= u: return ya if ub <= ua else ya + (yb - ya) * (u - ua) / (ub - ua)
            return table[-1][0]
        last_u = 0
        for i in range(N):
            if i == 300: s.ref = c.name
            r = s.step(None, 0, y=y_for(umax * stroll(i / (N - 1))))
            u = sum(r["rooms"]) / 5; u = max(u, last_u); last_u = u; c.rows[-1][1] = r4(u)
        k = 0; prev = s.last
        while k < 3 * FPS:
            r = s.step(None, 0, y=y_for(umax)); c.rows[-1][1] = r4(max(last_u, sum(r["rooms"]) / 5)); k += 1
            if still(prev["f"], r["f"]) and all(abs(a - b) < 1e-4 for a, b in zip(r["f"]["after"], r["rooms"])): break
            prev = r
        c.meta["umax"] = r4(umax)
        s.end(c)
        return c

    def take(s):
        b = s.b
        s.r0 = b.js("window.__renders || 0")
        s.size = None
        # the page's own warming: eight even frames before the forest walk sets out (main.js); the last of them, still at the start, is the intro's first frame
        while True:
            r = s.step(0, 1)
            if r["mj"]["warm"] >= 7: break
            if s.n > 60: raise RuntimeError("the forest walk does not set out")
        f = r["f"]; s.size = (round(f["size"][0] * f["size"][2]), round(f["size"][1] * f["size"][2]))
        want = (s.F["css"][0] * s.F["scale"], s.F["css"][1] * s.F["scale"])
        if abs(s.size[0] - want[0]) > 1 or abs(s.size[1] - want[1]) > 1: raise RuntimeError(f"the canvas is {s.size}, not {want}")
        stops = b.js("__walk.stops()")
        s.stops = [{"p": 0.0}] + [{"p": r4(v)} for v in stops] + [{"p": s.siddha_p()}, {"p": 1.0}]
        log(s.fmt, "canvas", s.size, "stops", [x["p"] for x in s.stops])
        s.prev = s.begin("intro", "intro")
        while True:
            if s.n - s.first["intro"] == 200: s.ref = "intro"
            r = s.step(0, 1)
            if s.prev.intro[0] != 0: raise RuntimeError("the intro's first frame is not at its start")
            if r["mj"]["intro"] >= 1: break
        s.arrive(0, "intro")
        for k in range(10):
            s.stop(k, s.stops[k]["p"])
            if k < 8: s.walk(k, s.stops[k]["p"], s.stops[k + 1]["p"])
            elif k == 8: s.change(s.stops[8]["p"])
        s.round()
        s.backs()
        s.walkinfo = {"effort": b.js("__walk.effort()"), "PACES": b.js("__walk.PACES"), "CAVE": s.CAVE, "HOLDS": s.HOLDS, "CHANGE": b.js("__walk.CHANGE"), "QUICK": b.js("__walk.QUICK"), "land": b.js("window.RITE.land")}
        return s.stops

    def backs(s):
        """the walks back (round 36): the page goes back up from the open bundle to the Siddha (not filmed); then from each stop to the one before it, as the visitor
        scrolls back. Each sets out from its stop with the camera still, as that stop's loop is, and comes to rest at the stop before it, still again"""
        b = s.b
        y0 = b.js("document.querySelector('.walk').offsetTop + document.querySelector('.walk').offsetHeight - innerHeight")
        p8 = s.stops[8]["p"]
        s.step(p8, 1, y=y0)
        s.arrive(p8, "back to the Siddha", need=lambda r: r["f"]["change"] == 0 and r["f"]["openK"] < 1e-4, most=90 * FPS)
        for k in range(7, -1, -1):
            c = s.begin(f"walk{k}b", "back", **{"from": k + 1, "to": k})
            p0, p1 = s.stops[k + 1]["p"], s.stops[k]["p"]
            at = s.last["f"]["at"]; secs = abs(s.b.js(f"__walk.spentAt({p1})") - at); N = math.ceil(max(1.5, secs * 1.15) * FPS)
            for i in range(N):
                if i == 90: s.ref = c.name
                s.step(p0 + (p1 - p0) * stroll((i + 1) / N), smooth(i / RAMP))
            s.arrive(p1, c.name)
            s.end(c)

    def siddha_p(s):
        """the Siddha's stop. Standing before him, the eye is drawn in to his face once the walker is past share .812 of the path (page .8451), and he turns to light
        once the walker passes .823 (page .8565). Page .85 lies between: the walker stands still before him, and the eye is drawn in to his face, his hands in view"""
        return .85


def still(a, b):
    return (max(abs(x - y) for x, y in zip(a["pos"], b["pos"])) < 2e-5 and max(abs(x - y) for x, y in zip(a["quat"], b["quat"])) < 2e-6 and abs(a["zoom"] - b["zoom"]) < 1e-6
            and abs(a["ox"] - b["ox"]) < 1e-6 and abs(a["oy"] - b["oy"]) < 1e-6 and abs(a["exposure"] - b["exposure"]) < 1e-5)

def loop_rows(rows, L):
    """the data of a loop, as its frames: the first X are a mix of the frames after L and the first; counters (thuds, strikes) follow the first, so they never go back within one round of the loop"""
    out = []
    for i in range(L):
        if i >= X: out.append(rows[i]); continue
        w = i / X; a, b = rows[L + i], rows[i]; row = []
        for k, name in enumerate(FIELDS):
            if name in ("thuds", "strikes"): row.append(b[k])
            elif name == "phase": d = ((b[k] - a[k] + .5) % 1) - .5; row.append(r4((a[k] + d * w) % 1))
            else: row.append(r4(a[k] + (b[k] - a[k]) * w))
        out.append(row)
    return out


def tiers_of(fmt, F):
    """each tier's size and mean bitrate (kbit/s) over the clips that are played (not the scrubbed round)"""
    out = {}
    for t, (w, h) in FORMATS[fmt]["tiers"].items():
        played = [e for n, e in F["clips"].items() if n != "round" and t in e.get("files", {})]
        secs = sum(e["frames"] for e in played) / FPS
        out[t] = {"w": w, "h": h, "kbps": round(sum(e["files"][t]["bytes"] for e in played) * 8 / secs / 1000) if secs else 0}
    return out

def tidy(out, fmt, F):
    """only the files the manifest names stay in the format's folder"""
    keep = {os.path.normpath(e[k]) for e in F["clips"].values() for k in ("file", "data")} | {os.path.normpath(f["file"]) for e in F["clips"].values() for k in ("files", "dry") for f in e.get(k, {}).values()}
    for p in glob.glob(os.path.join(out, fmt, "**", "*.*"), recursive=True):
        if os.path.normpath(os.path.relpath(p, out)) not in keep: os.remove(p)

def main():
    ap = argparse.ArgumentParser(description="Records the film of the walk into film/")
    ap.add_argument("--formats", default="wide,tall"); ap.add_argument("--clips", default="all")
    ap.add_argument("--crf-hd", type=float, default=26); ap.add_argument("--crf-sd", type=float, default=27); ap.add_argument("--max-hd", type=int, default=30000); ap.add_argument("--max-sd", type=int, default=5000)
    ap.add_argument("--out", default=os.path.join(ROOT, "film")); ap.add_argument("--work", default=os.path.join(tempfile.gettempdir(), "rp-film-work"))
    ap.add_argument("--keep", action="store_true"); ap.add_argument("--keep-masters", action="store_true"); ap.add_argument("--encode-only", action="store_true")
    ap.add_argument("--dry", action="store_true", help="film the walks with water on the lens again, dry (see the top)")
    a = ap.parse_args()
    quality = {"hd": {"crf": a.crf_hd, "level": LEVEL["hd"], "max": a.max_hd}, "sd": {"crf": a.crf_sd, "level": LEVEL["sd"], "max": a.max_sd}}
    formats = [f for f in a.formats.split(",") if f]
    for f in formats:
        if f not in FORMATS: sys.exit(f"no such format: {f}")
    clips = CLIPS if a.clips == "all" else [c for c in a.clips.split(",") if c]
    for c in clips:
        if c not in CLIPS: sys.exit(f"no such clip: {c} (the clips: {', '.join(CLIPS)})")
    os.makedirs(a.out, exist_ok=True)
    mpath = os.path.join(a.out, "manifest.json")
    man = json.load(open(mpath, encoding="utf8")) if os.path.exists(mpath) else None
    if man and (man.get("v") != 2 or man.get("fps") != FPS):
        if a.clips != "all" or a.encode_only: sys.exit("the film there is of an earlier kind (another frame rate or no tiers): record every clip (no --clips, no --encode-only)")
        man = None
    man = man or {"v": 2, "fps": FPS, "formats": {}}
    took = {}
    for fmt in formats:
        t0 = time.time(); work = os.path.join(a.work, fmt)
        if a.encode_only:
            F = man["formats"].get(fmt) or sys.exit(f"no {fmt} film in {mpath}")
            for n in clips:
                e = F["clips"].get(n); m = os.path.join(work, "masters", f"{n}.mp4")
                if not e: continue
                if not os.path.exists(m): sys.exit(f"no master for {fmt} {n} in {os.path.dirname(m)} (record with --keep-masters)")
                files = encode_clip(fmt, n, e["kind"], m, e["frames"], e["frames"], size_of(m), quality, a.out, work)
                e["files"] = files; e["file"], e["bytes"] = files["hd"]["file"], files["hd"]["bytes"]
            took[fmt] = dict(seconds=round(time.time() - t0), frames=0, captured=0)
        elif a.dry:
            F = (man["formats"].get(fmt) if man else None) or sys.exit(f"no {fmt} film in {mpath} to film dry")
            def wet(n):
                e = F["clips"].get(n)
                if not e or e["kind"] not in STEER: return False
                d = json.load(open(os.path.join(a.out, e["data"]), encoding="utf8")); i = d["fields"].index("soaked")
                return any((r[i] or 0) > .01 for r in d["rows"])
            dry = [n for n in (CLIPS if a.clips == "all" else clips) if wet(n)]
            log(fmt, "to film dry:", dry)
            T = Take(fmt, lambda n: n in dry, quality, a.out, work, a.keep, a.keep_masters, dry=True)
            try:
                T.start(); stops = T.take()
            finally:
                T.close()
            if stops != F["stops"]: sys.exit(f"{fmt}: the dry take's stops are not the film's: {stops} {F['stops']}")
            for n in dry:
                e, d = F["clips"][n], T.done[n]
                if d["data"] != e["data"] or d["frames"] != e["frames"]: sys.exit(f"{fmt} {n}: the dry take is not the same walk ({d['data']} {d['frames']} / {e['data']} {e['frames']})")
                e["dry"] = d["files"]
            took[fmt] = dict(seconds=round(time.time() - t0), frames=T.stats["frames"], captured=T.stats["captured"])
        else:
            T = Take(fmt, lambda n: n in clips, quality, a.out, work, a.keep, a.keep_masters)
            try:
                T.start(); stops = T.take()
            finally:
                T.close()
            F = man["formats"].setdefault(fmt, {"stops": [], "clips": {}}); F["stops"] = stops; F["walk"] = T.walkinfo
            old = F.get("clips", {})
            for n, e in T.done.items():  # a walk filmed again keeps its dry film if it is the same walk (the same frame data)
                o = old.get(n)
                if o and o.get("dry") and o.get("data") == e["data"] and o.get("frames") == e["frames"]: e["dry"] = o["dry"]
            F["clips"] = {n: T.done.get(n) or old.get(n) for n in CLIPS if T.done.get(n) or old.get(n)}
            took[fmt] = dict(seconds=round(time.time() - t0), frames=T.stats["frames"], captured=T.stats["captured"])
        F["w"], F["h"] = FORMATS[fmt]["tiers"]["hd"]; F["tiers"] = tiers_of(fmt, F)
        tidy(a.out, fmt, F)
        tmp = mpath + ".part"; open(tmp, "w", encoding="utf8").write(json.dumps(man, indent=1)); os.replace(tmp, mpath)
        log(fmt, "done:", took[fmt])
        if not (a.keep or a.keep_masters or a.encode_only): shutil.rmtree(work, ignore_errors=True)
    for fmt, t in took.items():
        F = man["formats"][fmt]
        for tier in FORMATS[fmt]["tiers"]:
            tot = sum(e["files"][tier]["bytes"] for e in F["clips"].values() if tier in e.get("files", {}))
            log(f"{fmt} {tier}: {len(F['clips'])} clips, {tot / 1e6:.1f} MB, {F['tiers'][tier]['kbps']} kbit/s; {t['seconds']} s ({t['frames']} frames drawn, {t['captured']} filmed)")


if __name__ == "__main__":
    main()
