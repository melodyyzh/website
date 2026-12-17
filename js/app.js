// Renders every section from content.js, then wires up navigation, the scroll story,
// the two story controls (polymer length, rotation), and (lazily) the 3D scene.
// Layout lives here; words live in content.js.
import content from "../content.js";
import {
  story,
  K,
  CHAPTER_IDS,
  ALPHA_MIN,
  ALPHA_MAX,
  measureStops,
  computeProgress,
  scrollCollapse,
  scrollAlpha,
  scrollAngle,
  scrollSample,
  accentAt,
  hideSceneAfter,
  STRENGTH_RAMP,
  strengthAt,
  strengthColor,
} from "./story.js";

const C = content;
const L = C.labels;
C.chapters = C.chapters || [];
// Numbers from unpublished manuscripts show only when flags.inPrepNumbers is on.
const shown = (x) => !x.inPrep || !!C.flags?.inPrepNumbers;
const chapterById = (id) => C.chapters.find((c) => c.id === id);
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ── helpers ──────────────────────────────────────────────────────────────────
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const isExternal = (url) => /^(https?:)?\/\//.test(url) || /\.pdf$/i.test(url);
const attrs = (url) => `href="${esc(url)}"${isExternal(url) ? ' target="_blank" rel="noopener noreferrer"' : ""}`;
const linkOr = (url, html, cls = "") => (url ? `<a class="${cls}" ${attrs(url)}>${html}</a>` : html);
const arrow = (url) => (url && isExternal(url) ? '<span class="arr" aria-hidden="true">↗</span>' : "");
// Source caption under a number, plus an "In prep." tag for unpublished work.
const srcHtml = (x) =>
  x.src || x.inPrep ? `<span class="src">${esc(x.src || "")}${x.inPrep ? ` <em class="tag">${esc(L.inPrep)}</em>` : ""}</span>` : "";

function highlightMe(authors) {
  let out = esc(authors);
  for (const name of C.me || []) out = out.split(esc(name)).join(`<strong>${esc(name)}</strong>`);
  return out;
}

function head(key, extra = "") {
  const s = C.sections[key];
  return `
    <header class="section-head" data-reveal>
      <p class="eyebrow">${esc(s.eyebrow)}</p>
      <h2 class="section-title" id="${key}-title">${esc(s.title)}</h2>
      ${extra}
    </header>`;
}

// ── sections ─────────────────────────────────────────────────────────────────
function navHtml() {
  const items = C.nav.map((n) => `<li><a href="#${esc(n.id)}" data-nav="${esc(n.id)}">${esc(n.label)}</a></li>`).join("");
  return `
  <a class="skip-link" href="#main">${esc(L.skip)}</a>
  <header class="nav" id="nav">
    <a class="nav-brand" href="#top" aria-label="${esc(C.person.name)}, back to top">${esc(C.person.name)}</a>
    <nav class="nav-links" aria-label="Sections"><ul>${items}</ul></nav>
    <a class="btn btn-small btn-primary nav-cta" ${attrs(C.links.resume)}>${esc(L.resume)}</a>
    <details class="nav-menu">
      <summary>${esc(L.menu)}</summary>
      <ul>${items}</ul>
    </details>
  </header>`;
}

function heroHtml() {
  const h = C.hero;
  const lines = h.nameLines.map((t, i) => `<span class="line"><span style="--i:${i}">${esc(t)}</span></span>`).join("");
  const links = ["scholar", "github", "linkedin", "orcid"]
    .filter((k) => C.links[k])
    .map((k) => `<li><a ${attrs(C.links[k])}>${esc(L.linkNames[k])}<span class="arr" aria-hidden="true">↗</span></a></li>`)
    .join("");
  return `
  <section class="hero" id="top" aria-label="Introduction">
    <div class="hero-inner">
      <p class="eyebrow hero-eyebrow">${esc(h.eyebrow)}${C.flags?.nextRole ? ` · ${esc(C.flags.nextRole)}` : ""}</p>
      <h1 class="hero-name">${lines}</h1>
      <p class="hero-statement">${esc(h.statement)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" ${attrs(C.links.resume)}>${esc(L.resume)}</a>
        <a class="btn" ${attrs(C.links.cv)}>${esc(L.cv)}</a>
        <a class="btn btn-ghost" href="#contact">${esc(L.contact)}</a>
      </div>
      <ul class="hero-links">${links}</ul>
    </div>
    <a class="scroll-cue" href="#${esc(C.chapters[0]?.id || C.nav[0]?.id || "main")}"><span>${esc(h.scrollCue)}</span><i aria-hidden="true"></i></a>
  </section>`;
}

