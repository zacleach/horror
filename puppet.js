// The Understudy: an effects puppet nobody finished. One half of its face is sculpted and painted,
// the other half is bare wood, wire and tape. The rods that work it go up through the ceiling.
import * as THREE from 'three';
import { cloth, wood, metal, fbm, rnd } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let mats;
function materials() {
  if (mats) return mats;
  const coat = cloth([3, 3], [.36, .27, .24]), wd = wood([1, 1], [.55, .42, .3]), mt = metal([1, 1]);
  mats = {
    coat: new THREE.MeshStandardMaterial({ ...coat, bumpScale: 3, roughness: .97, side: THREE.DoubleSide }),
    lining: new THREE.MeshStandardMaterial({ color: 0x241818, roughness: 1, side: THREE.DoubleSide }),
    wood: new THREE.MeshStandardMaterial({ ...wd, bumpScale: 2, roughness: .72 }),
    wire: new THREE.MeshStandardMaterial({ ...mt, color: 0x8b8a84, roughness: .45, metalness: .75 }),
    head: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, bumpMap: wd.bumpMap, bumpScale: .7 }),
    black: new THREE.MeshStandardMaterial({ color: 0x070505, roughness: 1 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xcfc3a4, roughness: .35 }),
    tape: new THREE.MeshStandardMaterial({ color: 0xb9ae93, roughness: .8, side: THREE.DoubleSide }),
    eye: new THREE.MeshPhysicalMaterial({ color: 0xe9e2cf, roughness: .06, clearcoat: 1, clearcoatRoughness: .03 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0x4f8a78, roughness: .08, clearcoat: 1, emissive: 0x9fd8c4, emissiveIntensity: .0 }),
    pupil: new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: .05, clearcoat: 1 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: .9 }),
  };
  return mats;
}

const shadow = o => { o.castShadow = true; o.receiveShadow = true; return o; };
const rod = (a, b, r, m, seg = 8) => {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  const k = shadow(new THREE.Mesh(g, m)); k.position.copy(a).addScaledVector(d, .5);
  k.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return k;
};
const wire = (pts, r, m) => shadow(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 6, r, 5), m));
const bump = (x, y, z, cx, cy, cz, s) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (s * s));

function headMesh(m) {
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = Math.max(0, z), done = x < .03;            // x < 0 is the finished half
    let r = 1;
    r += .20 * bump(x, y, z, 0, .42, .85, .34);              // brow
    r -= .30 * bump(x, y, z, -.36, .14, .9, .22) + .34 * bump(x, y, z, .36, .16, .9, .24); // sockets
    r += .27 * bump(x, y, z, 0, -.1, 1, .17) + .17 * bump(x, y, z, 0, .1, 1, .13);          // nose
    r += .15 * bump(x, y, z, -.52, -.2, .8, .24);            // cheek
    r -= .20 * bump(x, y, z, .55, -.25, .75, .3);            // hollow cheek on the bare side
    r += .13 * bump(x, y, z, 0, -.82, .6, .28);              // chin
    r -= .13 * bump(x, y, z, -.13, -.44, .95, .1) + .13 * bump(x, y, z, .13, -.44, .95, .1); // mouth recess
    if (!done) r *= .93 + .012 * Math.round(Math.sin(y * 26) * 1.4);   // chisel marks
    const nx = x * r * .82, ny = y * r * 1.2, nz = z * r * .98;
    p.setXYZ(i, nx, ny, nz);
    const n = fbm(x * 6 + 9, y * 6 + z * 3 + 9, 64, 4);
    let c;
    if (done) {
      const crack = Math.abs(fbm(x * 4 + 20, y * 4 + z * 2 + 20, 64, 5) - .5) < .012 ? .35 : 1, k = (.72 + n * .28) * crack;
      const blush = bump(x, y, z, -.52, -.2, .8, .2), lip = Math.abs(y + .47) < .05 && z > .6 && x > -.33 ? 1 : 0;
      const brow = bump(x, y, z, -.36, .43, .85, .16) > .62 && Math.abs(y - .44 + x * .18) < .035 ? 1 : 0;
      c = [k * (.92 - .1 * lip), k * (.87 - .36 * blush - .6 * lip), k * (.78 - .34 * blush - .55 * lip)];
      if (brow) c = [.1, .06, .05];
      if (front === 0 && y > -.2) c = c.map(v => v * .8);
    } else { const k = .3 + n * .35; c = [k, k * .74, k * .5]; }
    col.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return shadow(new THREE.Mesh(g, m));
}

