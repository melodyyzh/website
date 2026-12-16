<img src="assets/favicon.svg" width="56" height="56" alt="">

# Melody Yiyuan Zhang — personal website

A one-page site with a scroll-driven three.js scene that follows the thesis. A polymer-grafted
nanoparticle collapses from beads to one site. Its polymer shell grows with chain length.
Copies of it settle into a crystal. Then it becomes a cube you can rotate, training points
gather around it, and finally it is a chip on a wafer. No build step, no installs. Plain HTML,
CSS, and JavaScript.

## Preview it on your computer

Double-click **`start.cmd`**. It starts a small local server and opens
<http://localhost:8080>. Press `Ctrl+C` in the window to stop it.

From a terminal instead:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1            # http://localhost:8080
powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8090 # if 8080 is busy
```

> Opening `index.html` directly (file://) will not work. Browsers block JavaScript modules
> from local files, so always use `start.cmd`. You need an internet connection for the
> fonts and three.js, which load from CDNs.

## Edit the content

Everything you read on the site lives in **`content.js`**. You never need to touch the
layout code to update it.

| To… | Edit in `content.js` |
|---|---|
| Add a paper | copy a block in `publications`, change the fields |
| Add a talk, award, article, or news item | `talks`, `awards`, `writing`, `news` |
| Change the headline numbers | `stats` (the "By the numbers" strip shows the first four) and `chapters[].figures` |
| Show numbers from papers in preparation | set `flags.inPrepNumbers` to `true` |
| Announce a next role | `flags.nextRole`, e.g. `"Starting at Example Labs in 2027"` |
| Change the story text | `chapters` (keep the six `id`s in order; the 3D scene is choreographed to them) |
| Change bio, links, headshot | `person`, `links` |

Every number has a `src` (shown under it). This repo is public, so numbers from unpublished
work are left out of `content.js` until the paper is out. To add one early, give it
`inPrep: true`; it shows with an "In prep." tag only while `flags.inPrepNumbers` is `true`.

Tips:
- Strings go in double quotes. Keep the comma after each `}` block.
- Leave `url: ""` to show an item without a link.
- Put new images in `assets/img/` and PDFs in `assets/pdf/`, then reference them as
  `assets/img/your-file.jpg`.
- Two things also live in `index.html`: the search-engine title/description and the short
  no-JavaScript fallback. Update them there too if your name or tagline changes.
- If the page goes blank after an edit, press `F12` → Console. A red error usually points
  at a missing comma or quote in `content.js`.

## Files

```
index.html      page shell, fonts, pinned three.js import map
content.js      ALL the text and links (edit this)
css/site.css    design tokens, layout, responsive and reduced-motion rules
js/app.js       renders content.js into sections; nav, reveals, polymer-length slider, rotation dial
js/story.js     scroll-to-chapter timing shared by the page and the scene
js/scene.js     the three.js nanoparticle scene and its keyframes
assets/         headshot, figures, CV and résumé PDFs, favicon
serve.ps1       local server (PowerShell, no installs); start.cmd runs it
404.html        "not found" page for GitHub Pages
.nojekyll       tells GitHub Pages to serve files as-is
```

## Accessibility and fallbacks

- **Reduced motion**: if the visitor's OS asks for less motion, nothing animates and the
  scene jumps between chapter poses instead of moving continuously.
- **No WebGL**: the page shows a static gradient background, and all content still works.
- Keyboard: skip link, visible focus rings, and both story controls are normal sliders.

## Put it online (free, GitHub Pages)

All paths are relative; only the `og:url` and `canonical` lines in `index.html` name the address.

**Where it lives now.** This folder is the GitHub repo `melodyyzh/website`, published with
GitHub Pages (Settings → Pages → *Deploy from a branch* → `main` / `(root)`) at
<https://melodyyzh.github.io/website/>. The al-folio site at <https://melodyyzh.github.io>
is untouched. To update the live site, commit and push to `main`; it redeploys in about a minute.

**Option B: make it your main site.** When you are happy with it, rename your old
`melodyyzh.github.io` repo (for example to `al-folio-archive`), then rename this repo to
`melodyyzh.github.io`. The new site then serves at `https://melodyyzh.github.io`.
Then change the two absolute URLs (`og:url` and `canonical`) in `index.html` to
`https://melodyyzh.github.io/`.

**Option C: custom domain (~$10–20 a year).** Buy a domain, then in the repo go to
Settings → Pages → Custom domain and follow GitHub's DNS instructions. No code changes needed.

## Credits

three.js (MIT). Fonts: Instrument Serif, Geist, Geist Mono (SIL Open Font License) via Google Fonts.
