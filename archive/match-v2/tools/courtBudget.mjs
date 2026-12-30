// Measures what the court costs per frame in a real browser (headless Chromium, software rendering, so paint is slower than on a normal machine) at several CPU throttles.
// Scenes: a full-court stoppage (a timeout, 29 figures) and normal play. Variants: as now; with the extra parts that poses and shadows would add (6 parts per figure, updated every frame);
// and the split into static and dynamic (the same figures, but only the transform written per frame). Needs the game served on 8123 and Playwright.
//   node tools/courtBudget.mjs <playwright index.mjs> [frames 240] [save.json]
import fs from "fs";
const [, , playwrightPath, framesArg = "240", saveFile = "/tmp/gamesave.json"] = process.argv;
const { chromium } = await import(playwrightPath);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 } })).newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto("http://localhost:8123/index.html");
const data = JSON.parse(fs.readFileSync(saveFile, "utf8"));
await page.evaluate((save) => { for (const key in save) localStorage.setItem(key, save[key]); }, data);
await page.goto("http://localhost:8123/game.html");
await page.waitForTimeout(800);
await page.selectOption("#home-select", { index: 0 });
await page.selectOption("#away-select", { index: 1 });
await page.selectOption("#mode-select", "sim");
await page.fill("#seed-input", "1001");
await page.click("#game-setup button[type=submit]");
await page.waitForTimeout(1200);
await page.click("#end-button");
await page.waitForTimeout(500);
const client = await page.context().newCDPSession(page);
await client.send("Performance.enable");
const metric = async () => Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

const info = await page.evaluate(() => {
  const player = document.getElementById("game-court")._player;
  player.goal = undefined;
  const scenes = player.tl.scenes;
  const pick = (kind, longest) => {
    let best;
    for (const scene of scenes) if (scene.kind === kind && (best === undefined || (scene.t1 - scene.t0 > best.t1 - best.t0) === longest)) best = scene;
    return best === undefined ? undefined : { t0: best.t0, t1: best.t1 };
  };
  // The longest stretch of the timeout and of the long play where the camera (the svg's viewBox) does not change: figures move, the picture does not.
  const still = (range) => {
    let best = { t0: range.t0, t1: range.t0 };
    let from = range.t0;
    let previous;
    for (let t = range.t0; t < range.t1; t += 16.7) {
      player.t = t;
      player.redraw();
      const box = player.court.layered ? player.court.layerWorld.style.transform : player.court.svg.getAttribute("viewBox");
      if (box !== previous) { from = t; previous = box; }
      if (t - from > best.t1 - best.t0) best = { t0: from, t1: t };
    }
    return best;
  };
  const timeout = pick("timeout", true);
  const play = pick("picture", true);
  return { scenes: scenes.length, timeout, play, timeoutStill: still(timeout), playStill: still(play), tokens: player.court.tokens.size };
});
console.log("game", JSON.stringify(info));

