// "Look inside a network": a real 64-16-10 ReLU network, evaluated in the browser.
// Weights: assets/digits-net.json, trained by tools/train_digits.py.
(async () => {
  const lab = document.getElementById("lab");
  if (!lab) return;
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  let net;
  try {
    const r = await fetch("assets/digits-net.json");
    if (!r.ok) throw new Error(r.status);
    net = await r.json();
  } catch {
    $("labAnswer").textContent = "The network's weights didn't load. Refresh the page to try again.";
    return;
  }
  const { w1, b1, w2, b2, examples } = net;
  const H = w1.length, off = new Set();
  let input = examples[3].map((v) => v / 16), selected = 0, state;
  const maxW1 = Math.max(...w1.flat().map(Math.abs));

  // ---------- the network ----------
  function run(x, disabled = off) {
    const h = w1.map((w, k) => disabled.has(k) ? 0 : Math.max(0, w.reduce((s, v, i) => s + v * x[i], b1[k])));
    const z = b2.map((b, d) => h.reduce((s, a, k) => s + a * w2[d][k], b));
    const top = Math.max(...z), e = z.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b);
    const p = e.map((v) => v / sum);
    return { h, z, p, best: p.indexOf(Math.max(...p)) };
  }
  // How much each input cell adds to the winning score. Exact for a ReLU network, up to the biases.
  const reliance = (x, s) => x.map((v, i) => v * s.h.reduce((t, a, k) => t + (a > 0 ? w1[k][i] * w2[s.best][k] : 0), 0));

  // ---------- drawing helpers ----------
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent?.append(n);
    return n;
  };
  function grid(parent, x, y, size) {
    const c = size / 8;
    return Array.from({ length: 64 }, (_, i) => el("rect", { x: x + (i % 8) * c, y: y + (i >> 3) * c, width: c + .15, height: c + .15 }, parent));
  }
  const paint = (cells, values, max, plain) => cells.forEach((r, i) => {
    r.setAttribute("class", plain ? "ink" : values[i] >= 0 ? "pos" : "neg");
    r.setAttribute("fill-opacity", Math.min(1, Math.abs(values[i]) / max).toFixed(3));
  });
  const frame = (parent, x, y, s) => el("rect", { x, y, width: s, height: s, class: "frame" }, parent);

  // ---------- network view ----------
  const svg = $("labNet"), HEIGHT = 560, TILE = 28, STEP = 34;
  let nodes = [], outs = [], edgesIn = [], edgesOut = [], inputCells = [];
  function build() {
    const W = Math.max(300, Math.round(svg.clientWidth)), inSize = Math.min(120, W * .24), hx = W * .5 - TILE / 2, ox = W - 74;
    svg.setAttribute("viewBox", `0 0 ${W} ${HEIGHT}`);
    svg.replaceChildren();
    const lines = el("g", {}, svg), midIn = HEIGHT / 2, hy = (k) => 11 + k * STEP, oy = (d) => 34 + d * 54;
    edgesIn = w1.map((_, k) => el("path", { d: `M${inSize + 2} ${midIn} C${(inSize + hx) / 2} ${midIn} ${(inSize + hx) / 2} ${hy(k) + TILE / 2} ${hx} ${hy(k) + TILE / 2}`, class: "edge pos" }, lines));
    edgesOut = w2.map((row, d) => row.map((_, k) => el("path", { d: `M${hx + TILE} ${hy(k) + TILE / 2} C${(hx + ox) / 2 + 10} ${hy(k) + TILE / 2} ${(hx + ox) / 2 + 10} ${oy(d)} ${ox - 6} ${oy(d)}` }, lines)));
    const gi = el("g", {}, svg);
    el("rect", { x: 1, y: midIn - inSize / 2, width: inSize, height: inSize, class: "tile" }, gi);
    inputCells = grid(gi, 1, midIn - inSize / 2, inSize);
    frame(gi, 1, midIn - inSize / 2, inSize);
    nodes = w1.map((w, k) => {
      const g = el("g", { class: "neuron", role: "button", tabindex: 0 }, svg);
      el("rect", { x: hx, y: hy(k), width: TILE, height: TILE, class: "tile" }, g);
      paint(grid(g, hx, hy(k), TILE), w, maxW1);
      frame(g, hx, hy(k), TILE);
      el("path", { d: `M${hx + 3} ${hy(k) + 3} l${TILE - 6} ${TILE - 6} m0 ${6 - TILE} l${6 - TILE} ${TILE - 6}`, class: "cross" }, g);
      g.addEventListener("click", () => select(k));
      g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") highlight(k); });
      g.addEventListener("pointerleave", () => highlight(selected));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(k); }
        const to = { ArrowDown: k + 1, ArrowUp: k - 1 }[e.key];
        if (nodes[to]) { e.preventDefault(); nodes[to].focus(); }
      });
      return g;
    });
    outs = b2.map((_, d) => {
      const g = el("g", { class: "out" }, svg);
      const t = el("text", { x: ox, y: oy(d) + 6 }, g); t.textContent = d;
      el("rect", { x: ox + 18, y: oy(d) - 6, width: 54, height: 12, class: "track" }, g);
      return { g, bar: el("rect", { x: ox + 18, y: oy(d) - 6, width: 0, height: 12, class: "bar" }, g) };
    });
  }
  const highlight = (k) => {
    edgesIn.forEach((e, j) => e.classList.toggle("dim", j !== k));
    edgesOut.forEach((row) => row.forEach((e, j) => e.classList.toggle("dim", j !== k)));
  };

  // ---------- neuron detail ----------
  const bigWeights = $("labWeights"), bigReliance = $("labReliance");
  const weightCells = grid(bigWeights, 0, 0, 160), relianceCells = grid(bigReliance, 0, 0, 160);
  function detail() {
    const k = selected, order = b2.map((_, d) => d).sort((a, b) => w2[b][k] - w2[a][k]);
    paint(weightCells, w1[k], maxW1);
    $("labNeuron").textContent = `Neuron ${k + 1}`;
    $("labVotes").textContent = `When it fires, it argues most for ${order[0]} and ${order[1]}, and against ${order[9]}.`;
    const without = run(input, new Set([...off, k])), blank = input.every((v) => v === 0);
    $("labEffect").textContent = blank ? "Draw something to see what it does." : off.has(k) ? "It is switched off, so it adds nothing."
      : state.h[k] === 0 ? "It is silent for this drawing."
      : without.best !== state.best ? `It decides this one: without it, the answer becomes ${without.best}.`
      : `Without it, the answer is still ${state.best}, at ${pct(without.p[state.best])} instead of ${pct(state.p[state.best])}.`;
    $("labSwitch").textContent = off.has(k) ? "Switch it back on" : "Switch it off";
    $("labSwitch").setAttribute("aria-pressed", String(off.has(k)));
    $("labRestore").hidden = off.size === 0;
  }
  const pct = (p) => p > .995 ? "over 99%" : p < .01 ? "under 1%" : Math.round(p * 100) + "%";

  // ---------- update ----------
  function update() {
    state = run(input);
    const { h, p, best } = state, maxH = Math.max(...h, .001), blank = input.every((v) => v === 0);
    paint(inputCells, input, 1, true);
    h.forEach((a, k) => {
      edgesIn[k].style.strokeWidth = (a / maxH * 7).toFixed(2);
      nodes[k].style.setProperty("--fire", (a / maxH).toFixed(3));
      nodes[k].classList.toggle("off", off.has(k));
      nodes[k].classList.toggle("selected", k === selected);
      nodes[k].setAttribute("aria-label", `Neuron ${k + 1}, ${off.has(k) ? "switched off" : a > 0 ? "active" : "silent"}`);
    });
    const c = w2.map((row) => row.map((w, k) => w * h[k])), maxC = Math.max(...c.flat().map(Math.abs), .001);
    edgesOut.forEach((row, d) => row.forEach((e, k) => {
      e.setAttribute("class", `edge ${c[d][k] >= 0 ? "pos" : "neg"}${k === selected ? "" : " dim"}`);
      e.style.strokeWidth = (Math.abs(c[d][k]) / maxC * 5).toFixed(2);
    }));
    highlight(selected);
    outs.forEach(({ g, bar }, d) => { bar.setAttribute("width", blank ? 0 : (54 * p[d]).toFixed(1)); g.classList.toggle("best", !blank && d === best); });
    const rel = reliance(input, state);
    paint(relianceCells, rel, Math.max(...rel.map(Math.abs), .001));
    $("labAnswer").textContent = blank ? "Draw a digit from 0 to 9." : `It says ${best}, and is ${pct(p[best])} sure.`;
    detail();
  }
  const select = (k) => { selected = k; update(); };
  function strongest() { // the neuron whose removal hurts the answer most
    const s = run(input);
    selected = s.h.map((_, k) => off.has(k) ? 2 : run(input, new Set([...off, k])).p[s.best]).reduce((m, v, k, a) => v < a[m] ? k : m, 0);
  }

  // ---------- drawing pad ----------
  const pad = $("labPad"), ctx = pad.getContext("2d", { willReadFrequently: true }), small = document.createElement("canvas");
  small.width = small.height = 32;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  const ink = () => getComputedStyle(pad).color;
  function clear() { ctx.clearRect(0, 0, pad.width, pad.height); }
  function showExample(d) {
    clear(); ctx.fillStyle = ink();
    examples[d].forEach((v, i) => { ctx.globalAlpha = v / 16; ctx.fillRect(60 + (i % 8) * 20, 60 + (i >> 3) * 20, 20.5, 20.5); });
    ctx.globalAlpha = 1; fromExample = true;
    input = examples[d].map((v) => v / 16);
    strongest(); update();
  }
  // Same format as the training data: fit the ink to 32x32, then measure the ink in each 4x4 block.
  function read() {
    const { data } = ctx.getImageData(0, 0, 280, 280);
    let x0 = 280, y0 = 280, x1 = -1, y1 = -1;
    for (let y = 0; y < 280; y++) for (let x = 0; x < 280; x++) if (data[(y * 280 + x) * 4 + 3] > 40) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return new Array(64).fill(0);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, s = 32 / Math.max(w, h, 60);
    sctx.clearRect(0, 0, 32, 32);
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(pad, x0, y0, w, h, (32 - w * s) / 2, (32 - h * s) / 2, w * s, h * s);
    const d = sctx.getImageData(0, 0, 32, 32).data;
    return Array.from({ length: 64 }, (_, i) => {
      let t = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) t += d[(((i >> 3) * 4 + y) * 32 + (i % 8) * 4 + x) * 4 + 3];
      return t / (16 * 255);
    });
  }
  let last = null, fromExample = true, queued = false;
  const at = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * 280 / r.width, (e.clientY - r.top) * 280 / r.height]; };
  function stroke(a, b) {
    ctx.strokeStyle = ink(); ctx.lineWidth = 30; ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; input = read(); update(); }); }
  }
  pad.addEventListener("pointerdown", (e) => {
    if (fromExample) { clear(); fromExample = false; }
    pad.setPointerCapture(e.pointerId); last = at(e); stroke(last, last);
  });
  pad.addEventListener("pointermove", (e) => { if (last) { const p = at(e); stroke(last, p); last = p; } });
  const end = () => { if (last) { last = null; input = read(); strongest(); update(); } };
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);

  // ---------- controls ----------
  examples.forEach((_, d) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = d; b.setAttribute("aria-label", `Show an example of ${d}`);
    b.addEventListener("click", () => showExample(d));
    $("labExamples").append(b);
  });
  $("labClear").addEventListener("click", () => { clear(); fromExample = false; input = new Array(64).fill(0); update(); });
  $("labSwitch").addEventListener("click", () => { off.has(selected) ? off.delete(selected) : off.add(selected); update(); });
  $("labRestore").addEventListener("click", () => { off.clear(); update(); });

  // The pad is a bitmap, so repaint its ink when the theme changes.
  const recolour = () => { ctx.globalCompositeOperation = "source-in"; ctx.fillStyle = ink(); ctx.fillRect(0, 0, 280, 280); ctx.globalCompositeOperation = "source-over"; };
  new MutationObserver(recolour).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour);

  let width = 0;
  build(); showExample(3);
  new ResizeObserver(() => { if (svg.clientWidth !== width) { width = svg.clientWidth; build(); update(); } }).observe(svg);
  lab.classList.add("ready");
})();
