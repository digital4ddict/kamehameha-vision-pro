// Kamehameha for Apple Vision Pro, built in Scenery.
// Copyright (c) 2026 Digital Addict. MIT License, see LICENSE.
// Unofficial fan project. Not affiliated with or endorsed by the owners of Dragon Ball.
//
// Kamehameha Wave: charge a ball of light between your hands and fire it as a beam you can bend.
// Made for Apple Vision Pro hand tracking. Four steps, each lighting a syllable on the guide panel:
//   1  KA     both hands out in front, wrists together
//   2  ME     pull both hands back to one hip (left or right), cupped like holding a ball
//   3  HA ME  hold them there: the charge bar fills and a ball of light grows between your palms
//   4  HA     push both hands forward to fire
// While it fires, move your hands to bend the beam; drop or open your hands to stop it.
// Light streams into your hands as you go, anime lines build with the charge, the wave fires with a
// shockwave and speed lines, and your surroundings darken (on Apple Vision Pro) while it fires.
// Apple Vision Pro only: it needs the headset's hand tracking. The demo hands further down were for testing
// in Scenery's preview. They don't work on iPhone, or properly on Mac.
// The darkening itself is Scenery's own surroundings effect; this script only triggers it.

// ---- Set these up first --------------------------------------------------------------------------
// These IDs belong to your own Scenery project, so nothing glows, plays or dims until you fill them in.
// The README lists what each one should be.

// Materials
const CORE_MAT = 'YOUR_CORE_MATERIAL_ID';             // near-white: the ball, the hand source, a shockwave
const ENERGY_MAT = 'YOUR_ENERGY_MATERIAL_ID';         // electric blue: strands, streaks, most of the glow
const BEAM_CORE_MAT = 'YOUR_BEAM_CORE_MATERIAL_ID';   // pale electric blue, so the beam reads blue rather than white
const RING_MAT = 'YOUR_RING_MATERIAL_ID';             // the charge ring and the pulses round your hands (shaders/ring_glow.metal, or reuse ENERGY_MAT's ID)

// Sounds: upload the files in sfx/ to your Scenery asset library, then paste their asset IDs here.
const SFX = {
    gather: 'YOUR_GATHER_LOOP_ID',        // kame_gather_loop.wav
    riser: 'YOUR_CHARGE_RISER_ID',        // kame_charge_riser.wav
    hold: 'YOUR_CHARGE_HOLD_LOOP_ID',     // kame_charge_hold_loop.wav
    blast: 'YOUR_FIRE_BLAST_ID',          // kame_fire_blast.wav
    beam: 'YOUR_BEAM_LOOP_ID',            // kame_beam_loop.wav
    end: 'YOUR_BEAM_END_ID',              // kame_beam_end.wav
    steps: ['YOUR_STEP_1_ID', 'YOUR_STEP_2_ID', 'YOUR_STEP_3_ID', 'YOUR_STEP_4_ID', 'YOUR_STEP_5_ID']   // kame_step_1.wav to kame_step_5.wav
};

// Custom events that dim your surroundings, from 0% (normal) to 85%. Apple Vision Pro only.
const DIM_EVENTS = ['YOUR_DIM_1_EVENT_ID', 'YOUR_DIM_2_EVENT_ID', 'YOUR_DIM_3_EVENT_ID', 'YOUR_DIM_4_EVENT_ID',
                    'YOUR_DIM_5_EVENT_ID', 'YOUR_DIM_6_EVENT_ID', 'YOUR_DIM_7_EVENT_ID'];

// ---- Look and timing ------------------------------------------------------------------------------

const BLUE = '#2FB8FF', ICE = '#CDEEFF', STEEL = '#8FB4CC';   // the interface is all blue
const TAU = Math.PI * 2;

const HOLD_POSE = 0.35;          // seconds a pose must be held for steps 1 and 2
const CHARGE_TIME = 3.6;         // seconds to fill the charge: long enough to feel cinematic
const PUSH_WINDOW = 6;           // seconds to fire once charged, before the charge fades
const BEAM_SPEED = 22;           // metres a second the beam travels
const BEAM_LIFE = 1.1;           // seconds each stretch of beam lives: about 24 m of beam
const BEAM_MAX = 8;              // seconds a beam can last
const LOST_GRACE = 0.5;          // seconds without hands before the beam stops

if (environment.features.has('bloom')) scene.setBloom({ strength: 3.2, threshold: 0.35, blurRadius: 30, scope: 'wholeScene' });

// ---- Loading screen: in front of you straight away, while the light, sound and guide are built -----

let loader = null;
try {
    let lp = [0, 1.4, -0.9], ly = 0;
    try {
        const cam = scene.cameraTransform, f = cam.transformVector(Vector3(0, 0, -1)), l = Math.hypot(f.x, f.z) || 1;
        const y = cam.position.y < 0.8 ? 1.45 : cam.position.y - 0.05;
        lp = [cam.position.x + f.x / l * 0.6, y, cam.position.z + f.z / l * 0.6]; ly = Math.atan2(-f.x / l, -f.z / l);
    } catch (err) {}
    loader = await scene.createEntity(createPanel(UI.vStack({
        alignment: 'center', spacing: 14, padding: 34, style: { backgroundColor: '#03111FDE', shape: 34 },
        children: [
            UI.shape({ shape: { capsule: {} }, sizing: [84, 8], style: { backgroundColor: BLUE, foregroundColor: BLUE } }),
            UI.label({ text: 'KAMEHAMEHA', style: { font: { size: 46, weight: 'heavy', family: 'rounded' }, foregroundColor: ICE } }),
            UI.label({ text: 'Gathering energy, get ready', style: { font: { size: 22, weight: 'bold', family: 'rounded' }, foregroundColor: BLUE } }),
            UI.progressView({ name: 'Loading Spinner' })
        ],
        sizing: { width: 440 }
    }), { panelSize: 'auto', material: 'transparent', cornerRadius: 0 }).name('Kamehameha Loading').anchor(Anchor.position(lp[0], lp[1], lp[2])));
    loader.representation.rotation = Rotation(0, ly, 0);
} catch (err) { console.log('Loading screen unavailable: ' + err); }
// Until everything is built, keep the loading screen 60 cm in front of you, wherever you look.
let loading = !!loader, loaderP = null;
scene.on('render', function (ev) {
    if (!loading || !loader) return;
    let cam = null;
    try { cam = scene.cameraTransform; } catch (err) {}
    if (!cam) return;
    const f = cam.transformVector(Vector3(0, 0, -1)), l = Math.hypot(f.x, f.z);
    if (l < 1e-3) return;
    const y = (!environment.features.has('handTracking') && cam.position.y < 0.8) ? 1.45 : cam.position.y - 0.04;
    const want = [cam.position.x + f.x / l * 0.6, y, cam.position.z + f.z / l * 0.6];
    const k = loaderP ? 1 - Math.exp(-(ev.deltaTime || 1 / 60) * 6) : 1;
    loaderP = loaderP ? [loaderP[0] + (want[0] - loaderP[0]) * k, loaderP[1] + (want[1] - loaderP[1]) * k, loaderP[2] + (want[2] - loaderP[2]) * k] : want;
    loader.worldPosition = Vector3(loaderP[0], loaderP[1], loaderP[2]);
    loader.representation.rotation = Rotation(0, Math.atan2(cam.position.x - loaderP[0], cam.position.z - loaderP[2]), 0);
});

// ---- Hands -----------------------------------------------------------------------------------

let handsOn = false;
const tracking = environment.features.has('handTracking');
if (tracking) {
    scene.tracking.hands.enable().then(function () { handsOn = true; })
        .catch(function (err) { console.log('Hand tracking unavailable: ' + (err && err.message)); });
}
function jointPos(hand, name) {
    try { const j = hand.joints[name]; if (j) return j.worldTransform.position; } catch (err) {}
    return null;
}
// The middle of the palm: halfway from the wrist to the middle knuckle. Null when not tracked.
function palmOf(side) {
    if (!handsOn) return null;
    const hand = side === 'left' ? scene.tracking.hands.left : scene.tracking.hands.right;
    if (!hand) return null;
    const w = jointPos(hand, 'wrist'), k = jointPos(hand, 'middleFingerKnuckle');
    if (!w || !k) return null;
    let p = [(w.x + k.x) / 2, (w.y + k.y) / 2, (w.z + k.z) / 2];
    if (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) < 1e-3) return null;
    palmN[side] = null;
    const i = jointPos(hand, 'indexFingerKnuckle'), l = jointPos(hand, 'littleFingerKnuckle');
    if (i && l) {
        // The true middle of the palm, and the way it faces (turned away from you).
        p = [(w.x + i.x + k.x + l.x) / 4, (w.y + i.y + k.y + l.y) / 4, (w.z + i.z + k.z + l.z) / 4];
        const a = [k.x - w.x, k.y - w.y, k.z - w.z], c = [i.x - l.x, i.y - l.y, i.z - l.z];
        let n = norm([a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]]);
        if (n[0] * (p[0] - body.p[0]) + n[1] * (p[1] - body.p[1]) + n[2] * (p[2] - body.p[2]) < 0) n = [-n[0], -n[1], -n[2]];
        palmN[side] = n;
    }
    return p;
}
const palmN = { left: null, right: null };

