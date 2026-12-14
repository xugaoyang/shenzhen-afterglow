// All voices are synthesized locally. Construct the graph inside the first
// gesture so that mobile browsers don't start a suspended, inaudible game.
const hz = note => 440 * 2 ** ((note - 69) / 12);
// The same speed and gear can sound distinctly different across the garage.
const cars = [
  { pitch: 1, detune: 1.013, cutoff: 1, exhaust: 1, gain: 1,
    partials: [0, .51, 1, .12, .52, .19, .16, .11, .13, .05, .03] },
  { pitch: 1.23, detune: 1.006, cutoff: 1.18, exhaust: .77, gain: .86,
    partials: [0, .24, .85, .48, .23, .45, .18, .23, .08, .04, .07] },
  { pitch: .81, detune: 1.019, cutoff: .76, exhaust: 1.16, gain: .89,
    partials: [0, .99, .73, .45, .31, .12, .1, .05, .06, .03] }
];

export function makeAudio() {
  let ctx, master, motion, effects, radio, left, right, noise, engine, voices, motorFilter;
  let air, exhaust, tires, boostAir, sea, city, stage, audience, mode = 1, paused = false;
  let outside, walls, indoorRadio, rain, room;
  let last = -1, foot = 0, nextBeat = 0, step = 0;
  let gear = 0, speedBefore = 0, turbo = false, shiftAt = -1, hitAt = -1;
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
  function texture(type, freq, q, bus = motion) {
    const volume = gain(bus, 0), f = filter(volume, type, freq, q);
    const n = randomSource();
    n.loop = true;
    n.connect(f);
    n.start(0, Math.random() * noise.duration);
    return { volume: volume.gain, freq: f.frequency };
  }
  function selectMotor(profile, t) {
    if (voices?.profile === profile) return;
    // Crossfade only on vehicle changes. Never leave the old oscillators running.
    if (voices) {
      smooth(voices.bus.gain, 0, .019);
      for (const o of voices.pair) o.stop(t + .15);
    }
    const harmonics = Float32Array.from(profile.partials);
    const wave = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics);
    const bus = gain(motorFilter, 0);
    const pair = [1, profile.detune].map((ratio, i) => {
      const o = oscillator(wave, 34 * ratio * profile.pitch, i ? gain(bus, .62) : bus);
      o.start();
      return o;
    });
    voices = { profile, pair, bus };
    smooth(bus.gain, profile.gain, .032);
  }

  function makeRain() {
    // Soft, continuous spray with short, scattered impacts. Two independent
    // read heads decorrelate the stereo field without scheduling each drop.
    const rate = 16000, count = rate * 5;
    const buffer = ctx.createBuffer(1, count, rate);
    const data = buffer.getChannelData(0);
    let spray = 0, wash = 0;
    for (let i = 0; i < count; i++) {
      spray += .59 * (Math.random() * 2 - 1 - spray);
      wash += .085 * (spray - wash);
      data[i] = .52 * spray + .43 * wash;
    }
    for (let k = 0; k < 600; k++) {
      const start = Math.floor(Math.random() * count);
      const weight = Math.random() ** 3;
      const strength = .05 + .48 * weight;
      const omega = (1 + Math.random() * .64) * (1.15 - weight * .88);
      let amplitude = strength;
      for (let j = 0; j < 115 + 285 * weight; j++) {
        const tap = Math.sin(omega * j * (1 + .0007 * j));
        data[(start + j) % count] += amplitude * (.52 * tap + Math.random() - .5);
        amplitude *= .965 + .023 * weight;
      }
    }
    const bus = gain(outside, 0);
    const veil = filter(bus, 'lowpass', 4600, .52);
    for (const side of [-1, 1]) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = side < 0 ? .921 : 1;
      source.connect(pan(veil, .62 * side));
      source.start(0, side < 0 ? 0 : 1.72);
    }
    return { level: bus.gain, cutoff: veil.frequency };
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
    indoorRadio = gain(master);
    radio = gain(indoorRadio, 0);
    walls = filter(motion, 'lowpass', Math.min(18000, ctx.sampleRate * .46), .52);
    outside = gain(walls);
    room = rain = voices = null;
    left = pan(radio, -.43);
    right = pan(radio, .43);

    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    engine = gain(outside, 0);
    motorFilter = filter(engine, 'lowpass', 380);
    sea = texture('bandpass', 510, .7, pan(outside, .32));
    city = texture('lowpass', 350, .8, pan(outside, -.38));
    air = texture('lowpass', 1300, .5, outside);
    exhaust = texture('lowpass', 220, .8, outside);
    tires = texture('bandpass', 1450, 8, outside);
    boostAir = texture('bandpass', 1250, .65, outside);
    stage = gain(outside, 0);
    audience = texture('bandpass', 850, 1.1, stage);
    last = -1;
    gear = speedBefore = 0;
    turbo = false;
    shiftAt = hitAt = -1;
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
    smooth(master.gain, mode ? .85 : 0, mode ? .086 : .014);
    smooth(motion.gain, paused ? 0 : 1, paused ? .035 : .072);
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
  function burst(out, t, freq, q, duration, level, attack = .003) {
    const n = randomSource();
    n.connect(filter(envelope(out, t, duration, level, attack), 'bandpass', freq, q));
    n.start(t, Math.random());
    n.stop(t + duration);
  }
  function cheer(out, t, amount) {
    // Stagger the vocal formants and claps so each swell has a distinct onset.
    burst(out, t, 720, 1.2, 1.92, .39 * amount, .27);
    burst(out, t + .11, 1910, 1.5, 1.66, .18 * amount, .34);
    for (let i = 0; i < 3; i++) {
      const start = t + .18 * i + .04 * Math.random();
      const f = 380 + 175 * Math.random();
      tone(out, start, 'triangle', f, .83, .026 * amount, f * 1.53, .25);
      burst(out, start + .12, 1750, .72, .148, .17 * amount);
      burst(out, start + .39, 2140, .85, .115, .13 * amount);
    }
  }
  function play(name) {
    if (!ctx || !mode) return;
    if (paused && ['chime','event','locator','windbell','gulls'].includes(name)) return;
    const t = ctx.currentTime;
    const cooldown = name === 'chime' ? .68 : name === 'event' ? .55 :
      name === 'horn' ? .36 : name === 'crash' ? .2 : .04;
    if (played.has(name) && t - played.get(name) < cooldown) return;
    played.set(name, t);
    const chord = (notes, gap, length, volume) => notes.forEach((n, i) => {
      const start = t + gap * i;
      tone(effects, start, 'sine', hz(n), length, volume);
      tone(effects, start, 'triangle', hz(n + 12), length / 2, volume * .32);
    });
    switch (name) {
      case 'chime':
        // A small two-bar doorbell with a soft metallic overtone.
        for (const [delay, note] of [[0, 88], [.175, 85]]) {
          const f = hz(note);
          tone(motion, t + delay, 'sine', f, .86, .066, f, .009);
          tone(motion, t + delay, 'sine', f * 2.69, .23, .012);
          tone(motion, t + delay + .049, 'sine', f * 1.004, .65, .019);
        }
        break;
      case 'locator':
        tone(motion,t,'sine',hz(83),.092,.105,hz(86),.005);
        tone(motion,t+.019,'sine',hz(95),.062,.028);
        break;
      case 'windbell':
        [78,85,81,90,88,85,93].forEach((n,i)=>{
          const at=t+[0,.24,.39,.75,1.03,1.48,1.86][i];
          tone(motion,at,'sine',hz(n),1.36,.084,hz(n),.005);
          tone(motion,at,'sine',hz(n)*2.72,.39,.016);
        });
        break;
      case 'gulls':
        for(const delay of [0,.28,1.04]){
          tone(motion,t+delay,'triangle',hz(87),.27,.038,hz(77),.044);
          tone(motion,t+delay+.07,'sine',hz(96),.19,.014,hz(88));
        }
        break;
      case 'event':
        tone(motion, t, 'triangle', hz(71), .14, .073, hz(73));
        tone(motion, t + .089, 'sine', hz(78), .31, .077);
        tone(motion, t + .101, 'sine', hz(85), .18, .026);
        break;
      case 'checkpoint': chord([73, 80], .09, .47, .105); break;
      case 'pickup': chord([81, 85, 88], .056, .39, .089); break;
      case 'win': chord([69, 73, 76, 80, 81, 88], .083, 1.1, .1); break;
      case 'fail': chord([66, 64, 61, 54], .145, .68, .105); break;
      case 'click': tone(effects, t, 'sine', 800, .075, .075, 1100); break;
      // Short, dry foley so the same actions are recognisable over traffic.
      case 'swing': case 'dodge':
        burst(effects, t, name==='swing'?960:580, .66, .14, .24, .046);
        burst(effects, t+.04, 1950, .8, .095, .09, .02);
        break;
      case 'block':
        burst(effects,t,615,.85,.116,.4);
        tone(effects,t,'triangle',184,.118,.125,96);
        burst(effects,t+.035,2100,.74,.07,.12);
        break;
      case 'hit':
        burst(effects,t,185,.52,.153,.63);
        burst(effects,t,1940,1,.068,.31);
        tone(effects,t,'sine',124,.16,.29,47);
        break;
      case 'alert':
        tone(effects,t,'triangle',329,.112,.102,233);
        tone(effects,t+.124,'triangle',293,.22,.075,196);
        break;
      case 'down':
        burst(effects,t+.13,440,.55,.32,.38);
        tone(effects,t+.13,'sine',114,.29,.22,39);
        burst(effects,t+.21,1225,.71,.21,.15);
        break;
      case 'horn':
        for (const f of [383, 481]) {
          tone(effects, t, 'triangle', f, .38, .115, f * .985, .033);
          tone(effects, t, 'sine', f * 2, .36, .04, f * 1.97, .037);
        }
        break;
      case 'crowd': cheer(effects, t, .93); break;
      case 'spill':
        // Offset the splash from the collision that knocked the cup over.
        burst(effects, t + .11, 1400, .76, .45, .21, .07);
        for (const [delay, f] of [[.15, 665], [.23, 510], [.31, 375]]) {
          tone(effects, t + delay, 'sine', f, .123, .094, f * 1.68, .01);
        }
        break;
      case 'crash': {
        hitAt = t;
        const power = .46 + .54 * Math.min(speedBefore / 28, 1);
        burst(effects, t, 320, .65, .48, .8 * power);
        burst(effects, t, 3400, 1, .31, .22 * power);
        tone(effects, t, 'triangle', 152, .42, .29 * power, 38);
        burst(effects, t + .067, 810, 2.6, .32, .34 * power);
        tone(effects, t + .045, 'sine', 487, .25, .074 * power, 402);
        break;
      }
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
  }

  // Use one clock for the venue and radio. With Bay FM on, only the crowd
  // joins the track, leaving the radio's drums and bass unobstructed.
  function concert(t) {
    const beat = step % 16;
    if (step % 64 === 8) cheer(stage, .04 + t, .61);
    if (mode === 2) return;
    if (beat === 0 || beat === 6 || beat === 8 || beat === 14) {
      tone(stage, t, 'sine', 122, .38, .21, 46, .01);
      const root = hz(chords[Math.floor(step / 16) % 8][0]);
      tone(stage, t + .05, 'triangle', root * 2, .56, .072);
    }
    if (beat === 4 || beat === 12) {
      burst(stage, t, 1250, 1, .34, .22);
      burst(stage, t + .095, 970, .9, .39, .12);
    }
  }

  function motor(t, state, v) {
    const profile = cars[state.vehicle] || cars[0];
    selectMotor(profile, t);
    const load = state.driving && state.gas;
    const drift = state.driving && state.drift;
    const boost = !!(state.driving && state.boost);
    // Match the dashboard's 28 km/h intervals. A short torque cut and
    // pressure release mark upshifts; coasting downshifts stay quieter.
    const kmh = Math.round(v * 3.6);
    const next = state.speed < 0 ? 1 : Math.min(6, 1 + Math.floor(kmh / 28));
    if (load && gear && next === gear + 1 && t - shiftAt > .28 && t - hitAt > .4) {
      shiftAt = t;
      burst(outside, t, 770 * profile.pitch, .83, .19, .17);
      tone(outside, t, 'sine', 108 * profile.pitch, .15, .093, 53);
    }
    if (boost && !turbo) {
      burst(outside, t, 1260, .94, .49, .21, .09);
      tone(outside, t, 'sine', 374, .52, .035, 977, .11);
    }
    gear = state.driving ? next : 0;
    speedBefore = v;
    turbo = boost;
    const cut = t - hitAt < .16 ? .22 : t - shiftAt < .084 ? .52 : 1;
    const revs = gear <= 1 ? 32 + v * 8.4
      : 65 + gear * 4.1 + (v - (gear - 1) * 28 / 3.6) * 3.95;
    const rpm = (revs + (load ? 10 : 0) + (boost ? 6 : 0) + (drift ? 8 : 0)) * profile.pitch;
    smooth(voices.pair[0].frequency, rpm + .6 * Math.sin(t * 9), .058);
    smooth(voices.pair[1].frequency, rpm * profile.detune, .066);
    smooth(motorFilter.frequency, ((load ? 440 : 160) + rpm * (load ? 4.7 : 2.4)) * profile.cutoff);
    smooth(engine.gain, state.driving ? cut * (load ? .079 : .035) : 0, .026);
    smooth(air.volume, Math.min(.17, v * .0032));
    smooth(exhaust.freq, (130 + v * 7) * profile.pitch);
    smooth(exhaust.volume, state.driving ? cut * (load ? .21 : .07) * profile.exhaust : 0);
    smooth(tires.freq, 930 + 13 * v + 120 * Math.sin(13 * t) + 55 * Math.sin(33 * t), .024);
    smooth(tires.volume, drift ? Math.min(.43, .18 + v * .009) : 0, drift ? .028 : .077);
    smooth(boostAir.freq, 440 + v * 32);
    smooth(boostAir.volume, boost ? .22 : 0);
  }

  function ambience(t, state, speed) {
    const interior = state.room || null;
    if (room !== interior) {
      room = interior;
      const garage = room === 'garage', home = room === 'home';
      const openAir = Math.min(18000, ctx.sampleRate * .46);
      smooth(walls.frequency, !room ? openAir : garage ? 1450 : home ? 530 : 880, .085);
      smooth(outside.gain, !room ? 1 : garage ? .46 : home ? .21 : .33, .12);
      smooth(indoorRadio.gain, !room ? 1 : garage ? .63 : .41, .15);
    }
    const wet = state.weather === 'rain';
    if (wet && !rain) rain = makeRain();
    if (rain) {
      const gust = 1 + .074 * Math.sin(t * .94) + .038 * Math.cos(t * 2.1);
      const spray = state.driving ? .058 + .00096 * Math.min(50, speed) : .094;
      smooth(rain.level, wet ? spray * gust : 0, .33);
      smooth(rain.cutoff, state.driving ? 2700 + Math.min(50, speed) * 37 : 4900, .22);
    }
    smooth(sea.volume, (.08 + .026 * Math.sin(t * .89)) * (state.driving ? .33 : 1));
    const traffic = Math.pow(.5 + .5 * Math.sin(.78 * t + Math.sin(.29 * t)), 4);
    const activity = state.weather === 'night' ? .64 : state.weather === 'day' ? 1.1 : 1;
    smooth(city.freq, 230 + 440 * traffic, .18);
    smooth(city.volume, (.067 + .11 * traffic) * (state.driving ? .44 : 1) * activity, .36);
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
    const crowd = Math.min(1, Math.max(0, state.crowd || 0));
    smooth(stage.gain, crowd * .72, .19);
    smooth(audience.volume, .105 + .034 * Math.sin(t * 1.75), .14);
    if (mode === 2 || crowd > .005) {
      if (nextBeat < t) nextBeat = t + .01;
      while (nextBeat < t + .35) {
        if (mode === 2) music(nextBeat + (step % 2 ? .012 : 0));
        if (crowd > .005) concert(nextBeat);
        step = (step + 1) % 256;
        nextBeat += tick;
      }
    }
    const speed = Math.abs(state.speed || 0);
    motor(t, state, state.driving ? speed : 0);
    ambience(t, state, speed);
    if (!state.driving && speed > .2) {
      foot += dt * Math.min(3.9, speed * .67);
      if (foot >= 1) {
        foot -= 1;
        burst(motion, t, (room ? 825 : 510) + Math.random() * 170, .75, .13, .2);
        tone(motion, t, 'sine', 124, .14, room ? .074 : .095, 61);
        if (!room && state.weather === 'rain') burst(motion, t + .018, 1630, .92, .19, .12);
      }
    }
  }

  return { unlock, setMode, update, play };
}
