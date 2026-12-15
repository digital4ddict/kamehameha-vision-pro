# Synthesises the Kamehameha Wave sound effects into sfx/*.wav, using only the Python standard library.
# Run: python3 sfx_gen.py
import math, os, random, struct, wave

SR = 44100
random.seed(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sfx")
os.makedirs(OUT, exist_ok=True)
TAU = math.pi * 2

def save(name, x, peak=0.89):
    m = max(1e-9, max(abs(v) for v in x))
    g = peak / m
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v * g)) * 32767)) for v in x))
    print(name, round(len(x) / SR, 2), "s")

def noise(n): return [random.uniform(-1, 1) for _ in range(n)]

def lowpass(x, cut):
    # cut: a number or a function of the sample index, in Hz.
    y, s = [], 0.0
    for i, v in enumerate(x):
        c = cut(i) if callable(cut) else cut
        a = 1 - math.exp(-TAU * c / SR)
        s += a * (v - s); y.append(s)
    return y

def highpass(x, cut):
    lp = lowpass(x, cut)
    return [a - b for a, b in zip(x, lp)]

def bandpass(x, lo, hi): return highpass(lowpass(x, hi), lo)

def osc(n, freq, shape="sine", phase=0.0):
    # freq: number or function of time in seconds. Saw is band-limited by a few harmonics.
    y, ph = [], phase
    for i in range(n):
        f = freq(i / SR) if callable(freq) else freq
        ph += TAU * f / SR
        if shape == "sine": y.append(math.sin(ph))
        else: y.append(sum(math.sin(ph * k) / k for k in range(1, 9)) * 0.6)
    return y

def env(n, fn): return [fn(i / SR) for i in range(n)]
def mul(*xs): return [math.prod(v) for v in zip(*xs)]
def add(*xs): return [sum(v) for v in zip(*xs)]
def scale(x, g): return [v * g for v in x]

def crackle(n, rate, decay=0.004):
    # Electric crackle: sparse sharp clicks of filtered noise.
    y = [0.0] * n
    t = 0
    while t < n:
        t += int(random.expovariate(rate(t / SR) if callable(rate) else rate) * SR) + 1
        amp, L = random.uniform(0.3, 1), int(SR * random.uniform(0.002, 0.012))
        for j in range(L):
            if t + j < n: y[t + j] += amp * random.uniform(-1, 1) * math.exp(-j / (SR * decay))
    return highpass(y, 1500)

def loopable(x, fade):
    # Crossfade the tail into the head so the sound loops without a click.
    f = int(fade * SR)
    body, tail = x[:-f], x[-f:]
    for i in range(f):
        k = i / f
        body[i] = body[i] * k + tail[i] * (1 - k)
    return body

def fadeio(x, a=0.01, b=0.05):
    n = len(x); A, B = int(a * SR), int(b * SR)
    return [v * min(1, i / max(1, A)) * min(1, (n - i) / max(1, B)) for i, v in enumerate(x)]

# 1 Gather: air rushing inward with a shimmer, looped while light flows into your hands.
n = int(4.6 * SR)
air = bandpass(noise(n), 300, 2400)
swell = env(n, lambda t: 0.6 + 0.4 * math.sin(t * TAU / 4.0 * 2) ** 2)
shimmer = add(*[scale(mul(osc(n, f), env(n, lambda t, p=p: 0.5 + 0.5 * math.sin(t * 5.1 + p))), 0.05)
                for f, p in ((1760, 0), (2217, 1.3), (2637, 2.6), (3520, 4.0))])
save("kame_gather_loop", loopable(add(mul(air, swell), shimmer), 0.6), 0.5)

