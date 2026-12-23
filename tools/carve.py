import sys,os,json,socket,base64,struct,subprocess,threading,time,zlib,urllib.request,functools,http.server,tempfile
# The carving workshop, run on our own computer (needs Chrome):
#   python tools/carve.py look <folder> <width> <0,1,..>   pictures to judge by
#   python tools/carve.py finish <0,1,..>                  writes carvings/1.js to 7.js, and 1s.js to 7s.js for phones
#   python tools/carve.py siddha [picture.png width]        writes carvings/siddha.js and siddha-s.js; with a picture it only shows how he looks
#      (his face is sculpted; to bake a licensed picture of a face onto him instead, see FACE_IMAGE at the top of tools/siddha.js)
# The bodies start from the MakeHuman base figure and shapes, which its makers gave to the public domain (CC0). The Siddha's skin is a photographed one from their
# system assets (CC0 as well). Missing pieces are fetched into tools/anatomy/.
site=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));mode=sys.argv[1];out=sys.argv[2] if mode=="look" else tempfile.mkdtemp()
MH="https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/";store=os.path.join(site,"tools","anatomy")
def skin(name): # one file out of MakeHuman's packet of 280 MB, without fetching the rest
    U="https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip"
    def part(a,b=None):return urllib.request.urlopen(urllib.request.Request(U,headers={"Range":f"bytes={a}-{b}" if b else f"bytes={a}","User-Agent":"carving-workshop/1.0"}),timeout=120).read()
    t=part(-70000);i=t.rfind(b"PK\5\6");size,at=struct.unpack("<II",t[i+12:i+20]);d=part(at,at+size-1);p=0
    while d[p:p+4]==b"PK\1\2":
        how,=struct.unpack("<H",d[p+10:p+12]);cs,us,nl,el,cl=struct.unpack("<IIHHH",d[p+20:p+34]);lo,=struct.unpack("<I",d[p+42:p+46]);n=d[p+46:p+46+nl].decode("utf8");p+=46+nl+el+cl
        if n.endswith("/"+name):
            nl,el=struct.unpack("<HH",part(lo+26,lo+29));b=part(lo+30+nl+el,lo+29+nl+el+cs);b=zlib.decompress(b,-15) if how else b;assert len(b)==us;return b
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_GET(s):
        p=s.path.split("?")[0]
        if p.startswith("/tools/anatomy/") and ".." not in p:
            p=p[15:];f=os.path.join(store,*p.split("/"))
            if not os.path.exists(f):
                d=skin(p[6:]) if p.startswith("skins/") else urllib.request.urlopen(urllib.request.Request(MH+p,headers={"User-Agent":"carving-workshop/1.0"}),timeout=60).read();os.makedirs(os.path.dirname(f),exist_ok=True);open(f,"wb").write(d)
        super().do_GET()
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Hd,directory=site))
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_port}/"
prof=tempfile.mkdtemp(dir=out)
ch=subprocess.Popen([r"C:\Program Files\Google\Chrome\Application\chrome.exe","--headless=new","--remote-debugging-port=0","--user-data-dir="+prof,"--no-first-run","--hide-scrollbars","--enable-gpu","--ignore-gpu-blocklist","--use-angle=d3d11","about:blank"],stderr=subprocess.DEVNULL)
import atexit;atexit.register(ch.kill) # never leave a Chrome behind, even when something fails
pf=os.path.join(prof,"DevToolsActivePort")
for _ in range(200):
    try:port=int(open(pf).read().split()[0]);break
    except(OSError,IndexError):time.sleep(.1)
