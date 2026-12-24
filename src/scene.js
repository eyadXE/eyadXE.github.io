// 3D objects behind the page content. One WebGL canvas draws every .stage element that is on screen.
// Build: npx rolldown src/scene.js --file scene.js --format iife --minify   (needs three@0.186)
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CapsuleGeometry, CylinderGeometry, DirectionalLight, Group,
  Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, WebGLRenderer,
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
  document.body.prepend(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  const env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;

  const mat = (color, o = {}) => new MeshPhysicalMaterial({ color, roughness: .32, metalness: 0, clearcoat: .7, clearcoatRoughness: .25, ...o });
  const teal = mat("#0c8a8f"), deep = mat("#0d4a55"), pale = mat("#d3e6e6"), orange = mat("#e5673a"), sand = mat("#f0c9a4");
  const steel = mat("#c9d4d8", { metalness: .9, roughness: .22 }), gold = mat("#eda74e", { metalness: .55, roughness: .3 });
  const add = (parent, geometry, material, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // ---------- objects ----------
  function tensor() {
    const g = new Group(), box = new RoundedBoxGeometry(.9, .9, .9, 3, .13), pick = { "2,2,2": orange, "0,1,2": orange, "2,0,1": sand, "1,2,0": sand, "0,2,2": pale, "1,1,2": pale, "2,1,0": pale, "1,0,2": deep, "2,2,0": deep, "2,1,2": deep };
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) add(g, box, pick[[x, y, z]] ?? teal, [x - 1, y - 1, z - 1]);
    return g;
  }
  function layers() {
    const g = new Group(), plate = new RoundedBoxGeometry(2.6, .26, 2.6, 4, .12);
    [deep, teal, pale, orange].forEach((m, i) => add(g, plate, m, [0, (i - 1.5) * .62, 0], [0, i * .16, 0]));
    return g;
  }
  function coins() {
    const g = new Group(), disc = new CylinderGeometry(.62, .62, .17, 48), rim = new TorusGeometry(.6, .05, 10, 48), face = new TorusGeometry(.36, .035, 8, 40);
    [[-1.4, 3], [0, 6], [1.4, 9]].forEach(([x, n]) => {
      for (let i = 0; i < n; i++) {
        const c = new Group();
        add(c, disc, gold); add(c, rim, gold, [0, .06, 0], [Math.PI / 2]); add(c, rim, gold, [0, -.06, 0], [Math.PI / 2]);
        if (i === n - 1) add(c, face, orange, [0, .09, 0], [Math.PI / 2]);
        c.position.set(x + Math.sin(i * 2.3) * .035, i * .235 - 1, Math.cos(i * 1.7) * .035);
        g.add(c);
      }
    });
    return g;
  }
  function padlock() {
    const g = new Group();
    add(g, new RoundedBoxGeometry(2.3, 1.8, .95, 5, .26), teal, [0, -.5, 0]);
    add(g, new TorusGeometry(.72, .17, 18, 48, Math.PI), steel, [0, .78, 0]);
    for (const x of [-.72, .72]) add(g, new CylinderGeometry(.17, .17, .55, 24), steel, [x, .55, 0]);
    add(g, new CylinderGeometry(.24, .24, .1, 32), deep, [0, -.36, .47], [Math.PI / 2]);
    add(g, new CapsuleGeometry(.09, .36, 6, 16), deep, [0, -.68, .47]);
    return g;
  }
  function pages() {
    const g = new Group(), sheet = new RoundedBoxGeometry(2, 2.6, .07, 3, .035), line = new CapsuleGeometry(.05, 1, 4, 10), paper = mat("#f4f8f8", { roughness: .6, clearcoat: .1 });
    [0, 1, 2].forEach((i) => {
      const p = new Group();
      add(p, sheet, paper);
      // The middle lines repeat from page to page: the redundancy the papers study.
      [[.85, 1.1, deep], [.5, 1.35, teal], [.15, 1.35, orange], [-.2, .9, orange], [-.55, 1.35, teal], [-.9, .7, teal]].forEach(([y, w, m]) => {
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
  function hero() {
    const g = new Group(), place = (o, x, y, z, s, spin) => { o.position.set(x, y, z); o.scale.setScalar(s); o.userData = { y, spin, phase: x * 1.7 + y }; g.add(o); return o; };
    place(tensor(), -2.35, 2.25, 0, .52, .22).rotation.set(.45, .6, 0);
    place(layers(), 2.3, -2.2, .2, .62, -.2).rotation.set(.5, .4, .12);
    const ring = new Group(); add(ring, new TorusGeometry(1, .34, 28, 72), orange);
    place(ring, 2.55, 2.35, -.4, .7, .3).rotation.set(.9, .5, 0);
    const ball = new Group(); add(ball, new SphereGeometry(1, 48, 32), pale);
    place(ball, -2.5, -2.3, .3, .62, 0);
    const pill = new Group(); add(pill, new CapsuleGeometry(.36, .9, 10, 28), deep);
    place(pill, -2.95, -.3, 0, .6, .35).rotation.set(.4, 0, .8);
    return g;
  }

  // ---------- one small scene per stage ----------
  const build = { hero: [hero, 13.8, 0, 0], coins: [coins, 8.2, .42, -.5], lock: [padlock, 7, .16, -.5], heart: [heart, 7, .1, .35], pages: [pages, 7.4, .12, -.5] };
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
  let dirty = true, px = 0, py = 0, tx = 0, ty = 0, W = 0, H = 0, before = 0, time = 0, scrolled = -1;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });
  function resize() {
    W = document.documentElement.clientWidth; H = innerHeight;
    renderer.setSize(W, H); dirty = true;
  }
  addEventListener("resize", resize);
  still.addEventListener("change", () => { dirty = true; });
  resize();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - before) / 1000, .05); before = now;
    if (still.matches && !dirty && scrolled === scrollY) return;
    dirty = false; scrolled = scrollY;
    if (!still.matches) { time += dt; px += (tx - px) * .06; py += (ty - py) * .06; }
    canvas.style.transform = `translateY(${scrollY}px)`; // scrolls with the page, so objects stay glued to the text
    renderer.setScissor(0, 0, W, H); renderer.setClearColor(0, 0); renderer.clear();
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || !r.width) continue;
      v.camera.aspect = r.width / r.height; v.camera.updateProjectionMatrix();
      if (v.isHero) {
        v.pivot.rotation.set(py * .3, px * .45, 0);
        for (const o of v.object.children) {
          const { y, spin, phase } = o.userData;
          o.position.y = y + Math.sin(time * .7 + phase) * .1;
          if (!still.matches) { o.rotation.y += spin * dt; o.rotation.x += spin * .35 * dt; }
        }
      } else {
        if (!still.matches && !v.held()) { v.spin += v.velocity; v.velocity *= .94; }
        v.pivot.rotation.set(v.tilt + py * .25, v.turn + v.spin + Math.sin(time * .6) * .32 + px * .5, 0);
      }
      const y = H - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene, v.camera);
    }
  }
  requestAnimationFrame(frame);
}
