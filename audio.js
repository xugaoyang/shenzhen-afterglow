// All voices are synthesized locally. Construct the graph inside the first
// gesture so that mobile browsers don't start a suspended, inaudible game.
const hz = note => 440 * 2 ** ((note - 69) / 12);

export function makeAudio() {
  let ctx, master, motion, effects, radio, left, right, noise, engine, voices, motorFilter;
  let air, exhaust, tires, boostAir, sea, mode = 1, paused = false;
  let last = -1, foot = 0, nextBeat = 0, step = 0;
  const played = new Map();
  const gain = (out, level = 1) => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(out);
    return g;
  };
  const filter = (out, type, frequency, q = .7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.connect(out);
    return f;
  };
  function pan(out, position) {
    if (!ctx.createStereoPanner) return out;
    const p = ctx.createStereoPanner();
    p.pan.value = position;
    p.connect(out);
    return p;
  }
  function oscillator(type, freq, out) {
    const o = ctx.createOscillator();
    if (typeof type === 'string') o.type = type;
    else o.setPeriodicWave(type);
    o.frequency.value = freq;
    o.connect(out);
    return o;
  }
  function randomSource() {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    return src;
  }
  function texture(type, freq, q) {
    const volume = gain(motion, 0), f = filter(volume, type, freq, q);
    const n = randomSource();
    n.loop = true;
    n.connect(f);
    n.start(0, Math.random() * noise.duration);
    return { volume: volume.gain, freq: f.frequency };
  }
  function setup() {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.ratio.value = 4;
    compressor.knee.value = 8;
    compressor.connect(ctx.destination);
    master = gain(compressor, 0);
    motion = gain(master, 0);
    effects = gain(master);
    radio = gain(master, 0);
    left = pan(radio, -.43);
    right = pan(radio, .43);

    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // An uneven pulse train gives the motor a rough edge at low rpm.
    const partials = Float32Array.of(0, .51, 1, .12, .52, .19, .16, .11, .13, .05, .03);
    engine = gain(motion, 0);
    motorFilter = filter(engine, 'lowpass', 380);
    const wave = ctx.createPeriodicWave(new Float32Array(partials.length), partials);
    voices = [1, 1.013].map((ratio, i) => {
      const o = oscillator(wave, 34 * ratio, i ? gain(motorFilter, .62) : motorFilter);
      o.start();
      return o.frequency;
    });
    sea = texture('bandpass', 510, .7);
    air = texture('lowpass', 1300, .5);
    exhaust = texture('lowpass', 220, .8);
    tires = texture('bandpass', 1450, 4);
    boostAir = texture('bandpass', 1250, .65);
    last = -1;
    played.clear();
    nextBeat = ctx.currentTime;
    mix();
  }
  function unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new Context();
        setup();
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {
      ctx?.close?.().catch(() => {});
      ctx = null;
    }
  }
  function smooth(param, value, tc = .05) {
    param.setTargetAtTime(value, ctx.currentTime, tc);
  }
  function mix() {
    if (!ctx) return;
    smooth(master.gain, mode ? .85 : 0, .014);
    smooth(motion.gain, paused ? 0 : 1, .035);
    smooth(radio.gain, !paused && mode === 2 ? .7 : 0, .055);
  }
  function setMode(value) {
    mode = value;
    mix();
  }

  // One-shot voices stop at the end of the envelope. The scheduler never
  // uses a JS timer and drops missed beats instead of replaying a backlog.
  function envelope(out, t, duration, level, attack) {
    const v = gain(out, 0);
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(level, t + attack);
    v.gain.exponentialRampToValueAtTime(.0001, t + duration);
    return v;
  }
  function tone(out, t, type, freq, duration, level, glide = freq, attack = .006) {
    const o = oscillator(type, freq, envelope(out, t, duration, level, attack));
    if (glide !== freq) {
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(glide, t + duration * .52);
    }
    o.start(t);
    o.stop(t + duration);
  }
  function burst(out, t, freq, q, duration, level) {
    const n = randomSource();
    n.connect(filter(envelope(out, t, duration, level, .003), 'bandpass', freq, q));
    n.start(t, Math.random());
    n.stop(t + duration);
  }
  function play(name) {
    if (!ctx || !mode) return;
    const t = ctx.currentTime;
    const cooldown = name === 'horn' ? .36 : name === 'crash' ? .2 : .04;
    if (played.has(name) && t - played.get(name) < cooldown) return;
    played.set(name, t);
    const chord = (notes, gap, length, volume) => notes.forEach((n, i) => {
      const start = t + gap * i;
      tone(effects, start, 'sine', hz(n), length, volume);
      tone(effects, start, 'triangle', hz(n + 12), length / 2, volume * .32);
    });
    switch (name) {
      case 'checkpoint': chord([73, 80], .09, .47, .105); break;
      case 'pickup': chord([81, 85, 88], .056, .39, .089); break;
      case 'win': chord([69, 73, 76, 80, 81, 88], .083, 1.1, .1); break;
      case 'fail': chord([66, 64, 61, 54], .145, .68, .105); break;
      case 'click': tone(effects, t, 'sine', 800, .075, .075, 1100); break;
      case 'horn':
        for (const f of [383, 481]) {
          tone(effects, t, 'triangle', f, .38, .115, f * .985, .033);
          tone(effects, t, 'sine', f * 2, .36, .04, f * 1.97, .037);
        }
        break;
      case 'crash':
        burst(effects, t, 320, .65, .48, .84);
        burst(effects, t, 3400, 1, .31, .24);
        tone(effects, t, 'triangle', 152, .42, .29, 38);
        break;
      case 'door':
        burst(effects, t, 2300, 1.3, .11, .22);
        burst(effects, t + .12, 510, .9, .23, .6);
        tone(effects, t + .12, 'sine', 110, .23, .21, 58);
        break;
      case 'camera':
        burst(effects, t, 5500, 1.4, .085, .36);
        burst(effects, t + .084, 2200, .8, .15, .24);
        tone(effects, t + .08, 'sine', 760, .09, .052, 440);
        break;
    }
  }

  // Bay FM • 104 BPM. Bass roots and close-voiced upper structures.
  const chords = [
    [38, 57, 61, 64, 66], [37, 56, 57, 61, 64],
    [42, 57, 61, 64, 68], [40, 56, 59, 61, 64],
    [38, 57, 61, 64, 66], [37, 56, 57, 61, 64],
    [35, 54, 57, 61, 62], [40, 56, 59, 64, 66]
  ];
  const lead = [
    {2: 76, 5: 73, 8: 69, 14: 71}, {2: 73, 8: 68, 11: 69},
    {0: 73, 6: 76, 10: 80, 12: 76}, {2: 71, 7: 68},
    {4: 69, 6: 73, 11: 76, 14: 78}, {3: 76, 6: 73, 10: 69},
    {0: 71, 3: 73, 6: 74, 10: 78}, {0: 76, 6: 71, 12: 68, 14: 69}
  ];
  const tick = 60 / 104 / 4;
  function music(t) {
    const i = step % 16, bar = Math.floor(step / 16) % 8;
    const notes = chords[bar], root = notes[0];
    if (i % 4 === 0) {
      tone(radio, t, 'sine', 149, .31, .23, 42, .003);
      burst(radio, t, 1800, .7, .034, .11);
    }
    if (i === 4 || i === 12) {
      burst(radio, t, 2100, .85, .24, .2);
      burst(radio, t + .016, 4100, 1.2, .16, .083);
      tone(radio, t, 'sine', 235, .17, .07, 150);
    }
    if (i % 2 === 0) burst(radio, t, 8500, 1.1, i % 4 ? .16 : .065, i % 4 ? .073 : .031);
    if ([0, 3, 6, 8, 10, 14].includes(i)) {
      const f = hz(root + (i === 3 || i === 10 ? 12 : 0));
      tone(radio, t, 'triangle', f, .48, .102, f, .012);
    }
    if (i === 0 || i === 8) {
      for (let n = 1; n < notes.length; n++) {
        const f = hz(notes[n]);
        tone(n % 2 === 0 ? left : right, t, 'triangle', f, tick * 14, .036, f * 1.007, .16);
      }
    }
    if (step >= 128 && lead[bar][i]) {
      const f = hz(lead[bar][i]);
      tone(radio, t, 'triangle', f, .73, .06, f * .998, .013);
      tone(right, t + 3 * tick, 'sine', f, .52, .025);
    } else if (step < 128 && i % 4 === 2) {
      tone(radio, t, 'sine', hz(notes[1 + Math.floor(i / 4)] + 12), .6, .036);
    }
    step = (step + 1) % 256;
  }

  function update(state) {
    if (paused !== !!state.paused) {
      paused = !!state.paused;
      mix();
    }
    if (!ctx || !mode || paused || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t < last + .022) return;
    const dt = Math.min(.1, t - last);
    last = t;
    if (mode === 2) {
      if (nextBeat < t) nextBeat = t + .01;
      while (nextBeat < t + .35) {
        music(nextBeat + (step % 2 ? .012 : 0));
        nextBeat += tick;
      }
    }
    const speed = Math.abs(state.speed || 0);
    const load = state.driving && state.gas;
    const v = state.driving ? speed : 0;
    const rpm = 34 + Math.min(v, 13) * 4.85 + Math.max(0, v - 13) * 1.25
              - Math.min(4, Math.floor(v / 13)) * 8 + (load ? 11 : 0);
    smooth(voices[0], rpm + .6 * Math.sin(t * 9), .085);
    smooth(voices[1], rpm * 1.013, .093);
    smooth(motorFilter.frequency, (load ? 600 : 240) + v * 10);
    smooth(engine.gain, state.driving ? (load ? .072 : .035) : 0);
    smooth(sea.volume, (.08 + .026 * Math.sin(t * .89)) * (state.driving ? .33 : 1));
    smooth(air.volume, Math.min(.17, v * .0032));
    smooth(exhaust.freq, 130 + v * 7);
    smooth(exhaust.volume, state.driving ? (load ? .21 : .07) : 0);
    smooth(tires.freq, 1330 + 305 * Math.sin(8 * t));
    smooth(tires.volume, state.drift ? Math.min(.25, v * .018) : 0);
    smooth(boostAir.freq, 440 + v * 32);
    smooth(boostAir.volume, state.driving && state.boost ? .22 : 0);
    if (!state.driving && speed > .2) {
      foot += dt * Math.min(3.9, speed * .67);
      if (foot >= 1) {
        foot -= 1;
        burst(motion, t, 510 + Math.random() * 170, .75, .13, .2);
        tone(motion, t, 'sine', 124, .14, .095, 61);
      }
    }
  }

  return { unlock, setMode, update, play };
}