class WS:
    def __init__(s,path):
        s.s=socket.create_connection(("127.0.0.1",port));s.s.settimeout(900)
        s.s.sendall(f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        b=b""
        while b"\r\n\r\n" not in b:b+=s.s.recv(1)
        s.n=0;s.ev=[]
    def rd(s,n):
        b=b""
        while len(b)<n:b+=s.s.recv(n-len(b))
        return b
    def recv(s):
        d=b""
        while 1:
            a,l=s.rd(2);l&=127
            if l==126:l=struct.unpack(">H",s.rd(2))[0]
            elif l==127:l=struct.unpack(">Q",s.rd(8))[0]
            d+=s.rd(l)
            if a&128:return json.loads(d)
    def __call__(s,m,**p):
        s.n+=1;i=s.n;d=json.dumps(dict(id=i,method=m,params=p)).encode();k=os.urandom(4)
        l=len(d);h=bytes([129])+(bytes([128|l]) if l<126 else bytes([254])+struct.pack(">H",l))
        s.s.sendall(h+k+bytes(c^k[j%4] for j,c in enumerate(d)))
        while 1:
            r=s.recv()
            if r.get("id")==i:
                if "error" in r:raise Exception(m,r)
                return r["result"]
            s.ev.append(r)
t=[x for x in json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")) if x["type"]=="page"][0]
c=WS(t["webSocketDebuggerUrl"].split(str(port),1)[1])
for d in("Page","Runtime","Network","Log"):c(d+".enable")
def js(e):
    r=c("Runtime.evaluate",expression=e,returnByValue=True,awaitPromise=True)
    return r["result"].get("value",r.get("exceptionDetails"))
def shot(n):
    time.sleep(.5)
    open(os.path.join(out,n+".png"),"wb").write(base64.b64decode(c("Page.captureScreenshot",format="png")["data"]))

if mode=="siddha":
    c("Page.navigate",url=URL+"tools/siddha.html");time.sleep(1);look=len(sys.argv)>2
    print(js(f"make({sys.argv[3] if look else 2560},'{'' if look else 'finish'}')"),flush=True)
    if look:open(sys.argv[2],"wb").write(base64.b64decode(js("picture()").split(",")[1]))
    else:
        v=js("packed()");painted=bool(v[6]);like=bool(v[7]);v=v[:6];print([len(x)//1024 for x in v],"KB","painted face" if painted else "sculpted face")
        for tail,q in(("",v[:3]),("-s",v[3:])):
            with open(os.path.join(site,"carvings",f"siddha{tail}.js"),"w",encoding="utf8",newline="\n") as f:f.write("// Made by tools/carve.py siddha: his colour and outline, then slopes, shade and lights, then his height; last, whether a picture of a face was baked onto him\nwindow.SIDDHA = [" + ",\n".join(f'"{x}"' for x in q) + ',\n{"painted": ' + ("true" if painted else "false") + ', "likeness": ' + ("true" if like else "false") + "}];\n")
    c("Browser.close");srv.shutdown();sys.exit()
c("Page.navigate",url=URL+"tools/carve.html");time.sleep(1)
W=int(sys.argv[3]) if mode=="look" else 2080
a=sys.argv[4:] if mode=="look" else sys.argv[2:];ks=[int(x) for x in a[0].split(",")] if a else list(range(7))
if mode=="finish":os.makedirs(os.path.join(site,"carvings"),exist_ok=True)
for n in range(0,len(ks),4):
    part=ks[n:n+4];print(part,js(f"make({part},{W})"),flush=True)
    for k in part:
        if mode=="look":open(os.path.join(out,f"r{k}.png"),"wb").write(base64.b64decode(js(f"picture({k})").split(",")[1]));continue
        full,half,high,low=js(f"pack({k},.5)");print(k,[len(x)//1024 for x in(full,half,high,low)],"KB",flush=True)
        for tail,a,b in(("",full,high),("s",half,low)):
            with open(os.path.join(site,"carvings",f"{k+1}{tail}.js"),"w",encoding="utf8",newline="\n") as f:f.write(f'// Made by tools/carve.py: slopes, shade, gilding and torch shadows of the carving, then its height\n(window.CARVINGS = window.CARVINGS || {{}})[{k}] = ["{a}",\n"{b}"];\n')
    js(f"{part}.forEach((k)=>{{delete done[k]}})")
for e in c.ev:
    if e["method"] in("Runtime.exceptionThrown","Log.entryAdded"):print(json.dumps(e["params"])[:600])
c("Browser.close");srv.shutdown()
