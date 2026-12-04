/* ==========================================================================
   Anansesɛm — script.js

   PART 1  CONFIG        tunable numbers
   PART 2  SOUNDS        sound registry (oscillator placeholders, swap for files)
   PART 3  SCENES (DATA) title backdrop + Tale One. Add new scenes here only.
   PART 4  ENGINE        sound, layer builders, hotspots, fireflies, scene player

   To add art later:  use { kind: 'image', src: '...' } as a layer.
   To add audio:      give a SOUNDS entry a  src: 'audio/name.mp3'.
   To add scenes:     push a new object into SCENES. The engine needs no change.
   ========================================================================== */
'use strict';

/* ==========================================================================
   PART 1 — CONFIG
   ========================================================================== */
const CONFIG = {
  wordMs: 260,          // reading pace: ms of waiting per word before the next line
  firstDelayMs: 900,    // pause before the first line of a scene
  titleCardMs: 4200,    // an ending's title is shown alone this long before its beats begin
  lineGapMs: 800,       // extra pause between lines
  choiceDelayMs: 700,   // pause after the last line before choices appear
  sceneFadeMs: 1100,    // text fade-out time when leaving a scene
  beatFadeMs: 1000,     // backdrop crossfade between beats of one scene
  sceneBackdropFadeMs: 2000, // backdrop crossfade when a new scene begins
  camAmp: 0.1,          // max parallax travel as a fraction of stage width
  storageKey: 'anansesem.traveler',
  masterVolume: 1,      // overall level (0 to 1)
  ambientVolume: 0.6,   // the whole ambient forest bed (wind, crickets), below the one-shot sounds
  voiceVolume: 0.046,   // the forest's whisper, inside the bed: about half the wind's loudness
  debugSound: false,    // set true to log every sound trigger to the F12 console as [sound]
  defaultCameraSeconds: 50
};

/* ==========================================================================
   PART 2 — SOUNDS
   Each entry is either   { tone: {...} } / { tones: [{...}, ...] }  (placeholder)
   or                     { src: 'audio/file.mp3', volume: 0.7 }       (real audio)
   tone fields: f (Hz), to (Hz slide target), type, d (seconds), v (volume), delay
   ========================================================================== */
const SOUNDS = {
  firefly: { tones: [{ f: 900, to: 1900, type: 'sine', d: 0.26, v: 0.32 },
                     { f: 1400, to: 2400, type: 'sine', d: 0.22, v: 0.2, delay: 0.06 }] },
  ember:   { tone:  { f: 220, to: 110, type: 'triangle', d: 0.7, v: 0.4 } },
  blink:   { tones: [{ f: 520, to: 300, type: 'sine', d: 0.14, v: 0.3 },
                     { f: 520, to: 300, type: 'sine', d: 0.14, v: 0.26, delay: 0.2 }] },
  step:    { tone:  { f: 150, to: 90, type: 'triangle', d: 0.35, v: 0.4 } },
  hum:     { tones: [{ f: 110, to: 104, type: 'sine', d: 2.2, v: 0.3 },
                     { f: 165, to: 156, type: 'sine', d: 2.2, v: 0.16 },
                     { f: 220, to: 208, type: 'sine', d: 2.2, v: 0.08 }] },
  ui:      { tone:  { f: 330, to: 440, type: 'sine', d: 0.28, v: 0.22 } },
  rustle:  { noise: { d: 0.7, v: 0.8, f: 2600, q: 0.7, flutter: 5 } },   // tapped tree

  // The forest's voice: a name being called, in breath. 2 to 4 soft pulses that swell and fade,
  // short gaps between, the whole call about 1.5 to 2 s. Level x CONFIG.voiceVolume, inside the bed.
  'whisper-call':  { whisper: { pulses: [460, 400, 560], gap: [90, 140], centres: [1500, 1200, 1700],
                                pan: 0.3, delay: 0.7 } },                       // close, at the right ear
  'whisper-again': { whisper: { pulses: [640, 780], gap: [120, 150], centres: [1400, 1150],
                                pan: -0.4, delay: 0.6 } },                      // two pulses, from the left
  'whisper-ask':   { whisper: { pulses: [380, 460, 720], gap: [100, 140], centres: [950, 1200, 1550],
                                rise: true, pan: 0.05, delay: 0.6 } },          // rising, the last one longest
  'whisper-dry':   { whisper: { pulses: [340, 420, 320, 480], gap: [80, 120], centres: [650, 820, 600, 760],
                                lo: 300, hi: 1500, q: 1.4, dry: true, far: true, level: 1.15, delay: 0.5 } },
  'laugh':         { cracks:  { at: [0, 0.16, 0.3], f: [3000, 3500, 4100], d: 0.07, level: 0.28, delay: 0.4 } },
  'fold':          { thump:   { from: 300, to: 60, d: 0.9, level: 0.7 } },     // walkback wrong tap
  // Soft bell played on the first press of Enter: proof the whole audio chain works
  chime:   { tones: [{ f: 784,  type: 'sine', d: 1.8, v: 0.3,  a: 0.01 },
                     { f: 1176, type: 'sine', d: 1.4, v: 0.14, a: 0.01, delay: 0.02 },
                     { f: 1568, type: 'sine', d: 1.0, v: 0.07, a: 0.01, delay: 0.04 }] }
};
// The call at the hut door (mat-stay): the same close whisper as the voice's first call, from the left
SOUNDS['whisper-door'] = { whisper: { ...SOUNDS['whisper-call'].whisper, pan: -0.3 } };

// Sounds for the sound plan. Delays count from when the beat's backdrop arrives; a scene's first
// beat arrives 0.9 s before its text (CONFIG.firstDelayMs), so "1 s after the text" is delay 1.9.
// Levels below are set by ear-scale against the sounds a player already hears clearly
// (measured peaks at the speakers: chime 0.43, tree rustle 0.35, button click 0.23), not against the bed.
// voice, beat 1: one slow breath drawn in, close to the ear, into the silence. Close and startling.
// (Whisper level is a multiple of CONFIG.voiceVolume, which keeps the voice scenes' own calls soft.)
SOUNDS['breath'] = { whisper: { pulses: [1500], gap: [0, 0], centres: [850], rise: true, lo: 400, hi: 2400, q: 0.7,
                                pan: 0.15, level: 22, delay: 1.9 } };
// voice, beat 3: the name, from the far left and the far right at once, as loud as the breath together
SOUNDS['whisper-name'] = { whispers: [{ ...SOUNDS['whisper-call'].whisper, pan: -1, level: 18, delay: 0.2 },
                                      { ...SOUNDS['whisper-call'].whisper, pan: 1, level: 18, delay: 0.2 }] };
// voice-gold, beat 1: the existing laughter, half a second after the text appears. Unmistakable.
SOUNDS['laugh-gold'] = { cracks: { ...SOUNDS['laugh'].cracks, level: 0.75, delay: 1.4 } };
// heels, beat 2: slow steps behind you, the follower's own scuff (bare foot on dry leaves). Readable at once.
SOUNDS['follow'] = { follow: { every: 0.85, count: 6, level: 0.7, delay: 0.35 } };
// heels, beat 3: "When you stop, it stops" (the steps end as the beat appears), "When you hurry, it hurries" (two quick scuffs)
SOUNDS['follow-hurry'] = { stopFollow: true, scuffs: [{ level: 0.75, delay: 1.4 }, { level: 0.85, delay: 1.62 }] };
// eyes, beat 1: dread, a slow tritone swell (E-flat 4 + A 4) timed to the eyes opening, 3.5 s after the scene begins.
// Present under the skin: well above the bed, below the one-shots.
SOUNDS['dread'] = { dread: { freqs: [311.13, 440], rise: 3.5, hold: 1.5, fall: 3.5, level: 0.06, delay: 3.5 } };

/* ==========================================================================
   PART 3 — SCENES (DATA)

   Scene shape:
   {
     id:        'unique-name',
     beats:     [ beat, ... ]         the scene's story, one beat at a time (see below)
     choices:   [ { label, next, set, ask } ]  optional. `set: { manner: 'asked' }` saves story
                                      memory on the traveler. `ask: { key: 'pricename', prompt }`
                                      first asks for a typed word and saves it under key.
                                      A beat's text may be a getter that reads state
                                      (see the clearing's greeting). Without choices, a Continue button
                                      goes to `next`, or to the following scene
                                      in this array. next: null ends the tale.
     interactives: [ hotspot, ... ]   optional, see below
     fireflies: 6                     optional count
     camera:    { from, to, seconds } optional slow drift, range -1 to 1
     still:     true                  optional, freezes ambient motion
     endLabel:  'Begin again'         label used when the tale ends here
   }

   Beat:    { text: 'One or two sentences. {name}, {child}, {they}/{them}/{their}/{theirs}: see tell().',
              layers: [ layer, ... ],   backdrop that crossfades in (about 1 s) as this
                                        beat's words begin to arrive. Back to front.
                                        Optional after the first beat: leave it out and
                                        the previous backdrop stays.
              fireflies: 4 }            optional, changes the firefly count
            The slow camera drift belongs to the scene and keeps running across beats.
            Tapping the text skips to the next beat.

   Layer:   { kind, depth, ...kind options }
            depth 0 = does not move (far sky). Higher = closer = moves more (max about 1.2).
            Sizes use u: 1u = 1% of stage width. x/y are % of the stage.

   Hotspot: { id, type: 'eyes'|'orb'|'zone'|'image',
              x, y, size, depth,
              appearAfter: ms,        optional delay before it shows
              sound: 'name',          key of SOUNDS
              effect: 'blinkAway'|'flare'|null,
              whisper: 'text shown briefly when tapped' }
   ========================================================================== */

/* Backdrop for the title and name screens */
const TITLE_BACKDROP = {
  fireflies: 14,
  camera: { from: -0.4, to: 0.4, seconds: 70 },
  layers: [
    { kind: 'sky', stops: ['#03060f 0%', '#0a1226 55%', '#14172e 80%', '#2a1a22 100%'] },
    { kind: 'stars', count: 50, maxY: 55 },
    { kind: 'trees', depth: 0.15, color: '#0a1226', height: 38, bottom: 20, count: 16, minH: 55, maxH: 90, style: 'mixed', seed: 3, sway: 14 },
    { kind: 'mist', depth: 0.3, height: 22, bottom: 14, opacity: 0.16 },
    { kind: 'trees', depth: 0.55, color: '#060a16', height: 52, bottom: 6, count: 9, minH: 55, maxH: 100, style: 'pine', seed: 11, sway: 10 },
    // The ember, breathing low in the dark
    { kind: 'glow', depth: 0.6, x: 50, y: 84, size: 90, color: 'rgba(255,128,40,.55)', pulse: 6 },
    { kind: 'glow', depth: 0.6, x: 50, y: 88, size: 30, color: 'rgba(255,190,100,.7)', pulse: 4 },
    { kind: 'mist', depth: 0.7, height: 24, bottom: 4, opacity: 0.2, seed: 5 },
    { kind: 'ground', depth: 0.9, height: 12, color: '#02040a' }
  ]
};

/* ---------------- vista(): a small helper that returns a standard layer list ----------------
   Beats in the same scene share one geometry (same trees in the same places) and
   differ in colour and light, so the picture seems to change mood, not jump.
   It returns ordinary layers, so any beat can use a hand-written layers array
   instead (or { kind: 'image', ... } layers once real art exists).

   Options: sky[] stops, stars (count, 0 = none), moon{x,y,size,color}, glows[] (behind
   the far trees), lights[] (in front of the far trees), far / near / ground colours,
   mist (opacity) + tint ('r,g,b'), props[] (before the ground), fore[] (after it),
   and the geometry: seed, farH, farBottom, farCount, farStyle, nearH, nearBottom,
   nearXs or nearCount, nearStyle, groundH.
   -------------------------------------------------------------------------------- */
function vista(o) {
  const mist = o.mist ?? 0.2;
  const seed = o.seed || 7;
  return [
    { kind: 'sky', stops: o.sky },
    o.stars === 0 ? null : { kind: 'stars', count: o.stars ?? 35, maxY: 50, seed },
    o.moon ? { kind: 'moon', depth: 0.03, ...o.moon } : null,
    ...(o.glows || []).map((g) => ({ kind: 'glow', depth: 0.05, pulse: 7, ...g })),
    { kind: 'trees', depth: 0.2, color: o.far, height: o.farH ?? 42, bottom: o.farBottom ?? 18,
      count: o.farCount ?? 15, minH: 50, maxH: 90, style: o.farStyle || 'mixed', seed, sway: 13 },
    { kind: 'mist', depth: 0.3, height: 20, bottom: 15, opacity: mist, tint: o.tint },
    ...(o.lights || []).map((g) => ({ kind: 'glow', depth: 0.3, pulse: 5, ...g })),
    { kind: 'trees', depth: 0.5, color: o.near, height: o.nearH ?? 60, bottom: o.nearBottom ?? 8,
      ...(o.nearXs ? { xs: o.nearXs } : { count: o.nearCount ?? 8 }),
      minH: 70, maxH: 100, style: o.nearStyle || 'pine', seed: seed + 1, sway: 9 },
    ...(o.props || []),
    { kind: 'ground', depth: 0.8, height: o.groundH ?? 18, color: o.ground || o.near },
    ...(o.fore || []),
    { kind: 'mist', depth: 0.9, height: 12, bottom: 6, opacity: mist * 0.9, tint: o.tint, seed: 9 }
  ].filter(Boolean);
}

/* Geometry shared by all beats of each scene */
const GEO = {
  mat:       { seed: 111, farH: 30, farBottom: 26, farCount: 12, nearH: 50, nearBottom: 10, nearXs: [3, 97], groundH: 30 },
  edge:      { seed: 7,   farH: 42, farBottom: 18, farCount: 15, nearH: 60, nearBottom: 8, nearXs: [8, 22, 74, 90], groundH: 18 },
  thinning:  { seed: 121, farH: 58, farBottom: 12, farCount: 16, farStyle: 'broad', nearH: 80, nearBottom: 0, nearXs: [2, 14, 86, 98], nearStyle: 'mixed', groundH: 8 },
  deeper:    { seed: 71,  farH: 60, farBottom: 14, farCount: 16, farStyle: 'broad', nearH: 72, nearBottom: 4, nearCount: 9, nearStyle: 'mixed', groundH: 8 },
  eyes:      { seed: 81,  farH: 70, farBottom: 6,  farCount: 14, nearH: 85, nearBottom: 0, nearCount: 6, groundH: 6 },
  still:     { seed: 91,  farH: 70, farBottom: 6,  farCount: 14, nearH: 88, nearBottom: 0, nearCount: 7, groundH: 6 },
  thevoice:  { seed: 141, farH: 70, farBottom: 6,  farCount: 14, nearH: 94, nearBottom: 0, nearXs: [4, 18, 82, 96], groundH: 6 },
  footprints:{ seed: 131, farH: 60, farBottom: 10, farCount: 14, nearH: 86, nearBottom: 0, nearXs: [3, 95], groundH: 50 },
  toes:      { seed: 151, farH: 62, farBottom: 10, farCount: 16, nearH: 84, nearBottom: 0, nearXs: [6, 30, 88], groundH: 8 },
  heels:     { seed: 161, farH: 66, farBottom: 8,  farCount: 16, farStyle: 'broad', nearH: 90, nearBottom: 0, nearXs: [4, 20, 80, 96], nearStyle: 'mixed', groundH: 6 },
  instep:    { seed: 171, farH: 60, farBottom: 10, farCount: 16, nearH: 96, nearBottom: 0, nearXs: [12, 28, 72, 88], nearStyle: 'mixed', groundH: 8 },
  clearing:  { seed: 181, farH: 40, farBottom: 56, farCount: 16, farStyle: 'broad', nearH: 96, nearBottom: 0, nearXs: [2, 12, 88, 98], nearStyle: 'mixed', groundH: 56 },
  voice:     { seed: 101, farH: 66, farBottom: 8,  farCount: 14, nearH: 92, nearBottom: 0, nearXs: [5, 20, 78, 93], groundH: 6 }
};

/* Props reused across beats */
const HUNTER = { kind: 'figure', depth: 0.8, x: 40, bottom: 14, height: 15, color: '#020409' };

/** The two small lights far ahead: a pair of tiny glows (for vista's `lights`). */
/** A sound that plays when its beat arrives (a 'cue' layer, see BUILDERS.cue). */
const CUE = (sound, more) => ({ kind: 'cue', sound, ...more });
/** Fade the ambient bed when its beat arrives (a 'bed' layer, see BUILDERS.bed): level 0..1 over seconds, after delay. */
const BED = (level, seconds, delay = 0) => ({ kind: 'bed', level, seconds, delay });

const TWO_LIGHTS = ({ x = 50, y = 52, gap = 2.6, size = 2.4, alpha = 0.8, pulse = 5, halo = 0 }) => [
  ...(halo ? [{ x, y, size: halo, color: `rgba(255,190,110,${(alpha * 0.18).toFixed(2)})`, pulse: pulse * 1.6 }] : []),
  { x: x - gap, y, size, color: `rgba(255,214,150,${alpha})`, pulse },
  { x: x + gap, y, size, color: `rgba(255,214,150,${alpha})`, pulse }
];

/**
 * The fork of black roots, drawn as an inline SVG on a 'shape' layer.
 * prints: 0 = no footprints, otherwise their opacity. Toes point down the
 * screen, toward the viewer: back toward the village.
 */
