// Optional rendered check: open a local page in a headless browser and measure what a static scan cannot.
// Uses Playwright only if it is already installed (project, this skill, or global); never installs anything.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
const CHROMES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function globalRoot() {
  try {
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    return execFileSync(npm, ["root", "-g"], {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
      shell: process.platform === "win32",
    }).trim();
  } catch {
    return null;
  }
}

/** Find an installed Playwright: env path, project, this skill, global npm root. Returns the module or null. */
export function findPlaywright(root) {
  if (process.env.UIUX_PLAYWRIGHT === "off") return null;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const attempts = [];
  if (process.env.UIUX_PLAYWRIGHT)
    attempts.push(() => createRequire(import.meta.url)(path.resolve(process.env.UIUX_PLAYWRIGHT)));
  const global = globalRoot();
  for (const base of [
    path.join(root, "package.json"),
    path.join(here, "package.json"),
    global && path.join(global, "_.js"),
  ])
    if (base) for (const name of ["playwright", "playwright-core"]) attempts.push(() => createRequire(base)(name));
  for (const attempt of attempts) {
    try {
      const mod = attempt();
      if (mod?.chromium) return mod;
    } catch {}
  }
  return null;
}

async function launch(chromium) {
  try {
    return await chromium.launch();
  } catch (first) {
    for (const executablePath of CHROMES) if (fs.existsSync(executablePath)) return chromium.launch({ executablePath });
    throw first;
  }
}

/** Resolve the target to a URL: a localhost URL, or a file inside the project. */
export function targetUrl(root, target) {
  if (/^https?:\/\//i.test(target)) {
    const u = new URL(target);
    if (!LOCAL.includes(u.hostname) || u.username || u.password)
      throw Error("Render check opens only localhost URLs or files in this project");
    return u.href;
  }
  const file = path.resolve(root, target);
  if (path.relative(root, file).startsWith("..") || !fs.existsSync(file))
    throw Error(`Render target not found in this project: ${target}`);
  return pathToFileURL(file).href;
}

// Runs in the page. Measures contrast against the real background, target sizes, overflow and small text.
function measure() {
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    return [r, g, b, a];
  };
  const lum = ([r, g, b]) =>
    [r, g, b]
      .map((v) => v / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const name = (e) => {
    if (e.id) return `#${e.id}`;
    const cls = [...e.classList].slice(0, 2).join(".");
    return e.tagName.toLowerCase() + (cls ? "." + cls : "");
  };
  const visible = (e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && Number(s.opacity) > 0.05;
  };
  // Background behind an element: blend ancestors until opaque; null if an image or gradient is involved.
  const background = (e) => {
    const layers = [];
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== "none") return null;
      const c = parse(s.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
    }
    return layers.reverse().reduce((under, c) => over(c, under), [255, 255, 255]);
  };
  const contrast = [];
  const tiny = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = walker.nextNode())) {
    const e = t.parentElement;
    if (!e || seen.has(e) || !t.textContent.trim() || !visible(e)) continue;
    seen.add(e);
    const s = getComputedStyle(e);
    const size = parseFloat(s.fontSize);
    if (size < 12) tiny.push({ where: name(e), size, text: t.textContent.trim().slice(0, 24) });
    const fg = parse(s.color);
    const bg = background(e);
    if (!fg || !bg) continue;
    const L1 = lum(over(fg, bg)),
      L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5))
      contrast.push({ where: name(e), ratio: Math.round(ratio * 100) / 100, text: t.textContent.trim().slice(0, 24) });
  }
  const targets = [];
  for (const e of document.querySelectorAll(
    "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[tabindex]:not([tabindex='-1'])",
  )) {
    if (!visible(e)) continue;
    const r = e.getBoundingClientRect();
    const inlineLink =
      e.tagName === "A" &&
      getComputedStyle(e).display === "inline" &&
      [...e.parentElement.childNodes].some((n) => n !== e && n.nodeType === 3 && n.textContent.trim());
    if (!inlineLink && (r.width < 24 || r.height < 24))
      targets.push({ where: name(e), size: `${Math.round(r.width)}x${Math.round(r.height)}` });
  }
  const width = document.documentElement.clientWidth;
  const overflow =
    document.documentElement.scrollWidth > width + 1
      ? [...document.body.querySelectorAll("*")]
          .filter((e) => visible(e) && e.getBoundingClientRect().right > width + 1)
          .filter((e) => !e.parentElement || e.parentElement.getBoundingClientRect().right <= width + 1)
          .slice(0, 5)
          .map(name)
      : [];
  return { contrast, targets, tiny, overflow, scrollWidth: document.documentElement.scrollWidth, width };
}

// Runs in the page after a Tab press: does the focused element look different from its unfocused self?
function focusDiff() {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const props = [
    "outlineStyle",
    "outlineWidth",
    "outlineColor",
    "boxShadow",
    "borderColor",
    "backgroundColor",
    "color",
    "textDecorationLine",
  ];
  const pick = () => {
    const s = getComputedStyle(e);
    return props.map((p) => s[p]).join("|");
  };
  const focused = pick();
  e.blur();
  const plain = pick();
  const label = e.id
    ? `#${e.id}`
    : e.tagName.toLowerCase() +
      (e.className && typeof e.className === "string" ? "." + e.className.split(/\s+/)[0] : "");
  return { where: label, visible: focused !== plain };
}

const F = (id, severity, title, why, fix) => ({ id, severity, title, why, fix, where: [], source: "render" });