// The two story controls share one look: a labelled range input with a live readout.
function controlHtml(c) {
  if (c.kind === "alpha") {
    const ticks = [];
    for (let v = ALPHA_MIN; v <= ALPHA_MAX; v++) ticks.push(`<span class="${(c.heldOut || []).includes(v) ? "is-held" : "is-trained"}">${v}</span>`);
    return `
    <div class="dial" data-control="alpha">
      <div class="dial-row">
        <label for="ctl-alpha">${esc(c.label)}</label>
        <span class="dial-readout" id="ctl-alpha-readout" aria-hidden="true">α = ${ALPHA_MIN}.0</span>
      </div>
      <input id="ctl-alpha" type="range" min="${ALPHA_MIN}" max="${ALPHA_MAX}" step="0.1" value="${ALPHA_MIN}" aria-valuetext="${ALPHA_MIN} beads per chain" aria-describedby="ctl-alpha-status" />
      <div class="dial-scale dial-ticks" aria-hidden="true">${ticks.join("")}</div>
      <p class="dial-legend" aria-hidden="true"><span class="is-trained">${esc(c.trainedKey)}</span><span class="is-held">${esc(c.heldKey)}</span></p>
      <p class="dial-status" id="ctl-alpha-status" aria-live="off"></p>
      ${
        c.strength
          ? `<div class="strength">
        <p class="strength-label">${esc(c.strength.label)}</p>
        <div class="strength-bar" style="background: linear-gradient(90deg, ${STRENGTH_RAMP.join(", ")})" aria-hidden="true"><i class="strength-mark" id="ctl-alpha-mark"></i></div>
        <div class="dial-scale" aria-hidden="true"><span>${esc(c.strength.low)}</span><span>${esc(c.strength.high)}</span></div>
      </div>`
          : ""
      }
    </div>`;
  }
  return `
    <div class="dial" data-control="angle">
      <div class="dial-row">
        <label for="ctl-angle">${esc(c.label)}</label>
        <span class="dial-readout" id="ctl-angle-readout" aria-hidden="true">θ = 0°</span>
      </div>
      <input id="ctl-angle" type="range" min="0" max="90" step="1" value="0" aria-valuetext="0 degrees" aria-describedby="ctl-angle-status" />
      <div class="dial-scale" aria-hidden="true"><span>0°</span><span>45°</span><span>90°</span></div>
      <p class="dial-status" id="ctl-angle-status" aria-live="off">${esc(c.start)}</p>
    </div>`;
}