function ROOTS(prints = 0, size = 1) {
  const roots = [
    ['M50 40 C47 33 42 27 33 21 C26 16 17 14 4 15', 15],
    ['M50 40 C53 33 58 27 67 21 C74 16 83 14 96 15', 15],
    ['M50 24 C46 17 40 10 33 1', 9],
    ['M50 24 C54 17 60 10 67 1', 9],
    ['M33 21 C30 26 24 30 15 31', 6],
    ['M67 21 C70 26 76 30 85 31', 6],
    ['M22 15 C20 10 18 6 11 3', 4],
    ['M78 15 C80 10 82 6 89 3', 4]
  ];
  const stroke = (color, extra) => roots.map(([d, w]) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w + extra}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('');
  let feet = '';
  if (prints) {
    [[48.2, 37], [51.8, 33.5], [48.4, 30], [51.6, 26.6]].forEach(([cx, cy]) => {
      feet += `<ellipse cx="${cx}" cy="${cy}" rx="${0.75 * size}" ry="${1.5 * size}"/>`;
      [-0.62, -0.3, 0, 0.3, 0.58].forEach((dx, i) =>
        feet += `<ellipse cx="${(cx + dx * size).toFixed(2)}" cy="${(cy + (1.85 + (i === 2 ? 0.15 : 0)) * size).toFixed(2)}" rx="${0.22 * size}" ry="${0.3 * size}"/>`);
    });
    feet = `<g fill="rgba(200,206,222,${prints})">${feet}</g>`;
  }
  // The pale path fades out at both ends, so it has no hard edges
  const html = `<svg viewBox="0 0 100 40" preserveAspectRatio="none" width="100%" height="100%">` +
    `<defs><linearGradient id="rootpath" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="rgb(110,130,170)" stop-opacity="0"/>` +
    `<stop offset=".35" stop-color="rgb(110,130,170)" stop-opacity=".16"/>` +
    `<stop offset=".8" stop-color="rgb(110,130,170)" stop-opacity=".14"/>` +
    `<stop offset="1" stop-color="rgb(110,130,170)" stop-opacity="0"/></linearGradient></defs>` +
    `<path d="M44 40 L56 40 L53 24 L70 0 L64 0 L50 20 L36 0 L30 0 L47 24 Z" fill="url(#rootpath)"/>` +
    stroke('rgba(120,140,180,.14)', 3) + stroke('#010203', 0) + feet + `</svg>`;
  return { kind: 'shape', depth: 0.7, height: 40, bottom: 25, css: 'inset:0', html };
}

/**
 * The still light in the clearing, optionally with three small seated figures
 * around it, as an inline SVG on a 'shape' layer. The light is part of the
 * drawing and does not pulse: "It is not fire. Fire moves."
 */
let stillLightId = 0;
function STILL_LIGHT({ light = 0.8, halo = 14, figures = false, flicker = false } = {}) {
  // flicker: the one moment the still light moves (it takes a name, or laughs)
  const fl = flicker ? '<animate attributeName="opacity" values="1;.35;.9;.5;1" dur=".9s" repeatCount="indefinite"/>' : '';
  const id = 'stilllight' + (++stillLightId);       // unique, so two crossfading backdrops never share a gradient
  const fig = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-3.2 0 C-3.4 -3 -2.4 -4.6 -1.2 -5 L1.2 -5 C2.4 -4.6 3.4 -3 3.2 0 Z"/><circle cx="0" cy="-6.4" r="1.6"/></g>`;
  const html = `<svg viewBox="0 0 100 40" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">` +
    `<defs><radialGradient id="${id}">` +
    `<stop offset="0" stop-color="rgb(250,248,232)" stop-opacity="${light}"/>` +
    `<stop offset=".2" stop-color="rgb(230,232,214)" stop-opacity="${(light * 0.45).toFixed(2)}"/>` +
    `<stop offset="1" stop-color="rgb(200,210,200)" stop-opacity="0"/></radialGradient></defs>` +
    (figures ? `<g fill="#020203">${fig(50, 22.2, 0.75)}</g>` : '') +            // the one beyond the light
    `<circle cx="50" cy="23" r="${halo}" fill="url(#${id})">${fl}</circle>` +
    `<circle cx="50" cy="23" r="0.8" fill="rgba(255,253,240,${light})">${fl}</circle>` +
    (figures ? `<g fill="#020203">${fig(39.5, 26.5, 1)}${fig(60.5, 26.5, 1)}</g>` : '') +   // the two this side of it
    `</svg>`;
  return { kind: 'shape', depth: 0.3, height: 40, bottom: 40,
    css: 'inset:0;filter:drop-shadow(0 0 1.2px rgba(235,232,210,.35))', html };
}

/** The village seen from the Mat's place: two huts, optional lit door. For the endings. */
// lit: false = dark doorways and no door glow (daylight, dawn, dreams). Lit doors are for true night.
function VILLAGE({ sky, far, near, ground, mist = 0.2, tint, hut = '#080405', stars = 0, lit = true, door = 0, doorPulse = 6, glows, lights = [], extra = [] }) {
  return vista({ ...GEO.mat, sky, stars, far, near, ground, mist, tint, glows,
    fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: hut, lit },
           { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: hut, lit }, ...extra],
    lights: [...(door && lit ? [{ x: 50, y: 72, size: 30, depth: 0.5, color: `rgba(255,160,70,${door})`, pulse: doorPulse }] : []), ...lights] });
}

/** The clearing greets the traveler by the manner saved at the voice (state.manner). */
const GREETINGS = {
  demanded:  '‘The loud one arrives,’ one says, without turning. ‘Sit. Even thunder must land somewhere.’',
  bargained: '‘The one with the nothing,’ one says, and all three laugh like nutshells cracking. ‘Sit. We will price you honestly.’',
  asked:     '‘The polite one arrives,’ one says, without turning. ‘Sit. Asking is the whole of the law, and you have already paid it.’',
  silent:    '‘The listener,’ one says, without turning. ‘Sit. You may even learn something worth hearing.’'
};

/* ---------------- TALE ONE: the opening ----------------
   Each scene is a list of beats. A beat is one or two sentences plus the
   backdrop that crossfades in as its words arrive. */
