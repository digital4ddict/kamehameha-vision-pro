// Acid Light Tubes, an earlier version of the Dance Spirits look (the other experiment in the same Scenery experience).
// Not used by the Kamehameha. "Floor Spirit" in the notes below is the old name for Dance Spirits.
//
// Scenery material settings: lighting unlit, blend additive, tone mapping on
// Parameters (in order):
//   glow   float  default 2.5  range 0..10
//   pulse  float  default 0    range 0..1
//   speed  float  default 1    range 0..5

// Tubes of light in the //RAVE2SURVIVE acid colours. Each one is a finely divided sphere
// folded into a glowing tube that runs along a closed curve: a ring, a trefoil knot, a
// five-petal flower, a twisted figure eight, a torus knot or a saddle. Each tube keeps
// morphing from one curve into another while it breathes, ripples and tumbles.
// The surface is a flowing gradient with hot bands that travel along the tube and flare.
// All tubes share this one material: the sphere's own radius (0.50, 0.51, 0.52 ...) tells
// the shader which tube it is, which picks its shapes, size, rhythm and colours.
// pulse (0 to 1) is driven by the Floor Spirit script on the beat.

float3 rotX(float3 v, float a) { float c = cos(a), s = sin(a); return float3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
float3 rotZ(float3 v, float a) { float c = cos(a), s = sin(a); return float3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }

float tubeIndex(float3 modelPos) { return floor((length(modelPos) - 0.5) * 100.0 + 0.5); }

// The closed curves, each about R across, centred on the origin.
float3 shapeCurve(int k, float a, float R) {
    if (k == 0) return float3(cos(a), 0.0, sin(a)) * R;                                              // ring
    if (k == 1) return float3(sin(a) + 2.0 * sin(2.0 * a), -0.8 * sin(3.0 * a), cos(a) - 2.0 * cos(2.0 * a)) * (R / 3.0); // trefoil knot
    if (k == 2) { float rr = R * (1.0 + 0.32 * cos(5.0 * a)); return float3(cos(a) * rr, 0.08 * R * sin(5.0 * a), sin(a) * rr); } // flower
    if (k == 3) return float3(sin(a) * R, 0.35 * R * cos(a), sin(a) * cos(a) * 1.4 * R);              // twisted figure eight
    if (k == 4) { float rr = R * (0.68 + 0.32 * cos(5.0 * a)); return float3(rr * cos(2.0 * a), 0.32 * R * sin(5.0 * a), rr * sin(2.0 * a)); } // torus knot
    return float3(cos(a) * R, 0.45 * R * sin(2.0 * a), sin(a) * R);                                   // saddle
}

float3 curveAt(float a, float id, float t, float beat) {
    float sd = id * 1.618 + 0.7;
    int kA = int(id) % 6;
    int kB = (int(id) * 2 + 3) % 6;
    float R = (0.12 + 0.05 * id) * (1.0 + 0.22 * sin(t * (0.41 + 0.07 * id) + sd) + 0.25 * beat);
    // Morph between the tube's two shapes, slowly, each tube on its own clock.
    float m = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(t * (0.16 + 0.03 * id) + sd * 2.3));
    float3 c = mix(shapeCurve(kA, a, R), shapeCurve(kB, a, R), m);
    // Living wobble along the curve.
    c += 0.035 * float3(perlinNoise(float3(cos(a) * 1.3 + sd, sin(a) * 1.3, t * 0.4)),
                        perlinNoise(float3(cos(a) * 1.3, sin(a) * 1.3 + sd, t * 0.5 + 3.0)),
                        perlinNoise(float3(cos(a) * 1.3 - sd, sin(a) * 1.3, t * 0.45 + 7.0)));
    return c;
}

Geometry geometry(GeometryContext context, Parameters parameters) {
    Geometry geometry;
    float t = context.time * parameters.speed;
    float beat = parameters.pulse;
    float3 mp = context.modelPosition;
    float id = tubeIndex(mp);
    float sd = id * 1.618 + 0.7;
    float3 d = normalize(mp);
    float a = atan2(d.z, d.x);
    float phi = asin(clamp(d.y, -1.0, 1.0)) * 2.0;

    float3 C = curveAt(a, id, t, beat);
    float e = 0.01;
    float3 T = normalize(curveAt(a + e, id, t, beat) - curveAt(a - e, id, t, beat));
    float3 up = abs(T.y) < 0.95 ? float3(0.0, 1.0, 0.0) : float3(1.0, 0.0, 0.0);
    float3 N = normalize(cross(T, up));
    float3 B = cross(N, T);

    float r = (0.016 + 0.01 * fract(sd * 3.7)) * (0.55 + 0.45 * sin(t * (0.8 + 0.1 * id) + sd * 2.1) + 0.9 * beat);
    r *= 1.0 + 0.9 * max(0.0, perlinNoise(float3(cos(a) * 2.0, sin(a) * 2.0 + sd, t * 0.7)));
    float flat = mix(0.25, 1.0, 0.5 + 0.5 * sin(t * 0.37 + sd * 3.3));

    float3 n = normalize(N * cos(phi) + B * sin(phi));
    float3 p = C + r * (N * cos(phi) + B * sin(phi) * flat);

    // Tumbling tilt, so the tubes cross through each other.
    float ax = sin(t * (0.21 + 0.04 * id) + sd) * 1.4;
    float az = sin(t * (0.17 + 0.03 * id) + sd * 1.7) * 1.1;
    p = rotZ(rotX(p, ax), az);
    n = rotZ(rotX(n, ax), az);

    geometry.modelOffset = p - mp;
    geometry.modelNormal = n;
    geometry.uvOffset = float2(a / (2.0 * M_PI_F) + 0.5, phi / (2.0 * M_PI_F) + 0.5) - context.uv;
    geometry.uv1Offset = float2(id, 0.0) - context.uv1;   // hand the tube's number to the surface
    return geometry;
}