function storyHtml() {
  if (!C.chapters.length) return "";
  const unknown = C.chapters.filter((c) => !CHAPTER_IDS.includes(c.id)).map((c) => c.id);
  if (unknown.length) console.warn(`content.js: chapters ${unknown.join(", ")} have no 3D pose. Known ids: ${CHAPTER_IDS.join(", ")}.`);
  const total = String(C.chapters.length).padStart(2, "0");
  return `
  <div class="story" id="story">
    ${C.chapters
      .map((c, i) => {
        const num = String(i + 1).padStart(2, "0");
        const figs = (c.figures || []).filter(shown);
        const figures = figs.length
          ? `<dl class="figures${figs.length === 1 ? " is-single" : ""}">${figs
              .map((f) => `<div><dt${f.value.length > 7 ? ' class="is-long"' : ""}>${esc(f.value)}</dt><dd>${esc(f.label)}${srcHtml(f)}</dd></div>`)
              .join("")}</dl>`
          : "";
        const note = c.note ? `<p class="chapter-note">${esc(c.note)}</p>` : "";
        // Steps the scene walks through during the chapter; the current one is highlighted.
        const steps = c.steps?.length
          ? `<ol class="dial steps">${c.steps
              .map((s, j) => `<li data-step="${j + 1}"><span class="step-label">${esc(s.label)}</span> ${esc(s.text)}</li>`)
              .join("")}</ol>`
          : "";
        const link = c.link?.url ? `<a class="chapter-link" ${attrs(c.link.url)}>${esc(c.link.label)} <span aria-hidden="true">→</span></a>` : "";
        return `
      <section class="chapter" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-title">
        <div class="chapter-panel" data-reveal>
          <p class="eyebrow"><span class="num">${num}</span><span class="of">/ ${total}</span> ${esc(c.label)}</p>
          <h2 class="chapter-title" id="${esc(c.id)}-title">${esc(c.title)}</h2>
          <p class="chapter-body">${esc(c.body)}</p>
          ${figures}
          ${note}
          ${c.control ? controlHtml(c.control) : ""}
          ${steps}
          ${link}
        </div>
      </section>`;
      })
      .join("")}
  </div>`;
}

function datasheetHtml() {
  const s = C.sections.datasheet;
  return `
  <section class="section datasheet" aria-labelledby="datasheet-title">
    <header class="datasheet-head" data-reveal>
      <p class="eyebrow">${esc(s.eyebrow)}</p>
      <h2 class="section-title" id="datasheet-title">${esc(s.title)}</h2>
    </header>
    <dl class="spec">
      ${C.stats
        .filter(shown)
        .slice(0, 4)
        .map((x) => `<div data-reveal><dt${x.value.length > 7 ? ' class="is-long"' : ""}>${esc(x.value)}</dt><dd>${esc(x.label)}${srcHtml(x)}</dd></div>`)
        .join("")}
    </dl>
  </section>`;
}

function researchHtml() {
  const s = C.sections.research;
  const cards = C.research
    .map(
      (r) => `
      <article class="project" data-reveal>
        <p class="pill">${esc(r.status)}</p>
        <h3>${esc(r.title)}</h3>
        <p>${esc(r.summary)}</p>
      </article>`
    )
    .join("");
  const software = C.software
    .filter(shown)
    .map(
      (r) => `
      <li data-reveal>
        <span class="title">${linkOr(r.url, esc(r.name) + arrow(r.url))}</span>
        <span class="desc">${esc(r.description)}</span>
        <span class="meta">${esc(r.language)}</span>
      </li>`
    )
    .join("");
  const advisors = C.person.advisors.map((a) => linkOr(a.url, esc(a.name))).join(" &amp; ");
  return `
  <section class="section" id="research" aria-labelledby="research-title">
    ${head("research", `${s.intro ? `<p class="section-intro">${esc(s.intro)}</p>` : ""}<p class="section-intro">${esc(L.advisedBy)} ${advisors}.</p>`)}
    <div class="section-body">
      <div class="projects">${cards}</div>
      <h3 class="sub">${esc(s.software)}</h3>
      <ul class="rows software">${software}</ul>
    </div>
  </section>`;
}