const SCENES = [

  /* 1. The Mat: the village hut at dusk, warm low light sinking toward night */
  {
    id: 'mat',
    title: 'The Mat',
    fireflies: 3,
    camera: { from: -0.3, to: 0.3, seconds: 60 },
    interactives: [
      { id: 'mat-lamp', type: 'orb', x: 50, y: 72, size: 7, depth: 0.5, sound: 'ember', effect: 'flare',
        whisper: 'Inside, your {child} turns toward the light, and away again.' }
    ],
    beats: [
      { text: 'Three nights now, the fever has held your {child}.',
        layers: vista({ ...GEO.mat,
          sky: ['#1c1020 0%', '#3e1e26 45%', '#8a4220 82%', '#c06a2a 100%'],
          stars: 6, far: '#24141a', near: '#120a0c', ground: '#120a08',
          mist: 0.18, tint: '255,170,110',
          glows: [{ x: 50, y: 74, size: 120, color: 'rgba(255,140,50,.4)', pulse: 8 }],
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#080405' },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#0d0708' }],
          lights: [{ x: 50, y: 72, size: 60, depth: 0.5, color: 'rgba(255,170,80,.55)', pulse: 4 }] }) },
      { text: 'The healer’s herbs did nothing. The well water did nothing. Prayer rose, and came back down.',
        layers: vista({ ...GEO.mat,
          sky: ['#140c1a 0%', '#2c1824 45%', '#5a2e24 82%', '#7a4026 100%'],
          stars: 14, far: '#1c1016', near: '#0e080a', ground: '#0e0807',
          mist: 0.32, tint: '200,175,165',
          glows: [{ x: 50, y: 74, size: 90, color: 'rgba(240,120,50,.3)', pulse: 8 }],
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#070304' },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#0b0607' }],
          lights: [{ x: 50, y: 72, size: 48, depth: 0.5, color: 'rgba(255,160,70,.45)', pulse: 5 }] }) },
      { text: 'Tonight the breathing is worse than both other nights together.',
        layers: vista({ ...GEO.mat,
          sky: ['#0b0812 0%', '#1a1020 50%', '#341a1e 100%'],
          stars: 30, far: '#140c12', near: '#0a0608', ground: '#0a0606',
          mist: 0.22, tint: '170,140,150',
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#050203' },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#080506' }],
          lights: [{ x: 50, y: 72, size: 40, depth: 0.5, color: 'rgba(255,150,60,.42)', pulse: 1.6 }] }) },
      { text: 'Your {child} asks for water in a voice so small it frightens you more than any silence could.',
        layers: vista({ ...GEO.mat,
          sky: ['#06060c 0%', '#0e0b14 55%', '#1a1016 100%'],
          stars: 50, far: '#0c0a10', near: '#060407', ground: '#060405',
          mist: 0.14, tint: '140,130,150',
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#030102' },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#050304' }],
          lights: [{ x: 50, y: 72, size: 24, depth: 0.5, color: 'rgba(255,140,50,.36)', pulse: 6 }] }) }
    ],
    choices: [
      { label: 'Stay by the mat.', next: 'mat-stay' },
      { label: 'Go into the forest.', next: 'edge' }
    ]
  },

  /* 1b. Staying by the mat: the forest comes to the door (then on to the edge) */
  {
    id: 'mat-stay',
    fireflies: 1,
    next: 'edge',
    camera: { from: 0.3, to: -0.1, seconds: 50 },
    beats: [
      { text: 'You stay. You wet the cloth. You hold the small hand and count the breaths, and the dark comes down full, and the lamp burns low.',
        layers: VILLAGE({ sky: ['#05050b 0%', '#0b0a12 60%', '#140c10 100%'], stars: 40,
          far: '#0b0a10', near: '#050407', ground: '#050404', mist: 0.12, tint: '150,130,130',
          hut: '#030102', door: 0.32, doorPulse: 7 }) },
      { text: 'In the deep dark, your {child}’s voice calls your name from outside the hut. Your {child} is asleep on the mat behind you, breathing small.',
        layers: VILLAGE({ sky: ['#020205 0%', '#05050a 60%', '#0a070a 100%'], stars: 70,
          far: '#07060a', near: '#030204', ground: '#030203', mist: 0.16, tint: '110,115,140',
          hut: '#020101', door: 0.24, doorPulse: 9,
          lights: TWO_LIGHTS({ x: 84, y: 66, gap: 1.4, size: 1.8, alpha: 0.6, pulse: 6 }),       // the two small lights, at the door
          extra: [CUE('whisper-door')] }) },                                                      // ...and the call
      { text: 'Staying is also a choice, and tonight the forest has answered it: it has come to your door. Some choices are made for you the moment you refuse to make them.',
        layers: VILLAGE({ sky: ['#010103 0%', '#030308 60%', '#07050a 100%'], stars: 70,
          far: '#050409', near: '#020103', ground: '#020102', mist: 0.22, tint: '100,105,135',
          hut: '#010101', door: 0.2, doorPulse: 9,
          lights: TWO_LIGHTS({ x: 76, y: 68, gap: 1.6, size: 2.1, alpha: 0.8, pulse: 6, halo: 10 }) }) },
      { text: 'You take nothing but yourself, and you go out.',
        layers: vista({ ...GEO.edge, sky: ['#04050f 0%', '#0a0c22 60%', '#160f22 100%'], stars: 70,
          far: '#090a1c', near: '#04050b', ground: '#030409', mist: 0.2, tint: '110,120,170',
          glows: [{ x: 6, y: 72, size: 28, color: 'rgba(255,150,70,.22)', pulse: 7 }],          // the hut, behind you
          lights: TWO_LIGHTS({ x: 50, y: 56, gap: 1.6, size: 1.9, alpha: 0.7, pulse: 6 }) }) }  // ahead, in the trees
    ]
  },

  /* 2. The forest edge at night: the light is already gone, whichever road brought you.
        Deep blue-violet, stars, only the village's faint glow behind you. */
  {
    id: 'edge',
    fireflies: 5,
    camera: { from: -0.5, to: 0.4, seconds: 60 },
    beats: [
      { text: 'The village ends where the light does.',
        layers: vista({ ...GEO.edge,
          sky: ['#060717 0%', '#10123a 50%', '#1e1538 82%', '#2a1834 100%'],
          stars: 45, far: '#0f1030', near: '#070814', ground: '#05050d',
          mist: 0.24, tint: '130,125,185',
          glows: [{ x: 6, y: 72, size: 40, color: 'rgba(255,150,70,.3)', pulse: 7 }] }) },       // the village, behind
      { text: 'You stand at the last of it, with the dark pooling between the trees.',
        layers: vista({ ...GEO.edge,
          sky: ['#050614 0%', '#0e1034 50%', '#1a1332 82%', '#24152e 100%'],
          stars: 55, far: '#0d0e2b', near: '#060712', ground: '#04050c',
          mist: 0.24, tint: '125,122,180',
          glows: [{ x: 6, y: 72, size: 34, color: 'rgba(255,150,70,.26)', pulse: 7 }],
          fore: [HUNTER] }) },
      { text: 'Every hunter you ever knew taught you the same thing: never go in when the birds fall quiet.',
        layers: vista({ ...GEO.edge,
          sky: ['#050612 0%', '#0c0e2e 52%', '#17112c 84%', '#1f1328 100%'],
          stars: 62, far: '#0c0d27', near: '#050610', ground: '#04040b',
          mist: 0.22, tint: '120,120,175',
          glows: [{ x: 6, y: 72, size: 32, color: 'rgba(255,150,70,.24)', pulse: 7 }],
          fore: [HUNTER] }) },
      { text: 'The birds are falling quiet.',
        layers: [
          ...vista({ ...GEO.edge,
            sky: ['#040510 0%', '#0b0d28 56%', '#140f26 86%', '#1a1124 100%'],
            stars: 66, far: '#0a0b22', near: '#04050d', ground: '#03040a',
            mist: 0.21, tint: '115,120,172',
            glows: [{ x: 6, y: 72, size: 30, color: 'rgba(255,150,70,.23)', pulse: 7 }],
            fore: [HUNTER] }),
          // The last birds leave the trees, one by one, until none remain
          { kind: 'birds', depth: 0.25, count: 6, color: '#04040c', fromY: 36, toY: 6, seconds: 6, stagger: 0.7, seed: 5 }
        ] },
      { text: 'Behind you the hut is quiet. Ahead, the trees are quiet. Only one of them is quiet on its own.',
        layers: vista({ ...GEO.edge,
          sky: ['#04050f 0%', '#0a0c22 60%', '#160f22 100%'],
          stars: 70, far: '#090a1c', near: '#04050b', ground: '#030409',
          mist: 0.2, tint: '110,120,170',
          glows: [{ x: 6, y: 72, size: 28, color: 'rgba(255,150,70,.22)', pulse: 7 }],   // the hut, far behind
          fore: [HUNTER] }) }
    ]
  },

  /* 3. The Thinning Light: deep forest, the light draining away */
  {
    id: 'thinning',
    title: 'The Thinning Light',
    fireflies: 3,
    camera: { from: -0.4, to: 0.4, seconds: 55 },
    beats: [
      { text: 'The light thins as you walk, as if the trees are drinking it.',
        layers: vista({ ...GEO.thinning,
          sky: ['#1a2430 0%', '#26343a 50%', '#33423c 100%'],
          stars: 0, far: '#18221f', near: '#0a1011', ground: '#070b0b',
          mist: 0.3, tint: '190,200,170',
          glows: [{ x: 38, y: 18, size: 90, color: 'rgba(220,205,150,.32)', pulse: 10 },
                  { x: 66, y: 30, size: 60, color: 'rgba(200,200,150,.2)', pulse: 12 }] }) },
      { text: 'You mark your way like all hunters: the crooked silk-cotton tree, then the place where the light gets thin, then the place where something cracked overhead and went silent.',
        fireflies: 2,
        layers: vista({ ...GEO.thinning,
          sky: ['#0e141c 0%', '#162026 50%', '#1c2622 100%'],
          stars: 0, far: '#0f1715', near: '#060a0b', ground: '#040707',
          mist: 0.24, tint: '150,165,150',
          glows: [{ x: 40, y: 20, size: 50, color: 'rgba(200,190,140,.16)', pulse: 10 }] }) },
      { text: 'The forest does not feel like a place tonight. It feels like a mouth, politely waiting.',
        fireflies: 0,
        layers: vista({ ...GEO.thinning,
          nearXs: [2, 10, 20, 80, 90, 98], nearH: 94,
          sky: ['#040609 0%', '#070a0d 100%'],
          stars: 0, far: '#080c0c', near: '#010203', ground: '#010202',
          mist: 0.16, tint: '110,120,115' }) }
    ]
  },

  /* 4. Deeper in: almost pure dark */
  {
    id: 'deeper',
    fireflies: 7,
    camera: { from: 0.5, to: -0.5, seconds: 60 },
    interactives: [
      { id: 'lost-glow', type: 'orb', x: 25, y: 60, size: 6, depth: 0.5, sound: 'ember', effect: 'flare',
        whisper: 'Something small and warm. It does not belong to you.' }
    ],
    beats: [
      { text: 'The mist rises to your knees, then your waist.',
        layers: vista({ ...GEO.deeper,
          sky: ['#02040a 0%', '#060a18 100%'],
          stars: 10, moon: { x: 30, y: 12, size: 5, color: '#6f7fa6' },
          far: '#070c1c', near: '#03050c', ground: '#02030a',
          mist: 0.42, tint: '120,140,180' }) },
      { text: 'It smells of rain on old leaves, and of something older beneath.',
        layers: vista({ ...GEO.deeper,
          sky: ['#010206 0%', '#030510 100%'],
          stars: 4, far: '#04060f', near: '#020309', ground: '#010207',
          mist: 0.3, tint: '100,125,125' }) },
      { text: 'You tell yourself your own name, {name}, so you will not lose it.',
        layers: vista({ ...GEO.deeper,
          sky: ['#010103 0%', '#020308 100%'],
          stars: 0, far: '#030409', near: '#010205', ground: '#010104',
          mist: 0.16, tint: '90,100,120' }) },
      { text: 'The forest takes the sound and gives nothing back.',
        layers: vista({ ...GEO.deeper,
          sky: ['#000102 0%', '#010204 100%'],
          stars: 0, far: '#020307', near: '#000103', ground: '#000102',
          mist: 0.1, tint: '70,80,100' }) }
    ]
  },

  /* 5. The eyes: a faint green glimmer low in the dark */
  {
    id: 'eyes',
    fireflies: 2,
    camera: { from: -0.3, to: 0.3, seconds: 60 },
    interactives: [
      { id: 'small-eyes', type: 'eyes', x: 62, y: 52, size: 5, depth: 0.2,
        appearAfter: 3500, sound: 'blink', effect: 'blinkAway',
        whisper: 'Gone. You are not sure they were ever there.' }
    ],
    beats: [
      { text: 'Far ahead, low among the roots, two small lights.',
        layers: vista({ ...GEO.eyes,
          sky: ['#010305 0%', '#02080a 100%'],
          stars: 0, far: '#050b16', near: '#020408', ground: '#010305',
          mist: 0.22, tint: '90,150,130',
          lights: [{ x: 62, y: 80, size: 60, color: 'rgba(70,190,130,.2)', pulse: 6 }],
          fore: [CUE('dread')] }) },                                               // as the two lights open
      { text: 'They do not blink.',
        layers: vista({ ...GEO.eyes,
          sky: ['#010504 0%', '#03100c 100%'],
          stars: 0, far: '#04100f', near: '#010504', ground: '#010403',
          mist: 0.26, tint: '80,170,130',
          lights: [{ x: 62, y: 80, size: 80, color: 'rgba(70,200,140,.3)', pulse: 5 }] }) },
      { text: 'You feel certain they have been watching since the edge of the village.',
        layers: vista({ ...GEO.eyes,
          sky: ['#020604 0%', '#04140f 100%'],
          stars: 0, far: '#051612', near: '#010605', ground: '#010504',
          mist: 0.3, tint: '90,190,150',
          glows: [{ x: 62, y: 76, size: 120, color: 'rgba(60,180,120,.18)', pulse: 8 }],
          lights: [{ x: 62, y: 80, size: 90, color: 'rgba(80,210,150,.36)', pulse: 4 }] }) }
    ]
  },

  /* 6. The forest goes still: flat moonlit gray-blue */
  {
    id: 'still',
    fireflies: 0,
    still: true,
    camera: { from: 0.1, to: 0.1, seconds: 10 },
    beats: [
      { text: 'Then the forest goes still.',
        layers: vista({ ...GEO.still,
          sky: ['#1c2532 0%', '#222c3a 100%'],
          stars: 0, moon: { x: 70, y: 18, size: 9, color: '#b8c6d8' },
          far: '#2a3442', near: '#1f2833', ground: '#1a222d',
          mist: 0.22, tint: '170,185,200',
          fore: [BED(0, 2)] }) },                                                  // the forest goes still: wind and crickets fall away
      { text: 'No insects. No wind in the high leaves. Even the mist stops where it is.',
        layers: vista({ ...GEO.still,
          sky: ['#202a38 0%', '#2a3544 100%'],
          stars: 0, moon: { x: 70, y: 18, size: 9, color: '#c4d0e0' },
          far: '#313c4b', near: '#252f3c', ground: '#1f2733',
          mist: 0.32, tint: '180,195,210' }) },
      { text: 'You understand that this is not silence. It is listening.',
        layers: vista({ ...GEO.still,
          sky: ['#171f2b 0%', '#202a37 100%'],
          stars: 0, moon: { x: 70, y: 18, size: 9, color: '#aebccc' },
          far: '#232c39', near: '#19212b', ground: '#141b24',
          mist: 0.26, tint: '160,175,190' }) }
    ]
  },

  /* 7. The voice: a warm light wakes in the dark */
  {
    id: 'voice',
    fireflies: 3,
    next: 'thevoice',
    camera: { from: -0.2, to: 0.2, seconds: 60 },
    interactives: [
      { id: 'clearing', type: 'orb', x: 50, y: 60, size: 9, depth: 0.3, sound: 'hum', effect: 'flare',
        whisper: 'It knows the way you walk.' }
    ],
    beats: [
      { text: 'Something ahead draws a breath, the way a person does before speaking.',
        layers: vista({ ...GEO.voice,
          sky: ['#010206 0%', '#04070f 100%'],
          stars: 6, far: '#070c1e', near: '#010206', ground: '#010205',
          mist: 0.24, tint: '110,130,180',
          glows: [{ x: 50, y: 58, size: 50, color: 'rgba(255,140,50,.22)', pulse: 6 }],
          lights: [{ x: 50, y: 60, size: 10, color: 'rgba(255,200,120,.5)', pulse: 4 }],
          fore: [CUE('breath'), BED(1, 4, 3.4)] }) },                              // a breath into the silence; then the bed returns
      { text: 'And from every direction at once, softly, as if the trees had learned it from you:',
        layers: vista({ ...GEO.voice,
          sky: ['#060407 0%', '#120a0c 100%'],
          stars: 0, far: '#0c0b16', near: '#010206', ground: '#010205',
          mist: 0.26, tint: '200,150,120',
          glows: [{ x: 50, y: 57, size: 80, color: 'rgba(255,140,50,.38)', pulse: 5 }],
          lights: [{ x: 50, y: 60, size: 14, color: 'rgba(255,205,125,.65)', pulse: 3 }] }) },
      { text: '“{name}.”',
        layers: vista({ ...GEO.voice,
          sky: ['#0a0604 0%', '#1e0f08 55%', '#3a1a0c 100%'],
          stars: 0, far: '#140c10', near: '#010206', ground: '#010205',
          mist: 0.3, tint: '255,170,100',
          glows: [{ x: 50, y: 56, size: 120, color: 'rgba(255,140,50,.5)', pulse: 4 }],
          lights: [{ x: 50, y: 60, size: 20, color: 'rgba(255,215,140,.85)', pulse: 2.5 }],
          fore: [CUE('whisper-name')] }) }                                         // the name, from the far left and right at once
    ]
  },

  /* 8. The Voice: near-black, the two small lights far ahead. Four answers, four roads. */
  {
    id: 'thevoice',
    title: 'The Voice',
    fireflies: 0,
    camera: { from: -0.15, to: 0.15, seconds: 60 },
    beats: [
      { text: 'The breath becomes a voice. It is your {child}’s voice, and it calls your name, gently, from ahead. Your {child} is asleep on a mat far behind you.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#010205 0%', '#03050b 100%'],
          stars: 0, far: '#05081a', near: '#010205', ground: '#010204',
          mist: 0.18, tint: '110,125,170',
          lights: TWO_LIGHTS({ alpha: 0.55, size: 2.2, pulse: 6 }),
          fore: [CUE('whisper-call')] }) },
      { text: 'It calls again. Your name, in a voice you would follow anywhere, awake or dreaming.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#030204 0%', '#0a0608 100%'],
          stars: 0, far: '#0a0812', near: '#010205', ground: '#010204',
          mist: 0.22, tint: '170,140,130',
          lights: TWO_LIGHTS({ alpha: 0.8, size: 2.5, pulse: 4, halo: 16 }),
          fore: [CUE('whisper-again')] }) },
      { text: 'Then it asks: ‘Why have you come, walker?’',
        layers: vista({ ...GEO.thevoice,
          sky: ['#000102 0%', '#020306 100%'],
          stars: 0, far: '#04060f', near: '#000103', ground: '#000102',
          mist: 0.12, tint: '100,110,140',
          lights: TWO_LIGHTS({ alpha: 0.92, size: 2.6, pulse: 9 }),
          fore: [CUE('whisper-ask')] }) }
    ],
    // Each answer is remembered as the traveler's manner, and opens its own road
    choices: [
      { label: 'Give me the cure. Now.',             next: 'voice-demand', set: { manner: 'demanded' } },
      { label: 'I have gold. Name your price.',      next: 'voice-gold',   set: { manner: 'bargained' } },
      { label: 'Please. I am asking for help.',      next: 'voice-ask',    set: { manner: 'asked' } },
      { label: 'Say nothing. Stand still and listen.', next: 'voice-silent', set: { manner: 'silent' } }
    ]
  },

  /* 8a. Demanded: the warmth leaves; the lights go out and return behind you */
  {
    id: 'voice-demand',
    fireflies: 0,
    next: 'footprints',
    camera: { from: 0.2, to: -0.2, seconds: 50 },
    beats: [
      { text: 'The warmth drains out of the air. Small feet stop moving somewhere near.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#01030a 0%', '#030714 100%'],
          stars: 0, far: '#050a1c', near: '#010206', ground: '#010205',
          mist: 0.26, tint: '80,100,160',
          lights: TWO_LIGHTS({ alpha: 0.5, size: 2.2, pulse: 3 }) }) },
      { text: 'The lights ahead go out, one, then the other, like eyes closing.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#000105 0%', '#01030a 100%'],
          stars: 0, far: '#03060f', near: '#000103', ground: '#000103',
          mist: 0.2, tint: '70,85,130' }) },
      { text: 'You walk in the dark a long time. When the lights return they are behind you, and you understand: you will still be heard out. But the forest will make you walk back your rudeness, step by step.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#000104 0%', '#020409 100%'],
          stars: 0, far: '#04070f', near: '#000103', ground: '#000103',
          mist: 0.22, tint: '80,95,140',
          lights: TWO_LIGHTS({ x: 8, y: 46, gap: 1.6, size: 1.8, alpha: 0.6, pulse: 7 }) }) }
    ]
  },

  /* 8b. Bargained: laughter from three throats; the lights tease */
  {
    id: 'voice-gold',
    fireflies: 0,
    next: 'footprints',
    camera: { from: -0.3, to: 0.3, seconds: 45 },
    beats: [
      { text: 'A sound like nutshells cracking, close and delighted. Laughter from three throats at once, then none.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#030302 0%', '#0a0904 100%'],
          stars: 0, far: '#0d0c08', near: '#020201', ground: '#020201',
          mist: 0.22, tint: '190,170,110',
          lights: [...TWO_LIGHTS({ x: 28, y: 50, gap: 1.8, size: 1.9, alpha: 0.7, pulse: 0.9 }),
                   ...TWO_LIGHTS({ x: 50, y: 44, gap: 1.8, size: 1.9, alpha: 0.7, pulse: 1.1 }),
                   ...TWO_LIGHTS({ x: 72, y: 52, gap: 1.8, size: 1.9, alpha: 0.7, pulse: 0.8 })],
          fore: [CUE('laugh-gold')] }) },                                          // the laughter the text describes
      { text: '‘Gold is a village word,’ the voice says. ‘It means nothing where the trees can hear. But come. Come and bring your nothing.’',
        layers: vista({ ...GEO.thevoice,
          sky: ['#020201 0%', '#070603 100%'],
          stars: 0, far: '#0a0906', near: '#010101', ground: '#010101',
          mist: 0.2, tint: '170,150,100',
          lights: TWO_LIGHTS({ alpha: 0.85, size: 2.5, pulse: 3, halo: 22 }) }) },
      { text: 'The lights drift ahead of you, teasing, like men who have decided to enjoy you.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#020201 0%', '#060503 100%'],
          stars: 0, far: '#090805', near: '#010101', ground: '#010101',
          mist: 0.24, tint: '160,145,100',
          lights: [{ x: 38, y: 46, size: 2.4, color: 'rgba(255,214,150,.8)', pulse: 2.2 },
                   { x: 63, y: 55, size: 2.4, color: 'rgba(255,214,150,.8)', pulse: 2.9 }] }) }
    ]
  },

  /* 8c. Asked: the forest exhales; the lights wait like lamps for a guest */
  {
    id: 'voice-ask',
    fireflies: 2,
    next: 'footprints',
    camera: { from: -0.2, to: 0.2, seconds: 55 },
    beats: [
      { text: 'The forest exhales. ‘Asking,’ the voice says, ‘is the whole of the law here. Walk toward my voice. Only the polite arrive.’',
        layers: vista({ ...GEO.thevoice,
          sky: ['#040305 0%', '#100a0a 100%'],
          stars: 0, far: '#120d12', near: '#020103', ground: '#020102',
          mist: 0.32, tint: '210,170,140',
          lights: TWO_LIGHTS({ alpha: 0.85, size: 2.6, pulse: 8, halo: 20 }) }) },
      { text: 'The lights hold still ahead of you, patient now, like lamps set out for a guest.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#060404 0%', '#160d0a 100%'],
          stars: 0, far: '#18100f', near: '#020102', ground: '#030202',
          mist: 0.26, tint: '230,180,140',
          glows: [{ x: 50, y: 56, size: 70, color: 'rgba(255,150,70,.16)', pulse: 14 }],
          lights: TWO_LIGHTS({ alpha: 1, size: 3, pulse: 14, halo: 28 }) }) }
    ]
  },

  /* 8d. Silent: you listen; the forest decides you may be worth teaching */
  {
    id: 'voice-silent',
    fireflies: 0,
    next: 'footprints',
    still: true,                                   // the forest holds still while you listen...
    camera: { from: 0.05, to: -0.05, seconds: 60 },
    beats: [
      { text: 'You say nothing. You stand in the dark and let the forest hear you breathe.',
        layers: vista({ ...GEO.thevoice,
          sky: ['#000102 0%', '#010205 100%'],
          stars: 0, far: '#03050c', near: '#000102', ground: '#000102',
          mist: 0.16, tint: '90,100,130' }) },
      { text: 'A long time passes. Then, very close to your ear, something whispers: ‘This one listens. This one may be worth teaching.’',
        layers: vista({ ...GEO.thevoice,
          sky: ['#000102 0%', '#010205 100%'],
          stars: 0, far: '#03050c', near: '#000102', ground: '#000102',
          mist: 0.3, tint: '140,150,170',
          fore: [{ kind: 'mist', depth: 1.1, height: 40, bottom: 30, opacity: 0.12, tint: '170,180,200', seed: 21 }] }) },
      { text: 'The lights appear ahead of you, where there were none before.',
        still: false,                              // ...and moves again when the lights come
        layers: vista({ ...GEO.thevoice,
          sky: ['#010204 0%', '#030509 100%'],
          stars: 0, far: '#05081a', near: '#010205', ground: '#010204',
          mist: 0.18, tint: '120,130,170',
          lights: TWO_LIGHTS({ alpha: 0.9, size: 2.6, pulse: 10, halo: 14 }) }) }
    ]
  },

  /* 9. The Footprints: a fork of black roots. (Its choices arrive in part 3.) */
  {
    id: 'footprints',
    title: 'The Footprints',
    fireflies: 0,
    camera: { from: -0.25, to: 0.25, seconds: 55 },
    beats: [
      { text: 'The path forks at a knot of black roots, raised out of the earth like the knuckles of a buried hand.',
        layers: vista({ ...GEO.footprints,
          sky: ['#04070d 0%', '#0a0f18 100%'],
          stars: 0, far: '#0b111b', near: '#020306', ground: '#03050a',
          mist: 0.2, tint: '130,145,175',
          fore: [ROOTS(0)] }) },
      { text: 'Between the roots, in the soft earth: small footprints, bare and perfect. The toes point back toward the village.',
        layers: vista({ ...GEO.footprints,
          sky: ['#05080f 0%', '#0c121c 100%'],
          stars: 0, far: '#0d1320', near: '#020306', ground: '#03050a',
          mist: 0.14, tint: '150,160,190',
          fore: [ROOTS(0.6)] }) },
      { text: 'Every hunter knows the forest’s feet lie. So must its paths.',
        layers: vista({ ...GEO.footprints,
          sky: ['#020409 0%', '#060a12 100%'],
          stars: 0, far: '#080d17', near: '#010204', ground: '#020309',
          mist: 0.24, tint: '110,125,160',
          fore: [ROOTS(0.35)] }) }
    ],
    // Four roads. Three reach the clearing by different ways; one leaves the tale.
    choices: [
      { label: 'Follow the toes.', next: 'toes' },
      { label: 'Follow the heels.', next: 'heels' },
      { label: 'Step where the small feet stepped.', next: 'instep' },
      { label: 'Turn back. This is not for you.', next: 'turnedback' }
    ]
  },

  /* 10a. Toes: toward the village, and the forest turns you around */
  {
    id: 'toes',
    fireflies: 1,
    next: 'clearing',
    camera: { from: 0.4, to: -0.4, seconds: 50 },
    beats: [
      { text: 'You follow the toes, toward the village, and the forest folds around you like a sleeve.',
        layers: vista({ ...GEO.toes,
          sky: ['#03060c 0%', '#08101a 100%'],
          stars: 0, far: '#0a1220', near: '#020409', ground: '#020408',
          mist: 0.36, tint: '120,140,170' }) },
      { text: 'You walk a long time and pass the same crooked tree twice. The second time it is on your right, where it was on your left.',
        layers: vista({ ...GEO.toes, nearXs: [12, 70, 94],                 // the crooked tree, mirrored
          sky: ['#03050b 0%', '#070e17 100%'],
          stars: 0, far: '#09101c', near: '#020408', ground: '#020407',
          mist: 0.3, tint: '110,130,160' }) },
      { text: 'When the trees finally open, you are not back at the village. You are where you were going, and you arrive last, led.',
        layers: vista({ ...GEO.toes, nearXs: [2, 98],
          sky: ['#020409 0%', '#060a12 100%'],
          stars: 0, far: '#080d17', near: '#010204', ground: '#010205',
          mist: 0.22, tint: '150,160,170',
          lights: [{ x: 50, y: 44, size: 14, color: 'rgba(240,240,220,.45)', pulse: 40 }] }) }
    ]
  },

  /* 10b. Heels: against the pointing, and something keeps your pace */
  {
    id: 'heels',
    fireflies: 0,
    next: 'clearing',
    camera: { from: -0.4, to: 0.4, seconds: 50 },
    beats: [
      { text: 'You step past the small feet and walk against their pointing, into the darker half of the forest.',
        layers: vista({ ...GEO.heels,
          sky: ['#010205 0%', '#03050a 100%'],
          stars: 0, far: '#050814', near: '#010103', ground: '#010103',
          mist: 0.24, tint: '90,100,130' }) },
      { text: 'Behind you, softly, something follows, keeping your exact pace.',
        layers: vista({ ...GEO.heels,
          sky: ['#010204 0%', '#020409 100%'],
          stars: 0, far: '#040712', near: '#010103', ground: '#010103',
          mist: 0.26, tint: '90,100,130',
          lights: TWO_LIGHTS({ x: 92, y: 58, gap: 1.2, size: 1.5, alpha: 0.4, pulse: 7 }),
          fore: [CUE('follow')] }) },                                              // something follows, keeping your pace
      { text: 'When you stop, it stops. When you hurry, it hurries. Patient as a shadow.',
        layers: vista({ ...GEO.heels,
          sky: ['#000103 0%', '#010307 100%'],
          stars: 0, far: '#03060f', near: '#000102', ground: '#000102',
          mist: 0.22, tint: '80,90,120',
          lights: TWO_LIGHTS({ x: 86, y: 56, gap: 1.6, size: 1.9, alpha: 0.55, pulse: 7 }),
          fore: [CUE('follow-hurry')] }) }                                         // it stops when you stop, then hurries
    ]
  },

  /* 10c. Instep: you wear the small prints until they are yours */
  {
    id: 'instep',
    fireflies: 0,
    next: 'clearing',
    camera: { from: -0.2, to: 0.2, seconds: 50 },
    beats: [
      { text: 'You set your feet in the small prints, one by one. The mud takes your weight and does not complain.',
        layers: vista({ ...GEO.footprints,
          sky: ['#05080f 0%', '#0c121c 100%'],
          stars: 0, far: '#0d1320', near: '#020306', ground: '#03050a',
          mist: 0.16, tint: '150,160,190',
          fore: [ROOTS(0.6)] }) },
      { text: 'With every step the prints fit you better. By the tenth step they are your size. By the twentieth, you cannot remember whose feet you are following.',
        layers: vista({ ...GEO.footprints,
          sky: ['#04070d 0%', '#0a1018 100%'],
          stars: 0, far: '#0b111b', near: '#020306', ground: '#03050a',
          mist: 0.2, tint: '140,150,180',
          fore: [ROOTS(0.7, 1.7)] }) },
      { text: 'You walk out of the lie wearing it comfortably, and the trees lean in to look at you.',
        layers: vista({ ...GEO.instep,
          sky: ['#020409 0%', '#050912 100%'],
          stars: 0, far: '#070c17', near: '#010204', ground: '#010205',
          mist: 0.24, tint: '120,135,165' }) }
    ]
  },

  /* 10d. Turned back: an ending, THE WALK HOME. The forest lets you go, and says nothing. */
  {
    id: 'turnedback',
    title: 'The Walk Home',
    titleCard: 'THE WALK HOME',
    fireflies: 0,
    next: null,
    endLabel: 'Begin again',
    camera: { from: 0.3, to: -0.3, seconds: 60 },
    beats: [
      { text: 'The way home opens before you finish the thought. No branch catches you. No root trips you. Nothing follows. That is the frightening part.',
        layers: vista({ ...GEO.toes, nearXs: [2, 98],
          sky: ['#04070d 0%', '#0a0f18 100%'],
          stars: 0, far: '#0b111c', near: '#020306', ground: '#03050a',
          mist: 0.18, tint: '140,150,175',
          fore: [{ kind: 'path', depth: 0.45, height: 40, bottom: 0, color: 'rgba(150,165,195,.3)', base: '#0e131c' },
                 BED(0, 1.5)] }) },                                                // nothing follows: the bed falls silent for the whole beat
      { text: 'You reach the village edge as the sky goes grey. Your {child} is asleep on the mat, breathing small, but breathing.',
        layers: vista({ ...GEO.mat,
          sky: ['#2a3038 0%', '#454b52 60%', '#5e605e 100%'],
          stars: 0, far: '#262b31', near: '#14171b', ground: '#121418',
          mist: 0.3, tint: '200,205,210',
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#0e1013', lit: false },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#121418', lit: false },
                 BED(1, 3)],                                                       // ...and returns at the village edge
          lights: [{ x: 50, y: 72, size: 18, depth: 0.5, color: 'rgba(255,150,70,.3)', pulse: 7 }] }) },
      { text: 'The fever breaks at noon. Or it does not. The tale does not say, because you turned back, and the forest keeps whatever is not said inside it.',
        layers: vista({ ...GEO.mat,
          sky: ['#5c6266 0%', '#7a7e82 55%', '#8c8c88 100%'],
          stars: 0, far: '#4a4f54', near: '#2a2d31', ground: '#222428',
          mist: 0.34, tint: '225,225,220',
          fore: [{ kind: 'hut', depth: 0.5, x: 50, bottom: 26, width: 40, height: 22, color: '#1a1c1f', lit: false },
                 { kind: 'hut', depth: 0.5, x: 16, bottom: 27, width: 22, height: 12, color: '#1e2023', lit: false }] }) }
    ]
  },

  /* 11. The Clearing: a still light, three small figures, a greeting by manner, and the price */
  {
    id: 'clearing',
    title: 'The Clearing',
    fireflies: 0,
    camera: { from: -0.15, to: 0.15, seconds: 70 },
    beats: [
      { text: 'The dark here is older. It has a weight, like deep water.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010305 0%', '#02070a 100%'],
          stars: 0, far: '#030b0e', near: '#000203', ground: '#010304',
          mist: 0.3, tint: '70,110,115' }) },
      { text: 'Ahead, between the roots, there is a light. It is not fire. Fire moves.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010305 0%', '#03080b 100%'],
          stars: 0, far: '#040c10', near: '#000203', ground: '#010304',
          mist: 0.22, tint: '120,140,140',
          fore: [STILL_LIGHT({ light: 0.7, halo: 12 })] }) },
      { text: 'Around the still light sit three small figures, waiting like they have always been waiting.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010305 0%', '#03080b 100%'],
          stars: 0, far: '#050d11', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '140,155,150',
          fore: [STILL_LIGHT({ light: 0.85, halo: 14, figures: true })] }) },
      { // The greeting: one line, chosen by the manner saved at the voice
        get text() { return GREETINGS[state.manner] || GREETINGS.asked; },
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#050a0c 100%'],
          stars: 0, far: '#060e12', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '170,175,160',
          fore: [STILL_LIGHT({ light: 0.9, halo: 15, figures: true }), CUE('whisper-dry')] }) },
      { text: 'One speaks without turning. ‘The root is real. It cures anything, and it is honest, which is more than most cures can say. The sickness leaves your {child} and settles into whoever carries the price. Every illness must live somewhere. Tonight, you choose the address.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#010304 0%', '#04080a 100%'],
          stars: 0, far: '#050c10', near: '#000203', ground: '#010304',
          mist: 0.16, tint: '150,160,150',
          fore: [STILL_LIGHT({ light: 0.9, halo: 15, figures: true }), CUE('whisper-dry')] }) },
      { text: 'You think of that breath, small as a moth, and you hold out your hand. The fire does not flinch.',
        layers: vista({ ...GEO.clearing,
          sky: ['#030505 0%', '#080c0c 100%'],
          stars: 0, far: '#081012', near: '#000203', ground: '#020404',
          mist: 0.18, tint: '200,195,170',
          fore: [STILL_LIGHT({ light: 1, halo: 19, figures: true })] }) },
      { text: '‘The root is the gift. The price is a name. The name of the first person who will greet you at the village edge. That one will dream of leaves from tonight, and every night after, until the debt is done.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#000203 0%', '#020507 100%'],
          stars: 0, far: '#030a0d', near: '#000102', ground: '#000203',
          mist: 0.24, tint: '110,130,130',
          fore: [STILL_LIGHT({ light: 0.75, halo: 12, figures: true })] }) }
    ],
    // The price, saved as state.price. The first two also ask for a name (state.pricename).
    // Typing your own name, as living or dead, is its own answer: 'selfname'.
    // (`set` and `next` are getters because they depend on the name just typed.)
    choices: [
      { label: 'I name one of the living.', ask: { key: 'pricename', prompt: 'Speak the name.' },
        get set()  { return { price: namesSelf() ? 'selfname' : 'living' }; },
        get next() { return namesSelf() ? 'answer-selfname' : 'answer-living'; } },
      { label: 'I name one of the dead.', ask: { key: 'pricename', prompt: 'Speak the name.' },
        get set()  { return { price: namesSelf() ? 'selfname' : 'dead' }; },
        get next() { return namesSelf() ? 'answer-selfname' : 'answer-dead'; } },
      { label: 'I keep my name. Take nothing.', next: 'answer-kept', set: { price: 'kept' } },
      { label: 'Take me instead. Leave every name out of it.', next: 'answer-self', set: { price: 'self' } }
    ]
  },

  /* 12a. Answer: a living name */
  {
    id: 'answer-living',
    fireflies: 0,
    next: 'walkback',
    camera: { from: 0.1, to: -0.1, seconds: 50 },
    beats: [
      { text: 'The three figures lean together, and the still light flickers, taking the name the way a lamp takes a moth.',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#050a0c 100%'], stars: 0, far: '#060e12', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '180,180,160',
          fore: [STILL_LIGHT({ light: 0.95, halo: 16, figures: true, flicker: true })] }) },
      { text: '‘A living name,’ says the one who speaks. ‘Heavy. Kind. Cruel. All the interesting ones are.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#050a0c 100%'], stars: 0, far: '#060e12', near: '#000203', ground: '#010304',
          mist: 0.18, tint: '190,180,150',
          fore: [STILL_LIGHT({ light: 0.85, halo: 15, figures: true })] }) },
      { text: 'The root appears in your hand. You did not see it pass. It is cold, and heavier than a root should be.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010306 0%', '#03070c 100%'], stars: 0, far: '#040b12', near: '#000203', ground: '#010305',
          mist: 0.24, tint: '110,140,170',
          fore: [STILL_LIGHT({ light: 0.6, halo: 12, figures: true })] }) }
    ]
  },

  /* 12b. Answer: a dead name */
  {
    id: 'answer-dead',
    fireflies: 0,
    next: 'walkback',
    camera: { from: -0.1, to: 0.1, seconds: 50 },
    beats: [
      { text: '‘A dead name,’ says the one who speaks, and the other two sigh, long, like wind leaving a room.',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#04090b 100%'], stars: 0, far: '#050d11', near: '#000203', ground: '#010304',
          mist: 0.42, tint: '160,170,165',
          fore: [STILL_LIGHT({ light: 0.7, halo: 13, figures: true })] }) },
      { text: '‘The dead are our neighbors,’ it says. ‘We will enjoy meeting this one again. Walk home, walker. The path knows you now.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#04090b 100%'], stars: 0, far: '#050d11', near: '#000203', ground: '#010304',
          mist: 0.22, tint: '170,175,160',
          fore: [STILL_LIGHT({ light: 0.78, halo: 14, figures: true })] }) },
      { text: 'The root is in your hand. It is warm, the way a hand is warm a moment after letting go.',
        layers: vista({ ...GEO.clearing,
          sky: ['#040404 0%', '#0a0807 100%'], stars: 0, far: '#0c0c0c', near: '#010202', ground: '#020303',
          mist: 0.2, tint: '220,180,140',
          glows: [{ x: 50, y: 70, size: 60, color: 'rgba(255,170,100,.14)', pulse: 12 }],
          fore: [STILL_LIGHT({ light: 0.7, halo: 13, figures: true })] }) }
    ]
  },

  /* 12c. Answer: kept */
  {
    id: 'answer-kept',
    fireflies: 0,
    next: 'walkback',
    camera: { from: 0, to: 0.1, seconds: 50 },
    beats: [
      { text: '‘Kept,’ says the one who speaks, and the still light dims, politely, like a lamp in an empty room.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010304 0%', '#03070a 100%'], stars: 0, far: '#040b0f', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '140,150,150',
          fore: [STILL_LIGHT({ light: 0.45, halo: 10, figures: true })] }) },
      { text: '‘A name is a heavy thing to carry whole. Take yours and go. The root stays with us. Some fevers break on their own, walker. Some do not. That is the shape of the world.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#010304 0%', '#02060a 100%'], stars: 0, far: '#040a0e', near: '#000203', ground: '#010304',
          mist: 0.18, tint: '130,140,145',
          fore: [STILL_LIGHT({ light: 0.4, halo: 10, figures: true })] }) },
      { text: 'Your hands are empty. They are your own.',
        layers: vista({ ...GEO.clearing,
          sky: ['#010203 0%', '#020407 100%'], stars: 0, far: '#03080c', near: '#000102', ground: '#000203',
          mist: 0.14, tint: '110,120,130',
          fore: [STILL_LIGHT({ light: 0.25, halo: 8, figures: true })] }) }
    ]
  },

  /* 12d. Answer: take me instead */
  {
    id: 'answer-self',
    fireflies: 0,
    next: 'walkback',
    still: true,                                   // the forest goes very quiet
    camera: { from: 0, to: 0, seconds: 30 },
    beats: [
      { text: 'The forest goes very quiet, the way a room goes quiet when someone has said something true.',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#050a0c 100%'], stars: 0, far: '#060e12', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '170,175,160',
          fore: [STILL_LIGHT({ light: 0.8, halo: 14, figures: true })] }) },
      { text: '‘The walker names no one,’ says the one who speaks, slowly. ‘That has not happened in a long time. Hold out your hand.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#020405 0%', '#060b0d 100%'], stars: 0, far: '#070f13', near: '#000203', ground: '#010304',
          mist: 0.2, tint: '190,185,165',
          fore: [STILL_LIGHT({ light: 0.9, halo: 17, figures: true })] }) },
      { text: 'The root is placed in your palm by three small hands, one after another, like something being entrusted.',
        layers: vista({ ...GEO.clearing,
          sky: ['#040404 0%', '#0c0a08 100%'], stars: 0, far: '#0e0e0c', near: '#010202', ground: '#020303',
          mist: 0.2, tint: '230,200,160',
          fore: [STILL_LIGHT({ light: 1, halo: 20, figures: true })] }) }
    ]
  },

  /* 12e. Answer: you named yourself */
  {
    id: 'answer-selfname',
    fireflies: 0,
    next: 'walkback',
    camera: { from: -0.1, to: 0.1, seconds: 50 },
    beats: [
      { text: 'The forest takes the name, and then the forest laughs. All three of them, from three throats, like nutshells cracking.',
        layers: vista({ ...GEO.clearing,
          sky: ['#030302 0%', '#0a0904 100%'], stars: 0, far: '#0d0c08', near: '#010101', ground: '#020201',
          mist: 0.22, tint: '200,180,120',
          fore: [STILL_LIGHT({ light: 0.95, halo: 17, figures: true, flicker: true }), CUE('laugh')] }) },
      { text: '‘Walker,’ says the one who speaks, and even the still light leans in. ‘You have paid with yourself. The name and the walker are the same name. We have not been paid like this in a hundred years. Go home. We will keep it well.’',
        layers: vista({ ...GEO.clearing,
          sky: ['#030403 0%', '#0a0b08 100%'], stars: 0, far: '#0d0f0c', near: '#010101', ground: '#020201',
          mist: 0.2, tint: '210,200,160',
          fore: [STILL_LIGHT({ light: 1, halo: 23, figures: true })] }) },
      { text: 'The root is in your hand, and it is neither cold nor warm. It is waiting.',
        layers: vista({ ...GEO.clearing,
          sky: ['#020304 0%', '#050709 100%'], stars: 0, far: '#070b0e', near: '#000102', ground: '#010203',
          mist: 0.2, tint: '160,165,165',
          fore: [STILL_LIGHT({ light: 0.75, halo: 13, figures: true })] }) }
    ]
  },

  /* 13. The Walk Back: tap the landmarks in the order the way was told, reversed */
  {
    id: 'walkback',
    title: 'The Walk Back',
    fireflies: 1,
    camera: { from: 0.3, to: -0.3, seconds: 80 },
    // Every price leads to its own ending (state.price is set in the clearing)
    get next() { return PRICES.includes(state.price) ? 'ending-' + state.price : 'ending-kept'; },
    beats: [
      { text: 'The path home only works in reverse. The forest will not carry you out. You must walk it back the way it was told.',
        layers: vista({ ...GEO.clearing,
          sky: ['#000203 0%', '#010406 100%'], stars: 0, far: '#030a0d', near: '#000102', ground: '#000203',
          mist: 0.26, tint: '100,120,125',
          fore: [STILL_LIGHT({ light: 0.32, halo: 9, figures: true })] }) }
    ],
    // Cards are shown shuffled; they must be tapped in THIS order. See showWalk().
    walk: {
      wrong: 'The trees close. The path folds back on itself. Begin the walk again.',
      steps: [
        { card: 'The fireless clearing',
          text: 'You leave the still light behind you. None of the three turn to watch you go. That is worse than watching.',
          layers: vista({ ...GEO.clearing,
            sky: ['#000203 0%', '#010406 100%'], stars: 0, far: '#030a0d', near: '#000102', ground: '#000203',
            mist: 0.3, tint: '100,120,125',
            fore: [STILL_LIGHT({ light: 0.2, halo: 7, figures: true })] }) },
        { card: 'The fork of black roots',
          text: 'The fork of black roots takes you through, one way only, and does not lie to you on the way out.',
          layers: vista({ ...GEO.footprints,
            sky: ['#03060c 0%', '#080d16 100%'], stars: 0, far: '#0a101a', near: '#020306', ground: '#03050a',
            mist: 0.2, tint: '130,145,175',
            fore: [ROOTS(0)] }) },
        { card: 'The cracking sound',
          text: 'Something cracks, once, high above, and does not crack again. You do not look up. Looking up is how the forest keeps people.',
          layers: vista({ ...GEO.thinning,
            sky: ['#05080b 0%', '#090d10 100%'], stars: 0, far: '#0a0f0f', near: '#010203', ground: '#010202',
            mist: 0.16, tint: '120,130,125' }) },
        { card: 'The thinning light',
          text: 'The light thickens as you walk. The trees give it back grudgingly, like debts.',
          layers: vista({ ...GEO.thinning,
            sky: ['#1e2834 0%', '#2c3a40 50%', '#3c4a42 100%'], stars: 0, far: '#1a2421', near: '#0b1112', ground: '#080c0c',
            mist: 0.32, tint: '200,205,175',
            glows: [{ x: 40, y: 18, size: 100, color: 'rgba(230,215,160,.36)', pulse: 10 }] }) },
        { card: 'The crooked silk-cotton tree',
          text: 'The crooked silk-cotton tree stands at the edge of the last dark, crooked as a question. You do not answer it. You walk past, and the village is there, smelling of woodsmoke and morning.',
          layers: vista({ ...GEO.edge,
            sky: ['#263450 0%', '#5e5e78 45%', '#c4825a 85%', '#eaa86a 100%'], stars: 0,
            far: '#2c2638', near: '#141019', ground: '#100c12',
            mist: 0.34, tint: '225,205,185',
            glows: [{ x: 8, y: 72, size: 34, color: 'rgba(255,170,90,.3)', pulse: 7 }] }) }
      ]
    }
  },

  /* 14a. Ending: THE HEALER'S DEBT (a living name) */
  {
    id: 'ending-living',
    title: 'The Healer’s Debt',
    titleCard: 'THE HEALER’S DEBT',
    fireflies: 0,
    next: null,
    endLabel: 'Begin again',
    camera: { from: -0.3, to: 0.3, seconds: 70 },
    beats: [
      { text: 'You come out of the forest by the ordinary path, and the village smells of woodsmoke and yesterday, as if nothing in the world had ever happened in the night.',
        layers: VILLAGE({ lit: false, sky: ['#3a4a66 0%', '#8a7a80 50%', '#e0a070 100%'], far: '#3a3442', near: '#1c1820', ground: '#1a1418',
          mist: 0.34, tint: '230,210,190', hut: '#120c0e', door: 0.22 }) },
      { text: 'Your {child} wakes at dawn, cool and clear, asking for water and then for food, the way fevers that end always do.',
        layers: VILLAGE({ lit: false, sky: ['#4a6a8a 0%', '#9aa6b0 55%', '#e8c098 100%'], far: '#4a4e5a', near: '#22242c', ground: '#1e1c20',
          mist: 0.24, tint: '235,225,210', hut: '#16141a' }) },
      { text: '{pricename} greets you at the edge, first of everyone, and is warm to you, and does not know why.',
        layers: vista({ ...GEO.edge, sky: ['#5a7090 0%', '#a8acb0 55%', '#ecc89c 100%'], stars: 0,
          far: '#4a4a56', near: '#24222a', ground: '#1e1a1e', mist: 0.22, tint: '240,225,205' }) },
      { text: 'From that night on, {pricename} dreams of leaves. Green ones, dark ones, leaves in a wind that makes no sound. Some mornings {pricename} wakes with dirt under the nails and cannot say where it came from.',
        layers: VILLAGE({ lit: false, sky: ['#020604 0%', '#06120c 100%'], far: '#06140e', near: '#020504', ground: '#020403',
          mist: 0.34, tint: '110,190,140', hut: '#010302', stars: 20,
          glows: [{ x: 50, y: 60, size: 90, color: 'rgba(90,190,120,.12)', pulse: 9 }] }) },
      { text: 'You pay your debt the only way it can be paid: you never tell. The forest keeps whatever is said inside it, and you have said nothing.',
        layers: VILLAGE({ sky: ['#02030a 0%', '#060814 100%'], far: '#080a18', near: '#030409', ground: '#030308',
          mist: 0.14, tint: '120,130,170', hut: '#020206', stars: 60, door: 0.18 }) }
    ]
  },

  /* 14b. Ending: THE OPEN PLACE (a dead name) */
  {
    id: 'ending-dead',
    title: 'The Open Place',
    titleCard: 'THE OPEN PLACE',
    fireflies: 0,
    next: null,
    endLabel: 'Begin again',
    camera: { from: 0.3, to: -0.3, seconds: 70 },
    beats: [
      { text: 'Your {child} wakes at dawn, cool and clear, and the house is loud with ordinary life by noon.',
        layers: VILLAGE({ lit: false, sky: ['#5a7a9a 0%', '#a8b4bc 55%', '#ecd0a4 100%'], far: '#505664', near: '#26282e', ground: '#222024',
          mist: 0.2, tint: '240,232,215', hut: '#1a171a' }) },
      { text: 'At the village edge, no one waits for you. The one you named has been gone for years, but today the grave feels less like a far field and more like a neighbor’s door.',
        layers: vista({ ...GEO.edge, sky: ['#6a7480 0%', '#949aa0 55%', '#b0aca4 100%'], stars: 0,
          far: '#50545a', near: '#2a2c30', ground: '#24262a', mist: 0.3, tint: '210,212,210' }) },
      { text: 'The old people say the dead are our neighbors, and the forest merely asked which neighbor you could spare.',
        layers: VILLAGE({ lit: false, sky: ['#1c1830 0%', '#3e2c48 55%', '#7a4a4a 100%'], far: '#241c2c', near: '#110c16', ground: '#0e0a12',
          mist: 0.24, tint: '200,170,190', hut: '#0a070c', stars: 10, door: 0.3 }) },
      { text: 'That night you dream of leaves. In the dream, someone you buried is breathing.',
        layers: VILLAGE({ lit: false, sky: ['#010307 0%', '#03070c 100%'], far: '#050a10', near: '#010204', ground: '#010203',
          mist: 0.3, tint: '130,170,150', hut: '#010102', stars: 40,
          lights: [{ x: 74, y: 66, size: 22, color: 'rgba(150,210,170,.22)', pulse: 5 }] }) }
    ]
  },

  /* 14c. Ending: THE KEPT NAME */
  {
    id: 'ending-kept',
    title: 'The Kept Name',
    titleCard: 'THE KEPT NAME',
    fireflies: 0,
    next: null,
    endLabel: 'Begin again',
    camera: { from: -0.2, to: 0.2, seconds: 70 },
    beats: [
      { text: 'You walk home with empty hands, and the way is long, and nothing follows you, and the dawn is grey and ordinary.',
        layers: vista({ ...GEO.toes, nearXs: [2, 98], sky: ['#3a4048 0%', '#5a6068 60%', '#6e706e 100%'], stars: 0,
          far: '#30353c', near: '#16191d', ground: '#14161a', mist: 0.32, tint: '200,205,210',
          fore: [{ kind: 'path', depth: 0.45, height: 40, bottom: 0, color: 'rgba(170,175,185,.22)', base: '#2a2e34' }] }) },
      { text: 'Your {child} wakes at noon, cool and clear, asking for water, as if the fever had been a long dream the whole house shared.',
        layers: VILLAGE({ lit: false, sky: ['#6a7884 0%', '#9aa2a8 55%', '#b6b4ac 100%'], far: '#565c64', near: '#2c3034', ground: '#26282c',
          mist: 0.26, tint: '225,225,220', hut: '#1c1e21' }) },
      { text: 'Some say the forest lets a fever go, now and then, for a walker who would not sell a name. Some say it was going to break anyway.',
        layers: VILLAGE({ lit: false, sky: ['#202838 0%', '#3c4452 60%', '#58565a 100%'], far: '#262c36', near: '#12151b', ground: '#101218',
          mist: 0.3, tint: '170,180,195', hut: '#0c0e12', stars: 8, door: 0.25 }) },
      { text: 'The tale does not say which, because you kept your name, and the forest keeps whatever is not said inside it.',
        layers: VILLAGE({ sky: ['#03050a 0%', '#070a12 100%'], far: '#080c16', near: '#020408', ground: '#020306',
          mist: 0.34, tint: '120,130,160', hut: '#010204', stars: 50 }) }
    ]
  },

  /* 14d. Ending: THE CARRIER (take me instead) */
  {
    id: 'ending-self',
    title: 'The Carrier',
    titleCard: 'THE CARRIER',
    fireflies: 0,
    next: null,
    endLabel: 'Begin again',
    camera: { from: 0.2, to: -0.2, seconds: 70 },
    beats: [
      { text: 'You come out of the forest carrying the fever the way other travelers carry firewood: close to the chest, and careful of the wind.',
        layers: vista({ ...GEO.edge, sky: ['#2a2440 0%', '#6a4a5a 50%', '#c86a4a 88%', '#e88a54 100%'], stars: 0,
          far: '#2a1e30', near: '#140c18', ground: '#100a12', mist: 0.3, tint: '230,180,160', fore: [HUNTER] }) },
      { text: 'Your {child} wakes at dawn, cool and clear, and does not know why you are crying, and you do not try to explain.',
        layers: VILLAGE({ lit: false, sky: ['#4a6080 0%', '#9a9ca8 55%', '#e4b890 100%'], far: '#484a56', near: '#22222a', ground: '#1e1a1e',
          mist: 0.26, tint: '235,220,205', hut: '#16131a' }) },
      { text: 'The fever is patient with you. It waits three days, the way the forest waits, and then it comes, and it is nothing you cannot carry. You have met worse in the dark, and you were polite to it.',
        layers: VILLAGE({ sky: ['#0c0608 0%', '#1e0c0c 55%', '#341410 100%'], far: '#1a0c0e', near: '#0a0506', ground: '#0a0505',
          mist: 0.2, tint: '220,140,110', hut: '#050203', stars: 6, door: 0.5, doorPulse: 1.6 }) },
      { text: 'Some nights, in the fever, you dream of leaves. In the dream, three small figures sit around a still light, keeping a seat for you. You tell them: not yet.',
        layers: vista({ ...GEO.clearing, sky: ['#010305 0%', '#03080b 100%'], stars: 0,
          far: '#050d11', near: '#000203', ground: '#010304', mist: 0.24, tint: '150,165,155',
          fore: [STILL_LIGHT({ light: 0.7, halo: 13, figures: true })] }) }
    ]
  },

  /* 14e. Ending: THE SAME NAME (you gave your own name: 'The name and the walker are the same name.') */
  {
    id: 'ending-selfname',
    title: 'The Same Name',
    titleCard: 'THE SAME NAME',
    fireflies: 2,
    next: null,
    endLabel: 'Begin again',
    camera: { from: -0.3, to: 0.3, seconds: 70 },
    beats: [
      { text: 'You walk home and the path is straight, for once, as if the forest were walking you out itself.',
        layers: vista({ ...GEO.toes, nearXs: [2, 98], sky: ['#30405a 0%', '#76788a 55%', '#d8a87c 100%'], stars: 0,
          far: '#34364a', near: '#16161f', ground: '#121218', mist: 0.26, tint: '225,210,195',
          fore: [{ kind: 'path', depth: 0.45, height: 44, bottom: 0, color: 'rgba(210,200,190,.28)', base: '#2c2a32' }] }) },
      { text: 'Your {child} wakes at dawn, cool and clear. The fever never comes for you. Some debts, the forest keeps a different way.',
        layers: VILLAGE({ lit: false, sky: ['#4e6a88 0%', '#a0a8b2 55%', '#e8c49c 100%'], far: '#4a4e5a', near: '#22242c', ground: '#1e1c20',
          mist: 0.22, tint: '235,225,210', hut: '#16141a' }) },
      { text: 'From that night on, you dream of leaves. Green ones, dark ones, leaves in a wind that makes no sound. In the dream you are always walking, and the walking is easy, and the trees know your name, because you gave it to them yourself.',
        layers: vista({ ...GEO.thinning, sky: ['#020805 0%', '#06140d 100%'], stars: 0,
          far: '#07160f', near: '#020604', ground: '#020504', mist: 0.34, tint: '110,195,145',
          glows: [{ x: 40, y: 22, size: 90, color: 'rgba(100,200,130,.14)', pulse: 10 }] }) },
      { text: 'You never tell anyone. But on quiet nights, when the crickets go silent all at once, you find yourself listening for the call. And part of you, the part with your name on it, is always ready to answer.',
        layers: VILLAGE({ sky: ['#01020a 0%', '#050716 100%'], far: '#070918', near: '#020308', ground: '#020206',
          mist: 0.16, tint: '120,130,175', hut: '#010104', stars: 70,
          lights: TWO_LIGHTS({ x: 88, y: 60, gap: 1.2, size: 1.4, alpha: 0.45, pulse: 8 }) }) }
    ]
  }
];

