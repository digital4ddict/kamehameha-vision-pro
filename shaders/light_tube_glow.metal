// Light Tube Glow, from Dance Spirits (the other experiment in the same Scenery experience).
// Not used by the Kamehameha. "Floor Spirit" in the notes below is the old name for Dance Spirits.
//
// Scenery material settings: lighting unlit, blend additive, tone mapping off
// Parameters (in order):
//   glow   float  default 1    range 0..4
//   pulse  float  default 0    range 0..1
//   speed  float  default 2.2  range 0..5

// Light Tube Glow: the look of the Floor Spirit's tubes of light. The tubes themselves are
// built and moved by the Floor Spirit script, so this shader only paints them, which works
// the same on iPhone, Mac, Vision Pro and the web.
// A flowing //RAVE2SURVIVE acid gradient runs along each tube; hot bands travel and flare;
// whole stretches fade to nothing so you see straight through. Additive: black = invisible.
// uv.x runs along the tube, uv.y around it; uv1.x is the tube number, uv1.y = 1 on the halo.

float3 acid(int k) {
    if (k == 0) return float3(0.83, 1.0, 0.0);    // volt
    if (k == 1) return float3(0.91, 0.25, 0.72);  // flare
    if (k == 2) return float3(0.42, 0.17, 1.0);   // violet
    if (k == 3) return float3(0.16, 0.07, 0.96);  // crash blue
    if (k == 4) return float3(0.95, 0.95, 0.93);  // paper
    if (k == 6) return float3(0.16, 0.93, 0.73);  // mint
    return float3(1.0, 0.42, 0.0);                // hazard
}

// //RAVE2SURVIVE colourways, three colours each. The whole form moves through them in turn.
float3 colourway(int w, int slot) {
    int ways[15] = { 0, 2, 3,     // volt, violet, crash blue
                     1, 2, 5,     // flare, violet, hazard
                     6, 3, 0,     // mint, crash blue, volt
                     5, 1, 0,     // hazard, flare, volt
                     2, 6, 1 };   // violet, mint, flare
    return acid(ways[(w % 5) * 3 + slot]);
}

// Three colours only: volt green, violet, and paper white for the hot light.
float3 palette(float id, int slot) {
    int p = int(id + 0.5) % 3;
    int sets[9] = { 0, 2, 0,   2, 0, 2,   0, 4, 2 };
    return acid(sets[p * 3 + slot]);
}

// Pure neon at full saturation: hue 0..1 around the colour wheel.
float3 neon(float h) {
    float3 k = abs(fract(float3(h) + float3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0;
    float3 c = saturate(k);
    return c / max(max(c.x, c.y), max(c.z, 0.001));   // brightest channel always at full
}

float3 gradient3(float x, float3 a, float3 b, float3 c) {
    float f = fract(x) * 3.0;
    if (f < 1.0) return mix(a, b, smoothstep(0.0, 1.0, f));
    if (f < 2.0) return mix(b, c, smoothstep(0.0, 1.0, f - 1.0));
    return mix(c, a, smoothstep(0.0, 1.0, f - 2.0));
}

Surface surface(SurfaceContext context, Parameters parameters) {
    Surface surface;
    float t = context.time * parameters.speed;
    float id = context.uv1.x;
    bool halo = context.uv1.y > 0.5;
    float sd = id * 1.618 + 0.7;
    float u = context.uv.x;
    float v = context.uv.y;

    float flow = u * 2.0 - t * (0.12 + 0.03 * id) + sd + 0.12 * sin(v * 2.0 * M_PI_F + t);
    // The whole rainbow, cycling: each strand starts at its own hue, a gradient runs along it
    // and every colour rolls round the wheel over time.
    float wayPos = context.time / 7.0;              // a new colourway every seven seconds
    int w0 = int(floor(wayPos));
    float wf = smoothstep(0.75, 1.0, fract(wayPos)); // with a quick blend into the next
    float g = flow * 0.5 + id * 0.33;
    // Kaleidoscope: the full neon rainbow, each strand at its own hue, rolling round the wheel.
    // (The //RAVE2SURVIVE colourways above are kept for switching back: use the line below.)
    // float3 col = mix(gradient3(g, colourway(w0, 0), colourway(w0, 1), colourway(w0, 2)),
    //                  gradient3(g, colourway(w0 + 1, 0), colourway(w0 + 1, 1), colourway(w0 + 1, 2)), wf);
    float3 col = neon(flow * 0.5 + id * 0.17 + t * 0.06) + 0.0 * wf * g;

    // See-through gaps: lit stretches travel along the strand and the stretches between them
    // are fully clear, so parts of the light appear, vanish and reappear as the gradient flows.
    float wobble = noise(float3(cos(u * 2.0 * M_PI_F) * 1.6 + sd, sin(u * 2.0 * M_PI_F) * 1.6, t * 0.35));
    float gapWave = sin((u * (3.0 + fmod(id, 3.0)) - t * (0.35 + 0.05 * id) + sd) * 2.0 * M_PI_F + wobble * 3.0);
    // The gaps themselves are cut into the strands by the Floor Spirit script, so they show on
    // every device; here the light only flickers a little between them.
    float visible = mix(0.75, 1.0, smoothstep(-0.5, 0.5, gapWave));
    float streak = 0.25 + 0.75 * pow(0.5 + 0.5 * sin((u - t * (0.18 + 0.04 * id) + sd) * 2.0 * M_PI_F), 2.0);

    float band = pow(0.5 + 0.5 * sin((u * 2.0 + t * (0.25 + 0.05 * id) + sd) * 2.0 * M_PI_F), 12.0);
    float flare = 0.6 + 0.4 * sin(t * 1.7 + sd * 2.0);
    float sparks = pow(noise(float3(u * 22.0, v * 5.0, t * 1.4 + sd)), 7.0) * 3.0;
    float hot = band * flare * (1.0 + parameters.pulse * 2.5) + sparks;

    // Bright where the tube faces you, nothing at its edges: a beam, not a surface.
    float facing = saturate(abs(dot(normalize(context.normal), normalize(context.viewDirection))));
    float beat = 1.0 + 1.2 * parameters.pulse;

    // Every platform blends this as see-through, so the light is written as its pure colour
    // (no tone curve, which would wash it to grey) and opacity says how much of it shows:
    // 0 in the gaps and at the tube's edges, so there you simply see what is behind.
    if (halo) {
        surface.emissiveColor = saturate(col * parameters.glow);
        surface.opacity = saturate(pow(facing, 3.0) * 0.22 * visible * streak * beat);
        return surface;
    }
    float core = pow(facing, 0.7);   // thin strands: keep them solid across, fade only at the rim
    float3 hotCol = mix(col, float3(1.0), saturate(hot * 0.3));   // hot bands burn toward white
    // Driven past full brightness where the display allows it, so the colour burns.
    surface.emissiveColor = min(hotCol * parameters.glow * (1.6 + 0.8 * parameters.pulse), float3(3.0));
    surface.opacity = saturate((0.55 + 0.45 * core) * visible * (0.6 + 0.4 * streak) * (1.0 + hot * 0.6) * parameters.glow);
    return surface;
}
