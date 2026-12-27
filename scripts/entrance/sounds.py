"""Synthesises the entrance sounds from nothing: no samples, no recordings, no borrowed tunes.

The moments come from the same beats.json files the animations use, so picture and sound cannot drift.
Run from the repository root:  python3 scripts/entrance/sounds.py   (needs numpy and ffmpeg)
"""
import json
import subprocess
from pathlib import Path

import numpy as np

SR = 44100
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/sounds"
rng = np.random.default_rng(1999)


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


# ── الزفّة البلدي ───────────────────────────────────────────────────────────────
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


def sagat():
    """Finger cymbals."""
    t = axis(0.5)
    tone = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * d) for f, a, d in
               ((3120, 0.5, 11), (3168, 0.45, 12), (5210, 0.4, 15), (6890, 0.3, 19), (8420, 0.2, 24), (10650, 0.12, 30)))
    return tone * ramp(len(t), 0.0006, 0.1)


def claps(people=9, spread=0.013):
    n = int(0.22 * SR)
    out = np.zeros(n)
    for _ in range(people):
        t = axis(0.09)
        hand = band(rng.standard_normal(len(t)), rng.uniform(700, 1000), rng.uniform(1900, 3200)) * np.exp(-t * rng.uniform(75, 120))
        i = int(abs(rng.normal(0, spread)) * SR)
        out[i : i + len(t)] += hand[: n - i] * rng.uniform(0.6, 1)
    return out / np.sqrt(people)


D = 293.66
# An improvised line in the hijaz colour (D E♭ F♯ G A B♭ C), written for this scene: call, call, then climb.
STEP = {"C": -2, "D": 0, "Eb": 1, "F#": 4, "G": 5, "A": 7, "Bb": 8, "c": 10, "d": 12, "eb": 13}
LINE = ["A", "Bb", "A", "G", "F#", "Eb", "F#", "D", "A", "c", "d", "Bb", "A", "G", "eb", "d"]


def mizmar(note, length, before, detune, lazy):
    """Double reed: a pinched, loud buzz through a small metal bell, sliding into every note."""
    n = int((length + 0.05) * SR)
    t = np.arange(n) / SR
    aim = D * 2 ** (STEP[note] / 12) * detune
    start = D * 2 ** (STEP[before] / 12) * detune
    slide = 1 - np.exp(-t / (0.016 + lazy))
    pitch = start * (aim / start) ** slide
    # A finger flick on the way in, and a throat vibrato on anything held.
    pitch *= 2 ** ((1.1 * np.exp(-((t - 0.045) / 0.011) ** 2)) / 12)
    pitch *= 2 ** (np.clip((t - 0.12) * 5, 0, 1) * 0.36 * np.sin(2 * np.pi * 6.7 * t + 9 * lazy) / 12)
    reed = np.tanh(1.7 * buzz(pitch))
    reed = formants(reed, ((1050, 420, 1.0), (1760, 520, 0.95), (2950, 800, 0.8), (4300, 1300, 0.4), (520, 420, 0.32)))
    air = band(rng.standard_normal(n), 2200, 8000) * 0.035
    flutter = 1 + 0.07 * np.sin(2 * np.pi * 27 * t)
    return (reed + air) * flutter * ramp(n, 0.009, 0.045)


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


def crash():
    t = axis(1.0)
    hiss = band(rng.standard_normal(len(t)), 3200, 13000) * np.exp(-t * 6)
    return hiss * 0.5 * ramp(len(t), 0.002, 0.3) + np.pad(sagat(), (0, len(t) - int(0.5 * SR))) * 0.5


def pop():
    t = axis(0.35)
    boom = np.sin(2 * np.pi * np.cumsum(60 + 190 * np.exp(-t * 45)) / SR) * np.exp(-t * 17)
    return boom + band(rng.standard_normal(len(t)), 500, 5000) * np.exp(-t * 38) * 0.6


