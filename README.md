# KAMEHAMEHA for Apple Vision Pro

wrists together. pull back to your hip. charge. push.

a beam comes out of your hands, and when you move them around, the beam moves too.

![Two hands pushed forward with wrists together, firing a bright cyan energy beam on Apple Vision Pro, with HAAAA! floating above](media/kamehameha.gif)

**[grab the full clip with sound](https://github.com/digital4ddict/kamehameha-vision-pro/raw/main/media/kamehameha-demo.mp4)** (mp4, 18 seconds, recorded on my Vision Pro)

## try it on your Vision Pro

**[open it in Scenery](https://scnry.app/VVH0V6C8H8b)** on the headset, pick **Kamehameha Wave** from the menu, and go. nothing to set up, you just need the free [Scenery app](https://apps.apple.com/app/id6472496817).

if the page tells you to open it on an iPhone or iPad, ignore that. this one only works on Apple Vision Pro.

## how it got made

i vibe coded this on a sunday afternoon with Claude plugged into Scenery's MCP beta. no libraries, no repos, just one script. i'm learning this stuff in public, not a pro dev, so expect some weird bits in the code.

## how to do a kamehameha

your hands do everything. a little guide and the words pop up in front of you as you go, so you always know what's next.

| | do this | what happens |
| --- | --- | --- |
| **start it** | put both hands out in front, wrists together | **KA!** pops up and light starts streaming into your hands |
| **charge it** | pull both hands back to one hip, cupped like you're holding a ball, and hold for about 4 seconds | **ME! HA! ME!** the ball of energy grows, the charge bar fills up and the room around you gets darker |
| **let it go** | push both hands forward | **HAAAA!** the beam fires out of your hands |
| **aim it** | move your hands around while it fires | the beam moves around with them, and bends if you swing it |

spread your hands a little for a bigger wave. drop them to stop.

you don't have to shout, it's not listening. but you're very much invited to.

Too slow to reach your hip, or hold the full charge too long, and it resets to KA.

**Apple Vision Pro only.** [load it up on the headset](https://scnry.app/VVH0V6C8H8b) and it plays. it doesn't work on iPhone, and it doesn't work properly on Mac.

## what's in here

| File | What it is |
| --- | --- |
| `kamehameha.js` | the whole thing, one Scenery script |
| `sfx/` | 11 sounds: gather, charge, hold, blast, beam, beam end and 5 chimes |
| `media/` | the demo clip and GIF |
| `shaders/ring_glow.metal` | the glow on the rings that pulse out of your hands |
| `sfx_gen.py` | makes those sounds from scratch with plain Python, nothing to install |

## build your own

Just want to play it? Use the [Scenery link](https://scnry.app/VVH0V6C8H8b). This part is for making your own version.

It won't run straight from the download. The script points at materials, sounds and events that live inside a Scenery project, so you make your own and paste in their IDs. They're all grouped at the top of `kamehameha.js` under **Set these up first**.

You need:

- [Scenery](https://scenery.app). Scripting and custom materials may need a paid plan, so check [their FAQ](https://scenery.app/faq) first.
- an Apple Vision Pro. It's the only place this works, because it needs the headset's hand tracking.

### 1. Make four materials

| In the script | What it should look like |
| --- | --- |
| `CORE_MAT` | near-white, glowing |
| `ENERGY_MAT` | electric blue, glowing |
| `BEAM_CORE_MAT` | pale electric blue, glowing |
| `RING_MAT` | the pulses that ripple out of your hands |

`RING_MAT` is a custom shader. Make a custom shader material in Scenery, use the code in [`shaders/ring_glow.metal`](shaders/ring_glow.metal), and give it one float parameter called `pulse`, set to 0.

Heads up: that shader is a rebuild made to match the clip, not the exact one from my project, and it hasn't been tested on the headset yet. If it gives you trouble, use the same ID as `ENERGY_MAT` and the rings will just be plain blue.

### 2. Add the sounds

Upload the files in `sfx/` to your Scenery asset library and paste their IDs into `SFX`. Each line says which file it wants.

The charge sound is 2.4 seconds and the charge takes 3.6, so there's a short gap near the end. Set `CHARGE_TIME` to 2.4, or make the sound longer in `sfx_gen.py`.

### 3. Make the room go dark (optional)

The background gets darker as you charge. That effect is built into Scenery, not something the code draws. The script only tells Scenery when to go darker.

Make seven custom events, each with a [Set Surroundings Effect](https://scenery.app/docs/editor/actions/experience.html) action. The first is 0% (normal) and the last is 85%, with the others stepping up in between. Paste their IDs into `DIM_EVENTS`.

Skip this and your room just stays bright.

### 4. Add the script

Add a **Run Script** action to an event that runs once, when the experience starts, and paste in `kamehameha.js`. Don't put it on a render event, because the script starts its own frame loop. [Scenery's scripting guide](https://scenery.app/docs/scripting/guide/getting-started.html) covers the basics.

## things to mess with

| Setting | Now | What it does |
| --- | --- | --- |
| `CHARGE_TIME` | 3.6 s | how long the charge takes |
| `PUSH_WINDOW` | 6 s | how long you can hold a full charge |
| `BEAM_SPEED` | 22 m/s | how fast the beam travels |
| `BEAM_LIFE` | 1.1 s | how long the beam gets (about 24 m) |
| `BEAM_MAX` | 8 s | the longest it can fire |
| `setBloom` | strength 3.2 | how much everything glows |

## how it works

**Reading your hands.** Each palm is the average of the wrist and the index, middle and little finger knuckles. The script measures how far forward, how low and how far apart your hands are, compared to your head. That's how it knows which step you're on. It also scales to your height, so shorter people can do it too.

**The bend.** Every frame, a new piece of beam leaves your hands in the direction you're aiming and keeps going that way. Older pieces don't turn. Move your hands and the line curves.

**The light.** The ball, beam and strands are all meshes built in code and rewritten every frame. There are no 3D models. The streaks are flat ribbons that always face you, up to 1,400 at once, plus up to 900 tiny dots. Bloom does the rest.

## made with

- [Scenery](https://scenery.app) and its MCP beta
- Claude

## licence

[MIT](LICENSE) for the code and the sounds. Do what you want with them.

This is an unofficial fan project. Dragon Ball and the Kamehameha belong to their owners, and the licence doesn't cover the name. Not affiliated with or endorsed by them.

---

next: more hand experiments. wish me luck

if you get it running, hmu. [@digital4ddict](https://x.com/digital4ddict) on X, [@digitaladdict](https://instagram.com/digitaladdict) on IG
