import sys,os,json,socket,base64,struct,subprocess,threading,time,urllib.request,functools,http.server,tempfile
# The fire, simulated on our own computer (needs Chrome):
#   python tools/fire.py look <picture.png> ['{"cool":1.2}']   sixteen moments of it, to judge by
#   python tools/fire.py finish                                writes fire.js, and fire-s.js for phones
site=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));mode=sys.argv[1];out=tempfile.mkdtemp()
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Hd,directory=site))
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_port}/"
prof=tempfile.mkdtemp(dir=out)
ch=subprocess.Popen([r"C:\Program Files\Google\Chrome\Application\chrome.exe","--headless=new","--remote-debugging-port=0","--user-data-dir="+prof,"--no-first-run","--hide-scrollbars","--enable-gpu","--ignore-gpu-blocklist","--use-angle=d3d11","about:blank"],stderr=subprocess.DEVNULL)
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

c("Page.navigate",url=URL+"tools/fire.html");time.sleep(1)
opt=sys.argv[3] if mode=="look" and len(sys.argv)>3 else "{}"
a=js(f"burn({opt})")
if not isinstance(a,list):print(json.dumps(a)[:1500])
elif mode=="look":open(sys.argv[2],"wb").write(base64.b64decode(js("show(16,4)").split(",")[1]));print([len(x)//1024 for x in a],"KB")
else:
    for n,x in(("fire",a[0]),("fire-s",a[1])):open(os.path.join(site,n+".js"),"w",encoding="utf8",newline="\n").write('// Made by tools/fire.py: 64 moments of a burning torch, eight by eight\nwindow.FIRE = "'+x+'";\n');print(n,len(x)//1024,"KB")
c("Browser.close");srv.shutdown()
