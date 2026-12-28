# Yash Bhosale portfolio

Static site with no build step. Edit `index.html`, `styles.css`, `sea.js` and `music.js`.

When facts change, also update `llms.txt`, `resume.json`, the JSON-LD block in `index.html` and `Yash_Bhosale_Resume.pdf`. Change the dates in `sitemap.xml` and `dateModified` in the JSON-LD too.
The site address `https://yashbhosale.vercel.app` appears in `index.html`, `llms.txt`, `resume.json`, `robots.txt`, `sitemap.xml` and `.well-known/security.txt`. Change it in all of them if the domain changes. Renew `Expires` in `security.txt` before December 2027.

Local preview: `py -m http.server 8123 --bind 127.0.0.1`

## The scene

`water.js` draws the sea, sky and light beam with WebGL, in a worker so it cannot freeze the page. `sea.js` runs the scene and tells it what to draw. The lighthouse and boats are inline SVG in `index.html`; each boat's text and link are in its `data-` attributes. It respects the reduced motion setting.

## The music

`music.js` composes the sound live with Web Audio, so there are no audio files or licences to manage. It is on by default, but browsers block sound until the visitor's first click, tap or key press, so it starts then. Turning it off is remembered in `localStorage`.

## The badges

Each achievement badge is an inline SVG link in `index.html`, inside `.stickers`. `.a1` to `.a12` in `styles.css` set the tilt.

Each badge opens a pop-up with the text in its `data-story` and peels on hover (`extras.js`). The handwritten summary in the middle is `.note` in the same list.

## Extras

- Section icons are inline SVGs (`.sec`), and `<mark>` is the highlighter pen. Keep it to one key fact per item.
- Section titles decode once (`extras.js`). The name glows where the beam crosses it (`lightName()` in `sea.js`); the lines and button below it react in `lightRest()`.
- The 30-second view is `#quick` in `index.html`, opened by `quick.js`. Update its five facts when the main page changes.
- A small boat on the top bar shows reading progress and leans while you scroll (`voyage.js`, `.voyage` in `styles.css`).
- `boot.js` starts the opening, once per visit. `opening()` in `sea.js` and the `.intro` rules in `styles.css` share its timing.
- The sky goes from sunset to night as you scroll (`onScroll()` in `sea.js`).
- Terminal: use "Open my terminal" on the first screen, "Terminal" in the footer, or the backtick key. Commands are in `extras.js`.
- Clicks and splashes play only while Music is on (`music.js`).
- `life.js` draws the gulls, whales, dolphins, jumping fish, passing ship, wind, chimney smoke and shooting stars. The rolling waves are in the shader in `sea.js`.
