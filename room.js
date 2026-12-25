// The shop, shot twice. `both` is in every print, `one` only in Take 1, `two` only in Take 2.
// x: left -5.5 to right 5.5.  z: back wall -4.5 to shop front 4.5.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { floorboards, wallpaper, plaster, wood, cloth, metal, card, missingCard, rnd, span, pick, reseed, fbm } from './textures.js';

export const H = 3.1;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (t, o = {}) => new THREE.MeshStandardMaterial({ ...t, bumpScale: 2, roughness: .8, ...o });

export function buildRoom(scene) {
  reseed(4242);
  const both = new THREE.Group(), one = new THREE.Group(), two = new THREE.Group(); scene.add(both, one, two);
  const M = {
    floor: std(floorboards([3, 3]), { roughness: .62, bumpScale: 4 }),
    paper: std(wallpaper([3, 1], [.66, .72, .5, .5, .2, .16]), { roughness: .92 }),
    paperSide: std(wallpaper([2.4, 1], [.66, .72, .5, .5, .2, .16]), { roughness: .92 }),
    plaster: std(plaster([3, 3]), { roughness: .95, bumpScale: 3 }),
    grey: std(plaster([2, 1.4], [.78, .84, .78]), { roughness: .95, bumpScale: 3 }),
    dark: std(wood([1, 2], [.36, .23, .16]), { roughness: .55 }),
    oak: std(wood([1, 1], [.56, .38, .24]), { roughness: .6 }),
    pale: std(wood([1, 1], [.72, .6, .44]), { roughness: .8 }),
    metal: std(metal([1, 1]), { metalness: .65, roughness: .5 }),
    brass: std(metal([1, 1], [.78, .62, .3]), { metalness: .85, roughness: .34 }),
    cloth: std(cloth([2, 2], [.5, .16, .15]), { roughness: 1, side: THREE.DoubleSide }),
    snow: std(plaster([2, 2], [.95, 1, 1.05]), { roughness: 1, color: 0xdfeaf2 }),
    black: std({}, { color: 0x0b0a0a, roughness: .4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfd2cc, transparent: true, opacity: .16, roughness: .05, side: THREE.DoubleSide, depthWrite: false }),
    junk: std({ bumpMap: wood([1, 1]).bumpMap }, { vertexColors: true, roughness: .55, bumpScale: .6 }),
    junkMetal: std({ bumpMap: metal([1, 1]).bumpMap }, { vertexColors: true, roughness: .35, metalness: .7, bumpScale: .8 }),
    junkGlass: new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: .45, roughness: .06, depthWrite: false }),
  };
  const mesh = (g, m, x, y, z, p = both, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p, r = .008) => mesh(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const cyl = (a, b, h, m, x, y, z, p, s = 24) => mesh(new THREE.CylinderGeometry(a, b, h, s), m, x, y, z, p);
  const cols = { both: [], one: [], two: [] };
  // tall: blocks the view as well as the way. ghost: the puppet goes straight over it
  const solid = (k, x0, x1, z0, z1, tall = true, ghost = false) => { const c = { x0, x1, z0, z1, tall, ghost }; cols[k].push(c); return c; };

  /* ---------- shell ---------- */
  const fl = mesh(new THREE.PlaneGeometry(15, 9.2), M.floor, -1.8, 0, 0, both, false); fl.rotation.x = -Math.PI / 2;
  const ce = mesh(new THREE.PlaneGeometry(15, 9.2), M.plaster, -1.8, H, 0, both, false); ce.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) box(11, .14, .11, M.dark, 0, H - .07, -3.9 + i * 1.55, both);
  const wallB = (x0, x1, y0, y1, p) => { const w = x1 - x0, g = new THREE.PlaneGeometry(w, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (x0 + 5.5 + uv.getX(i) * w) / 11, (y0 + uv.getY(i) * (y1 - y0)) / H); mesh(g, M.paper, (x0 + x1) / 2, (y0 + y1) / 2, -4.5, p, false); };
  wallB(-5.5, 2.95, 0, H, both); wallB(3.85, 5.5, 0, H, both); wallB(2.95, 3.85, 2.14, H, both); wallB(2.95, 3.85, 0, 2.14, one);
  const right = mesh(new THREE.PlaneGeometry(9, H), M.paperSide, 5.5, H / 2, 0, both, false); right.rotation.y = -Math.PI / 2;
  // left wall with the workshop doorway cut out, z -2.65 to -1.7
  const wallL = (z0, z1, y0, y1) => { const w = z1 - z0; for (const s of [1, -1]) { const g = new THREE.PlaneGeometry(w, y1 - y0); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (z0 + uv.getX(i) * w) / 9, (y0 + uv.getY(i) * (y1 - y0)) / H); const m = mesh(g, s > 0 ? M.paperSide : M.grey, s > 0 ? -5.5 : -5.64, (y0 + y1) / 2, (z0 + z1) / 2, both, true); m.rotation.y = s * Math.PI / 2; } };
  wallL(-4.5, -2.65, 0, H); wallL(-1.7, 4.5, 0, H); wallL(-2.65, -1.7, 2.1, H);
  box(.2, 2.14, .1, M.dark, -5.57, 1.07, -2.69); box(.2, 2.14, .1, M.dark, -5.57, 1.07, -1.66); box(.22, .1, 1.14, M.dark, -5.57, 2.14, -2.175);
  // skirting, picture rail and wainscot
  for (const [w, x, z, r, q] of [[8.35, -1.325, -4.47, 0], [1.55, 4.725, -4.47, 0], [1.1, 3.4, -4.47, 0, 1], [9, 5.47, 0, 1], [1.85, -5.47, -3.57, 1], [6.2, -5.47, 1.4, 1]]) for (const [h, y, d] of [[.16, .08, .04], [.05, 1.02, .05], [.05, 2.4, .035]]) box(r ? d : w, h, r ? w : d, M.dark, x, y, z, q && y < 2.2 ? one : both, 0);
  for (let i = 0; i < 22; i++) box(.44, .82, .02, M.dark, -5.25 + i * .5, .58, -4.485, i === 16 || i === 17 || i === 18 ? one : both, 0);
  solid('both', -5.7, 5.7, -4.9, -4.42); solid('both', 5.42, 5.9, -4.5, 4.5);
  solid('both', -5.7, -5.42, -4.5, -2.6); solid('both', -5.7, -5.42, -1.75, 4.5);
  solid('both', -5.7, 5.7, 4.42, 4.9);

  /* ---------- shop front ---------- */
  box(11, .62, .16, M.dark, 0, .31, 4.5); box(11, .5, .16, M.dark, 0, 2.86, 4.5);
  for (const x of [-5.4, -3.4, -1.55, -.45, 1.6, 3.5, 5.4]) box(.1, 2, .14, M.dark, x, 1.62, 4.5);
  mesh(new THREE.PlaneGeometry(11, 2), M.glass, 0, 1.6, 4.5, both, false);
  const sign = card(1024, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#d9c98f'; x.textAlign = 'center'; x.font = '700 96px "Stardos Stencil", serif'; x.fillText('PELL & DAUGHTER', w / 2, 110, 960); x.font = '700 60px "Stardos Stencil", serif'; x.fillText('MENDING · ODDMENTS', w / 2, 200, 900); });
  const sg = mesh(new THREE.PlaneGeometry(2.6, .65), new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: .6, side: THREE.BackSide }), 3.5, 1.95, 4.49, both, false);
  sg.castShadow = false;
  // the front door leads to a card, because nobody shot what is outside
  const door = box(1, 2.12, .07, M.oak, -1, 1.06, 4.47); box(.62, .8, .08, M.black, -1, 1.5, 4.46);
  box(.62, .56, .085, M.dark, -1, .55, 4.46); cyl(.03, .03, .1, M.brass, -.6, 1.05, 4.4).rotation.x = Math.PI / 2;
  const miss = missingCard('SCENE', 'MISSING', '');
  mesh(new THREE.PlaneGeometry(.54, .72), new THREE.MeshStandardMaterial({ map: miss, emissiveMap: miss, emissive: 0xffffff, emissiveIntensity: .28 }), -1, 1.5, 4.415, both, false).rotation.y = Math.PI;
  const out = mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: missingCard('SCENE', 'MISSING', 'EXTERIOR. SNOW. NIGHT.'), color: 0x44544e }), 0, 2, 9.5, one, false); out.rotation.y = Math.PI;
  const night = mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshBasicMaterial({ map: card(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1420'); g.addColorStop(.62, '#2b4a63'); g.addColorStop(.7, '#5d7f96'); g.addColorStop(1, '#8aa8b8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#101c28'; let X = 0; while (X < w) { const bw = span(50, 130), bh = span(90, 210); x.fillRect(X, h * .7 - bh, bw, bh); x.beginPath(); x.moveTo(X - 6, h * .7 - bh); x.lineTo(X + bw / 2, h * .7 - bh - span(20, 60)); x.lineTo(X + bw + 6, h * .7 - bh); x.fill(); X += bw + span(0, 14); }
    x.fillStyle = '#e3c46b'; for (let i = 0; i < 7; i++) x.fillRect(rnd() * w, h * .5 + rnd() * 50, 7, 10); }) }), 0, 2.4, 11, two, false); night.rotation.y = Math.PI;

  /* ---------- junk ---------- */
  const palette = [[.55, .2, .16], [.2, .32, .3], [.62, .52, .3], [.3, .2, .13], [.18, .22, .32], [.68, .64, .54], [.4, .38, .33], [.45, .3, .16], [.24, .3, .2]];
  const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const lathe = (pts, s = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s);
  const rb = (w, h, d, r = .01) => new RoundedBoxGeometry(w, h, d, 2, r);
  // each returns [[geometry, colour, kind], ...] standing on y = 0
  const kinds = [
    () => { const w = span(.18, .34), h = span(.12, .2), c = pick(palette), o = [[rb(w, h, .13, .02).translate(0, h / 2, 0), c, 0]]; o.push([new THREE.CylinderGeometry(h * .3, h * .3, .012, 20).rotateX(1.57).translate(-w * .2, h * .52, .07), [.75, .7, .55], 0]); for (let i = 0; i < 2; i++) o.push([new THREE.CylinderGeometry(.013, .013, .025, 12).rotateX(1.57).translate(w * (.12 + i * .2), h * .3, .072), [.8, .75, .6], 1]); o.push([rb(w * .4, h * .3, .01, .003).translate(w * .22, h * .68, .066), [.12, .1, .08], 0]); return o; }, // radio
    () => { let y = 0; const o = []; for (let i = 0, n = 2 + rnd() * 4; i < n; i++) { const h = span(.022, .05), g = rb(span(.16, .24), h, span(.12, .16), .004); g.rotateY(span(-.3, .3)); g.translate(0, y + h / 2, 0); o.push([g, pick(palette), 0]); y += h; } return o; }, // stack of books
    () => { const h = span(.13, .26), r = span(.04, .065), c = pick([[.5, .62, .5], [.6, .4, .2], [.55, .6, .62]]); return [[lathe([[0, 0], [r, 0], [r, h * .72], [r * .55, h * .86], [r * .55, h]]), c, 2], [new THREE.CylinderGeometry(r * .62, r * .62, .025, 16).translate(0, h, 0), pick(palette), 1], [new THREE.CylinderGeometry(r * .9, r * .9, h * span(.2, .55), 14).translate(0, h * .22, 0), pick(palette), 0]]; }, // jar
    () => { const r = span(.07, .1); return [[new THREE.CylinderGeometry(r, r, .06, 28).rotateX(1.57).translate(0, r + .02, 0), [.62, .5, .25], 1], [new THREE.CylinderGeometry(r * .84, r * .84, .064, 28).rotateX(1.57).translate(0, r + .02, 0), [.85, .82, .7], 0], [rb(.006, r * .7, .004, .001).translate(0, r * 1.35 + .02, .035), [.05, .05, .05], 0], [rb(r * .5, .006, .004, .001).translate(r * .22, r + .02, .035), [.05, .05, .05], 0], [new THREE.SphereGeometry(.028, 12, 8, 0, 6.3, 0, 1.57).translate(-r * .5, r * 1.85, 0), [.7, .55, .28], 1], [new THREE.SphereGeometry(.028, 12, 8, 0, 6.3, 0, 1.57).translate(r * .5, r * 1.85, 0), [.7, .55, .28], 1]]; }, // alarm clock
    () => { const r = span(.09, .13); return [[new THREE.SphereGeometry(r, 26, 18).translate(0, r + .09, 0), [.24, .4, .42], 0], [new THREE.TorusGeometry(r * 1.12, .007, 6, 30, 3.6).rotateZ(-1.3).translate(0, r + .09, 0), [.7, .55, .28], 1], [lathe([[0, 0], [.07, 0], [.06, .02], [.014, .03], [.014, .09]]), [.35, .22, .13], 0]]; }, // globe
    () => { const h = span(.2, .32), a = h * .24; return [[lathe([[0, 0], [a, 0], [a * .8, h * .06], [a * .3, h * .14], [a * .75, h * .4], [a * .9, h * .55], [a * .4, h * .8], [a * .5, h], [a * .42, h], [a * .3, h * .8]], 22), pick(palette), 0]]; }, // vase
    () => { const w = span(.15, .3), h = span(.1, .22), d = span(.14, .22); return [[rb(w, h, d, .006).translate(0, h / 2, 0), pick([[.42, .33, .22], [.5, .42, .3], [.26, .2, .15]]), 0], [rb(w * 1.03, .022, d * 1.03, .004).translate(0, h, 0), [.36, .27, .18], 0]]; }, // box
    () => { const h = span(.28, .4); return [[lathe([[0, 0], [.07, 0], [.06, .02], [.015, .04], [.018, h * .55]]), [.6, .46, .24], 1], [lathe([[.12, 0], [.07, h * .42]]).translate(0, h * .52, 0), pick([[.6, .5, .34], [.4, .18, .15], [.3, .38, .32]]), 0]]; }, // lamp
    () => { const c = pick(palette); return [[rb(.17, .1, .07, .012).translate(0, .06, 0), [.09, .09, .09], 0], [new THREE.CylinderGeometry(.036, .04, .06, 22).rotateX(1.57).translate(0, .06, .06), [.5, .5, .5], 1], [new THREE.CylinderGeometry(.028, .028, .004, 22).rotateX(1.57).translate(0, .06, .092), [.1, .14, .2], 2], [rb(.06, .022, .05, .004).translate(0, .12, 0), c, 1]]; }, // camera
    () => { const c = pick([[.72, .62, .5], [.8, .72, .62]]), k = pick(palette); return [[lathe([[0, .0], [.075, 0], [.05, .13], [.02, .15]]), k, 0], [new THREE.SphereGeometry(.05, 18, 14).translate(0, .195, 0), c, 0], [new THREE.SphereGeometry(.054, 18, 10, 0, 6.3, 0, 1.3).translate(0, .2, -.006), [.16, .09, .06], 0], [new THREE.SphereGeometry(.007, 8, 6).translate(-.018, .2, .046), [.02, .02, .02], 2], [new THREE.SphereGeometry(.007, 8, 6).translate(.018, .2, .046), [.02, .02, .02], 2]]; }, // doll
    () => { const n = 4 + Math.floor(rnd() * 5), o = []; let x = -n * .019; for (let i = 0; i < n; i++) { const w = span(.025, .05), h = span(.17, .25), g = rb(w, h, .15, .004); g.rotateZ(i === n - 1 ? -.22 : 0); g.translate(x + w / 2, h / 2, 0); o.push([g, pick(palette), 0]); x += w; } return o; }, // row of books
    () => [[lathe([[0, 0], [.09, 0], [.095, .11], [.09, .11], [.085, .012], [0, .012]]), [.5, .52, .5], 1], [new THREE.TorusGeometry(.085, .006, 6, 24, 3.14).translate(0, .11, 0), [.4, .4, .38], 1]], // pot
  ];
  const junk = (parent, spots) => {
    const L = [[], [], []];
    for (const [x, y, z, ry, tip = 0, only] of spots) for (const [g, c, k] of (only != null ? kinds[only] : pick(kinds))()) {
      const t = tint(g, c); if (tip) t.rotateZ(tip).translate(0, .06, 0); t.rotateY(ry); t.translate(x, y, z); for (const n of Object.keys(t.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) t.deleteAttribute(n); L[k].push(t);
    }
    [M.junk, M.junkMetal, M.junkGlass].forEach((m, i) => { if (L[i].length) mesh(mergeGeometries(L[i]), m, 0, 0, 0, parent, i < 2); });
  };

  /* ---------- the two long shelves ---------- */
  const SH = { len: 4.1, z: -.85, hs: [.12, .6, 1.08, 1.56, 2.02] };
  const shelf = (parent, lx = 0, full = true) => {
    const g = new THREE.Group(); g.position.set(lx, 0, SH.z); parent.add(g);
    for (const z of [-SH.len / 2, -SH.len / 6, SH.len / 6, SH.len / 2]) for (const x of [-.22, .22]) box(.05, 2.12, .05, M.dark, x, 1.06, z, g, .004);
    for (const y of SH.hs) box(.5, .03, SH.len, M.oak, 0, y, 0, g, .004);
    box(.012, 2, SH.len, M.dark, 0, 1.04, 0, g, 0);
    if (full) { const s = []; for (const y of SH.hs.slice(0, 5)) for (const side of [-1, 1]) for (let z = -SH.len / 2 + .2; z < SH.len / 2 - .15; z += span(.24, .36)) if (rnd() > .08) s.push([side * .125, y + .015, z, side * 1.57 + span(-.25, .25)]); junk(g, s); }
    return g;
  };
  shelf(both, -2.6); solid('both', -2.88, -2.32, -2.93, 1.23);
  shelf(one, .3); solid('one', .02, .58, -2.93, 1.23);
  { // Take 2: it has gone over and is propped against the other one
    const g = new THREE.Group(); g.position.set(.5, 0, 0); g.rotation.z = .92; two.add(g); const s = shelf(g, -.24, false); s.position.y = .02;
    const sp = []; for (let i = 0; i < 34; i++) sp.push([span(-2.1, -.1), .0, span(-2.7, 1), rnd() * 6, pick([0, 1.57, -1.57, 1.2])]); junk(two, sp);
    solid('two', -2.32, .6, -2.93, 1.23);
  }

  /* ---------- wall cabinets ---------- */
  const cabinet = (x, z, w, ry, seedY = 5) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; both.add(g);
    box(w, .8, .42, M.dark, 0, .4, 0, g); box(w + .06, .04, .48, M.oak, 0, .82, 0, g);
    for (let i = 0; i < Math.round(w / .5); i++) { const dx = -w / 2 + (i + .5) * w / Math.round(w / .5); for (const y of [.22, .58]) { box(w / Math.round(w / .5) - .05, .3, .02, M.oak, dx, y, .215, g); mesh(new THREE.SphereGeometry(.018, 12, 8), M.brass, dx, y, .235, g); } }
    for (const y of [1.25, 1.65, 2.05]) box(w, .025, .26, M.oak, 0, y, -.08, g, .003);
    for (const s of [-1, 1]) box(.03, 1.3, .26, M.dark, s * w / 2, 1.45, -.08, g, .003);
    const s = []; for (const y of [.84, 1.265, 1.665, 2.065]) for (let q = -w / 2 + .16; q < w / 2 - .12; q += span(.24, .4)) s.push([q, y, y < 1 ? .04 : -.07, span(-.3, .3)]); junk(g, s);
  };
  cabinet(5.24, -2.6, 2.8, -Math.PI / 2); solid('both', 4.98, 5.5, -4.05, -1.15);
  cabinet(5.24, .1, 1.6, -Math.PI / 2); solid('both', 4.98, 5.5, -.75, .95);
  cabinet(-5.24, .75, 3.4, Math.PI / 2); solid('both', -5.5, -4.98, -1, 2.5);

  /* ---------- counter, television and tape deck ---------- */
  box(2.7, .96, .62, M.dark, 3.75, .48, 1.95); box(2.84, .05, .74, M.oak, 3.75, .985, 1.95);
  for (let i = 0; i < 5; i++) box(.46, .7, .02, M.oak, 2.7 + i * .525, .5, 2.265);
  solid('both', 2.34, 5.5, 1.58, 2.34, false); // low: you can see over it
  const tvg = new THREE.Group(); tvg.position.set(4.35, 1.01, 1.93); tvg.rotation.y = -.28; both.add(tvg);
  box(.6, .47, .4, M.oak, 0, .235, 0, tvg, .02); box(.44, .37, .03, M.black, -.06, .25, .2, tvg, .03);
  for (let i = 0; i < 2; i++) cyl(.024, .024, .03, M.brass, .235, .36 - i * .09, .21, tvg).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) box(.075, .006, .01, M.black, .235, .17 - i * .018, .202, tvg, 0);
  for (const s of [-1, 1]) { const a = cyl(.004, .004, .6, M.metal, s * .13, .72, -.05, tvg, 6); a.rotation.z = -s * .5; }
  const tvTex = card(512, 420, x => { x.fillStyle = '#0a0d0c'; x.fillRect(0, 0, 512, 420); });
  const sgm = new THREE.SphereGeometry(1, 32, 24, -.24, .48, 1.57 - .2, .4), scr = mesh(sgm, new THREE.MeshBasicMaterial({ map: tvTex }), -.06, .25, -.736, tvg, false);
  scr.rotation.y = Math.PI / 2; scr.scale.set(1, .86, 1); // the bulge of a tube screen
  scr.material.map.wrapS = THREE.ClampToEdgeWrapping;

  const deck = new THREE.Group(); deck.position.set(3.35, 1.01, 1.98); both.add(deck);
  box(.56, .1, .38, M.metal, 0, .05, 0, deck, .012); const spools = [];
  for (const s of [-1, 1]) { const q = new THREE.Group(); q.position.set(s * .145, .115, -.03); deck.add(q); spools.push(q); q.add(new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .03, 16), M.metal)); }
  box(.09, .05, .05, M.black, 0, .125, .1, deck, .006); for (let i = 0; i < 4; i++) box(.05, .02, .035, i === 2 ? M.cloth : M.pale, -.1 + i * .066, .108, .155, deck, .004);
  const reelGeo = () => { const s = new THREE.Shape(); s.absarc(0, 0, .13, 0, 7, false); for (let i = 0; i < 3; i++) { const h = new THREE.Path(), a = i * 2.094; h.absarc(Math.cos(a) * .072, Math.sin(a) * .072, .034, 0, 7, true); s.holes.push(h); } return new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2); };
  const makeReel = () => { const g = new THREE.Group(); for (const y of [0, .026]) { const r = new THREE.Mesh(reelGeo(), M.metal); r.position.y = y; r.castShadow = true; g.add(r); } const t = new THREE.Mesh(new THREE.CylinderGeometry(.105, .105, .02, 32), std({}, { color: 0x4a1f14, roughness: .4 })); t.position.y = .015; g.add(t); return g; };
  const empty = new THREE.Group(); for (const y of [0, .026]) { const r = new THREE.Mesh(reelGeo(), M.metal); r.position.y = y; empty.add(r); } spools[1].add(empty);
  const deckReel = makeReel(); deckReel.visible = false; spools[0].add(deckReel);

  // till, lamp and the tape remote
  const till = new THREE.Group(); till.position.set(2.72, 1.01, 1.92); both.add(till); box(.34, .16, .36, M.brass, 0, .08, 0, till, .015); const tb = box(.3, .2, .2, M.brass, 0, .24, -.06, till, .03); tb.rotation.x = -.2; for (let i = 0; i < 12; i++) cyl(.013, .013, .02, M.pale, -.1 + (i % 4) * .066, .19 + Math.floor(i / 4) * .032, .13 - Math.floor(i / 4) * .034, till, 12);
  const remote = new THREE.Group(); remote.position.set(3.86, 1.018, 2.14); remote.rotation.y = .5; both.add(remote);
  const mkRemote = p => { box(.058, .022, .17, M.black, 0, .011, 0, p, .006); for (let i = 0; i < 9; i++) box(.011, .006, .01, M.pale, -.016 + (i % 3) * .016, .024, .02 + Math.floor(i / 3) * .018, p, .002); const r = box(.034, .008, .02, std({}, { color: 0xa3221c, roughness: .4 }), 0, .025, -.05, p, .004); return r; };
  mkRemote(remote);

  /* ---------- grandfather clock ---------- */
  const clockBody = (parent, broken) => {
    const g = new THREE.Group(); g.position.set(-1.4, 0, -4.24); parent.add(g); if (broken) g.rotation.z = -.05;
    box(.56, .5, .36, M.dark, 0, .25, 0, g, .012); box(.6, .06, .4, M.dark, 0, .03, 0, g); box(.03, 1.1, .3, M.dark, -.2, 1.02, 0, g); box(.03, 1.1, .3, M.dark, .2, 1.02, 0, g); box(.4, 1.1, .02, M.dark, 0, 1.02, -.13, g, 0);
    box(.58, .56, .36, M.dark, 0, 1.84, 0, g, .012); box(.66, .06, .42, M.dark, 0, 2.14, 0, g); const top = cyl(.3, .3, .3, M.dark, 0, 2.12, 0, g, 32); top.rotation.x = Math.PI / 2; top.scale.z = .5;
    const face = card(256, 256, (x, w) => { x.fillStyle = '#d8cfb0'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.fillStyle = '#1b1712'; x.font = '700 30px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i * Math.PI / 6; x.save(); x.translate(Math.sin(a) * 96, -Math.cos(a) * 96); x.rotate(a); x.fillText(n, 0, 0); x.restore(); }); x.lineWidth = 6; const hand = (a, l) => { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.sin(a) * l, -Math.cos(a) * l); x.stroke(); }; hand(6.17, 74); hand(6.2 * .99, 50); });
    const f = mesh(new THREE.CircleGeometry(.21, 40), new THREE.MeshStandardMaterial({ map: face, roughness: .5 }), 0, 1.84, .186, g); mesh(new THREE.TorusGeometry(.215, .014, 8, 40), M.brass, 0, 1.84, .185, g);
    if (!broken) { const p = new THREE.Group(); p.position.set(0, 1.52, 0); g.add(p); cyl(.006, .006, .78, M.brass, 0, -.39, 0, p, 8); cyl(.075, .075, .016, M.brass, 0, -.8, 0, p, 28).rotation.x = Math.PI / 2; g.pend = p; box(.36, 1.06, .012, M.glass, 0, 1.02, .16, g, 0); for (const s of [-1, 1]) box(.03, 1.08, .02, M.oak, s * .175, 1.02, .165, g); }
    else for (let i = 0; i < 12; i++) { const s = mesh(new THREE.CircleGeometry(span(.03, .08), 3), M.glass, span(-.4, .4), .012 + i * .001, span(.25, .7), g); s.rotation.set(-1.57, 0, rnd() * 6); }
    return g;
  };
  const clock = clockBody(one, false), clock2 = clockBody(two, true); solid('both', -1.74, -1.06, -4.5, -4.02);
  const key = new THREE.Group(); key.position.set(-1.4, .56, -4.12); two.add(key);
  { const r = new THREE.Mesh(new THREE.TorusGeometry(.028, .006, 8, 22), M.brass); r.rotation.x = Math.PI / 2; key.add(r); const s = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .09, 8), M.brass); s.rotation.x = Math.PI / 2; s.position.z = .07; key.add(s); for (const z of [.095, .11]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.022, .005, .008), M.brass); b.position.set(.012, 0, z); key.add(b); } key.rotation.set(.5, .9, 0); }

  /* ---------- the door that only got built for Take 2 ---------- */
  const exit = new THREE.Group(); exit.position.set(2.95, 0, -4.47); two.add(exit);
  box(.1, 2.2, .12, M.dark, -.05, 1.1, 0, exit); box(.1, 2.2, .12, M.dark, .95, 1.1, 0, exit); box(1.1, .1, .12, M.dark, .45, 2.2, 0, exit);
  const leaf = new THREE.Group(); exit.add(leaf);
  const slab = box(.88, 2.12, .05, std(wood([1, 1.4], [.3, .42, .38]), { roughness: .5 }), .45, 1.07, .02, leaf); for (const [y, h] of [[.55, .72], [1.5, .9]]) for (const x of [.25, .65]) box(.3, h, .02, slab.material, x, y, .05, leaf, .01);
  mesh(new THREE.SphereGeometry(.032, 18, 12), M.brass, .82, 1.02, .1, leaf);
  const exitVoid = mesh(new THREE.PlaneGeometry(.9, 2.14), new THREE.MeshBasicMaterial({ color: 0x000000 }), .45, 1.07, -.015, exit, false);

  /* ---------- Take 2 wreckage ---------- */
  const heap = (x0, x1, z0, z1, h, n, seedy) => {
    for (let i = 0; i < n; i++) { const w = span(.5, 1.3), x = span(x0 + .25, x1 - .25), z = span(z0 + .1, z1 - .1), b = box(w, .035, span(.1, .22), pick([M.oak, M.dark, M.pale]), x, span(.05, h), z, two, .004); b.rotation.set(span(-.5, .5), rnd() * 3.1, span(-.55, .55)); }
    const s = []; for (let i = 0; i < n * 1.6; i++) s.push([span(x0, x1), span(0, h * .4), span(z0, z1), rnd() * 6, pick([0, 1.57, -1.4, .6])]); junk(two, s);
  };
  heap(.62, 5, -1.6, -.75, .62, 26); solid('two', .55, 5.5, -1.62, -.72, false, true);
  heap(.05, 1.35, -4.4, -2.95, .85, 18); solid('two', 0, 1.4, -4.5, -2.9, false, true);
  heap(-4.25, -3.05, -4.4, -2.95, .85, 16); solid('two', -4.3, -3, -4.5, -2.9, false, true);
  for (let i = 0; i < 6; i++) { const b = box(1.2, .17, .03, M.pale, -5.42, .28 + i * .34, -2.17, two, .004); b.rotation.set(span(-.12, .12), Math.PI / 2, 0); }
  solid('two', -5.7, -5.35, -2.7, -1.65, true, true);
  // snow has blown in through the shop front
  { const g = new THREE.PlaneGeometry(10.8, 2.6, 80, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = (1.3 - y) / 2.6; p.setZ(i, Math.max(-.02, .34 * e * e * (.4 + fbm(x * 1.1 + 40, y * 1.3 + 40, 64, 4)) + .05 * e - .035)); } g.computeVertexNormals(); const s = mesh(g, M.snow, 0, .005, 3.25, two, false); s.rotation.x = -Math.PI / 2; }
  // Take 1 rug and tidy things
  { const rug = mesh(new THREE.PlaneGeometry(2.6, 1.7), std(cloth([4, 3], [.42, .17, .16]), { roughness: 1 }), -.9, .006, 3.1, one, false); rug.rotation.x = -Math.PI / 2; const e = mesh(new THREE.PlaneGeometry(2.3, 1.4), std(cloth([4, 3], [.28, .36, .3]), { roughness: 1 }), -.9, .009, 3.1, one, false); e.rotation.x = -Math.PI / 2; }

  /* ---------- Christmas tree, in both takes, not in the same condition ---------- */
  const tree = (parent, dead) => {
    const g = new THREE.Group(); g.position.set(-4.5, 0, 3.5); parent.add(g); const L = [];
    for (let i = 0; i < 900; i++) { const t = Math.sqrt(rnd()), y = .35 + (1 - t) * 1.75, r = t * .72 * span(.55, 1), a = rnd() * 6.283; if (dead && rnd() < .45) continue; const q = new THREE.ConeGeometry(.022, span(.16, .26), 4); q.rotateX(1.57 + (dead ? .75 : .32)); q.translate(0, 0, r); q.rotateY(a); q.translate(0, y, 0); L.push(tint(q, dead ? [.2, .15, .09] : [.09 + rnd() * .05, .19 + rnd() * .08, .11])); }
    mesh(mergeGeometries(L), M.junk, 0, 0, 0, g); cyl(.025, .04, 2, M.dark, 0, 1, 0, g, 8); cyl(.16, .12, .26, M.metal, 0, .13, 0, g);
    const b = []; for (let i = 0; i < 26; i++) { const t = Math.sqrt(rnd()), a = rnd() * 6.28; b.push(tint(new THREE.SphereGeometry(span(.022, .036), 14, 10).translate(Math.sin(a) * t * .7, .32 + (1 - t) * 1.7, Math.cos(a) * t * .7), pick([[.6, .1, .09], [.72, .58, .25], [.2, .35, .45]]))); } mesh(mergeGeometries(b), M.junkMetal, 0, 0, 0, g);
    if (dead) g.rotation.set(.05, 0, .16); return g;
  };
  tree(one, false); tree(two, true); solid('both', -5.05, -3.95, 2.95, 4.05, false);

  /* ---------- string lights: their glow dies wherever the puppet is standing in the other take ---------- */
  const bulbs = [], bg = new THREE.SphereGeometry(.026, 10, 8), wires = [];
  const run = (a, b, n, sag) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin((t * 4 % 1) * Math.PI) * sag; pts.push(p); if (i % 2) { const c = pick([0xff5a3c, 0xffd27a, 0x7fd8a0, 0x79b4ff]), o = p.clone(); o.y -= .035; bulbs.push({ o, c: new THREE.Color(c), k: 1 }); } } const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 3, .005, 4), M.black); both.add(w); };
  const y = 2.62; run(V(-5.35, y, -4.35), V(5.35, y, -4.35), 48, .12); run(V(5.35, y, -4.35), V(5.35, y, 4.3), 40, .12); run(V(-5.35, y, 4.3), V(5.35, y, 4.3), 48, .12); run(V(-5.35, y, 4.3), V(-5.35, y, -4.35), 40, .12); run(V(-3.9, y, 4.3), V(-3.9, y, -4.35), 38, .1); run(V(-1.2, y, 4.3), V(-1.2, y, -4.35), 38, .1); run(V(2.4, y, 4.3), V(2.4, y, -4.35), 38, .1);

  const bulbMesh = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial(), bulbs.length); bulbs.forEach((b, i) => { bulbMesh.setMatrixAt(i, new THREE.Matrix4().setPosition(b.o)); bulbMesh.setColorAt(i, b.c); }); bulbMesh.frustumCulled = false; both.add(bulbMesh);

  /* ---------- workshop ---------- */
  const wx = -7.5; // inside x -9.2..-5.64, z -4.5..0
  { const a = mesh(new THREE.PlaneGeometry(4, H), M.grey, wx, H / 2, -4.5, both, false); const b = mesh(new THREE.PlaneGeometry(4, H), M.grey, wx, H / 2, 0, both); b.rotation.y = Math.PI; const c = mesh(new THREE.PlaneGeometry(4.6, H), M.grey, -9.2, H / 2, -2.2, both, false); c.rotation.y = Math.PI / 2; }
  solid('both', -9.5, -5.6, -4.9, -4.42); solid('both', -9.5, -5.6, -.1, .4); solid('both', -9.6, -9.1, -4.5, 0);
  box(2.6, .07, .66, M.pale, wx, .88, -4.12); for (const s of [-1, 1]) for (const z of [-4.38, -3.86]) box(.08, .86, .08, M.dark, wx + s * 1.2, .43, z); solid('both', wx - 1.35, wx + 1.35, -4.5, -3.75, false);
  { const s = []; for (let i = 0; i < 9; i++) s.push([wx - 1.15 + i * .28, .915, -4.2, rnd() * 6]); junk(both, s); }
  const wdoor = new THREE.Group(); wdoor.position.set(-5.57, 0, -2.63); one.add(wdoor);
  box(.05, 2.06, .92, M.oak, 0, 1.05, .46, wdoor); for (const q of [.55, 1.5]) box(.07, .72, .64, M.dark, 0, q, .46, wdoor, .01); mesh(new THREE.SphereGeometry(.034, 16, 12), M.brass, .06, 1.02, .82, wdoor); box(.012, .1, .06, M.brass, .03, .9, .82, wdoor);
  const doorCol = solid('one', -5.7, -5.38, -2.7, -1.65);
  // reel shelf on the far wall
  box(.3, .04, 1.5, M.oak, -9, 1.12, -2.2); box(.3, .04, 1.5, M.oak, -9, 1.62, -2.2); for (const s of [-1, 1]) box(.28, .9, .04, M.dark, -9, 1.35, -2.2 + s * .74); solid('both', -9.2, -8.82, -3, -1.4, false);
  const label = card(512, 128, (x, w, h) => { x.fillStyle = '#d9d2bb'; x.fillRect(0, 0, w, h); x.fillStyle = '#1c1a18'; x.textAlign = 'center'; x.font = '700 44px "Courier Prime", monospace'; x.fillText('SOUND · SC. 61', w / 2, 54); x.fillText('TAKE 2', w / 2, 104); });
  const lb = mesh(new THREE.PlaneGeometry(.34, .085), new THREE.MeshStandardMaterial({ map: label, roughness: .9 }), -8.845, 1.08, -2.2, both, false); lb.rotation.y = Math.PI / 2;
  const reel = makeReel(); reel.position.set(-8.98, 1.28, -2.2); reel.rotation.set(0, .3, -1.35); two.add(reel);
  { const s = []; for (let z = -2.85; z < -1.5; z += .3) s.push([-9, 1.64, z, 1.57 + span(-.3, .3)]); for (const z of [-2.8, -2.6, -1.75, -1.55]) s.push([-9, 1.14, z, 1.57 + span(-.3, .3)]); junk(both, s); }
  // spare hands and unfinished heads hanging from hooks
  for (let i = 0; i < 5; i++) { const x = -8.6 + i * .62, l = span(.35, .75), g = new THREE.Group(); g.position.set(x, H, -.55); both.add(g); cyl(.004, .004, l, M.metal, 0, -l / 2, 0, g, 6);
    if (i % 2) { for (let f = 0; f < 4; f++) { const q = cyl(.008, .005, .16, M.pale, -.035 + f * .023, -l - .17, 0, g, 6); q.rotation.z = (f - 1.5) * .12; } const p = mesh(new THREE.SphereGeometry(.05, 16, 12), M.pale, 0, -l - .05, 0, g); p.scale.set(1, 1.2, .5); }
    else { const h = mesh(new THREE.SphereGeometry(.13, 28, 22), M.pale, 0, -l - .16, 0, g); h.scale.set(.82, 1.2, .95); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.03, 12, 10), M.black, s * .045, -l - .14, -.1, g); h.parent.rotation.y = span(-.5, .5); } }

  /* ---------- pages of continuity notes ---------- */
  const page = (x, y, z, ry, flat = true, p = both) => { const t = card(256, 340, (c, w, h) => { c.fillStyle = '#dcd6c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2824'; for (let i = 0; i < 17; i++) c.fillRect(26, 34 + i * 17, 60 + rnd() * 140, 4); c.strokeStyle = '#b3261e'; c.lineWidth = 5; c.beginPath(); c.ellipse(120, 150, 90, 24, -.1, 0, 7); c.stroke(); }); const m = mesh(new THREE.PlaneGeometry(.2, .27), new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }), x, y, z, p, false); m.rotation.set(flat ? -Math.PI / 2 : 0, flat ? 0 : ry, flat ? ry : 0, 'YXZ'); return m; };
  const pages = [page(2.44 + .72, 1.014, 2.16, .25), page(-5.13, 1.45, -1.35, Math.PI / 2, false), page(-6.9, .92, -3.95, -.2)];
  pages[1].position.x = -5.46;

  /* ---------- lights. All of them always exist; each take only changes how bright they are ---------- */
  const lights = [];
  const lamp = (x, z) => {
    cyl(.004, .004, .62, M.black, x, H - .31, z, both, 6); const sh = mesh(new THREE.ConeGeometry(.2, .16, 28, 1, true), std({}, { color: 0x27453d, roughness: .4, side: THREE.DoubleSide }), x, 2.46, z, both, false);
    const bm = new THREE.MeshBasicMaterial({ color: 0xfff0c4 }), b = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), bm); b.position.set(x, 2.4, z); both.add(b);
    const l = new THREE.PointLight(0xffc873, 1, 8.5, 1.7); l.position.set(x, 2.3, z); scene.add(l); lights.push({ l, bm, on: 9, x, z, k: 1 });
  };
  lamp(-4, -.6); lamp(-1.1, 2.6); lamp(-1.1, -1.6); lamp(3, -2.7); lamp(3.4, 2.4);
  const amb = new THREE.HemisphereLight(0xffffff, 0x222222, 1); scene.add(amb);
  const moon = new THREE.SpotLight(0xa9cdea, 1, 24, .82, .55, .6); moon.position.set(1.5, 5.4, 9.4); moon.target.position.set(.6, 0, -2.6); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -.0006; moon.shadow.normalBias = .02; moon.shadow.camera.near = 3; scene.add(moon, moon.target);
  const tvl = new THREE.PointLight(0xa8d8c8, 1, 4.5, 1.6); tvl.position.set(4.2, 1.35, 2.6); scene.add(tvl);
  const red = new THREE.PointLight(0xff3c2c, 1, 5.5, 1.5); red.position.set(-7.4, 2.6, -2.2); scene.add(red);
  cyl(.05, .05, .1, new THREE.MeshBasicMaterial({ color: 0xd8301f }), -7.4, H - .08, -2.2, both);
  // moonlight gets no further than the shop front unless the ceiling lets go of it
  ce.castShadow = true; both.traverse(o => { if (o.material === M.glass) o.castShadow = false; });

  // drifting dust / snow
  const N = 900, sp = new Float32Array(N * 3), sv = []; for (let i = 0; i < N; i++) { sp.set([span(-5.4, 5.4), span(0, 3), span(-4.4, 4.4)], i * 3); sv.push([span(-.12, .12), span(-.4, -.1), span(-.2, .02), rnd() * 6]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const dot = card(32, 32, x => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const flakes = new THREE.Points(pg, new THREE.PointsMaterial({ size: .022, map: dot, transparent: true, depthWrite: false, opacity: .5, color: 0xcfe2ee })); flakes.frustumCulled = false; scene.add(flakes);

  // bake everything that never moves into a few big meshes, so the shop is cheap to draw
  const moving = new Set([wdoor, leaf, exitVoid, key, reel, remote, clock.pend, scr, ...spools, ...lights.map(l => l.bm)]);
  scene.updateMatrixWorld(true);
  for (const parent of [both, one, two]) {
    const bins = new Map(), gone = [];
    const visit = o => { if (moving.has(o)) return; for (const c of o.children) visit(c); if (!o.isMesh || moving.has(o.material) || o.isInstancedMesh) return; const k = o.material.uuid + o.castShadow + o.receiveShadow; if (!bins.has(k)) bins.set(k, { m: o.material, cast: o.castShadow, rec: o.receiveShadow, g: [] }); let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!(n === 'position' || n === 'normal' || n === 'uv' || (n === 'color' && o.material.vertexColors))) g.deleteAttribute(n); g.clearGroups(); g.morphAttributes = {}; g.applyMatrix4(o.matrixWorld); bins.get(k).g.push(g); gone.push(o); };
    visit(parent); for (const o of gone) { o.geometry.dispose(); if (o.children.length) { o.geometry = new THREE.BufferGeometry(); } else o.removeFromParent(); }
    for (const b of bins.values()) { const m = new THREE.Mesh(mergeGeometries(b.g), b.m); m.castShadow = b.cast; m.receiveShadow = b.rec; parent.add(m); }
  }
  moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true;

  return { both, one, two, M, cols, solid, doorCol, wdoor, exit, leaf, exitVoid, clock, clock2, key, reel, deckReel, spools, remote, mkRemote, tvTex, scr, pages, bulbs, bulbMesh, lights, amb, moon, tvl, red, flakes, sv, tvPos: V(4.3, 1.3, 2.1) };
}
