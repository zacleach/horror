// Scene Missing: room one. Take 1 you can hear it but not see it. Take 2 you can see it but not hear it.
import * as THREE from 'three';
import { buildRoom, H } from './room.js';
import { makePuppet, POSES } from './puppet.js';
import { makeTape } from './fx.js';
import { makeAudio } from './audio.js';
import { card } from './textures.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), rand = (a, b) => a + Math.random() * (b - a);
const save = { get(k, d) { try { const v = parseFloat(localStorage.getItem('sm.' + k)); return isNaN(v) ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sm.' + k, v); } catch { /* fine without it */ } } };

const PAGES = [
  ['Continuity, scene 61', 'Take 1. Shop tidy. Sound OK.\n\nTake 2. Shop wrecked. NO SOUND RECORDED.\n\nBoth takes are on this tape. Please do not let them get mixed up again.', 'Red button on the remote changes take.'],
  ['Continuity, the back door', 'The back door was only built for Take 2.\n\nIt will not open, because nobody recorded the sound of it opening. No sound, no door.\n\nSpare sound reel is locked in the workshop. Workshop key lives in the clock.', 'Clock got smashed in Take 2. Saves asking.'],
  ['To whoever is working the puppet', 'Please stop moving it between takes. We can hear it walking about when the lights are up.\n\nIt holds still when it is looked at, so at least you are professional.', 'We have not hired a puppeteer yet.'],
];

export async function boot() {
  const canvas = $('screen'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020303); scene.fog = new THREE.FogExp2(0x05080a, .035);
  const cam = new THREE.PerspectiveCamera(68, 1.6, .04, 40); cam.rotation.order = 'YXZ'; scene.add(cam);
  const sound = makeAudio(), tape = makeTape(renderer);
  const say = t => { $('status').textContent = t; };
  await Promise.all(['700 40px "Stardos Stencil"', '16px "Courier Prime"', '700 16px "Courier Prime"', '30px "VT323"'].map(f => document.fonts.load(f).catch(() => {})));
  say('Building the shop'); await new Promise(r => setTimeout(r, 30));
  const R = buildRoom(scene), pup = makePuppet(); scene.add(pup.root);
  say('Loading the sound'); await sound.load(k => { $('bar').style.width = Math.round(k * 100) + '%'; });

  /* ---------- torch and the mitten that holds the remote ---------- */
  const torch = new THREE.SpotLight(0xfff0d2, 0, 16, .54, .55, 1.3); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.bias = -.0012; torch.shadow.normalBias = .015; torch.shadow.camera.near = .12;
  torch.map = card(256, 256, x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.32, '#fff'); g.addColorStop(.4, '#b9b3a4'); g.addColorStop(.62, '#8d8779'); g.addColorStop(.74, '#aaa28e'); g.addColorStop(.82, '#3a362e'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  scene.add(torch, torch.target);
  const hand = new THREE.Group(); hand.visible = false; cam.add(hand);
  { const g = new THREE.Group(); hand.add(g); const btn = R.mkRemote(g); hand.btn = btn; const wool = pup.mats.coat.clone(); wool.color.set(0xc8574e); wool.bumpScale = 5;
    const add = (geo, x, y, z, rx, ry, rz, s) => { const m = new THREE.Mesh(geo, wool); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(...s); m.receiveShadow = true; hand.add(m); };
    add(new THREE.SphereGeometry(.052, 24, 18), .006, -.026, .055, 0, 0, 0, [.95, .7, 1.45]); add(new THREE.CapsuleGeometry(.017, .05, 8, 14), -.036, .012, .012, 1.25, 0, .35, [1, 1, 1]); add(new THREE.CapsuleGeometry(.03, .045, 8, 16), .036, -.006, .012, 1.35, 0, -.25, [.75, 1, .9]); add(new THREE.CylinderGeometry(.044, .056, .16, 22, 5), .012, -.045, .17, 1.35, 0, 0, [1, 1, 1]);
    g.position.y = .002; hand.traverse(o => { o.castShadow = false; }); }

  /* ---------- state ---------- */
  const S = { mode: 'menu', take: 1, remote: false, key: false, open: false, reel: false, cutting: false, prog: 0, t: 0, cool: 0, tear: 0, cuts: 0, nextCut: 0, seenIt: false, awake: false, asleepT: 0, caught: 0, page: null, msgT: 0, won: 0, flips: 0, deaths: 0, near: 0, unseen: 0, tvT: 0 };
  const P = { p: V(-1, 1.62, 3.55), yaw: 0, pitch: -.03, v: V(0, 0, 0), bob: 0, lean: 0, stepD: 0, torchOn: true, kick: 0 };
  const C = { x: 3.4, z: -3.72, yaw: Math.PI, pose: 0, stepD: 0, seen: false };
  let sens = save.get('sens', 1), vol = save.get('vol', .8); sound.volume(vol);
  const keys = {};

  /* ---------- the way things block ---------- */
  const active = (take = S.take) => R.cols.both.concat(take === 1 ? R.cols.one : R.cols.two).filter(c => !(c === R.doorCol && S.open));
  const hits = (x, z, r, list) => list.some(c => { const dx = x - clamp(x, c.x0, c.x1), dz = z - clamp(z, c.z0, c.z1); return dx * dx + dz * dz < r * r; });
  const push = (p, r, list) => { for (let n = 0; n < 3; n++) for (const c of list) { const nx = clamp(p.x, c.x0, c.x1), nz = clamp(p.z, c.z0, c.z1); let dx = p.x - nx, dz = p.z - nz; const d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-5) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { const o = [[p.x - c.x0, -1, 0], [c.x1 - p.x, 1, 0], [p.z - c.z0, 0, -1], [c.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); } } };
  const clear = (ax, az, bx, bz, list) => { for (const c of list) { if (!c.tall) continue; let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; let hit = true; for (const [o, d, lo, hi] of [[ax, dx, c.x0, c.x1], [az, dz, c.z0, c.z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { hit = false; break; } } else { let a = (lo - o) / d, b = (hi - o) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { hit = false; break; } } } if (hit) return false; } return true; };

  // the puppet finds its way on a grid. It is hung from rods, so wreckage does not stop it
  const G = .25, GX = -9.25, GZ = -4.5, GW = 60, GH = 37, wall = new Uint8Array(GW * GH), dist = new Float32Array(GW * GH);
  { const L = R.cols.both.concat(R.cols.two.filter(c => !c.ghost)); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) wall[j * GW + i] = hits(GX + i * G, GZ + j * G, .2, L) || (GX + i * G < -5.6 && GZ + j * G > -.1) ? 1 : 0; }
  const cell = (x, z) => { let i = clamp(Math.round((x - GX) / G), 0, GW - 1), j = clamp(Math.round((z - GZ) / G), 0, GH - 1); if (!wall[j * GW + i]) return j * GW + i; let b = -1, bd = 1e9; for (let r = 1; r < 6 && b < 0; r++) for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { const m = i + a, n = j + c; if (m < 0 || n < 0 || m >= GW || n >= GH || wall[n * GW + m]) continue; const d = a * a + c * c; if (d < bd) { bd = d; b = n * GW + m; } } return b < 0 ? j * GW + i : b; };
  const flood = (x, z) => { dist.fill(1e9); const s = cell(x, z), q = [s]; dist[s] = 0; for (let h = 0; h < q.length; h++) { const k = q[h], i = k % GW, j = k / GW | 0; for (const [a, b, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) { const m = i + a, n = j + b; if (m < 0 || n < 0 || m >= GW || n >= GH) continue; const w = n * GW + m; if (wall[w] || (a && b && (wall[j * GW + m] || wall[n * GW + i]))) continue; if (dist[w] > dist[k] + c) { dist[w] = dist[k] + c; q.push(w); } } } };
  const pathLen = () => { const d = dist[cell(C.x, C.z)]; return d > 1e8 ? 99 : d * G; };
  const walk = len => { // move the puppet this far along its path
    let left = len, moved = 0;
    while (left > 0) { const k = cell(C.x, C.z), i = k % GW, j = k / GW | 0; let best = k; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = i + a, n = j + b; if (m < 0 || n < 0 || m >= GW || n >= GH) continue; const w = n * GW + m; if (!wall[w] && !(a && b && (wall[j * GW + m] || wall[n * GW + i])) && dist[w] < dist[best]) best = w; }
      let tx = GX + (best % GW) * G, tz = GZ + (best / GW | 0) * G; if (best === k) { tx = P.p.x; tz = P.p.z; if (dist[k] > 1.5) break; }
      const dx = tx - C.x, dz = tz - C.z, d = Math.hypot(dx, dz); if (d < .02) break; const s = Math.min(left, d); C.x += dx / d * s; C.z += dz / d * s; left -= s; moved += s; if (best === k) break; }
    return moved;
  };

  /* ---------- takes ---------- */
  const bright = { 1: { amb: .34, sky: 0xffd9a0, gnd: 0x30241a, lamps: 1, moon: .0, tv: 2.4, red: 0 }, 2: { amb: .54, sky: 0x86add0, gnd: 0x10161c, lamps: 0, moon: 62, tv: 1.5, red: 4 } };
  const dress = take => { // swap what the camera sees, without touching the game
    R.one.visible = take === 1; R.two.visible = take === 2; pup.root.visible = S.mode === 'dead' || take === 2 || S.cutting;
    const B = bright[take]; R.amb.intensity = B.amb; R.amb.color.set(B.sky); R.amb.groundColor.set(B.gnd); R.moon.intensity = B.moon; R.tvl.intensity = B.tv; R.red.intensity = B.red + (take === 1 && S.open ? 3 : 0);
    for (const L of R.lights) { L.l.intensity = L.on * B.lamps * L.k; L.bm.color.setScalar(take === 1 ? .25 + L.k : .04); if (take === 1) L.bm.color.multiply(tint); }
    R.bulbs.forEach((b, i) => R.bulbMesh.setColorAt(i, bc.copy(b.c).multiplyScalar(take === 1 ? b.k * .95 : .035))); R.bulbMesh.instanceColor.needsUpdate = true;
    R.flakes.material.opacity = take === 1 ? .12 : .75; scene.fog.density = take === 1 ? .022 : .05; scene.fog.color.set(take === 1 ? 0x0b0906 : 0x0a141c); tape.u.take.value = take;
  };
  const tint = new THREE.Color(1, .86, .6), bc = new THREE.Color();
  const setTake = (n, hard = false) => {
    S.take = n; dress(n); R.moon.shadow.needsUpdate = true; sound.silence(n === 2 && !S.cutting); S.flips++;
    S.tear = hard ? .55 : 1; sound.play('tear' + (1 + Math.floor(Math.random() * 3)), { v: hard ? .4 : .5, bus: 'tape' });
  };
  const flip = () => {
    if (!S.remote || S.cool > 0 || S.cutting || S.mode !== 'play') return;
    P.kick = 1; sound.play('button', { v: .8, bus: 'tape' }); S.cool = .55;
    const other = S.take === 1 ? 2 : 1;
    if (hits(P.p.x, P.p.z, .2, active(other))) { S.tear = .35; line('Something is standing here in the other take. Move, then try again.'); return; }
    setTake(other);
    if (other === 2 && !S.seenIt) { S.seenIt = true; S.asleepT = 7; } else if (other === 1) S.asleepT = Math.min(S.asleepT, 1.5);
  };
  const line = (t, s = 4) => { $('line').textContent = t; $('line').classList.add('on'); S.msgT = s; };

  /* ---------- things to press E on ---------- */
  const things = [
    { p: R.remote.position.clone(), r: 1.9, on: () => !S.remote, label: 'Take the tape remote', do() { S.remote = true; R.remote.visible = false; hand.visible = true; hand.position.y = -.5; sound.play('button', { v: 1, bus: 'tape' }); line('Q or click changes the take.', 7); } },
    { p: V(3.16, 1.02, 2.16), r: 1.8, on: () => true, label: 'Read the page', do: () => read(0) },
    { p: V(-5.46, 1.45, -1.35), r: 1.7, on: () => true, label: 'Read the page', do: () => read(1) },
    { p: V(-6.9, .95, -3.95), r: 1.7, on: () => true, label: 'Read the page', do: () => read(2) },
    { p: V(-1, 1.2, 4.42), r: 1.7, on: () => true, label: 'Open the front door', do() { sound.play('locked', { v: .9, at: V(-1, 1, 4.4) }); line('There is nothing out there. They never shot it.'); } },
    { p: V(-1.4, 1.1, -4.1), r: 1.8, take: 1, on: () => !S.key, label: 'Open the clock', do() { sound.play('locked', { v: .8, at: V(-1.4, 1, -4.1) }); line('Shut tight. Something small and brass is hanging inside.'); } },
    { p: V(-1.4, .62, -4.08), r: 2, take: 2, on: () => !S.key, label: 'Take the workshop key', do() { S.key = true; R.key.visible = false; sound.play('key', { v: .9, bus: 'tape' }); line('Workshop key. The workshop is off the left-hand wall.', 5); S.chime = 1.2; S.asleepT = 0; } },
    { p: V(-5.5, 1.05, -1.85), r: 1.8, take: 1, on: () => !S.open, label: () => S.key ? 'Unlock the workshop' : 'Open the workshop', do() { if (!S.key) { sound.play('locked', { v: 1, at: V(-5.5, 1, -1.9) }); line('Locked.'); return; } S.open = true; S.swing = 0; sound.play('lock', { v: 1, at: V(-5.5, 1, -1.9) }); sound.play('dooropen', { v: .8, at: V(-5.5, 1, -2), delay: .45 }); dress(S.take); } },
    { p: V(-5.45, 1.05, -2.17), r: 1.7, take: 2, on: () => true, label: 'Pull the boards', do() { line('Nailed up. In the other take this is just a door.'); } },
    { p: V(-8.95, 1.25, -2.2), r: 1.7, take: 1, on: () => !S.reel, label: 'Look for the sound reel', do() { line('The label says TAKE 2. The shelf is empty.'); } },
    { p: R.reel.position.clone(), r: 1.8, take: 2, on: () => !S.reel, label: 'Take the sound reel', do() { S.reel = true; R.reel.visible = false; sound.play('coil', { v: .8, bus: 'tape' }); line('The missing sound. Play it on the tape deck by the till.', 6); S.asleepT = 0; } },
    { p: V(3.35, 1.12, 2.1), r: 1.9, on: () => !S.cutting, label: () => S.reel ? 'Play the missing sound' : 'Use the tape deck', do() { if (!S.reel) return line('One empty spool. It is waiting for a reel.'); if (S.take === 2) return line('No power to it in this take.'); startCut(); } },
    { p: V(3.4, 1.1, -4.4), r: 1.95, take: 2, hold: 5.2, on: () => true, label: () => S.cutting ? 'Hold to open the door' : 'Open the back door', do() { if (!S.cutting) line('It turns, but it has no sound, so it does not open.'); } },
  ];
  const read = i => { S.page = i; const q = PAGES[i]; $('pt').textContent = q[0]; $('pb').textContent = q[1]; $('pn').textContent = q[2]; $('page').classList.add('on'); sound.play('paper', { v: .8, bus: 'tape' }); };
  const shut = () => { S.page = null; $('page').classList.remove('on'); sound.play('paper', { v: .5, rate: 1.2, bus: 'tape' }); };
  const fwd = V(0, 0, -1), tv3 = V(0, 0, 0);
  const aim = () => { let best = null, bs = .87; for (const t of things) { if ((t.take && t.take !== S.take) || !t.on()) continue; tv3.copy(t.p).sub(P.p); const d = tv3.length(); if (d > t.r) continue; const s = tv3.dot(fwd) / d + (1 - d / t.r) * .02; if (s > bs) { bs = s; best = t; } } return best; };

  /* ---------- the end of the room: both takes cut together, and the cuts move it ---------- */
  const startCut = () => {
    S.cutting = true; S.cuts = 0; S.nextCut = 3.4; S.prog = 0; R.deckReel.visible = true; C.x = -4.3; C.z = 2; C.pose = 1; S.told = false; S.unseen = 0; sound.play('reel', { v: 1, at: V(3.35, 1.1, 2) }); sound.play('switch', { v: 1, at: V(3.35, 1.1, 2), delay: .7 }); sound.play('sting3', { v: .5, bus: 'tape', delay: 1.4 });
    line('Now both takes have sound. Get to the back door.', 5); dress(S.take); sound.silence(false); placePuppet();
  };
  const resetCut = () => { S.cutting = false; S.reel = true; R.deckReel.visible = false; };
  const cut = () => {
    if (S.prog > .05 && !S.told && S.take === 2) { S.told = true; line('The door goes when the take does. Look behind you, then keep at it.', 4.5); }
    S.cuts++; S.nextCut = Math.max(1.35, 2.5 - S.cuts * .09); setTake(S.take === 1 ? 2 : 1, true); push(P.p, .25, active());
    flood(P.p.x, P.p.z); const d = pathLen(); if (d < 1.0) return die();
    walk(Math.min(d - .75, .55 * ease())); C.pose = 1 + Math.floor(Math.random() * (d < 4 ? 5 : 4)); faceIt(); placePuppet();
    sound.play('knock' + (S.cuts % 5), { v: 1, at: V(C.x, 1, C.z), dull: 2600 }); sound.play(S.cuts % 2 ? 'pluck' : 'pluck2', { v: .55, bus: 'tape', rate: 1 + S.cuts * .012 });
  };

  /* ---------- puppet ---------- */
  const faceIt = () => { C.yaw = Math.atan2(P.p.x - C.x, P.p.z - C.z); };
  const placePuppet = () => { pup.root.position.set(C.x, 0, C.z); pup.root.rotation.y = C.yaw; pup.pose(C.pose); R.moon.shadow.needsUpdate = true; };
  const box3 = [V(0, 1.75, 0), V(0, 1.1, 0), V(0, .4, 0)];
  const inView = () => { if (S.take === 1 && !S.cutting) return false; for (const b of box3) { tv3.set(C.x + b.x, b.y, C.z + b.z).project(cam); if (tv3.z < 1 && Math.abs(tv3.x) < 1.06 && Math.abs(tv3.y) < 1.15) { const L = active(); for (const o of [0, .18, -.18]) { const s = Math.cos(P.yaw) * o, c = -Math.sin(P.yaw) * o; if (clear(P.p.x, P.p.z, C.x + s, C.z + c, L)) return true; } return false; } } return false; };
  const ease = () => S.lost > 3 ? .5 : S.lost > 1 ? .72 : 1; // a little kinder after a few goes at the ending
  const speed = () => .5 + (S.key ? .14 : 0) + (S.open ? .1 : 0) + (S.reel ? .16 : 0);
  let floodT = 0;
  const think = dt => {
    if (S.asleepT > 0 && S.seenIt) { S.asleepT -= dt; if (S.asleepT <= 0) S.awake = true; } if (S.seenIt && S.asleepT <= 0) S.awake = true;
    floodT -= dt; if (floodT <= 0) { floodT = .2; flood(P.p.x, P.p.z); }
    const d = pathLen(), flat = Math.hypot(P.p.x - C.x, P.p.z - C.z); C.seen = inView(); S.unseen = C.seen ? 0 : S.unseen + dt;
    if (S.awake && !C.seen) {
      const hear = S.take === 1 && !S.cutting, sp = hear ? speed() : S.cutting ? .8 * ease() : 1.4, stop = hear ? 1.25 : .55;
      if (d > stop && S.unseen > .12) {
        const m = walk(Math.min(sp * dt, d - stop)); C.stepD += m; if (m > 0) faceIt();
        if (C.stepD > .62) { C.stepD = 0; C.pose = d < 3 ? 2 + Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 3);
          const at = V(C.x, .3, C.z), up = V(C.x, 2.4, C.z), thin = hear ? 1500 : 4200; sound.play('knock' + Math.floor(Math.random() * 5), { v: hear ? .75 : .9, rate: rand(.78, .95), at, dull: thin });
          if (Math.random() < .55) sound.play(Math.random() < .5 ? 'squeak' + (1 + Math.floor(Math.random() * 2)) : 'crack' + (1 + Math.floor(Math.random() * 4)), { v: .5, rate: rand(.6, .8), at: up, dull: thin * 1.6, delay: .09 }); if (Math.random() < .2) sound.play('spring' + (1 + Math.floor(Math.random() * 2)), { v: .3, rate: .7, at: up, dull: 2400, delay: .15 }); }
        placePuppet();
      } else if (hear && S.breath <= 0) { S.breath = rand(2.4, 4); sound.play('breath', { v: 1, rate: .62, at: V(C.x, 1.7, C.z), dull: 1900 }); }
      S.breath = (S.breath || 0) - dt;
      if (!hear && flat < .85 && S.unseen > .5) die();
    }
    if (S.take === 2 || S.cutting) pup.look(cam.position);
    const close = S.awake ? clamp(1 - (flat - 1) / 3.6, 0, 1) : 0; S.near = damp(S.near, S.take === 1 || S.cutting ? close : close * .35, 5, dt);
    // Take 1 lights go down wherever it is standing
    for (const b of R.bulbs) { const q = Math.hypot(b.o.x - C.x, b.o.z - C.z), k = S.awake ? clamp((q - .7) / 1.5, .03, 1) : 1; b.k = damp(b.k, k, 7, dt); }
    for (const L of R.lights) { const q = Math.hypot(L.x - C.x, L.z - C.z), k = S.awake && q < 2.1 ? .16 + .5 * Math.random() * (q / 2.1) : 1; L.k = damp(L.k, k, 12, dt); }
  };
  const die = () => {
    if (S.mode !== 'play') return; S.mode = 'dead'; S.caught = 0; S.deaths++; S.page = null; $('page').classList.remove('on'); $('prompt').textContent = ''; $('line').classList.remove('on'); sound.silence(false);
    for (const k of ['sting1', 'sting2']) sound.play(k, { v: 1, bus: 'tape' }); sound.play('slam', { v: 1, bus: 'tape' }); C.pose = 5; faceIt(); placePuppet(); dress(S.take);
    const h = V(0, 0, 0); pup.head.getWorldPosition(h); S.deadFrom = [P.yaw, P.pitch];
  };
  const again = () => { // everything you have picked up, you keep
    S.mode = 'play'; S.near = 0; S.unseen = 0; S.awake = false; S.asleepT = 6; S.tear = 1; const wasCut = S.cutting; if (wasCut) { resetCut(); S.lost = (S.lost || 0) + 1; } S.take = 1; C.pose = 0; C.yaw = Math.PI; C.x = 3.4; C.z = -3.72;
    if (wasCut) { P.p.set(3.2, 1.62, 3.1); P.yaw = 0; } else { P.p.set(-1, 1.62, 3.55); P.yaw = 0; if (S.reel || S.key) { C.x = 4.2; C.z = -2.6; } } P.pitch = 0; P.v.set(0, 0, 0); placePuppet(); dress(1); sound.silence(false); $('slate').classList.remove('on');
  };

  /* ---------- behind the back door ---------- */
  const crowd = []; let crowdLight;
  const makeCrowd = () => { const g = new THREE.Group(); g.visible = false; scene.add(g); for (const [x, z, p] of [[3.4, -7.6, 3], [2.4, -7.1, 1], [4.5, -7.3, 2], [1.5, -8.2, 4], [3, -8.8, 1], [4.1, -9, 4], [5.5, -8.4, 1]]) { const k = makePuppet({ simple: true }); k.root.position.set(x, 0, z); k.root.rotation.y = Math.atan2(3.4 - x, -4 - z); k.pose(p); g.add(k.root); crowd.push(k); } const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), R.M.floor); f.rotation.x = -Math.PI / 2; f.position.set(3, -.004, -9); f.receiveShadow = true; g.add(f); crowd.g = g; crowdLight = new THREE.PointLight(0x9fc6d8, 0, 9, 1.4); crowdLight.position.set(3.4, 2.8, -6.4); scene.add(crowdLight); };
  makeCrowd();
  const win = () => { S.mode = 'won'; S.won = 0; S.prog = 0; document.body.classList.remove('playing'); $('prompt').textContent = ''; $('ring').style.setProperty('--p', 0); $('line').classList.remove('on'); setTake(2, true); pup.root.visible = false; sound.silence(false); sound.play('dooropen', { v: 1, bus: 'tape' }); sound.play('creak', { v: 1, rate: .6, bus: 'tape', delay: .5 }); for (const k of ['cello', 'cello2', 'furnace', 'monitor', 'tv', 'fridge', 'wind']) sound.loop(k, 0); crowd.g.visible = true; R.exitVoid.visible = false; };

  /* ---------- television: it shows the take you are not in ---------- */
  const tvRT = new THREE.WebGLRenderTarget(256, 208), tvCam = new THREE.PerspectiveCamera(74, 1.23, .1, 30); tvCam.position.set(5.1, 2.75, 4.1); tvCam.lookAt(-1.6, .5, -1.7); R.scr.material.map = tvRT.texture; R.scr.material.color.set(0xd8f0e4);
  const drawTV = () => { const o = S.take === 1 ? 2 : 1, h = hand.visible, f = R.flakes.visible, was = S.cutting; hand.visible = false; dress(o); pup.root.visible = o === 2 || was; const ti = torch.intensity; torch.intensity = 0; R.amb.intensity *= 2.4; R.scr.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(tvRT); renderer.render(scene, tvCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; R.scr.visible = true; torch.intensity = ti; hand.visible = h; R.flakes.visible = f; dress(S.take); };

  /* ---------- one step of the game ---------- */
  const update = dt => {
    S.t += dt; S.cool -= dt; S.tear = Math.max(0, S.tear - dt * (S.cutting ? 4.5 : 3)); const u = tape.u; u.time.value = S.t % 1000; u.tear.value = S.tear * S.tear; u.near.value = S.near;
    if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('line').classList.remove('on');
    const f = Math.floor(S.t * 24), z = n => String(n).padStart(2, '0'); u.burn.value = 1;
    tape.label(`LANTERN PICTURES   WORK PRINT   NOT FOR SHOW\nSC 61  TK ${S.take}${S.take === 2 && !S.cutting ? '  MOS' : ''}   01:${z(12 + Math.floor(f / 1440) % 60)}:${z(Math.floor(f / 24) % 60)}:${z(f % 24)}`);
    if (R.clock.pend) R.clock.pend.rotation.z = Math.sin(S.t * Math.PI) * .13;
    const sec = Math.floor(S.t); if (sec !== S.sec) { S.sec = sec; if (S.mode !== 'menu') sound.play('tick', { v: .32, rate: sec % 2 ? 1.25 : 1.05, at: V(-1.4, 1.4, -4.2) }); }
    if (S.chime > 0 && S.take === 1 && (S.chime -= dt) <= 0) for (let i = 0; i < 3; i++) sound.play('chime', { v: .8, rate: .42, at: V(-1.4, 1.6, -4.2), delay: i * 1.5 });
    const a = R.flakes.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const q = R.sv[i], k = S.take === 2 ? 1 : .12; let y = a.getY(i) + q[1] * dt * k; if (y < 0) y = 3; a.setXYZ(i, a.getX(i) + (q[0] + Math.sin(S.t + q[3]) * .06) * dt * k, y, a.getZ(i) + q[2] * dt * k < -4.4 ? 4.4 : a.getZ(i) + q[2] * dt * k); } a.needsUpdate = true;

    if (S.mode === 'menu') { const q = S.t * .11; cam.position.set(1.2 + Math.sin(q) * 1.1, 1.5, 3.5); cam.lookAt(-.4 + Math.sin(q * .7) * 1.6, 1.2, -4); torch.intensity = 0; return; }
    if (S.mode === 'dead') {
      S.caught += dt; const h = V(0, 0, 0); pup.head.getWorldPosition(h); const e = clamp(S.caught / .16, 0, 1), dx = h.x - P.p.x, dz = h.z - P.p.z, yaw = Math.atan2(-dx, -dz); let dy = yaw - S.deadFrom[0]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      P.yaw = S.deadFrom[0] + dy * e; const D = lerp(.62, .3, clamp((S.caught - .2) / .75, 0, 1)); tv3.set(Math.sin(C.yaw), 0, Math.cos(C.yaw)); cam.position.set(lerp(P.p.x, h.x + tv3.x * D, e), lerp(P.p.y, h.y - .02, e), lerp(P.p.z, h.z + tv3.z * D, e)); const sh = .012 * (1 + S.caught * 2); cam.position.x += rand(-sh, sh); cam.position.y += rand(-sh, sh); cam.lookAt(h.x, h.y - .01, h.z); cam.rotation.z += Math.sin(S.caught * 21) * .035;
      pup.jaw.rotation.x = clamp(S.caught * 2.4, 0, .85); pup.look(cam.position); torch.position.copy(cam.position); torch.position.y += .12; torch.target.position.copy(h); torch.intensity = 1.5; S.near = 1; hand.visible = false;
      if (S.caught > 1.05) { tape.u.fade.value = 0; if (!$('slate').classList.contains('on')) { $('slate').classList.add('on'); $('sn').textContent = 'Going again'; sound.play('switch', { v: .9, bus: 'tape' }); } } if (S.caught > 2.7) { tape.u.fade.value = 1; hand.visible = S.remote; again(); } return;
    }
    if (S.mode === 'won') {
      S.won += dt; const w = S.won, k = clamp(w / 2.4, 0, 1), e = k * k * (3 - 2 * k); R.leaf.rotation.y = e * 1.75; cam.position.lerp(tv3.set(3.4, 1.62, lerp(-3.6, -4.9, clamp((w - 1) / 5, 0, 1))), 1 - Math.exp(-3 * dt)); let dy = 0 - P.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.yaw += dy * (1 - Math.exp(-4 * dt)); P.pitch = damp(P.pitch, .0, 4, dt); cam.rotation.set(P.pitch, P.yaw, 0);
      torch.position.copy(cam.position); torch.position.y -= .15; torch.target.position.set(3.4 + Math.sin(w * 1.1) * .5, 1.5, -8); torch.intensity = w > 3.4 ? 0 : 7; hand.visible = false; const lit = w > 4.3; crowdLight.intensity = lit ? clamp((w - 4.3) * 14, 0, 10) : 0; pup.mats.iris.emissiveIntensity = w > 3.4 ? clamp((w - 3.5) * 1.6, 0, 1.5) : 0;
      if (w > 3.4 && !S.w1) { S.w1 = 1; sound.play('switch', { v: 1, bus: 'tape' }); } if (lit && !S.w2) { S.w2 = 1; sound.play('sting3', { v: .9, bus: 'tape' }); sound.play('sting2', { v: .5, rate: .5, bus: 'tape' }); }
      crowd.forEach((c, i) => { c.look(cam.position); if (w > 5 + i * .16) { const t = clamp((w - 5 - i * .16) * 9, 0, 1); if (!c.turned) { c.turned = 1; sound.play('crack' + (1 + i % 4), { v: .8, rate: .7, bus: 'tape' }); } c.head.rotation.z = t * (i % 2 ? .6 : -.55); } });
      if (w > 7.4) { tape.u.fade.value = 0; if (!S.w3) { S.w3 = 1; sound.play('slam', { v: 1, bus: 'tape' }); $('end').classList.add('on'); document.exitPointerLock?.(); } } return;
    }
    if (S.mode !== 'play') return;
    if (S.page !== null) { P.v.set(0, 0, 0); }
    else { // walking
      const run = keys.ShiftLeft || keys.ShiftRight, sp = run ? 3.5 : 2.25, mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), n = Math.hypot(mx, mz) || 1, s = Math.sin(P.yaw), c = Math.cos(P.yaw);
      P.v.x = damp(P.v.x, (mx * c + mz * s) / n * sp, 11, dt); P.v.z = damp(P.v.z, (-mx * s + mz * c) / n * sp, 11, dt); const ox = P.p.x, oz = P.p.z; P.p.x += P.v.x * dt; P.p.z += P.v.z * dt; push(P.p, .25, active()); const m = Math.hypot(P.p.x - ox, P.p.z - oz); P.stepD += m; P.bob += m * 4.4; P.lean = damp(P.lean, -mx * .012, 6, dt);
      if (P.stepD > (run ? .92 : .74)) { P.stepD = 0; sound.play('step' + Math.floor(Math.random() * 5), { v: run ? .6 : .38, rate: rand(.88, 1.06), at: V(P.p.x, .2, P.p.z) }); if (Math.random() < .1) sound.play('crack' + (1 + Math.floor(Math.random() * 4)), { v: .16, rate: .8, at: V(P.p.x, .1, P.p.z) }); }
    }
    const br = Math.sin(S.t * 1.5) * .006; cam.position.set(P.p.x, P.p.y + Math.sin(P.bob * 2) * .016 + br, P.p.z); cam.rotation.set(P.pitch, P.yaw, P.lean + Math.sin(P.bob) * .0035); cam.updateMatrixWorld(); cam.getWorldDirection(fwd);
    // torch lags behind your eyes a little
    torch.position.copy(cam.position).add(tv3.set(.17, -.17, -.1).applyQuaternion(cam.quaternion)); tv3.copy(cam.position).addScaledVector(fwd, 5); torch.target.position.lerp(tv3, 1 - Math.exp(-13 * dt)); const fl = S.near > .55 && Math.random() < S.near * .16 ? .25 : 1; torch.intensity = P.torchOn ? (S.take === 1 ? 3.4 : 17) * fl : 0;
    P.kick = Math.max(0, P.kick - dt * 3.2); if (S.remote) { const k = Math.sin(P.kick * Math.PI); hand.position.set(.185 + Math.sin(P.bob) * .006 - k * .05, damp(hand.position.y, -.165 + Math.abs(Math.cos(P.bob)) * .006 + k * .05, 9, dt), -.36 - k * .03); hand.rotation.set(.5 + k * .25, .22, .05); hand.btn.position.y = .025 - (k > .6 ? .004 : 0); }
    if (S.open && S.swing < 1) { S.swing = Math.min(1, S.swing + dt * .9); const e = 1 - (1 - S.swing) ** 3; R.wdoor.rotation.y = -e * 1.62; }
    if (S.cutting) for (const s of R.spools) s.rotation.y -= dt * 2.6;

    if (S.page === null) think(dt); if (S.mode !== 'play') return;
    if (S.cutting && S.page === null && (S.nextCut -= dt) <= 0) cut(); if (S.mode !== 'play') return;
    // sound beds
    sound.loop('fridge', .34, { at: V(4.9, .8, .1) }); sound.loop('wind', S.take === 2 ? .5 : .16, { dull: 900 }); sound.loop('furnace', .3, { at: V(-8.8, 1, -4), dull: 700 }); sound.loop('tv', .3 + S.near * .3, { at: R.tvPos }); sound.loop('monitor', S.near * .22, { bus: 'tape' });
    sound.loop('cello', S.cutting ? .5 : S.near > .5 && S.take === 1 ? .16 : 0, { bus: 'tape', rate: S.cutting ? 1 + S.cuts * .012 : .75 }); sound.loop('cello2', S.cutting ? Math.min(.5, S.cuts * .06) : 0, { bus: 'tape', rate: 1 + S.cuts * .02 }); sound.ear(cam.position, fwd);
    // prompt
    const t = S.page === null ? aim() : null; S.aim = t; const lab = t ? (typeof t.label === 'function' ? t.label() : t.label) : ''; const txt = lab ? 'E   ' + lab : ''; if ($('prompt').textContent !== txt) $('prompt').textContent = txt; $('dot').classList.toggle('on', !!t);
    if (S.cutting && t?.hold && keys.KeyE) { S.prog += dt / t.hold / ease(); if (Math.random() < dt * 5) sound.play('crack' + (1 + Math.floor(Math.random() * 4)), { v: .5, bus: 'tape' }); if (S.prog >= 1) win(); } $('ring').style.setProperty('--p', S.cutting ? clamp(S.prog, 0, 1) : 0);
    dress(S.take); pup.mats.iris.emissiveIntensity = S.take === 2 && P.torchOn ? .35 : .15;
  };
  const use = () => { if (S.mode !== 'play') return; if (S.page !== null) return shut(); S.aim?.do(); };

  /* ---------- controls ---------- */
  let locked = false, drag = false;
  const lock = () => { try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch { /* drag to look instead */ } };
  const start = async () => { $('play').disabled = true; await sound.start(); $('play').disabled = false; $('menu').classList.remove('on'); document.body.classList.add('playing'); S.mode = 'play'; S.tear = 1; sound.silence(false); lock(); line('W A S D to walk. Move the mouse to look. E to use things.\nThere is a remote on the counter, by the television.', 9); };
  const pause = on => { if (on && S.mode === 'play') { S.mode = 'paused'; $('pause').classList.add('on'); sound.pause(true); for (const k in keys) keys[k] = false; } else if (!on && S.mode === 'paused') { S.mode = 'play'; $('pause').classList.remove('on'); sound.pause(false); lock(); } };
  const restart = () => { location.reload(); };
  $('play').onclick = start; $('resume').onclick = () => pause(false); $('restart').onclick = restart; $('replay').onclick = restart;
  $('sens').value = sens; $('vol').value = vol; $('sens').oninput = e => save.set('sens', sens = +e.target.value); $('vol').oninput = e => { save.set('vol', vol = +e.target.value); sound.volume(vol); };
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked) pause(true); });
  document.addEventListener('mousemove', e => { if (S.mode !== 'play' || S.page !== null || !(locked || drag)) return; P.yaw -= clamp(e.movementX, -180, 180) * .0021 * sens; P.pitch = clamp(P.pitch - clamp(e.movementY, -180, 180) * .0021 * sens, -1.35, 1.35); });
  canvas.addEventListener('mousedown', e => { if (S.mode !== 'play') return; if (S.page !== null) return shut(); if (!locked) { drag = true; return; } if (e.button === 0 || e.button === 2) flip(); });
  addEventListener('mouseup', () => { drag = false; }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (S.mode === 'paused') pause(false); else if (!locked || e.code === 'KeyP') { document.exitPointerLock?.(); pause(true); } return; } if (S.mode !== 'play') return; keys[e.code] = true; if (['ArrowUp', 'ArrowDown', 'Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyE') use(); if (e.code === 'KeyQ' || e.code === 'Space') { if (S.page === null) flip(); } if (e.code === 'KeyF') { P.torchOn = !P.torchOn; sound.play('switch', { v: .6, bus: 'tape' }); } });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const size = () => { const w = innerWidth, h = innerHeight; tape.size(w * Math.min(devicePixelRatio, 1.5), h * Math.min(devicePixelRatio, 1.5)); cam.aspect = w / h; cam.fov = w / h < 1.2 ? 80 : 68; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  /* ---------- warm both takes up now so the first change of take does not stutter ---------- */
  say('Threading the tape'); placePuppet(); crowd.g.visible = true; for (const n of [2, 1]) { dress(n); pup.root.visible = true; hand.visible = true; torch.intensity = 5; renderer.compile(scene, cam); tape.render(scene, cam); await new Promise(r => setTimeout(r, 10)); } crowd.g.visible = false; hand.visible = false; dress(1); drawTV();

  let last = performance.now(), frame = 0;
  const loop = now => { if (!api.manual) { const dt = clamp((now - last) / 1000, 0, .05); last = now; if (S.mode !== 'paused') { update(dt); if (frame++ % 5 === 0 && S.mode !== 'dead' && S.mode !== 'won') drawTV(); tape.render(scene, cam); } } requestAnimationFrame(loop); };
  const api = { S, P, C, R, keys, update, flip, use, cam, pup, crowd, manual: false, start, render: () => { drawTV(); tape.render(scene, cam); }, info: renderer.info, sound, pathLen, active, hits, dress, things };
  window.sceneMissing = api; requestAnimationFrame(loop);
  $('loading').hidden = true; $('play').hidden = false; $('play').focus();
}
