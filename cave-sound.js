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

  const DEN = 34.6, r = Math.random, FALLS = [[24, .6], [54, .6], [82.5, 1]] // thin, slow springs: a trickle, never a roar
   , TORCH = [3.5, 7.1, 10.9, 14, 17.1, 20.9, 27.1, 30.9, 32.4, 37.1, 40.9, 44, 47.1, 50.9, 57.1, 60.9, 64, 67.1, 70.9, 75.5, 79.3, 83, 87.5];
  let last = 0, foot = 0, drip = 0, flew = false, hiss = 0;
  return {
    on() { ac.resume(); near(master.gain, .7, .5); },
    off() { near(master.gain, 0, .12); setTimeout(() => { if (master.gain.value < .02) ac.suspend(); }, 900); },
    update({ z, step, soaked }) {
      if (ac.state !== "running") return; const now = ac.currentTime, dt = Math.min(.1, now - last); last = now; const dep = -z;
      const big = 1 / (1 + Math.pow((z - 2) / (z > 2 ? 9 : 4.2), 2)), inner = FALLS.reduce((k, [d, v]) => Math.max(k, v / (1 + Math.pow((dep - d) / 3.4, 2))), 0);
      near(roarOut.gain, big * .42 + inner * .018 + soaked * .16); near(roar.frequency, 800 + 1900 * big - 1500 * Math.max(0, soaked - .5), .12);
      near(sprayOut.gain, big * .05 + soaked * .06); near(brookOut.gain, (.035 + .05 * inner) * Math.min(1, Math.max(.25, (dep + 2) / 6)));
      near(echoOut.gain, .06 + .34 * Math.min(1, Math.max(0, dep / 10)));
      const fire = TORCH.reduce((k, d) => Math.max(k, 1 / (1 + Math.pow((dep - d) / 1.7, 2))), 0) * (z < 4 ? 1 : 0); near(fireOut.gain, fire * .07);
      if (r() < fire * 9 * dt) puff("bandpass", 1500 + r() * 3500, 1.2, .012 + r() * .03, .05 + r() * .22, r() * 1.4 - .7, .2);
      if (r() < (2 + 13 * inner) * dt) { const f = 420 + r() * 900; tone(f, f * (1.2 + r() * .4), .04 + r() * .07, .004 + r() * (.007 + .012 * inner), r() * 1.2 - .8, .1); }
      if (dep > 2 && now > drip) { drip = now + .7 + r() * 3.2; const f = 900 + r() * 1300; tone(f * 1.5, f, .09, .04 + r() * .05, r() * 1.6 - .8, .9); }
      const coil = Math.abs(dep - DEN + 2.5); if (coil < 2.6 && now > hiss) { hiss = now + 6 + r() * 6; const s = ac.createBufferSource(), g = ac.createGain(), len = 1.1 + r() * .6; s.buffer = hard; s.loop = true; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.028, now + .25); g.gain.exponentialRampToValueAtTime(.0005, now + len); g.connect(pan(.45, master)); g.connect(gain(.35, echo)); s.connect(filter("bandpass", 5200, .8, g)); s.start(now); s.stop(now + len); } // the cobra breathes out
      const in2 = dep > 11.5 && dep < 19; if (in2 && !flew) for (let i = 0; i < 26; i++) { const f = 4200 + r() * 3200; tone(f, f * (.7 + r() * .5), .03 + r() * .04, .012 + r() * .02, r() * 1.8 - .9, .5, now + .2 + r() * 2.8); } flew = in2;
      const s = Math.floor(step / Math.PI); if (s !== foot) { foot = s; const x = s % 2 ? .18 : -.18; puff("lowpass", 330 + r() * 160, .6, .11, .5, x, .25); puff("bandpass", 1700 + r() * 900, .7, .07, .09, x, .2); if (z < 3 && r() > .5) puff("bandpass", 900, .9, .16, .12, x, .2); }
    },
    stop() { ac.close(); },
  };
};