/* ==========================================================================
   PART 4 — ENGINE
   Nothing below should need editing to add scenes, art or audio.
   ========================================================================== */

/* ---------- Small helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);               // smoothstep
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Seeded random so a scene looks the same every visit. */
function rng(seed) {
  let a = (seed || 1) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const el = (cls, parent, css) => {
  const e = document.createElement('div');
  if (cls) e.className = cls;
  if (css) e.style.cssText = css;
  if (parent) parent.appendChild(e);
  return e;
};

/* ---------- Story words ----------
   Every story line, choice label and whisper goes through tell(), so the tale
   always uses what the traveler chose at the door. Tokens, in {} or []:
     {name}  the traveler's name
     {pricename}  the name given as the price in the clearing
     {child} son / daughter
     {they} he / she    {them} him / her    {their} his / her    {theirs} his / hers
   A capitalised token ({They}) gives a capitalised word, for the start of a sentence. */
const CHILD_WORDS = {
  son:      { child: 'son',      they: 'he',  them: 'him', their: 'his', theirs: 'his' },
  daughter: { child: 'daughter', they: 'she', them: 'her', their: 'her', theirs: 'hers' }
};
function tell(text) {
  const w = CHILD_WORDS[state.gender] || { child: 'child', they: 'they', them: 'them', their: 'their', theirs: 'theirs' };
  return text.replace(/[\[{](name|pricename|child|they|them|their|theirs)[\]}]/gi, (m, key) => {
    const k = key.toLowerCase();
    if (k === 'name') return state.name || 'Traveler';
    if (k === 'pricename') return state.pricename || 'someone';
    const word = w[k];
    return key[0] === key[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
  });
}

/* ---------- Game state ---------- */
/** How the traveler speaks to the forest. Set by a choice's `set: { manner }`. */
const MANNERS = ['demanded', 'bargained', 'asked', 'silent'];
/** What was given in the clearing. Each has an answer-<price> and an ending-<price> scene. */
const PRICES = ['living', 'dead', 'kept', 'self', 'selfname'];

const state = {
  name: '',
  age: null,          // number of rains
  gender: '',         // 'son' | 'daughter'
  manner: null,       // story memory: one of MANNERS, unset (null) until the voice is answered
  pricename: null,    // story memory: the name typed in the clearing, unset (null) until then
  price: null,        // story memory: one of PRICES, the answer given in the clearing
  sceneId: null
};

/** The traveler (name, age, gender, manner, pricename, price) is stored together as one JSON object. */
function saveProfile() {
  const { name, age, gender, manner, pricename, price } = state;
  try { localStorage.setItem(CONFIG.storageKey, JSON.stringify({ name, age, gender, manner, pricename, price })); }
  catch (e) { /* private mode: ignore */ }
}
function loadProfile() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (typeof p.name === 'string') state.name = p.name.slice(0, 20);
    if (Number.isInteger(p.age)) state.age = p.age;
    if (p.gender === 'son' || p.gender === 'daughter') state.gender = p.gender;
    if (MANNERS.includes(p.manner)) state.manner = p.manner;
    if (typeof p.pricename === 'string') state.pricename = p.pricename.slice(0, 20);
    if (PRICES.includes(p.price)) state.price = p.price;
  } catch (e) { /* corrupt or unavailable: start fresh */ }
}

