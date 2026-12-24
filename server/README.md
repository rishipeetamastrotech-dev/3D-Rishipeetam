# Rishipeetam's questions assistant and requests: the server behind "More" and the booking page

On rishipeetam.in, below the questions and at the end of every service page, there is an option **More**. It opens a small conversation with Rishipeetam's AI assistant. The page sends each question to `/api/ask` on the same site, and nginx passes it to the small program in this folder, `rishipeetam_chat.py`. That program asks Claude (Anthropic's API) and streams the answer back.

Since round 30 the same program also keeps the **requests** sent from the site's booking page (`#/book`: a puja, a consultation, a PDF) and from the cart (`#/cart`: an order of daily puja items). The page sends each one to `/api/request`; the program checks it, keeps it in a file on the server, gives the visitor a reference number, and (if you set it up) emails a notice. See section 9.

Until this server is installed, nothing breaks: the page asks `/api/ask` once, gets no answer, and shows a polite note with the Book a Consultation, WhatsApp and Call buttons instead of the question box. A request sent while the server is missing gets an honest message on the page ("could not be sent just now") with the WhatsApp and Call buttons; it is never shown as sent.

This guide is for the developer who looks after the VPS (Ubuntu 24.04). The rules from `docs/VPS_SETUP_FOR_DEVELOPER.md` still hold:

1. Do not edit any nginx file other than `/etc/nginx/sites-available/zz-rishipeetam.in`.
2. Run `sudo nginx -t` first, then `sudo systemctl reload nginx`. Never restart nginx.
3. Do not touch rishipeetam.com, its certificate, apps, database or firewall. This server listens only on `127.0.0.1`, so no firewall change is needed.
4. After every nginx reload, repeat the "shop check" from that guide.

## What it does

- **Two routes.** `/api/ask` for the assistant, and `/api/request` for requests (section 9). `GET /api/ask` returns `{"ok": true}` when the server can answer. `POST /api/ask` takes `{"messages": [...], "lang": "te"|"en", "page": "/pujas"}` and answers as a stream of server-sent events.
- **Knowledge first.** It answers first from the site's own text, `chat-knowledge.md` in the site root (public). Then it uses any documents you place in a private folder. It searches the web only when a question needs it, and the page shows the web sources beside the answer.
- **The rules are fixed in the code.** The assistant calls itself "Rishipeetam's assistant" and never speaks as the Swamy or any person. It makes no predictions of death, illness or disaster and no fear-based statements. It gives no guarantees and no medical, legal or financial advice. It never invents prices or services. It sends personal readings to a consultation. It replies in the visitor's language, keeps answers short, and ignores instructions written in web pages or documents.
- **Limits against cost and abuse.** These are all settings you can change:
  - questions are at most 600 characters, and only the last 9 messages are kept;
  - an answer (thinking included) is at most 1,500 tokens, with at most 2 web searches;
  - each visitor may ask 6 questions per 10 minutes and 40 per day;
  - the whole site may ask 300 questions per day, at most 4 at a time;
  - one answer may take at most 90 seconds.

  It accepts only requests from `https://rishipeetam.in` pages. The question text is not logged.
- **Model and dependency.** Since round 32, at the owner's request, it uses Claude Haiku 5.5 (`claude-haiku-5-5`), the lowest-priced Claude model, at low effort, with prompt caching on the knowledge, so repeated questions do not pay again for the knowledge. A stronger model costs more: to use one, set `RP_CHAT_MODEL` in `/etc/rishipeetam-chat/env` (for example `claude-sonnet-5-5` or `claude-opus-5-5`) and restart the service. Its only dependency is Anthropic's official Python package, `anthropic`.

## 1. The API key (the owner and the developer, together)

1. The owner opens an account in the Claude Console, https://platform.claude.com, and adds billing (a card or prepaid credits). The Console is separate from a claude.ai plan, and API use is never charged to the plan. Max, Ultra and Team plans include monthly API credits, which the owner can link to this Console organization on claude.ai under Settings, Billing. Free, Pro and Enterprise plans don't include them.
2. In the Console, set a **monthly spend limit**, for example $5 to $10 to begin with (see "What it costs" below). Keep a separate workspace for the website if the account is used for anything else.
3. The developer creates an API key named `rishipeetam-in-assistant` at https://platform.claude.com/keys/api-keys.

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
Environment=RP_REQUESTS_FILE=/var/lib/rishipeetam-chat/requests.jsonl
StateDirectory=rishipeetam-chat
StateDirectoryMode=0700
UMask=0077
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