export function makePuppet({ simple = false } = {}) {
  const m = materials(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // hips and legs: broomsticks with shoes on
  const hip = new THREE.Group(); hip.position.y = 1.02; body.add(hip);
  hip.add(shadow(new THREE.Mesh(new THREE.BoxGeometry(.3, .07, .12), m.wood)));
  const legs = [-1, 1].map(s => {
    const l = new THREE.Group(); l.position.set(s * .11, 0, 0); hip.add(l);
    l.add(rod(V(0, 0, 0), V(s * .015, -.5, .03), .02, m.wood));
    const k = new THREE.Group(); k.position.set(s * .015, -.5, .03); l.add(k);
    k.add(shadow(new THREE.Mesh(new THREE.SphereGeometry(.036, 12, 8), m.wire)), rod(V(0, 0, 0), V(0, -.47, -.02), .018, m.wood));
    const shoe = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(.05, .15, 6, 12), m.black)); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1, 1, .8); shoe.position.set(0, -.48, .05); k.add(shoe);
    return { l, k };
  });
  // spine leans forward, so the head hangs out in front of the feet
  const spine = new THREE.Group(); hip.add(spine);
  spine.add(wire([V(0, 0, 0), V(0, .25, -.05), V(0, .5, -.03), V(0, .72, .06)], .02, m.wire));
  for (let i = 0; i < 5; i++) {
    const y = .27 + i * .085, w = .15 + Math.sin((i + 1) / 6 * Math.PI) * .06;
    const rib = shadow(new THREE.Mesh(new THREE.TorusGeometry(w, .006, 5, 22), m.wire)); rib.rotation.x = Math.PI / 2; rib.scale.y = .72; rib.position.set(0, y, 0); spine.add(rib);
  }
  // coat: an open, ragged tube
  const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push(new THREE.Vector2(.115 + .12 * Math.sin(Math.min(1, (1 - t) * 1.5) * 1.57) + .085 * (1 - t) ** 2, -.62 + t * 1.36)); }
  const cg = new THREE.LatheGeometry(pts, 72, .36, Math.PI * 2 - .72), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    let x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); const a = Math.atan2(x, z), low = Math.max(0, .35 - y);
    const f = 1 + (.09 * Math.sin(a * 9 + y * 2) + .05 * Math.sin(a * 17 + 1)) * low * 1.3;
    if (y < -.6) y += .15 * fbm(a * 7 + 30, 3, 64, 3) - .05;
    cp.setXYZ(i, x * f, y, z * f * .78 + .02);
  }
  cg.computeVertexNormals();
  const coat = shadow(new THREE.Mesh(cg, m.coat)); spine.add(coat);
  for (let i = 0; i < 4; i++) { const b = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .008, 14), i === 2 ? m.wire : m.tooth)); b.rotation.x = Math.PI / 2 - .1; b.position.set(-.085 - i * .008, .5 - i * .17, .155 + i * .014); spine.add(b); }
  const collar = shadow(new THREE.Mesh(new THREE.TorusGeometry(.115, .034, 8, 24, 5.1), m.coat)); collar.rotation.set(Math.PI / 2 + .25, 0, -.95); collar.position.set(0, .71, .03); spine.add(collar);

  // arms far too long, hands with four-jointed fingers
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .2, .62, 0); spine.add(a);
    const sg = new THREE.CylinderGeometry(.06, .072, .44, 16, 6, true), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const q = 1 + .12 * Math.sin(sp.getY(i) * 40 + sp.getX(i) * 30); sp.setX(i, sp.getX(i) * q); sp.setZ(i, sp.getZ(i) * q); }
    sg.computeVertexNormals(); const sl = shadow(new THREE.Mesh(sg, m.coat)); sl.position.y = -.21; a.add(sl);
    const ball = shadow(new THREE.Mesh(new THREE.SphereGeometry(.075, 16, 12), m.coat)); a.add(ball);
    const e = new THREE.Group(); e.position.y = -.44; a.add(e);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.055, .066, .3, 16, 1, true), m.coat); cuff.position.y = -.14; e.add(shadow(cuff));
    e.add(rod(V(0, 0, 0), V(0, -.52, 0), .013, m.wood));
    const h = new THREE.Group(); h.position.y = -.52; e.add(h);
    const palm = shadow(new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), s < 0 ? m.tooth : m.wood)); palm.scale.set(.95, 1.25, .5); palm.position.y = -.04; h.add(palm);
    const fingers = [];
    for (let f = 0; f < 5; f++) {
      let g = new THREE.Group(); const th = f === 4; g.position.set(th ? -s * .04 : (-.034 + f * .0225), th ? -.02 : -.088, 0); g.rotation.z = th ? -s * .9 : (f - 1.5) * .11; h.add(g);
      const js = [g], L = th ? .05 : .066 + (f === 1 || f === 2 ? .012 : 0);
      for (let j = 0; j < 3; j++) {
        g.add(rod(V(0, 0, 0), V(0, -L, 0), .0075 - j * .0014, s < 0 ? m.tooth : m.wire, 6));
        const n = new THREE.Group(); n.position.y = -L; g.add(n); const kn = new THREE.Mesh(new THREE.SphereGeometry(.0095 - j * .0015, 8, 6), m.wire); n.add(kn); g = n; js.push(n);
      }
      const tip = shadow(new THREE.Mesh(new THREE.ConeGeometry(.0055, .04, 6), s < 0 ? m.tooth : m.wire)); tip.rotation.x = Math.PI; tip.position.y = -.02; g.add(tip);
      fingers.push(js);
    }
    return { a, e, h, fingers };
  });

  // neck and head
  const neck = new THREE.Group(); neck.position.set(0, .72, .06); spine.add(neck);
  neck.add(wire([V(0, 0, 0), V(.015, .09, .03), V(0, .19, .05)], .019, m.wood), wire([V(.03, 0, 0), V(.06, .1, .02), V(.03, .2, .03)], .005, m.wire), wire([V(-.03, 0, 0), V(-.05, .08, .05), V(-.02, .2, .05)], .004, m.wire));
  const head = new THREE.Group(); head.position.set(0, .3, .08); neck.add(head);
  const skull = headMesh(m.head); skull.scale.setScalar(.145); head.add(skull);
  const mouth = shadow(new THREE.Mesh(new THREE.BoxGeometry(.088, .034, .03), m.black)); mouth.position.set(0, -.071, .115); head.add(mouth);
  const jaw = new THREE.Group(); jaw.position.set(0, -.068, .07); head.add(jaw);
  const jb = shadow(new THREE.Mesh(new THREE.BoxGeometry(.084, .05, .05), m.head)); const jc = new Float32Array(jb.geometry.attributes.position.count * 3);
  for (let i = 0; i < jc.length; i += 3) { const d = jb.geometry.attributes.position.getX(i / 3) < 0; jc.set(d ? [.8, .72, .62] : [.4, .3, .2], i); } jb.geometry.setAttribute('color', new THREE.BufferAttribute(jc, 3));
  jb.position.set(0, -.04, .047); jaw.add(jb);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.0095, .015 + rnd() * .006, .007), m.tooth); t.position.set(-.032 + i * .0128, -.054, .132 - Math.abs(i - 2.5) * .0025); t.rotation.z = (rnd() - .5) * .25; head.add(t); const b = t.clone(); b.position.set(-.032 + i * .0128, -.013, .068); jaw.add(b); }
  const eyes = [[-1, .027], [1, .034]].map(([s, r]) => {
    const g = new THREE.Group(); g.position.set(s * .043, .021, .1); head.add(g);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m.eye), ir = new THREE.Mesh(new THREE.SphereGeometry(r * 1.01, 24, 12, 0, 6.3, 0, .5), m.iris), pu = new THREE.Mesh(new THREE.SphereGeometry(r * 1.025, 18, 8, 0, 6.3, 0, s > 0 ? .3 : .16), m.pupil);
    ir.rotation.x = pu.rotation.x = Math.PI / 2; g.add(ball, ir, pu); return g;
  });
  head.add(wire([V(.043, .02, .07), V(.09, .06, .06), V(.1, .02, 0)], .003, m.wire), wire([V(.05, -.04, .08), V(.11, -.03, .05), V(.1, .05, -.04)], .003, m.wire));
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(.05, .018), m.tape); t.position.set(.052 + i * .008, .085 - i * .062, .117 - i * .012); t.rotation.set(-.2, .5, .5 - i * .7); head.add(t); }
  if (!simple) for (let i = 0; i < 44; i++) { // hair glued on the finished side only
    const a = Math.PI + rnd() * 2.3 - .5, y = .09 + rnd() * .06, r = .118 - (y - .09) * .7, x = Math.cos(a) * r, z = Math.sin(a) * -r * .8;
    if (x > .02) continue;
    head.add(wire([V(x, y, z), V(x * 1.25, y + .01, z * 1.2), V(x * 1.35, y - .09 - rnd() * .1, z * 1.3)], .0032, m.hair));
  }
  // rods up out of the shot
  const rods = new THREE.Group(); root.add(rods);
  const anchors = [head, arms[0].h, arms[1].h, spine].map(o => ({ o, r: rod(V(0, 0, 0), V(0, 1, 0), .006, m.wire, 6) }));
  anchors.forEach(a => rods.add(a.r));

  const tmp = V(0, 0, 0), up = V(0, 1, 0);
  const api = {
    root, head, eyes, jaw, mats: m,
    pose(i) {
      const P = POSES[i % POSES.length];
      spine.rotation.set(P.lean, P.twist || 0, P.tilt || 0);
      neck.rotation.set(P.neck[0], P.neck[1], P.neck[2]); jaw.rotation.x = P.jaw || 0;
      arms.forEach((A, k) => {
        const q = P.arms[k]; A.a.rotation.set(q[0], 0, q[1]); A.e.rotation.set(q[2], 0, 0); A.h.rotation.set(q[3] || 0, 0, 0);
        A.fingers.forEach((js, f) => js.forEach((j, n) => { j.rotation.x = -(P.curl ?? .35) * (f === 4 ? .5 : 1) * (n === 0 ? .6 : 1); }));
      });
      legs.forEach((L, k) => { L.l.rotation.x = P.legs[k][0]; L.k.rotation.x = P.legs[k][1]; });
      hip.position.y = 1.02 - (P.drop || 0);
      api.string();
    },
    string() { // rods always run from the joints to the ceiling
      root.updateMatrixWorld(true);
      for (const a of anchors) {
        a.o.getWorldPosition(tmp); root.worldToLocal(tmp); if (a.o === head) tmp.y += .15;
        const top = 3.6, L = top - tmp.y; a.r.scale.set(1, L, 1); a.r.position.set(tmp.x, tmp.y + L / 2, tmp.z); a.r.quaternion.identity();
      }
    },
    look(p) { // eyes follow the camera while the rest stays still
      for (const e of eyes) { tmp.copy(p); e.parent.worldToLocal(tmp); tmp.sub(e.position); const y = Math.atan2(tmp.x, tmp.z), x = Math.atan2(-tmp.y, Math.hypot(tmp.x, tmp.z)); e.rotation.set(THREE.MathUtils.clamp(x, -.5, .5), THREE.MathUtils.clamp(y, -.65, .65), 0); }
    },
  };
  api.pose(0);
  return api;
}

