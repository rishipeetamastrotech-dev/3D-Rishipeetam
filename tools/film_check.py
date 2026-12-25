# film_check.py: checks the film of the walk that tools/film.py made.
#
#   python -I -X utf8 tools/film_check.py --out <folder for the pictures> [--film film/] [--formats wide,tall] [--refs <work folder of film.py --keep>] [--play]
#
# It writes into --out:
#   sheet-<format>-<n>.png    contact sheets: for every clip its first, middle and last frame; for a loop also both sides of its seam and of its entry
#   joins-<format>.png        both sides of every join: the end of a clip and the loop it runs into (at the loop's entry), and each loop's last frame and its first
#   band-<format>-<clip>.png  the darks of some frames stretched to show banding, the lossless frame (left) beside the film (right): above, the levels 0-32 of 255
#                             brightened eightfold; below, the levels 32-96 stretched fourfold
#   report.json               for every clip: frames, seconds, bytes; how alike the frames on both sides of each seam and join are (PSNR, dB),
#                             beside how alike neighbouring frames are anywhere in the clip; and, with --play, what Chrome made of the clips
import sys, os, json, subprocess, argparse, re, time, statistics, tempfile, base64, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from film_cdp import Site, Browser

def ff(*a, inp=None):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *a], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode: raise RuntimeError("ffmpeg: " + r.stderr.decode("utf8", "replace")[-800:])
    return r

def frames_png(src, idx, out, w=None):
    """the frames idx of src (0-based) as PNG files out % i"""
    sel = "+".join(f"eq(n\\,{i})" for i in sorted(set(idx)))
    tmp = tempfile.mkdtemp(prefix="rp-fc-")
    ff("-i", src, "-vf", f"select={sel}" + (f",scale={w}:-2:flags=bicubic" if w else ""), "-fps_mode", "passthrough", os.path.join(tmp, "%04d.png"))
    got = sorted(os.listdir(tmp))
    for i, g in zip(sorted(set(idx)), got): shutil.move(os.path.join(tmp, g), out % i)
    shutil.rmtree(tmp, ignore_errors=True)
    return {i: out % i for i in sorted(set(idx))}

def psnr_pair(a, ia, b, ib):
    """PSNR (dB, all planes) between frame ia of a and frame ib of b"""
    r = ff("-i", a, "-i", b, "-filter_complex", f"[0:v]select=eq(n\\,{ia}),setpts=PTS-STARTPTS[x];[1:v]select=eq(n\\,{ib}),setpts=PTS-STARTPTS[y];[x][y]psnr", "-f", "null", "-")
    m = re.search(r"PSNR y:([\d.inf]+) u:([\d.inf]+) v:([\d.inf]+) average:([\d.inf]+)", r.stderr.decode())
    return float(m.group(4)) if m and m.group(4) != "inf" else 99.0

def psnr_steps(a, start=0, end=None):
    """PSNR of each frame against the next, from start to end, in one pass"""
    tr = f"trim=start_frame={start}" + (f":end_frame={end}" if end else "")
    stats = os.path.join(tempfile.gettempdir(), f"rp-fc-{os.getpid()}.log")
    ff("-i", a, "-filter_complex", f"[0:v]{tr},setpts=PTS-STARTPTS,split[x][y];[y]trim=start_frame=1,setpts=PTS-STARTPTS[y1];[x][y1]psnr=shortest=1:stats_file='{stats.replace(chr(92), '/').replace(':', chr(92) + ':')}'", "-f", "null", "-")
    v = [float(m.group(1)) if m.group(1) != "inf" else 99.0 for m in re.finditer(r"psnr_avg:([\d.inf]+)", open(stats).read())]
    os.remove(stats); return v

def keyframes(a):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=flags,pts", "-of", "csv=p=0", a], capture_output=True, text=True).stdout.split()
    pk = sorted((int(x.split(",")[0]), "K" in x.split(",")[1]) for x in r if "," in x)
    return [i for i, (_, k) in enumerate(pk) if k]