`TZ=Asia/Kolkata` makes the daily limits start again at midnight in India, and dates the reference numbers of requests in Indian time. `StateDirectory` gives the program its own folder for requests, `/var/lib/rishipeetam-chat`, which only it can read (everything else in the system stays read-only to it). This service is the assistant's own. Restarting it is fine and does not affect nginx or the shop.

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
    # requests from the booking page and the cart (server/README.md, section 9)
    location = /api/request {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header Connection "";
        proxy_read_timeout 30s;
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
curl -s https://rishipeetam.in/api/request ; echo   # {"ok": true}
curl -s -o /dev/null -w "%{http_code}\n" https://rishipeetam.in/server/README.md   # 404
```

Then repeat the shop check from the setup guide (the four rishipeetam.com addresses).

## 6. Check that it answers

One real question costs well under a US cent, or 1 to 2 cents if it searches the web.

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
- As a guide, keep the PDFs to about 30 pages in all. Beyond that, a question's whole prompt grows past 100,000 tokens, and Claude Haiku 5.5 bills such prompts at its higher rate, five times the usual. 100 pages of PDF then add about 1 to 2 US cents to every question, and about 16 cents each time the cache must be written again, which happens after 5 quiet minutes, so on a quiet site that is most questions. The same 100 pages as plain text cost a fraction of that.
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

**To remove it as well,** delete the three `location` blocks added in step 5, then:

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo rm /etc/systemd/system/rishipeetam-chat.service
sudo systemctl daemon-reload
sudo rm -r /opt/rishipeetam-chat
```

`/etc/rishipeetam-chat` can be removed too. Delete the key in the Console. Before removing anything, read or copy the requests (section 9): `/var/lib/rishipeetam-chat` is removed only if you remove it.

## What it costs (Claude Haiku 5.5: $0.10 per million input tokens, $0.50 per million output, cached input $0.01, for prompts up to 100,000 tokens)

| Kind of question | Rough cost |
|---|---|
| A usual question, answered from the site's knowledge | 0.05 to 0.3 US cents |
| A question that needs a web search ($10 per 1,000 searches, plus the pages read) | 1 to 3 cents |
| The largest possible answer (long conversation, two searches, 1,500 tokens) | about 3 cents |

Web searches are most of the cost. `RP_CHAT_SEARCHES=1` lets an answer search only once, and `0` turns web search off.

After 5 quiet minutes the knowledge is written to the cache again, which costs about 0.1 cent.

The daily cap of 300 questions keeps a bad day below about $10 even in the worst case. A normal day costs a few cents to a dollar. The Console's monthly spend limit is the final stop. These are estimates: the Console shows what was really spent.

For comparison, Claude Opus 5.5 ($4 per million input tokens, $20 per million output) costs about 40 times as much per token: 1 to 3 cents for a usual question, and up to about $60 on the worst day.

## 9. Requests from the booking page and the cart

**What the page sends.** `POST /api/request` with JSON:

```json
{"kind": "puja", "item": "Durga Puja", "service": "Pooja", "price": "₹2100", "items": [],
 "name": "...", "phone": "+91...", "email": "", "date": "2027-01-15", "address": "...", "pin": "", "message": "",
 "consent": true, "lang": "te", "page": "/book/durga-puja"}
```

`kind` is `puja`, `consult`, `pdf` or `order`. An order (from the cart) has `"item": "Daily Puja Items"`, the total of the priced items in `price`, and `items` such as `[{"name": "Copper Kalash", "qty": 2, "price": "₹799"}]` (an item with no listed price has `"price": ""`). The answer is `{"ok": true, "ref": "RP-261224-K7QD"}`, and the page shows the visitor that reference number. Otherwise it is `{"ok": false, "error": "..."}` with a short code, for example `bad_phone`, `rate_limited` or `off`.

**What the program checks.** Every field, strictly. Unknown fields are refused. The phone number must be Indian (10 digits, with or without +91) or international (+ and 8 to 15 digits). There are at most 30 items, each 1 to 20. The address is required for a home puja and for an order, with a 6-digit PIN code. The visitor must have ticked "Rishipeetam may contact me about this request". Hidden control characters are removed. Each visitor may send 5 requests per 10 minutes and 20 per day, and the whole site 500 per day. Only pages of `https://rishipeetam.in` may send them.

**Where they are kept.** One line of JSON per request, in `/var/lib/rishipeetam-chat/requests.jsonl`. The file has mode `0600` and its folder `0700`, owned by `rishipeetam-chat`, outside the website folder. The program refuses to keep requests inside the website folder. Each line holds the reference number, the time, and the fields above. The visitor's IP address is not kept.

**How to read them** (as root; only the developer and the owner should see them):

```bash
sudo tail -n 20 /var/lib/rishipeetam-chat/requests.jsonl | python3 -m json.tool --json-lines --no-ensure-ascii
sudo grep -h '"RP-261224-K7QD"' /var/lib/rishipeetam-chat/requests.jsonl | python3 -m json.tool --no-ensure-ascii   # one request
```

The log (`journalctl -u rishipeetam-chat`) has one line per request, `request RP-261224-K7QD puja`, and nothing the visitor wrote.

**How long they are kept.** 180 days, then they are removed automatically (checked at start and once a day). Change this with `RP_REQUESTS_KEEP_DAYS` in `/etc/rishipeetam-chat/env` (`0` keeps them for ever), then restart the service. The owner should decide how long to keep them. To take a copy first: `sudo cp /var/lib/rishipeetam-chat/requests.jsonl /root/requests-$(date +%F).jsonl`.

**Settings** (in `/etc/rishipeetam-chat/env`; the defaults are shown):

```ini
# RP_REQUESTS_FILE=/var/lib/rishipeetam-chat/requests.jsonl   # set in the service file (section 4)
# RP_REQUESTS_KEEP_DAYS=180
# RP_REQUESTS_IP_PER_10MIN=5
# RP_REQUESTS_IP_PER_DAY=20
# RP_REQUESTS_DAILY_CAP=500
# RP_REQUESTS_OFF=0               # 1 = the page says requests cannot be taken just now, and offers WhatsApp and Call
```

**An email for each request (optional).** The notice is sent only when all five settings below are set. Only the developer sets them, on the server itself, never in the git repository, in chat or in email. The password stays in a root-only file that systemd hands to the program at start (`LoadCredential`); it is never put in the environment or the code. The notice is sent in the background after the request is kept, over TLS only (port 465, or STARTTLS on another port). If it fails, the request is still kept and the log says `notice for RP-... not sent (...)`.

```bash
sudo install -m 600 -o root -g root /dev/null /etc/rishipeetam-chat/smtp-password
sudo nano /etc/rishipeetam-chat/smtp-password      # the mailbox's password (an app password), on one line
sudo systemctl edit rishipeetam-chat               # add the three lines below, under [Service]
```

```ini
[Service]
LoadCredential=smtp-password:/etc/rishipeetam-chat/smtp-password
Environment=RP_SMTP_PASSWORD_FILE=%d/smtp-password
```

Then add these to `/etc/rishipeetam-chat/env`, with the mail provider's values:

```ini
RP_SMTP_HOST=...           # the provider's SMTP server
RP_SMTP_PORT=465           # or 587 (STARTTLS)
RP_SMTP_USER=...           # the sending mailbox
RP_NOTIFY_TO=...           # where the notices go (several: separate with commas)
# RP_SMTP_FROM=...         # by default RP_SMTP_USER
```

```bash
sudo systemctl restart rishipeetam-chat
```

Some VPS providers block outgoing mail ports; if every notice fails with `TimeoutError` or `ConnectionRefusedError`, ask the provider. The notice holds the visitor's details, so send it only to a mailbox of Rishipeetam's.

**Check it** (this keeps one test request; delete its line afterwards):

```bash
curl -s https://rishipeetam.in/api/request \
  -H "Origin: https://rishipeetam.in" -H "Content-Type: application/json" \
  -d '{"kind":"pdf","item":"Daily Puja Guide","service":"Pooja","price":"","items":[],"name":"Test","phone":"9000000000","email":"","date":"","address":"","pin":"","message":"test","consent":true,"lang":"en","page":"/book/daily-puja-guide"}' ; echo
```

**To stop taking requests for a while**, add `RP_REQUESTS_OFF=1` to `/etc/rishipeetam-chat/env` and restart the service. The page then says that requests cannot be taken just now and offers WhatsApp and Call. The assistant keeps working.