// The viewer's body frame from the head: position, level forward and right.
const body = { p: [0, 1.5, 0], f: [0, 0, -1], r: [1, 0, 0], ok: false };
function updateBody() {
    let cam = null;
    try { cam = scene.cameraTransform; } catch (err) {}
    if (!cam) return;
    const p = cam.position, f = cam.transformVector(Vector3(0, 0, -1));
    const l = Math.hypot(f.x, f.z);
    if (l < 1e-3) return;
    // Preview's camera sits at the floor: give the demo a standing head height.
    body.p = [p.x, (!tracking && p.y < 0.8) ? 1.55 : p.y, p.z];
    body.f = [f.x / l, 0, f.z / l];
    body.r = [-f.z / l, 0, f.x / l];
    body.ok = true;
}
// A world point in the body frame: forward, right and up from the head.
function local(q) {
    const dx = q[0] - body.p[0], dy = q[1] - body.p[1], dz = q[2] - body.p[2];
    return { fw: dx * body.f[0] + dz * body.f[2], rt: dx * body.r[0] + dz * body.r[2], up: dy };
}
function world(fw, rt, up) {
    return [body.p[0] + body.f[0] * fw + body.r[0] * rt, body.p[1] + up, body.p[2] + body.f[2] * fw + body.r[2] * rt];
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

// ---- Demo hands, for Preview without hand tracking ----------------------------------------------

// One run of the whole move every 14 seconds, in body-frame keyframes [time, fw, rt, up, gap].
const DEMO = [[0, 0.30, 0.0, -0.55, 0.30], [0.8, 0.42, 0.0, -0.30, 0.07], [1.8, 0.42, 0.0, -0.30, 0.07],
              [2.6, 0.16, 0.24, -0.52, 0.08], [7.1, 0.16, 0.24, -0.52, 0.08], [7.5, 0.50, 0.02, -0.30, 0.07],
              [11.1, 0.50, 0.02, -0.30, 0.07], [11.8, 0.10, 0.0, -0.75, 0.40], [14, 0.30, 0.0, -0.55, 0.30]];
function demoPalms(t) {
    const tt = t % 14;
    let i = 0;
    while (i < DEMO.length - 2 && DEMO[i + 1][0] <= tt) i++;
    const a = DEMO[i], b = DEMO[i + 1], k0 = Math.min(1, Math.max(0, (tt - a[0]) / (b[0] - a[0])));
    const k = k0 * k0 * (3 - 2 * k0);
    const fw = a[1] + (b[1] - a[1]) * k, gap = a[4] + (b[4] - a[4]) * k;
    let rt = a[2] + (b[2] - a[2]) * k, up = a[3] + (b[3] - a[3]) * k;
    if (tt > 7.7 && tt < 11.1) { rt += 0.16 * Math.sin((tt - 7.7) * 1.9); up += 0.12 * Math.sin((tt - 7.7) * 2.7); }   // steering
    return { left: world(fw, rt - gap / 2, up), right: world(fw, rt + gap / 2, up) };
}

// ---- Light: tubes and balls built here so they look the same on every device ---------------------

function tubeIndices(seg, sides) {
    const list = [];
    for (let j = 0; j < seg; j++) for (let k = 0; k < sides; k++) {
        const a = j * (sides + 1) + k, b = a + sides + 1;
        list.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return new Uint32Array(list);
}
async function makeTube(name, seg, sides, mat) {
    const verts = (seg + 1) * (sides + 1), idx = tubeIndices(seg, sides);
    const e = await scene.createEntity(createMesh({
        vertexCapacity: verts, indexCapacity: idx.length,
        attributes: {
            position: { semantic: 'position', format: 'float3', storage: 'dynamic' },
            normal: { semantic: 'normal', format: 'float3', storage: 'dynamic' }
        },
        parts: [{ indexCount: idx.length, materialIndex: 0, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } }],
        materials: [mat]
    }).name(name).shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
    const mesh = e.representation.mesh;
    mesh.writeIndices(0, idx);
    return { e: e, mesh: mesh, seg: seg, sides: sides, pos: new Float32Array(verts * 3), nrm: new Float32Array(verts * 3),
             T: new Float32Array((seg + 1) * 3), N: new Float32Array((seg + 1) * 3), B: new Float32Array((seg + 1) * 3),
             placed: false, on: true };
}
function show(obj, on) {
    if (!obj || !obj.e || obj.on === on) return;
    try { obj.e.representation.isEnabled = on; obj.on = on; } catch (err) {}
}

// Tangent, normal and binormal along a line of points, carried along so the tube never twists.
function frames(t, P, n) {
    let px = 0, py = 1, pz = 0;
    for (let j = 0; j <= t.seg; j++) {
        const jj = Math.min(j, n - 1), a = Math.max(0, jj - 1), b = Math.min(n - 1, jj + 1);
        let tx = P[b * 3] - P[a * 3], ty = P[b * 3 + 1] - P[a * 3 + 1], tz = P[b * 3 + 2] - P[a * 3 + 2];
        let tl = Math.hypot(tx, ty, tz);
        if (tl < 1e-6) { tx = body.f[0]; ty = 0; tz = body.f[2]; tl = 1; }
        tx /= tl; ty /= tl; tz /= tl;
        const d = px * tx + py * ty + pz * tz;
        let nx = px - d * tx, ny = py - d * ty, nz = pz - d * tz, nl = Math.hypot(nx, ny, nz);
        if (nl < 1e-4) { nx = ty * 0 - tz * 1; ny = tz * 0 - tx * 0; nz = tx * 1 - ty * 0; nl = Math.hypot(nx, ny, nz) || 1; }
        nx /= nl; ny /= nl; nz /= nl;
        px = nx; py = ny; pz = nz;
        const i = j * 3;
        t.T[i] = tx; t.T[i + 1] = ty; t.T[i + 2] = tz;
        t.N[i] = nx; t.N[i + 1] = ny; t.N[i + 2] = nz;
        t.B[i] = ty * nz - tz * ny; t.B[i + 1] = tz * nx - tx * nz; t.B[i + 2] = tx * ny - ty * nx;
    }
}
// Write a tube through the first n points of P; rad(j) is its radius at point j.
function writeTube(t, P, n, rad) {
    frames(t, P, n);
    const s = t.sides, pos = t.pos, nrm = t.nrm;
    for (let j = 0; j <= t.seg; j++) {
        const jj = Math.min(j, n - 1), r = j < n ? rad(jj) : 0, i = j * 3;
        for (let k = 0; k <= s; k++) {
            const ph = (k / s) * TAU, c = Math.cos(ph), sn = Math.sin(ph), v = (j * (s + 1) + k) * 3;
            const ox = t.N[i] * c + t.B[i] * sn, oy = t.N[i + 1] * c + t.B[i + 1] * sn, oz = t.N[i + 2] * c + t.B[i + 2] * sn;
            pos[v] = P[jj * 3] + ox * r; pos[v + 1] = P[jj * 3 + 1] + oy * r; pos[v + 2] = P[jj * 3 + 2] + oz * r;
            nrm[v] = ox; nrm[v + 1] = oy; nrm[v + 2] = oz;
        }
    }
    t.mesh.writeVertices('position', 0, pos);
    t.mesh.writeVertices('normal', 0, nrm);
    if (!t.placed) { t.e.worldPosition = Vector3(0, 0, 0); t.placed = true; }
}

const LON = 20, LAT = 14;
async function makeBall(name, mat) {
    const verts = (LON + 1) * (LAT + 1), list = [];
    for (let j = 0; j < LAT; j++) for (let k = 0; k < LON; k++) {
        const a = j * (LON + 1) + k, b = a + LON + 1;
        list.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const idx = new Uint32Array(list);
    const e = await scene.createEntity(createMesh({
        vertexCapacity: verts, indexCapacity: idx.length,
        attributes: {
            position: { semantic: 'position', format: 'float3', storage: 'dynamic' },
            normal: { semantic: 'normal', format: 'float3', storage: 'static' }
        },
        parts: [{ indexCount: idx.length, materialIndex: 0, bounds: { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] } }],
        materials: [mat]
    }).name(name).shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
    const mesh = e.representation.mesh;
    mesh.writeIndices(0, idx);
    const dir = new Float32Array(verts * 3);
    for (let j = 0; j <= LAT; j++) for (let k = 0; k <= LON; k++) {
        const v = (j * (LON + 1) + k) * 3, th = (j / LAT) * Math.PI, ph = (k / LON) * TAU;
        dir[v] = Math.sin(th) * Math.cos(ph); dir[v + 1] = Math.cos(th); dir[v + 2] = Math.sin(th) * Math.sin(ph);
    }
    mesh.writeVertices('normal', 0, dir);
    return { e: e, mesh: mesh, dir: dir, pos: new Float32Array(verts * 3), on: true };
}
// A ball of radius r with a little flicker on its surface, at point c.
function writeBall(b, c, r, time) {
    const pos = b.pos, dir = b.dir;
    for (let i = 0; i < pos.length; i += 3) {
        const wob = 1 + 0.06 * Math.sin(dir[i] * 9 + time * 23) * Math.sin(dir[i + 1] * 7 - time * 17);
        pos[i] = dir[i] * r * wob; pos[i + 1] = dir[i + 1] * r * wob; pos[i + 2] = dir[i + 2] * r * wob;
    }
    b.mesh.writeVertices('position', 0, pos);
    b.e.worldPosition = Vector3(c[0], c[1], c[2]);
}

const ball = await makeBall('Charge Ball', CORE_MAT);
const RING_SEG = 96;
const rings = [];
for (let i = 0; i < 6; i++) rings.push(await makeTube('Energy Strand ' + (i + 1), RING_SEG, 5, ENERGY_MAT));
const BEAM_SEG = 180;
const beamCore = await makeTube('Beam Core', BEAM_SEG, 10, BEAM_CORE_MAT);
const helices = [];
for (let i = 0; i < 4; i++) helices.push(await makeTube('Beam Energy ' + (i + 1), BEAM_SEG, 5, ENERGY_MAT));
// Faint wisps further out, cut into lit stretches.
const wisps = [];
for (let i = 0; i < 5; i++) wisps.push(await makeTube('Beam Wisp ' + (i + 1), BEAM_SEG, 4, ENERGY_MAT));
// Where the wave leaves: a bright ball between both palms, fed by a stream from each hand.
const source = await makeBall('Hand Source', CORE_MAT);
const STREAM_SEG = 16;
const streams = [await makeTube('Hand Stream Left', STREAM_SEG, 6, ENERGY_MAT), await makeTube('Hand Stream Right', STREAM_SEG, 6, ENERGY_MAT)];
const SP2 = new Float32Array((STREAM_SEG + 1) * 3);
wisps.concat(streams).forEach(function (o) { show(o, false); });
show(source, false);
// Lit stretches that travel outward along a strand, tapering to points, with nothing between.
function cut(j, time, sd, rate, density, bias) {
    const g = Math.sin((j * density - time * rate + sd) * TAU + 1.4 * wob(j * 0.21, time * 0.8, sd));
    const v = Math.min(1, Math.max(0, (g - bias) / 0.5));
    return v * v * (3 - 2 * v);
}
const glow = await scene.createEntity(createPointLight({ name: 'Kamehameha Light', color: '#2fb8ff', intensity: 0, attenuationRadius: 3, anchor: Anchor.position(0, 0, 0) }));
[ball].concat(rings, [beamCore], helices).forEach(function (o) { show(o, false); });

// The charge meter: a bold blue arc that fills round the ball, always facing you.
const METER_SEG = 64;
// Painted by the ring material: uv.x runs round it, uv1.y = 1 on the soft halo, for a custom shader to use.
async function makeGlowTube(name, seg, sides, isHalo) {
    const verts = (seg + 1) * (sides + 1), idx = tubeIndices(seg, sides);
    const e = await scene.createEntity(createMesh({
        vertexCapacity: verts, indexCapacity: idx.length,
        attributes: {
            position: { semantic: 'position', format: 'float3', storage: 'dynamic' },
            normal: { semantic: 'normal', format: 'float3', storage: 'dynamic' },
            uv: { semantic: 'uv0', format: 'float2', storage: 'static' },
            id: { semantic: 'uv1', format: 'float2', storage: 'static' }
        },
        parts: [{ indexCount: idx.length, materialIndex: 0, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } }],
        materials: [RING_MAT]
    }).name(name).shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
    const mesh = e.representation.mesh;
    mesh.writeIndices(0, idx);
    const uv = new Float32Array(verts * 2), tag = new Float32Array(verts * 2);
    for (let j = 0; j <= seg; j++) for (let k = 0; k <= sides; k++) {
        const v = j * (sides + 1) + k;
        uv[v * 2] = j / seg; uv[v * 2 + 1] = k / sides; tag[v * 2 + 1] = isHalo ? 1 : 0;
    }
    mesh.writeVertices('uv', 0, uv);
    mesh.writeVertices('id', 0, tag);
    return { e: e, mesh: mesh, seg: seg, sides: sides, pos: new Float32Array(verts * 3), nrm: new Float32Array(verts * 3),
             T: new Float32Array((seg + 1) * 3), N: new Float32Array((seg + 1) * 3), B: new Float32Array((seg + 1) * 3),
             placed: false, on: true };
}
const meter = await makeTube('Charge Meter', METER_SEG, 8, ENERGY_MAT);   // a plain solid arc, no shader
const meterGlow = await makeGlowTube('Charge Meter Glow', METER_SEG, 8, true);
show(meterGlow, false);
show(meter, false);
const MP = new Float32Array((METER_SEG + 1) * 3);
const track = await makeGlowTube('Charge Track', METER_SEG, 5, true);
try {
    [meterGlow, track].forEach(function (o) { o.e.representation.bindMaterialParameter('pulse', 'ringPulse', { update: 'onChange' }); });
} catch (err) { console.log('Ring pulse binding unavailable: ' + err); }
show(meter, false); show(track, false);
let meterR = 0.14;
// Up and sideways, facing you, round a point.
function faceAxes(c, flat) {
    if (flat) {
        const h = norm([body.p[0] - c[0], 0, body.p[2] - c[2]]);
        return [[0, 1, 0], [h[2], 0, -h[0]]];
    }
    const toCam = norm([body.p[0] - c[0], body.p[1] - c[1], body.p[2] - c[2]]);
    const up = norm([-toCam[0] * toCam[1], 1 - toCam[1] * toCam[1], -toCam[2] * toCam[1]]);
    return [up, [up[1] * toCam[2] - up[2] * toCam[1], up[2] * toCam[0] - up[0] * toCam[2], up[0] * toCam[1] - up[1] * toCam[0]]];
}
function writeTrack(c, R, flat) {
    const ax = faceAxes(c, flat), up = ax[0], side = ax[1];
    for (let j = 0; j <= METER_SEG; j++) {
        const a = (j / METER_SEG) * TAU, cs = Math.cos(a), sn = Math.sin(a);
        MP[j * 3] = c[0] + (up[0] * cs + side[0] * sn) * R;
        MP[j * 3 + 1] = c[1] + (up[1] * cs + side[1] * sn) * R;
        MP[j * 3 + 2] = c[2] + (up[2] * cs + side[2] * sn) * R;
    }
    show(track, true); writeTube(track, MP, METER_SEG + 1, function () { return 0.0028; });
}
function writeMeter(c, R, p, full, time, flat) {
    const ax = faceAxes(c, flat), up = ax[0], side = ax[1];
    const n = Math.max(2, Math.round(p * METER_SEG) + 1);
    for (let j = 0; j < n; j++) {
        const a = (j / METER_SEG) * TAU, cs = Math.cos(a), sn = Math.sin(a);
        MP[j * 3] = c[0] + (up[0] * cs + side[0] * sn) * R;
        MP[j * 3 + 1] = c[1] + (up[1] * cs + side[1] * sn) * R;
        MP[j * 3 + 2] = c[2] + (up[2] * cs + side[2] * sn) * R;
    }
    const th = full ? 0.0075 + 0.002 * Math.sin(time * 18) : 0.0065;
    show(meter, true); writeTube(meter, MP, n, function () { return th; });

}

// Strands of energy wrapping round the ball: each runs along a closed
// knot (ring, trefoil, flower, figure eight, torus knot, saddle) and tumbles, and only stretches of it
// are lit, tapering to points, with nothing between, so they read as waves moving round the ball.
const RP = new Float32Array((RING_SEG + 1) * 3);
const KNOTS = [1, 2, 4, 0, 3, 5];
function knot(k, a, R, out) {
    let x, y, z;
    if (k === 0) { x = Math.cos(a) * R; y = 0; z = Math.sin(a) * R; }
    else if (k === 1) { const s = R / 3; x = (Math.sin(a) + 2 * Math.sin(2 * a)) * s; y = -0.8 * Math.sin(3 * a) * s; z = (Math.cos(a) - 2 * Math.cos(2 * a)) * s; }
    else if (k === 2) { const rr = R * (1 + 0.32 * Math.cos(5 * a)); x = Math.cos(a) * rr; y = 0.08 * R * Math.sin(5 * a); z = Math.sin(a) * rr; }
    else if (k === 3) { x = Math.sin(a) * R; y = 0.35 * R * Math.cos(a); z = Math.sin(a) * Math.cos(a) * 1.4 * R; }
    else if (k === 4) { const rr = R * (0.68 + 0.32 * Math.cos(5 * a)); x = rr * Math.cos(2 * a); y = 0.32 * R * Math.sin(5 * a); z = rr * Math.sin(2 * a); }
    else { x = Math.cos(a) * R; y = 0.45 * R * Math.sin(2 * a); z = Math.sin(a) * R; }
    out[0] = x; out[1] = y; out[2] = z;
}
function wob(a, t, s) { return Math.sin(Math.cos(a) * 1.7 + t * 0.4 + s) * 0.5 + Math.sin(Math.sin(a) * 2.3 - t * 0.53 + s * 1.9) * 0.5; }
function euler(ax, ay, az) {
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}
const KP = [0, 0, 0];
function writeRings(c, R, time, thick) {
    rings.forEach(function (ring, i) {
        const sd = i * 1.618 + 0.7, k = KNOTS[i % KNOTS.length];
        // Nested sizes, from hugging the ball to a wider orbit, breathing.
        const rr = R * (0.8 + 0.13 * i) * (1 + 0.12 * Math.sin(time * (0.9 + 0.1 * i) + sd));
        const sp = time * (1.1 + 0.3 * i) * (i % 2 ? -1 : 1);
        const F = euler(Math.sin(sp * 0.7 + sd) * 1.6, sp, Math.sin(sp * 0.55 + sd * 1.7) * 1.3);
        for (let j = 0; j <= RING_SEG; j++) {
            const a = (j / RING_SEG) * TAU;
            knot(k, a, rr, KP);
            const x = KP[0] + 0.06 * rr * wob(a, time, sd), y = KP[1] + 0.06 * rr * wob(a, time * 1.1, sd + 3), z = KP[2] + 0.06 * rr * wob(a, time * 0.9, sd + 7);
            RP[j * 3] = c[0] + F[0] * x + F[1] * y + F[2] * z;
            RP[j * 3 + 1] = c[1] + F[3] * x + F[4] * y + F[5] * z;
            RP[j * 3 + 2] = c[2] + F[6] * x + F[7] * y + F[8] * z;
        }
        const waves = 2 + (i % 3), rate = 0.8 + 0.15 * i, w = thick * (1.2 - 0.1 * i);
        writeTube(ring, RP, RING_SEG + 1, function (j) {
            const u = j / RING_SEG;
            const g = Math.sin((u * waves - time * rate + sd) * TAU + 1.6 * wob(u * TAU, time * 0.8, sd));
            const v = Math.min(1, Math.max(0, (g + 0.05) / 0.55));
            return w * v * v * (3 - 2 * v);
        });
    });
}

// ---- Guide panel -------------------------------------------------------------------------------

const SYL = ['KA', 'ME', 'HA', 'ME', 'HA'];
// The whole move, always listed on the guide; the step you are on is lit.
const PLAN = ['Stick both hands out in front', 'Move them to your side and charge', 'Push forward and fire!'];
const BAR_SEGS = 24;
function guidePanel(rounded) {
    const fam = rounded ? { family: 'rounded' } : {};
    function font(size, weight) { return Object.assign({ size: size, weight: weight }, fam); }
    return createPanel(UI.vStack({
        name: 'Guide', alignment: 'leading', spacing: 10, padding: 28,
        style: { backgroundColor: '#03111FDE', shape: 34 },
        children: [
            UI.shape({ shape: { capsule: {} }, sizing: [84, 8], style: { backgroundColor: BLUE, foregroundColor: BLUE } }),
            UI.label({ name: 'Step', text: 'HOW TO DO A KAMEHAMEHA', style: { font: font(16, 'heavy'), foregroundColor: BLUE } }),
            UI.hStack({ spacing: 10, children: SYL.map(function (s, i) {
                return UI.label({ name: 'Syllable ' + (i + 1), text: s, style: { font: font(56, 'heavy'), foregroundColor: ICE, opacity: 0 } });
            }) }),
            UI.shape({ shape: { capsule: {} }, sizing: { width: 'fill', height: 4 }, style: { backgroundColor: '#2FB8FF55', foregroundColor: '#2FB8FF55' } }),
            UI.vStack({ alignment: 'leading', spacing: 6, children: PLAN.map(function (t, i) {
                return UI.label({ name: 'Plan ' + (i + 1), text: (i + 1) + '   ' + t, lineLimit: null, sizing: { width: 'fill' },
                                  style: { font: font(21, 'heavy'), foregroundColor: '#FFFFFF', opacity: i === 0 ? 1 : 0.4 } });
            }) }),
            UI.shape({ shape: { capsule: {} }, sizing: { width: 'fill', height: 4 }, style: { backgroundColor: '#2FB8FF55', foregroundColor: '#2FB8FF55' } }),
            UI.label({ name: 'Instruction', text: 'Stick both hands out in front of you', lineLimit: null,
                       sizing: { width: 'fill' }, style: { font: font(23, 'bold'), foregroundColor: '#FFFFFF' } }),
            UI.label({ name: 'Hint', text: 'Wrists together, palms facing forward', lineLimit: null, sizing: { width: 'fill' },
                       style: { font: font(17, 'semibold'), foregroundColor: STEEL } }),
            UI.label({ name: 'Shout', text: 'And shout it out loud, KAMEHAMEHA!', lineLimit: null, sizing: { width: 'fill' },
                       style: { font: font(22, 'heavy'), foregroundColor: BLUE } }),
            UI.label({ name: 'Note', text: 'Preview demo: the gestures need Apple Vision Pro hand tracking', lineLimit: null,
                       sizing: { width: 'fill' }, isHidden: tracking, style: { font: font(13, 'semibold'), foregroundColor: STEEL } })
        ],
        sizing: { width: 440 }
    }), { panelSize: 'auto', material: 'transparent', cornerRadius: 0 }).name('Kamehameha Guide').anchor(Anchor.position(0, 1.4, -0.8));
}
let guide = null;
try { guide = await scene.createEntity(guidePanel(true)); }
catch (err) {
    console.log('Monospaced guide failed, using the system font: ' + err);
    try { guide = await scene.createEntity(guidePanel(false)); } catch (err2) { console.log('Guide panel unavailable: ' + err2); }
}
if (guide) guide.representation.isEnabled = false;   // shown once it is in front of you

// The syllable you should be shouting, huge, floating over the ball of energy.
const CALL = ['', 'KA!', 'ME!', 'HA!', 'ME!', 'HAAAA!'];
const BAR_N = 18;
const barViews = [];
let barLit = -1;
function setBar(p) {
    // p < 0 hides the bar; otherwise light that share of the segments (the rest show faintly).
    const lit = p < 0 ? -1 : Math.round(Math.max(0, Math.min(1, p)) * BAR_N);
    if (lit === barLit || !callout) return;
    barLit = lit;
    for (let i = 0; i < BAR_N; i++) {
        if (barViews[i] === undefined) { try { barViews[i] = callout.representation.findView({ name: 'Bar ' + (i + 1) }); } catch (err) { barViews[i] = null; } }
        const v = barViews[i];
        if (v) { try { v.opacity = lit < 0 ? 0 : (i < lit ? 1 : 0.2); } catch (err) {} }
    }
}
let callout = null, calloutView = null, calloutOn = false;
try {
    callout = await scene.createEntity(createPanel(UI.vStack({ alignment: 'center', spacing: 12, sizing: { width: 'fill', height: 'fill' },
        children: [UI.label({ name: 'Callout', text: 'KA!', style: { font: { size: 120, weight: 'heavy', family: 'rounded' }, foregroundColor: ICE } }),
                   // The charge bar: a short row of segments right under the word, filling left to right.
                   UI.hStack({ spacing: 5, children: Array.from({ length: BAR_N }, function (_, i) {
                       return UI.shape({ name: 'Bar ' + (i + 1), shape: { capsule: {} }, sizing: [16, 9],
                                         style: { backgroundColor: BLUE, foregroundColor: BLUE, opacity: 0 } });
                   }) })] }),
        { panelSize: [760, 230], material: 'transparent', cornerRadius: 0 }).name('Kamehameha Callout').anchor(Anchor.position(0, 1.4, -0.8)));
    callout.representation.isEnabled = false;
    calloutView = callout.representation.findView({ name: 'Callout' });
} catch (err) { console.log('Callout unavailable: ' + err); }
// What to do with your hands, centred just under the big word and its ring.
const PROMPT = {
    pull:   ['Move both hands to your side', 'Left or right hip, cupped like holding a ball'],
    charge: ['Hold them there to charge', 'Watch the ring fill up'],
    push:   ['Push both hands forward!', 'Wrists together, palms out'],
    fire:   ['Move your hands to aim', 'Spread them for a bigger wave, drop them to stop']
};
let prompt = null, promptOn = false;
const promptViews = {};
try {
    prompt = await scene.createEntity(createPanel(UI.vStack({
        alignment: 'center', spacing: 6, sizing: { width: 'fill', height: 'fill' },
        children: [
            UI.label({ name: 'Prompt', text: 'Move both hands to your side', style: { font: { size: 34, weight: 'heavy', family: 'rounded' }, foregroundColor: '#FFFFFF' } }),
            UI.label({ name: 'Prompt Hint', text: 'Left or right hip', style: { font: { size: 21, weight: 'bold', family: 'rounded' }, foregroundColor: BLUE } })
        ]
    }), { panelSize: [1000, 110], material: 'transparent', cornerRadius: 0 }).name('Kamehameha Prompt').anchor(Anchor.position(0, 1.3, -0.8)));
    prompt.representation.isEnabled = false;
    promptViews.main = prompt.representation.findView({ name: 'Prompt' });
    promptViews.hint = prompt.representation.findView({ name: 'Prompt Hint' });
} catch (err) { console.log('Prompt unavailable: ' + err); }
let promptKey = null, promptSince = 0, promptFlash = 0, promptBlue = false;
const PROMPT_SHOW = 2.0;   // seconds each instruction stays up before it goes
function placePrompt(c, R) {
    if (!prompt) return;
    const key = c ? (state === 'push' ? 'push' : (state === 'charge' ? 'charge' : state)) : null;
    const now = Date.now() / 1000;
    if (!key) promptKey = null;
    else if (key !== promptKey) promptSince = now;
    const on = !!(c && PROMPT[key]) && (key !== promptKey || now - promptSince < PROMPT_SHOW);
    if (on !== promptOn) { prompt.representation.isEnabled = on; promptOn = on; }
    if (!on) return;
    if (key !== promptKey) {
        promptKey = key;
        if (promptViews.main) promptViews.main.text = PROMPT[key][0];
        if (promptViews.hint) promptViews.hint.text = PROMPT[key][1];
        // Make the change obvious: the new instruction bursts in big and bright blue, then settles to white.
        const m = promptViews.main, h = promptViews.hint;
        try { if (m) { m.scale = 1.7; m.opacity = 0.15; m.animateTo({ scale: 1, opacity: 1 }, 0.5, { spring: { duration: 0.5, bounce: 0.55 } }).catch(function () {}); } } catch (err) {}
        try { if (h) { h.opacity = 0; h.animateTo({ opacity: 1 }, 0.5).catch(function () {}); } } catch (err) {}
        promptFlash = 0.5;
    }
    // Centred under the ring, the same distance below it as the word sits inside it.
    // Bright blue for the first half second of a new instruction, then white.
    promptFlash -= 1 / 60;
    const blue = promptFlash > 0;
    if (blue !== promptBlue && promptViews.main) { promptBlue = blue; try { promptViews.main.foregroundColor = blue ? '#7FE0FF' : '#FFFFFF'; } catch (err) {} }
    const q = [c[0], c[1] - (R + 0.07), c[2]];
    prompt.worldPosition = Vector3(q[0], q[1], q[2]);
    prompt.representation.rotation = Rotation(0, Math.atan2(body.p[0] - q[0], body.p[2] - q[2]), 0);
}
function popCallout(n) {
    if (!calloutView || n < 1) return;
    calloutView.text = CALL[n];
    try { calloutView.scale = 0.3; calloutView.animateTo({ scale: 1 }, 0.4, { spring: { duration: 0.4, bounce: 0.5 } }).catch(function () {}); } catch (err) {}
}
function placeCallout(p, lift) {
    if (!callout) return;
    const on = !!p;
    if (on !== calloutOn) { callout.representation.isEnabled = on; calloutOn = on; }
    if (!on) return;
    const q = [p[0], p[1] + lift, p[2]];
    callout.worldPosition = Vector3(q[0], q[1], q[2]);
    callout.representation.rotation = Rotation(0, Math.atan2(body.p[0] - q[0], body.p[2] - q[2]), 0);
}
const views = {};
function view(name) {
    if (!guide) return null;
    if (!(name in views)) { try { views[name] = guide.representation.findView({ name: name }); } catch (err) { views[name] = null; } }
    return views[name];
}
const uiCache = {};
function setText(name, text) { if (uiCache[name] === text) return; uiCache[name] = text; const v = view(name); if (v) v.text = text; }
function setProgress(p) {
    return;   // the charge now shows as the 3D meter round the ball
    const lit = Math.round(Math.max(0, Math.min(1, p)) * BAR_SEGS);
    if (uiCache.charge === lit) return;
    const was = uiCache.charge === undefined ? BAR_SEGS : uiCache.charge;
    uiCache.charge = lit;
    for (let i = Math.min(lit, was); i < Math.max(lit, was); i++) { const v = view('Charge ' + (i + 1)); if (v) v.opacity = i < lit ? 1 : 0; }
}
function setSyllables(n) {
    if (uiCache.syl === n) return;
    const was = uiCache.syl || 0; uiCache.syl = n;
    for (let i = 0; i < SYL.length; i++) {
        const v = view('Syllable ' + (i + 1)); if (!v) continue;
        v.opacity = i < n ? 1 : 0;
        if (i >= was && i < n) { try { v.scale = 1.9; v.animateTo({ scale: 1 }, 0.4, { spring: { duration: 0.4, bounce: 0.45 } }).catch(function () {}); } catch (err) {} }
    }
    setText('Shout', SHOUT[n]);
    if (n > was) popCallout(n);
}
// Each syllable pops up on its own, with a call to shout it out loud.
const SHOUT = ['And shout it out loud, KAMEHAMEHA!', 'And shout it out loud, KAMEHAMEHA!', 'And shout it out loud, KAMEHAMEHA!',
               'And shout it out loud, KAMEHAMEHA!', 'And shout it out loud, KAMEHAMEHA!', 'And shout it out loud, KAMEHAMEHA!'];
// Title, what to do now, how, and which of the three steps it is.
const STEPS = {
    ready:  ['HOW TO DO A KAMEHAMEHA', 'Stick both hands out in front of you', 'Wrists together, palms facing forward, and hold', 1],
    pull:   ['STEP 2 OF 3', 'Now move your hands to your side', 'Bring both to your left or right hip, cupped like holding a ball', 2],
    charge: ['STEP 2 OF 3   CHARGING', 'Hold them at your side to charge', 'Watch the ring fill up', 2],
    push:   ['STEP 3 OF 3', 'Push both hands forward!', 'Wrists together, palms out', 3],
    fire:   ['FIRING', 'Move your hands to aim the wave', 'Spread them a little for a bigger wave, drop them to stop', 4],
    done:   ['AGAIN?', 'Stick both hands out in front to go again', 'Wrists together, palms facing forward', 1],
    retry:  ['TRY AGAIN', "Almost! Let's start again from KA", 'Stick both hands out in front, wrists together', 1]
};
function showStep(key) {
    const s = STEPS[key]; setText('Step', s[0]); setText('Instruction', s[1]); setText('Hint', s[2]);
    if (uiCache.plan === s[3]) return;
    uiCache.plan = s[3];
    for (let i = 0; i < PLAN.length; i++) {
        const v = view('Plan ' + (i + 1)); if (!v) continue;
        const k = i + 1, done = k < s[3];
        v.text = (done ? '\u2713   ' : k + '   ') + PLAN[i];
        v.opacity = k === s[3] ? 1 : (done ? 0.55 : 0.4);
        if (k === s[3]) { try { v.scale = 1.12; v.animateTo({ scale: 1 }, 0.35, { spring: { duration: 0.35, bounce: 0.4 } }).catch(function () {}); } catch (err) {} }
    }
}

// ---- Guide placement: in front of you, and it follows when you turn away ------------------------

let guideP = null, guideWait = 0, guideSide = false;
function updateGuide(dt) {
    if (!guide || !body.ok) return;
    guideWait += dt;
    if (guideWait < 0.35) return;                       // let head tracking settle first
    // Loosely tied to your head: first straight in front of you, then, once you start, a little to your
    // left and below. It trails your head softly, so it is always there but never jitters.
    // Shown in front of you only between goes (before KA, after a wave, after a retry). Once KA starts it
    // goes away, and what to do next appears right under the big word instead.
    const want = state === 'ready' || state === 'done' || state === 'retry';
    if (want !== guideSide) { guideSide = want; guide.representation.isEnabled = want; if (want) guideP = null; }
    if (!want) return;
    const target = world(0.8, -0.02, 0.02);
    if (!guideP) guideP = target;
    else guideP = mix(guideP, target, 1 - Math.exp(-dt * 4));
    guide.worldPosition = Vector3(guideP[0], guideP[1], guideP[2]);
    guide.representation.rotation = Rotation(0, Math.atan2(body.p[0] - guideP[0], body.p[2] - guideP[2]), 0);
}

// ---- Streaks: light gathering into your hands, anime focus lines and speed lines ----------------

const BLUE_N = 580, WHITE_N = 820, STREAKS = BLUE_N + WHITE_N;
const streakIdx = [];
for (let i = 0; i < STREAKS; i++) {
    const a = i * 4;
    streakIdx.push(a, a + 1, a + 2, a, a + 2, a + 3, a, a + 2, a + 1, a, a + 3, a + 2);   // both sides
}
const streakEntity = await scene.createEntity(createMesh({
    vertexCapacity: STREAKS * 4, indexCapacity: streakIdx.length,
    attributes: {
        position: { semantic: 'position', format: 'float3', storage: 'dynamic' },
        normal: { semantic: 'normal', format: 'float3', storage: 'static' }
    },
    parts: [
        { indexOffset: 0, indexCount: BLUE_N * 12, materialIndex: 0, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } },
        { indexOffset: BLUE_N * 12, indexCount: WHITE_N * 12, materialIndex: 1, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } }
    ],
    materials: [ENERGY_MAT, ENERGY_MAT]
}).name('Energy Streaks').shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
const streakMesh = streakEntity.representation.mesh;
streakMesh.writeIndices(0, new Uint32Array(streakIdx));
const streakNrm = new Float32Array(STREAKS * 12);
for (let i = 0; i < streakNrm.length; i += 3) streakNrm[i + 1] = 1;
streakMesh.writeVertices('normal', 0, streakNrm);
const SP = new Float32Array(STREAKS * 12);
let streaksPlaced = false;

const parts = [];
for (let i = 0; i < STREAKS; i++) parts.push({ alive: false, white: i >= BLUE_N });
function freeStreak(white) {
    const from = white ? BLUE_N : 0, to = white ? STREAKS : BLUE_N;
    for (let i = from; i < to; i++) if (!parts[i].alive) return parts[i];
    return null;
}
function rnd(a, b) { return a + Math.random() * (b - a); }
function randDir() {
    const z = rnd(-1, 1), a = rnd(0, TAU), r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), z, r * Math.sin(a)];
}
function perp(d) {
    const u = norm(Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]]);
    return [u, [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]];
}