// //RAVE2SURVIVE acid set: volt, flare, violet, crash blue, paper, hazard.
float3 acid(int k) {
    if (k == 0) return float3(0.83, 1.0, 0.0);    // volt
    if (k == 1) return float3(0.91, 0.25, 0.72);  // flare
    if (k == 2) return float3(0.42, 0.17, 1.0);   // violet
    if (k == 3) return float3(0.16, 0.07, 0.96);  // crash blue
    if (k == 4) return float3(0.95, 0.95, 0.93);  // paper
    return float3(1.0, 0.42, 0.0);                // hazard
}

float3 palette(float id, int slot) {
    int p = int(id) % 6;
    int sets[18] = { 0, 1, 2,   0, 4, 3,   1, 2, 0,   2, 3, 0,   0, 5, 1,   0, 2, 4 };
    return acid(sets[p * 3 + slot]);
}

float3 gradient3(float x, float3 a, float3 b, float3 c) {
    float f = fract(x) * 3.0;
    if (f < 1.0) return mix(a, b, smoothstep(0.0, 1.0, f));
    if (f < 2.0) return mix(b, c, smoothstep(0.0, 1.0, f - 1.0));
    return mix(c, a, smoothstep(0.0, 1.0, f - 2.0));
}

// Light, not objects: nothing is drawn solid. The colour only adds light, so black is fully
// see-through. Stretches of every tube fade out completely, the tube's own edges fade to
// nothing so it has no hard outline, and a wide faint halo tube (uv1.y = 1) glows around it.
Surface surface(SurfaceContext context, Parameters parameters) {
    Surface surface;
    float t = context.time * parameters.speed;
    float id = context.uv1.x;
    bool halo = context.uv1.y > 0.5;
    float sd = id * 1.618 + 0.7;
    float u = context.uv.x;
    float v = context.uv.y;

    // The gradient flows along the tube.
    float flow = u * 2.0 - t * (0.12 + 0.03 * id) + sd + 0.12 * sin(v * 2.0 * M_PI_F + t);
    float3 col = gradient3(flow, palette(id, 0), palette(id, 1), palette(id, 2));

    // See-through gaps: drifting stretches of the tube go fully dark (invisible).
    float gapNoise = noise(float3(cos(u * 2.0 * M_PI_F) * 1.6 + sd, sin(u * 2.0 * M_PI_F) * 1.6, t * 0.35));
    float visible = smoothstep(0.32, 0.6, gapNoise);
    // Tails: light fades in and out along the tube like a streak.
    float streak = 0.35 + 0.65 * pow(0.5 + 0.5 * sin((u * 1.0 - t * (0.18 + 0.04 * id) + sd) * 2.0 * M_PI_F), 2.0);

    // Hot bands travel along the tube and flare; sparks flicker on top.
    float band = pow(0.5 + 0.5 * sin((u * 2.0 + t * (0.25 + 0.05 * id) + sd) * 2.0 * M_PI_F), 12.0);
    float flare = 0.6 + 0.4 * sin(t * 1.7 + sd * 2.0);
    float sparks = pow(noise(float3(u * 22.0, v * 5.0, t * 1.4 + sd)), 7.0) * 4.0;
    float hot = band * flare * (1.0 + parameters.pulse * 2.5) + sparks;

    // Facing the viewer = bright core, edges fade to nothing: reads as a beam, not a surface.
    float facing = saturate(abs(dot(context.normal, context.viewDirection)));
    float beat = 1.0 + 1.2 * parameters.pulse;

    if (halo) {
        float soft = pow(facing, 3.0);
        surface.emissiveColor = col * soft * parameters.glow * 0.22 * visible * streak * beat;
        return surface;
    }
    float core = pow(facing, 1.6);
    float intensity = parameters.glow * core * (0.35 + hot * 2.5) * beat;
    surface.emissiveColor = (col * intensity + float3(hot * core * 0.7)) * visible * streak;
    return surface;
}
