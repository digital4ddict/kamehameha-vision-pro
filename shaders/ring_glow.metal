// Ring glow: the rings that pulse out of your hands while you charge and fire.
// Patches of white heat drift round an icy blue ring, with a few bright sparks racing through them.
//
// For a Scenery custom shader material. It needs one parameter:
//   pulse   float, default 0   extra heat, from 0 to 1. Leave it at 0 for the look in the demo clip.
//
// This is a rebuild made to match the demo clip, not the original from the Scenery project,
// and it hasn't been tested on a headset yet.

Surface surface(SurfaceContext context, Parameters parameters) {
    Surface surface;
    float time = context.time;
    float a = context.uv.x * 6.2831853;                  // uv.x runs once round the ring
    float pulse = saturate(parameters.pulse);

    // Every wave fits a whole number of times round the ring, so there is never a seam.
    float heat = 0.5 + 0.26 * sin(a * 2.0 + time * 1.7)
                     + 0.20 * sin(a * 3.0 - time * 2.3 + 1.3)
                     + 0.12 * sin(a * 7.0 + time * 4.1 + 2.6);
    heat = smoothstep(0.30, 0.80, heat);

    // Sparks: short bright arcs, one going each way.
    float spark = pow(0.5 + 0.5 * sin(a - time * 5.0), 40.0)
                + pow(0.5 + 0.5 * sin(a + time * 3.4 + 2.1), 60.0);

    // At full charge the whole ring beats.
    float beat = pulse * (0.45 + 0.25 * sin(time * 9.0));
    heat = saturate(heat + spark * 0.8 + beat);

    float3 ice = float3(0.36, 0.86, 1.0);
    float3 white = float3(1.0, 1.0, 1.0);
    surface.emissiveColor = mix(ice, white, heat) * (1.0 + 0.8 * heat + 0.6 * pulse);   // above 1 so bloom picks it up
    surface.opacity = 1.0;
    return surface;
}