// Light that streams in from all around and is pulled into the point between your hands.
function spawnGather(target, power) {
    const s = freeStreak(Math.random() < 0.35); if (!s) return;
    const d = randDir(), r = rnd(0.35, 0.75 + 0.5 * power);
    Object.assign(s, { alive: true, kind: 'gather', age: 0, life: 2.5, p: [target[0] + d[0] * r, target[1] + d[1] * r, target[2] + d[2] * r],
                       speed: rnd(0.2, 0.5), accel: rnd(2.5, 4) + 7 * power, len: rnd(0.05, 0.12) + 0.14 * power, wid: rnd(0.005, 0.009) + 0.006 * power });
}
// Anime focus lines: quick flashes on a ring around a point, all pointing into it.
// Small, medium and large: lots of fine slivers, some normal lines, and the odd huge slash.
function lineSize() {
    const q = Math.random();
    return q < 0.5 ? { w: 0.45, l: 0.55, t: 0.8 } : (q < 0.84 ? { w: 1, l: 1, t: 1 } : { w: 2.4, l: 1.9, t: 1.5 });
}
function spawnFocus(center, inner, outer) {
    const s = freeStreak(Math.random() < 0.8); if (!s) return;
    const sz = lineSize();
    const toCam = norm([body.p[0] - center[0], body.p[1] - center[1], body.p[2] - center[2]]);
    const uv = perp(toCam), a = rnd(0, TAU), r = rnd(inner, outer);
    const radial = [uv[0][0] * Math.cos(a) + uv[1][0] * Math.sin(a), uv[0][1] * Math.cos(a) + uv[1][1] * Math.sin(a), uv[0][2] * Math.cos(a) + uv[1][2] * Math.sin(a)];
    Object.assign(s, { alive: true, kind: 'focus', age: 0, life: rnd(0.06, 0.16),
                       p: [center[0] + radial[0] * r, center[1] + radial[1] * r, center[2] + radial[2] * r],
                       dir: [-radial[0], -radial[1], -radial[2]], len: rnd(0.15, 0.45) * (outer / 0.7) * sz.l, wid: rnd(0.014, 0.032) * sz.w });
    s.life *= sz.t;
}
// Starburst rays: long thick lines bursting outward from the ball, thick at the ball and sharp at the tip.
function spawnRay(center, r0, power, giant) {
    const s = freeStreak(Math.random() < 0.6); if (!s) return;
    const toCam = norm([body.p[0] - center[0], body.p[1] - center[1], body.p[2] - center[2]]);
    const uv = perp(toCam), a = rnd(0, TAU), q = Math.random();
    const sz = q < 0.45 ? { w: 0.6, l: 0.5 } : (q < 0.8 ? { w: 1.2, l: 1 } : { w: 2.6, l: 2.2 });
    const radial = [uv[0][0] * Math.cos(a) + uv[1][0] * Math.sin(a), uv[0][1] * Math.cos(a) + uv[1][1] * Math.sin(a), uv[0][2] * Math.cos(a) + uv[1][2] * Math.sin(a)];
    const len = rnd(0.3, 0.7) * sz.l * (0.6 + 0.8 * power), st = r0 + rnd(0, 0.04);
    Object.assign(s, { alive: true, kind: 'ray', age: 0, life: rnd(0.09, 0.2) * (0.8 + 0.3 * sz.l),
                       p: [center[0] + radial[0] * (st + len), center[1] + radial[1] * (st + len), center[2] + radial[2] * (st + len)],
                       dir: radial, len: len, wid: rnd(0.02, 0.036) * sz.w });
    if (giant) {
        // Only a few of these at once: huge, thick and reaching well out into the room.
        const gl = rnd(1.8, 3.6) * (0.7 + 0.3 * power);
        s.p = [center[0] + radial[0] * (st + gl), center[1] + radial[1] * (st + gl), center[2] + radial[2] * (st + gl)];
        s.len = gl; s.wid = rnd(0.07, 0.11); s.life = rnd(0.22, 0.38);
    }
}
// Burst: sparks flung outward from the hands as the energy is pushed out (the HA).
function spawnBurst(center, dir, power) {
    const s = freeStreak(Math.random() < 0.4); if (!s) return;
    const d = randDir(), f = rnd(0.2, 0.9), sp = rnd(2.5, 6) * power;
    // Mostly outward all round, leaning forward along the wave.
    const v = norm([d[0] + dir[0] * f, d[1] + dir[1] * f, d[2] + dir[2] * f]);
    Object.assign(s, { alive: true, kind: 'burst', age: 0, life: rnd(0.25, 0.55),
                       p: [center[0] + v[0] * 0.06, center[1] + v[1] * 0.06, center[2] + v[2] * 0.06],
                       v: [v[0] * sp, v[1] * sp, v[2] * sp], dir: v, len: rnd(0.06, 0.16), wid: rnd(0.006, 0.012) });
}
// Little round dots of light, drawn as tiny discs that always face you.
// KAMEHAME: they start far out round the room (1 to 2 m away) and stream in to the ball.
// HA: they spray out of your hands and float away.
const MOTE_N = 900, MOTE_SIDES = 10, MOTE_V = MOTE_SIDES + 1;
let moteBoost = 1;   // grows with each syllable after KA: more flecks, pulled in faster
const moteIdx = [];
for (let i = 0; i < MOTE_N; i++) {
    const b = i * MOTE_V;
    for (let k = 0; k < MOTE_SIDES; k++) {
        const a = b + 1 + k, c = b + 1 + (k + 1) % MOTE_SIDES;
        moteIdx.push(b, a, c, b, c, a);   // both sides
    }
}
const moteEntity = await scene.createEntity(createMesh({
    vertexCapacity: MOTE_N * MOTE_V, indexCapacity: moteIdx.length,
    attributes: {
        position: { semantic: 'position', format: 'float3', storage: 'dynamic' },
        normal: { semantic: 'normal', format: 'float3', storage: 'static' }
    },
    parts: [
        { indexOffset: 0, indexCount: (MOTE_N / 2) * MOTE_SIDES * 6, materialIndex: 0, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } },
        { indexOffset: (MOTE_N / 2) * MOTE_SIDES * 6, indexCount: (MOTE_N / 2) * MOTE_SIDES * 6, materialIndex: 1, bounds: { min: [-60, -60, -60], max: [60, 60, 60] } }
    ],
    materials: [ENERGY_MAT, CORE_MAT]
}).name('Energy Dots').shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
const moteMesh = moteEntity.representation.mesh;
moteMesh.writeIndices(0, new Uint32Array(moteIdx));
const moteNrm = new Float32Array(MOTE_N * MOTE_V * 3);
for (let i = 0; i < moteNrm.length; i += 3) moteNrm[i + 1] = 1;
moteMesh.writeVertices('normal', 0, moteNrm);
const MV = new Float32Array(MOTE_N * MOTE_V * 3);
const MCS = [], MSN = [];
for (let k = 0; k < MOTE_SIDES; k++) { MCS.push(Math.cos(k / MOTE_SIDES * TAU)); MSN.push(Math.sin(k / MOTE_SIDES * TAU)); }
const motes = [];
for (let i = 0; i < MOTE_N; i++) motes.push({ alive: false });
let motesPlaced = false;
function freeMote() {
    const start = Math.random() < 0.6 ? 0 : MOTE_N / 2;   // mostly blue, some white-hot
    for (let n = 0; n < MOTE_N; n++) { const m = motes[(start + n) % MOTE_N]; if (!m.alive) return m; }
    return null;
}
function updateMotes(dt, target) {
    const cam = body.p;
    for (let i = 0; i < MOTE_N; i++) {
        const s = motes[i], b = i * MOTE_V * 3;
        let r = 0;
        if (s.alive) {
            s.age += dt;
            if (s.age > s.life) s.alive = false;
        }
        if (s.alive && s.inward) {
            if (!target) s.alive = false;
            else {
                const to = [target[0] - s.p[0], target[1] - s.p[1], target[2] - s.p[2]], d = Math.hypot(to[0], to[1], to[2]);
                if (d < 0.04) s.alive = false;
                else {
                    // A slow, steady drift in: tiny flecks floating toward the ball, not rushing.
                    const a = (0.25 + 0.12 * s.age) * moteBoost, dr = Math.exp(-dt * 1.5);
                    s.v = [s.v[0] * dr + to[0] / d * a * dt, s.v[1] * dr + to[1] / d * a * dt, s.v[2] * dr + to[2] / d * a * dt];
                }
            }
        } else if (s.alive) {
            const dr = Math.exp(-dt * 1.6);
            s.v = [s.v[0] * dr, s.v[1] * dr, s.v[2] * dr];
        }
        if (s.alive) {
            s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt];
            const k = s.age / s.life;
            r = s.wid * Math.min(1, s.age * 4) * (s.inward ? 1 : 1 - k * k);
        }
        if (r <= 0) { for (let j = 0; j < MOTE_V * 3; j++) MV[b + j] = 0; continue; }
        // A disc facing you.
        const toC = norm([cam[0] - s.p[0], cam[1] - s.p[1], cam[2] - s.p[2]]), uv = perp(toC);
        MV[b] = s.p[0]; MV[b + 1] = s.p[1]; MV[b + 2] = s.p[2];
        for (let q = 0; q < MOTE_SIDES; q++) {
            const o = b + 3 + q * 3, cs = MCS[q] * r, sn = MSN[q] * r;
            MV[o] = s.p[0] + uv[0][0] * cs + uv[1][0] * sn;
            MV[o + 1] = s.p[1] + uv[0][1] * cs + uv[1][1] * sn;
            MV[o + 2] = s.p[2] + uv[0][2] * cs + uv[1][2] * sn;
        }
    }
    moteMesh.writeVertices('position', 0, MV);
    if (!motesPlaced) { moteEntity.worldPosition = Vector3(0, 0, 0); motesPlaced = true; }
}
function spawnMote(center, inward, dir) {
    const s = freeMote(); if (!s) return;
    const d = randDir();
    if (inward) {
        const r = rnd(0.7, 1.8), t = perp(d)[0], sw = rnd(0.03, 0.1);
        Object.assign(s, { alive: true, kind: 'mote', inward: true, age: 0, life: 8,
                           p: [center[0] + d[0] * r, center[1] + d[1] * r, center[2] + d[2] * r],
                           v: [t[0] * sw, t[1] * sw, t[2] * sw], wid: rnd(0.0012, 0.0028) });
    } else {
        const f = rnd(0.2, 0.9), v = norm([d[0] + dir[0] * f, d[1] + dir[1] * f, d[2] + dir[2] * f]), sp = rnd(0.5, 2.4);
        Object.assign(s, { alive: true, kind: 'mote', inward: false, age: 0, life: rnd(0.6, 1.3),
                           p: [center[0] + v[0] * 0.04, center[1] + v[1] * 0.04, center[2] + v[2] * 0.04],
                           v: [v[0] * sp, v[1] * sp, v[2] * sp], wid: rnd(0.0015, 0.003) });
    }
}
// Speed lines: long fast streaks rushing along the wave all around it.
function spawnSpeed(origin, dir) {
    const s = freeStreak(Math.random() < 0.55); if (!s) return;
    const uv = perp(dir), a = rnd(0, TAU), r = rnd(0.25, 1.4), along = rnd(-0.3, 6);
    const o = [uv[0][0] * Math.cos(a) + uv[1][0] * Math.sin(a), uv[0][1] * Math.cos(a) + uv[1][1] * Math.sin(a), uv[0][2] * Math.cos(a) + uv[1][2] * Math.sin(a)];
    const sp = rnd(14, 26), sz = lineSize();
    Object.assign(s, { alive: true, kind: 'speed', age: 0, life: rnd(0.18, 0.4),
                       p: [origin[0] + dir[0] * along + o[0] * r, origin[1] + dir[1] * along + o[1] * r, origin[2] + dir[2] * along + o[2] * r],
                       v: [dir[0] * sp, dir[1] * sp, dir[2] * sp], dir: dir, len: rnd(0.6, 2) * sz.l, wid: rnd(0.01, 0.024) * sz.w });
}

