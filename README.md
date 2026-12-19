# Rishipeetam website (rishipeetam.in)

A small animated page: plain HTML, CSS and JavaScript, with no build step. Open `index.html` to see it.

- `index.html`: the words, in Telugu and English
- `style.css`: colours, fonts and layout
- `main.js`: the walk to the lamp, the language switch and the reveals, plus a drawn corridor for devices without 3D
- `cave3d.js`: the 3D cave (waterfalls, wall torches, creatures, the lamp), loaded after the page is showing
- `cave-carvings.js`: the seven rishis carved into the cave wall at its seven bends, loaded after the cave is showing. Made by our own sculpting code: `python tools/carve.py finish` (needs Chrome) rebuilds it from `tools/carve.js` and `tools/carve-works.js`
- `cave-sound.js`: cave sounds made in the browser, loaded only when the visitor presses the sound button
- `cave-textures.js`: photographed rock from Poly Haven (`rock_face_03`, `rocks_ground_02`, CC0), stored as text so the page also works when opened from disk
- `vendor/`: Three.js 0.160.0, unmodified (MIT licence alongside)
- `fonts/`: Ramaraja and Noto Sans Telugu (SIL Open Font License, licences alongside)
- `CNAME`: the web address, used by GitHub Pages
