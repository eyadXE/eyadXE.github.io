// 3D objects behind the page content. One WebGL canvas draws every .stage element that is on screen.
// Build: npx rolldown src/scene.js --file scene.js --format iife --minify   (needs three@0.186)
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const stages = [...document.querySelectorAll(".stage")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let renderer;
try {
  renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
} catch {
  document.documentElement.classList.add("no-3d");
}

if (renderer) start();

function start() {
  const canvas = renderer.domElement;
  canvas.className = "scene";
  canvas.setAttribute("aria-hidden", "true");
  // The clip keeps the canvas from ever making the page taller. The probe measures the screen with the
  // phone's address bar hidden, so the canvas isn't rebuilt each time the bar slides in or out.
  const clip = document.createElement("div"), probe = document.createElement("div");
  clip.className = "scene-clip"; probe.className = "scene-probe";
  clip.append(canvas); document.body.prepend(clip, probe);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  const env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;

  const mat = (color, o = {}) => new MeshPhysicalMaterial({ color, roughness: .32, metalness: 0, clearcoat: .7, clearcoatRoughness: .25, ...o });
// Colours from the portrait
  const blue = mat("#2f74d8"), navy = mat("#1c2f9c"), pale = mat("#e3dcf0"), pink = mat("#ee86c0"), sky = mat("#8fb0f5");
  const steel = mat("#c9d4d8", { metalness: .9, roughness: .22 });
  const add = (parent, geometry, material, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // ---------- objects ----------
  function tensor() {
    const g = new Group(), box = new RoundedBoxGeometry(.9, .9, .9, 3, .13), pick = { "2,2,2": pink, "0,1,2": pink, "2,0,1": sky, "1,2,0": sky, "0,2,2": pale, "1,1,2": pale, "2,1,0": pale, "1,0,2": navy, "2,2,0": navy, "2,1,2": navy };
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) add(g, box, pick[[x, y, z]] ?? blue, [x - 1, y - 1, z - 1]);
    return g;
  }
  // ---------- the Finexa agent, modelled on the project's logo ----------
  function agent() {
    const g = new Group(), head = new Group(); g.add(head);
    const white = mat("#e9edf8", { roughness: .22 }), black = mat("#070b1c", { roughness: .12, clearcoat: 1 }), shade = mat("#1d3f96", { roughness: .28 });
    const green = mat("#4fae1c", { envMapIntensity: .7 }), eye = mat("#5ed60a", { emissive: "#6cf20c", emissiveIntensity: .75, envMapIntensity: .2, clearcoat: 0 });
    // A helmet panel: part of a sphere, reshaped so the skull is long and the jaw narrows to a chin.
    const form = (geometry) => {
      const p = geometry.attributes.position, v = new Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const low = Math.max(0, -v.y), front = Math.max(0, v.z);
        v.x *= .96 - .3 * low * low; v.z = v.z * 1.14 + front * low * .26; v.y *= v.y > 0 ? 1.02 : 1.2;
        p.setXYZ(i, v.x, v.y, v.z);
      }
      geometry.computeVertexNormals();
      return geometry;
    };
    // Angles in turns of pi: 0 at the front, positive towards the visible ear.
    const panel = (r, a0, a1, t0, t1, m) => {
      const outer = form(new SphereGeometry(r, 48, 28, Math.PI * (.5 + a0), Math.PI * (a1 - a0), Math.PI * t0, Math.PI * (t1 - t0)));
      return add(head, outer, m);
    };
    const both = (m) => { m.side = DoubleSide; return m; };
    both(white); both(shade);
    add(head, form(new SphereGeometry(1, 48, 32)), black);
    panel(1.1, -.47, .47, 0, .47, white);         // brow and dome
    panel(1.06, .4, 1.6, 0, .74, shade);          // back of the skull
    panel(1.09, -.38, .38, .62, .95, white);     // face plate and chin
    panel(1.05, .34, .62, .6, .84, shade); panel(1.05, -.62, -.34, .6, .84, shade); // cheeks

    const ridge = new CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const t = (i / 24 - .5) * Math.PI * .96; return new Vector3(Math.sin(t) * 1.075, .1 + .05 * Math.cos(t), Math.cos(t) * (Math.cos(t) > 0 ? 1.25 : 1.2)); }));
    add(head, new TubeGeometry(ridge, 60, .055, 10), white);

    // Eyes: slanted lights on the visor
    const shape = new Shape(); shape.moveTo(-.2, -.075); shape.lineTo(.1, -.045); shape.lineTo(.22, .1); shape.lineTo(-.1, .035); shape.closePath();
    const lid = new ExtrudeGeometry(shape, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), eyes = [];
    for (const s of [-1, 1]) {
      const e = new Group(), m = add(e, lid, eye); m.scale.x = s;
      const a = s * .44; e.position.set(Math.sin(a) * .97, -.17, Math.cos(a) * 1.14); e.rotation.y = a * .95; head.add(e); eyes.push(e);
    }

    // Ear dials
    for (const s of [-1, 1]) {
      const d = new Group(); d.position.set(s * .93, -.02, -.16); d.rotation.y = s * Math.PI / 2; head.add(d);
      add(d, new CylinderGeometry(.47, .52, .2, 48), white, [0, 0, .02], [Math.PI / 2]);
      add(d, new TorusGeometry(.42, .075, 16, 48), shade, [0, 0, .13]);
      add(d, new CylinderGeometry(.36, .36, .06, 40), black, [0, 0, .12], [Math.PI / 2]);
      for (let i = 0; i < 9; i++) { const a = Math.PI * (.1 + i * .15); add(d, new RoundedBoxGeometry(.05, .13, .05, 1, .012), i < 5 ? green : blue, [Math.cos(a) * .24, Math.sin(a) * .24, .17], [0, 0, a - Math.PI / 2]); }
    }

    // Neck and collar
    for (let i = 0; i < 3; i++) add(head, new TorusGeometry(.46 + i * .05, .09, 12, 40), black, [0, -1.02 - i * .13, -.22], [Math.PI / 2]);
    const collar = add(head, new TorusGeometry(.6, .14, 16, 56), white, [0, -1.4, -.22], [Math.PI / 2 + .12]); collar.scale.set(1, 1.1, 1);

    // Growth chart behind the ear, with its arrow
    const chart = new Group(); chart.position.set(.98, -.72, -.62); head.add(chart);
    add(chart, new RoundedBoxGeometry(.34, .12, 1.95, 3, .05), shade, [0, -.08, -.75]);
    const heights = [.34, .56, .78, 1.08, 1.42], bars = heights.map((h, i) => { const b = add(chart, new RoundedBoxGeometry(.2, 1, .27, 2, .03), green); b.position.z = -.02 - i * .36; return b; });
    const curve = new CatmullRomCurve3([[.12, .62, .3], [.12, .8, -.2], [.12, 1.12, -.75], [.12, 1.55, -1.25], [.12, 1.98, -1.62]].map((p) => new Vector3(...p)));
    add(chart, new TubeGeometry(curve, 40, .055, 12), green); add(chart, new SphereGeometry(.1, 20, 14), green, [.12, .62, .3]);
    const tip = add(chart, new ConeGeometry(.19, .4, 28), green, [.12, 2.1, -1.72]); tip.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), curve.getTangent(1));

    head.position.set(-.15, .2, .55);
    g.userData.tick = (time) => {
      const blink = time % 4.2, open = blink < .16 ? Math.abs(blink - .08) / .08 : 1;
      eyes.forEach((e) => { e.scale.y = Math.max(.08, open); });
      bars.forEach((b, i) => { const h = heights[i] * (1 + .07 * Math.sin(time * 1.6 - i * .7)); b.scale.y = h; b.position.y = h / 2 - .02; });
    };
    return g;
  }
  function padlock() {
    const g = new Group();
    add(g, new RoundedBoxGeometry(2.3, 1.8, .95, 5, .26), blue, [0, -.5, 0]);
    add(g, new TorusGeometry(.72, .17, 18, 48, Math.PI), steel, [0, .78, 0]);
    for (const x of [-.72, .72]) add(g, new CylinderGeometry(.17, .17, .55, 24), steel, [x, .55, 0]);
    add(g, new CylinderGeometry(.24, .24, .1, 32), navy, [0, -.36, .47], [Math.PI / 2]);
    add(g, new CapsuleGeometry(.09, .36, 6, 16), navy, [0, -.68, .47]);
    return g;
  }
  function steelFrame() {
    const g = new Group(), flange = (l) => new RoundedBoxGeometry(l, .05, .3, 2, .02), web = (l) => new RoundedBoxGeometry(l, .28, .05, 2, .02);
    const beam = (l, m, at, turn = [0, 0, 0]) => { const b = new Group(); add(b, flange(l), m, [0, .15, 0]); add(b, flange(l), m, [0, -.15, 0]); add(b, web(l), m); b.position.set(...at); b.rotation.set(...turn); g.add(b); };
    const W = 1.15, D = .8, up = [0, 0, Math.PI / 2];
    for (const x of [-W, W]) for (const z of [-D, D]) { beam(3.1, steel, [x, 0, z], up); add(g, new RoundedBoxGeometry(.62, .08, .62, 2, .03), navy, [x, -1.58, z]); }
    for (const [y, m] of [[1.4, blue], [.05, sky]]) { for (const z of [-D, D]) beam(2 * W, m, [0, y, z]); for (const x of [-W, W]) beam(2 * D, m, [x, y, 0], [0, Math.PI / 2, 0]); }
    beam(2 * D, pink, [0, 1.4, 0], [0, Math.PI / 2, 0]);
    return g;
  }
  function pages() {
    const g = new Group(), sheet = new RoundedBoxGeometry(2, 2.6, .07, 3, .035), line = new CapsuleGeometry(.05, 1, 4, 10), paper = mat("#f4f8f8", { roughness: .6, clearcoat: .1 });
    [0, 1, 2].forEach((i) => {
      const p = new Group();
      add(p, sheet, paper);
      // The middle lines repeat from page to page: the redundancy the papers study.
      [[.85, 1.1, navy], [.5, 1.35, blue], [.15, 1.35, pink], [-.2, .9, pink], [-.55, 1.35, blue], [-.9, .7, blue]].forEach(([y, w, m]) => {
        const l = add(p, line, m, [-.72 + w / 2, y, .05], [0, 0, Math.PI / 2]);
        l.scale.set(1, w / 1.1, .5);
      });
      p.position.set((i - 1) * .62, (i - 1) * -.16, (i - 1) * .62);
      g.add(p);
    });
    return g;
  }
  function heart() {
    const g = new Group(), colours = [mat("#b0506a"), mat("#c4543f"), mat("#d9694f"), mat("#a8323a")];
    fetch(new URL("assets/heart.bin", document.baseURI)).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((buf) => {
      const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
      const position = new BufferAttribute(new Int16Array(buf, 4 + n, head.v * 3), 3, true), index = new Uint16Array(buf, 4 + n + head.v * 6, head.f * 3);
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", position);
      geometry.setIndex(new BufferAttribute(index, 1));
      head.parts.forEach(([c, start, count]) => geometry.addGroup(start * 3, count * 3, c));
      geometry.computeVertexNormals();
      const m = new Mesh(geometry, colours);
      m.scale.setScalar(1.75);
      g.add(m); dirty = true;
    }).catch(() => {});
    return g;
  }
  // ---------- loss surfaces ----------
  const ballMat = mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: .35 });
  const ramp = ["#1a10b8", "#1457d0", "#4a86ee", "#a77be0", "#f062b0"].map((c) => new Color(c));
  const colourAt = (t, out) => { const u = Math.min(.9999, Math.max(0, t)) * 4, i = Math.floor(u); return out.copy(ramp[i]).lerp(ramp[i + 1], u - i); };
  const bump = (x, z, a, b, s) => Math.exp(-((x - a) ** 2 + (z - b) ** 2) / s);
  const landscape = (x, z) => .09 * (x * x + z * z) - 1.25 * bump(x, z, .95, .75, .75) - .75 * bump(x, z, -1.15, .1, .6) + .85 * bump(x, z, -.05, -.85, .5) + .5 * bump(x, z, 1.9, -.7, .6) + .06 * Math.sin(3 * x) * Math.cos(2.6 * z);
  const saddleLoss = (x, z) => .32 * (x * x - z * z);

  // Gradient descent with momentum on the function itself, using numerical gradients.
  function descend(f, x, z, { rate = .03, momentum = .86, steps = 130, limit = 2 } = {}) {
    const path = []; let vx = 0, vz = 0; const h = 1e-3;
    for (let i = 0; i < steps && Math.abs(x) <= limit && Math.abs(z) <= limit; i++) {
      path.push([x, f(x, z), z]);
      vx = momentum * vx - rate * (f(x + h, z) - f(x - h, z)) / (2 * h);
      vz = momentum * vz - rate * (f(x, z + h) - f(x, z - h)) / (2 * h);
      x += vx; z += vz;
    }
    return path;
  }

  function surface(f, { w, d, n = 64, starts, limit, options }) {
    const g = new Group(), pos = [], col = [], idx = [], grid = [], c = new Color(), nz = Math.round(n * d / w);
    const X = (i) => (i / n - .5) * w, Z = (j) => (j / nz - .5) * d, ys = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= n; i++) ys.push(f(X(i), Z(j)));
    const lo = Math.min(...ys), hi = Math.max(...ys), at = (i, j) => j * (n + 1) + i;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= n; i++) {
      const y = ys[at(i, j)]; pos.push(X(i), y, Z(j)); colourAt((y - lo) / (hi - lo), c); col.push(c.r, c.g, c.b);
      if (i < n && j < nz) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
      if (j % 4 === 0 && i < n) grid.push(X(i), y + .012, Z(j), X(i + 1), ys[at(i + 1, j)] + .012, Z(j));
      if (i % 4 === 0 && j < nz) grid.push(X(i), y + .012, Z(j), X(i), ys[at(i, j + 1)] + .012, Z(j + 1));
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    add(g, geo, mat("#ffffff", { vertexColors: true, side: DoubleSide, roughness: .55, clearcoat: .15, envMapIntensity: .35 }));
    const lines = new BufferGeometry(); lines.setAttribute("position", new BufferAttribute(new Float32Array(grid), 3));
    g.add(new LineSegments(lines, new LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: .3 })));
    const ball = add(g, new SphereGeometry(.13, 28, 20), ballMat), trail = new InstancedMesh(new SphereGeometry(.036, 10, 8), ballMat, 130), m = new Matrix4();
    trail.frustumCulled = false; g.add(trail);
    const paths = starts.map(([x, z]) => descend(f, x, z, { limit, ...options })), PACE = 26, REST = 1.6;
    const total = paths.reduce((s, p) => s + p.length / PACE + REST, 0);
    g.userData.tick = (time) => {
      let t = time % total, k = 0;
      while (t > paths[k].length / PACE + REST) { t -= paths[k].length / PACE + REST; k = (k + 1) % paths.length; }
      const p = paths[k], u = Math.min(t * PACE, p.length - 1), i = Math.floor(u), a = p[i], b = p[Math.min(i + 1, p.length - 1)], r = u - i;
      ball.position.set(a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r + .13, a[2] + (b[2] - a[2]) * r);
      trail.count = i;
      for (let q = 0; q < i; q++) trail.setMatrixAt(q, m.makeTranslation(p[q][0], p[q][1] + .04, p[q][2]));
      trail.instanceMatrix.needsUpdate = true;
    };
    return g;
  }
  const lossLandscape = () => surface(landscape, { w: 5.2, d: 3, n: 84, limit: 2.5, starts: [[-2.35, 1.3], [2.35, -.2], [-.3, -.7]] });
  const saddle = () => surface(saddleLoss, { w: 3.4, d: 3.4, n: 56, limit: 1.65, options: { rate: .05, momentum: .8, steps: 120 }, starts: [[1.5, .03], [-1.5, -.03]] });

  // ---------- a feed-forward network with signals moving through it ----------
  function network(sizes = [3, 5, 5, 2]) {
    const g = new Group(), node = new SphereGeometry(.2, 28, 20), wire = new CylinderGeometry(.018, .018, 1, 8), up = new Vector3(0, 1, 0), q = new Quaternion();
    const layerMat = [sky, blue, blue, pink], wireMat = mat("#a9b6ea", { roughness: .6, clearcoat: 0 });
    const layer = sizes.map((n, l) => Array.from({ length: n }, (_, i) => {
      const a = n > 3 ? i / n * Math.PI * 2 : 0; // wide layers form a ring, narrow ones a column
      return new Vector3((l - (sizes.length - 1) / 2) * 1.25, n > 3 ? Math.cos(a) * 1.02 : (i - (n - 1) / 2) * .85, n > 3 ? Math.sin(a) * 1.02 : 0);
    }));
    const edges = [];
    layer.forEach((nodes, l) => nodes.forEach((p) => {
      add(g, node, layerMat[l], p.toArray());
      layer[l + 1]?.forEach((to) => {
        const dir = to.clone().sub(p), w = add(g, wire, wireMat, p.clone().add(to).multiplyScalar(.5).toArray());
        w.scale.y = dir.length(); w.quaternion.copy(q.setFromUnitVectors(up, dir.normalize())); edges.push([l, p, to]);
      });
    }));
    const pulses = Array.from({ length: 9 }, (_, i) => ({ mesh: add(g, new SphereGeometry(.065, 14, 10), pink), i }));
    g.userData.tick = (time) => pulses.forEach(({ mesh, i }) => { // each pulse crosses one layer at a time
      const t = time * .55, stage = Math.floor(t) % (sizes.length - 1), options = edges.filter((e) => e[0] === stage);
      const [, a, b] = options[(i * 7 + Math.floor(t) * 5) % options.length], u = t % 1;
      mesh.position.lerpVectors(a, b, u * u * (3 - 2 * u));
    });
    return g;
  }

  // ---------- a 3x3 kernel sliding over an input and writing its output ----------
  function convolution() {
    const g = new Group(), cell = new RoundedBoxGeometry(.44, .16, .44, 2, .05), IN = 6, OUT = 4;
    for (let i = 0; i < IN * IN; i++) add(g, cell, [blue, navy, sky, blue, navy][(i * 7 + (i >> 2)) % 5], [(i % IN - 2.5) * .48, -.85, (Math.floor(i / IN) - 2.5) * .48]);
    const out = Array.from({ length: OUT * OUT }, (_, i) => add(g, cell, pale, [(i % OUT - 1.5) * .48, 1.05, (Math.floor(i / OUT) - 1.5) * .48]));
    const kernel = new Group(), rod = new CylinderGeometry(.022, .022, 1, 8), glass = mat("#ee86c0", { transparent: true, opacity: .62 });
    add(kernel, new RoundedBoxGeometry(1.46, .2, 1.46, 3, .07), glass, [0, -.68, 0]);
    g.add(kernel);
    const beams = [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]].map(([x, z]) => ({ x, z, mesh: add(g, rod, pink) })), a = new Vector3(), b = new Vector3(), up = new Vector3(0, 1, 0);
    g.userData.tick = (time) => {
      const t = time * 1.5 % (OUT * OUT), s = Math.floor(t), e = Math.min(1, (t - s) * 3), k = e * e * (3 - 2 * e), prev = (s + 15) % 16;
      const spot = (i) => [(i % OUT - 1.5) * .48, (Math.floor(i / OUT) - 1.5) * .48], [x0, z0] = spot(prev), [x1, z1] = spot(s), x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k;
      kernel.position.set(x, 0, z);
      beams.forEach(({ x: dx, z: dz, mesh }) => { a.set(x + dx, -.6, z + dz); b.set(x, 1, z); mesh.position.lerpVectors(a, b, .5); mesh.scale.y = a.distanceTo(b); mesh.quaternion.setFromUnitVectors(up, b.sub(a).normalize()); });
      out.forEach((o, i) => { o.material = i <= s ? (i === s ? pink : sky) : pale; });
    };
    return g;
  }

  function hero() {
    const g = new Group(), place = (o, x, y, z, s, spin) => { const h = new Group(); h.add(o); h.position.set(x, y, z); h.scale.setScalar(s); h.userData = { y, spin, phase: x * 1.7 + y, tick: o.userData.tick }; g.add(h); return h; };
    place(network(), -2.45, 2.45, 0, .6, .2).rotation.set(.25, .5, .1);
    place(tensor(), 2.6, 2.4, 0, .48, -.22).rotation.set(.45, .6, 0);
    place(lossLandscape(), 0, -2.42, 0, 1.0, 0).rotation.set(.5, -.32, 0);
    return g;
  }

  // ---------- one small scene per stage ----------
  const build = { hero: [hero, 14.6, 0, 0], network: [network, 8.4, .2, -.5], conv: [convolution, 8.2, .5, .6], saddle: [saddle, 8.6, .55, .7], agent: [agent, 8.5, .1, -.98], lock: [padlock, 7, .16, -.5], steel: [steelFrame, 7.6, .3, -.55], heart: [heart, 7, .1, .35], pages: [pages, 7.4, .12, -.5] };
  const views = stages.map((el) => {
    const [make, distance, tilt, turn] = build[el.dataset.scene];
    const scene = new Scene(), camera = new PerspectiveCamera(32, 1, .1, 50), object = make(), pivot = new Group();
    scene.environment = env; scene.environmentIntensity = .75;
    const key = new DirectionalLight("#ffffff", 2.1); key.position.set(3, 5, 6); scene.add(key);
    pivot.add(object); scene.add(pivot);
    camera.position.z = distance;
    const v = { el, scene, camera, object, pivot, tilt, turn, spin: 0, velocity: 0, isHero: el.dataset.scene === "hero" };
    if (!v.isHero) drag(v);
    return v;
  });

  function drag(v) {
    let x = null;
    v.el.addEventListener("pointerdown", (e) => { x = e.clientX; v.el.setPointerCapture(e.pointerId); });
    v.el.addEventListener("pointermove", (e) => { if (x === null) return; v.velocity = (e.clientX - x) * .012; v.spin += v.velocity; x = e.clientX; dirty = true; });
    for (const t of ["pointerup", "pointercancel"]) v.el.addEventListener(t, () => { x = null; });
    v.held = () => x !== null;
  }

  // ---------- drawing ----------
  let dirty = true, px = 0, py = 0, tx = 0, ty = 0, W = 0, H = 0, PAD = 0, level = 0, before = 0, time = 2.4, scrolled = -1;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });
  function resize() {
    const w = document.documentElement.clientWidth, h = probe.offsetHeight || innerHeight;
    dirty = true;
    if (w === W && h === H) return;
    W = w; H = h; PAD = Math.round(H * .15); // drawn beyond both edges, so fast scrolling shows no gaps
    renderer.setPixelRatio(level ? 1 : Math.min(devicePixelRatio, W < 700 ? 1.75 : 2));
    renderer.setSize(W, H + 2 * PAD);
  }
  addEventListener("resize", resize);
  still.addEventListener("change", () => { dirty = true; });
  resize();

  // Slow devices: first draw at a lower resolution, then stop the animation and redraw only on scroll or drag.
  let frames = 0, spent = 0;
  const paused = () => still.matches || level === 2;
  function pace(ms) {
    if (level === 2 || document.hidden || ms > 1000) return;
    frames++; spent += ms;
    if (frames < 45 && spent < 4000) return;
    if (frames > 8 && spent / frames > 45) { level++; if (level === 1) { renderer.setPixelRatio(1); dirty = true; } }
    frames = 0; spent = 0;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    pace(now - before);
    const dt = Math.min((now - before) / 1000, .05); before = now;
    if (paused() && !dirty && scrolled === scrollY) return;
    dirty = false; scrolled = scrollY;
    if (!paused()) { time += dt; px += (tx - px) * .06; py += (ty - py) * .06; }
    canvas.style.transform = `translateY(${scrollY - PAD}px)`; // scrolls with the page, so objects stay glued to the text
    renderer.setScissor(0, 0, W, H + 2 * PAD); renderer.setClearColor(0, 0); renderer.clear();
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < -PAD || r.top > H + PAD || !r.width) continue;
      v.camera.aspect = r.width / r.height; v.camera.updateProjectionMatrix();
      if (v.isHero) {
        v.pivot.rotation.set(py * .3, px * .45, 0);
        for (const o of v.object.children) {
          const { y, spin, phase } = o.userData;
          if (spin) o.position.y = y + Math.sin(time * .7 + phase) * .1;
          o.userData.tick?.(time);
          if (!paused() && spin) { o.rotation.y += spin * dt; o.rotation.x += spin * .35 * dt; }
        }
      } else {
        v.object.userData.tick?.(time);
        if (!paused() && !v.held()) { v.spin += v.velocity; v.velocity *= .94; }
        v.pivot.rotation.set(v.tilt + py * .25, v.turn + v.spin + Math.sin(time * .6) * .32 + px * .5, 0);
      }
      const y = H + PAD - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene, v.camera);
    }
  }
  requestAnimationFrame(frame);
}