// arms: [shoulder swing, spread, elbow, wrist]
export const POSES = [
  { lean: .1, neck: [.15, 0, 0], arms: [[0, -.1, -.1], [0, .1, -.1]], legs: [[0, 0], [0, 0]], curl: .2 },
  { lean: .3, neck: [-.25, .1, .22], jaw: .1, arms: [[-.5, -.12, -.7], [.15, .15, -.2]], legs: [[-.35, .3], [.3, .15]], curl: .3 },
  { lean: .42, neck: [-.4, -.12, -.3], jaw: .22, arms: [[.2, -.2, -.3], [-1.0, .12, -.5]], legs: [[.35, .2], [-.4, .35]], drop: .04, curl: .45 },
  { lean: .2, neck: [-.05, .15, .55], jaw: .05, arms: [[-.25, -.35, -1.5, -.5], [-.25, .35, -1.5, -.5]], legs: [[-.1, .1], [.1, .1]], curl: .8 },
  { lean: .55, neck: [-.6, 0, .12], jaw: .35, arms: [[-1.35, -.18, -.35, -.3], [-1.35, .18, -.35, -.3]], legs: [[-.4, .5], [.25, .3]], drop: .07, curl: .25 },
  { lean: .62, neck: [-.68, .05, -.18], jaw: .5, arms: [[-1.7, -.3, -.3, -.6], [-1.6, .34, -.4, -.6]], legs: [[-.45, .55], [.3, .35]], drop: .08, curl: .5 },
];