/** Forget this walk's story memory (manner, price, pricename). The traveler is kept. */
function forgetTale() {
  state.manner = null;
  state.price = null;
  state.pricename = null;
  saveProfile();
}

/** True when the name given in the clearing is the traveler's own (ignoring case, spaces and accents). */
const plainName = (s) => (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
function namesSelf() {
  return !!state.pricename && plainName(state.pricename) === plainName(state.name);
}

/* ==========================================================================
   Sound: WebAudio oscillator placeholders, or real files when `src` is set
   ========================================================================== */
const Sound = (() => {
  let ctx = null, master = null, ambient = null;   // ambient = the bed's bus gain once running
  let comp = null, windGain = null;     // the output compressor; the wind's level node (for measuring)

  /**
   * The safety limiter's transfer curve: y = x up to `knee`, then knee + (1 - knee) * tanh(...),
   * which meets the straight line smoothly and approaches 1.0 without ever reaching it.
   * An odd number of points puts x = 0 exactly on a point, so silence stays exact silence.
   */
  function softLimitCurve(knee) {
    const n = 4097, curve = new Float32Array(n), room = 1 - knee;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
      curve[i] = a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
    }
    curve[(n - 1) / 2] = 0;
    return curve;
  }
  let muted = false;                    // sound is ON by default
  let queue = [];                       // sounds asked for while the context is still waking

  /** TEMPORARY debug logging, see CONFIG.debugSound. Filter the F12 console by "[sound]". */
  const slog = (...a) => { if (CONFIG.debugSound) console.log('[sound]', ...a); };
  const ctxState = () => (ctx ? ctx.state : 'no AudioContext yet');

  /** Run fn once the AudioContext is actually running. Stale requests are dropped. */
  function whenRunning(fn, label) {
    if (!ctx) { slog(`"${label}" dropped: no AudioContext yet (no tap so far)`); return; }
    if (ctx.state === 'running') { fn(); return; }
    slog(`"${label}" queued: context is ${ctx.state}, waiting for it to run`);
    queue.push({ fn, label, at: performance.now() });
    ctx.resume().catch((e) => slog('resume() failed:', e));
  }
  function flush() {
    if (!ctx || ctx.state !== 'running') return;
    const q = queue; queue = [];
    const now = performance.now();
    q.forEach((item) => {
      if (now - item.at < 2000) { slog(`"${item.label}" playing from queue`); item.fn(); }
      else slog(`"${item.label}" too old, skipped`);
    });
    startAmbient();                     // the forest bed begins on the first tap and never stops
  }

  /**
   * Create or wake the AudioContext. Called from real user gestures only
   * (see the document listeners below). Safe to call as often as you like.
   */
  function unlock(source) {
    const before = ctxState();
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { slog('Web Audio is not supported in this browser'); return null; }
      ctx = new AC();
      // master -> compressor -> speakers. The compressor lets the sounds be louder
      // without clipping when several play at once.
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : CONFIG.masterVolume;
      // Safety limiter after the compressor: exactly unchanged below 0.8, then a soft curve that
      // can never reach 1.0, so no stack of sounds can clip. Inputs past ±1 hold at the curve's ends.
      const limit = ctx.createWaveShaper();
      limit.curve = softLimitCurve(0.8);
      master.connect(comp).connect(limit).connect(ctx.destination);
      ctx.addEventListener('statechange', () => { slog('AudioContext state is now', ctx.state); flush(); });
      // iOS Safari only wakes after something has actually been played in a gesture
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
      slog(`AudioContext created on ${source || 'a tap'}: state before = ${before}, after creation = ${ctx.state}`);
    }
    if (ctx.state !== 'running') {
      ctx.resume()
        .then(() => { slog(`resume() done on ${source || 'a tap'}: state = ${ctx.state}`); flush(); })
        .catch((e) => slog('resume() failed:', e));
    } else flush();
    return ctx;
  }

  function tone(o) {
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.v || 0.2, t0 + Math.min(o.a || 0.04, o.d / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + o.d + 0.05);
    return { osc, g };                               // so a scheduled tone can be stopped early (follower steps)
  }

  function play(name) {
    const def = SOUNDS[name];
    if (!def) { slog(`"${name}" is not in SOUNDS`); return; }
    if (muted) { slog(`"${name}" skipped: muted`); return; }
    if (def.src) {                                   // real audio file
      slog(`"${name}" playing file ${def.src}`);
      const a = new Audio(def.src);
      a.volume = def.volume ?? 0.7;
      a.play().catch((e) => slog(`"${name}" file failed:`, e));
      return;
    }
    slog(`play "${name}" (context: ${ctxState()})`);
    whenRunning(() => {                                                // oscillator / noise placeholder
      if (def.stopFollow) stopFollow();
      (def.tones || (def.tone ? [def.tone] : [])).forEach(tone);
      if (def.noise) noise(def.noise);
      if (def.whisper) whisper(def.whisper);
      if (def.whispers) def.whispers.forEach(whisper);
      if (def.cracks) cracks(def.cracks);
      if (def.thump) thump(def.thump);
      if (def.follow) follow(def.follow);
      if (def.scuffs) def.scuffs.forEach(scuff);
      if (def.dread) dread(def.dread);
    }, name);
  }

  /* ---------- The forest's voice: wordless whispers, laughter, the fold ---------- */

  let noiseBuf = null;                  // 2 s of white noise, shared by every voice sound
  let voiceBus = null;                  // the whispers' own path to master, at the bed's level but not faded with it
  const FADE = 0.02;                    // 20 ms ramps on the fold thump: no clicks
  const rnd = (a, b) => a + Math.random() * (b - a);

  function noiseBuffer() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  /**
   * The voice's own bus, straight to master at the same level as the bed (CONFIG.ambientVolume),
   * so whispers sit at the bed's scale but keep sounding when the bed is faded out (fadeBed).
   */
  function voiceOut() {
    if (!voiceBus) {
      voiceBus = ctx.createGain();
      voiceBus.gain.value = CONFIG.ambientVolume;
      voiceBus.connect(master);
    }
    return voiceBus;
  }

  /* ---------- Bed fade, follower steps, dread ---------- */

  /**
   * Fade the ambient bed (wind and crickets) to a share of its normal level, and back.
   * level: 0 = silent ... 1 = normal. seconds: how long the fade takes.
   * delay: seconds to hold the current level before the fade begins.
   * Only the bed's bus moves: one-shot sounds and the voice have their own path to master.
   * The ♪ mute sits on master, after everything, so it still silences all of it.
   */
  function fadeBed(level, seconds = 2, delay = 0) {
    if (!ambient) return;                            // bed not started yet: nothing to move
    const share = Math.max(0, Math.min(1, level));
    const now = ctx.currentTime;
    const at = now + Math.max(0, delay);
    const g = ambient.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(CONFIG.ambientVolume * share, at + Math.max(0.02, seconds));
    slog(`bed fade to ${Math.round(share * 100)}% over ${seconds} s${delay ? `, starting in ${delay} s` : ''}`);
  }

  let followers = [];                   // scheduled follower steps, so a later beat can stop them

  /**
   * Steps behind the walker: the follower's scuff, repeated softly at a slow pace,
   * each one a few milliseconds early or late, like real feet.
   * { every: s between steps, count, level, delay }. stopFollow() ends them mid-stride.
   */
  function follow(o) {
    stopFollow();
    for (let k = 0; k < o.count; k++) {
      followers.push(scuff({ level: o.level, delay: Math.max(0, (o.delay || 0) + k * o.every + rnd(-0.04, 0.04)) }));
    }
    slog(`follower: ${o.count} steps, every ${o.every} s`);
  }

  /**
   * The follower's footfall: a soft dry scuff, like a bare foot on dry leaves.
   * Filtered noise between roughly 300 and 900 Hz: two stacked high-passes at 320 Hz keep it
   * clear of anything below 250 Hz, a low-pass at 1 kHz keeps it dry. It lands in two quick
   * grains (the heel, then the rest of the foot), and is never twice the same: its centre,
   * length, loudness and second grain all vary a little.
   * { level, delay }. Returns { osc, g } so stopFollow() can cut it short.
   */
  function scuff(o) {
    const t = ctx.currentTime + 0.02 + (o.delay || 0);
    const d = rnd(0.11, 0.17);                       // the whole scuff, 110 to 170 ms
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    const hp1 = ctx.createBiquadFilter();
    hp1.type = 'highpass';
    hp1.frequency.value = 320;
    hp1.Q.value = 0.707;
    const hp2 = ctx.createBiquadFilter();
    hp2.type = 'highpass';
    hp2.frequency.value = 320;
    hp2.Q.value = 0.707;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const c = rnd(480, 680);                         // where on the leaves it lands
    bp.frequency.setValueAtTime(c, t);
    bp.frequency.linearRampToValueAtTime(c * 0.85, t + d);   // a little drag as the foot settles
    bp.Q.value = rnd(0.8, 1.1);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1000;
    lp.Q.value = 0.6;
    const g = ctx.createGain();
    const v = o.level * rnd(0.75, 1);
    const heel = 0.035, toe = heel + rnd(0.01, 0.03);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);                       // the heel
    g.gain.linearRampToValueAtTime(v * rnd(0.25, 0.4), t + heel);
    g.gain.linearRampToValueAtTime(v * rnd(0.55, 0.8), t + toe);       // the rest of the foot
    g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(hp1).connect(hp2).connect(bp).connect(lp).connect(g).connect(master);
    src.start(t, rnd(0, 1.6), d + 0.05);
    src.stop(t + d + 0.05);
    return { osc: src, g };
  }
  function stopFollow() {
    if (!followers.length) return;
    const now = ctx.currentTime;
    followers.forEach(({ osc, g }) => {              // a 20 ms fade, then stop: no click, and unplayed steps never start
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), now);
      g.gain.linearRampToValueAtTime(0, now + 0.02);
      try { osc.stop(now + 0.03); } catch (e) { /* already stopped */ }
    });
    slog(`follower: stopped (${followers.length} steps cancelled or ended)`);
    followers = [];
  }

  /**
   * Dread: a slow swell of pure tones a tritone apart, rising, holding, and sinking away.
   * { freqs: [Hz, ...], rise, hold, fall: seconds, level, delay }
   * A high-pass at 200 Hz keeps any energy below 200 Hz out of it.
   */
  function dread(o) {
    const t0 = ctx.currentTime + 0.03 + (o.delay || 0);
    const end = t0 + o.rise + o.hold + o.fall;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 200;
    hp.Q.value = 0.707;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(o.level, t0 + o.rise);
    g.gain.setValueAtTime(o.level, t0 + o.rise + o.hold);
    g.gain.linearRampToValueAtTime(0, end);
    hp.connect(g).connect(master);
    o.freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(hp);
      osc.start(t0);
      osc.stop(end + 0.05);
    });
    slog(`dread: ${o.freqs.join(' + ')} Hz, ${(end - t0).toFixed(1)} s, starts in ${(t0 - ctx.currentTime).toFixed(1)} s`);
  }

  /** Optional stereo position. StereoPanner is missing in some old browsers: then it simply stays centred. */
  function panned(input, pan) {
    if (!pan || !ctx.createStereoPanner) return input;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    input.connect(p);
    return p;
  }

  /**
   * A wordless whisper, shaped like a name being called: noise through a speech band,
   * in soft pulses that each swell up and fade away. No words, no tones, only breath.
   * {
   *   pulses:  [ms, ...]     2 to 4 pulses; with the gaps, the whole call is about 1.5 to 2 s
   *   gap:     [min, max]    ms of silence between pulses
   *   centres: [Hz, ...]     each pulse's band centre (its "vowel")
   *   lo, hi                 the band edges (defaults 500 and 3000 Hz)
   *   q                      sharpness of the band centre
   *   rise                   true: each pulse's centre slides upward, like a question
   *                          (otherwise it settles slightly downward, like a name called)
   *   pan                    -1 left ... 1 right
   *   level                  relative to CONFIG.voiceVolume
   *   dry                    true: a papery, grainy texture inside each pulse
   *   far                    true: darker, with a faint echo, as if across the clearing
   *   delay                  seconds before the first pulse
   * }
   */
  function whisper(o) {
    const out = ctx.createGain();
    out.gain.value = 1;
    let tail = panned(out, o.pan);
    if (o.far) {                                     // distance: a darker tone and a faint, short echo
      const dark = ctx.createBiquadFilter();
      dark.type = 'lowpass';
      dark.frequency.value = 1400;
      tail.connect(dark);
      const echo = ctx.createDelay(0.5);
      echo.delayTime.value = 0.11;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const wet = ctx.createGain();
      wet.gain.value = 0.4;
      dark.connect(echo).connect(fb).connect(echo);
      echo.connect(wet).connect(voiceOut());
      dark.connect(voiceOut());
    } else {
      tail.connect(voiceOut());
    }

    const level = CONFIG.voiceVolume * (o.level ?? 1);
    const start = ctx.currentTime + 0.03 + (o.delay || 0);
    let t = start;
    o.pulses.forEach((ms, i) => {
      const d = ms / 1000;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = o.lo || 500;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = o.q || 0.9;
      const c = (o.centres && o.centres[i % o.centres.length]) || 1400;
      bp.frequency.setValueAtTime(c, t);
      if (o.rise) bp.frequency.linearRampToValueAtTime(c * 1.35, t + d);
      else bp.frequency.linearRampToValueAtTime(c * rnd(0.85, 0.95), t + d);  // settles, like a name called
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.hi || 3000;
      const g = ctx.createGain();
      g.gain.setValueCurveAtTime(swell(d, level, o.dry), t, d);               // starts and ends at 0: no clicks
      src.connect(hp).connect(bp).connect(lp).connect(g).connect(out);
      src.start(t, rnd(0, 1.6), d + 0.05);
      src.stop(t + d + 0.05);
      t += d + (i < o.pulses.length - 1 ? rnd(o.gap[0], o.gap[1]) / 1000 : 0);
    });
    slog(`whisper: ${o.pulses.length} pulses, ${Math.round((t - start) * 1000)} ms, pan ${o.pan || 0}`);
  }

  /**
   * One pulse's envelope: silence, a soft swell to the peak at 40% of the pulse,
   * then a longer fade back to silence (a sin² hump, so both ends are smooth).
   * dry: the hump is broken into tiny uneven grains, like paper.
   */
  function swell(d, level, dry) {
    const n = Math.max(32, Math.round(d / 0.012));
    const curve = new Float32Array(n);
    const bend = Math.log(0.5) / Math.log(0.4);       // moves the peak from 50% to 40% of the pulse
    for (let k = 0; k < n; k++) {
      const x = Math.pow(k / (n - 1), bend);
      let v = Math.pow(Math.sin(Math.PI * x), 2) * level;
      if (dry && k > 0 && k < n - 1) v *= rnd(0.35, 1);
      curve[k] = v;
    }
    curve[0] = 0;
    curve[n - 1] = 0;
    return curve;
  }

  /**
   * Short high cracks, like nutshells: laughter from the small figures.
   * { at: [s, ...] start times, f: [Hz, ...] crack pitch, d: seconds each, level }
   */
  function cracks(o) {
    const t0 = ctx.currentTime + 0.03 + (o.delay || 0);
    o.at.forEach((at, i) => {
      const t = t0 + at;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = o.f[i % o.f.length];
      bp.Q.value = 2.2;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(o.level, t + 0.003);          // 3 ms: sharp, but no click
      g.gain.exponentialRampToValueAtTime(0.0001, t + (o.d || 0.07));
      src.connect(hp).connect(bp).connect(g);
      panned(g, (i - 1) * 0.35).connect(master);                   // three throats, spread across
      src.start(t, rnd(0, 1.6), (o.d || 0.07) + 0.05);
      src.stop(t + (o.d || 0.07) + 0.05);
    });
    slog(`cracks: ${o.at.length}`);
  }

  /**
   * A soft low thump: filtered noise swept down, like something large folding.
   * { from: Hz, to: Hz, d: seconds, level }
   */
  function thump(o) {
    const t = ctx.currentTime + 0.02;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(o.from, t);
    lp.frequency.exponentialRampToValueAtTime(o.to, t + o.d * 0.7);
    const lp2 = ctx.createBiquadFilter();                          // a second pole: soft, no hiss
    lp2.type = 'lowpass';
    lp2.frequency.setValueAtTime(o.from, t);
    lp2.frequency.exponentialRampToValueAtTime(o.to, t + o.d * 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.level, t + FADE);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(lp).connect(lp2).connect(g).connect(master);
    src.start(t, rnd(0, 1), o.d + 0.05);
    src.stop(t + o.d + 0.05);
    slog(`thump: ${o.from} -> ${o.to} Hz`);
  }

  /**
   * Filtered noise burst with a fluttering envelope: a placeholder for leaves.
   * { d: seconds, v: volume, f: band centre Hz, q, flutter: number of gusts }
   */
  function noise(o) {
    const t0 = ctx.currentTime + (o.delay || 0);
    const len = Math.ceil(ctx.sampleRate * o.d);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = o.f || 2500;
    bp.Q.value = o.q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    const gusts = o.flutter || 5;
    for (let i = 0; i < gusts; i++) {                    // uneven little swells, like leaves
      const at = t0 + (o.d * i) / gusts;
      const peak = (o.v || 0.4) * (0.55 + Math.random() * 0.45) * (1 - i / (gusts + 1));
      g.gain.exponentialRampToValueAtTime(peak, at + 0.03);
      g.gain.exponentialRampToValueAtTime(peak * 0.25, at + o.d / gusts);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.d);
    src.connect(bp).connect(g).connect(master);
    src.start(t0);
    src.stop(t0 + o.d + 0.05);
  }

  /**
   * Ambient forest bed: runs forever once audio is awake. Signal path:
   *
   *   wind  (looping noise -> high-passes -> bandpass -> lowpass, slow LFOs on level and colour) ─┐
   *                                                                                             ├─> ambientBus ─> master ─> compressor ─> speakers
   *   crickets (short high blips, scheduled at random) ─────────────────────────────────────────┘
   *   one-shot sounds (chime, orbs, rustle, ...) ────────────────────────────────────────────────> master
   *
   * No gaps: the wind is a looping buffer, never re-triggered.
   * No clicks: every level change is a ramp, never a jump.
   */
  const AMB = {
    fadeIn: 5,                                   // seconds for the whole bed to fade in
    // Wind: breath through leaves, not a rumble. Everything below ~300 Hz is cut (two stacked
    // high-passes), the band sits in the leafy range and drifts 700..1700 Hz, the top is softened,
    // and a faster, shallow flutter rides on the slow breath like leaves stirring.
    // Level, swing and flutter are scaled so the wind's loudness matches the old wind (measured RMS).
    wind:   { level: 0.0267, swing: 0.0187, rate: 0.06, band: 1200, bandSwing: 500, bandRate: 0.037, q: 0.5,
              cut: 300, soft: 4200, flutter: 0.0048, flutterRate: 0.29 },
    chirp:  { level: 0.05, minGap: 3, maxGap: 10 }
  };

  function startAmbient() {
    if (ambient || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.exponentialRampToValueAtTime(CONFIG.ambientVolume, now + AMB.fadeIn);
    bus.connect(master);

    // Wind: 4 s of white noise on loop. White noise has no pattern, so the loop seam
    // is inaudible; the filter after it smooths everything into one continuous sound.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const cut1 = ctx.createBiquadFilter();        // no rumble: two stacked high-passes (24 dB/octave) at ~300 Hz
    cut1.type = 'highpass';
    cut1.frequency.value = AMB.wind.cut;
    cut1.Q.value = 0.707;
    const cut2 = ctx.createBiquadFilter();
    cut2.type = 'highpass';
    cut2.frequency.value = AMB.wind.cut;
    cut2.Q.value = 0.707;
    const bp = ctx.createBiquadFilter();          // the leafy band
    bp.type = 'bandpass';
    bp.frequency.value = AMB.wind.band;
    bp.Q.value = AMB.wind.q;
    const soft = ctx.createBiquadFilter();        // soften the top so it breathes instead of hissing
    soft.type = 'lowpass';
    soft.frequency.value = AMB.wind.soft;
    soft.Q.value = 0.5;
    const wg = ctx.createGain();
    wg.gain.value = AMB.wind.level;               // centre level ...
    const lfo = ctx.createOscillator();           // ... slowly rising and falling around it (about 17 s per breath)
    lfo.frequency.value = AMB.wind.rate;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = AMB.wind.swing;
    lfo.connect(lfoDepth).connect(wg.gain);
    const lfo3 = ctx.createOscillator();          // leaves stirring: a faster, shallow flutter on the breath
    lfo3.frequency.value = AMB.wind.flutterRate;
    const lfo3Depth = ctx.createGain();
    lfo3Depth.gain.value = AMB.wind.flutter;
    lfo3.connect(lfo3Depth).connect(wg.gain);
    const lfo2 = ctx.createOscillator();          // the wind's colour drifts too, on a different cycle
    lfo2.frequency.value = AMB.wind.bandRate;
    const lfo2Depth = ctx.createGain();
    lfo2Depth.gain.value = AMB.wind.bandSwing;
    lfo2.connect(lfo2Depth).connect(bp.frequency);
    src.connect(cut1).connect(cut2).connect(bp).connect(soft).connect(wg).connect(bus);
    windGain = wg;
    src.start(now); lfo.start(now); lfo2.start(now); lfo3.start(now);

    ambient = bus;
    slog(`ambient bed started: bus ${CONFIG.ambientVolume}, wind ${AMB.wind.level}±${AMB.wind.swing}, crickets ${AMB.chirp.level}`);
    scheduleChirp();
  }

  /** A cricket: 2 to 4 quick blips of a high tone, then wait 3 to 10 s and do it again. */
  function scheduleChirp() {
    const gap = AMB.chirp.minGap + Math.random() * (AMB.chirp.maxGap - AMB.chirp.minGap);
    setTimeout(() => {
      if (ctx && ctx.state === 'running') chirp();
      scheduleChirp();
    }, gap * 1000);
  }
  function chirp() {
    const t0 = ctx.currentTime + 0.05;
    const f = 3800 + Math.random() * 1800;        // varied pitch, cricket range
    const blips = 2 + Math.floor(Math.random() * 3);
    const level = AMB.chirp.level * (0.5 + Math.random() * 0.5);
    for (let i = 0; i < blips; i++) {
      const t = t0 + i * 0.075;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 0.97, t + 0.04);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.008);   // 8 ms attack: no click
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);  // fades fully before it stops
      o.connect(g).connect(ambient);
      o.start(t);
      o.stop(t + 0.06);
    }
  }

  /** For the Enter button: makes sure audio is awake and the ambient bed is running. */
  function startBed(source) {
    slog(`ambient requested by ${source} (context: ${ctxState()})`);
    unlock(source);
    startAmbient();
  }

  /** Mute/unmute everything (bed and one-shots) at the one master gain, with a 60 ms ramp so it never clicks. */
  function setMuted(m) {
    muted = m;
    if (master) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.setTargetAtTime(m ? 0 : CONFIG.masterVolume, now, 0.02);
    }
    slog(m ? 'muted (master gain -> 0)' : `unmuted (master gain -> ${CONFIG.masterVolume})`);
  }

  // First touch anywhere wakes audio. Capture phase, so handlers that call
  // stopPropagation (fireflies, hotspots) cannot block it.
  const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  function onGesture(e) {
    unlock('first ' + e.type);
    if (ctx && ctx.state === 'running') {
      GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
      slog('audio is awake; first-tap listeners removed');
    }
  }
  GESTURES.forEach((g) => document.addEventListener(g, onGesture, true));
  slog('sound ready, waiting for the first tap. muted =', muted);

  return { unlock, play, startBed, fadeBed, setMuted, get muted() { return muted; }, get state() { return ctxState(); },
    /** Read-only taps for level checks in the console: wind, voice bus, master, final output. */
    get nodes() { return { ctx, wind: windGain, voice: voiceBus, ambient, master, out: comp }; } };
})();

