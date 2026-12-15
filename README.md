# Kamehameha for Apple Vision Pro

Put your wrists together, pull back to your hip, charge, and push. An energy beam fires out of your real hands, and when you move them around, the beam moves with you.

It's a mixed reality experience for visionOS, controlled entirely by hand tracking, with no controllers or buttons.

**Built with [Scenery](https://scenery.app)**, a tool for creating XR experiences, and Claude.

![Two hands pushed forward with wrists together, firing a bright cyan energy beam on Apple Vision Pro, with HAAAA! floating above](media/kamehameha.gif)

**[Download the full clip with sound](https://github.com/digital4ddict/kamehameha-vision-pro/raw/main/media/kamehameha-demo.mp4)** (MP4, 18 seconds, recorded on Apple Vision Pro) or **[watch how I made it](https://www.instagram.com/reel/Dg43J2_Iv1o/)** (Instagram, 1 minute)

## Try it on your Vision Pro

**[Open it in Scenery](https://scnry.app/VVH0V6C8H8b)** on your headset and pick **Kamehameha Wave** from the menu. There's nothing to set up. You only need the free [Scenery app](https://apps.apple.com/app/id6472496817).

The link may tell you to open it on an iPhone or iPad. Please ignore that, as this only works on Apple Vision Pro.

## How to do a Kamehameha

Your hands control everything. A short guide and the words appear in front of you as you go, so you always know what comes next.

| | Do this | What happens |
| --- | --- | --- |
| **Start** | Put both hands out in front, wrists together | **KA!** appears and light starts streaming into your hands |
| **Charge** | Pull both hands back to one hip, cupped as if holding a ball, and hold for about 4 seconds | **ME! HA! ME!** The ball of energy grows, the charge bar fills and the room around you gets darker |
| **Release** | Push both hands forward | **HAAAA!** The beam fires out of your hands |
| **Aim** | Move your hands around while it fires | The beam moves with them, and bends if you swing it |

Spread your hands a little for a bigger wave, or drop them to stop. If you take too long to reach your hip, or hold a full charge for too long, it resets to the start.

It tracks your hands, not your voice, so shouting is optional. It is encouraged, though.

## How it was made

**[Watch the 1-minute video](https://www.instagram.com/reel/Dg43J2_Iv1o/)**, where I explain how I connected Claude to Scenery and walk through each move.

I vibe coded this in a Sunday afternoon, using Claude connected to the Scenery MCP beta. It's a single script with no external libraries. I'm a creative technologist learning in public, and this is my first open-source project, so feedback is welcome. [Open an issue](https://github.com/digital4ddict/kamehameha-vision-pro/issues) or message me using the links at the bottom.

### How it works

If you work in XR, spatial computing or gesture design, these are the parts you might want to borrow.

**Reading your hands.** Each palm is the average position of the wrist and the index, middle and little finger knuckles. The script measures how far forward, how low and how far apart your hands are, relative to your head. That tells it which step you're on. It also scales to your height, so shorter people can do it too.

**Bending the beam.** Every frame, a new piece of beam leaves your hands in the direction you're aiming and keeps going that way. Older pieces don't turn, so moving your hands curves the line.

**Drawing the light and particle effects.** The ball, beam and strands are meshes built in code and rewritten every frame, with no 3D models. The particle effects are made the same way: up to 1,400 streaks, which are flat ribbons that always face you, and up to 900 small glowing dots. They stream into your hands as you charge and burst out when you fire. A custom shader lights up the rings, and bloom adds the glow.

**Darkening the room.** This effect is built into Scenery. The script only tells Scenery when to go darker.

## What's included

| File | What it is |
| --- | --- |
| `kamehameha.js` | The full experience in one Scenery script |
| Particle effects (inside `kamehameha.js`) | [Streaks](kamehameha.js#L644) that gather into your hands, a [burst](kamehameha.js#L731) of sparks when you fire, and [glowing dots](kamehameha.js#L741) that fill the room |
| `shaders/ring_glow.metal` | The glow on the charge ring and the rings that pulse out of your hands |
| `sfx/` | 11 sounds: gather, charge, hold, blast, beam, beam end and 5 chimes |
| `sfx_gen.py` | Generates those sounds in plain Python, with nothing to install |
| `media/` | The demo clip and GIF |

## Build your own

If you only want to play it, use the [Scenery link](https://scnry.app/VVH0V6C8H8b). This section is for making your own version.

The script won't run straight from the download. It refers to materials, sounds and events inside a Scenery project, so you'll need to create your own and paste in their IDs. They're grouped at the top of `kamehameha.js`, under **Set these up first**.

You'll need:

- [Scenery](https://scenery.app). Scripting and custom materials may need a paid plan, so check [their FAQ](https://scenery.app/faq) first.
- An Apple Vision Pro. The experience depends on the headset's hand tracking. It doesn't work on iPhone, and it doesn't work properly on Mac.

### 1. Create four materials

| In the script | What it should look like |
| --- | --- |
| `CORE_MAT` | Near-white, glowing |
| `ENERGY_MAT` | Electric blue, glowing |
| `BEAM_CORE_MAT` | Pale electric blue, glowing |
| `RING_MAT` | Electric blue with bright bands running round it, for the charge ring and the rings that pulse out of your hands |

`RING_MAT` uses a custom shader:

1. Create a custom shader material in Scenery and paste in [`shaders/ring_glow.metal`](shaders/ring_glow.metal).
2. Set lighting to unlit, blending to additive, and turn tone mapping off.
3. Add two float parameters in this order: `glow` (default 1.2, range 0 to 4) and `pulse` (default 0, range 0 to 1). The script controls `pulse`, so the charge ring burns hotter when you're ready to fire.

If you'd rather skip the shader, use the same ID as `ENERGY_MAT` and the rings will be plain blue.

### 2. Add the sounds

Upload the files in `sfx/` to your Scenery asset library and paste their IDs into `SFX`. Each line in the script names the file it needs.

The charge sound lasts 2.4 seconds and the charge takes 3.6, so there's a short gap near the end. To close it, set `CHARGE_TIME` to 2.4 or make the sound longer in `sfx_gen.py`.

### 3. Darken the room (optional)

Create seven custom events, each with a [Set Surroundings Effect](https://scenery.app/docs/editor/actions/experience.html) action. Set the first to 0% (normal) and the last to 85%, with the others stepping up in between. Then paste their IDs into `DIM_EVENTS`.

If you skip this step, the room stays at its normal brightness.

### 4. Add the script

Add a **Run Script** action to an event that runs once, when the experience starts, and paste in `kamehameha.js`. Don't attach it to a render event, because the script starts its own frame loop. [Scenery's scripting guide](https://scenery.app/docs/scripting/guide/getting-started.html) covers the basics.

### Settings to experiment with

| Setting | Default | What it controls |
| --- | --- | --- |
| `CHARGE_TIME` | 3.6 s | How long the charge takes |
| `PUSH_WINDOW` | 6 s | How long you can hold a full charge |
| `BEAM_SPEED` | 22 m/s | How fast the beam travels |
| `BEAM_LIFE` | 1.1 s | How long the beam gets (about 24 m) |
| `BEAM_MAX` | 8 s | The longest it can fire |
| `setBloom` | Strength 3.2 | How much everything glows |

## Credits

- [Scenery](https://scenery.app) by Amped Labs: the platform this is built in and runs on, including its scripting, hand tracking and the MCP beta
- [Claude](https://claude.ai) by Anthropic: wrote the code with me

## Licence

The code, shaders and sounds are available under the [MIT Licence](LICENSE).

This is an unofficial fan project. Dragon Ball and the Kamehameha belong to their respective owners, who are not affiliated with this project and have not endorsed it. The licence does not cover the name.

## Contact

Made by Digital Addict. If you get it running or build something with it, I'd love to see it: [@digital4ddict](https://x.com/digital4ddict) on X or [@digitaladdict](https://instagram.com/digitaladdict) on Instagram.
