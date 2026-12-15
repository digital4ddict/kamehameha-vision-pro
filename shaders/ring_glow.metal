// Kamehameha Ring Glow: the charge ring round the big words and the rings that ripple out of your hands,
// painted as electric blue light. The rings themselves are built by kamehameha.js.
// Bright bands chase round each ring, sparks crackle, and it burns hotter on pulse (ready to fire).
// uv.x runs round the ring, and uv1.y = 1 on the soft halo.
// Additive: black is invisible, so the halo reads as glow round the solid line.
//
// Scenery material settings: lighting unlit, blend additive, tone mapping off
// Parameters (in order):
//   glow   float  default 1.2  range 0..4
//   pulse  float  default 0    range 0..1   the script drives this one

Surface surface(SurfaceContext context, Parameters parameters) {
    Surface surface;
    float t = context.time;
    float u = context.uv.x;
    bool halo = context.uv1.y > 0.5;
    float facing = saturate(abs(dot(normalize(context.normal), normalize(context.viewDirection))));

    float3 blue = float3(0.18, 0.72, 1.0);
    float3 ice = float3(0.85, 0.96, 1.0);
    // Three bright bands chasing clockwise, plus crackling sparks.
    float chase = pow(0.5 + 0.5 * sin((u * 3.0 - t * (1.4 + 1.2 * parameters.pulse)) * 2.0 * M_PI_F), 10.0);
    float spark = pow(noise(float3(u * 40.0, t * 3.0, 1.7)), 6.0) * 2.5;
    float hot = chase + spark + parameters.pulse * (0.6 + 0.4 * sin(t * 18.0));
    float3 col = mix(blue, ice, saturate(hot * 0.6));

    if (halo) {
        // Soft glow: brightest where it faces you, fading to nothing at its edges.
        float k = pow(facing, 2.0) * (0.22 + 0.25 * hot) * parameters.glow;
        surface.emissiveColor = blue * k;   // dim, so it reads as a soft edge even where drawn solid
        surface.opacity = saturate(k);
        return surface;
    }
    surface.emissiveColor = min(col * parameters.glow * (1.5 + hot), float3(3.0));
    surface.opacity = saturate((0.6 + 0.4 * pow(facing, 0.7)) * (0.85 + 0.4 * hot));
    return surface;
}
