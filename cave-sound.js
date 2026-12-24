// Rishipeetam: the sound of the cave. Everything is made by the browser itself; there are no recordings.
// main.js starts it only when the visitor presses the sound button.
window.makeCaveSound = () => {
  const ac = new (window.AudioContext || window.webkitAudioContext)(), rate = ac.sampleRate;
  const master = ac.createGain(); master.gain.value = 0;
  const limit = ac.createDynamicsCompressor(); master.connect(limit).connect(ac.destination);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const near = (p, v, s = .25) => p.setTargetAtTime(v, ac.currentTime, s);

  // Echo of the rock: a long, dark, fading tail
  const echo = ac.createConvolver(), tail = ac.createBuffer(2, rate * 2.8, rate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; low += ((Math.random() * 2 - 1) - low) * (.5 - .42 * k); d[i] = low * Math.pow(1 - k, 3.2); } }
  echo.buffer = tail; const echoOut = gain(.2, master); echo.connect(echoOut);

  // Soft noise, left and right different, so water surrounds the listener
  const soft = ac.createBuffer(2, rate * 5, rate), hard = ac.createBuffer(1, rate, rate);
  for (let c = 0; c < 2; c++) { const d = soft.getChannelData(c); let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .08; e = .6 * e + w * .2; d[i] = (a * 1.6 + b + e) * .5; } const n = rate * .3 | 0; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); } }
  { const d = hard.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const loop = (to, speed) => { const s = ac.createBufferSource(); s.buffer = soft; s.loop = true; s.loopEnd = 4.7; s.playbackRate.value = speed; s.connect(to); s.start(0, Math.random() * 4); };

  const roarOut = gain(0, master), roar = filter("lowpass", 2600, .3, roarOut); loop(roar, 1); loop(roar, .71); gain(.25, echo); roarOut.connect(echo);
  const sprayOut = gain(0, master); loop(filter("highpass", 2800, .3, sprayOut), 1.3);
  const brookOut = gain(0, master); loop(filter("bandpass", 620, .8, brookOut), .9); loop(filter("bandpass", 1500, 1.4, brookOut), 1.15);
  const fireOut = gain(0, master); loop(filter("lowpass", 240, .7, fireOut), .6);

  const pan = (x, to) => { if (!ac.createStereoPanner) return to; const p = ac.createStereoPanner(); p.pan.value = x; p.connect(to); return p; };
  const tone = (f0, f1, len, v, x, wet, at = ac.currentTime) => { // one drop, bubble or squeak
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .004); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g); g.connect(pan(x, master)); if (wet) g.connect(gain(wet, echo)); o.start(at); o.stop(at + len + .02);
  };
  const puff = (type, f, q, len, v, x, wet) => { // a snap or a footstep
    const at = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = hard; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(pan(x, master)); if (wet) g.connect(gain(wet, echo)); s.connect(filter(type, f, q, g)); s.start(at, Math.random() * .8, len + .02);
  };

  // The Siddha at the end: his slow breath, and a hum so low that it is felt more than heard. Then the change: a shimmer that climbs and comes down again,
  // the weight of the book on the rock, and one stroke of a temple bell
  const airOut = gain(0, master), air = filter("bandpass", 480, .9, airOut); loop(air, 1.05); airOut.connect(gain(.3, echo));
  const humOut = gain(0, master), humTone = filter("lowpass", 420, .5, humOut); for (const [f, v, x] of [[68.05, .5, -.3], [68.35, .4, .3], [102.1, .22, 0], [136.1, .3, -.2], [136.5, .24, .2], [204.2, .07, 0], [272.2, .05, 0]]) { const o = ac.createOscillator(); o.type = f < 140 ? "triangle" : "sine"; o.frequency.value = f; o.connect(gain(v, pan(x, humTone))); o.start(); }
  const swellOut = gain(0, master), swell = filter("bandpass", 700, 1.6, swellOut); loop(swell, 1.6); swellOut.connect(gain(.8, echo));
  const thud = () => { const at = ac.currentTime; for (const [f0, f1, len, v] of [[92, 34, 1.1, .55], [47, 29, 1.7, .32]]) tone(f0, f1, len, v, 0, .5, at); puff("lowpass", 240, .8, .5, .6, 0, .8); puff("bandpass", 950, .7, .16, .18, 0, .6);
    for (const [k, v, len] of [[.5, .05, 7], [1, .075, 6], [2.01, .05, 4.4], [2.42, .034, 3.4], [3.02, .03, 2.6], [4.55, .016, 1.6], [5.4, .01, 1.1]]) tone(418 * k, 417.4 * k, len, v, .05, .7, at + .34); };
  const flow = (k) => k < .38 ? Math.sin(k / .38 * Math.PI) : k > .47 && k < .92 ? -Math.sin((k - .47) / .45 * Math.PI) : 0; // the stream of his breath: in, held, out, and still

  const DEN = 34.6, r = Math.random, FALLS = [[24, .6], [54, .6], [82.5, 1]] // thin, slow springs: a trickle, never a roar
   , TORCH = [3.5, 7.1, 10.9, 14, 17.1, 20.9, 27.1, 30.9, 32.4, 37.1, 40.9, 44, 47.1, 50.9, 57.1, 60.9, 64, 67.1, 70.9, 75.5, 79.3, 83, 87.5];
  let struck = null, last = 0, foot = 0, drip = 0, flew = false, hiss = 0, lunged = 0;
  return {
    on() { ac.resume(); near(master.gain, .7, .5); },
    off() { near(master.gain, 0, .12); setTimeout(() => { if (master.gain.value < .02) ac.suspend(); }, 900); },
    update({ z, step, soaked, phase = 0, change = 0, thuds = 0, strikes = 0, IN = 0, fires = [] }) { // IN: the metres of passage before the first rishi (cave3d.js); everything past the mouth lies that much deeper than in the lists above
      if (ac.state !== "running") return; const now = ac.currentTime, dt = Math.min(.1, now - last); last = now; const dep = -z, at = (d) => d > 5 ? d + IN : d;
      const big = 1 / (1 + Math.pow((z - 2) / (z > 2 ? 9 : 4.2), 2)), inner = FALLS.reduce((k, [d, v]) => Math.max(k, v / (1 + Math.pow((dep - at(d)) / 3.4, 2))), 0);
      near(roarOut.gain, big * .42 + inner * .018 + soaked * .16); near(roar.frequency, 800 + 1900 * big - 1500 * Math.max(0, soaked - .5), .12);
      near(sprayOut.gain, big * .05 + soaked * .06); near(brookOut.gain, (.035 + .05 * inner) * Math.min(1, Math.max(.25, (dep + 2) / 6)));
      near(echoOut.gain, .06 + .34 * Math.min(1, Math.max(0, dep / 10)));
      const fire = TORCH.map(at).concat(fires).reduce((k, d) => Math.max(k, 1 / (1 + Math.pow((dep - d) / 1.7, 2))), 0) * (z < 4 ? 1 : 0); near(fireOut.gain, fire * .07);
      if (r() < fire * 9 * dt) puff("bandpass", 1500 + r() * 3500, 1.2, .012 + r() * .03, .05 + r() * .22, r() * 1.4 - .7, .2);
      if (r() < (2 + 13 * inner) * dt) { const f = 420 + r() * 900; tone(f, f * (1.2 + r() * .4), .04 + r() * .07, .004 + r() * (.007 + .012 * inner), r() * 1.2 - .8, .1); }
      if (dep > 2 && now > drip) { drip = now + .7 + r() * 3.2; const f = 900 + r() * 1300; tone(f * 1.5, f, .09, .04 + r() * .05, r() * 1.6 - .8, .9); }
      const close = 1 / (1 + Math.pow(Math.max(0, z + 77.5 + IN) / 4.5, 2)), up = Math.min(1, Math.max(0, (change - 1.2) / 2.2)), down = Math.min(1, Math.max(0, (change - 4.2) / 1.2)), between = change > 1.2 && change < 5.5, breath = change > 1.7 ? 0 : change > 0 ? 1.2 : flow(phase);
      near(airOut.gain, close * Math.abs(breath) * (breath > 0 ? .05 : .07), .18); near(air.frequency, breath > 0 ? 760 : 430, .25); near(humOut.gain, close * (change > 3.4 && change < 5.4 ? .012 : change > 5.4 ? .05 : .075 + .02 * flow(phase)), .5);
      near(swellOut.gain, between ? .07 * (up < 1 ? up * up : .35 + down * .5) : 0, .2); near(swell.frequency, 500 + 2300 * up - 1700 * down, .2);
      if (between && r() < (up < 1 ? 26 : down > 0 ? 22 : 3) * dt) { const f = (up < 1 ? 900 + 2600 * up : 3300 - 2300 * down) * (1 + r() * .35); tone(f, f * 1.004, .5 + r() * .7, .006 + r() * .012, r() * 1.6 - .8, .9); }
      if (struck !== null && thuds > struck) thud(); struck = thuds;
      const coil = Math.abs(dep - at(DEN) + 2.5); if (coil < 2.6 && now > hiss) { hiss = now + 6 + r() * 6; const s = ac.createBufferSource(), g = ac.createGain(), len = 1.1 + r() * .6; s.buffer = hard; s.loop = true; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.028, now + .25); g.gain.exponentialRampToValueAtTime(.0005, now + len); g.connect(pan(.45, master)); g.connect(gain(.35, echo)); s.connect(filter("bandpass", 5200, .8, g)); s.start(now); s.stop(now + len); } // the cobra breathes out
      if (strikes > lunged) { lunged = strikes; hiss = Math.max(hiss, now + 4); const s = ac.createBufferSource(), g = ac.createGain(), len = .75; s.buffer = hard; s.loop = true; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.07, now + .04); g.gain.exponentialRampToValueAtTime(.0005, now + len); g.connect(pan(.45, master)); g.connect(gain(.3, echo)); s.connect(filter("bandpass", 4200, .7, g)); s.start(now); s.stop(now + len); } // and hisses as it strikes
      const in2 = dep > 11.5 + IN && dep < 19 + IN; if (in2 && !flew) for (let i = 0; i < 26; i++) { const f = 4200 + r() * 3200; tone(f, f * (.7 + r() * .5), .03 + r() * .04, .012 + r() * .02, r() * 1.8 - .9, .5, now + .2 + r() * 2.8); } flew = in2;
      const s = Math.floor(step / Math.PI); if (s !== foot) { foot = s; const x = s % 2 ? .18 : -.18; puff("lowpass", 330 + r() * 160, .6, .11, .5, x, .25); puff("bandpass", 1700 + r() * 900, .7, .07, .09, x, .2); if (z < 3 && r() > .5) puff("bandpass", 900, .9, .16, .12, x, .2); }
    },
    stop() { ac.close(); },
  };
};
