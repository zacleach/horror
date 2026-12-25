// Real recordings only. Take 1 has sound. Take 2 was never recorded, so its whole channel is shut.
const NAMES = 'fridge wind furnace tv monitor cello cello2 tear1 tear2 tear3 sting1 sting2 sting3 pluck pluck2 step0 step1 step2 step3 step4 knock0 knock1 knock2 knock3 knock4 squeak1 squeak2 spring1 spring2 crack1 crack2 crack3 crack4 key lock dooropen doorclose paper tick chime gong switch slam breath locked creak reel coil button'.split(' ');
export function makeAudio() {
  let cx, master, world, tape, wet, buf = {}, loops = {}, vol = .8;
  const files = {};
  const api = {
    ready: false, log: [],
    async load(tick) { let n = 0; await Promise.all(NAMES.map(async k => { try { files[k] = await (await fetch('snd/' + k + '.mp3')).arrayBuffer(); } catch (e) { console.warn('sound missing', k); } tick(++n / NAMES.length); })); },
    async start() {
      if (cx) { cx.resume(); return; }
      cx = new (window.AudioContext || window.webkitAudioContext)(); master = cx.createGain(); master.gain.value = vol;
      const comp = cx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master.connect(comp).connect(cx.destination);
      world = cx.createGain(); tape = cx.createGain(); world.connect(master); tape.connect(master);
      const len = cx.sampleRate * .9, ir = cx.createBuffer(2, len, cx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
      const cv = cx.createConvolver(); cv.buffer = ir; wet = cx.createGain(); wet.gain.value = .3; wet.connect(cv).connect(world);
      await Promise.all(Object.keys(files).map(async k => { try { buf[k] = await cx.decodeAudioData(files[k]); } catch (e) { console.warn('sound broken', k); } }));
      api.ready = true;
    },
    volume(v) { vol = v; if (master) master.gain.setTargetAtTime(v, cx.currentTime, .03); },
    silence(on, fast = true) { if (world) world.gain.setTargetAtTime(on ? 0 : 1, cx.currentTime, fast ? .004 : .25); api.silent = on; },
    ear(p, f) { if (!cx) return; const l = cx.listener, t = cx.currentTime; if (l.positionX) { l.positionX.setValueAtTime(p.x, t); l.positionY.setValueAtTime(p.y, t); l.positionZ.setValueAtTime(p.z, t); l.forwardX.setValueAtTime(f.x, t); l.forwardY.setValueAtTime(f.y, t); l.forwardZ.setValueAtTime(f.z, t); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } },
    play(k, { v = 1, rate = 1, at, dull = 0, bus = 'world', delay = 0, wetness = 1 } = {}) {
      api.log.push(k); if (api.log.length > 60) api.log.shift();
      if (!api.ready || !buf[k]) return;
      const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = v; let o = s;
      if (dull) { const f = cx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull; o = o.connect(f); }
      o = o.connect(g); if (at) { const p = pan(at); o = o.connect(p); }
      o.connect(bus === 'tape' ? tape : world); if (bus !== 'tape' && wetness) o.connect(wet); s.start(cx.currentTime + delay);
    },
    loop(k, v, { at, dull, bus = 'world', rate = 1 } = {}) {
      if (!api.ready || !buf[k]) return;
      let L = loops[k];
      if (!L) { const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = buf[k]; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; let o = s; if (dull) { const f = cx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull; o = o.connect(f); } o = o.connect(g); if (at) o = o.connect(pan(at)); o.connect(bus === 'tape' ? tape : world); s.start(); L = loops[k] = { g, s }; }
      L.g.gain.setTargetAtTime(v, cx.currentTime, .15); L.s.playbackRate.setTargetAtTime(rate, cx.currentTime, .3);
    },
    pause(on) { if (cx) on ? cx.suspend() : cx.resume(); },
  };
  const pan = p => { const n = cx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1.1; n.rolloffFactor = 1.15; if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z); return n; };
  return api;
}
