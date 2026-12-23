import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const BIT_DEPTH = 16;

const BPM = 120;
const BEATS_PER_BAR = 4;
const TOTAL_BARS = 24;
const BEAT_SEC = 60 / BPM; // 0.5 s
const BAR_SEC = BEAT_SEC * BEATS_PER_BAR; // 2.0 s
const DURATION_SEC = TOTAL_BARS * BAR_SEC; // 48.0 s
const TOTAL_SAMPLES = Math.round(SAMPLE_RATE * DURATION_SEC);

// Deterministic PRNG (Mulberry32) so regenerated tracks are bit-identical
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4-bar chord progression: Am - F - C - G (repeats 6 times across 24 bars)
const CHORDS = [
  {
    name: 'Am',
    subHz: 55.0, // A1
    padHz: [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
    pluckHz: [440.0, 523.25, 659.25, 523.25],
  },
  {
    name: 'F',
    subHz: 43.65, // F1
    padHz: [174.61, 220.0, 261.63, 329.63, 440.0], // Fmaj7
    pluckHz: [349.23, 440.0, 523.25, 440.0],
  },
  {
    name: 'C',
    subHz: 65.41, // C2
    padHz: [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
    pluckHz: [523.25, 659.25, 783.99, 659.25],
  },
  {
    name: 'G',
    subHz: 49.0, // G1
    padHz: [196.0, 246.94, 293.66, 329.63, 392.0], // G6
    pluckHz: [392.0, 493.88, 587.33, 493.88],
  },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Simple 1-pole low-pass filter helper
function makeLowPass() {
  let y = 0;
  return (x, cutoffHz) => {
    const clamped = clamp(cutoffHz, 40, SAMPLE_RATE * 0.45);
    const rc = 1 / (2 * Math.PI * clamped);
    const dt = 1 / SAMPLE_RATE;
    const alpha = dt / (rc + dt);
    y += alpha * (x - y);
    return y;
  };
}

// Simple 1-pole high-pass filter helper
function makeHighPass() {
  let y = 0;
  let prevX = 0;
  return (x, cutoffHz) => {
    const clamped = clamp(cutoffHz, 20, SAMPLE_RATE * 0.45);
    const rc = 1 / (2 * Math.PI * clamped);
    const dt = 1 / SAMPLE_RATE;
    const alpha = rc / (rc + dt);
    y = alpha * (y + x - prevX);
    prevX = x;
    return y;
  };
}

// Precompute stereo buffers
const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

const rng = createRng(20261223);

// Helper to add a stereo sample safely
function addStereo(idx, l, r) {
  if (idx >= 0 && idx < TOTAL_SAMPLES) {
    left[idx] += l;
    right[idx] += r;
  }
}

// 1. Soft Pad + Sub Bass (continuous across 24 bars)
function renderHarmonicBed() {
  const padLpL = makeLowPass();
  const padLpR = makeLowPass();

  // Track smooth frequency interpolation for sub bass to avoid clicks on bar changes
  let subPhase = 0;
  let subPhase2 = 0;

  // Voice phases for 5 pad notes (left & right detuned pairs)
  const voiceCount = 5;
  const phaseL = new Float64Array(voiceCount);
  const phaseR = new Float64Array(voiceCount);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const barFloat = t / BAR_SEC;
    const barIdx = Math.min(TOTAL_BARS - 1, Math.floor(barFloat)); // 0..23
    const barPos = barFloat - barIdx; // 0..1 within bar
    const beatInBar = barPos * BEATS_PER_BAR; // 0..4
    const beatPos = beatInBar - Math.floor(beatInBar); // 0..1 within beat

    const chord = CHORDS[barIdx % 4];

    // Smooth crossfade envelope at bar boundaries (25ms fade)
    const barFadeIn = smoothstep(0, 0.03, barPos);
    const barFadeOut = 1 - smoothstep(0.97, 1.0, barPos);
    const barEnv = barFadeIn * barFadeOut;

    // Gentle sidechain ducking on kick beats 1 & 3 (except during break bars 17-20 where only beat 1 ducks)
    const isBreak = barIdx >= 16 && barIdx <= 19;
    const isIntro = barIdx <= 1;
    const beatNum = Math.floor(beatInBar); // 0,1,2,3
    const hasKickHere = isBreak ? beatNum === 0 : beatNum === 0 || beatNum === 2;
    const duckDepth = isBreak ? 0.14 : isIntro ? 0.16 : 0.28;
    const duckEnv = hasKickHere ? 1 - duckDepth * Math.exp(-beatPos * 9) : 1;

    // --- Sub Bass ---
    // Warm fundamental + subtle 2nd harmonic
    subPhase += (2 * Math.PI * chord.subHz) / SAMPLE_RATE;
    subPhase2 += (2 * Math.PI * chord.subHz * 2) / SAMPLE_RATE;
    let subGain = 0.25;
    if (isIntro) subGain = 0.16 + 0.08 * (barFloat / 2);
    if (isBreak) subGain = 0.21;
    if (barIdx >= 20) subGain = 0.2;

    // Subtle rhythmic pulse on sub during active bars (bars 9-16)
    const subPulse =
      barIdx >= 8 && barIdx <= 15
        ? 0.86 + 0.14 * Math.exp(-beatPos * 4)
        : 1.0;

    const subSig =
      (Math.sin(subPhase) * 0.88 + Math.sin(subPhase2) * 0.12) *
      subGain *
      duckEnv *
      subPulse *
      (0.92 + 0.08 * barEnv);

    // --- Soft Institutional Pad ---
    let pL = 0;
    let pR = 0;
    for (let v = 0; v < voiceCount; v++) {
      const f = chord.padHz[v];
      // Very subtle chorus detune for warm stereo width
      const detune = (v % 2 === 0 ? 1 : -1) * 0.0018;
      phaseL[v] += (2 * Math.PI * f * (1 + detune)) / SAMPLE_RATE;
      phaseR[v] += (2 * Math.PI * f * (1 - detune)) / SAMPLE_RATE;

      // Soft warm triangle/sine hybrid (1st + soft 2nd + tiny 3rd harmonic)
      const sL =
        Math.sin(phaseL[v]) * 0.72 +
        Math.sin(phaseL[v] * 2) * 0.2 +
        Math.sin(phaseL[v] * 3) * 0.08;
      const sR =
        Math.sin(phaseR[v]) * 0.72 +
        Math.sin(phaseR[v] * 2) * 0.2 +
        Math.sin(phaseR[v] * 3) * 0.08;

      const weight = v === 0 ? 0.28 : 0.18;
      pL += sL * weight;
      pR += sR * weight;
    }

    // Pad brightness curve per section
    let padCutoff = 1150;
    let padGain = 0.21;
    if (isIntro) {
      padCutoff = 520 + 600 * (barFloat / 2);
      padGain = 0.2;
    } else if (barIdx === 7) {
      // Bar 8 riser opens pad brightness smoothly
      padCutoff = 1150 + 1300 * barPos;
      padGain = 0.23;
    } else if (barIdx >= 8 && barIdx <= 15) {
      // Bars 9-16: full groove
      padCutoff = 1550;
      padGain = 0.22;
    } else if (isBreak) {
      // Bars 17-20: warm lush break
      padCutoff = 1350 + 250 * Math.sin(Math.PI * ((barFloat - 16) / 4));
      padGain = 0.26;
    } else if (barIdx >= 20) {
      // Bars 21-24: calm CTA resolution
      padCutoff = 1400 - 450 * ((barFloat - 20) / 4);
      padGain = 0.23;
    }

    const filteredPadL = padLpL(pL, padCutoff) * padGain * duckEnv * (0.85 + 0.15 * barEnv);
    const filteredPadR = padLpR(pR, padCutoff) * padGain * duckEnv * (0.85 + 0.15 * barEnv);

    left[i] += subSig + filteredPadL;
    right[i] += subSig + filteredPadR;
  }
}

// 2. Percussive & rhythmic hits
function renderKick(startSample, velocity, soft = false) {
  const len = Math.floor(SAMPLE_RATE * 0.24);
  let phase = 0;
  for (let n = 0; n < len; n++) {
    const t = n / SAMPLE_RATE;
    const freq = soft
      ? 46 + 44 * Math.exp(-t * 28)
      : 44 + 78 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const amp = Math.exp(-t * (soft ? 13 : 16)) * smoothstep(0, 0.002, t);
    // Subtle soft transient click
    const click = soft ? 0 : Math.exp(-t * 180) * Math.sin(2 * Math.PI * 1200 * t) * 0.16;
    const sig = (Math.sin(phase) * 0.92 + click) * amp * velocity;
    addStereo(startSample + n, sig, sig);
  }
}

function renderClapSnare(startSample, velocity) {
  const len = Math.floor(SAMPLE_RATE * 0.18);
  const hpL = makeHighPass();
  const hpR = makeHighPass();
  const lpL = makeLowPass();
  const lpR = makeLowPass();
  let bodyPhase = 0;

  // Multi-tap institutional clap micro-bursts (0ms, 10ms, 21ms) + soft snare tone
  const taps = [0, 0.01, 0.021];

  for (let n = 0; n < len; n++) {
    const t = n / SAMPLE_RATE;
    let clapEnv = 0;
    for (let k = 0; k < taps.length; k++) {
      const dt = t - taps[k];
      if (dt >= 0) {
        clapEnv += Math.exp(-dt * (k === 2 ? 26 : 110)) * (k === 2 ? 0.72 : 0.42);
      }
    }

    const noiseL = rng() * 2 - 1;
    const noiseR = rng() * 2 - 1;
    const bandL = lpL(hpL(noiseL, 950), 4600);
    const bandR = lpR(hpR(noiseR, 950), 4600);

    // Subtle warm snare body
    const bodyFreq = 185 + 35 * Math.exp(-t * 50);
    bodyPhase += (2 * Math.PI * bodyFreq) / SAMPLE_RATE;
    const body = Math.sin(bodyPhase) * Math.exp(-t * 32) * 0.26;

    const sigL = (bandL * clapEnv * 0.72 + body) * velocity;
    const sigR = (bandR * clapEnv * 0.72 + body) * velocity;
    addStereo(startSample + n, sigL, sigR);
  }
}

function renderClosedHat(startSample, velocity, pan = 0) {
  const len = Math.floor(SAMPLE_RATE * 0.055);
  const hp = makeHighPass();
  const lp = makeLowPass();
  const gainL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gainR = Math.sin(((pan + 1) * Math.PI) / 4);

  for (let n = 0; n < len; n++) {
    const t = n / SAMPLE_RATE;
    const env = Math.exp(-t * 85) * smoothstep(0, 0.001, t);
    const white = rng() * 2 - 1;
    // Crisp high-band tick without harsh metallic screech
    const filtered = lp(hp(white, 6200), 11800) * env * velocity;
    addStereo(startSample + n, filtered * gainL, filtered * gainR);
  }
}

function renderInstitutionalPluck(startSample, freqHz, velocity, pan = 0) {
  const len = Math.floor(SAMPLE_RATE * 0.36);
  const lp = makeLowPass();
  const gainL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gainR = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  let phase2 = 0;

  for (let n = 0; n < len; n++) {
    const t = n / SAMPLE_RATE;
    phase += (2 * Math.PI * freqHz) / SAMPLE_RATE;
    phase2 += (2 * Math.PI * freqHz * 2) / SAMPLE_RATE;
    const env = Math.exp(-t * 9.5) * smoothstep(0, 0.004, t);
    const cutoff = 600 + 2200 * Math.exp(-t * 12);
    const raw = (Math.sin(phase) * 0.78 + Math.sin(phase2) * 0.22) * env;
    const sig = lp(raw, cutoff) * velocity;
    addStereo(startSample + n, sig * gainL, sig * gainR);
  }
}

// 3. Riser on Bar 8 (bars index 7: 14.0s -> 16.0s) into Bar 9 drop
function renderBar9Riser() {
  const startSec = 7 * BAR_SEC; // 14.0 s
  const durSec = BAR_SEC; // 2.0 s
  const startSample = Math.round(startSec * SAMPLE_RATE);
  const len = Math.round(durSec * SAMPLE_RATE);

  const hpL = makeHighPass();
  const hpR = makeHighPass();
  const lpL = makeLowPass();
  const lpR = makeLowPass();
  let tonePhase = 0;

  for (let n = 0; n < len; n++) {
    const progress = n / len; // 0..1 across bar 8
    // Leave a tiny 60ms dramatic breath right before Bar 9 Beat 1
    const breath = 1 - smoothstep(0.955, 0.995, progress);
    const env = Math.pow(progress, 1.8) * breath;

    const noiseL = rng() * 2 - 1;
    const noiseR = rng() * 2 - 1;
    const lowCut = 380 + 2200 * progress;
    const highCut = 900 + 5200 * progress;
    const sweepL = lpL(hpL(noiseL, lowCut), highCut) * env * 0.22;
    const sweepR = lpR(hpR(noiseR, lowCut), highCut) * env * 0.22;

    // Gentle institutional harmonic swell (A3 -> A4)
    const toneFreq = 220 * Math.pow(2, progress);
    tonePhase += (2 * Math.PI * toneFreq) / SAMPLE_RATE;
    const tone = Math.sin(tonePhase) * env * 0.085;

    addStereo(startSample + n, sweepL + tone, sweepR + tone);
  }
}

function renderDrumsAndPlucks() {
  for (let bar = 0; bar < TOTAL_BARS; bar++) {
    const chord = CHORDS[bar % 4];
    const barStartSec = bar * BAR_SEC;

    const isIntro = bar <= 1; // Bars 1-2
    const isVerse = bar >= 2 && bar <= 7; // Bars 3-8
    const isDrop = bar >= 8 && bar <= 15; // Bars 9-16
    const isBreak = bar >= 16 && bar <= 19; // Bars 17-20
    const isOutro = bar >= 20; // Bars 21-24

    // Beats 0, 1, 2, 3 (1, 2, 3, 4 in music notation)
    for (let b = 0; b < BEATS_PER_BAR; b++) {
      const beatStart = Math.round((barStartSec + b * BEAT_SEC) * SAMPLE_RATE);

      // Kick on 1 & 3 (b === 0 || b === 2)
      if (b === 0 || b === 2) {
        if (isIntro) {
          renderKick(beatStart, 0.24 + bar * 0.08, true);
        } else if (isVerse) {
          // Skip beat 3 kick on bar 8 last half for riser tension
          if (!(bar === 7 && b === 2)) {
            renderKick(beatStart, 0.44, false);
          }
        } else if (isDrop) {
          renderKick(beatStart, 0.52, false);
        } else if (isBreak) {
          // Soft heartbeat kick only on Beat 1 during the Ledger break
          if (b === 0) {
            renderKick(beatStart, 0.24, true);
          }
        } else if (isOutro) {
          // Gentle warm kick on CTA (skip final bar beat 3 for clean fade)
          if (!(bar === 23 && b === 2)) {
            renderKick(beatStart, 0.34, true);
          }
        }
      }

      // Clap / Snare on 2 & 4 (b === 1 || b === 3)
      if (b === 1 || b === 3) {
        if (isVerse) {
          if (!(bar === 7 && b === 3)) {
            renderClapSnare(beatStart, 0.25);
          }
        } else if (isDrop) {
          renderClapSnare(beatStart, 0.32);
        } else if (isOutro && bar <= 22) {
          renderClapSnare(beatStart, 0.16);
        }
      }

      // Subtle institutional Rhodes/marimba chime pulse locked to beats
      if (isVerse || isDrop) {
        const noteHz = chord.pluckHz[b];
        const vel = isDrop ? 0.11 : 0.08;
        const pan = b % 2 === 0 ? -0.22 : 0.22;
        renderInstitutionalPluck(beatStart, noteHz, vel, pan);
      } else if (isBreak && (b === 0 || b === 2)) {
        const noteHz = chord.pluckHz[b] * 1.0;
        renderInstitutionalPluck(beatStart, noteHz, 0.12, b === 0 ? -0.28 : 0.28);
      } else if (isOutro && b === 0 && bar <= 22) {
        renderInstitutionalPluck(beatStart, chord.pluckHz[0], 0.09, -0.15);
      }
    }

    // Closed hats on 8ths (8 subdivisions per bar)
    for (let e = 0; e < 8; e++) {
      const eighthStart = Math.round((barStartSec + e * (BEAT_SEC / 2)) * SAMPLE_RATE);
      const isOnBeat = e % 2 === 0;
      const pan = e % 2 === 0 ? -0.18 : 0.18;

      if (isIntro && bar === 1) {
        renderClosedHat(eighthStart, isOnBeat ? 0.06 : 0.04, pan);
      } else if (isVerse) {
        if (!(bar === 7 && e >= 6)) {
          renderClosedHat(eighthStart, isOnBeat ? 0.12 : 0.075, pan);
        }
      } else if (isDrop) {
        renderClosedHat(eighthStart, isOnBeat ? 0.15 : 0.095, pan);
      } else if (isBreak) {
        // Very delicate quarter-note soft tick in break bars 18-20
        if (bar >= 17 && isOnBeat) {
          renderClosedHat(eighthStart, 0.045, pan);
        }
      } else if (isOutro && bar <= 22) {
        renderClosedHat(eighthStart, isOnBeat ? 0.085 : 0.055, pan);
      }
    }
  }
}

// 4. Master processing: Intro 2-bar low-pass filter, gentle stereo sheen, outro last-bar fade, soft limiter
function masterTrack() {
  const introLpL = makeLowPass();
  const introLpR = makeLowPass();

  const introEndSample = Math.round(2 * BAR_SEC * SAMPLE_RATE); // 4.0 s
  const fadeStartSample = Math.round(23 * BAR_SEC * SAMPLE_RATE); // Bar 24 start (46.0 s)

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    let l = left[i];
    let r = right[i];

    // Intro 2 bars filtered: smooth sweep 480 Hz -> 18,000 Hz across bars 1-2
    if (i < introEndSample) {
      const p = i / introEndSample;
      const cutoff = 480 * Math.pow(18000 / 480, Math.pow(p, 1.35));
      const fl = introLpL(l, cutoff);
      const fr = introLpR(r, cutoff);
      // Crossfade out of filter smoothly in final 10% of bar 2 so transition is seamless
      const wet = 1 - smoothstep(0.85, 1.0, p);
      l = fl * wet + l * (1 - wet);
      r = fr * wet + r * (1 - wet);
    } else {
      // Keep filter state warm (noop)
      introLpL(l, 18000);
      introLpR(r, 18000);
    }

    // Gentle 20ms fade-in at t=0 to avoid any DC click
    if (i < Math.round(0.02 * SAMPLE_RATE)) {
      const fi = i / (0.02 * SAMPLE_RATE);
      l *= fi;
      r *= fi;
    }

    // Outro fade on last bar (Bar 24: 46.0 s -> 48.0 s)
    if (i >= fadeStartSample) {
      const p = (i - fadeStartSample) / (TOTAL_SAMPLES - fadeStartSample);
      const fade = 0.5 * (1 + Math.cos(Math.PI * p)); // smooth raised cosine to exact 0
      l *= fade * fade;
      r *= fade * fade;
    }

    // Soft analog tanh limiter for clean institutional loudness (~-14 LUFS feel, peak <= -1 dBFS)
    const drive = 1.15;
    left[i] = Math.tanh(l * drive) * 0.86;
    right[i] = Math.tanh(r * drive) * 0.86;
  }
}

function writeWav(filePath) {
  const bytesPerSample = BIT_DEPTH / 8;
  const blockAlign = CHANNELS * bytesPerSample;
  const byteRate = SAMPLE_RATE * blockAlign;
  const dataSize = TOTAL_SAMPLES * blockAlign;
  const headerSize = 44;

  const buf = Buffer.alloc(headerSize + dataSize);

  // RIFF chunk descriptor
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');

  // fmt sub-chunk
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  buf.writeUInt16LE(CHANNELS, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(BIT_DEPTH, 34);

  // data sub-chunk
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  let offset = headerSize;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const sL = Math.round(clamp(left[i], -1, 1) * 32767);
    const sR = Math.round(clamp(right[i], -1, 1) * 32767);
    buf.writeInt16LE(sL, offset);
    buf.writeInt16LE(sR, offset + 2);
    offset += 4;
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
  return buf.length;
}

renderHarmonicBed();
renderDrumsAndPlucks();
renderBar9Riser();
masterTrack();

const outPath = path.resolve(__dirname, '..', 'public', 'music.wav');
const bytes = writeWav(outPath);
const mb = (bytes / (1024 * 1024)).toFixed(2);
console.log(`Generated ${outPath} (${DURATION_SEC}s, ${SAMPLE_RATE}Hz 16-bit stereo, ${mb} MB)`);