/* ==========================================================================
   Layer builders. Each takes (container, spec, X) and fills the container.
   X(p) converts a stage x% into the layer's own x% (layers are 130% wide).
   Add a new kind of art by adding a function here.
   ========================================================================== */
const BUILDERS = {

  sky(c, s) {
    c.style.background = `linear-gradient(to bottom, ${s.stops.join(', ')})`;
  },

  stars(c, s) {
    const r = rng(s.seed || 1);
    for (let i = 0; i < (s.count || 40); i++) {
      const size = 1 + r() * 1.4;
      const st = el('star', c, `left:${r() * 100}%;top:${r() * (s.maxY || 60)}%;width:${size}px;height:${size}px;` +
        `animation-duration:${3 + r() * 5}s;animation-delay:${-r() * 6}s`);
      st.style.opacity = '.4';
    }
  },

  moon(c, s, X) {
    el('moon', c, `left:${X(s.x)}%;top:${s.y}%;width:calc(var(--u)*${s.size});height:calc(var(--u)*${s.size});` +
      `background:${s.color};box-shadow:0 0 calc(var(--u)*6) calc(var(--u)*1.5) rgba(160,180,230,.25)`);
  },

  glow(c, s, X) {
    el('glow', c, `left:${X(s.x)}%;top:${s.y}%;width:calc(var(--u)*${s.size});height:calc(var(--u)*${s.size});` +
      `background:radial-gradient(circle, ${s.color} 0, transparent 68%);animation-duration:${s.pulse || 7}s`);
  },

  hills(c, s) {
    el('hill', c, `left:-10%;width:70%;top:30%;height:200%;background:${s.color}`);
    el('hill', c, `left:35%;width:80%;top:50%;height:200%;background:${s.color}`);
  },

  /** Rows of tree silhouettes. style: 'pine' | 'broad' | 'mixed'. xs overrides count. */
  trees(c, s) {
    const r = rng(s.seed || 1);
    const sway = el('sway', c);
    sway.style.setProperty('--sw', `${s.sway || 11}s`);
    sway.style.animationDelay = `${-r() * 8}s`;
    const xs = s.xs || Array.from({ length: s.count || 10 }, (_, i) => (i + 0.5) / (s.count || 10) * 100 + (r() - 0.5) * 5);
    xs.forEach((x) => {
      const h = (s.minH || 60) + r() * ((s.maxH || 100) - (s.minH || 60));
      const kind = s.style === 'mixed' ? (r() > 0.4 ? 'pine' : 'broad') : (s.style || 'pine');
      const t = el(`tree ${kind}`, sway, `left:${x}%;height:${h}%;transform:translateX(-50%);`);
      if (kind === 'pine') {
        t.style.background = s.color;
      } else {
        const col = s.color;
        t.style.background =
          `radial-gradient(circle at 50% 30%, ${col} 0 31%, transparent 32%),` +
          `radial-gradient(circle at 24% 40%, ${col} 0 23%, transparent 24%),` +
          `radial-gradient(circle at 76% 40%, ${col} 0 23%, transparent 24%),` +
          `linear-gradient(${col}, ${col}) 50% 100% / 7% 60% no-repeat`;
      }
    });
  },

  mist(c, s) {
    const r = rng(s.seed || 1);
    const n = s.blobs || 4;
    for (let i = 0; i < n; i++) {
      const w = 45 + r() * 30;
      const b = el('mist-blob', c, `left:${(i / n) * 100 - 10 + r() * 10}%;width:${w}%;` +
        `background:radial-gradient(ellipse, rgba(${s.tint || '150,175,215'},${s.opacity || 0.2}) 0, transparent 70%)`);
      b.style.setProperty('--md', `${35 + r() * 40}s`);
      b.style.animationDelay = `${-r() * 30}s`;
    }
  },

  ground(c, s) {
    c.style.background = `linear-gradient(to bottom, transparent, ${s.color} 40%)`;
  },

  /** A hut. { lit: false } draws the doorway dark, for daylight, dawn and dreams. */
  hut(c, s, X) {
    const h = el('hut', c, `left:${X(s.x)}%;bottom:0;width:calc(var(--u)*${s.width || 30});height:calc(var(--u)*${s.height || 16})`);
    el('body', h, `background:${s.color}`);
    el(s.lit === false ? 'door unlit' : 'door', h);
  },

  figure(c, s, X) {
    const f = el('figure', c, `left:${X(s.x)}%;bottom:0;height:calc(var(--u)*${s.height || 15});width:calc(var(--u)*${(s.height || 15) * 0.4})`);
    el('head', f, `background:${s.color}`);
    el('torso', f, `background:${s.color}`);     // the walker carries nothing all night
  },

  /**
   * The path, a pale seam narrowing into the trees. `base` gives it solid earth
   * under the pale wash, so nothing behind it (tree trunks) shows through. The
   * base fades out only at the far tip, where the path disappears into the trees.
   */
  path(c, s) {
    const layers = [`linear-gradient(to top, ${s.color}, transparent 95%)`];
    if (s.base) layers.push(`linear-gradient(to top, ${s.base} 0%, ${s.base} 80%, transparent 100%)`);
    el('path', c, `top:0;bottom:0;background:${layers.join(',')}`);
  },

  /** Real art later: { kind:'image', src:'art/trees.png', depth:0.4, height:60, bottom:0 } */
  image(c, s) {
    const img = document.createElement('img');
    img.src = s.src;
    img.alt = '';
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:bottom';
    c.appendChild(img);
  },

  /**
   * Birds lifting from the treetops and drifting up into the sky, one after
   * another, each fading out until none remain. Plays once, when the layer is built.
   * { kind:'birds', depth, count, color, fromY (% from top), toY, seconds, stagger (s), seed }
   */
  birds(c, s, X) {
    const r = rng(s.seed || 1);
    const n = s.count || 6;
    const secs = s.seconds || 6;
    const stagger = s.stagger ?? 0.6;
    for (let i = 0; i < n; i++) {
      const x = 20 + r() * 60;                          // stage %
      const y = (s.fromY ?? 62) + r() * 6;
      const b = el('bird', c, `left:${X(x)}%;top:${y}%;` +
        `animation-duration:${(secs * (0.8 + r() * 0.4)).toFixed(2)}s;animation-delay:${(i * stagger + r() * 0.3).toFixed(2)}s`);
      b.style.setProperty('--bx', `calc(var(--u) * ${((r() - 0.3) * 30).toFixed(1)})`);
      b.style.setProperty('--by', `${((s.toY ?? 18) - y).toFixed(1)}dvh`);
      el('bird-wings', b, `background:${s.color || '#030308'};animation-duration:${(0.5 + r() * 0.35).toFixed(2)}s`);
    }
  },

  /**
   * A sound cue: plays once when this beat's backdrop arrives, the same moment
   * the birds lift. Draws nothing. { kind:'cue', sound, unlessManner }
   * unlessManner: stay silent for a traveler who answered the voice that way.
   */
  cue(c, s) {
    if (s.unlessManner && state.manner === s.unlessManner) return;
    Sound.play(s.sound);
  },

  /**
   * A bed fade: when this beat's backdrop arrives, the ambient bed (wind, crickets)
   * holds for `delay` seconds, then ramps to `level` (0 silent .. 1 normal) over `seconds`. Draws nothing.
   * { kind:'bed', level, seconds, delay }
   */
  bed(c, s) {
    Sound.fadeBed(s.level, s.seconds, s.delay);
  },

  /** Escape hatch: { kind:'shape', css:'...', html:'...' } */
  shape(c, s) {
    if (s.css) el('abs', c, s.css).innerHTML = s.html || '';
  }
};