function publicationsHtml() {
  const s = C.sections.publications;
  const pubs = C.publications
    .map((p) => {
      const thumb = p.image
        ? `<img src="${esc(p.image)}" alt="" loading="lazy" decoding="async" />`
        : `<span class="thumb-empty" aria-hidden="true">${p.status === "in-prep" ? "In prep." : ""}</span>`;
      return `
      <li class="pub${p.status === "in-prep" ? " is-prep" : ""}" data-reveal>
        <div class="thumb">${thumb}</div>
        <div>
          <h3>${linkOr(p.url, esc(p.title) + arrow(p.url))}</h3>
          <p class="authors">${highlightMe(p.authors)}</p>
          <p class="meta">${esc(p.venue)}${p.year && p.status !== "in-prep" ? ` · ${esc(p.year)}` : ""}${p.note ? ` · ${esc(p.note)}` : ""}</p>
        </div>
      </li>`;
    })
    .join("");
  const talks = C.talks
    .map(
      (t) => `
      <li data-reveal>
        <span class="meta">${esc(t.year)}</span>
        <span class="pill">${esc(t.kind)}</span>
        <span><span class="title">${esc(t.title)}</span><span class="desc">${esc(t.event)}</span></span>
      </li>`
    )
    .join("");
  return `
  <section class="section" id="publications" aria-labelledby="publications-title">
    ${head("publications", C.links.scholar ? `<a class="text-link" ${attrs(C.links.scholar)}>${esc(s.scholar)} ↗</a>` : "")}
    <div class="section-body">
      <ol class="pubs">${pubs}</ol>
      <h3 class="sub">${esc(s.talks)}</h3>
      <ul class="rows talks">${talks}</ul>
    </div>
  </section>`;
}

