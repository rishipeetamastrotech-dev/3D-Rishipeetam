# Rishipeetam's questions assistant: the server behind "More"

On rishipeetam.in, below the questions and at the end of every service page, there is an option **More**. It opens a small conversation with Rishipeetam's AI assistant. The page sends each question to `/api/ask` on the same site, and nginx passes it to the small program in this folder, `rishipeetam_chat.py`. That program asks Claude (Anthropic's API) and streams the answer back.

Until this server is installed, nothing breaks: the page asks `/api/ask` once, gets no answer, and shows a polite note with the Book a Consultation, WhatsApp and Call buttons instead of the question box.

This guide is for the developer who looks after the VPS (Ubuntu 24.04). The rules from `docs/VPS_SETUP_FOR_DEVELOPER.md` still hold:

1. Do not edit any nginx file other than `/etc/nginx/sites-available/zz-rishipeetam.in`.
2. Run `sudo nginx -t` first, then `sudo systemctl reload nginx`. Never restart nginx.
3. Do not touch rishipeetam.com, its certificate, apps, database or firewall. This server listens only on `127.0.0.1`, so no firewall change is needed.
4. After every nginx reload, repeat the "shop check" from that guide.

## What it does

- **One route.** `GET /api/ask` returns `{"ok": true}` when the server can answer. `POST /api/ask` takes `{"messages": [...], "lang": "te"|"en", "page": "/pujas"}` and answers as a stream of server-sent events.
- **Knowledge first.** It answers first from the site's own text, `chat-knowledge.md` in the site root (public). Then it uses any documents you place in a private folder. It searches the web only when a question needs it, and the page shows the web sources beside the answer.
- **The rules are fixed in the code.** The assistant calls itself "Rishipeetam's assistant" and never speaks as the Swamy or any person. It makes no predictions of death, illness or disaster and no fear-based statements. It gives no guarantees and no medical, legal or financial advice. It never invents prices or services. It sends personal readings to a consultation. It replies in the visitor's language, keeps answers short, and ignores instructions written in web pages or documents.
- **Limits against cost and abuse.** These are all settings you can change:
  - questions are at most 600 characters, and only the last 9 messages are kept;
  - an answer (thinking included) is at most 1,500 tokens, with at most 2 web searches;
  - each visitor may ask 6 questions per 10 minutes and 40 per day;
  - the whole site may ask 300 questions per day, at most 4 at a time;
  - one answer may take at most 90 seconds.

  It accepts only requests from `https://rishipeetam.in` pages. The question text is not logged.
- **Model and dependency.** It uses Claude Opus 5.5 (`claude-opus-5-5`) at low effort, with prompt caching on the knowledge, so repeated questions do not pay again for the knowledge. Its only dependency is Anthropic's official Python package, `anthropic`.

## 1. The API key (the owner and the developer, together)

1. The owner opens an account at https://console.anthropic.com and adds billing (a card or prepaid credits).
2. In the Console, set a **monthly spend limit**, for example $25 to $50 to begin with. Keep a separate workspace for the website if the account is used for anything else.
3. The developer creates an API key named `rishipeetam-in-assistant`.

**The key never goes into chat, email, WhatsApp, the git repository or any file except the one below.** The developer types or pastes it directly into the server in step 3. If a key is ever shared by mistake, delete it in the Console and create a new one.

## 2. Install the program

Check that the port is free. If anything is printed, choose another port, for example 8797, and use it in steps 3 and 5.

```bash
ss -ltn | grep ':8787 '
```

Then install:

```bash
python3 --version                                  # 3.12 on Ubuntu 24.04
python3 -m venv --help >/dev/null || sudo apt-get install -y python3-venv   # only if venv is missing; no apt upgrade
sudo useradd --system --no-create-home --shell /usr/sbin/nologin rishipeetam-chat
sudo install -d -m 755 /opt/rishipeetam-chat /opt/rishipeetam-chat/app
sudo python3 -m venv /opt/rishipeetam-chat/venv
sudo /opt/rishipeetam-chat/venv/bin/pip install --upgrade pip anthropic
sudo install -m 644 /srv/rishipeetam.in/site/server/rishipeetam_chat.py /opt/rishipeetam-chat/app/
```