/* ==========================================================================
   Whisper: a brief line of text that appears when something is touched
   ========================================================================== */
const Whisper = (() => {
  let timer = null;
  const node = () => $('#whisper');
  return {
    show(text) {
      const n = node();
      n.textContent = text;
      n.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => n.classList.remove('show'), 4200);
    },
    hide() { clearTimeout(timer); node().classList.remove('show'); }
  };
})();

/* ==========================================================================
   Hotspot effects. Return true if the hotspot is used up after the tap.
   ========================================================================== */
const EFFECTS = {
  blinkAway(node) {
    node.classList.add('blink');
    setTimeout(() => node.classList.add('done'), 600);
    return true;
  },
  flare(node) {
    node.classList.remove('flare');
    void node.offsetWidth;                // restart the animation
    node.classList.add('flare');
    return false;
  }
};

/** Hotspot types: how each one looks inside its tappable box. */
const HOTSPOTS = {
  eyes(node) { const e = el('eyes', node); el('eye', e); el('eye', e); },
  orb(node)  { el('orb', node); },
  zone()     { /* invisible tap area */ },
  image(node, s) {
    const img = document.createElement('img');
    img.src = s.src; img.alt = '';
    img.style.cssText = `width:calc(var(--u)*${s.size});pointer-events:none`;
    node.appendChild(img);
  }
};

/* ==========================================================================
   Stage: builds backdrops, crossfades them, and runs the parallax camera
   ========================================================================== */
const Stage = (() => {
  const world = $('#world');
  const bgBox = el('', world);        // backdrop sets (crossfaded per beat)
  const hotBox = el('', world);       // hotspot sets (per scene), above the backdrop
  const cam = { cur: 0, from: 0, to: 0, start: 0, dur: 50000, touch: 0 };
  let timers = [];                    // scene-lifetime timers (hotspot appearance)

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  /** Wrap a layer spec into a positioned element inside `set`. */
  function makeLayer(set, spec) {
    const depth = spec.depth || 0;
    const wide = depth > 0;
    const X = wide ? (p) => (p + 15) / 1.3 : (p) => p;
    const c = el('layer' + (wide ? '' : ' fill'), set);
    if (spec.height != null) {
      c.style.top = 'auto';
      c.style.height = spec.height + '%';
      c.style.bottom = (spec.bottom || 0) + '%';
    }
    const build = BUILDERS[spec.kind];
    if (build) build(c, spec, X);
    else console.warn('Unknown layer kind:', spec.kind);
    set._layers.push({ node: c, depth });
    return c;
  }

  /** Create a tappable hotspot inside its own parallax wrapper. */
  function makeHotspot(set, spec) {
    const depth = spec.depth ?? 0.5;
    const wrap = el('layer', set);
    set._layers.push({ node: wrap, depth });
    const X = (p) => (p + 15) / 1.3;
    const size = spec.size || 6;
    const node = el('hot' + (spec.type === 'orb' ? ' hint' : ''), wrap,
      `left:${X(spec.x)}%;top:${spec.y}%;width:calc(var(--u)*${size});height:calc(var(--u)*${size})`);
    node.dataset.id = spec.id;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', spec.label || spec.id);
    (HOTSPOTS[spec.type] || HOTSPOTS.zone)(node, spec);

    // Eyes start asleep and open after a delay. Other types are ready at once.
    if (spec.type === 'eyes') later(() => node.classList.add('open'), spec.appearAfter || 0);

    node.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (node.classList.contains('done')) return;
      if (CONFIG.debugSound) console.log('[sound] hotspot tapped:', spec.id, '->', spec.sound || '(no sound)', '/ effect:', spec.effect || 'none');
      if (spec.sound) Sound.play(spec.sound);
      const fx = EFFECTS[spec.effect];
      const used = fx ? fx(node, spec) : false;
      if (spec.whisper) Whisper.show(tell(spec.whisper));
      if (used) node.classList.add('done');
      if (spec.onTap) spec.onTap(spec, node);       // custom hook for future scenes
    });
    return node;
  }

  /**
   * Crossfade to a new backdrop. The new layers fade in ON TOP of the old ones
   * (so the picture never dips to black), then the old set is removed.
   * The camera is not touched: parallax keeps drifting underneath.
   */
  function setBackdrop(layers, fadeMs, still) {
    if (!layers) return;
    const set = el('set', bgBox);
    set._layers = [];
    set.style.transitionDuration = fadeMs + 'ms';
    if (still) set.classList.add('still');
    layers.forEach((l) => makeLayer(set, l));
    const old = Array.from(bgBox.children).filter((s) => s !== set);
    old.forEach((s) => s.classList.add('leaving'));  // one-shot effects (birds) clear at once
    void set.offsetWidth;
    set.classList.add('in');
    setTimeout(() => old.forEach((s) => s.remove()), fadeMs + 150);
  }

  /** Start a scene: its hotspots, camera drift and fireflies, plus the first backdrop. */
  function setScene(sc) {
    timers.forEach(clearTimeout);
    timers = [];
    Whisper.hide();

    // Hotspots belong to the scene (not to a beat), so they persist across beats
    const hots = el('set', hotBox);
    hots._layers = [];
    (sc.interactives || []).forEach((h) => makeHotspot(hots, h));
    const oldHots = Array.from(hotBox.children).filter((s) => s !== hots);
    void hots.offsetWidth;
    hots.classList.add('in');
    oldHots.forEach((s) => { s.classList.remove('in'); setTimeout(() => s.remove(), 2200); });

    // First backdrop: a scene's first beat, or a plain `layers` list (title screen)
    const first = sc.layers || (sc.beats && sc.beats[0] && sc.beats[0].layers);
    setBackdrop(first, CONFIG.sceneBackdropFadeMs, sc.still);

    // Camera drift for this scene
    const c = sc.camera || { from: -0.4, to: 0.4, seconds: CONFIG.defaultCameraSeconds };
    cam.from = c.from; cam.to = c.to;
    cam.dur = (c.seconds || CONFIG.defaultCameraSeconds) * 1000 * (prefersReducedMotion ? 3 : 1);
    cam.start = performance.now();
    Fireflies.setCount(sc.fireflies ?? 5);
  }
  /** Parallax loop: every layer slides by (camera x depth). */
  function frame(now) {
    const W = world.clientWidth;
    const p = clamp((now - cam.start) / cam.dur, 0, 1);
    const base = cam.from + (cam.to - cam.from) * ease(p);
    const target = clamp(base + cam.touch * 0.5, -1, 1);
    cam.cur += (target - cam.cur) * 0.04;
    const px = cam.cur * W * CONFIG.camAmp;
    // Both the current set and a fading old one keep moving, so crossfades look continuous
    for (const set of world.querySelectorAll('.set')) {
      if (!set._layers) continue;
      for (const l of set._layers) l.node.style.transform = `translate3d(${(px * l.depth).toFixed(2)}px,0,0)`;
    }
    requestAnimationFrame(frame);
  }

  /** Dragging a finger across the world nudges the camera. */
  function bindTouch(stage) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      cam.touch = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    });
    const release = (e) => { if (e.pointerType !== 'mouse') cam.touch = 0; };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
  }

  return { setScene, setBackdrop, frame, bindTouch };
})();

/* ==========================================================================
   Fireflies: drift on their own, dart away when tapped, then return
   ========================================================================== */