function updateStreaks(dt, target) {
    const cam = body.p;
    for (let i = 0; i < STREAKS; i++) {
        const s = parts[i], v = i * 12;
        if (s.alive) {
            s.age += dt;
            if (s.age > s.life) s.alive = false;
        }
        let H = null, D = null, len = 0, w0 = 0, w1 = 0;
        if (s.alive && s.kind === 'gather') {
            if (!target) { s.alive = false; }
            else {
                const to = [target[0] - s.p[0], target[1] - s.p[1], target[2] - s.p[2]], d = Math.hypot(to[0], to[1], to[2]);
                if (d < 0.03) s.alive = false;
                else {
                    s.speed += s.accel * dt;
                    const step = Math.min(s.speed * dt, d);
                    D = [to[0] / d, to[1] / d, to[2] / d];
                    s.p = [s.p[0] + D[0] * step, s.p[1] + D[1] * step, s.p[2] + D[2] * step];
                    H = s.p; len = Math.min(s.len + s.speed * 0.04, d + 0.02); w0 = s.wid; w1 = s.wid * 0.15;
                    const fadeIn = Math.min(1, s.age * 6); w0 *= fadeIn; w1 *= fadeIn;
                }
            }
        } else if (s.alive && s.kind === 'focus') {
            const k = s.age / s.life;
            H = s.p; D = s.dir; len = s.len * (0.6 + 0.4 * k); w0 = s.wid * 0.1; w1 = s.wid * (1 - k);
        } else if (s.alive && s.kind === 'burst') {
            const k = s.age / s.life, drag = Math.exp(-dt * 2.5);
            s.v = [s.v[0] * drag, s.v[1] * drag, s.v[2] * drag];
            s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt];
            H = s.p; D = s.dir; len = s.len * (1 + Math.hypot(s.v[0], s.v[1], s.v[2]) * 0.04); w0 = s.wid * (1 - k); w1 = s.wid * 0.1 * (1 - k);
        } else if (s.alive && s.kind === 'ray') {
            const k = s.age / s.life;
            H = s.p; D = s.dir; len = s.len * (0.5 + 0.5 * Math.min(1, k * 3)); w0 = s.wid * 0.05; w1 = s.wid * (1 - k * k);
        } else if (s.alive && s.kind === 'mote') {
            if (s.inward) {
                if (!target) s.alive = false;
                else {
                    const to = [target[0] - s.p[0], target[1] - s.p[1], target[2] - s.p[2]], d = Math.hypot(to[0], to[1], to[2]);
                    if (d < 0.03) s.alive = false;
                    else {
                        const a = 2.5 + 4 * s.age, dr = Math.exp(-dt * 1.2);
                        s.v = [s.v[0] * dr + to[0] / d * a * dt, s.v[1] * dr + to[1] / d * a * dt, s.v[2] * dr + to[2] / d * a * dt];
                    }
                }
            } else {
                const dr = Math.exp(-dt * 1.6);
                s.v = [s.v[0] * dr, s.v[1] * dr, s.v[2] * dr];
            }
            if (s.alive) {
                s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt];
                const sp = Math.hypot(s.v[0], s.v[1], s.v[2]) || 1, k = s.age / s.life;
                const fade = Math.min(1, s.age * 5) * (s.inward ? 1 : 1 - k * k);
                H = s.p; D = [s.v[0] / sp, s.v[1] / sp, s.v[2] / sp]; len = s.wid * 2.2 + Math.min(0.03, sp * 0.008);
                w0 = s.wid * fade; w1 = s.wid * fade * 0.7;
            }
        } else if (s.alive && s.kind === 'speed') {
            s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt];
            const k = s.age / s.life;
            H = s.p; D = s.dir; len = s.len; w0 = s.wid * (1 - k); w1 = s.wid * 0.1 * (1 - k);
        }
        if (!H) { for (let j = 0; j < 12; j++) SP[v + j] = 0; continue; }
        // A flat ribbon facing you: H is the head, the tail trails behind along D.
        const T = [H[0] - D[0] * len, H[1] - D[1] * len, H[2] - D[2] * len];
        const tc = [cam[0] - H[0], cam[1] - H[1], cam[2] - H[2]];
        let w = [D[1] * tc[2] - D[2] * tc[1], D[2] * tc[0] - D[0] * tc[2], D[0] * tc[1] - D[1] * tc[0]];
        w = norm(w);
        SP[v] = T[0] - w[0] * w1; SP[v + 1] = T[1] - w[1] * w1; SP[v + 2] = T[2] - w[2] * w1;
        SP[v + 3] = T[0] + w[0] * w1; SP[v + 4] = T[1] + w[1] * w1; SP[v + 5] = T[2] + w[2] * w1;
        SP[v + 6] = H[0] + w[0] * w0; SP[v + 7] = H[1] + w[1] * w0; SP[v + 8] = H[2] + w[2] * w0;
        SP[v + 9] = H[0] - w[0] * w0; SP[v + 10] = H[1] - w[1] * w0; SP[v + 11] = H[2] - w[2] * w0;
    }
    streakMesh.writeVertices('position', 0, SP);
    if (!streaksPlaced) { streakEntity.worldPosition = Vector3(0, 0, 0); streaksPlaced = true; }
}

