// Rishipeetam: booking, requests and the cart, all on this site (round 30; the owner: "Everything should be in this website!!!").
// The booking page (#/book/<what>, made by gen30.py, opened by services.js) takes a request for one puja, consultation or PDF; #/book alone offers the choice of all.
// The cart (#/cart) holds the daily puja items chosen with "Add to Cart". It is kept in this browser (localStorage "rp-cart": which items and how many, nothing
// personal) and sent as one order request. Nothing is paid on this site and nothing here speaks of payment: Rishipeetam contacts the visitor to confirm.
// How a request is sent, chosen as the page runs (as chat.js does):
//   1. in the private preview on claude.ai: the page's "db" capability, one document requests/<reference number> per request (nothing is written before "Send");
//   2. on rishipeetam.in: POST /api/request on the same site, kept by server/rishipeetam_chat.py (window.RP_REQUEST_API may name another path, for tests);
//   3. neither (a page opened from a folder, or another host): the form says plainly that requests cannot be sent from this copy, and offers WhatsApp and Call.
// Names and prices come only from the page's own list (script#bk-items). What the visitor types, and what the browser keeps, is only ever shown as text.
// The words are plain English, like the rest of the pages of services, until the owner gives Telugu wording for them.
(() => {
  const root = document.documentElement;
  const dataEl = document.getElementById("bk-items"), bookPg = document.getElementById("svc-p-book"), cartPg = document.getElementById("svc-p-cart");
  if (!dataEl || !bookPg || !cartPg || window.rpBooking) return;
  let DATA = null;
  try { DATA = JSON.parse(dataEl.textContent); } catch {}
  if (!DATA || !DATA.book || !DATA.items || !DATA.order) return;
  const BOOK = DATA.book, ITEMS = DATA.items, ORDER = DATA.order;
  const has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  window.rpBooking = {
    // the name of a booking address, for the "More" assistant (chat.js) and anyone else who asks
    title(r) {
      if (r === "/cart") return "Cart";
      const m = /^\/book(?:\/([a-z0-9-]+))?$/.exec(r || "");
      return m ? (m[1] && has(BOOK, m[1]) ? BOOK[m[1]].title : "Book") : "";
    },
  };

  // ---- How requests are sent ----
  const preview = !!(window.claude && typeof window.claude.use === "function");
  const api = typeof window.RP_REQUEST_API === "string" ? window.RP_REQUEST_API : /^(www\.)?rishipeetam\.in$/.test(location.hostname) && /^https?:$/.test(location.protocol) ? "/api/request" : "";
  let mode = preview ? "preview" : api ? "server" : "none";
  const SAY = {
    off: "Requests cannot be sent from this copy of the site. Please message us on WhatsApp or call us.",
    full: "Requests cannot be taken just now. Please message us on WhatsApp or call us.",
    rate_limited: "Too many requests have been sent from here today. Please try again later, or message us on WhatsApp or call us.",
    not_granted: "Your request was not sent, because saving it was not allowed. You can try again, or message us on WhatsApp or call us.",
    invalid: "Some of these details could not be accepted. Please check them and try again, or message us on WhatsApp or call us.",
    unavailable: "Your request could not be sent just now. Please try again in a few minutes, or message us on WhatsApp or call us.",
    unconfirmed: "We could not confirm that your request was received. Please message us on WhatsApp or call us.",
  };
  const live = el("p", "bk-live");
  live.setAttribute("role", "status");
  live.setAttribute("lang", "en-IN"); /* the page itself may be in Telugu; what is said here is English */
  document.body.append(live);
  const say = (t) => { live.textContent = ""; setTimeout(() => { live.textContent = t; }, 60); };

  // the reference number: RP-<yymmdd>-<4 letters or digits>, the same form as the server's (no 0/O, 1/I/L to misread)
  const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const makeRef = () => {
    const d = new Date(), r = new Uint32Array(4);
    crypto.getRandomValues(r);
    return "RP-" + pad(d.getFullYear() % 100) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + [...r].map((x) => ALPHA[x % ALPHA.length]).join("");
  };

  // 1. the private preview: the "db" capability. use() may take long, or give nothing (then requests cannot be sent from here); it is asked for
  // when a form is first shown, never written to before "Send". A set() that fails as "unavailable" (or in a way not known) is tried once more, with
  // the same reference number, so that a second try can only replace the first.
  let dbP = null;
  const NONE = { none: true }, BROKEN = { broken: true };
  const getDb = () => dbP || (dbP = Promise.resolve().then(() => window.claude.use("db")).then((d) => d || NONE, () => { dbP = null; return BROKEN; }));
  const PREVIEW = {
    invalid_argument: "off", capability_disabled: "off", capability_removed: "off",
    not_granted: "not_granted", revoked: "not_granted", resource_exhausted: "full", quota_exceeded: "full",
  };
  async function viaPreview(rec) {
    const db = await Promise.race([getDb(), wait(10000).then(() => null)]);
    if (db === NONE) return { ok: false, error: "off" };
    if (!db || db === BROKEN || typeof db.doc !== "function") return { ok: false, error: "unavailable" };
    const ref = makeRef(), doc = Object.assign({}, rec, { ref, at: new Date().toISOString() });
    for (let i = 0; ; i++) {
      let code = "";
      const put = Promise.resolve().then(() => db.doc("requests/" + ref).set(doc)).then(() => true);
      try {
        const r = await Promise.race([put, wait(45000).then(() => false)]); /* the first write may wait for the visitor to allow it */
        return r ? { ok: true, ref } : { ok: false, error: "unconfirmed", ref, later: put };
      } catch (e) { code = (e && typeof e.code === "string" && e.code) || ""; }
      const why = PREVIEW[code] || "unavailable";
      if (why === "unavailable" && i === 0) { await wait(700 + Math.random() * 1300); continue; }
      return { ok: false, error: why };
    }
  }
  // 2. rishipeetam.in: the server keeps the request and gives its reference number
  async function viaServer(rec) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec), credentials: "same-origin", cache: "no-store", signal: c.signal });
      let d = null;
      try { d = await r.json(); } catch {}
      if (r.ok && d && d.ok === true && typeof d.ref === "string" && /^RP-[0-9]{6}-[A-Z0-9]{4}$/.test(d.ref)) return { ok: true, ref: d.ref };
      const e = d && typeof d.error === "string" ? d.error : "";
      if (r.status === 429 || e === "rate_limited") return { ok: false, error: "rate_limited" };
      if (e === "off" || e === "full" || r.status === 503) return { ok: false, error: "full" };
      if (r.status === 400 || r.status === 413 || r.status === 415) return { ok: false, error: "invalid" };
      return { ok: false, error: "unavailable" };
    } catch { return { ok: false, error: "unavailable" }; } finally { clearTimeout(t); }
  }
  const send = (rec) => (mode === "preview" ? viaPreview(rec) : mode === "server" ? viaServer(rec) : Promise.resolve({ ok: false, error: "off" }));
  // in the preview, the capability is asked for as soon as a form is shown, so that it is ready when the visitor sends
  const warm = () => { if (mode === "preview") getDb().then((d) => { if (d === NONE) { mode = "none"; showMode(); } }); };
  // 3. no way to send: said at the top of each form, with WhatsApp and Call; the button to send is not offered
  function showMode() {
    for (const pre of ["bk", "ct"]) {
      const off = mode === "none";
      $(pre + "-off").hidden = !off;
      $(pre + "-off-p").textContent = off ? SAY.off : "";
      $(pre + "-submit").closest(".bk-send").hidden = off;
      if (off) { $(pre + "-fail").hidden = true; $(pre + "-status").textContent = ""; }
    }
  }
  showMode();

  // ---- What the visitor types: checked here (and again by the server) ----
  const today = () => iso(new Date());
  const later = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d); };
  // a phone number: Indian, 10 digits with or without +91 (or a 0 before them), or from elsewhere with + and 8 to 15 digits. Kept as +<digits>.
  function phoneOf(v) {
    let s = String(v || "").replace(/[\s\-.()\u00a0]/g, "");
    if (s.startsWith("00")) s = "+" + s.slice(2);
    if (s.startsWith("+")) {
      const d = s.slice(1);
      if (!/^[0-9]{8,15}$/.test(d)) return "";
      if (d.startsWith("91")) { let r = d.slice(2); if (r.length === 11 && r[0] === "0") r = r.slice(1); return /^[1-9][0-9]{9}$/.test(r) ? "+91" + r : ""; }
      return "+" + d;
    }
    if (/^[6-9][0-9]{9}$/.test(s)) return "+91" + s;
    if (/^0[1-9][0-9]{9}$/.test(s)) return "+91" + s.slice(1);
    if (/^91[6-9][0-9]{9}$/.test(s)) return "+" + s;
    return "";
  }
  const showPhone = (p) => (p.startsWith("+91") ? "+91 " + p.slice(3) : p);
  const one = (v) => String(v || "").replace(/\s+/g, " ").trim();
  const CHECK = {
    name: (v) => { v = one(v); return !v ? "Enter your name." : !/\p{L}/u.test(v) ? "Enter your name in letters." : ""; },
    phone: (v) => (!one(v) ? "Enter your phone or WhatsApp number." : phoneOf(v) ? "" : "Enter a valid phone number: 10 digits for India, or + and the country code."),
    email: (v) => { v = one(v); return !v || (v.length <= 120 && /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()"]{2,}$/.test(v)) ? "" : "Enter a valid email address, or leave this empty."; },
    date: (v) => (!v ? "" : !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) ? "Enter a valid date." : v < today() ? "Choose today or a later date." : v > later(730) ? "Choose a date within the next two years." : ""),
    address: (v, need) => { v = String(v || "").trim(); return !v ? (need ? "Enter your address." : "") : v.replace(/\s+/g, "").length < 5 ? "Enter your full address." : ""; },
    pin: (v) => (/^[1-9][0-9]{5}$/.test(String(v || "").replace(/\s/g, "")) ? "" : "Enter the 6-digit PIN code."),
    message: () => "",
    consent: (v) => (v ? "" : "Tick the box so that Rishipeetam may contact you about this request."),
  };
  const KEYS = ["name", "phone", "email", "date", "address", "pin", "message", "consent"];
  const input = (pre, k) => $(pre + "-" + k);
  const box = (pre, k) => { const i = input(pre, k); return i && i.closest(".bk-f"); };
  const valueOf = (pre, k) => { const i = input(pre, k); return !i ? "" : i.type === "checkbox" ? i.checked : i.value; };
  const live1 = (pre, k) => { const b = box(pre, k); return !!b && !b.hidden; };
  const need = { bk: { address: false }, ct: { address: true } };
  function mark(pre, k, msg) {
    const i = input(pre, k), e = $(pre + "-" + k + "-e");
    if (!i || !e) return;
    e.textContent = msg;
    if (msg) i.setAttribute("aria-invalid", "true"); else i.removeAttribute("aria-invalid");
    box(pre, k).classList.toggle("bk-bad", !!msg);
  }
  const fieldError = (pre, k) => (live1(pre, k) ? CHECK[k](valueOf(pre, k), need[pre][k]) : "");
  function checkAll(pre) {
    const bad = [];
    for (const k of KEYS) { if (!input(pre, k)) continue; const m = fieldError(pre, k); mark(pre, k, m); if (m) bad.push(k); }
    return bad;
  }
  function clearMarks(pre) { for (const k of KEYS) mark(pre, k, ""); $(pre + "-status").textContent = ""; $(pre + "-fail").hidden = true; }
  // once a field has been marked, it is checked again as it is changed, and its mark goes as soon as it is right
  for (const pre of ["bk", "ct"]) {
    $(pre + "-form").addEventListener("input", (e) => {
      const k = e.target && e.target.name;
      if (k && CHECK[k] && e.target.getAttribute("aria-invalid") === "true") mark(pre, k, fieldError(pre, k));
    });
    $(pre + "-form").addEventListener("change", (e) => {
      const k = e.target && e.target.name;
      if (k && CHECK[k] && e.target.getAttribute("aria-invalid") === "true") mark(pre, k, fieldError(pre, k));
    });
  }
  const lang = () => (root.dataset.lang === "en" ? "en" : "te");
  const fields = (pre) => {
    const v = (k) => (live1(pre, k) ? valueOf(pre, k) : "");
    return {
      name: one(v("name")).slice(0, 80), phone: phoneOf(v("phone")), email: one(v("email")).slice(0, 120), date: v("date") || "",
      address: String(v("address") || "").trim().slice(0, 300), pin: String(v("pin") || "").replace(/\s/g, ""), message: String(v("message") || "").trim().slice(0, 1000),
      consent: true, lang: lang(),
    };
  };

  // ---- Sending one form: the checks, then the request, then the thanks (or, honestly, why not) ----
  const busy = { bk: false, ct: false };
  const LABEL = { bk: "Send request", ct: "Send order request" };
  async function submit(pre, rec, onDone) {
    if (busy[pre]) return;
    const btn = $(pre + "-submit"), status = $(pre + "-status"), failBox = $(pre + "-fail");
    if (mode === "none") { showMode(); $(pre + "-off").scrollIntoView({ block: "center" }); say(SAY.off); return; }
    const bad = checkAll(pre);
    if (bad.length) {
      status.textContent = bad.length === 1 ? "Please correct the field marked below." : `Please correct the ${bad.length} fields marked below.`;
      failBox.hidden = true;
      input(pre, bad[0]).focus();
      return;
    }
    const full = Object.assign(rec(), fields(pre));
    busy[pre] = true; btn.setAttribute("aria-disabled", "true"); btn.textContent = "Sending…";
    status.textContent = "Sending your request…"; failBox.hidden = true;
    let res;
    try { res = await send(full); } catch { res = { ok: false, error: "unavailable" }; }
    busy[pre] = false; btn.removeAttribute("aria-disabled"); btn.textContent = LABEL[pre];
    if (res.ok) { status.textContent = ""; onDone(full, res.ref); return; }
    if (res.error === "off") { mode = "none"; showMode(); say(SAY.off); return; }
    status.textContent = SAY[res.error] || SAY.unavailable;
    if (res.error === "unconfirmed" && res.ref) {
      status.textContent += " Reference number: " + res.ref + ".";
      res.later.then(() => onDone(full, res.ref, true), () => {}); /* should it still arrive, the thanks follow */
    }
    failBox.hidden = false;
  }
  function fillDone(pre, d) {
    const doneBox = $(pre + "-done"), q = (k) => doneBox.querySelector(`[data-d="${k}"]`);
    q("name").textContent = d.name;
    q("item").textContent = d.what;
    q("ref").textContent = d.ref;
    q("phone").textContent = showPhone(d.phone);
    const b = q("back");
    b.textContent = "Back to " + d.backName;
    b.setAttribute("href", "#" + d.back);
    const list = q("items");
    if (list) { list.textContent = ""; for (const x of d.items || []) list.append(el("li", null, `${x.name} × ${x.qty}`)); }
  }
  const reveal = (pre) => {
    const hd = $(pre + "-dh");
    hd.focus({ preventScroll: true });
    hd.scrollIntoView({ block: "center", behavior: still.matches ? "instant" : "smooth" });
  };

  // ---- The booking page: the choice of all, or one thing to book ----
  const B = { crumbs: $("bk-crumbs"), eye: $("bk-eye"), h1: $("svc-h-book"), lead: $("bk-lead"), miss: $("bk-miss"), choice: $("bk-choice"), one: $("bk-one"),
              facts: $("bk-facts"), form: $("bk-form"), done: $("bk-done"), back: $("bk-back") };
  const CHOICE_H1 = B.h1.textContent, CHOICE_BACK = [B.back.getAttribute("href").slice(1), B.back.textContent.trim()];
  let shown = "";
  const drafts = new Map(), sent = new Map(); /* in memory only: typed text kept for each thing while the page is open, and the thanks once sent */
  const setCrumbs = (trail) => {
    B.crumbs.textContent = "";
    for (const [t, r] of trail) {
      if (r) { const a = el("a", null, t); a.setAttribute("href", "#" + r); B.crumbs.append(a); }
      else { const s = el("span", null, t); s.setAttribute("aria-current", "page"); B.crumbs.append(s); }
    }
  };
  const setH1 = (t) => { B.h1.textContent = ""; t.split("(").forEach((part, i) => { if (i) B.h1.append(document.createElement("wbr"), "("); B.h1.append(part); }); };
  const setBack = (route, text) => { B.back.setAttribute("href", "#" + route); const s = B.back.querySelector("span"); if (s) s.textContent = text; };
  const keep = (id) => { const v = {}; for (const k of KEYS) { const i = input("bk", k); if (i) v[k] = i.type === "checkbox" ? i.checked : i.value; } drafts.set(id, v); };
  const restore = (id) => {
    const v = drafts.get(id) || {};
    for (const k of KEYS) { const i = input("bk", k); if (!i) continue; if (i.type === "checkbox") i.checked = !!v[k]; else i.value = v[k] || ""; }
    clearMarks("bk");
  };
  function showBook(param, asked) {
    if (!has(BOOK, param)) param = "";
    if (shown && shown !== param) keep(shown);
    if (!param) {
      shown = "";
      bookPg.dataset.title = "Book";
      setCrumbs([["Home", "/"], ["Book", ""]]);
      B.eye.hidden = true; B.lead.hidden = true; setH1(CHOICE_H1);
      B.choice.hidden = false; B.one.hidden = true; B.miss.hidden = !asked;
      setBack(...CHOICE_BACK);
      if (asked) say(B.miss.textContent);
      return;
    }
    const c = BOOK[param];
    bookPg.dataset.title = c.title;
    setCrumbs(c.trail);
    B.eye.textContent = c.eye; B.eye.hidden = false;
    setH1(c.name);
    B.lead.textContent = c.lead; B.lead.hidden = !c.lead;
    B.facts.textContent = "";
    for (const [k, v] of c.facts) { if (!v) continue; const d = el("div", "bk-fact"); d.append(el("dt", null, k), el("dd", null, v)); B.facts.append(d); }
    B.miss.hidden = true; B.choice.hidden = true; B.one.hidden = false;
    // what is asked depends on what is booked: a PDF needs only a name and a way to reach the visitor; a puja at home needs the address
    const pdf = c.kind === "pdf";
    for (const k of ["date", "address", "message"]) box("bk", k).hidden = pdf;
    need.bk.address = !!c.home;
    input("bk", "address").required = !!c.home;
    $("bk-address-m").textContent = c.home ? "(required)" : "(optional)";
    input("bk", "date").min = today(); input("bk", "date").max = later(730);
    setBack(c.back, "Back to " + c.backName);
    if (shown !== param) restore(param);
    shown = param;
    const s = sent.get(param);
    B.form.hidden = !!s; B.done.hidden = !s;
    if (s) fillDone("bk", s); else warm();
  }
  bookPg.addEventListener("rishipeetam:page", (e) => { const d = e.detail || {}; showBook(d.param || "", d.asked || ""); });
  B.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = shown, c = BOOK[id];
    if (!c) return;
    submit("bk", () => ({ kind: c.kind, item: c.name, service: c.service, price: c.price || "", items: [], page: "/book/" + id }), (rec, ref) => {
      const d = { name: rec.name, phone: rec.phone, ref, what: c.what, back: c.back, backName: c.backName };
      sent.set(id, d); drafts.delete(id);
      if (shown !== id) return;
      B.form.reset(); clearMarks("bk");
      fillDone("bk", d); B.form.hidden = true; B.done.hidden = false; reveal("bk");
    });
  });
  B.done.querySelector('[data-d="again"]').addEventListener("click", () => {
    sent.delete(shown); B.form.reset(); clearMarks("bk");
    B.done.hidden = true; B.form.hidden = false;
    input("bk", "name").focus();
  });

  // ---- The cart ----
  const KEY = "rp-cart", MAXQ = 20;
  let store = null;
  try { store = window.localStorage; store.getItem(KEY); } catch { store = null; }
  let cart = [];
  const tidy = (v) => {
    const out = [], seen = new Set();
    if (v && v.v === 1 && Array.isArray(v.items)) for (const x of v.items.slice(0, 30)) {
      if (Array.isArray(x) && has(ITEMS, x[0]) && !seen.has(x[0]) && Number.isInteger(x[1]) && x[1] >= 1 && x[1] <= MAXQ) { seen.add(x[0]); out.push([x[0], x[1]]); }
    }
    return out;
  };
  const load = () => { let v = null; try { v = JSON.parse((store && store.getItem(KEY)) || "null"); } catch {} if (store) cart = tidy(v); };
  const save = () => { try { if (store) { if (cart.length) store.setItem(KEY, JSON.stringify({ v: 1, items: cart })); else store.removeItem(KEY); } } catch {} };
  const count = () => cart.reduce((s, x) => s + x[1], 0);
  const rupees = (p) => { const m = /^₹([0-9][0-9,]*)$/.exec(p || ""); return m ? +m[1].replace(/,/g, "") : null; };
  const money = (n) => "₹" + n.toLocaleString("en-IN");
  // the numbers: on the bag in the bar, on the menu button (phones), and in the menu's "Cart" line
  function badge() {
    const n = count();
    root.classList.toggle("bk-has-cart", n > 0);
    document.querySelectorAll(".bk-cart-n, .bk-menu-n").forEach((b) => { b.textContent = n ? String(n) : ""; b.hidden = !n; });
    document.querySelectorAll(".bk-cart-c").forEach((b) => { b.textContent = n ? ` (${n})` : ""; });
    document.querySelectorAll("a.bk-cart").forEach((a) => a.setAttribute("aria-label", n ? `Cart, ${n} ${n === 1 ? "item" : "items"}` : "Cart, empty"));
    document.querySelectorAll(".bk-added").forEach((p) => { if (!cart.some((x) => x[0] === p.dataset.item)) p.textContent = ""; });
  }
  // "Add to Cart" beside each daily puja item: into the cart, said under the button and to screen readers, with the way to the cart
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("button.bk-add");
    if (!b || !has(ITEMS, b.dataset.item)) return;
    const id = b.dataset.item, it = ITEMS[id];
    load(); /* another tab may have changed it; with no storage in this browser, the cart lives while the page is open */
    let line = cart.find((x) => x[0] === id), full = false;
    if (line && line[1] >= MAXQ) full = true;
    else { if (line) line[1]++; else cart.push(line = [id, 1]); save(); }
    cartSent = null;
    badge(); drawCart();
    const row = b.closest(".svc-row") || b.parentNode;
    let note = row.querySelector(".bk-added");
    if (!note) { note = el("p", "bk-added"); note.dataset.item = id; row.append(note); }
    note.textContent = "";
    const a = el("a", null, "View cart"), c = el("span", "bk-cart-c", ` (${count()})`);
    a.setAttribute("href", "#/cart"); a.append(c);
    note.append(el("span", null, full ? `The cart already holds ${MAXQ}, the most for one order.` : "Added to cart."), " ", a);
    say(full ? `The cart already holds ${MAXQ} of ${it.name}, the most for one order.` : `Added to cart: ${it.name}. Items in the cart: ${count()}.`);
  });
  addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { load(); badge(); drawCart(); } });

  const C = { items: $("ct-items"), lines: $("ct-lines"), empty: $("ct-empty"), sum: $("ct-sum"), total: $("ct-total"), unpriced: $("ct-unpriced"),
              form: $("ct-form"), done: $("ct-done"), head: $("ct-lh") };
  let cartSent = null;
  const btn = (text, act, label, off) => {
    const b = el("button", "bk-q", text);
    b.type = "button"; b.dataset.act = act; b.setAttribute("aria-label", label);
    if (off) b.setAttribute("aria-disabled", "true");
    return b;
  };
  function drawCart() {
    const a = document.activeElement, li = a && C.lines.contains(a) ? a.closest(".bk-line") : null;
    const was = li ? [li.dataset.item, a.dataset.act, [...C.lines.children].indexOf(li)] : null;
    C.lines.textContent = "";
    let total = 0, priced = 0, unpriced = 0;
    for (const [id, q] of cart) {
      const it = ITEMS[id], unit = rupees(it.price);
      const row = el("li", "bk-line");
      row.dataset.item = id;
      const what = el("div", "bk-line-w");
      what.append(el("p", "bk-line-n", it.name), el("p", "bk-line-u", it.price ? `${it.price} each` : "No listed price"));
      const qty = el("div", "bk-qty");
      qty.setAttribute("role", "group"); qty.setAttribute("aria-label", "How many: " + it.name);
      const out = el("span", "bk-qty-n", String(q));
      qty.append(btn("−", "less", "One fewer: " + it.name, q <= 1), out, btn("+", "more", "One more: " + it.name, q >= MAXQ));
      const sum = el("p", "bk-line-t", unit == null ? "" : money(unit * q));
      if (unit == null) unpriced++; else { priced++; total += unit * q; }
      const rm = btn("Remove", "remove", "Remove " + it.name);
      rm.className = "bk-rm";
      row.append(what, qty, sum, rm);
      C.lines.append(row);
    }
    const any = cart.length > 0, thanks = !!cartSent && !any;
    C.items.hidden = thanks; C.done.hidden = !thanks; C.form.hidden = !any;
    C.empty.hidden = any; C.lines.hidden = !any; C.sum.hidden = !any;
    C.total.parentNode.hidden = !priced;
    C.total.textContent = money(total);
    C.unpriced.hidden = !unpriced;
    C.unpriced.textContent = priced ? "Items with no listed price are not included in this total." : "These items have no listed price.";
    if (was) { /* the keyboard stays where it was: on the same button, or the next line's, or the heading */
      const rows = [...C.lines.children];
      const r = rows.find((x) => x.dataset.item === was[0]) || rows[Math.min(was[2], rows.length - 1)];
      const t = r && (r.querySelector(`[data-act="${was[1]}"]`) || r.querySelector('[data-act="remove"]'));
      if (t) t.focus(); else { C.head.setAttribute("tabindex", "-1"); C.head.focus(); }
    }
  }
  C.lines.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("button[data-act]");
    if (!b || b.getAttribute("aria-disabled") === "true") return;
    const id = b.closest(".bk-line").dataset.item, it = ITEMS[id];
    load();
    const i = cart.findIndex((x) => x[0] === id);
    if (i < 0) { drawCart(); return; }
    if (b.dataset.act === "remove") cart.splice(i, 1);
    else cart[i][1] = Math.max(1, Math.min(MAXQ, cart[i][1] + (b.dataset.act === "more" ? 1 : -1)));
    save(); badge(); drawCart();
    say(b.dataset.act === "remove" ? `Removed from the cart: ${it.name}.` : `${it.name}: ${cart[i][1]}.`);
  });
  C.form.addEventListener("submit", (e) => {
    e.preventDefault();
    load();
    if (!cart.length) { drawCart(); return; }
    const list = cart.map(([id, q]) => ({ name: ITEMS[id].name, qty: q, price: ITEMS[id].price || "" }));
    const total = cart.reduce((s, [id, q]) => { const u = rupees(ITEMS[id].price); return u == null ? s : s + u * q; }, 0);
    const snap = JSON.stringify(cart);
    submit("ct", () => ({ kind: "order", item: ORDER.name, service: ORDER.service, price: total ? money(total) : "", items: list, page: "/cart" }), (rec, ref) => {
      cartSent = { name: rec.name, phone: rec.phone, ref, what: ORDER.name, back: ORDER.back, backName: ORDER.backName, items: list };
      load();
      if (JSON.stringify(cart) === snap) { cart = []; save(); } /* emptied once sent (unless it was changed while a late answer was awaited) */
      badge();
      C.form.reset(); clearMarks("ct");
      fillDone("ct", cartSent); drawCart();
      if (!cartPg.hidden) reveal("ct");
    });
  });
  cartPg.addEventListener("rishipeetam:page", () => { load(); badge(); drawCart(); if (cart.length) warm(); });

  load(); badge(); drawCart();
})();