def zaffa():
    beats = json.loads((ROOT / "src/entrance/zaffa/beats.json").read_text())
    mix = Mix(5.75)
    for i, (at, kind) in enumerate(beats["hits"]):
        intro = 0.55 if at < 0.39 else 1.0
        if kind == "dum":
            mix.add(at, dum(), 0.72, -0.12, 0.14)
            # The big marching drum doubles the ones the street jumps on.
            if at >= 1.2:
                mix.add(at, dum(1.32), 0.5, 0.1, 0.2)
        else:
            mix.add(at, tek(), (0.8 if kind == "tek" else 0.5) * intro, -0.28 if i % 2 else -0.08, 0.16)
        if at < 0.39:
            mix.add(at, sagat(), 0.1, 0.5 - 0.5 * (i % 3), 0.4)
    for at in np.arange(1.0, 4.6, 0.4):
        mix.add(at, sagat(), 0.12, 0.42, 0.3)
        mix.add(at + 0.2, sagat(), 0.06, 0.5, 0.3)
    # The street claps from the moment it appears.
    for at in np.arange(1.4, 4.75, 0.4):
        mix.add(at, claps(), 0.55, -0.45, 0.3)
        mix.add(at + 0.006, claps(), 0.55, 0.5, 0.3)

    before = "G"
    for (at, length), note in zip(beats["mizmar"], LINE, strict=True):
        # Two pipes, as in every zaffa: the second is a hair flat and a moment behind.
        mix.add(at, mizmar(note, length, before, 1.0, 0.0), 0.2, 0.34, 0.24)
        mix.add(at + 0.011, mizmar(note, length, before, 0.9935, 0.008), 0.13, 0.05, 0.3)
        before = note
    mix.add(2.06, zaghrouta(0.95, 1130), 0.27, -0.62, 0.4)
    mix.add(3.34, zaghrouta(1.15, 1240), 0.27, -0.58, 0.4)
    mix.add(3.52, zaghrouta(0.95, 1010), 0.16, 0.6, 0.45)

    def cheer(at, x, gain, room):
        i = int(at * SR)
        x = x[: len(mix.dry) - i]
        mix.dry[i : i + len(x)] += x * gain
        mix.wet[i : i + len(x)] += x * gain * room

    cheer(1.22, shout(0.75, 16, 150, 430), 0.27, 0.4)
    cheer(2.74, shout(0.5, 20, 130, 420, 0.2, "o"), 0.36, 0.35)
    cheer(3.18, shout(1.3, 20, 150, 460), 0.27, 0.4)
    cheer(5.17, shout(0.3, 22, 130, 400, 0.2, "e"), 0.42, 0.35)
    for at in (1.6, 3.2):
        mix.add(at, pop(), 0.42, -0.7, 0.25)
        mix.add(at + 0.012, pop(), 0.42, 0.7, 0.25)
    # The whirl: air pulled inwards under the drum roll.
    t = axis(0.62)
    pull = sum(band(rng.standard_normal(len(t)), f, f * 2.2) * np.exp(-(((t / 0.62) - c) / 0.17) ** 2) for f, c in ((500, 0.2), (1100, 0.5), (2300, 0.82)))
    mix.add(4.58, pull * ramp(len(t), 0.05, 0.02), 0.34, 0, 0.15)
    mix.add(5.2, crash(), 0.3, 0.1, 0.3)
    out = mix.render(decay=0.62, low=220, high=5200, predelay=0.012)
    # Keep the bottom end in the middle and off small speakers' limits.
    out = np.stack([band(out[:, c], 52) for c in range(2)], 1)
    out = np.tanh(out * 1.15) / 1.15
    out *= ramp(len(out), 0.001, 0.3)[:, None]
    save("entrance-zaffa", out, -16.5, 0.8)


# ── في صمت ──────────────────────────────────────────────────────────────────────
def footstep(weight):
    """Leather on stone, close and unhurried: heel, then sole."""
    t = axis(0.3)
    heel = np.sin(2 * np.pi * np.cumsum(58 + 60 * np.exp(-t * 60)) / SR) * np.exp(-t * 26)
    grit = band(rng.standard_normal(len(t)), 260, 1500) * np.exp(-t * 75) * 0.42
    sole = np.zeros(len(t))
    i = int(0.062 * SR)
    sole[i:] = band(rng.standard_normal(len(t) - i), 700, 3000) * np.exp(-t[:-i] * 55) * 0.13
    return (heel + grit + sole) * weight * ramp(len(t), 0.002, 0.06)


def click(high=1.0):
    """Two bits of acetate meeting."""
    t = axis(0.09)
    k = high
    ring = sum(a * np.sin(2 * np.pi * f * k * t + p) * np.exp(-t * d) for f, a, d, p in ((1480, 0.5, 120, 0), (2630, 0.6, 150, 1), (4170, 0.4, 190, 2), (6200, 0.2, 240, 0.5)))
    tick = band(rng.standard_normal(len(t)), 2500, 9000) * np.exp(-t * 420) * 0.8
    return (ring + tick) * ramp(len(t), 0.0004, 0.03)


def sparkle(top=1.0):
    t = axis(0.9)
    return sum(a * np.sin(2 * np.pi * f * top * t) * np.exp(-t * d) * np.clip((t - w) * 900, 0, 1) for f, a, d, w in
               ((3520, 0.5, 7, 0), (5274, 0.35, 8, 0.045), (7040, 0.22, 9, 0.09))) * ramp(len(t), 0.001, 0.2)


