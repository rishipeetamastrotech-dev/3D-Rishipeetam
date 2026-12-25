# film_cdp.py: the small kit tools/film.py drives headless Chrome with: a local server for the site, with patches applied as files are served
# (the files on disk are never changed) and a door the page posts its frames through; and a Chrome of its own, with the graphics card on.
# Plain Python, no packages. Chrome must be installed (CHROME below, or the environment variable RP_CHROME).
#
#   site = Site(root, patches={"main.js": [(old, new), ...]}, on_frame=fn)   serves root on 127.0.0.1; each old text must occur exactly once in its file.
#                                                                           A POST to /__frame?n=..&w=..&h=.. calls on_frame(n, w, h, body) before it answers
#   b = Browser(w, h, scale=1, mobile=False)                                its own headless Chrome and profile (rp-chrome-*); b.close() ends it and removes the profile
#   b.go(url); b.js("expression")                                           evaluates in the page; promises are awaited; returns the value
#   b.on_new_document(source)                                               runs source in every new document before its own scripts
#   b.problems()                                                            console errors, warnings and exceptions seen so far
from __future__ import annotations
import os, json, socket, base64, struct, subprocess, threading, time, urllib.request, functools, http.server, tempfile, shutil, atexit

CHROME = os.environ.get("RP_CHROME") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"


class PatchError(Exception):
    pass


class Site:
    def __init__(self, root, patches=None, on_frame=None):
        self.root = root
        table = {k: list(v) for k, v in (patches or {}).items()}
        self.table = table

        def patched(name):
            b = open(os.path.join(root, *name.split("/")), encoding="utf8").read()
            for x, y in table[name]:
                n = b.count(x)
                if n != 1: raise PatchError(f"{name}: the text to patch occurs {n} times, not once: {x[:120]!r}")
                b = b.replace(x, y)
            return b.encode()
        self.patched = patched
        for name in table: patched(name)  # every patch is checked at once, before Chrome starts

        class Hd(http.server.SimpleHTTPRequestHandler):
            protocol_version = "HTTP/1.1"  # one connection for all the frames, kept open
            def log_message(s, *a): pass
            def end_headers(s):
                s.send_header("Cache-Control", "no-store"); super().end_headers()
            def do_GET(s):
                name = s.path.split("?")[0].lstrip("/")
                if name in table:
                    try: b = patched(name)
                    except Exception as e:
                        print("PATCH FAILED", e, flush=True); s.send_error(500, str(e)[:200]); return
                    s.send_response(200); s.send_header("Content-Type", "text/javascript; charset=utf-8"); s.send_header("Content-Length", str(len(b))); s.end_headers(); s.wfile.write(b); return
                return super().do_GET()
            def do_POST(s):
                path, _, query = s.path.partition("?")
                n = int(s.headers.get("Content-Length") or 0); body = s.rfile.read(n) if n else b""
                if path == "/__frame" and on_frame:
                    q = dict(kv.split("=", 1) for kv in query.split("&") if "=" in kv)
                    try:
                        on_frame(int(q["n"]), int(q["w"]), int(q["h"]), body); code = 204
                    except Exception as e:
                        print("FRAME FAILED", repr(e), flush=True); code = 500
                else: code = 404
                s.send_response(code); s.send_header("Content-Length", "0"); s.end_headers()
        self.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Hd, directory=root))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.srv.server_port}/"

    def close(self):
        self.srv.shutdown(); self.srv.server_close()


