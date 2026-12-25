// The tape. Everything you see is drawn small, then played back through a worn-out VHS deck.
import * as THREE from 'three';

export function makeTape(renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const strip = document.createElement('canvas'); strip.width = 1024; strip.height = 96;
  const sx = strip.getContext('2d'), st = new THREE.CanvasTexture(strip); st.colorSpace = THREE.NoColorSpace;
  const u = {
    t: { value: rt.texture }, strip: { value: st }, res: { value: new THREE.Vector2() }, time: { value: 0 }, tear: { value: 0 }, near: { value: 0 }, take: { value: 1 },
    fade: { value: 1 }, burn: { value: 0 }, white: { value: 0 }, aspect: { value: 1.6 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
    varying vec2 v; uniform sampler2D t, strip; uniform vec2 res; uniform float time, tear, near, take, fade, burn, white, aspect;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h(vec2(i, 7.)), h(vec2(i + 1., 7.)), f); }
    vec3 tone(vec3 c){ c *= 1.05; return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14), 0., 1.); }
    vec3 get(vec2 p){ return pow(tone(texture2D(t, clamp(p, .001, .999)).rgb), vec3(1./2.2)); }
    const mat3 toY = mat3(.299,.596,.211, .587,-.274,-.523, .114,-.322,.312), toR = mat3(1.,1.,1., .956,-.272,-1.106, .621,-.647,1.703);
    void main(){
      vec2 p = v, c = v - .5; p = .5 + c * (1. + .045 * dot(c, c) * 2.);
      float line = floor(p.y * 480.), T = floor(time * 30.);
      // the picture never holds quite still
      float j = (h(vec2(line, T)) - .5) * .0011 + sin(p.y * 9. + time * 1.7) * .0005;
      float band = smoothstep(.11, 0., abs(fract(p.y + time * .037) - .5)) * (.0012 + near * .012);
      j += band * (h(vec2(line, T + 3.)) - .3) * 2.;
      float bot = smoothstep(.028, .0, p.y); j += bot * (.03 + .03 * n1(time * 7.)) * (h(vec2(line, T)) + .4);
      float ripple = tear * (n1(p.y * 9. + T) - .5) * .5 + tear * (h(vec2(line, T)) - .5) * .12; j += ripple;
      p.x += j; p.y = mix(p.y, fract(p.y + tear * .35 * n1(T)), step(.3, tear));
      float px = 1. / res.x;
      vec3 a = get(p), y0 = toY * a, l = toY * get(p - vec2(px * 1.6, 0.)), r = toY * get(p + vec2(px * 1.6, 0.));
      float Y = y0.x * 1.7 - (l.x + r.x) * .35;                    // ringing round hard edges
      vec2 C = vec2(0.); float w = 0.;                              // colour smears sideways and lags
      for (int i = -4; i <= 4; i++) { float k = exp(-float(i*i) * .09); C += (toY * get(p + vec2((float(i) * 2.1 - 2.5) * px, 0.))).yz * k; w += k; }
      C /= w;
      float g = h(v * res + T) - .5, sl = h(vec2(floor(v.x * 90.), line + T * 3.)) - .5;
      Y += g * .055 + sl * .02 * (1. + near * 3.); C += (vec2(h(vec2(line, T)), h(vec2(line + 9., T))) - .5) * (.012 + near * .05);
      float drop = step(.9985 - near * .004 - tear * .06, h(vec2(line, T * 1.3))) * step(h(vec2(line, T + 5.)), v.x) * step(v.x, h(vec2(line, T + 5.)) + .16 * h(vec2(line, T + 8.)));
      Y = mix(Y, .85, drop * .7); Y += band * 6. * h(v * res * .5 + T) * near + bot * h(vec2(floor(v.x * 160.), line + T)) * .5 + tear * (h(v * res * vec2(.2, 1.) + T) - .4) * .7;
      if (take < 1.5) { C = C * .92 + vec2(.012, -.014) * (1. - Y); Y = pow(max(Y, 0.), 1.04) * 1.03 + .012; }
      else { C = C * .74 + vec2(-.028, .006); Y = pow(max(Y, 0.), .97) * 1.0 + .018; }
      vec3 o = toR * vec3(Y, C);
      // burned-in strip, as on a print that must not leave the building
      vec2 q = vec2((v.x - .5) * aspect / 1.02 + .5, (v.y - .055) / (.096 / 1.02 * 1.)); q.x += j * .5;
      if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float s = texture2D(strip, q).r; float s2 = texture2D(strip, q - vec2(.0022, -.02)).r; o = mix(o, vec3(0.), s2 * .55 * burn); o = mix(o, vec3(.82, .85, .8), s * .82 * burn); }
      o *= .93 + .07 * sin(v.y * 480. * 3.14159 * 2.);
      vec2 e = abs(c) * vec2(2.); float cr = length(max(e - vec2(1. - .07 / aspect, .93), 0.) * vec2(aspect, 1.)) / .07; o *= smoothstep(1., .82, cr);
      o *= 1. - .42 * pow(length(c * vec2(1.05, 1.15)) * 1.25, 3.);
      o = mix(o, vec3(.93, .97, .95), white); o *= fade;
      gl_FragColor = vec4(o, 1.);
    }`,
  });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  let last = '';
  return {
    u, rt,
    size(w, h) { const H = 600, W = Math.round(H * w / h); rt.setSize(W, H); u.res.value.set(W, H); u.aspect.value = w / h; renderer.setSize(w, h, false); },
    label(text) { if (text === last) return; last = text; sx.fillStyle = '#000'; sx.fillRect(0, 0, 1024, 96); sx.fillStyle = '#fff'; sx.textAlign = 'center'; sx.font = '34px "VT323", monospace'; text.split('\n').forEach((l, i) => sx.fillText(l, 512, 38 + i * 38)); st.needsUpdate = true; },
    render(scene, camera) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(sc, cam); },
  };
}