# 2 Charge riser: a low hum that climbs, an energy whine, crackle that thickens. Matches the 2.2 s charge.
n = int(2.4 * SR)
hum = osc(n, lambda t: 48 + 40 * (t / 2.4) ** 1.4, "saw")
hum = lowpass(hum, lambda i: 300 + 1400 * (i / n))
whine = osc(n, lambda t: 300 + 1500 * (t / 2.4) ** 2)
rise = env(n, lambda t: (t / 2.4) ** 1.6)
roar = lowpass(noise(n), lambda i: 400 + 4000 * (i / n) ** 2)
x = add(scale(mul(hum, env(n, lambda t: 0.4 + 0.6 * t / 2.4)), 0.9),
        scale(mul(whine, rise), 0.25),
        scale(mul(roar, rise), 0.5),
        scale(crackle(n, lambda t: 8 + 90 * (t / 2.4) ** 2), 0.5))
save("kame_charge_riser", fadeio(x, 0.05, 0.02))

# 3 Charged hold: the hum at full power, pulsing, with steady crackle. Loops until you push.
n = int(2.6 * SR)
hum = lowpass(osc(n, 88, "saw"), 1700)
pulse = env(n, lambda t: 0.75 + 0.25 * math.sin(t * TAU * 5))
x = add(mul(hum, pulse), scale(osc(n, 1800), 0.12),
        scale(mul(lowpass(noise(n), 4400), pulse), 0.45), scale(crackle(n, 100), 0.5))
save("kame_charge_hold_loop", loopable(x, 0.4), 0.8)

# 4 Fire: a deep boom, a crack and a rush of air as the wave leaves your hands.
n = int(2.6 * SR)
boom = mul(osc(n, lambda t: 30 + 110 * math.exp(-t * 7)), env(n, lambda t: math.exp(-t * 1.8)))
crack = mul(highpass(noise(n), 900), env(n, lambda t: math.exp(-t * 26)))
rush = mul(lowpass(noise(n), lambda i: 6000 * math.exp(-i / SR * 1.4) + 300), env(n, lambda t: min(1, t * 30) * math.exp(-t * 1.3)))
x = add(scale(boom, 1.3), scale(crack, 0.7), scale(rush, 0.8))
save("kame_fire_blast", fadeio(x, 0.001, 0.3), 0.98)

# 5 Beam: a roaring torrent of energy with a sub drone and a high scream. Loops while it fires.
n = int(3.4 * SR)
torrent = lowpass(noise(n), 2600)
drone = lowpass(osc(n, 55, "saw"), 500)
scream = osc(n, lambda t: 1250 + 40 * math.sin(t * TAU * 6))
flutter = env(n, lambda t: 0.8 + 0.2 * math.sin(t * TAU * 11))
x = add(mul(torrent, flutter), scale(drone, 0.8), scale(scream, 0.08), scale(crackle(n, 60), 0.35))
save("kame_beam_loop", loopable(x, 0.5), 0.85)

# 6 Beam end: the energy breaks up and fades away.
n = int(1.8 * SR)
x = add(mul(lowpass(noise(n), lambda i: 3000 * math.exp(-i / SR * 2.2) + 150), env(n, lambda t: math.exp(-t * 2.4))),
        scale(mul(osc(n, lambda t: 220 * math.exp(-t * 1.6) + 40), env(n, lambda t: math.exp(-t * 2.8))), 0.5),
        scale(mul(crackle(n, 40), env(n, lambda t: math.exp(-t * 3))), 0.4))
save("kame_beam_end", fadeio(x, 0.02, 0.2), 0.7)

# 7 Step chimes: one bright ping for each syllable, climbing KA ME HA ME HA.
for k, f in enumerate((659.3, 784.0, 987.8, 1174.7, 1568.0)):
    n = int(0.9 * SR)
    x = add(mul(osc(n, f), env(n, lambda t: math.exp(-t * 5))),
            scale(mul(osc(n, f * 2.01), env(n, lambda t: math.exp(-t * 9))), 0.4),
            scale(mul(osc(n, f * 3.02), env(n, lambda t: math.exp(-t * 14))), 0.2))
    save("kame_step_%d" % (k + 1), fadeio(x, 0.002, 0.1), 0.6)