// Shockwaves: two rings that blast outwards from your hands the moment you fire.
const shocks = [await makeTube('Shockwave 1', RING_SEG, 6, CORE_MAT), await makeTube('Shockwave 2', RING_SEG, 6, ENERGY_MAT)];
shocks.forEach(function (o) { show(o, false); });
let shockT = 99, shockAt = null, shockDir = null;
function updateShocks(dt) {
    shockT += dt;
    shocks.forEach(function (ring, i) {
        const k = (shockT - i * 0.12) / 0.7;
        if (!shockAt || k < 0 || k > 1) { show(ring, false); return; }
        const uv = perp(shockDir), R = 0.1 + 2.4 * (1 - Math.pow(1 - k, 3)), c = [shockAt[0] + shockDir[0] * 0.5 * k, shockAt[1] + shockDir[1] * 0.5 * k, shockAt[2] + shockDir[2] * 0.5 * k];
        for (let j = 0; j <= RING_SEG; j++) {
            const ph = (j / RING_SEG) * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
            RP[j * 3] = c[0] + (uv[0][0] * cs + uv[1][0] * sn) * R;
            RP[j * 3 + 1] = c[1] + (uv[0][1] * cs + uv[1][1] * sn) * R;
            RP[j * 3 + 2] = c[2] + (uv[0][2] * cs + uv[1][2] * sn) * R;
        }
        show(ring, true);
        writeTube(ring, RP, RING_SEG + 1, function () { return 0.03 * (1 - k) + 0.002; });
    });
}