def silent():
    beats = json.loads((ROOT / "src/entrance/silent/beats.json").read_text())
    mix = Mix(5.0)
    # Night air: barely there, and it stops when the light comes on. That gap is the loudest thing here.
    t = axis(5.0)
    for pan in (-0.8, 0.8):
        air = band(rng.standard_normal(len(t)), 120, 620, 0.6)
        air *= 0.7 + 0.3 * np.sin(2 * np.pi * 0.31 * t + pan * 2)
        level = np.interp(t, [0, 0.6, 1.9, 1.99, 2.35, 3.3, 4.2, 4.6, 5.0], [0, 0.7, 1, 0, 0, 0.45, 0.7, 0.3, 0])
        mix.add(0, air * level, 0.12, pan, 0.1)
    for at, weight, pan in zip(beats["steps"], (0.4, 0.62, 0.95), (-0.18, 0.16, 0), strict=True):
        mix.add(at, footstep(weight), 0.5, pan, 0.5)
    # The lamp: a relay, then one low note that is felt more than heard.
    mix.add(beats["light"], click(0.55), 0.1, 0, 0.6)
    t = axis(1.3)
    low = np.sin(2 * np.pi * np.cumsum(43 + 46 * np.exp(-t * 13)) / SR) * np.exp(-t * 3.7)
    over = np.sin(2 * np.pi * np.cumsum(86 + 92 * np.exp(-t * 13)) / SR) * np.exp(-t * 6.5) * 0.6
    # A little of it has to survive a phone speaker.
    over += np.sin(2 * np.pi * np.cumsum(172 + 120 * np.exp(-t * 16)) / SR) * np.exp(-t * 8) * 0.3
    mix.add(beats["light"], np.tanh((low + over) * 1.3) * ramp(len(t), 0.004, 0.35), 0.46, 0, 0.22)
    # Glasses: one knock on the brow, then home.
    mix.add(beats["tap"], click(0.86), 0.24, 0.08, 0.35)
    mix.add(beats["seat"], click(0.68), 0.34, 0, 0.35)
    mix.add(beats["seat"] + 0.028, click(1.12), 0.2, 0, 0.35)
    mix.add(2.94, sparkle(), 0.085, 0.3, 0.7)
    mix.add(beats["adjust"], click(1.2), 0.15, 0.1, 0.35)
    # The cloud that had somewhere to be.
    t = axis(0.66)
    puff = band(rng.standard_normal(len(t)), 350, 1300) * np.sin(np.pi * t / 0.66) ** 2 * (0.55 + 0.45 * np.abs(np.sin(np.pi * 3 * t / 0.66)))
    mix.add(3.56, puff, 0.1, -0.1, 0.2)
    # Smoke takes him, and gives him back somewhere else.
    t = axis(0.5)
    mix.add(4.12, band(rng.standard_normal(len(t)), 180, 900) * (t / 0.5) ** 2 * ramp(len(t), 0.01, 0.05), 0.24, 0, 0.3)
    mix.add(beats["home"] - 0.02, sparkle(1.19)[: int(0.34 * SR)] * ramp(int(0.34 * SR), 0.001, 0.2), 0.09, 0.35, 0.4)
    out = mix.render(decay=1.0, low=160, high=3600, predelay=0.02)
    out *= ramp(len(out), 0.01, 0.12)[:, None]
    save("entrance-silent", out, -26.0, 0.42)


# ── وسّع يا عم ──────────────────────────────────────────────────────────────────
def engine(length, revs, load):
    """Single-cylinder two-stroke: separate pops, never quite even, through a tin exhaust."""
    t = axis(length)
    rate = np.interp(t, *revs)
    phase = np.cumsum(rate * (1 + 0.03 * np.sin(2 * np.pi * 3.3 * t))) / SR
    cycle = phase % 1
    pops = np.exp(-cycle * 9) * (0.8 + 0.2 * np.sin(2 * np.pi * phase / 2))
    x = pops * (np.sin(2 * np.pi * 128 * t) + 0.7 * np.sin(2 * np.pi * 247 * t)) + pops * rng.standard_normal(len(t)) * 0.75
    x += 0.35 * formants(buzz(rate * 2, 30), ((420, 260, 1.0), (980, 420, 0.5)))
    return np.tanh(formants(x, ((210, 170, 0.8), (520, 320, 1.0), (1250, 700, 0.55), (2600, 1500, 0.2))) * 1.6) * np.interp(t, *load)