The program is copied to `/opt` on purpose. The site folder updates itself from git every two minutes, but the program that holds the key changes only when you copy it (see "Updating" below). The public knowledge, `chat-knowledge.md`, is still read straight from the site folder, so the site's own wording stays current.

## 3. Settings and the key (root only)

```bash
sudo install -d -m 755 /etc/rishipeetam-chat
sudo install -d -m 750 -o root -g rishipeetam-chat /etc/rishipeetam-chat/knowledge
sudo install -m 600 -o root -g root /dev/null /etc/rishipeetam-chat/env
sudo nano /etc/rishipeetam-chat/env
```

Put this in the file, with the real key typed in place of the dots:

```ini
ANTHROPIC_API_KEY=sk-ant-...
# Optional; the defaults are shown. Remove the # to change one.
# RP_CHAT_PORT=8787
# RP_CHAT_DAILY_CAP=300          # questions per day for the whole site
# RP_CHAT_IP_PER_10MIN=6         # questions per visitor per 10 minutes
# RP_CHAT_IP_PER_DAY=40          # questions per visitor per day
# RP_CHAT_SEARCHES=2             # web searches per answer; 0 = never search the web
# RP_CHAT_MAX_TOKENS=1500        # longest answer, thinking included
# RP_CHAT_OFF=0                  # 1 = switched off: the page shows only the consultation buttons
# RP_CHAT_LOG_QUESTIONS=0        # 1 = write the first 300 characters of each question to the log (leave 0)
```

systemd reads this file as root before it starts the program. The program itself runs as the user `rishipeetam-chat` and cannot read the file.

Other settings exist (see the top of `rishipeetam_chat.py`): `RP_CHAT_MODEL`, `RP_CHAT_EFFORT`, `RP_CHAT_MAX_QUESTION`, `RP_CHAT_MAX_MESSAGES`, `RP_CHAT_CONCURRENT`, `RP_CHAT_DEADLINE`, `RP_CHAT_ORIGINS`, `RP_CHAT_PRIVATE_DIR`, `RP_CHAT_PUBLIC_KNOWLEDGE`.

## 4. The service

```bash
sudo tee /etc/systemd/system/rishipeetam-chat.service >/dev/null <<'EOF'
[Unit]
Description=Rishipeetam questions assistant (/api/ask on 127.0.0.1)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=rishipeetam-chat
Group=rishipeetam-chat
Environment=TZ=Asia/Kolkata
Environment=PYTHONUNBUFFERED=1
Environment=RP_CHAT_PUBLIC_KNOWLEDGE=/srv/rishipeetam.in/site/chat-knowledge.md
EnvironmentFile=/etc/rishipeetam-chat/env
ExecStart=/opt/rishipeetam-chat/venv/bin/python /opt/rishipeetam-chat/app/rishipeetam_chat.py
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=yes
LockPersonality=yes
MemoryMax=300M
TasksMax=64

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now rishipeetam-chat
sudo systemctl status rishipeetam-chat --no-pager
curl -s http://127.0.0.1:8787/api/ask ; echo        # {"ok": true}
```

`TZ=Asia/Kolkata` makes the daily limits start again at midnight in India. This service is the assistant's own. Restarting it is fine and does not affect nginx or the shop.

## 5. nginx: one block in `zz-rishipeetam.in` only

First take a copy, as the setup guide says:

```bash
sudo cp -a /etc/nginx /root/nginx-backup-$(date +%F-%H%M)
sudo nano /etc/nginx/sites-available/zz-rishipeetam.in
```

In that file, find the `server { listen 443 ssl; server_name rishipeetam.in; ... }` block, the one with `include snippets/rishipeetam-in-site.conf;`. Add these lines inside it, just above the `include` line. Change nothing else, and leave the `www` block alone.

```nginx
    # Rishipeetam's questions assistant (server/README.md)
    location = /api/ask {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header Connection "";
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 150s;
        client_max_body_size 16k;
    }
    # the program's own folder is not part of the website
    location ^~ /server/ { return 404; }
```

`proxy_buffering off` lets each answer appear word by word. `X-Real-IP` must stay, because the per-visitor limits depend on it.

Then:

```bash
sudo nginx -t && sudo systemctl reload nginx        # never restart
curl -s https://rishipeetam.in/api/ask ; echo       # {"ok": true}
curl -s -o /dev/null -w "%{http_code}\n" https://rishipeetam.in/server/README.md   # 404
```

Then repeat the shop check from the setup guide (the four rishipeetam.com addresses).

## 6. Check that it answers

One real question costs a few cents.

```bash
curl -sN https://rishipeetam.in/api/ask \
  -H "Origin: https://rishipeetam.in" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What pujas does Rishipeetam offer?"}],"lang":"en","page":""}'
```

You should see lines such as `event: delta` / `data: {"text": "..."}`, and at the end `event: done`. Then open https://rishipeetam.in, choose **More**, and ask a question in Telugu and one in English.

The log has one line per question: the outcome, the time taken, the tokens and the number of searches. It never contains the question text.

```bash
journalctl -u rishipeetam-chat -n 50 --no-pager
```

Common log lines:

| Log line | What to do |
|---|---|
| `the API key is missing or not accepted` | Check `/etc/rishipeetam-chat/env`, then `sudo systemctl restart rishipeetam-chat`. |
| `the anthropic package is too old` | `sudo /opt/rishipeetam-chat/venv/bin/pip install --upgrade anthropic`, then restart the service. |
| `ask api_rate_limited` or `ask api_status_529` | The API is busy or the Console limit was reached. Visitors are asked to try again shortly. |

## 7. Documents for the assistant (private)

Put `.md`, `.txt` or `.pdf` files in `/etc/rishipeetam-chat/knowledge/`:

```bash
sudo install -m 640 -o root -g rishipeetam-chat "Puja guide.pdf" /etc/rishipeetam-chat/knowledge/
```

- They are read again within a minute of any change. No restart is needed. To remove a document, delete the file.
- Hidden files are skipped. At most 400,000 characters of text and 15 MB of PDFs are used. Anything beyond that is left out, with a line in the log.
- **Keep documents short, and prefer text to PDF.** Every document goes with every question, read from the cache. A PDF is sent as page images as well as its text, which costs much more than plain text.
- As a guide, each 100 pages of PDF adds about 5 US cents to every question. It also adds about $1.25 each time the cache must be written again, which happens after 5 quiet minutes, so on a quiet site that is most questions. The same 100 pages as plain text cost a fraction of that.
- These files are never shown on the website. However, the assistant may quote from them in its answers, so put nothing there that must stay secret.
- The public knowledge, `chat-knowledge.md` in the site root, is kept in git with the site. Edit it there.

## 8. Updating, switching off, removing

**When `server/rishipeetam_chat.py` changes in git:**

```bash
sudo install -m 644 /srv/rishipeetam.in/site/server/rishipeetam_chat.py /opt/rishipeetam-chat/app/
sudo systemctl restart rishipeetam-chat
```

**To switch the assistant off for a while** (the page keeps showing **More**, with only the consultation buttons):

```bash
echo 'RP_CHAT_OFF=1' | sudo tee -a /etc/rishipeetam-chat/env >/dev/null
sudo systemctl restart rishipeetam-chat
```

To switch it on again, delete that line and restart the service.

**To stop it completely:**

```bash
sudo systemctl disable --now rishipeetam-chat
```

The page then shows the polite note on its own.

**To remove it as well,** delete the two `location` blocks added in step 5, then:

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo rm /etc/systemd/system/rishipeetam-chat.service
sudo systemctl daemon-reload
sudo rm -r /opt/rishipeetam-chat
```

`/etc/rishipeetam-chat` can be removed too. Delete the key in the Console.

## What it costs (Claude Opus 5.5: $4 per million input tokens, $20 per million output, cached input $0.20)

| Kind of question | Rough cost |
|---|---|
| A usual question, answered from the site's knowledge | 1 to 3 US cents |
| A question that needs a web search ($10 per 1,000 searches, plus the pages read) | 4 to 10 cents |
| The largest possible answer (long conversation, two searches, 1,500 tokens) | about 20 cents |

After 5 quiet minutes the knowledge is written to the cache again, which costs about 5 cents.

The daily cap of 300 questions keeps a bad day below about $60 even in the worst case. A normal day costs far less. The Console's monthly spend limit is the final stop.