def sheet(b, items, out, cols, cell_w):
    """items: [(label, png path)], laid out cols to a row, each with its label"""
    figs = "".join(f"<figure style='margin:0'><figcaption style='font:13px Arial;color:#ddd;padding:2px 0;white-space:nowrap;overflow:hidden'>{lab}</figcaption>"
                   f"<img style='width:100%;display:block' src='data:image/png;base64,{base64.b64encode(open(p, 'rb').read()).decode()}'></figure>" if p else "<figure style='margin:0'></figure>" for lab, p in items)
    html = f"<body style='margin:0;padding:6px;background:#1b1b1b;display:grid;gap:6px;align-content:start;grid-template-columns:repeat({cols},{cell_w}px)'>{figs}</body>"
    d = tempfile.mkdtemp(prefix="rp-sheet-"); f = os.path.join(d, "s.html"); open(f, "w", encoding="utf8").write(html)
    b.size(cols * (cell_w + 6) + 12, 600)
    b.c("Page.navigate", url="file:///" + f.replace("\\", "/")); time.sleep(.8)
    b.js("Promise.all([...document.images].map((i) => i.decode().catch(() => 0)))")
    h = b.js("Math.ceil(document.body.getBoundingClientRect().height)"); b.size(cols * (cell_w + 6) + 12, int(h)); time.sleep(.4); b.shot(out)
    shutil.rmtree(d, ignore_errors=True)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--film", default=os.path.join(ROOT, "film")); ap.add_argument("--formats", default="wide,tall")
    ap.add_argument("--out", required=True); ap.add_argument("--refs", default=None); ap.add_argument("--play", action="store_true")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    man = json.load(open(os.path.join(a.film, "manifest.json"), encoding="utf8")); fps = man["fps"]
    report = {}
    b = Browser(1600, 900)
    try:
        for fmt in a.formats.split(","):
            F = man["formats"][fmt]; clips = F["clips"]; rep = report[fmt] = {"clips": {}, "joins": [], "seams": []}
            tw = 300 if fmt == "wide" else 150
            thumbs = os.path.join(a.out, f"thumbs-{fmt}"); os.makedirs(thumbs, exist_ok=True)
            names = list(clips)
            items = []
            for name in names:
                e = clips[name]; src = os.path.join(a.film, e["file"]); n = e["frames"]
                rep["clips"][name] = {"frames": n, "seconds": round(n / fps, 2), "bytes": e["bytes"], "kbit/s": round(e["bytes"] * 8 / (n / fps) / 1000)}
                idx = [0, n // 2, n - 1]
                if e["kind"] == "loop": x = round(e["entry"] * fps); idx = [0, x - 1, x, n // 2, n - 1]
                got = frames_png(src, idx, os.path.join(thumbs, f"{name}-%d.png"), tw)
                lab = {0: "first", n // 2: "middle", n - 1: "last"}
                if e["kind"] == "loop": lab.update({x - 1: f"entry-1 ({x - 1})", x: f"entry ({x})", 0: "first = after the seam", n - 1: "last = before the seam"})
                row = [(f"{fmt} {name} {lab.get(i, i)} #{i}", got[i]) for i in idx]
                while len(row) < 5: row.append(("", None))
                items += row
                # neighbouring frames, for comparison with the seams and joins
                steps = psnr_steps(src)
                keys = [k for k in keyframes(src) if 0 < k < n]; atk = [steps[k - 1] for k in keys if k - 1 < len(steps)]
                rep["clips"][name]["neighbours_psnr"] = {"median": round(statistics.median(steps), 2), "min": round(min(steps), 2), "at_keyframes_median": round(statistics.median(atk), 2) if atk else None, "keyframes": keys[:12]}
                if e["kind"] == "loop":
                    s1 = psnr_pair(src, n - 1, src, 0); s2 = psnr_pair(src, x - 1, src, x)
                    rep["seams"].append({"loop": name, "last->first": round(s1, 2), "entry-1->entry": round(s2, 2), "neighbours_median": round(statistics.median(steps), 2), "neighbours_min": round(min(steps), 2),
                                         "neighbours_at_keyframes_median": rep["clips"][name]["neighbours_psnr"]["at_keyframes_median"]})
            per = 4 if fmt == "wide" else 6
            for k in range(0, len(names), per):
                sheet(b, items[k * 5:(k + per) * 5], os.path.join(a.out, f"sheet-{fmt}-{k // per + 1}.png"), 5, tw)
            # joins: every clip that runs into a loop, against that loop at its entry
            jitems = []
            into = {"intro": "stop0", "change": "stop9", **{f"walk{k}": f"stop{k + 1}" for k in range(8)}}
            for a_name, l_name in into.items():
                if a_name not in clips or l_name not in clips: continue
                A, Lp = clips[a_name], clips[l_name]; sa, sl = os.path.join(a.film, A["file"]), os.path.join(a.film, Lp["file"]); x = round(Lp["entry"] * fps)
                v = psnr_pair(sa, A["frames"] - 1, sl, x); tail = psnr_pair(sa, A["frames"] - 2, sa, A["frames"] - 1)
                rep["joins"].append({"from": a_name, "into": l_name, "last->entry": round(v, 2), "last-1->last": round(tail, 2)})
                p1 = frames_png(sa, [A["frames"] - 1], os.path.join(thumbs, f"{a_name}-%d.png"), tw)[A["frames"] - 1]
                p2 = frames_png(sl, [x], os.path.join(thumbs, f"{l_name}-%d.png"), tw)[x]
                jitems += [(f"{a_name} last", p1), (f"{l_name} entry", p2)]
            # leaving a loop: its frames against the first frame of the clip after it (the player crossfades: only the light should differ)
            after = {"stop8": "change", "stop9": "round", **{f"stop{k}": f"walk{k}" for k in range(8)}}
            for l_name, b_name in after.items():
                if l_name not in clips or b_name not in clips: continue
                Lp, B = clips[l_name], clips[b_name]; sl, sb = os.path.join(a.film, Lp["file"]), os.path.join(a.film, B["file"])
                rep["joins"].append({"leave": l_name, "into": b_name, "loop_last->next_first": round(psnr_pair(sl, Lp["frames"] - 1, sb, 0), 2)})
            if jitems: sheet(b, jitems, os.path.join(a.out, f"joins-{fmt}.png"), 6, tw)
            # banding: the lossless reference frames beside the film's, darks brightened eightfold
            if a.refs and os.path.isdir(os.path.join(a.refs, fmt, "refs")):
                rd = os.path.join(a.refs, fmt, "refs"); bands = []
                for f in sorted(os.listdir(rd)):
                    m = re.match(r"(.+)-(\d+)\.png$", f)
                    if not m or m.group(1) not in clips: continue
                    name, i = m.group(1), int(m.group(2)); src = os.path.join(a.film, clips[name]["file"])
                    enc = frames_png(src, [i], os.path.join(thumbs, f"enc-{name}-%d.png"))[i]
                    out = os.path.join(a.out, f"band-{fmt}-{name}.png")
                    lo = "lutrgb=r='clip(val*8,0,255)':g='clip(val*8,0,255)':b='clip(val*8,0,255)'"; mid = "lutrgb=r='clip((val-32)*4,0,255)':g='clip((val-32)*4,0,255)':b='clip((val-32)*4,0,255)'"
                    half = "scale=iw/2:-2:flags=neighbor"
                    ff("-y", "-i", os.path.join(rd, f), "-i", enc, "-filter_complex", f"[0:v]format=rgb24,split[a][b];[1:v]format=rgb24,split[c][d];[a]{lo},{half}[a1];[c]{lo},{half}[c1];[b]{mid},{half}[b1];[d]{mid},{half}[d1];"
                       "[a1][c1]hstack[r1];[b1][d1]hstack[r2];[r1][r2]vstack", "-frames:v", "1", out)
                    q = ff("-i", os.path.join(rd, f), "-i", enc, "-filter_complex", "[0:v]format=yuv444p[x];[1:v]format=yuv444p[y];[x][y]psnr", "-f", "null", "-").stderr.decode()
                    mm = re.search(r"average:([\d.inf]+)", q)
                    bands.append({"clip": name, "frame": i, "psnr_vs_lossless": float(mm.group(1)) if mm and mm.group(1) != "inf" else 99, "picture": out})
                rep["banding"] = bands
            rep["total_bytes"] = sum(e["bytes"] for e in clips.values()); rep["total_seconds"] = round(sum(e["frames"] for e in clips.values()) / fps, 1)
        if a.play:
            report["play"] = play(a.film, man, a.formats.split(","))
    finally:
        b.close()
    open(os.path.join(a.out, "report.json"), "w", encoding="utf8").write(json.dumps(report, indent=1))
    print(json.dumps(report, indent=1))

PLAY = """async (list) => {
  const out = [];
  for (const [name, url, frames, scrub] of list) {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; document.body.append(v);
    const r = { clip: name };
    try {
      const blob = await (await fetch(url)).blob(); v.src = URL.createObjectURL(blob);
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('decode: ' + (v.error && v.error.message))); });
      r.duration = +v.duration.toFixed(3); r.size = [v.videoWidth, v.videoHeight];
      let shown = 0; const count = () => { shown++; v.requestVideoFrameCallback(count); }; v.requestVideoFrameCallback(count);
      const t0 = performance.now();
      for (let k = 0; k < 2 && !v.ended; k++) { v.playbackRate = 2; await v.play(); await new Promise((ok) => { v.onended = ok; setTimeout(ok, 1000 * (v.duration / 2 + 8)); }); if (!v.ended) { r.stalled = (r.stalled || 0) + 1; v.pause(); } } // a first play that stalls is tried once more
      r.played = v.ended; r.shown = shown; r.seconds = +((performance.now() - t0) / 1000).toFixed(2);
      if (scrub) { const seeks = []; for (const k of [.1, .5, .9, .3]) { const t1 = performance.now(); v.currentTime = k * v.duration; await new Promise((ok) => { v.onseeked = ok; }); seeks.push(+(performance.now() - t1).toFixed(1)); } r.seek_ms = seeks; }
      v.currentTime = 0; await new Promise((ok) => { v.onseeked = ok; });
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext('2d'); g.drawImage(v, 0, 0);
      r.first = c.toDataURL('image/png');
    } catch (e) { r.error = String(e && e.message || e); }
    v.remove(); out.push(r);
  }
  return out;
}"""

def play(film, man, formats):
    """plays clips in headless Chrome, as the player fetches them (whole, as a blob); and compares Chrome's first frame of each with ffmpeg's"""
    site = Site(os.path.dirname(os.path.abspath(film))); b = Browser(1280, 720); res = []
    try:
        b.go(site.url + "nothing.html"); time.sleep(1)
        rel = os.path.basename(os.path.abspath(film))
        for fmt in formats:
            clips = man["formats"][fmt]["clips"]
            pick = [n for n in ("intro", "stop0", "walk3", "stop8", "change", "round") if n in clips]
            lst = [[f"{fmt}/{n}", site.url + rel + "/" + clips[n]["file"], clips[n]["frames"], clips[n]["kind"] == "scrub"] for n in pick]
            for r in b.js(f"({PLAY})({json.dumps(lst)})"):
                name = r["clip"].split("/")[1]
                if "first" in r:
                    png = base64.b64decode(r.pop("first").split(",")[1]); tmp = os.path.join(tempfile.gettempdir(), f"rp-play-{os.getpid()}.png"); open(tmp, "wb").write(png)
                    src = os.path.join(film, clips[name]["file"])
                    q = ff("-i", tmp, "-i", src, "-filter_complex", "[0:v]format=rgb24[x];[1:v]select=eq(n\\,0),format=rgb24[y];[x][y]psnr", "-frames:v", "1", "-f", "null", "-").stderr.decode()
                    m = re.search(r"average:([\d.inf]+)", q); r["chrome_vs_ffmpeg_psnr"] = float(m.group(1)) if m and m.group(1) != "inf" else 99; os.remove(tmp)
                r["expected_frames"] = clips[name]["frames"]; res.append(r)
    finally:
        b.close(); site.close()
    return res

if __name__ == "__main__":
    main()