/** Render the target at each width and return findings in the same shape as the static check. */
export async function renderInspect({ root, target, widths = [375, 1280], out }) {
  const pw = findPlaywright(root);
  if (!pw?.chromium)
    return {
      ran: false,
      reason:
        "Playwright is not installed here. Install it in the project (npm i -D playwright) or set UIUX_PLAYWRIGHT to its path, then run again. Nothing was installed.",
      findings: [],
    };
  const url = targetUrl(root, target);
  const dir = out ? path.resolve(root, out) : fs.mkdtempSync(path.join(os.tmpdir(), "uiux-render-"));
  fs.mkdirSync(dir, { recursive: true });
  let browser;
  try {
    browser = await launch(pw.chromium);
  } catch (error) {
    return {
      ran: false,
      reason: `No browser could be started (${String(error.message).split("\n")[0]}). Set CHROME_PATH to an installed Chrome or Edge.`,
      findings: [],
    };
  }
  const found = {
    overflow: F(
      "render-overflow",
      "fix-first",
      "The page scrolls sideways",
      "Content wider than the screen forces horizontal scrolling and hides part of the page, mostly on phones.",
      "Let the named elements wrap or shrink (max-width: 100%, min-width: 0 in flex and grid, overflow-wrap for long strings).",
    ),
    focus: F(
      "render-focus-invisible",
      "fix-first",
      "Keyboard focus is invisible (measured)",
      "Pressing Tab moved focus to these elements but nothing on screen changed.",
      "Add a visible :focus-visible style, for example a 2px outline with offset in the accent colour.",
    ),
    contrast: F(
      "render-contrast",
      "worth-fixing",
      "Text below the contrast minimum (measured on its real background)",
      "Normal text needs at least 4.5:1 and large text 3:1 against what is actually behind it.",
      "Darken the text or lighten the background until it passes; check both light and dark themes.",
    ),
    targets: F(
      "render-small-target",
      "worth-fixing",
      "Controls smaller than 24px on screen (measured)",
      "Small hit areas are easy to miss with a finger or an unsteady hand (WCAG 2.2 asks for at least 24px).",
      "Increase the hit area with padding or min-width/min-height; 44px is comfortable on touch screens.",
    ),
    motion: F(
      "render-motion-under-reduce",
      "worth-fixing",
      "Animations keep running when reduced motion is on (measured)",
      "With the system setting on, the page still runs these animations.",
      "Stop or replace them inside @media (prefers-reduced-motion: reduce).",
    ),
    tiny: F(
      "render-small-text",
      "nice-to-have",
      "Text smaller than 12px on screen (measured)",
      "Very small text is hard to read and does not scale well.",
      "Use at least 12px, 14px or more for body copy.",
    ),
    console: F(
      "render-console-errors",
      "worth-fixing",
      "The page logs errors while loading",
      "Errors often mean a broken feature, missing asset or failed request that people will run into.",
      "Open the page with developer tools and fix the listed errors.",
    ),
  };
  const screenshots = [];
  try {
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e.message)));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.goto(url, { waitUntil: "load", timeout: 20000 });
      await page.waitForTimeout(300);
      const m = await page.evaluate(measure);
      const at = `${width}px`;
      for (const o of m.overflow) found.overflow.where.push({ file: at, note: `${o}, page ${m.scrollWidth}px wide` });
      if (m.scrollWidth > m.width + 1 && !m.overflow.length)
        found.overflow.where.push({ file: at, note: `page ${m.scrollWidth}px wide` });
      for (const c of m.contrast.slice(0, 8))
        found.contrast.where.push({ file: at, note: `${c.where} ${c.ratio}:1 "${c.text}"` });
      for (const t of m.targets.slice(0, 8)) found.targets.where.push({ file: at, note: `${t.where} ${t.size}` });
      for (const t of m.tiny.slice(0, 5)) found.tiny.where.push({ file: at, note: `${t.where} ${t.size}px` });
      for (const e of [...new Set(errors)].slice(0, 5)) found.console.where.push({ file: at, note: e.slice(0, 120) });
      if (width === Math.max(...widths)) {
        for (let i = 0; i < 15; i++) {
          await page.keyboard.press("Tab");
          const f = await page.evaluate(focusDiff);
          if (f && !f.visible && !found.focus.where.some((w) => w.note === f.where))
            found.focus.where.push({ file: at, note: f.where });
        }
      }
      const shot = path.join(dir, `render-${width}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      screenshots.push(shot);
      await context.close();
    }
    const reduce = await browser.newContext({ viewport: { width: widths[0], height: 900 }, reducedMotion: "reduce" });
    const page = await reduce.newPage();
    await page.goto(url, { waitUntil: "load", timeout: 20000 });
    await page.waitForTimeout(500);
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" && (a.effect?.getTiming().duration ?? 0) > 0)
        .map((a) => {
          const t = a.effect?.target;
          return (
            (t?.id ? "#" + t.id : (t?.tagName?.toLowerCase() ?? "?")) + (a.animationName ? ` (${a.animationName})` : "")
          );
        }),
    );
    for (const r of [...new Set(running)].slice(0, 5))
      found.motion.where.push({ file: `${widths[0]}px, reduced motion`, note: r });
    await reduce.close();
  } finally {
    await browser.close();
  }
  const findings = Object.values(found)
    .filter((f) => f.where.length)
    .map((f) => ({ ...f, count: f.where.length }));
  return { ran: true, url, widths, screenshots, findings };
}