class _WS:
    def __init__(s, port, path, timeout):
        s.s = socket.create_connection(("127.0.0.1", port)); s.s.settimeout(timeout)
        s.s.sendall(f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        b = b""
        while b"\r\n\r\n" not in b: b += s.s.recv(1)
        s.n = 0; s.ev = []

    def rd(s, n):
        b = bytearray()
        while len(b) < n:
            k = s.s.recv(n - len(b))
            if not k: raise ConnectionError("Chrome closed the connection")
            b += k
        return bytes(b)

    def recv(s):
        d = b""
        while 1:
            a, l = s.rd(2); l &= 127
            if l == 126: l = struct.unpack(">H", s.rd(2))[0]
            elif l == 127: l = struct.unpack(">Q", s.rd(8))[0]
            d += s.rd(l)
            if a & 128: return json.loads(d)

    def __call__(s, m, **p):
        s.n += 1; i = s.n; d = json.dumps(dict(id=i, method=m, params=p)).encode(); k = os.urandom(4)
        l = len(d); h = bytes([129]) + (bytes([128 | l]) if l < 126 else bytes([254]) + struct.pack(">H", l) if l < 65536 else bytes([255]) + struct.pack(">Q", l))
        s.s.sendall(h + k + bytes(c ^ k[j % 4] for j, c in enumerate(d)))
        while 1:
            r = s.recv()
            if r.get("id") == i:
                if "error" in r: raise Exception(m, r)
                return r["result"]
            if r.get("method") == "Inspector.targetCrashed": raise RuntimeError("the page crashed (its renderer died)")
            if r.get("method") in ("Runtime.exceptionThrown", "Runtime.consoleAPICalled", "Log.entryAdded", "Network.loadingFailed"): s.ev.append(r)


_open = []
def _close_all():
    for b in list(_open):
        try: b.close()
        except Exception: pass
atexit.register(_close_all)


class Browser:
    def __init__(self, w=1440, h=900, scale=1.0, mobile=False, timeout=600, args=()):
        self.prof = tempfile.mkdtemp(prefix="rp-chrome-")
        self.ch = subprocess.Popen([CHROME, "--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + self.prof, "--no-first-run", "--hide-scrollbars", "--mute-audio",
                                    "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11", "--autoplay-policy=no-user-gesture-required",
                                    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", *args, "about:blank"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        _open.append(self)
        pf = os.path.join(self.prof, "DevToolsActivePort"); port = None
        for _ in range(300):
            try: port = int(open(pf).read().split()[0]); break
            except (OSError, IndexError, ValueError): time.sleep(.1)
        if not port: self.close(); raise RuntimeError("Chrome did not start")
        self.port = port
        t = [x for x in json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")) if x["type"] == "page"][0]
        self.c = _WS(port, t["webSocketDebuggerUrl"].split(str(port), 1)[1], timeout)
        for d in ("Page", "Runtime", "Log", "Inspector"): self.c(d + ".enable")
        self.size(w, h, scale, mobile)

    def size(self, w, h, scale=1.0, mobile=False):
        self.W, self.H = w, h
        self.c("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=scale, mobile=mobile)
        self.c("Emulation.setTouchEmulationEnabled", enabled=bool(mobile))

    def on_new_document(self, source):
        self.c("Page.addScriptToEvaluateOnNewDocument", source=source)

    def js(self, e, fail=True):
        r = self.c("Runtime.evaluate", expression=e, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in r:
            d = r["exceptionDetails"]; msg = d.get("exception", {}).get("description") or d.get("text") or str(d)
            if fail: raise RuntimeError("in the page: " + msg[:800])
            return {"error": msg[:800]}
        return r["result"].get("value")

    def go(self, url):
        self.c("Emulation.setEmulatedMedia", features=[dict(name="prefers-reduced-motion", value="no-preference")])
        self.c("Page.navigate", url=url)

    def shot(self, path):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        open(path, "wb").write(base64.b64decode(self.c("Page.captureScreenshot", format="png")["data"]))
        return path

    def problems(self):
        self.js("1")
        out = []
        for e in self.c.ev:
            m, p = e.get("method"), e.get("params", {})
            if m == "Runtime.exceptionThrown": out.append("EXCEPTION " + json.dumps(p.get("exceptionDetails", {}))[:600])
            elif m == "Runtime.consoleAPICalled" and p.get("type") in ("error", "warning", "assert", "info"): out.append(p["type"].upper() + " " + " ".join(str(a.get("value", a.get("description", ""))) for a in p.get("args", []))[:600])
            elif m == "Log.entryAdded" and p.get("entry", {}).get("level") in ("error", "warning"): out.append("LOG " + p["entry"].get("text", "")[:600] + " " + p["entry"].get("url", ""))
        self.c.ev = []
        return out

    def close(self):
        if self in _open: _open.remove(self)
        try: self.c("Browser.close")
        except Exception: pass
        try: self.ch.wait(10)
        except Exception:
            try: self.ch.kill(); self.ch.wait(5)
            except Exception: pass
        for _ in range(20):
            try: shutil.rmtree(self.prof); break
            except Exception: time.sleep(.25)