def toot(length, rise=0.0):
    """The horn everybody knows: two reeds a wide third apart, and no manners."""
    n = int((length + 0.04) * SR)
    t = np.arange(n) / SR
    sag = (1 - 0.09 * np.exp(-t * 60)) * (1 + rise * t / max(length, 0.01))
    reeds = np.tanh(1.8 * buzz(467 * sag, 22)) + np.tanh(1.8 * buzz(589 * sag, 18))
    return formants(reeds, ((980, 500, 1.0), (1900, 700, 0.9), (3200, 1100, 0.5))) * ramp(n, 0.004, 0.03)


def screech(length):
    t = axis(length)
    u = t / length
    f = 1180 - 330 * u**2 + 26 * np.sin(2 * np.pi * 37 * t)
    tone = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR + k) * a for k, a in ((1, 1), (1.51, 0.6), (2.02, 0.45)))
    grit = band(rng.standard_normal(len(t)), 900, 5200)
    return np.tanh(tone * 0.7 + grit * 0.7) * ramp(len(t), 0.03, 0.12) * (1 - 0.4 * u)


def rattle(knocks, spread):
    """Wood on stone: crates, bread racks."""
    n = int((spread + 0.2) * SR)
    out = np.zeros(n)
    for i in range(knocks):
        t = axis(0.12)
        f = rng.uniform(260, 760)
        hit = (np.sin(2 * np.pi * f * t) * np.exp(-t * 48) + 0.6 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 75) + band(rng.standard_normal(len(t)), 700, 4200) * np.exp(-t * 120) * 0.8)
        j = int(spread * (i / knocks) ** 1.4 * SR)
        out[j : j + len(t)] += hit * rng.uniform(0.4, 1) * (1 - 0.6 * i / knocks)
    return out


def cluck(length, top):
    t = axis(length)
    u = t / length
    pitch = top * (0.72 + 0.5 * np.sin(np.pi * u**0.7)) * (1 + 0.02 * np.sin(2 * np.pi * 45 * t))
    return formants(np.tanh(2 * buzz(pitch, 16)), ((1150, 350, 1.0), (2350, 600, 0.8), (3600, 900, 0.35))) * ramp(len(t), 0.008, 0.05)


def boing():
    t = axis(0.42)
    f = 210 + 260 * t / 0.42 + 70 * np.sin(2 * np.pi * 15 * t) * np.exp(-t * 5)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.45 * np.sin(2 * np.pi * np.cumsum(f * 2.98) / SR) + 0.2 * np.sin(2 * np.pi * np.cumsum(f * 5.1) / SR)) * np.exp(-t * 7) * ramp(len(t), 0.002, 0.1)


def clank():
    t = axis(0.55)
    tin = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * d) for f, a, d in ((643, 0.6, 13), (1097, 0.6, 16), (1723, 0.5, 20), (2611, 0.35, 26), (3989, 0.2, 34)))
    return tin + band(rng.standard_normal(len(t)), 900, 7000) * np.exp(-t * 95) * 0.9


def organ(note, length):
    """The wedding-hall keyboard bolted to the roof: thin, shiny and slightly too loud."""
    n = int((length + 0.05) * SR)
    t = np.arange(n) / SR
    pitch = D * 2 * 2 ** (STEP[note] / 12) * (1 + 0.006 * np.sin(2 * np.pi * 6.2 * t) * np.clip(t * 8, 0, 1))
    pitch *= 2 ** (-0.9 * np.exp(-t * 55) / 12)
    x = np.tanh(1.4 * buzz(pitch, 14)) + 0.7 * np.tanh(1.4 * buzz(pitch * 1.006, 14))
    return formants(x, ((900, 700, 1.0), (2100, 900, 0.6), (3600, 1200, 0.3))) * ramp(n, 0.006, 0.04)


# Two bars written for this scene, in the same hijaz colour as the zaffa but nothing of its line.
RIFF = [(2.2, "D", 0.09), (2.3, "F#", 0.09), (2.4, "G", 0.18), (3.0, "A", 0.09), (3.1, "G", 0.09), (3.2, "F#", 0.18), (3.4, "G", 0.09),
        (3.5, "F#", 0.09), (3.6, "Eb", 0.18), (3.8, "D", 0.09)]


