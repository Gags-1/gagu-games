# Gagu Games

A browser arcade I built as a solo indie developer with OpenAI Codex. The games run on the player's device. The site uses plain HTML, CSS and JavaScript, with no server-side code or build step.

The first five games are **Bottle Flip!**, **Stack It**, **Tiny Golf**, **Pair Pop** and **Rocket Rush**. **Long Cat** is a one-button game about stretching a cat between rooftops, and **Do Not Press** is an argument with a button. Use the heart to save a favorite. Recent games and personal bests are saved in the current browser.

## Repository layout

```text
gagu-games/
├── index.html                     Homepage and game library
├── play.html                      Reusable game player
├── style.css                      Site styles and responsive layouts
├── script.js                      Catalog, navigation, local saves and player
├── games.json                     Catalog data
├── assets/
│   ├── logo.svg
│   ├── fonts/                     Local fonts and licenses
│   └── thumbnails/                Cover art
├── games/
│   ├── arcade.css                 Shared controls for the six smaller games
│   ├── arcade.js                  Shared drawing, sound and scoring helpers
│   ├── bottle-flip/index.html     Self-contained Three.js game
│   ├── stack-it/index.html
│   ├── tiny-golf/index.html
│   ├── pair-pop/index.html
│   ├── rocket-rush/index.html
│   ├── long-cat/index.html
│   └── do-not-press/             Page, styles and game script
└── README.md
```

## Run locally

In VS Code, open the folder that contains this README and use **Go Live** with the Live Server extension. Alternatively, if Python is installed on Windows, run this command in PowerShell from that same folder.

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

On macOS or Linux, use `python3` in place of `py`. Visit [localhost:8000](http://localhost:8000/) and press Ctrl+C in the terminal when finished. Use a web server because the browser needs to fetch `games.json`.

## Deploy on Render

Put the contents of this directory at the root of a GitHub repository. The top-level `index.html` is the arcade homepage. Keep the Bottle Flip HTML inside `games/bottle-flip/`.

Create a **Static Site** in Render and connect the repository. Choose these settings.

| Setting | Value |
| --- | --- |
| Branch | `main` or your chosen deployment branch |
| Root Directory | Leave blank if this README is at the repo root |
| Build Command | `echo "Static site ready"` |
| Publish Directory | `./` |

Choose **Deploy Static Site**. Render provides a public URL. With auto-deploy enabled, each push to the linked branch updates the same site. If you put the entire folder inside a larger repository, set Root Directory to `gagu-games`.

## How the games load

The homepage reads the catalog, builds the cards and loads cover art. Selecting Bottle Flip opens `play.html?game=bottle-flip`. The player looks up that ID in the catalog, then loads only `games/bottle-flip/` in an iframe. The same page handles favorites, sharing, fullscreen mode, instructions and recommendations.

## Add another game

1. Create a folder such as `games/paper-toss/`. Put the new game's `index.html` there along with its other files. Keep asset paths relative to the game folder.
2. Add a cover under `assets/thumbnails/`. The current covers are 2400 × 800 pixels with the subject about three quarters of the way across. The cards crop around the subject. Set `featured` to `false` for a regular thumbnail.
3. Append an object like this one to the array in `games.json`, with a comma after the preceding object.

```json
{
  "id": "paper-toss",
  "title": "Paper Toss",
  "category": "Skill",
  "description": "Aim for the bin and watch the wind.",
  "instructions": "Adjust the angle to compensate for the wind before each throw.",
  "controls": "Drag back and release.",
  "thumbnail": "assets/thumbnails/paper-toss.webp",
  "url": "games/paper-toss/",
  "featured": false,
  "background": "#96e2ff",
  "scoreLabel": "Best streak"
}
```

4. Test the new card, controls and fullscreen mode, then commit and push. The homepage builds its filters from the category names. Use unique, stable IDs so saved links and scores keep working.

Only add games you trust to run on your domain. A same-origin iframe shares access to the site's browser storage. This setup is designed for your own games.

### Optional personal bests

Send the following message from inside the game when the player earns a score. Replace `points` with a nonnegative integer. The player checks the sending origin and iframe before saving it.

```js
if (window.parent !== window) {
  window.parent.postMessage({ type: "gagu:score", score: points }, location.origin);
}
```

Use `"lowerIsBetter": true` for scores such as strokes or moves. Omit `scoreLabel` if the game doesn't track scores.

## Credits

Made with OpenAI Codex. Bottle Flip includes Three.js and its license. The portal uses Lilita One and Nunito under the SIL Open Font License. The font licenses are in `assets/fonts/`.
