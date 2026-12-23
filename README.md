# Splanet

A 3D arcade game for the browser. Tiny planets float up; swipe along a planet's ring to split it and see what is inside. Works with a mouse or a finger, on wide and tall screens.

- **Play:** your light runs down as you go. Clean splits refill it, missed planets and suns drain it. A three-ringed boss waits at the end of every zone.
- **Lightspeed:** sixty seconds of cutting everything from any side. Every cut adds speed, and your score is multiplied by the Lorentz factor, the real amount that time stretches at that speed.
- **Space events:** supernovas, black holes, pulsars, eclipses and wormholes, plus rescue ships, probes and mining ships.
- **Space journal:** a short true fact for each thing you meet.
- **Daily run:** everyone gets the same planets on the same date, with a result you can copy.
- **Daydream:** no suns and no losing.
- **Missions and stardust:** meet small goals to earn stardust, then spend it on themes, swipe trails and ring shapes.
- **Album:** thirty surprises hide in planet cores.
- **Themes:** Toy box, Real planets, Deep space and Comic ink are free. Paper craft, Deep sea, Sweet shop and Batik night are unlocked with stardust.

Progress is saved in the player's browser. There is no server, account or database. Players can move progress to another device with the backup code in Settings.

## Safety

- A rule at the top of `index.html` lets the browser run and load only files from this site. If you add something from another website, such as analytics, you must add it to that rule.
- Three.js and the fonts are inside the project, so nothing loads from other sites.
- Saved data and backup codes are checked before use. Unknown names and odd values are dropped.
- Players can still edit their own save, as in any browser game without a server. Do not give stardust real-money value without adding one.
- Turn on two-factor login for the GitHub account that hosts the game.

## Put it on GitHub Pages

1. Create a repository on GitHub and upload everything in this folder, keeping the folders as they are.
2. Open the repository's **Settings**, then **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute or so the game is at `https://YOUR-NAME.github.io/YOUR-REPO/`.

There is no build step.

## Run it on your computer

Opening `index.html` by double-clicking will not work, because browsers block JavaScript modules from local files. Start a small server in this folder instead:

    python3 -m http.server 8000

Then open <http://localhost:8000>.

## Where to change things

| To change | Edit |
|---|---|
| Difficulty, scoring, zones, bosses, power-ups | `js/rules.js` |
| Colours, theme prices (set `cost` to 0 to make one free), album names | `js/themes.js` |
| Missions and their rewards | `js/missions.js` |
| How to play text | `js/guide.js` |
| Space facts | `js/journal.js` |
| Saving and backup codes | `js/save.js` |
| Planet surfaces, insides, album models | `js/worlds.js` |
| Camera, lights, skies, trails, effects | `js/stage.js` |
| Music and sounds | `js/sound.js` |
| Menus and what happens on a cut | `js/main.js`, `index.html`, `css/style.css` |
| Theme preview pictures | `img/` |

Credits for Three.js and the fonts are in `THIRD-PARTY.md`.
