# Rishipeetam website (rishipeetam.in)

A small animated page: plain HTML, CSS and JavaScript, with no build step. Open `index.html` to see it.

- `index.html`: the words, in Telugu and English
- `style.css`: colours, fonts and layout
- `main.js`: the walk to the lamp, the language switch, the sound button and the reveals. While the cave loads, and on devices without 3D, visitors see its photograph (`img/cave.webp`, and `img/cave-tall.webp` for phones)
- `cave3d.js`: the 3D cave (waterfalls, wall torches, creatures, the lamp), loaded after the page is showing. The falls inside are thousands of separately traced drops (`spring`), which run together into one body of water. The speed of all water is set in one line near the top, `PACE`. The cave stays behind the whole page: past the walk the camera goes on round the lamp, clockwise, through the places set in `POSES`
- The forest opening: when the cave first appears, the camera walks by itself through a dense forest to the falls, about 16 seconds (`INTRO` in `main.js`). Any scroll, key or tap brings the visitor to the falls in about a second. The page opens on a picture of the forest (`img/forest.webp`, and `img/forest-tall.webp` for phones), so the cave is never seen before the last thicket. Without the two files below the page opens at the falls
- `forest3d.js`: the forest itself. Trees, roots, lianas, bushes, stones, sand, fallen leaves and pools are grown from a fixed seed, so it is the same forest every time. `GLADES` sets the two sunny clearings. The light comes from two pictures of the whole forest, one drawn from the sun and one from straight above (`bake`): they tell every leaf and stone how much sun and sky reaches it, and they light the mist
- `animals3d.js`: a herd of chital with a stag and a fawn, single deer that cross the path, hares, a peacock, parakeets and butterflies. The bodies are our own: lumps of clay joined under one skin and moved by bones. `ANIMAL_WAYS` at the top says where each one goes: `[second of the walk, metres beside the path, metres from the falls, first heading]`. Trees and stones keep off these ways by themselves
- The pace of the scrolling walk (in `cave3d.js`, `way`, `effort` and `stride`): the camera has a top speed and a top turning speed, so that a turn of the wheel never throws it round a bend, and the bends before the lamp have more scrolling to themselves. `way` must match the path in `render`
- `twice` in `cave3d.js` draws the heaviest rock and water patterns once and looks them up afterwards, which makes the cave appear sooner
- `forest-kit.js` (and `forest-kit-s.js`, a lighter one for phones): photographed ferns, broad-leaved plants, mossy rocks, bark, leaves and forest floor from Poly Haven (`fern_02`, `calathea_orbifolia_01`, `anthurium_botany_01`, `shrub_02`, `rock_moss_set_01`, `leaves_forest_ground`, `bark_platanus`, `island_tree_01`, all CC0), packed as text. `python tools/forest_kit.py` fetches and packs them again
- `leaves3d.js`: the three palm leaves that unroll on their cords ("how an answer is made"). The words on them are the page's own text from `index.html`
- `carvings/`: the seven rishis cut out of the cave rock, one file each (`1.js` to `7.js`, and lighter ones for phones, `1s.js` to `7s.js`), loaded one after another once the cave is showing. They are made by our own sculpting code: `python tools/carve.py finish` (needs Chrome, takes about three minutes) rebuilds them from `tools/rishis.js` (poses, dress, seats), `tools/carve.js` (the sculptor's tools) and `tools/body.js` (bodies, which start from the MakeHuman base figure, released to the public domain under CC0 and fetched into `tools/anatomy/` when needed)
- `fire.js` (and `fire-s.js`, a lighter one for phones): the flames of the torches, 64 moments recorded from our own simulation of burning gas. `python tools/fire.py finish` (needs Chrome) makes them again from `tools/fire.html`
- `cave-sound.js`: cave sounds made in the browser, loaded only when the visitor presses the sound button
- `cave-textures.js`: photographed rock from Poly Haven (`rock_face_03`, `rocks_ground_02`, CC0), stored as text so the page also works when opened from disk
- `vendor/`: Three.js 0.160.0, unmodified (MIT licence alongside)
- `fonts/`: Ramaraja and Noto Sans Telugu (SIL Open Font License, licences alongside)
- `CNAME`: the web address, used by GitHub Pages