// Pulses: glowing circles that ripple out of your hands, slow beats while charging, fast while firing.
const pulses = [];
for (let i = 0; i < 9; i++) { const t = await makeGlowTube('Hand Pulse ' + (i + 1), RING_SEG, 6, false); show(t, false); pulses.push({ tube: t, on: false }); }
function spawnPulse(center, dir, R0, R1, drift, life) {
    let p = null;
    for (let i = 0; i < pulses.length; i++) if (!pulses[i].on) { p = pulses[i]; break; }
    if (!p) return;
    Object.assign(p, { on: true, t: 0, life: life, c: center.slice(), dir: norm(dir), R0: R0, R1: R1, drift: drift });
}
function updatePulses(dt) {
    pulses.forEach(function (p) {
        if (!p.on) return;
        p.t += dt;
        const k = p.t / p.life;
        if (k >= 1) { p.on = false; show(p.tube, false); return; }
        const e = 1 - Math.pow(1 - k, 2), R = p.R0 + (p.R1 - p.R0) * e, uv = perp(p.dir);
        const c = [p.c[0] + p.dir[0] * p.drift * e, p.c[1] + p.dir[1] * p.drift * e, p.c[2] + p.dir[2] * p.drift * e];
        for (let j = 0; j <= RING_SEG; j++) {
            const ph = (j / RING_SEG) * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
            RP[j * 3] = c[0] + (uv[0][0] * cs + uv[1][0] * sn) * R;
            RP[j * 3 + 1] = c[1] + (uv[0][1] * cs + uv[1][1] * sn) * R;
            RP[j * 3 + 2] = c[2] + (uv[0][2] * cs + uv[1][2] * sn) * R;
        }
        show(p.tube, true);
        writeTube(p.tube, RP, RING_SEG + 1, function () { return (0.007 + 0.012 * (p.R1 > 1 ? 1 : 0)) * (1 - k) + 0.0008; });
    });
}

// ---- Sound ---------------------------------------------------------------------------------------

[SFX.gather, SFX.riser, SFX.hold, SFX.blast, SFX.beam, SFX.end].concat(SFX.steps).forEach(function (id) {
    try { scene.preload(id, { type: 'audio' }); } catch (err) {}
});
// One silent speaker per voice, so stopping one sound never cuts another.
async function speaker(name) {
    return scene.createEntity(createSphere(0.002).material(Material.occlusion()).name(name)
        .shadow({ directional: false, grounding: false }).anchor(Anchor.position(0, 0, 0)));
}
const voices = { gather: await speaker('Sound Gather'), charge: await speaker('Sound Charge'), beam: await speaker('Sound Beam'),
                 fx: await speaker('Sound Blast'), chime: await speaker('Sound Chime') };
const playing = {};
function play(voice, id, opts) {
    playing[voice] = id;
    voices[voice].playAudio(id, opts).catch(function (err) { console.log('Sound ' + voice + ': ' + (err && err.message)); });
}
function stop(voice) {
    if (!playing[voice]) return;
    playing[voice] = null;
    voices[voice].stopAudio().catch(function () {});
}
function loopOn(voice, id, gain) { if (playing[voice] !== id) { stop(voice); play(voice, id, { loops: true, gain: gain, inputMode: 'spatial' }); } }
function placeVoices(p) {
    if (!p) return;
    ['gather', 'charge', 'beam', 'chime'].forEach(function (k) { voices[k].worldPosition = Vector3(p[0], p[1], p[2]); });
}

// ---- Dimming your surroundings (Apple Vision Pro) ------------------------------------------------

let dimNow = 0, dimTimer = 0;      // the room starts as it is
function updateDim(dt, want) {
    dimTimer -= dt;
    if (want === dimNow || dimTimer > 0) return;
    // Darker one step at a time, slowly; lighter again a little faster.
    dimNow = dimNow < 0 ? want : dimNow + (want > dimNow ? 1 : -1);
    dimTimer = want > dimNow ? 0.7 : 0.2;
    try { scene.triggerCustomEvent(DIM_EVENTS[dimNow]); } catch (err) { console.log('Dim: ' + err); }
}

// ---- The move ----------------------------------------------------------------------------------

let state = 'ready', hold = 0, charge = 0, pushTime = 0, beamTime = 0, lost = 0, doneTime = 0, time = 0;
const RING_NUDGE = 0;   // metres to the right (as you look at it) to centre the ring on the word
let uiAnchor = null;   // the smoothed point the word, ring and prompt share
let rayAcc = 0, giantAcc = 0, burstAcc = 0, srcAt = null, wordR = 0.14, moteAcc = 0, pulseAcc = 0;
let emitting = false, lastSyl = 0, gatherAcc = 0, focusAcc = 0, speedAcc = 0, viewAcc = 0, spread = 1, lastHead = null;
// Body size: every pose is measured against the person, so the move works for a child as well as an adult.
// sizeS is eye height over an adult's 1.6 m (never above 1), hipFw how far forward their hands sit at the hip.
let sizeS = 1, hipFw = 0.2, away = 0, stepT = 0;
const PULL_TIMEOUT = 8;          // seconds to reach the hip pose before starting again
const AWAY_TIMEOUT = 3;          // seconds with the hands away from the hip, while charging, before starting again
function fail() {
    state = 'retry'; hold = 0; charge = 0; away = 0;
    play('fx', SFX.end, { gain: 0.7, inputMode: 'nonSpatial' });
}
const samples = [];              // stretches of beam, newest first: { p, v, age }
let aim = null;                  // smoothed direction the beam leaves the hands
const BP = new Float32Array((BEAM_SEG + 1) * 3), HP = new Float32Array((BEAM_SEG + 1) * 3);

function poses(L, R) {
    if (!L || !R) return null;
    const mid = mix(L, R, 0.5), m = local(mid), gap = dist(L, R), S = sizeS;
    return {
        mid: mid, m: m, gap: gap,
        forward: m.fw > 0.22 * S && m.up > -0.6 * S && m.up < 0.15 && gap < 0.18,
        hip: m.up < -0.3 * S && m.fw < 0.34 * S && Math.abs(m.rt) > 0.06 * S && gap < 0.26,
        hipLoose: m.up < -0.24 * S && m.fw < 0.4 * S && Math.abs(m.rt) > 0.04 * S && gap < 0.3,
        // Fire when the hands push clearly forward from where they were at the hip.
        thrust: m.fw > Math.min(0.4 * S, hipFw + 0.18 * S) && m.fw > hipFw + 0.12 * S && m.up > -0.55 * S && gap < 0.42,
        extended: m.fw > 0.2 * S && gap < 0.6
    };
}
function syllables(n) {
    setSyllables(n);
    if (n > lastSyl && n >= 1) play('chime', SFX.steps[n - 1], { gain: n === 5 ? 0.6 : 0.9, inputMode: 'spatial' });
    lastSyl = n;
}
function every(acc, rate, dt, fn) {
    acc += rate * dt;
    while (acc >= 1) { fn(); acc -= 1; }
    return acc;
}