async function run(name, range, variant, rate) {
  await client.send("Emulation.setCPUThrottlingRate", { rate });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const before = await metric();
  const out = await page.evaluate(async ({ range, variant, frames }) => {
    const player = document.getElementById("game-court")._player;
    const court = player.court;
    player.goal = undefined;
    // Extra parts per figure, as poses and shadows would add (two hands, two arms, a second shadow, a height line), all moved every frame.
    const extras = [];
    const probes = { noHeads: ".court__face{display:none}", noTokens: ".court__token{display:none}", noBodies: ".court__token > g > :not(.court__face){display:none}", layered: ".court__token{will-change:transform}", noTop: ".court__toplayer{display:none}", noFigureLayers: ".court__figures{display:none}", noFloorLayer: ".court__floorlayer{display:none}" };
    if (probes[variant] !== undefined) {
      const style = document.createElement("style");
      style.id = "budget-probe";
      style.textContent = probes[variant];
      document.head.append(style);
    }
    let world;
    if (variant === "worldLayers") {
      // The design the measurements point at: the camera is one CSS transform on a wrapper holding the floor (svg at the end box of the move) and every figure as a layer of its own placed at the
      // end box's scale. While the camera moves only the wrapper's transform changes; a figure moving changes only its own layer's transform.
      const original = court.svg.setAttribute.bind(court.svg);
      let wanted = court.svg.getAttribute("viewBox");
      court.svg.setAttribute = (name, value) => { if (name === "viewBox") wanted = value; else original(name, value); };
      player.t = range.t1;
      player.redraw();
      original("viewBox", wanted);
      const endBox = wanted;
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;transform-origin:0 0;will-change:transform";
      court.svg.before(wrapper);
      wrapper.append(court.svg);
      court.svg.style.cssText += ";position:absolute;left:0;top:0";
      const rect = court.svg.getBoundingClientRect();
      const host = court.container.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      const map = (box) => { const [x, y, w, h] = box.split(/[ ,]+/).map(Number); const sc = Math.min(W / w, H / h); return { sc, tx: (W - w * sc) / 2 - x * sc, ty: (H - h * sc) / 2 - y * sc }; };
      const end = map(endBox);
      const figures = [];
      for (const [, group] of court.tokens) {
        const div = document.createElement("div");
        div.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;will-change:transform;pointer-events:none";
        const inner = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        inner.setAttribute("width", "1");
        inner.setAttribute("height", "1");
        inner.style.cssText = "overflow:visible;position:absolute;left:0;top:0";
        div.append(inner);
        wrapper.append(div);
        figures.push({ group, div, parent: group.parentNode });
        inner.append(group);
      }
      world = {
        apply() {
          for (const f of figures) {
            const m = /translate\(([-\d.e]+)px,\s*([-\d.e]+)px\)(?:\s*scale\(([-\d.e]+)\))?/.exec(f.group.style.transform);
            if (m === null) continue;
            const sc = m[3] === undefined ? 1 : Number(m[3]);
            f.div.style.transform = "translate(" + (end.sc * Number(m[1]) + end.tx) + "px," + (end.sc * Number(m[2]) + end.ty) + "px)";
            f.group.style.transform = "scale(" + end.sc * sc + ")";
          }
          const cur = map(wanted);
          const k = cur.sc / end.sc;
          wrapper.style.transform = "translate(" + (cur.tx - k * end.tx) + "px," + (cur.ty - k * end.ty) + "px) scale(" + k + ")";
        },
        undo() {
          court.svg.setAttribute = original;
          delete court.svg.setAttribute;
          for (const f of figures) { f.parent.append(f.group); f.group.style.transform = ""; f.div.remove(); }
          court.container.insertBefore(court.svg, court.container.firstChild);
          court.svg.style.position = court.svg.style.left = court.svg.style.top = "";
          wrapper.remove();
        },
      };
      void host;
    }
    const restoreHeads = [];
    if (variant === "bitmapHeads") {
      // Every head drawn once to a bitmap (128 px, more than the largest zoom shows) and shown as one image element instead of its SVG parts.
      for (const [, group] of court.tokens) {
        const face = group.querySelector(".court__face");
        const markup = face.innerHTML;
        const box = face.getAttribute("viewBox");
        const text = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" width="128" height="128">' + markup + "</svg>";
        const image = new Image();
        await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text); });
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 128;
        canvas.getContext("2d").drawImage(image, 0, 0, 128, 128);
        const [vx, vy, vw, vh] = box.split(/[ ,]+/).map(Number);
        face.innerHTML = '<image href="' + canvas.toDataURL("image/png") + '" x="' + vx + '" y="' + vy + '" width="' + vw + '" height="' + vh + '"/>';
        restoreHeads.push([face, markup]);
      }
    }
    let layers;
    if (variant.startsWith("layers")) {
      // Every figure in a layer of its own: an HTML element with an inline svg, placed by a CSS transform (the camera is still, so the scale is constant). The browser paints the figure once
      // and the compositor moves it. The figure's group is taken out of the court svg and put in the layer's svg; each frame its feet-position is read and turned into the layer's pixel position.
      const ctm = court.svg.getScreenCTM();
      const host = court.container.getBoundingClientRect();
      // The largest scale the camera reaches in the range, for "layersFixed": the figures are painted at that scale once and the compositor scales the layer while the camera moves.
      let smax = ctm.a;
      if (variant === "layersFixed") {
        for (let tt = range.t0; tt <= range.t1; tt += 40) { player.t = tt; player.redraw(); smax = Math.max(smax, court.svg.getScreenCTM().a); }
        player.t = range.t0;
        player.redraw();
      }
      const live = variant === "layersLive" || variant === "layersFixed";
      layers = [];
      for (const [, group] of court.tokens) {
        const div = document.createElement("div");
        div.className = "budget-layer";
        div.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;will-change:transform;pointer-events:none";
        const inner = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        inner.setAttribute("width", "1");
        inner.setAttribute("height", "1");
        inner.style.cssText = "overflow:visible;position:absolute;left:0;top:0";
        div.append(inner);
        court.container.append(div);
        layers.push({ group, div, parent: group.parentNode, next: group.nextSibling });
        inner.append(group);
      }
      window.__layerUndo = () => {
        for (const layer of layers) { layer.parent.append(layer.group); layer.div.remove(); layer.group.style.transform = ""; }
      };
      layers.place = () => {
        const current = live ? court.svg.getScreenCTM() : undefined;
        for (const layer of layers) {
          const m = /translate\(([-\d.e]+)px,\s*([-\d.e]+)px\)(?:\s*scale\(([-\d.e]+)\))?/.exec(layer.group.style.transform);
          if (m === null) continue;
          const sc = m[3] === undefined ? 1 : Number(m[3]);
          const c = live ? current : ctm;
          layer.div.style.transform = "translate(" + (c.a * Number(m[1]) + c.e - host.left) + "px," + (c.d * Number(m[2]) + c.f - host.top) + "px)" + (variant === "layersFixed" ? " scale(" + c.a / smax + ")" : "");
          layer.group.style.transform = "scale(" + (variant === "layersFixed" ? smax : c.a) * sc + ")";
        }
      };
    }
    let cssCamera;
    if (variant === "cssCamera") {
      // The camera as a CSS transform: the svg keeps the box the move ends in, the compositor scales and shifts the already painted layer, and nothing is re-laid-out while the camera moves.
      // (The figures and floor are painted at the end box's scale, so a move that zooms out shows them slightly large-then-small; fine for a cost test.)
      const original = court.svg.setAttribute.bind(court.svg);
      let wanted = court.svg.getAttribute("viewBox");
      court.svg.setAttribute = (name, value) => { if (name === "viewBox") wanted = value; else original(name, value); };
      player.t = range.t1;
      player.redraw();
      const endBox = wanted;
      original("viewBox", endBox);
      const rect = court.svg.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      const map = (box) => { const [x, y, w, h] = box.split(/[ ,]+/).map(Number); const sc = Math.min(W / w, H / h); return { sc, tx: (W - w * sc) / 2 - x * sc, ty: (H - h * sc) / 2 - y * sc }; };
      const end = map(endBox);
      court.svg.style.transformOrigin = "0 0";
      court.svg.style.willChange = "transform";
      cssCamera = {
        apply() {
          const cur = map(wanted);
          const k = cur.sc / end.sc;
          court.svg.style.transform = "translate(" + (cur.tx - k * end.tx) + "px," + (cur.ty - k * end.ty) + "px) scale(" + k + ")";
        },
        undo() { court.svg.setAttribute = original; delete court.svg.setAttribute; court.svg.style.transform = ""; court.svg.style.willChange = ""; court.svg.style.transformOrigin = ""; },
      };
    }
    let controlDot;
    if (variant === "control") {
      // Nothing of the court: a small dot moved each frame. What the browser costs in this headless set-up even for an almost empty frame.
      court.container.style.display = "none";
      controlDot = document.createElement("div");
      controlDot.style.cssText = "position:fixed;left:10px;top:10px;width:8px;height:8px;background:#f00";
      document.body.append(controlDot);
    }
    let floorSvg;
    if (variant === "floorLayer") {
      // Floor, lines and bench chairs in a second svg under the figures, with a layer of its own; the figures' svg is transparent.
      floorSvg = court.svg.cloneNode(false);
      floorSvg.removeAttribute("id");
      floorSvg.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform";
      floorSvg.append(court.backdrop, court.spinBack);
      court.svg.before(floorSvg);
      court.svg.style.position = "absolute";
      court.svg.style.left = "0";
      court.svg.style.top = "0";
      court.svg.style.background = "transparent";
    }
    if (variant === "extra" || variant === "layersExtra") {
      for (const [, group] of court.tokens) {
        const spin = group._spin;
        const parts = [];
        for (let i = 0; i < 6; i += 1) {
          const part = document.createElementNS("http://www.w3.org/2000/svg", i % 2 ? "circle" : "path");
          part.setAttribute("class", "budget-extra");
          spin.append(part);
          parts.push(part);
        }
        extras.push(parts);
      }
    }
    const times = [];
    const script = [];
    let t = range.t0;
    let last = await new Promise((r) => requestAnimationFrame(r));
    for (let i = 0; i < frames; i += 1) {
      const now = await new Promise((r) => requestAnimationFrame(r));
      times.push(now - last);
      last = now;
      t += 16.7;
      if (t > range.t1) t = range.t0;
      player.t = t;
      const a = performance.now();
      {
        player.redraw();
        if (variant === "extra") {
          let k = 0;
          for (const parts of extras) {
            k += 1;
            for (let i2 = 0; i2 < parts.length; i2 += 1) {
              if (i2 % 2) { parts[i2].setAttribute("cx", String((t / 40 + k + i2) % 7)); parts[i2].setAttribute("cy", String(i2)); parts[i2].setAttribute("r", "0.6"); }
              else parts[i2].setAttribute("d", "M0,0 L" + ((t / 50 + k) % 5) + "," + i2 + " L1,3 Z");
            }
          }
        }
      }
      if (floorSvg !== undefined && floorSvg.getAttribute("viewBox") !== court.svg.getAttribute("viewBox")) floorSvg.setAttribute("viewBox", court.svg.getAttribute("viewBox"));
      if (layers !== undefined) layers.place();
      if (cssCamera !== undefined) cssCamera.apply();
      if (world !== undefined) world.apply();
      if (controlDot !== undefined) controlDot.style.left = 10 + (t % 300) + "px";
      script.push(performance.now() - a);
    }
    document.querySelectorAll(".budget-extra").forEach((e) => e.remove());
    document.getElementById("budget-probe")?.remove();
    if (cssCamera !== undefined) cssCamera.undo();
    if (world !== undefined) world.undo();
    for (const [face, markup] of restoreHeads) face.innerHTML = markup;
    if (controlDot !== undefined) { controlDot.remove(); court.container.style.display = ""; }
    if (floorSvg !== undefined) {
      court.svg.insertBefore(court.spinBack, court.svg.firstChild);
      court.svg.insertBefore(court.backdrop, court.svg.firstChild);
      floorSvg.remove();
      court.svg.style.position = court.svg.style.left = court.svg.style.top = court.svg.style.background = "";
    }
    const sort = (a) => a.slice().sort((x, y) => x - y);
    const pct = (a, p) => sort(a)[Math.min(a.length - 1, Math.floor(a.length * p))];
    return { frameMedian: pct(times, 0.5), frameP95: pct(times, 0.95), scriptMedian: pct(script, 0.5), scriptP95: pct(script, 0.95) };
  }, { range, variant, frames: Number(framesArg) });
  const after = await metric();
  if (variant === "now") {
    await page.locator("#game-court").screenshot({ path: "/tmp/layers_off.png" });
  }
  if (variant === "layers") {
    await page.waitForTimeout(100);
    await page.locator("#game-court").screenshot({ path: "/tmp/layers_on.png" });
  }
  if (variant.startsWith("layers")) {
    await page.evaluate(() => window.__layerUndo());
  }
  const per = (key) => ((after[key] - before[key]) * 1000) / Number(framesArg);
  console.log(name.padEnd(28), "x" + rate, "frame ms median/p95", out.frameMedian.toFixed(1), "/", out.frameP95.toFixed(1), "| script ms median/p95", out.scriptMedian.toFixed(2), "/", out.scriptP95.toFixed(2),
    "| per frame: script", per("ScriptDuration").toFixed(2), "layout", per("LayoutDuration").toFixed(2), "style", per("RecalcStyleDuration").toFixed(2), "task", per("TaskDuration").toFixed(2));
}

