"""Synthesises the victory-celebration sounds from nothing: no samples, no recordings, no chants, no voices of real people.

The moments come from the same beats.json files the animations use, so picture and sound cannot drift.
The building blocks (filters, mix bus, brass, timpani, crowds) are the ones scripts/entrance/sounds.py uses; the sounds are new.
Run from the repository root:  python3 scripts/celebration/sounds.py [no-players|suiii|king|one-hand|ibn-balad|knockout ...]   (needs numpy and ffmpeg)
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/sounds"
rng = np.random.default_rng(2026)
D = 293.66


def beats(name):
    return json.loads((ROOT / f"src/celebration/{name}/beats.json").read_text())


# ── Building blocks ────────────────────────────────────────────────────────────
def axis(seconds):
    return np.arange(int(seconds * SR)) / SR


def band(x, low=0.0, high=SR / 2, soft=0.35):
    """Zero-phase band filter with soft shoulders, in octaves."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    gain = np.ones_like(f)
    if low:
        gain *= 1 / (1 + (low / f) ** (2 / soft))
    if high < SR / 2:
        gain *= 1 / (1 + (f / high) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


def formants(x, peaks):
    """Mouth or bell shape: a few resonances [(Hz, width, gain)]."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    gain = sum(g / np.sqrt(1 + ((f - hz) / (width / 2)) ** 2) for hz, width, g in peaks)
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


def ramp(n, attack, release):
    env = np.ones(n)
    a, r = max(1, int(attack * SR)), max(1, int(release * SR))
    env[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    env[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return env


def buzz(freq, harmonics=None):
    """Band-limited saw from a moving pitch."""
    phase = 2 * np.pi * np.cumsum(freq) / SR
    top = harmonics or int(min(60, 15000 / np.max(freq)))
    return sum(np.sin(k * phase) / k for k in range(1, top + 1))


class Mix:
    def __init__(self, seconds):
        self.dry = np.zeros((int(seconds * SR), 2))
        self.wet = np.zeros_like(self.dry)

    def add(self, at, x, gain=1.0, pan=0.0, room=0.2):
        i = int(round(at * SR))
        if i < 0:
            x, i = x[-i:], 0
        x = x[: len(self.dry) - i]
        angle = (pan + 1) * np.pi / 4
        lr = x[:, None] * np.array([np.cos(angle), np.sin(angle)]) * gain
        self.dry[i : i + len(x)] += lr
        self.wet[i : i + len(x)] += lr * room

    def render(self, decay, low, high, predelay):
        """Adds one shared room: a short, dark, stereo tail with a few early walls."""
        n = int(decay * 1.6 * SR)
        t = np.arange(n) / SR
        out = self.dry.copy()
        for ch in range(2):
            ir = band(rng.standard_normal(n), low, high) * np.exp(-6.9 * t / decay)
            ir[: int(predelay * SR)] = 0
            for wall in (0.011, 0.019, 0.031, 0.043):
                ir[int((wall + 0.003 * ch) * SR)] += 6
            ir /= np.sqrt(np.sum(ir**2))
            size = len(self.wet) + n
            out[:, ch] += np.fft.irfft(np.fft.rfft(self.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: len(out)]
        return out


def save(name, x, lufs, peak):
    """Loudness first, then a true-peak ceiling, mono-compatible MP3 like the other room sounds."""
    raw = (np.clip(x, -8, 8)).astype("<f4").tobytes()
    chain = f"volume={{g}}dB,alimiter=limit={peak}:level=false:attack=2:release=60"
    src = ["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
    probe = subprocess.run([*src, "-af", "ebur128", "-f", "null", "-"], input=raw, capture_output=True, check=True)
    measured = float(probe.stderr.decode().rsplit("I:", 1)[1].split("LUFS")[0])
    target = OUT / f"{name}.mp3"
    subprocess.run([*src, "-af", chain.format(g=lufs - measured), "-c:a", "libmp3lame", "-b:a", "112k", "-map_metadata", "-1", str(target)],
                   input=raw, capture_output=True, check=True)
    print(f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB")


def shout(length, people, low, high, bend=0.12, vowel="e"):
    """A crowd is many throats that never agree on pitch, time or vowel."""
    n = int((length + 0.3) * SR)
    left, right = np.zeros(n), np.zeros(n)
    shape = {"e": ((560, 190, 1.0), (1750, 330, 0.6), (2600, 460, 0.3)), "o": ((480, 160, 1.0), (880, 230, 0.6), (2500, 460, 0.13))}[vowel]
    for i in range(people):
        t = axis(length * rng.uniform(0.75, 1.0))
        u = t / t[-1]
        f0 = np.exp(rng.uniform(np.log(low), np.log(high)))
        wander = np.cumsum(rng.standard_normal(len(t))) * 0.00004
        pitch = f0 * (1 + bend * np.sin(np.pi * np.minimum(1, u * 1.3)) + 0.014 * np.sin(2 * np.pi * rng.uniform(4.5, 6.5) * t + i) + wander)
        size = rng.uniform(0.9, 1.2)
        v = formants(np.tanh(buzz(pitch, 24)), tuple((hz * size, w * 1.3, g) for hz, w, g in shape))
        v += band(rng.standard_normal(len(t)), 900, 5200) * 0.12
        v *= ramp(len(t), rng.uniform(0.02, 0.07), length * 0.4)
        j = int(abs(rng.normal(0, 0.035)) * SR)
        v = v[: n - j]
        pan = rng.uniform(0.12, 0.88)
        left[j : j + len(v)] += v * (1 - pan)
        right[j : j + len(v)] += v * pan
    return np.stack([left, right], 1) / np.sqrt(people)


def sparkle(top=1.0):
    t = axis(0.9)
    return sum(a * np.sin(2 * np.pi * f * top * t) * np.exp(-t * d) * np.clip((t - w) * 900, 0, 1) for f, a, d, w in
               ((3520, 0.5, 7, 0), (5274, 0.35, 8, 0.045), (7040, 0.22, 9, 0.09))) * ramp(len(t), 0.001, 0.2)


def footstep(weight):
    """Leather on stone, close and unhurried: heel, then sole."""
    t = axis(0.3)
    heel = np.sin(2 * np.pi * np.cumsum(58 + 60 * np.exp(-t * 60)) / SR) * np.exp(-t * 26)
    grit = band(rng.standard_normal(len(t)), 260, 1500) * np.exp(-t * 75) * 0.42
    sole = np.zeros(len(t))
    i = int(0.062 * SR)
    sole[i:] = band(rng.standard_normal(len(t) - i), 700, 3000) * np.exp(-t[:-i] * 55) * 0.13
    return (heel + grit + sole) * weight * ramp(len(t), 0.002, 0.06)


def blend(mix, at, x, gain, room):
    """Adds something that is already stereo."""
    i = int(at * SR)
    x = x[: len(mix.dry) - i]
    mix.dry[i : i + len(x)] += x * gain
    mix.wet[i : i + len(x)] += x * gain * room


def brass(semitone, length, bite=1.0, fall=0.0):
    """One trumpet: the louder it gets, the more edge it has, and it leans into the note."""
    n = int((length + 0.09) * SR)
    t = np.arange(n) / SR
    env = np.minimum(1, t / 0.035) * (0.78 + 0.22 * np.exp(-t * 9)) * np.where(t > length, np.exp(-(t - length) * 45), 1)
    env *= 1 + 0.16 * np.clip((t - 0.18) * 3, 0, 1)
    pitch = D * 2 ** (semitone / 12) * (1 - 0.035 * np.exp(-t * 50)) * rng.uniform(0.9965, 1.0035)
    pitch *= 1 + 0.007 * np.sin(2 * np.pi * 5.6 * t + rng.uniform(0, 6)) * np.clip((t - 0.16) * 5, 0, 1)
    pitch *= 1 - fall * np.clip((t - length * 0.7) / (length * 0.3), 0, 1) ** 2
    phase = 2 * np.pi * np.cumsum(pitch) / SR
    x = sum(np.sin(k * phase + 0.3 * k) * env ** (1 + 0.32 * k) * np.exp(-k / (7.5 * bite)) for k in range(1, int(min(26, 14000 / pitch.max()))))
    return (x + 0.03 * band(rng.standard_normal(n), 1500, 6000) * env) * ramp(n, 0.004, 0.04)


def fanfare(mix, at, chord, length, gain, bite=1.0, fall=0.0):
    for i, note in enumerate(chord):
        mix.add(at + 0.004 * i, brass(note, length, bite, fall), gain / np.sqrt(len(chord)), -0.5 + i / max(1, len(chord) - 1), 0.34)


def timpani(semitone, size=1.0):
    t = axis(0.9)
    f = D / 4 * 2 ** (semitone / 12)
    skin = sum(a * np.sin(2 * np.pi * f * k * t * (1 + 0.02 * np.exp(-t * 20))) * np.exp(-t * d) for k, a, d in ((1, 0.8, 5), (1.5, 0.5, 7), (1.99, 0.4, 9), (3.01, 0.25, 14), (4.4, 0.15, 20)))
    return (skin + band(rng.standard_normal(len(t)), 200, 1600) * np.exp(-t * 70) * 0.5) * size * ramp(len(t), 0.001, 0.2)


def applause(length, people):
    n = int((length + 0.12) * SR)
    out = np.zeros((n, 2))
    for _ in range(people):
        pace, side = rng.uniform(0.17, 0.27), rng.uniform(0.1, 0.9)
        low, high = rng.uniform(600, 1100), rng.uniform(1900, 3600)
        at = rng.uniform(0, pace)
        while at < length:
            t = axis(0.06)
            hand = band(rng.standard_normal(len(t)), low, high) * np.exp(-t * 95) * rng.uniform(0.5, 1)
            i = int(at * SR)
            out[i : i + len(t)] += hand[:, None] * [1 - side, side]
            at += pace * rng.uniform(0.86, 1.14)
    return out / np.sqrt(people) * ramp(n, 0.12, length * 0.4)[:, None]


def dum(size=1.0):
    """Open stroke in the middle of the skin: a falling fundamental and a short wooden throat."""
    t = axis(0.6)
    pitch = 84 / size + 74 * np.exp(-t * 34)
    body = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * np.exp(-t * 9) * 0.8
    # Phones play nothing below 200 Hz: the throat is what most people will hear.
    throat = sum(1.7 * a * np.sin(2 * np.pi * f / size * t + p) * np.exp(-t * d) for f, a, d, p in ((172, 0.42, 17, 0.4), (263, 0.2, 26, 1.1), (391, 0.1, 38, 2.0)))
    palm = band(rng.standard_normal(len(t)), 300, 2600) * np.exp(-t * 130) * 0.55
    return np.tanh((body + throat + palm) * 1.35) * ramp(len(t), 0.0008, 0.05)


def tek(bright=1.0):
    """Rim stroke: dry, ringing, all in the first forty milliseconds."""
    t = axis(0.24)
    k = 1 + rng.uniform(-0.012, 0.012)
    modes = ((418, 0.5, 34), (655, 0.62, 42), (948, 0.55, 50), (1391, 0.4, 62), (2110, 0.27, 80), (3240, 0.15, 105))
    ring = sum(a * np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) * np.exp(-t * d) for f, a, d in modes)
    snap = band(rng.standard_normal(len(t)), 1700, 9500) * np.exp(-t * 170) * 1.0 * bright
    return np.tanh(ring + snap) * ramp(len(t), 0.0004, 0.04)


def claps(people=9, spread=0.013):
    n = int(0.22 * SR)
    out = np.zeros(n)
    for _ in range(people):
        t = axis(0.09)
        hand = band(rng.standard_normal(len(t)), rng.uniform(700, 1000), rng.uniform(1900, 3200)) * np.exp(-t * rng.uniform(75, 120))
        i = int(abs(rng.normal(0, spread)) * SR)
        out[i : i + len(t)] += hand[: n - i] * rng.uniform(0.6, 1)
    return out / np.sqrt(people)


def zaghrouta(length, top):
    """The tongue does the rhythm: eleven flicks a second between two vowels, rising, with a yelp at the end."""
    t = axis(length)
    n = len(t)
    u = t / length
    rate = 10.8 + 1.4 * u
    flick = np.sin(2 * np.pi * np.cumsum(rate) / SR)
    contour = top * (0.83 + 0.2 * np.minimum(1, u * 1.7)) * (1 + 0.13 * np.clip((u - 0.9) * 10, 0, 1))
    pitch = contour * (1 + 0.052 * flick) * (1 + 0.006 * np.sin(2 * np.pi * 31 * t))
    voice = buzz(pitch, 9)
    o = formants(voice, ((920, 260, 1.0), (1420, 300, 0.75), (3050, 420, 0.35)))
    e = formants(voice, ((1050, 300, 0.7), (2350, 380, 0.85), (3300, 480, 0.5)))
    open_ = 0.5 + 0.5 * flick
    tongue = 0.34 + 0.66 * np.clip(0.55 + 0.9 * flick, 0, 1)
    breath = band(rng.standard_normal(n), 2500, 7500) * 0.03
    return (o * open_ + e * (1 - open_) + breath) * tongue * ramp(n, 0.05, 0.07)


# ── New voices ─────────────────────────────────────────────────────────────────
def thud(size=1.0, tone=60):
    t = axis(0.5)
    body = np.sin(2 * np.pi * np.cumsum(tone / size + 70 * np.exp(-t * 40)) / SR) * np.exp(-t * (11 / size))
    skin = band(rng.standard_normal(len(t)), 90, 900) * np.exp(-t * 55) * 0.6
    return (body + skin) * size * ramp(len(t), 0.0008, 0.08)


def knock(size=1.0):
    """Wood on wood: a short, dry knock."""
    t = axis(0.2)
    k = size
    ring = sum(a * np.sin(2 * np.pi * f * k * t + p) * np.exp(-t * d) for f, a, d, p in ((310, 0.7, 40, 0), (560, 0.5, 55, 1), (980, 0.3, 75, 2)))
    return (ring + band(rng.standard_normal(len(t)), 500, 4000) * np.exp(-t * 130) * 0.6) * ramp(len(t), 0.0004, 0.05)


def whoosh(length, low, high, rise=0.5):
    t = axis(length)
    u = t / length
    env = np.sin(np.pi * u ** (1 + rise)) ** 1.5
    sweep = np.exp(np.log(low) + (np.log(high) - np.log(low)) * u)
    x = band(rng.standard_normal(len(t)), low, high * 1.5) * env
    return x * 0.8 + np.sin(2 * np.pi * np.cumsum(sweep) / SR) * env * 0.06


def rumble(length, low=28, high=170, wobble=0.0):
    t = axis(length)
    x = band(rng.standard_normal(len(t)), low, high) * (1 + wobble * np.sin(2 * np.pi * 7 * t))
    return x * ramp(len(t), length * 0.25, length * 0.35)


def rustle(length, bright=1.0):
    """Paper or cloth moved by hand: bursts of crisp noise, never steady."""
    t = axis(length)
    out = np.zeros(len(t))
    at = 0.0
    while at < length - 0.03:
        n = int(rng.uniform(0.012, 0.05) * SR)
        i = int(at * SR)
        burst = band(rng.standard_normal(n), 2200 * bright, 9000) * np.hanning(n) * rng.uniform(0.3, 1)
        out[i : i + n] += burst[: len(out) - i]
        at += rng.uniform(0.012, 0.07)
    return out * ramp(len(t), length * 0.2, length * 0.4)


def scrape(length, pitch=900):
    """Plastic dragged on tile: rough, with a wobble."""
    t = axis(length)
    grit = band(rng.standard_normal(len(t)), pitch * 0.6, pitch * 3.5) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * t))
    squeal = np.sin(2 * np.pi * np.cumsum(pitch * (1 + 0.1 * np.sin(2 * np.pi * 9 * t)) * (1 + 0.3 * t / length)) / SR) * 0.12
    return (grit + squeal) * ramp(len(t), 0.03, length * 0.5)


def glass_clink(high=1.0):
    t = axis(0.5)
    ring = sum(a * np.sin(2 * np.pi * f * high * t + p) * np.exp(-t * d) for f, a, d, p in ((2350, 0.6, 24, 0), (3980, 0.5, 30, 1), (5720, 0.35, 38, 2), (8100, 0.2, 55, 3)))
    return (ring + band(rng.standard_normal(len(t)), 3000, 10000) * np.exp(-t * 300) * 0.4) * ramp(len(t), 0.0004, 0.15)


def cricket():
    """Four pulses at a little over four kilohertz, each a flutter of wing."""
    t = axis(0.28)
    flutter = (np.sin(2 * np.pi * 62 * t) > 0.2).astype(float)
    flutter = band(flutter, 20, 300)
    tone = np.sin(2 * np.pi * 4300 * t + 3 * np.sin(2 * np.pi * 60 * t))
    return tone * np.clip(flutter * 2, 0, 1) * np.sin(np.pi * t / 0.28) ** 0.5 * 0.4


def sigh(length):
    """The 'aaah' after a hot sip: a breath with a vowel in it."""
    t = axis(length)
    u = t / length
    voice = np.tanh(buzz(190 - 40 * u, 20))
    vowel = formants(voice, ((700, 150, 1.0), (1100, 200, 0.5), (2600, 400, 0.2)))
    return (vowel * 0.45 + band(rng.standard_normal(len(t)), 1200, 6500) * 0.16) * np.sin(np.pi * u) ** 1.4


def crowd_bed(length, level, low=250, high=3200, motion=0.0):
    """Thousands of people, no one of them audible."""
    t = axis(length)
    swell = 1 + motion * np.sin(2 * np.pi * 0.7 * t)
    return np.stack([band(rng.standard_normal(len(t)), low, high) * swell for _ in range(2)], 1) * level


def burst(size=1.0):
    """A firework shell going off: a thump, then a crackle that falls over itself."""
    t = axis(1.3)
    boom = thud(1.3 * size, 52)
    crackle = np.zeros(len(t))
    for _ in range(int(40 * size)):
        at = abs(rng.normal(0.18, 0.28))
        n = int(rng.uniform(0.004, 0.012) * SR)
        i = int(at * SR)
        if i + n < len(crackle):
            crackle[i : i + n] += band(rng.standard_normal(n), 2000, 9000) * np.hanning(n) * rng.uniform(0.2, 1) * np.exp(-at * 2)
    out = crackle * 0.8
    out[: len(boom)] += boom * 0.9
    return out * ramp(len(t), 0.001, 0.4)


def coin_clink(high=1.0):
    t = axis(0.45)
    f = rng.uniform(0.92, 1.12) * high
    ring = sum(a * np.sin(2 * np.pi * h * f * t + p) * np.exp(-t * d) for h, a, d, p in ((2100, 0.5, 13, 0), (3240, 0.6, 17, 1), (4770, 0.5, 22, 2), (6880, 0.3, 32, 0.5)))
    return (ring + band(rng.standard_normal(len(t)), 4000, 11000) * np.exp(-t * 260) * 0.3) * ramp(len(t), 0.0004, 0.12)


def bell_cluster(root, length=1.6):
    """Struck metal: the inharmonic partials of a big golden bell."""
    t = axis(length)
    f = root
    return sum(a * np.sin(2 * np.pi * f * m * t + p) * np.exp(-t * d) for m, a, d, p in ((1, 0.7, 2.4, 0), (2.0, 0.5, 3.0, 1), (2.76, 0.45, 3.8, 2), (5.4, 0.35, 5.5, 0.5), (8.9, 0.22, 8, 1.5))) * ramp(len(t), 0.0008, 0.3)


def pluck(freq, length=0.9):
    t = axis(length)
    k = sum(np.sin(2 * np.pi * freq * m * t + m) * np.exp(-t * (3.5 + 1.8 * m)) / m for m in range(1, 8))
    return k * ramp(len(t), 0.002, 0.2)


def reed(semitone, length, before):
    """A street mizmar: a pinched double reed that slides into every note and never quite sits still."""
    n = int((length + 0.05) * SR)
    t = np.arange(n) / SR
    aim, start = (2 * D * 2 ** (x / 12) for x in (semitone, before))
    pitch = start * (aim / start) ** (1 - np.exp(-t / 0.02))
    pitch *= 2 ** (np.clip((t - 0.12) * 5, 0, 1) * 0.36 * np.sin(2 * np.pi * 6.7 * t) / 12)
    x = formants(np.tanh(1.7 * buzz(pitch)), ((1050, 420, 1.0), (1760, 520, 0.95), (2950, 800, 0.8), (520, 420, 0.32)))
    return x * (1 + 0.07 * np.sin(2 * np.pi * 27 * t)) * ramp(n, 0.009, 0.045)


def creak(length, low, high):
    """Rope under load: a stick-slip that comes quicker and higher the harder it is pulled."""
    t = axis(length)
    u = t / length
    out = np.zeros(len(t))
    at = 0.0
    while at < length - 0.02:
        k = at / length
        n = int(0.018 * SR)
        i = int(at * SR)
        s = np.arange(n) / SR
        f = low * (high / low) ** k
        click = (np.sin(2 * np.pi * f * s) + 0.5 * np.sin(2 * np.pi * f * 2.3 * s + 1)) * np.exp(-s * 220) + band(rng.standard_normal(n), 900, 5000) * np.exp(-s * 300) * 0.4
        out[i : i + n] += (click * rng.uniform(0.6, 1))[: len(out) - i]
        at += 0.03 * (1 - 0.65 * k) * rng.uniform(0.8, 1.2)
    return out * (0.4 + 0.6 * u) * ramp(len(t), 0.02, 0.03)


def crack(size=1.0):
    """The end of a rope passing the speed of sound: almost all of it is over in five milliseconds."""
    t = axis(0.25)
    return (band(rng.standard_normal(len(t)), 900, 12000) * (np.exp(-t * 260) * 1.6 + np.exp(-t * 32) * 0.2) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 60) * 0.5) * size * ramp(len(t), 0.0003, 0.08)


def smack(size=1.0):
    """A leather glove arriving: a slap on top, weight underneath."""
    t = axis(0.3)
    leather = band(rng.standard_normal(len(t)), 500, 5200) * np.exp(-t * 85)
    out = leather * 0.9 * size
    body = thud(size, 78)[: len(t)]
    return (out + body * 0.9) * ramp(len(t), 0.0005, 0.08)


def master(mix, decay, low, high, predelay, lufs, peak, name, lead=0.004):
    out = mix.render(decay=decay, low=low, high=high, predelay=predelay)
    out = np.stack([band(out[:, c], 45, 14500) for c in range(2)], 1)
    out = np.tanh(out * 1.1) / 1.1
    out *= ramp(len(out), lead, 0.35)[:, None]
    save(name, out, lufs, peak)


# ── مفيش لعيبة ──────────────────────────────────────────────────────────────────
def no_players():
    b = beats("no-players")
    mix = Mix(3.7)
    # Needle off the record: the room's own fanfare was playing, and somebody is not impressed.
    t = axis(0.2)
    mix.add(0, band(rng.standard_normal(len(t)), 700, 6500) * np.exp(-t * 20) * 0.5 + np.sin(2 * np.pi * np.cumsum(2200 * np.exp(-t * 14)) / SR) * 0.14, 0.7, 0, 0.1)
    # Then only what one person makes by getting comfortable.
    mix.add(b["chair"] + 0.04, scrape(0.24, 820), 0.55, 0.3, 0.25)
    mix.add(b["chair"] + 0.25, thud(0.45, 140), 0.4, 0, 0.2)
    mix.add(b["table"] + 0.15, knock(0.9), 0.55, -0.35, 0.25)
    mix.add(b["table"] + 0.16, glass_clink(0.9), 0.5, -0.35, 0.3)
    mix.add(b["seat"], thud(0.9, 70), 0.6, 0, 0.25)
    mix.add(b["seat"] + 0.03, scrape(0.1, 520) * 0.7, 0.3, 0, 0.2)
    mix.add(b["cross"], rustle(0.2, 0.5), 0.35, 0, 0.2)
    mix.add(b["paper"], rustle(0.34, 1.2), 0.7, 0, 0.2)
    mix.add(b["lower"], rustle(0.2, 1.0), 0.5, 0, 0.2)
    # One look, one cricket. The other look, the other cricket.
    mix.add(b["right"] + 0.12, cricket(), 0.5, 0.7, 0.35)
    mix.add(b["left"] + 0.12, cricket(), 0.5, -0.7, 0.35)
    # The verdict, slapped up like a hand-painted sign.
    for key, size, side in (("word0", 1.2, 0.3), ("word1", 1.5, -0.3)):
        mix.add(b[key] + 0.13, thud(size, 70), 0.9, side, 0.2)
        mix.add(b[key] + 0.13, knock(1.1 - 0.15 * size), 0.6, side, 0.2)
    mix.add(b["wave"], whoosh(0.26, 500, 4000, 0.5), 0.26, 0.3, 0.2)
    mix.add(b["wave"] + 0.1, sigh(0.6), 0.34, 0, 0.3)
    mix.add(b["leave"], rustle(0.2, 0.9), 0.35, 0, 0.2)
    mix.add(b["leave"] + 0.26, thud(0.5, 120), 0.35, 0, 0.25)
    master(mix, 0.45, 220, 4800, 0.012, -16.5, 0.8, "celebration-no-players")


# ── SUIIII ──────────────────────────────────────────────────────────────────────
def suiii():
    b = beats("suiii")
    mix = Mix(3.3)
    jump, land = b["jump"], b["land"]
    # The stand swells while the winner winds up, and holds its breath for the jump.
    bed = crowd_bed(jump, 0.3, 220, 3000, 0.25)
    bed *= (0.25 + 0.9 * np.linspace(0, 1, len(bed)) ** 1.3)[:, None] * ramp(len(bed), 0.12, 0.1)[:, None]
    blend(mix, 0, bed, 0.6, 0.3)
    for i in range(2):
        mix.add(0.12 + 0.156 * i, footstep(0.75) * 0.6, 0.5, 0.0, 0.1)
    t = axis(jump - b["crouch"])
    u = t / t[-1]
    mix.add(b["crouch"], (np.sin(2 * np.pi * np.cumsum(70 + 170 * u ** 2) / SR) * 0.3 + band(rng.standard_normal(len(t)), 600, 6000) * 0.15 * u) * u, 0.6, 0, 0.3)
    mix.add(jump, whoosh(land - jump, 200, 5000, 0.2), 0.55, 0, 0.3)
    # The landing: the ground, then everyone at once.
    mix.add(land, thud(2.2, 46), 1.0, 0, 0.3)
    mix.add(land, thud(1.0, 120), 0.6, 0, 0.2)
    t = axis(0.4)
    mix.add(land, band(rng.standard_normal(len(t)), 120, 6500) * np.exp(-t * 15), 0.6, 0, 0.3)
    blend(mix, land + 0.02, shout(1.5, 40, 170, 560, 0.2, "o"), 0.5, 0.4)
    blend(mix, land + 0.05, shout(1.0, 30, 200, 700, 0.3, "e"), 0.3, 0.4)
    blend(mix, land + 0.12, applause(1.9, 50), 0.3, 0.3)
    # Every letter climbs a step, with a brass stack under the last one.
    for i, at in enumerate([b["su"], *b["i"]]):
        mix.add(at + 0.13, pluck(587 * 2 ** ((0, 4, 7, 12, 16)[i] / 12), 0.4), 0.42, -0.4 + 0.2 * i, 0.3)
        mix.add(at + 0.13, thud(0.6, 100), 0.35, 0, 0.2)
    fanfare(mix, b["i"][-1] + 0.12, (-12, -5, 0, 4, 7), 0.8, 0.7, 1.15)
    master(mix, 0.8, 200, 4800, 0.02, -15.5, 0.8, "celebration-suiii")


# ── الملك وصل ───────────────────────────────────────────────────────────────────
def king():
    b = beats("king")
    mix = Mix(3.7)
    # Cloth over the step, and the throne coming up through it.
    mix.add(b["cloth"], rustle(0.28, 0.4), 0.45, 0, 0.3)
    mix.add(b["throne"], rumble(0.5, 30, 150, 0.3), 0.8, 0, 0.35)
    fanfare(mix, b["throne"] + 0.06, (-17, -10, -5), 0.6, 0.4, 0.5)
    mix.add(b["throne"] + 0.4, thud(1.3, 48), 0.65, 0, 0.35)
    mix.add(b["doff"], whoosh(0.24, 700, 4200, 0.3), 0.22, 0.4, 0.3)
    # The crown comes down on a roll of drums and a climbing shimmer.
    fall = b["land"] - b["crown"]
    t = axis(fall)
    u = t / fall
    mix.add(b["crown"], np.sin(2 * np.pi * np.cumsum(500 * 2 ** (u * 2.2)) / SR) * 0.14 * u ** 1.5, 0.8, 0, 0.5)
    k = b["crown"] - 0.1
    while k < b["land"] - 0.05:
        mix.add(k, thud(0.5, 105) * 0.5, 0.26 + 0.6 * max(0, k - b["crown"]) / fall, rng.uniform(-0.3, 0.3), 0.3)
        k += 0.058
    peak = b["land"]
    mix.add(peak, thud(2.0, 44), 0.9, 0, 0.4)
    mix.add(peak, timpani(0, 1.4), 0.9, 0, 0.4)
    fanfare(mix, peak + 0.01, (-12, -5, 0, 4, 7), 0.42, 0.9, 1.3)
    mix.add(peak, bell_cluster(880, 1.6), 0.26, -0.2, 0.5)
    for i in range(9):
        mix.add(peak + 0.05 + 0.05 * i, sparkle(1.0 + 0.1 * (i % 5)), 0.07, rng.uniform(-0.8, 0.8), 0.5)
    # Two words, two steps up: the second is the arrival.
    for key, chord, length in (("word0", (-5, 2, 7, 11), 0.22), ("word1", (-12, 0, 4, 7, 12), 1.1)):
        at = b[key] + 0.13
        mix.add(at, timpani(chord[0] + 12, 1.1), 0.7, 0, 0.35)
        fanfare(mix, at, chord, length, 1.0, 1.3)
    # The handful of gold lands.
    at = peak + 0.35
    while at < peak + 1.1:
        mix.add(at, coin_clink(rng.uniform(0.85, 1.2)), rng.uniform(0.1, 0.2), rng.uniform(-0.9, 0.9), 0.4)
        at += rng.uniform(0.04, 0.13)
    mix.add(b["wave"] + 0.1, sparkle(1.1), 0.12, 0.2, 0.5)
    mix.add(b["leave"], whoosh(0.3, 250, 2500, 0.4), 0.2, 0, 0.35)
    mix.add(b["leave"] + 0.22, sparkle(1.3), 0.12, 0, 0.5)
    master(mix, 1.1, 180, 5200, 0.025, -15.0, 0.8, "celebration-king")


# ── كنت بلعب بإيد واحدة ──────────────────────────────────────────────────────────
def one_hand():
    b = beats("one-hand")
    mix = Mix(3.8)
    # One thumb, bored.
    for i in range(5):
        mix.add(b["tap"] + 0.02 + 0.075 * i, tek(0.6) * 0.6, 0.7, 0.2, 0.1)
    mix.add(b["toss"], whoosh(0.16, 900, 4500, 0.3), 0.25, 0.3, 0.2)
    # The coat goes, and there is a room full of people who had no idea.
    mix.add(b["pull"] - 0.06, rustle(0.2, 0.5), 0.5, 0, 0.2)
    mix.add(b["pull"], whoosh(0.34, 260, 3600, 0.2), 0.75, 0.3, 0.25)
    blend(mix, b["gasp"], shout(0.42, 16, 230, 620, 0.35, "o"), 0.42, 0.35)
    for i, step in enumerate((0, 6)):
        mix.add(b["gasp"] + 0.03 + 0.07 * i, pluck(880 * 2 ** (step / 12), 0.35), 0.4, 0.6 - 1.2 * i, 0.3)
    mix.add(b["gasp"] + 0.12, creak(0.3, 260, 330), 0.7, 0, 0.2)
    # Pull...
    mix.add(b["tug"], creak(b["free"] - b["tug"], 300, 900), 0.9, 0.1, 0.2)
    k = b["tug"] - 0.12
    while k < b["free"] - 0.03:
        mix.add(k, thud(0.5, 105) * 0.5, 0.5, 0, 0.3)
        k += 0.052
    # ...and three turns of rope let go one after the other.
    mix.add(b["free"], crack(1.3), 1.0, 0.3, 0.35)
    mix.add(b["free"], thud(1.7, 52), 0.8, 0, 0.3)
    for i in range(3):
        mix.add(b["free"] + 0.05 * i, crack(0.5), 0.5, -0.4 + 0.4 * i, 0.25)
    mix.add(b["free"] + 0.02, whoosh(0.3, 500, 6000, 0.2), 0.4, 0.5, 0.3)
    for i in range(2):
        mix.add(b["free"] + 0.38 + 0.1 * i, thud(0.6, 110), 0.5, 0.6 - 1.2 * i, 0.2)
    for key, chord, length in (("word0", (-5, 2, 7), 0.18), ("word1", (-12, 0, 4, 7, 12), 0.8)):
        at = b[key] + 0.13
        mix.add(at, thud(1.2, 70), 0.8, 0, 0.2)
        fanfare(mix, at, chord, length, 0.75, 1.1)
    # Two hands, at last: a small tune that needs both of them.
    for i, step in enumerate((0, 4, 7, 12, 7, 12, 16)):
        mix.add(b["wave"] + 0.14 + 0.09 * i, pluck(587 * 2 ** (step / 12), 0.4), 0.3, -0.4 + 0.8 * (i % 2), 0.35)
    blend(mix, b["word1"] + 0.15, applause(1.1, 40), 0.3, 0.3)
    mix.add(b["leave"] + 0.05, sparkle(1.2), 0.12, 0, 0.5)
    master(mix, 0.6, 200, 5000, 0.015, -15.8, 0.8, "celebration-one-hand")


# ── ابن البلد ───────────────────────────────────────────────────────────────────
def ibn_balad():
    b = beats("ibn-balad")
    mix = Mix(3.8)
    beat = 0.36  # BEAT in the timeline
    # The street is already loud.
    bed = crowd_bed(3.7, 0.3, 300, 2600, 0.2)
    blend(mix, 0, bed * ramp(len(bed), 0.2, 0.5)[:, None], 0.3, 0.3)
    mix.add(0.04, tek(), 0.5, 0.2, 0.2)
    mix.add(0.18, dum(0.9), 0.6, 0, 0.2)
    mix.add(0.27, tek(), 0.5, -0.2, 0.2)
    # A wedding drum, and everybody's hands on the beat.
    for i in range(9):
        at = b["lift"] + beat * i
        if at > b["leave"] - 0.02:
            break
        mix.add(at, claps(14, 0.012), 0.95, 0.25 if i % 2 else -0.25, 0.3)
        mix.add(at, dum(1.0) if i % 2 == 0 else tek(), 0.9 if i % 2 == 0 else 0.6, 0, 0.2)
        mix.add(at + beat / 2, tek(0.9), 0.5, 0.3, 0.2)
        mix.add(at + beat * 0.75, dum(0.8) if i % 2 else tek(0.7), 0.45, -0.2, 0.2)
    # Up, and up again, higher.
    for key, size in (("toss0", 1.0), ("toss1", 1.25)):
        blend(mix, b[key] - 0.02, shout(0.42, 34, 150 * size, 480 * size, 0.3, "e"), 0.7, 0.35)
        mix.add(b[key], whoosh(0.26, 260, 2600, 0.2), 0.35, 0, 0.3)
        mix.add(b[key] + 0.46, thud(1.1, 60), 0.6, 0, 0.25)
        mix.add(b[key] + 0.46, rustle(0.12, 0.5), 0.3, 0, 0.2)
    # The mizmar turns the corner: a phrase of our own in Hijaz.
    tune = ((0, 1), (1, 0.5), (4, 0.5), (5, 1), (4, 0.5), (5, 0.5), (7, 1.5), (5, 0.25), (4, 0.25), (1, 0.5), (0, 1.4))
    at, before = b["toss0"], -1
    for step, length in tune:
        if at + length * beat > 3.5:
            length = (3.5 - at) / beat
        if length > 0.1:
            mix.add(at, reed(step, length * beat * 0.92, before), 0.15, 0.35, 0.35)
            mix.add(at + 0.008, reed(step + 0.12, length * beat * 0.92, before), 0.1, -0.35, 0.35)
        at, before = at + length * beat, step
    for key, size in (("word0", 1.1), ("word1", 1.5)):
        mix.add(b[key] + 0.13, dum(1.2) * size, 0.8, 0, 0.25)
        mix.add(b[key] + 0.13, thud(size, 64), 0.6, 0, 0.2)
    mix.add(b["word1"] + 0.12, zaghrouta(0.95, 880), 0.2, -0.5, 0.45)
    blend(mix, b["word1"] + 0.13, applause(1.1, 50), 0.3, 0.3)
    master(mix, 0.55, 220, 5200, 0.018, -15.0, 0.8, "celebration-ibn-balad")


# ── الضربة القاضية ──────────────────────────────────────────────────────────────
def knockout():
    b = beats("knockout")
    mix = Mix(3.8)
    bed = crowd_bed(b["hit"], 0.3, 240, 2800, 0.3)
    bed *= (0.4 + 0.6 * np.linspace(0, 1, len(bed)) ** 2)[:, None] * ramp(len(bed), 0.1, 0.05)[:, None]
    blend(mix, 0, bed, 0.5, 0.3)
    mix.add(0.02, knock(0.6), 0.5, 0, 0.3)
    for i in range(2):
        mix.add(b["bell"] + 0.13 * i, bell_cluster(1180, 0.9), 0.42, 0.2, 0.4)
    # One, two, to the ribs of the pride.
    for key, size in (("jab0", 0.7), ("jab1", 0.85)):
        mix.add(b[key], whoosh(0.1, 700, 4200, 0.1), 0.4, -0.3, 0.2)
        mix.add(b[key] + 0.08, smack(size), 0.75, -0.5, 0.25)
    # The one everybody saw coming, except one player.
    t = axis(b["hit"] - b["wind"])
    u = t / t[-1]
    mix.add(b["wind"], (np.sin(2 * np.pi * np.cumsum(80 + 220 * u ** 2) / SR) * 0.4 + band(rng.standard_normal(len(t)), 500, 5000) * 0.25 * u) * u ** 1.5, 0.7, 0, 0.2)
    hit = b["hit"]
    mix.add(hit, smack(1.8), 1.1, 0.3, 0.35)
    mix.add(hit, thud(2.4, 42), 1.0, 0, 0.3)
    mix.add(hit, crack(0.9), 0.6, 0.3, 0.3)
    mix.add(hit + 0.03, whoosh(0.36, 400, 2600, 0.2), 0.3, 0.6, 0.3)
    mix.add(hit + 0.44, thud(1.3, 66), 0.8, 0.6, 0.3)
    for i in range(6):
        mix.add(hit + 0.5 + 0.09 * i, pluck(1760 * 2 ** ((0, 5)[i % 2] / 12), 0.2), 0.12, 0.6, 0.4)
    blend(mix, hit + 0.05, shout(1.5, 44, 160, 560, 0.25, "o"), 0.5, 0.4)
    for key, chord, length in (("word0", (-12, -5, 0), 0.18), ("word1", (-10, -3, 2), 0.18)):
        at = b[key] + 0.13
        mix.add(at, timpani(chord[0] + 12, 1.1), 0.7, 0, 0.3)
        fanfare(mix, at, chord, length, 0.7, 1.2)
    # The belt: caught, held a moment, then up.
    mix.add(b["belt"], whoosh(0.2, 1800, 500, 0.6), 0.25, 0, 0.3)
    mix.add(b["belt"] + 0.2, coin_clink(0.6), 0.45, 0, 0.35)
    mix.add(b["belt"] + 0.2, thud(0.9, 90), 0.5, 0, 0.25)
    up = b["raise"] + 0.12
    mix.add(up, timpani(0, 1.4), 0.9, 0, 0.35)
    fanfare(mix, up, (-12, -5, 0, 4, 7, 12), 1.0, 1.0, 1.3)
    mix.add(up, bell_cluster(880, 1.3), 0.2, -0.2, 0.5)
    blend(mix, up - 0.05, shout(1.1, 40, 190, 660, 0.25, "e"), 0.4, 0.4)
    blend(mix, up, applause(1.3, 50), 0.3, 0.3)
    for i in range(5):
        mix.add(b["raise"] + 0.2 + 0.17 * i, tek(1.2) * 0.4, 0.4, rng.uniform(-0.8, 0.8), 0.3)
    mix.add(b["leave"], bell_cluster(1180, 0.34), 0.3, 0.2, 0.3)
    master(mix, 0.75, 200, 5000, 0.02, -15.0, 0.8, "celebration-knockout")


BUILD = {"no-players": no_players, "suiii": suiii, "king": king, "one-hand": one_hand, "ibn-balad": ibn_balad, "knockout": knockout}
for name in sys.argv[1:] or list(BUILD):
    rng = np.random.default_rng(2026)
    BUILD[name]()