const Fireflies = (() => {
  const box = $('#fireflies');
  const flies = [];

  function place(f) {
    f.style.left = (8 + Math.random() * 84) + '%';
    f.style.top = (12 + Math.random() * 70) + '%';
  }

  function spawn() {
    const f = el('ff', box);
    const dot = el('ff-dot', f);
    const rand = (n) => ((Math.random() - 0.5) * n).toFixed(0) + 'px';
    dot.style.setProperty('--dur', (14 + Math.random() * 16).toFixed(1) + 's');
    dot.style.setProperty('--pd', (3 + Math.random() * 4).toFixed(1) + 's');
    ['1', '2', '3'].forEach((i) => {
      dot.style.setProperty('--x' + i, rand(120));
      dot.style.setProperty('--y' + i, rand(120));
    });
    dot.style.animationDelay = `${-Math.random() * 15}s, ${-Math.random() * 4}s`;
    place(f);

    f.addEventListener('pointerdown', (e) => {
      e.stopPropagation();                             // no ripple, the firefly is the response
      if (f.classList.contains('gone')) return;
      if (CONFIG.debugSound) console.log('[sound] firefly tapped');
      Sound.play('firefly');
      const a = Math.random() * Math.PI * 2;
      f.classList.add('gone');
      f.style.transform = `translate(${Math.cos(a) * 260}px, ${Math.sin(a) * 260 - 80}px) scale(.3)`;
      setTimeout(() => respawn(f), 3000 + Math.random() * 3000);
    });

    requestAnimationFrame(() => f.classList.add('on'));
    return f;
  }

  function respawn(f) {
    if (!f.isConnected || f._removed) return;
    f.classList.add('reset');
    f.style.transform = '';
    place(f);
    void f.offsetWidth;
    f.classList.remove('reset', 'gone');
    f.classList.add('on');
  }

  function setCount(n) {
    while (flies.length < n) flies.push(spawn());
    while (flies.length > n) {
      const f = flies.pop();
      f._removed = true;
      f.classList.remove('on');
      setTimeout(() => f.remove(), 1800);
    }
  }

  return { setCount };
})();

/* ==========================================================================
   Story player: shows scene text at reading pace, then choices
   ========================================================================== */
const Story = (() => {
  const screen = $('#story');
  const textEl = $('#text');
  const choicesEl = $('#choices');
  const titleEl = $('#scene-title');
  let textTimers = [];
  let skipFn = null;
  let busy = false;

  const index = new Map(SCENES.map((s, i) => [s.id, i]));
  const later = (fn, ms) => textTimers.push(setTimeout(fn, ms));
  const clearText = () => { textTimers.forEach(clearTimeout); textTimers = []; };
  const interp = tell;                               // {name}, {child}, pronouns: see tell()
  const wordCount = (t) => t.trim().split(/\s+/).length;

  /** The id that follows `sc`, or null when the tale ends. */
  function nextOf(sc) {
    if (sc.next !== undefined) return sc.next;
    const i = index.get(sc.id);
    return i + 1 < SCENES.length ? SCENES[i + 1].id : null;
  }

  function addButton(label, cls, onTap) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn' + (cls ? ' ' + cls : '');
    b.textContent = label;                           // textContent: never HTML
    b.addEventListener('click', () => {
      if (busy) return;
      Sound.play('ui');
      onTap();
    });
    choicesEl.appendChild(b);
    return b;
  }

  /** Save story memory on the traveler, e.g. { manner: 'asked' } or { pricename: 'Ama' }. */
  function remember(values) {
    if (!values) return;
    Object.keys(values).forEach((k) => { if (k in state) state[k] = values[k]; });
    saveProfile();
  }

  /**
   * A choice may remember something (set: {...}) and may first ask the traveler
   * to type a word (ask: { key, prompt }) in the door's input style.
   */
  function choose(c) {
    if (c.ask) return askFor(c);
    remember(c.set);
    goTo(c.next);
  }

  /** Replace the buttons with one text input. The typed word is saved under c.ask.key. */
  function askFor(c) {
    choicesEl.innerHTML = '';
    const form = document.createElement('form');
    form.className = 'ask-form';
    form.autocomplete = 'off';
    const label = document.createElement('label');
    label.className = 'name-prompt';
    label.htmlFor = 'ask-input';
    label.textContent = interp(c.ask.prompt);
    const input = document.createElement('input');
    input.id = 'ask-input';
    input.type = 'text';
    input.maxLength = 20;
    input.autocapitalize = 'words';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'btn quiet';
    btn.textContent = 'Enter';
    form.append(label, input, btn);
    choicesEl.appendChild(form);
    requestAnimationFrame(() => btn.classList.add('in'));
    textEl.scrollTop = textEl.scrollHeight;
    setTimeout(() => input.focus({ preventScroll: true }), 400);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (busy) return;
      const value = input.value.trim().slice(0, 20);
      if (!value) {                                  // nothing typed: shake, like the door
        input.classList.remove('shake');
        void input.offsetWidth;
        input.classList.add('shake');
        return;
      }
      Sound.play('ui');
      input.blur();
      remember({ [c.ask.key]: value });             // first the typed word...
      remember(c.set);                               // ...then anything that depends on it
      goTo(c.next);
    });
  }

  /**
   * A walk (see the walkback scene): the landmarks are dealt as shuffled cards and
   * must be tapped in the order of sc.walk.steps. A right tap shows that step's
   * text and backdrop. A wrong tap shows sc.walk.wrong, clears the steps walked so
   * far, returns to the scene's first backdrop and deals the cards again.
   * When every step is walked, Continue goes on to the scene's next.
   */
  function showWalk(sc) {
    const steps = sc.walk.steps;
    let at = 0;                                      // the step the forest expects next
    let walked = [];                                 // paragraphs shown by right taps

    const say = (text, cls) => {
      const p = document.createElement('p');
      if (cls) p.className = cls;
      p.textContent = text;                          // textContent: never HTML
      textEl.appendChild(p);
      void p.offsetWidth;
      p.classList.add('in');
      textEl.scrollTop = textEl.scrollHeight;
      return p;
    };
    const clearFold = () => textEl.querySelectorAll('p.fold').forEach((p) => p.remove());

    /** Shuffle (Fisher-Yates), never leaving the cards already in the right order. */
    function order() {
      const o = steps.map((_, i) => i);
      do {
        for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
      } while (o.every((v, i) => v === i));
      return o;
    }

    function deal() {
      choicesEl.innerHTML = '';
      choicesEl.classList.add('walk');
      choicesEl.style.minHeight = '';
      order().forEach((i, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn card';
        b.textContent = interp(steps[i].card);
        b.addEventListener('click', () => tap(i, b));
        choicesEl.appendChild(b);
        later(() => b.classList.add('in'), 80 + k * 140);
      });
      later(() => { textEl.scrollTop = textEl.scrollHeight; }, 100);
    }

    function tap(i, b) {
      // A card answers only once it has faded in, so the second half of a quick
      // double tap cannot land on a freshly dealt card and spend it.
      if (busy || b.disabled || !b.classList.contains('in')) return;
      if (i === at) {                                // the right landmark
        Sound.play('step');
        clearFold();
        b.disabled = true;
        b.classList.add('spent');
        walked.push(say(interp(steps[i].text)));
        if (steps[i].layers) Stage.setBackdrop(steps[i].layers, CONFIG.beatFadeMs, sc.still);
        if (++at === steps.length) {                 // walked out: on to the ending
          later(() => {
            choicesEl.classList.remove('walk');
            choicesEl.innerHTML = '';
            const next = nextOf(sc);
            const btn = addButton(sc.continueLabel || 'Continue', 'quiet', () => goTo(next));
            later(() => btn.classList.add('in'), 80);
          }, CONFIG.choiceDelayMs + 900);
        }
      } else {                                       // the path folds back on itself
        Sound.play('fold');
        walked.forEach((p) => p.remove());
        walked = [];
        clearFold();
        say(interp(sc.walk.wrong), 'dim fold');
        Stage.setBackdrop(sc.beats[0].layers, CONFIG.beatFadeMs, sc.still);
        at = 0;
        deal();
      }
    }

    deal();
  }

  function showActions(sc) {
    if (sc.walk) return showWalk(sc);
    choicesEl.innerHTML = '';
    const next = nextOf(sc);
    const btns = [];
    if (sc.choices && sc.choices.length) {
      sc.choices.forEach((c) => btns.push(addButton(interp(c.label), '', () => choose(c))));
    } else if (next) {
      btns.push(addButton(sc.continueLabel || 'Continue', 'quiet', () => goTo(next)));
    } else {
      btns.push(addButton(sc.endLabel || 'Begin again', 'quiet', () => App.restart()));
    }
    btns.forEach((b, i) => later(() => b.classList.add('in'), 80 + i * 450));
    // Keep the choices in view on short phones
    later(() => { textEl.scrollTop = textEl.scrollHeight; }, 100);
  }

  /**
   * Play a scene beat by beat. Each beat's paragraph fades in at reading pace and,
   * at that moment, its backdrop crossfades in behind it. Tapping the text jumps
   * straight to the next beat.
   */
  function play(sc) {
    clearText();
    textEl.innerHTML = '';
    choicesEl.innerHTML = '';
    // Reserve space for the buttons so the text does not jump when they arrive
    const count = sc.choices ? sc.choices.length : 1;
    choicesEl.style.minHeight = (count * 56) + 'px';

    const beats = sc.beats;
    const lines = beats.map((b) => interp(b.text));
    let shown = -1;                                  // index of the last beat revealed

    /**
     * Reveal beat i (0 = the scene's first beat). Its paragraph is added to the
     * page only now: unrevealed beats must not take up space, or scrolling to
     * the newest line would push beat 0 out of view on short screens.
     */
    function reveal(i) {
      shown = i;
      const beat = beats[i];
      // Beat 0's backdrop was set with the scene. Later beats crossfade in now.
      if (i > 0 && beat.layers) Stage.setBackdrop(beat.layers, CONFIG.beatFadeMs, beat.still ?? sc.still);
      if (beat.fireflies !== undefined) Fireflies.setCount(beat.fireflies);
      const p = document.createElement('p');
      p.textContent = lines[i];                      // textContent: never HTML
      textEl.appendChild(p);
      void p.offsetWidth;                            // let the fade-in transition run
      p.classList.add('in');
      textEl.scrollTop = textEl.scrollHeight;
    }

    /** Reveal beats from `from` onward, the first after `delay` ms, the rest at reading pace. */
    function schedule(from, delay) {
      clearText();
      let at = delay;
      for (let i = from; i < beats.length; i++) {
        later(() => reveal(i), at);
        at += wordCount(lines[i]) * CONFIG.wordMs + CONFIG.lineGapMs;
      }
      later(() => { skipFn = null; showActions(sc); }, at - CONFIG.lineGapMs + CONFIG.choiceDelayMs);
    }

    // Tap the text: show the next beat now, or the choices if all beats are showing
    skipFn = () => {
      const next = shown + 1;
      if (next < beats.length) schedule(next, 0);
      else { clearText(); skipFn = null; showActions(sc); }
    };

    schedule(0, CONFIG.firstDelayMs);
  }
  function show(id) {
    const sc = SCENES[index.get(id)];
    if (!sc) { console.warn('Unknown scene:', id); return; }
    state.sceneId = id;
    titleEl.classList.remove('show');
    choicesEl.classList.remove('walk');
    Stage.setScene(sc);
    if (sc.titleCard) showTitleCard(sc);
    else play(sc);
  }

  /**
   * An ending opens with its title, faded in the way the opening title is, and
   * the beats begin once it has arrived. Tapping the text starts them at once.
   */
  function showTitleCard(sc) {
    clearText();
    textEl.innerHTML = '';
    choicesEl.innerHTML = '';
    titleEl.textContent = interp(sc.titleCard);
    void titleEl.offsetWidth;
    titleEl.classList.add('show');
    later(() => play(sc), CONFIG.titleCardMs);
    skipFn = () => play(sc);                         // play() clears this timer and sets its own skip
  }

  /** Fade the text out, then switch scenes. */
  function goTo(id) {
    if (busy) return;
    busy = true;
    clearText();
    screen.classList.add('leaving');
    setTimeout(() => {
      show(id);
      screen.classList.remove('leaving');
      busy = false;
    }, CONFIG.sceneFadeMs);
  }

  textEl.addEventListener('click', () => { if (skipFn) skipFn(); });

  return { start: (id) => show(id), goTo };
})();

/* ==========================================================================
   Touch decorations: small surface interactions on the painted world.
   Self-contained: one set of listeners on #world (event delegation), so it
   works for every backdrop the engine builds, now and later, without the
   engine knowing about it.
     - Tap a tree: it shakes and rustles.
     - Drag a moon or a glowing orb: it follows your finger. A short tap on an
       orb still works exactly as before (flare, sound, whisper).
   Uses pointer events, so mouse, iPhone and Android behave the same.
   ========================================================================== */
const TouchDecor = (() => {
  const world = $('#world');
  const DRAG_THRESHOLD = 8;           // px of movement before a press counts as a drag
  let drag = null;                    // { node, id, startX, startY, baseX, baseY, moved }
  let suppressClick = null;           // node whose click must be ignored after a drag

  const draggableOf = (t) => {
    const n = t.closest('.moon, .hot');
    return n && (n.classList.contains('moon') || n.querySelector('.orb')) ? n : null;
  };

  // ---- Trees: shake + rustle ----
  world.addEventListener('click', (e) => {
    const tree = e.target.closest('.tree');
    if (!tree) return;
    tree.classList.remove('rustle');
    void tree.offsetWidth;            // restart if tapped again mid-shake
    tree.classList.add('rustle');
    if (CONFIG.debugSound) console.log('[sound] tree tapped');
    Sound.play('rustle');
  });
  world.addEventListener('animationend', (e) => {
    if (e.animationName === 'treeshake') e.target.classList.remove('rustle');
  });

  // ---- Moons and orbs: drag ----
  world.addEventListener('pointerdown', (e) => {
    const node = draggableOf(e.target);
    if (!node || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [bx, by] = (node.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
    drag = { node, id: e.pointerId, startX: e.clientX, startY: e.clientY, baseX: bx, baseY: by, moved: false };
    node.setPointerCapture(e.pointerId);   // keep getting moves even if the finger leaves it
  });

  world.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moved) { drag.moved = true; drag.node.classList.add('dragging'); }
    e.stopPropagation();              // don't also nudge the parallax camera
    drag.node.style.translate = `${drag.baseX + dx}px ${drag.baseY + dy}px`;
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      const n = drag.node;
      suppressClick = n;
      n.classList.remove('dragging');
      setTimeout(() => { if (suppressClick === n) suppressClick = null; }, 400);  // in case no click follows
    }
    drag = null;
  }
  world.addEventListener('pointerup', endDrag);
  world.addEventListener('pointercancel', endDrag);

  // A drag must not also count as a tap on the orb (capture runs before the orb's own handler)
  world.addEventListener('click', (e) => {
    if (suppressClick && suppressClick.contains(e.target)) {
      e.stopPropagation();
      e.preventDefault();
    }
    suppressClick = null;
  }, true);

  return {};
})();

/* ==========================================================================
   App: screens, title, name prompt
   ========================================================================== */
const App = (() => {
  const stage = $('#stage');
  const screens = { title: $('#title'), name: $('#name'), story: $('#story') };

  function showScreen(key) {
    Object.entries(screens).forEach(([k, s]) => s.classList.toggle('active', k === key));
  }

  /** Show one question of the name prompt: 'name' | 'age' | 'gender'. */
  function showNameStep(key) {
    document.querySelectorAll('.name-step').forEach((s) => s.classList.toggle('active', s.dataset.step === key));
  }

  function toTitle() {
    Stage.setScene(TITLE_BACKDROP);
    showScreen('title');
  }

  function init() {
    loadProfile();

    // A soft ember ripple wherever the world is touched
    stage.addEventListener('pointerdown', (e) => {
      Sound.unlock();                                  // wake audio on any touch
      if (e.target.closest('button, input, #textbox')) return;
      const r = stage.getBoundingClientRect();
      el('ripple', stage, `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`);
      setTimeout(() => stage.querySelector('.ripple')?.remove(), 1300);
    });
    Stage.bindTouch(stage);

    // Title -> name (the ambient bed begins here, once audio is awake)
    let chimed = false;
    $('#btn-enter').addEventListener('click', () => {
      Sound.unlock('Enter button');
      if (!chimed) { chimed = true; Sound.play('chime'); }   // first press only
      else Sound.play('ui');
      Sound.startBed('Enter button');
      const input = $('#name-input');
      input.value = state.name;
      $('#age-input').value = state.age || '';
      showNameStep('name');
      showScreen('name');
      setTimeout(() => input.focus({ preventScroll: true }), 1500);
    });

    // Name prompt: three questions, one at a time. name -> age -> gender -> tale
    const shake = (input) => {
      input.classList.remove('shake');
      void input.offsetWidth;
      input.classList.add('shake');
    };

    $('#name-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#name-input');
      const value = input.value.trim().slice(0, 20);
      if (!value) return shake(input);
      state.name = value;
      Sound.play('ui');
      showNameStep('age');
      setTimeout(() => $('#age-input').focus({ preventScroll: true }), 900);
    });

    $('#age-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#age-input');
      const value = parseInt(input.value, 10);
      if (!Number.isInteger(value) || value < 1 || value > 120) return shake(input);
      state.age = value;
      input.blur();
      Sound.play('ui');
      showNameStep('gender');
    });

    document.querySelectorAll('#gender-step [data-gender]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.gender = btn.dataset.gender;          // 'son' or 'daughter'
        state.manner = null;                        // a new walk: the forest has not heard you yet
        state.pricename = null;                     // ...and no name has been given away
        state.price = null;
        saveProfile();
        Sound.play('ui');
        showScreen('story');
        Story.start(SCENES[0].id);
      });
    });

    // Sound toggle. Sound starts ON; the button shows the real state from the start.
    // aria-pressed="true" means muted (dimmed, struck through).
    const sb = $('#btn-sound');
    const showSoundState = () => {
      sb.setAttribute('aria-pressed', String(Sound.muted));
      sb.setAttribute('aria-label', Sound.muted ? 'Sound off. Tap to turn on' : 'Sound on. Tap to mute');
      sb.title = Sound.muted ? 'Sound off' : 'Sound on';
    };
    showSoundState();
    sb.addEventListener('click', () => {
      Sound.setMuted(!Sound.muted);
      showSoundState();
    });

    toTitle();
    requestAnimationFrame(Stage.frame);
  }

  /** "Begin again": forget this walk's manner, price and price name, then back to the title. */
  function restart() {
    forgetTale();
    toTitle();
  }

  return { init, restart };
})();

App.init();