const moving = { t0: info.timeout.t0, t1: info.timeoutStill.t0 };
console.log("camera move range ms", Math.round(moving.t1 - moving.t0), "| court layers:", await page.evaluate(() => document.getElementById("game-court")._court.layered));
for (const rate of [1, 4]) {
  await run("control: empty page, a dot", info.timeoutStill, "control", rate);
  // What the game draws now (the court as COURT_LAYERS in data/match/courtViewConfig.js says): a still camera, a moving camera, and a long play.
  await run("camera still", info.timeoutStill, "now", rate);
  await run("camera moving", moving, "now", rate);
  await run("play, still camera", info.playStill, "now", rate);
  // The probes of the layering study (they take the old one-svg court apart and put it together again, so they only work with COURT_LAYERS false): BUDGET_PROBES=1.
  if (process.env.BUDGET_PROBES === "2") {
    await run("play: ball layer hidden", info.playStill, "noTop", rate);
    await run("play: figures hidden", info.playStill, "noFigureLayers", rate);
    await run("play: floor hidden", info.playStill, "noFloorLayer", rate);
  }
  if (process.env.BUDGET_PROBES === "1") {
    await run("probe: world layers, moving", moving, "worldLayers", rate);
    await run("probe: figure layers, still", info.timeoutStill, "layers", rate);
  }
}
await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
console.log(errors.join("|") || "no page errors");
await browser.close();