def tuktuk():
    beats = json.loads((ROOT / "src/entrance/tuktuk/beats.json").read_text())
    burst, brake, stop, pop_at, charge, home = (beats[k] for k in ("burst", "brake", "stop", "pop", "charge", "home"))
    mix = Mix(5.4)
    mix.add(0.02, engine(4.7,
            ([0, burst, 1.0, brake, stop, 3.75, 4.05, charge, 4.45, 4.7], [30, 38, 62, 70, 26, 25, 44, 70, 104, 116]),
            ([0, burst, brake, stop, 3.7, 4.05, charge, 4.4, 4.68, 4.7], [0.08, 0.2, 0.8, 0.3, 0.2, 0.6, 0.8, 1.0, 0.02, 0])), 0.55, 0, 0.16)
    for i, (at, length) in enumerate(beats["horn"]):
        # Far away, then in your ear.
        mix.add(at, toot(length, 0.02 if length > 0.2 else 0), (0.09, 0.12, 0.17, 0.17, 0.2, 0.2, 0.2, 0.22)[i], (-0.4, 0.4, 0, 0, 0, 0, 0, 0)[i], 0.45 if i < 2 else 0.16)

    def crowd(at, x, gain, room):
        i = int(at * SR)
        x = x[: len(mix.dry) - i]
        mix.dry[i : i + len(x)] += x * gain
        mix.wet[i : i + len(x)] += x * gain * room

    t = axis(0.5)
    mix.add(burst - 0.06, band(rng.standard_normal(len(t)), 400, 3800) * np.sin(np.pi * t / 0.5) ** 2, 0.18, 0, 0.3)
    crowd(0.98, shout(0.45, 9, 170, 430, 0.24), 0.3, 0.3)
    mix.add(beats["bread"], rattle(5, 0.14), 0.3, -0.6, 0.25)
    mix.add(beats["crates"], rattle(15, 0.42), 0.6, 0.6, 0.25)
    mix.add(beats["crates"] + 0.02, cluck(0.2, 760), 0.24, 0.5, 0.25)
    mix.add(beats["crates"] + 0.26, cluck(0.34, 930), 0.26, 0.1, 0.25)
    mix.add(brake, screech(stop - brake + 0.05), 0.26, 0, 0.25)
    mix.add(stop, dum(1.25), 0.95, 0, 0.2)
    mix.add(stop, crash(), 0.12, 0, 0.3)
    mix.add(stop + 0.07, rattle(4, 0.12), 0.35, -0.6, 0.25)
    mix.add(pop_at, boing(), 0.36, 0, 0.2)

    for i, (at, kind) in enumerate(beats["hits"]):
        if kind == "dum":
            mix.add(at, dum(), 0.72, 0, 0.12)
            mix.add(at, dum(1.4), 0.5, 0, 0.12)
        else:
            mix.add(at, tek(), 0.62, 0.25 if i % 2 else -0.25, 0.14)
            mix.add(at, claps(6, 0.007), 0.34, -0.3 if i % 2 else 0.3, 0.2)
    for at in np.arange(pop_at, 3.95, 0.1):
        mix.add(at, band(rng.standard_normal(int(0.04 * SR)), 6500, 14000) * np.exp(-axis(0.04) * 110), 0.13, 0.3, 0.05)
    for at, note, length in RIFF:
        mix.add(at, organ(note, length), 0.17, 0.15, 0.2)
    crowd(2.66, shout(0.5, 16, 140, 430, 0.16), 0.34, 0.3)
    for at in beats["words"]:
        mix.add(at, pop(), 0.42, 0, 0.2)
    mix.add(beats["plate"], clank(), 0.34, 0, 0.25)
    mix.add(beats["cap"], click(0.5), 0.2, 0.1, 0.2)

    # Through the screen, a skyful of dust, and one small landing.
    mix.add(charge, cluck(0.24, 1010), 0.2, -0.6, 0.3)
    t = axis(0.62)
    rush = sum(band(rng.standard_normal(len(t)), f, f * 2.4) * np.exp(-(((t / 0.62) - c) / 0.2) ** 2) for f, c in ((2200, 0.28), (1000, 0.5), (420, 0.72)))
    mix.add(charge + 0.02, rush * ramp(len(t), 0.05, 0.1), 0.42, 0, 0.2)
    mix.add(charge + 0.32, dum(1.5), 0.6, 0, 0.3)
    mix.add(home, pop(), 0.42, 0.3, 0.2)
    mix.add(home + 0.01, toot(0.07), 0.07, 0.4, 0.3)
    mix.add(home + 0.13, toot(0.09), 0.07, 0.4, 0.3)
    out = mix.render(decay=0.5, low=240, high=5000, predelay=0.01)
    out = np.stack([band(out[:, c], 55) for c in range(2)], 1)
    out = np.tanh(out * 1.15) / 1.15
    out *= ramp(len(out), 0.002, 0.25)[:, None]
    save("entrance-tuktuk", out, -16.5, 0.8)


zaffa()
silent()
tuktuk()