function experienceHtml() {
  const s = C.sections.experience;
  const jobs = C.experience
    .map(
      (e) => `
      <li data-reveal>
        <span class="meta">${esc(e.dates)}</span>
        <div>
          <h3>${esc(e.role)}</h3>
          <p class="org">${esc(e.org)}${e.place ? ` · ${esc(e.place)}` : ""}</p>
          ${e.points?.length ? `<ul class="points">${e.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
        </div>
      </li>`
    )
    .join("");
  const edu = C.education
    .map((e) => `<li data-reveal><span class="meta">${esc(e.dates)}</span><div><h3>${esc(e.degree)}</h3><p class="org">${esc(e.school)}</p></div></li>`)
    .join("");
  const skills = C.skills
    .map(
      (g) => `
      <div class="skill-group" data-reveal>
        <p class="meta">${esc(g.group)}</p>
        <ul class="chips">${g.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");
  return `
  <section class="section" id="experience" aria-labelledby="experience-title">
    ${head("experience")}
    <div class="section-body">
      <ol class="timeline">${jobs}</ol>
      <h3 class="sub">${esc(s.education)}</h3>
      <ol class="timeline compact">${edu}</ol>
      <h3 class="sub">${esc(s.skills)}</h3>
      <div class="skills">${skills}</div>
    </div>
  </section>`;
}

function writingHtml() {
  const s = C.sections.writing;
  const featured = C.writing.filter((w) => w.image);
  const rest = C.writing.filter((w) => !w.image);
  const cards = featured
    .map(
      (w) => {
        const inner = `
          <img src="${esc(w.image)}" alt="" loading="lazy" decoding="async" />
          <span class="meta">${esc(w.outlet)} · ${esc(w.year)}</span>
          <span class="card-title">${esc(w.title)}${arrow(w.url)}</span>`;
        return `
      <li data-reveal>
        ${w.url ? `<a class="card" ${attrs(w.url)}>${inner}</a>` : `<div class="card">${inner}</div>`}
      </li>`;
      }
    )
    .join("");
  const rows = rest
    .map(
      (w) => `
      <li data-reveal>
        <span class="meta">${esc(w.outlet)}</span>
        <span class="title">${linkOr(w.url, esc(w.title) + arrow(w.url))}</span>
      </li>`
    )
    .join("");
  return `
  <section class="section" id="writing" aria-labelledby="writing-title">
    ${head("writing", `<p class="section-intro">${esc(s.intro)}</p>`)}
    <div class="section-body">
      <ul class="cards">${cards}</ul>
      <ul class="rows writing-rows">${rows}</ul>
    </div>
  </section>`;
}

function recognitionHtml() {
  const s = C.sections.recognition;
  const awards = C.awards
    .map(
      (a) => `
      <li data-reveal>
        <span class="meta">${esc(a.year)}</span>
        <span><span class="title">${linkOr(a.url, esc(a.title) + arrow(a.url))}</span><span class="desc">${esc(a.org)}</span></span>
      </li>`
    )
    .join("");
  const fmt = (d) => {
    const dt = new Date(d + "T12:00:00");
    return isNaN(dt) ? d : dt.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  };
  const news = [...C.news]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map(
      (n) => `
      <li data-reveal>
        <span class="meta"><time datetime="${esc(n.date)}">${esc(fmt(n.date))}</time></span>
        <span class="title">${linkOr(n.url, esc(n.title) + arrow(n.url))}</span>
      </li>`
    )
    .join("");
  return `
  <section class="section" id="recognition" aria-labelledby="recognition-title">
    ${head("recognition")}
    <div class="section-body two-col">
      <div><h3 class="sub first">${esc(s.awards)}</h3><ul class="rows awards">${awards}</ul></div>
      <div><h3 class="sub first">${esc(s.news)}</h3><ul class="rows news">${news}</ul></div>
    </div>
  </section>`;
}

function contactHtml() {
  const s = C.sections.contact;
  const p = C.person;
  const links = ["scholar", "github", "linkedin", "orcid"]
    .filter((k) => C.links[k])
    .map((k) => `<li><a ${attrs(C.links[k])}>${esc(L.linkNames[k])}<span class="arr" aria-hidden="true">↗</span></a></li>`)
    .join("");
  return `
  <section class="section" id="contact" aria-labelledby="contact-title">
    ${head("contact")}
    <div class="section-body about">
      <img class="headshot" src="${esc(p.headshot)}" alt="Portrait of ${esc(p.name)}" loading="lazy" decoding="async" width="900" height="1264" />
      <div class="about-text" data-reveal>
        ${p.bio.map((b) => `<p>${esc(b)}</p>`).join("")}
        <p class="muted">${esc(p.hobbies)}</p>
        <p class="lead">${esc(s.intro)}</p>
        <div class="email">
          <a href="mailto:${esc(C.links.email)}">${esc(C.links.email)}</a>
          <button type="button" class="btn btn-small" id="copy-email" data-email="${esc(C.links.email)}">${esc(L.copyEmail)}</button>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary" ${attrs(C.links.resume)}>${esc(L.resume)}</a>
          <a class="btn" ${attrs(C.links.cv)}>${esc(L.cv)}</a>
        </div>
        <ul class="hero-links">${links}</ul>
      </div>
    </div>
  </section>`;
}

function footerHtml() {
  return `
  <footer class="footer">
    <span>© ${new Date().getFullYear()} ${esc(C.person.name)}</span>
    <span>${esc(L.footer)}</span>
  </footer>`;
}

function hudHtml() {
  return `
  <div class="hud" id="hud" aria-hidden="true">
    <span class="hud-num">01</span><span class="hud-of">/ ${String(C.chapters.length).padStart(2, "0")}</span>
    <span class="hud-label">${esc(C.chapters[0].label)}</span>
    <span class="hud-bar"><i></i></span>
  </div>`;
}

// ── render ───────────────────────────────────────────────────────────────────
function render() {
  document.title = C.site.title;
  $("#app").innerHTML = `
    ${navHtml()}
    <main id="main" tabindex="-1">
      ${heroHtml()}
      ${storyHtml()}
      <div class="dossier" id="dossier">
        ${datasheetHtml()}
        ${researchHtml()}
        ${publicationsHtml()}
        ${experienceHtml()}
        ${writingHtml()}
        ${recognitionHtml()}
        ${contactHtml()}
        ${footerHtml()}
      </div>
    </main>
    ${hudHtml()}`;
}

// ── behaviour ────────────────────────────────────────────────────────────────
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
story.reducedMotion = motionQuery.matches;
motionQuery.addEventListener?.("change", (e) => (story.reducedMotion = e.matches));

let hud, hudNum, hudLabel, nav;
const ctl = { angle: null, alpha: null }; // { input, readout, status, cfg } per control
let stepItems = [];

function remeasure() {
  const panels = CHAPTER_IDS.map((id) => document.getElementById(id)?.querySelector(".chapter-panel") ?? null);
  measureStops($("#top"), panels, $("#dossier"));
  update();
}

let measureQueued = false;
function queueRemeasure() {
  if (measureQueued) return;
  measureQueued = true;
  requestAnimationFrame(() => {
    measureQueued = false;
    remeasure();
  });
}

function setStatus(c, text, highlight) {
  if (c.status.textContent !== text) c.status.textContent = text;
  c.input.closest(".dial").classList.toggle("is-match", highlight);
}

function setAngleUI(angle) {
  const c = ctl.angle;
  if (!c) return;
  const a = Math.round(angle);
  c.input.value = String(a);
  c.input.style.setProperty("--fill", `${(a / 90) * 100}%`);
  c.readout.textContent = `θ = ${a}°`;
  c.input.setAttribute("aria-valuetext", `${a} degrees`);
  const match = a >= 90 || a <= 0;
  setStatus(c, a <= 0 ? c.cfg.start : a >= 90 ? c.cfg.match : c.cfg.between, match);
}

function setAlphaUI(alpha) {
  const c = ctl.alpha;
  if (!c) return;
  const a = Math.round(alpha * 10) / 10;
  c.input.value = String(a);
  c.input.style.setProperty("--fill", `${((a - ALPHA_MIN) / (ALPHA_MAX - ALPHA_MIN)) * 100}%`);
  c.readout.textContent = `α = ${a.toFixed(1)}`;
  if (c.mark) {
    const s = strengthAt(a);
    c.mark.style.left = `${s * 100}%`;
    c.mark.style.background = strengthColor(s);
  }
  c.input.setAttribute("aria-valuetext", `${a.toFixed(1)} beads per chain`);
  const whole = Math.round(a);
  const onTick = Math.abs(a - whole) < 0.05;
  const cfg = c.cfg;
  let text = cfg.betweenText;
  if (onTick && (cfg.heldOut || []).includes(whole)) text = cfg.heldText;
  else if (onTick && (cfg.trained || []).includes(whole)) text = cfg.trainedText;
  setStatus(c, text.replace("{a}", String(whole)), onTick && (cfg.heldOut || []).includes(whole));
}

let ticking = false;
function update() {
  ticking = false;
  const y = window.scrollY;
  const { p, t } = computeProgress(y);
  const rm = story.reducedMotion;
  story.progress = p;
  story.collapse = scrollCollapse(p, t, rm);
  story.alpha = scrollAlpha(p, t, rm);
  story.angle = scrollAngle(p, t, rm);
  story.sample = scrollSample(p, t, rm);
  story.sceneVisible = y < hideSceneAfter();
  // Leaving a chapter hands its control back to scrolling.
  if (story.alphaInput !== null && Math.abs(p - K.design) > 0.5) story.alphaInput = null;
  if (story.dialAngle !== null && Math.abs(p - K.shape) > 0.5) story.dialAngle = null;

  const [r, g, b] = accentAt(p);
  document.documentElement.style.setProperty("--accent", `rgb(${r} ${g} ${b})`);
  document.documentElement.style.setProperty("--accent-rgb", `${r} ${g} ${b}`);

  nav.classList.toggle("is-solid", y > 24);

  // Chapter HUD
  const n = CHAPTER_IDS.length;
  const idx = Math.min(n, Math.max(1, Math.round(p)));
  const chapter = chapterById(CHAPTER_IDS[idx - 1]);
  const onStory = !!chapter && p > 0.55 && p < n + 0.5;
  hud.classList.toggle("is-on", onStory);
  if (onStory) {
    hudNum.textContent = String(C.chapters.indexOf(chapter) + 1).padStart(2, "0");
    hudLabel.textContent = chapter.label;
    hud.style.setProperty("--hud-progress", `${Math.min(1, Math.max(0, (p - 0.5) / n)) * 100}%`);
  }

  // The scene uses the same values, so the readouts always match the particles.
  if (story.alphaInput === null) setAlphaUI(story.alpha);
  if (story.dialAngle === null) setAngleUI(story.angle);
  const step = story.sample < 1.5 ? "1" : "2";
  for (const li of stepItems) li.classList.toggle("is-on", li.dataset.step === step);
}

function onScroll() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(update);
  }
}

function setupReveal() {
  if (!("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("js-reveal");
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  $$("[data-reveal]").forEach((el) => io.observe(el));
}

function setupNavHighlight() {
  const links = $$("[data-nav]");
  const targets = C.nav.map((n) => document.getElementById(n.id)).filter(Boolean);
  if (!("IntersectionObserver" in window) || !targets.length) return;
  // Track which sections cross the middle band of the screen; highlight the first, or none.
  const inView = new Set();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.isIntersecting ? inView.add(e.target.id) : inView.delete(e.target.id);
      const current = targets.find((t) => inView.has(t.id))?.id;
      links.forEach((a) => (a.dataset.nav === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  targets.forEach((t) => io.observe(t));
  // Close the mobile menu after choosing a section.
  $$(".nav-menu a").forEach((a) => a.addEventListener("click", () => $(".nav-menu").removeAttribute("open")));
}

function setupControls() {
  for (const kind of ["angle", "alpha"]) {
    const input = $(`#ctl-${kind}`);
    if (!input) continue;
    const cfg = C.chapters.find((c) => c.control?.kind === kind).control;
    const c = (ctl[kind] = { input, cfg, readout: $(`#ctl-${kind}-readout`), status: $(`#ctl-${kind}-status`), mark: $(`#ctl-${kind}-mark`) });
    input.addEventListener("input", () => {
      c.status.setAttribute("aria-live", "polite"); // announce only once the visitor is using it
      const v = Number(input.value);
      if (kind === "angle") {
        story.dialAngle = v;
        setAngleUI(v);
      } else {
        story.alphaInput = v;
        setAlphaUI(v);
      }
    });
  }
}

function setupCopy() {
  const btn = $("#copy-email");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.email);
      btn.textContent = L.copied;
    } catch {
      window.location.href = `mailto:${btn.dataset.email}`;
    }
    setTimeout(() => (btn.textContent = L.copyEmail), 1800);
  });
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}

function startScene() {
  const canvas = $("#scene");
  if (!webglAvailable()) {
    document.documentElement.classList.add("no-webgl");
    return;
  }
  import("./scene.js")
    .then((m) => m.startScene(canvas))
    .catch((err) => {
      console.warn("3D scene unavailable:", err);
      document.documentElement.classList.add("no-webgl");
    });
}

function init() {
  render();
  nav = $("#nav");
  hud = $("#hud");
  hudNum = $(".hud-num", hud);
  hudLabel = $(".hud-label", hud);
  stepItems = $$(".steps [data-step]");
  $('meta[name="description"]')?.setAttribute("content", C.site.description);

  setupReveal();
  setupNavHighlight();
  setupControls();
  setupCopy();

  remeasure();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", queueRemeasure);
  document.fonts?.ready.then(queueRemeasure);
  window.addEventListener("load", queueRemeasure);
  // Re-measure whenever the page's height changes (late images, fonts, edits).
  if ("ResizeObserver" in window) new ResizeObserver(queueRemeasure).observe($("#app"));

  // Honour a #section link on first load (content is rendered after the browser tried).
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start", behavior: "instant" });

  // Load the 3D scene after the page is readable.
  if ("requestIdleCallback" in window) requestIdleCallback(startScene, { timeout: 1200 });
  else setTimeout(startScene, 200);
}

init();