// Everything is built: the loading screen goes and the guide takes over.
loading = false;
if (loader) { try { loader.representation.isEnabled = false; } catch (err) {} }

scene.on('render', function (e) {
    const dt = Math.min(e.deltaTime || 1 / 60, 0.05);
    time += dt;
    updateBody();
    if (!body.ok) return;

    let L, R;
    if (tracking) { L = palmOf('left'); R = palmOf('right'); }
    else { const d = demoPalms(time); L = d.left; R = d.right; }
    // Learn the person's size while they are between moves, so it holds steady during one.
    if (tracking && (state === 'ready' || state === 'done' || state === 'retry')) {
        const hh = body.p[1];
        if (hh > 0.8 && hh < 2.1) sizeS += (Math.max(0.6, Math.min(1, hh / 1.6)) - sizeS) * Math.min(1, dt * 1.5);
    }
    const ps = poses(L, R);
    const prev = state;

    if (state === 'ready' || state === 'done') {
        if (state === 'done') { doneTime += dt; }
        showStep(state); syllables(0); setProgress(0); charge = 0;
        hold = ps && ps.forward ? hold + dt : 0;
        if (hold > HOLD_POSE && (state === 'ready' || doneTime > 0.8)) { state = 'pull'; hold = 0; }
    } else if (state === 'retry') {
        // It didn't work: say so for a moment, then start again from KA.
        showStep('retry'); syllables(0); setProgress(0); charge = 0;
        if (stepT > 1.8) { state = 'ready'; hold = 0; }
    } else if (state === 'pull') {
        showStep('pull'); syllables(1); setProgress(0);
        hold = ps && ps.hip ? hold + dt : 0;
        if (hold > HOLD_POSE * 0.7) { state = 'charge'; hold = 0; away = 0; hipFw = ps.m.fw; }
        else if (stepT > PULL_TIMEOUT) fail();
    } else if (state === 'charge' || state === 'push') {
        if (ps && ps.hipLoose) { charge = Math.min(1, charge + dt / CHARGE_TIME); hipFw += (ps.m.fw - hipFw) * Math.min(1, dt * 4); away = 0; }
        else { away += dt; if (state === 'charge') charge = Math.max(0, charge - dt * 0.35); }
        if (state === 'charge' && away > AWAY_TIMEOUT) fail();
        if (charge >= 1 && state === 'charge') { state = 'push'; pushTime = 0; }
        if (state === 'push') {
            pushTime += dt;
            if (ps && ps.thrust) { state = 'fire'; beamTime = 0; lost = 0; emitting = true; aim = null; spread = 1; lastHead = null; }
            else if (pushTime > PUSH_WINDOW) fail();
        }
        if (state === 'charge' || state === 'push') {
            showStep(state === 'push' ? 'push' : 'charge');
            syllables(state === 'push' ? 4 : (charge >= 0.5 ? 3 : 2));
            setProgress(charge);
        }
    } else if (state === 'fire') {
        showStep('fire'); syllables(5); setProgress(Math.max(0, 1 - beamTime / BEAM_MAX));
        beamTime += dt;
        if (ps && ps.extended) lost = 0; else lost += dt;
        if (emitting && (lost > LOST_GRACE || beamTime > BEAM_MAX)) {
            emitting = false;
            stop('beam'); play('fx', SFX.end, { gain: 1.2, inputMode: 'nonSpatial' });
        }
        if (!emitting && samples.length === 0) { state = 'done'; doneTime = 0; hold = 0; }
    }

    stepT = state === prev ? stepT + dt : 0;

    // ---- Sound for each step ----
    const ballAt = ps ? ps.mid : null;
    placeVoices(ballAt);
    const gathering = state === 'pull' || state === 'charge' || state === 'push' || (state === 'ready' && hold > 0);
    if (gathering) loopOn('gather', SFX.gather, 0.4 + 0.6 * charge); else stop('gather');
    if (state === 'charge' && prev !== 'charge') play('charge', SFX.riser, { gain: 1.2, inputMode: 'spatial' });
    if (state === 'charge' && charge === 0 && playing.charge) stop('charge');
    if (state === 'push') loopOn('charge', SFX.hold, 1.2);
    if (state === 'fire' && prev !== 'fire') {
        stop('charge'); stop('gather');
        play('fx', SFX.blast, { gain: 2.0, inputMode: 'nonSpatial' });
        play('beam', SFX.beam, { loops: true, gain: 1.6, inputMode: 'spatial' });
    }
    if (state !== 'fire' && playing.beam) stop('beam');
    if ((state === 'ready' || state === 'done' || state === 'retry') && playing.charge) stop('charge');

    // ---- Darkness: a little while charging, then deeper and deeper while the wave fires ----
    let dimWant = 0;
    // Normal at first, a touch darker as the power builds, then slowly darker while it fires. Never black.
    // Normal until the gathering starts (KA), then a step darker with each stage, deepest while it fires.
    if (state === 'pull') dimWant = 1;
    if (state === 'charge') dimWant = 1 + Math.min(2, Math.floor(charge * 2.5));
    if (state === 'push') dimWant = 4;
    if (state === 'fire') dimWant = emitting ? Math.min(DIM_EVENTS.length - 1, 4 + Math.floor(beamTime / 1.5)) : 2;
    updateDim(dt, dimWant);

    // ---- Light gathering into your hands, and anime lines as the power builds ----
    const power = state === 'fire' ? 1 : (state === 'push' ? 1 : (state === 'charge' ? charge : (state === 'pull' ? 0.15 : 0)));
    const charging = state === 'charge' || state === 'push';
    // The ball grows big as it charges, easy to see even at your side, and swells again once full.
    const ballR = charging ? (0.03 + 0.17 * charge) * (1 + 0.1 * Math.sin(time * 34)) + (state === 'push' ? 0.03 + 0.015 * Math.sin(time * 19) : 0) : 0;
    if (gathering && ballAt) {
        gatherAcc = every(gatherAcc, 25 + 220 * power, dt, function () { spawnGather(ballAt, power); });
        // Anime lines: every one of them points into the ball, close in and further out.
        if (power > 0.12) focusAcc = every(focusAcc, 170 * (power - 0.12) + (state === 'push' ? 110 : 0), dt, function () { spawnFocus(ballAt, ballR + 0.08, ballR + 0.35 + 0.55 * power); });
        if (charging && charge > 0.2) giantAcc = every(giantAcc, 5 + 8 * charge + (state === 'push' ? 8 : 0), dt, function () { spawnRay(ballAt, ballR * 0.9, power, true); });
        if (charging && charge > 0.08) rayAcc = every(rayAcc, 50 + 150 * charge + (state === 'push' ? 130 : 0), dt, function () { spawnRay(ballAt, ballR * 0.9, power); });
        // KA: a gentle drift. ME, HA, ME, HAAA: each one brings more flecks, rushing in faster.
        const sylUp = Math.max(0, lastSyl - 1);
        moteBoost = 1 + 1.1 * sylUp;
        moteAcc = every(moteAcc, (90 + 220 * power) * (1 + 0.7 * sylUp), dt, function () { spawnMote(ballAt, true); });
        if (charging && charge > 0.05) pulseAcc = every(pulseAcc, 1.6 + 2.2 * charge + (state === 'push' ? 2 : 0), dt, function () {
            spawnPulse(ballAt, [body.p[0] - ballAt[0], body.p[1] - ballAt[1], body.p[2] - ballAt[2]], ballR + 0.02, ballR + 0.3 + 0.2 * charge, 0, 0.7);
        });
        if (power > 0.4) viewAcc = every(viewAcc, 70 * power + (state === 'push' ? 60 : 0), dt, function () { spawnFocus(ballAt, ballR + 0.4, ballR + 1.4); });
    }

    // ---- The charge ball and its rings, between your palms ----
    // Shake: the ball trembles as it fills up, and the wave rattles hard as it fires.
    const shakeAmp = state === 'fire' && emitting ? (0.012 + 0.04 * Math.exp(-beamTime * 2.5)) * spread
        : (charging ? 0.008 * charge * charge + (state === 'push' ? 0.006 : 0) : 0);
    const sv = [rnd(-1, 1) * shakeAmp, rnd(-1, 1) * shakeAmp, rnd(-1, 1) * shakeAmp];
    let callAt = null, callLift = 0;
    // In front of you, just under eye level. The words, ring and prompt shake together: a tremble that
    // grows as you charge, a hard rattle at the push, and a jolt as the wave fires.
    const uiAmp = charging ? 0.0015 + 0.005 * charge * charge + (state === 'push' ? 0.005 : 0)
        : (state === 'fire' && emitting ? 0.002 + 0.008 * Math.exp(-beamTime * 2) : 0);
    const cfT = world(1.0, 0, 0.06);
    uiAnchor = uiAnchor ? mix(uiAnchor, cfT, 1 - Math.exp(-dt * 7)) : cfT;
    const cf0 = uiAnchor;
    const callFront = [cf0[0] + rnd(-1, 1) * uiAmp, cf0[1] + rnd(-1, 1) * uiAmp, cf0[2] + rnd(-1, 1) * uiAmp];
    if (charging && ballAt && charge > 0.01) {
        const r = ballR;
        const bc = [ballAt[0] + sv[0], ballAt[1] + sv[1], ballAt[2] + sv[2]];
        show(ball, true); writeBall(ball, bc, r, time);
        rings.forEach(function (o) { show(o, true); });
        writeRings(bc, r * 1.5, time, 0.004 + 0.009 * charge);
        glow.worldPosition = Vector3(ballAt[0], ballAt[1], ballAt[2]);
        glow.representation.light.intensity = 1500 + 14000 * charge;
    }
    if ((state === 'pull' || charging || state === 'fire') && (ps || state === 'fire')) callAt = callFront;
    placeCallout(callAt, callLift);
    // The charge ring round the big words: empty at KA, fills as you charge, full and pulsing at the push,
    // then drains while the wave fires, so you can always see how much is left.
    // Only once the charge has started: nothing round the words before that. While charging it rings the
    // big word; once the wave fires it moves round your hands and drains to show how much beam is left.
    let meterP = -1, mcAt = null;
    const word = CALL[lastSyl] || 'KA!';
    wordR += (Math.max(0.14, word.length * 120 * 0.6 / 1360 / 2 + 0.05) - wordR) * Math.min(1, dt * 8);
    setBar(charging && callAt ? charge : -1);   // the bar in the word panel replaces the ring
    if (meterP >= 0 && mcAt) {
        const wantR = mcAt === srcAt ? 0.13 + 0.04 * spread : wordR;
        meterR += (wantR - meterR) * Math.min(1, dt * 8);
        const onWord = mcAt !== srcAt;
        let mc = mcAt;
        if (onWord) {
            // Exactly the point the word panel is placed at, so the two always share a centre.
            const ax = faceAxes(mcAt, true);
            mc = [mcAt[0] + ax[1][0] * RING_NUDGE, mcAt[1] + 0.004, mcAt[2] + ax[1][2] * RING_NUDGE];
        }
        show(track, false);   // just the filling arc: no faint full circle behind it
        if (meterP > 0.01) writeMeter(mc, meterR, meterP, state === 'push', time, onWord); else { show(meter, false); show(meterGlow, false); }
    } else { show(meter, false); show(meterGlow, false); show(track, false); }
    try { scene.setVariable('ringPulse', state === 'push' ? 1 : (charging ? 0.3 * charge : 0)); } catch (err) {}
    placePrompt(callAt ? callFront : null, 0.07);

    // ---- The beam: each frame a new stretch leaves your hands along your aim and flies straight on.
    // Older stretches keep the direction they left with, so moving your hands bends the beam.
    if (state === 'fire') {
        if (ps) {
            // Aim from your chest out through your hands: the wave leaves below your line of sight, so you
            // see it stream out of your hands instead of hiding behind them.
            const chest = [body.p[0], body.p[1] - 0.32, body.p[2]];
            const w0 = norm([ps.mid[0] - chest[0], ps.mid[1] - chest[1], ps.mid[2] - chest[2]]), hl = Math.hypot(w0[0], w0[2]);
            // Up and down follows your hands; side to side leans 60% toward straight ahead, so the wave goes
            // out the middle even when your hands sit a little off to one side.
            const straight = norm([body.f[0] * hl, w0[1], body.f[2] * hl]);
            const want = norm(mix(w0, straight, 0.6));
            // It always fires dead ahead (the hands are often still on their way over from the hip at that
            // moment), then swings round slowly after your hands, heavy like the anime.
            aim = aim ? norm(mix(aim, want, 1 - Math.exp(-dt * 2.2))) : straight;
            // Spread your hands a little and the wave gets bigger, up to a limit.
            const big = 1 + 1.3 * Math.max(0, Math.min(1, (ps.gap - 0.1) / 0.25));
            spread += (big - spread) * (1 - Math.exp(-dt * 5));
        }
        if (prev !== 'fire' && ps && aim) {
            // The moment it fires: a shockwave, a burst of focus lines and speed lines.
            shockT = 0; shockAt = ps.mid.slice(); shockDir = aim.slice();
            for (let i = 0; i < 70; i++) spawnRay(ps.mid, 0.06, 1);
            for (let i = 0; i < 4; i++) spawnRay(ps.mid, 0.06, 1, true);
            for (let i = 0; i < 120; i++) spawnBurst(ps.mid, aim, 1.6);
            for (let i = 0; i < 130; i++) spawnSpeed(ps.mid, aim);
        }
        // Between both palms and a little in front of them, so it comes from the two hands together.
        const from = ps && aim ? [ps.mid[0] + aim[0] * 0.07, ps.mid[1] + aim[1] * 0.07, ps.mid[2] + aim[2] * 0.07]
                               : (samples.length ? samples[0].p : null);
        srcAt = emitting ? from : null;
        if (emitting && from && aim) {
            const start = [from[0] + aim[0] * 0.05, from[1] + aim[1] * 0.05, from[2] + aim[2] * 0.05];
            samples.unshift({ p: start, v: [aim[0] * BEAM_SPEED, aim[1] * BEAM_SPEED, aim[2] * BEAM_SPEED], age: 0 });
            speedAcc = every(speedAcc, 340, dt, function () { spawnSpeed(from, aim); });
            // HA: the energy is pushed out, so every line and spark now flies outward from the hands.
            burstAcc = every(burstAcc, 170 + 300 * Math.exp(-beamTime * 2), dt, function () { spawnBurst(from, aim, 1); });
            giantAcc = every(giantAcc, 8 + 12 * Math.exp(-beamTime * 1.5), dt, function () { spawnRay(from, 0.06, 1, true); });
            rayAcc = every(rayAcc, 110 + 190 * Math.exp(-beamTime * 2), dt, function () { spawnRay(from, 0.06, 1); });
            moteAcc = every(moteAcc, 180, dt, function () { spawnMote(from, false, aim); });
            // HA: rings blast out along the wave, widening and travelling far out into the room.
            pulseAcc = every(pulseAcc, 3.5, dt, function () { spawnPulse(from, aim, 0.12, 3.2 + 1.2 * spread, 1.8, 1.2); });
        }
        for (let i = samples.length - 1; i >= 0; i--) {
            const s = samples[i];
            s.age += dt; s.p[0] += s.v[0] * dt; s.p[1] += s.v[1] * dt; s.p[2] += s.v[2] * dt;
            if (s.age > BEAM_LIFE) samples.splice(i, 1);
        }
        if (samples.length > BEAM_SEG) samples.length = BEAM_SEG;
        let n = 0;
        if (emitting && from) { BP[0] = from[0]; BP[1] = from[1]; BP[2] = from[2]; n = 1; }
        for (let i = 0; i < samples.length && n <= BEAM_SEG; i++, n++) {
            BP[n * 3] = samples[i].p[0]; BP[n * 3 + 1] = samples[i].p[1]; BP[n * 3 + 2] = samples[i].p[2];
        }
        for (let j = 1; j < n; j++) {
            const k = Math.min(1, j / 3);
            BP[j * 3] += (sv[0] + rnd(-0.5, 0.5) * shakeAmp) * k;
            BP[j * 3 + 1] += (sv[1] + rnd(-0.5, 0.5) * shakeAmp) * k;
            BP[j * 3 + 2] += (sv[2] + rnd(-0.5, 0.5) * shakeAmp) * k;
        }
        if (n >= 2) {
            const fade = emitting ? Math.min(1, beamTime * 5) : Math.max(0, 1 - (samples.length ? samples[samples.length - 1].age : 1));
            const punch = 1 + 0.9 * Math.exp(-beamTime * 3.5);      // fat on release, then settles
            const thick = function (j) {
                return fade * punch * spread * (0.06 + 0.13 * Math.min(1, j / 6)) * (1 + 0.14 * Math.sin(time * 42 - j * 0.7));
            };
            show(beamCore, true); writeTube(beamCore, BP, n, thick);
            // Two strands of blue energy twisting round the core.
            helices.forEach(function (h, hi) {
                for (let j = 0; j < n; j++) {
                    const outer = hi >= 2, i = j * 3;
                    const ph = outer ? -j * 0.32 + time * 11 + hi * Math.PI : j * 0.5 - time * 16 + hi * Math.PI, R = thick(j) * (outer ? 2.3 : 1.6) + 0.008;
                    HP[i] = BP[i] + (beamCore.N[i] * Math.cos(ph) + beamCore.B[i] * Math.sin(ph)) * R;
                    HP[i + 1] = BP[i + 1] + (beamCore.N[i + 1] * Math.cos(ph) + beamCore.B[i + 1] * Math.sin(ph)) * R;
                    HP[i + 2] = BP[i + 2] + (beamCore.N[i + 2] * Math.cos(ph) + beamCore.B[i + 2] * Math.sin(ph)) * R;
                }
                // Lit stretches race outward along each strand, with nothing between them.
                const sd = hi * 1.618 + 0.7;
                show(h, true); writeTube(h, HP, n, function (j) { return thick(j) * (hi >= 2 ? 0.16 : 0.25) * cut(j, time, sd, 2.4, 0.045, -0.1); });
            });
            // Wisps: thin, mostly-gone strands wrapping wide round the beam, for extra sparkle.
            wisps.forEach(function (w, wi) {
                const sd = wi * 2.3 + 1.1, dirn = wi % 2 ? -1 : 1;
                for (let j = 0; j < n; j++) {
                    const i = j * 3, ph = dirn * (j * (0.1 + 0.04 * wi) - time * (5 + wi)) + wi * 1.26;
                    const R = thick(j) * (2.8 + 0.5 * wi + 0.4 * Math.sin(j * 0.17 + time * 3 + wi)) + 0.03;
                    HP[i] = BP[i] + (beamCore.N[i] * Math.cos(ph) + beamCore.B[i] * Math.sin(ph)) * R;
                    HP[i + 1] = BP[i + 1] + (beamCore.N[i + 1] * Math.cos(ph) + beamCore.B[i + 1] * Math.sin(ph)) * R;
                    HP[i + 2] = BP[i + 2] + (beamCore.N[i + 2] * Math.cos(ph) + beamCore.B[i + 2] * Math.sin(ph)) * R;
                }
                show(w, true);
                writeTube(w, HP, n, function (j) { return (0.004 + 0.004 * (wi % 2)) * fade * spread * Math.min(1, j / 4) * cut(j, time, sd, 1.7 + 0.3 * wi, 0.03, 0.3); });
            });
            // The source: a bright ball between your palms, fed by a curling stream from each hand.
            if (emitting && ps && L && R) {
                const sr = (0.06 + 0.03 * Math.sin(time * 37)) * fade * punch * (0.7 + 0.3 * spread);
                show(source, true); writeBall(source, from, sr, time);
                [L, R].forEach(function (palm, si) {
                    const st = streams[si], side = perp(aim)[0];
                    for (let j = 0; j <= STREAM_SEG; j++) {
                        const u = j / STREAM_SEG, curl = Math.sin(u * Math.PI) * 0.025 * Math.sin(time * 21 + si * 3);
                        SP2[j * 3] = palm[0] + (from[0] - palm[0]) * u + side[0] * curl;
                        SP2[j * 3 + 1] = palm[1] + (from[1] - palm[1]) * u + side[1] * curl;
                        SP2[j * 3 + 2] = palm[2] + (from[2] - palm[2]) * u + side[2] * curl;
                    }
                    show(st, true);
                    writeTube(st, SP2, STREAM_SEG + 1, function (j) { return (0.006 + 0.012 * (j / STREAM_SEG)) * fade * (0.8 + 0.2 * Math.sin(time * 40 + j)); });
                });
            } else { show(source, false); streams.forEach(function (o) { show(o, false); }); }
            // Ripples of distortion running down the beam.
            rings.forEach(function (ring, i) {
                const f = (time * 1.4 + i / rings.length) % 1, j = Math.floor(f * (n - 1));
                const T = norm([beamCore.T[j * 3], beamCore.T[j * 3 + 1], beamCore.T[j * 3 + 2]]), uv = perp(T), R = thick(j) * (1.8 + 0.9 * f) + 0.02;
                for (let k = 0; k <= RING_SEG; k++) {
                    const ph = (k / RING_SEG) * TAU, cs = Math.cos(ph), sn = Math.sin(ph);
                    RP[k * 3] = BP[j * 3] + (uv[0][0] * cs + uv[1][0] * sn) * R;
                    RP[k * 3 + 1] = BP[j * 3 + 1] + (uv[0][1] * cs + uv[1][1] * sn) * R;
                    RP[k * 3 + 2] = BP[j * 3 + 2] + (uv[0][2] * cs + uv[1][2] * sn) * R;
                }
                show(ring, true); writeTube(ring, RP, RING_SEG + 1, function () { return 0.02 * fade * (1 - f) + 0.003; });
            });
            // The head of the wave: a big ball with its rings, at the front.
            const head = [BP[(n - 1) * 3], BP[(n - 1) * 3 + 1], BP[(n - 1) * 3 + 2]], hr = Math.min(0.32 * fade * punch * (0.6 + 0.4 * spread), thick(n - 1) * 1.5);
            // No ball at the far tip of the wave: out there it only reads as a stray dot in the distance.
            show(ball, false); lastHead = head;
            glow.worldPosition = Vector3(BP[3], BP[4], BP[5]);
            glow.representation.light.intensity = 16000 * fade;
        } else {
            [beamCore, ball, source].concat(helices, rings, wisps, streams).forEach(function (o) { show(o, false); });
            glow.representation.light.intensity = 0;
        }
    } else {
        [beamCore, source].concat(helices, wisps, streams).forEach(function (o) { show(o, false); });
        samples.length = 0;
    }
    if (!(charging && ballAt && charge > 0.01) && state !== 'fire') {
        show(ball, false); rings.forEach(function (o) { show(o, false); });
        glow.representation.light.intensity = 0;
    }

    updateStreaks(dt, ballAt);
    updateMotes(dt, ballAt);
    updateShocks(dt);
    updatePulses(dt);
    updateGuide(dt);
});
