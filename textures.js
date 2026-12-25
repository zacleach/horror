// Every surface in the shop is painted here in code, so there are no image files to load.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const reseed = n => { seed = n; };
export const pick = a => a[Math.floor(rnd() * a.length)];
export const span = (a, b) => a + (b - a) * rnd();

// Tileable value noise
const P = new Uint8Array(65536).map(() => rnd() * 256);
const at = (x, y, w) => P[(((x % w) + w) % w) * 131 + (((y % w) + w) % w) * 977 & 65535] / 255;
export function noise(x, y, w) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (at(X, Y, w) * (1 - a) + at(X + 1, Y, w) * a) * (1 - b) + (at(X, Y + 1, w) * (1 - a) + at(X + 1, Y + 1, w) * a) * b;
}
export function fbm(x, y, w, oct = 5) {
  let s = 0, a = .5;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y, w); x *= 2; y *= 2; w *= 2; a *= .5; }
  return s;
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// fn(u, v) returns [r, g, b, height], all 0..1
function paint(size, fn, repeat = [1, 1], bump = true) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const c = mk(), h = mk(), cx = c.getContext('2d'), hx = h.getContext('2d');
  const ci = cx.createImageData(size, size), hi = hx.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const p = fn(x / size, y / size);
    ci.data[i] = clamp(p[0]) * 255; ci.data[i + 1] = clamp(p[1]) * 255; ci.data[i + 2] = clamp(p[2]) * 255; ci.data[i + 3] = 255;
    hi.data[i] = hi.data[i + 1] = hi.data[i + 2] = clamp(p[3]) * 255; hi.data[i + 3] = 255;
  }
  cx.putImageData(ci, 0, 0); hx.putImageData(hi, 0, 0);
  const wrap = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: wrap(c, true), bumpMap: bump ? wrap(h, false) : null };
}

export function floorboards(repeat) {
  const n = 7;
  return paint(1024, (u, v) => {
    const row = Math.floor(u * n), f = u * n - row, off = at(row, 3, 64);
    const seg = Math.floor((v + off) * 2), g = (v + off) * 2 - seg, id = at(row * 5 + 1, seg % 2 + 9, 256);
    const grain = fbm(u * 64, v * 4 + id * 8, 64, 4), fine = noise(u * 256, v * 16, 256);
    const wear = fbm(u * 5, v * 5, 5, 4);
    let k = .32 + .3 * grain + .1 * fine + (id - .5) * .22 + (wear - .45) * .35;
    const gap = Math.min(f, 1 - f) * 90 / n * 1.6, end = Math.min(g, 1 - g) * 160;
    const e = clamp(Math.min(gap, end)); k *= mix(.18, 1, e);
    const nail = Math.hypot((f - .5) * 1 / n - Math.sign(f - .5) * .045, (g < .5 ? g : 1 - g) * .5 - .012) < .0024 ? .35 : 1;
    k *= nail;
    return [k * .82, k * .57, k * .37, e * (.55 + grain * .35)];
  }, repeat);
}

export function wallpaper(repeat, hue) {
  // Faded stripes with a small printed sprig
  return paint(1024, (u, v) => {
    const s = Math.sin(u * Math.PI * 2 * 8), stripe = s > .15 ? 1 : 0;
    const cu = (u * 8 + .25) % 1 - .5, row = Math.floor(v * 6 + (Math.floor(u * 8 + .25) % 2) * .5);
    const cv = (v * 6 + (Math.floor(u * 8 + .25) % 2) * .5) - row - .5;
    const r = Math.hypot(cu, cv * 1.33), a = Math.atan2(cv, cu);
    const flower = r < .11 + .055 * Math.cos(a * 5) ? 1 : (Math.abs(cu + Math.sin(cv * 9) * .05) < .016 && Math.abs(cv) < .42 ? .7 : 0);
    const stain = fbm(u * 4, v * 4, 4, 5), damp = clamp((stain - .5) * 4), dirt = fbm(u * 40, v * 40, 40, 3);
    let k = .5 + stripe * .1 + (dirt - .5) * .16; k *= mix(1, .55, damp);
    const f = flower * .5;
    return [k * mix(hue[0], hue[3], f), k * mix(hue[1], hue[4], f), k * mix(hue[2], hue[5], f), .5 + dirt * .2 + flower * .06];
  }, repeat);
}

export function plaster(repeat, tint = [1, .96, .88]) {
  return paint(512, (u, v) => {
    const a = fbm(u * 6, v * 6, 6, 6), crack = Math.abs(fbm(u * 5 + 3, v * 5, 5, 5) - .5), c = clamp(crack * 40);
    const k = (.5 + .4 * a) * mix(.74, 1, c);
    return [k * tint[0], k * tint[1], k * tint[2], c * .5 + a * .5];
  }, repeat);
}

export function wood(repeat, tint = [.6, .4, .25], dark = 1) {
  return paint(512, (u, v) => {
    const warp = fbm(u * 3, v * 3, 3, 3) * .5, g = fbm(u * 48 + warp * 14, v * 3, 48, 4), f = noise(u * 256, v * 12, 256);
    const ring = .5 + .5 * Math.sin((u * 8 + warp * 4) * 6.283);
    const k = (.35 + .5 * g + .13 * f + .12 * ring) * dark, sc = noise(u * 30, v * 200, 200) > .93 ? .85 : 1;
    return [k * tint[0] * sc * 1.5, k * tint[1] * sc * 1.5, k * tint[2] * sc * 1.5, g * .7 + f * .3];
  }, repeat);
}

export function cloth(repeat, tint) {
  return paint(512, (u, v) => {
    const weave = (.5 + .5 * Math.sin(u * 512)) * .25 + (.5 + .5 * Math.sin(v * 512)) * .25, n = fbm(u * 12, v * 12, 12, 5), moth = fbm(u * 9 + 5, v * 9, 9, 4) > .66 ? .35 : 1;
    const k = (.35 + weave * .5 + n * .55) * moth;
    return [k * tint[0], k * tint[1], k * tint[2], weave + n * .5];
  }, repeat);
}

export function metal(repeat, tint = [.6, .6, .58]) {
  return paint(512, (u, v) => {
    const n = fbm(u * 8, v * 8, 8, 6), rust = clamp((fbm(u * 6 + 2, v * 6, 6, 5) - .52) * 7), s = noise(u * 300, v * 8, 300) * .12;
    const k = .55 + n * .35 + s;
    return [mix(k * tint[0], .34 * k, rust), mix(k * tint[1], .2 * k, rust), mix(k * tint[2], .11 * k, rust), n * .6 + rust * .4];
  }, repeat);
}

// Canvas helper for anything with lettering on it
export function card(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.canvas = c; t.ctx = x;
  return t;
}

export function missingCard(top, bottom, small) {
  return card(1024, 768, (x, w, h) => {
    x.fillStyle = '#6f756c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '230,235,220' : '20,26,22'},${rnd() * .09})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
    x.fillStyle = '#dfe2d2'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 190px "Stardos Stencil", serif'; x.fillText(top, w / 2, h * .37, w * .88); x.fillText(bottom, w / 2, h * .63, w * .92);
    if (small) { x.font = '34px "Courier Prime", monospace'; x.fillText(small, w / 2, h * .85); }
    x.strokeStyle = 'rgba(230,235,220,.3)'; for (let i = 0; i < 7; i++) { const a = rnd() * w; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + span(-9, 9), h); x.stroke(); }
  });
}
