"""Synthesises the three victory-celebration sounds from nothing: no samples, no recordings, no chants, no voices of real people.

The moments come from the same beats.json files the animations use, so picture and sound cannot drift.
The building blocks (filters, mix bus, brass, timpani, crowds) are the ones scripts/entrance/sounds.py uses; the sounds are new.
Run from the repository root:  python3 scripts/celebration/sounds.py [no-players|suiii|king ...]   (needs numpy and ffmpeg)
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



def click(high=1.0):
    """Two bits of acetate meeting."""
    t = axis(0.09)
    k = high
    ring = sum(a * np.sin(2 * np.pi * f * k * t + p) * np.exp(-t * d) for f, a, d, p in ((1480, 0.5, 120, 0), (2630, 0.6, 150, 1), (4170, 0.4, 190, 2), (6200, 0.2, 240, 0.5)))
    tick = band(rng.standard_normal(len(t)), 2500, 9000) * np.exp(-t * 420) * 0.8
    return (ring + tick) * ramp(len(t), 0.0004, 0.03)



def footstep(weight):
    """Leather on stone, close and unhurried: heel, then sole."""
    t = axis(0.3)
    heel = np.sin(2 * np.pi * np.cumsum(58 + 60 * np.exp(-t * 60)) / SR) * np.exp(-t * 26)
    grit = band(rng.standard_normal(len(t)), 260, 1500) * np.exp(-t * 75) * 0.42
    sole = np.zeros(len(t))
    i = int(0.062 * SR)
    sole[i:] = band(rng.standard_normal(len(t) - i), 700, 3000) * np.exp(-t[:-i] * 55) * 0.13
    return (heel + grit + sole) * weight * ramp(len(t), 0.002, 0.06)



def meow():
    """Not a purr."""
    t = axis(0.36)
    u = t / 0.36
    pitch = 560 + 520 * np.sin(np.pi * u**0.6) + 40 * np.sin(2 * np.pi * 31 * t)
    voice = np.tanh(1.8 * buzz(pitch, 18))
    mouth = np.sin(np.pi * u) ** 0.7
    return (formants(voice, ((1000, 300, 0.8), (2500, 500, 0.4))) * (1 - mouth) + formants(voice, ((1350, 400, 1.0), (2900, 700, 0.8))) * mouth) * ramp(len(t), 0.02, 0.1)



def blend(mix, at, x, gain, room):
    """Adds something that is already stereo."""
    i = int(at * SR)
    x = x[: len(mix.dry) - i]
    mix.dry[i : i + len(x)] += x * gain
    mix.wet[i : i + len(x)] += x * gain * room


# ── نجم الشباك ──────────────────────────────────────────────────────────────────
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


def slurp(length):
    """An exaggerated sip, the kind that is meant to be heard across the room."""
    t = axis(length)
    u = t / length
    pitch = 700 + 1900 * u ** 1.5
    whistle = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * 0.1 * np.sin(np.pi * u)
    wet = band(rng.standard_normal(len(t)), 600, 4500) * (0.5 + 0.5 * np.sin(2 * np.pi * (14 + 30 * u) * t + 3 * np.sin(2 * np.pi * 5 * t)) ** 2) * np.sin(np.pi * u) ** 0.8
    return (wet * 0.8 + whistle) * ramp(len(t), 0.03, 0.12)


def sigh(length):
    """The 'aaah' after a hot sip: a breath with a vowel in it."""
    t = axis(length)
    u = t / length
    voice = np.tanh(buzz(190 - 40 * u, 20))
    vowel = formants(voice, ((700, 150, 1.0), (1100, 200, 0.5), (2600, 400, 0.2)))
    return (vowel * 0.45 + band(rng.standard_normal(len(t)), 1200, 6500) * 0.16) * np.sin(np.pi * u) ** 1.4


def lamp_clunk():
    """A big floodlight switch thrown, and the arc taking its time to wake."""
    t = axis(1.2)
    clunk = thud(0.9, 70)
    hum = np.sin(2 * np.pi * 100 * t) * 0.5 + np.sin(2 * np.pi * 200 * t) * 0.3 + band(rng.standard_normal(len(t)), 800, 3200) * 0.1
    hum *= np.clip(t * 5, 0, 1) * np.exp(-t * 1.4) * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 21 * t)))
    out = hum * 0.22
    out[: len(clunk)] += clunk * 0.9
    return out * ramp(len(t), 0.001, 0.4)


def crowd_bed(length, level, low=250, high=3200, motion=0.0):
    """Thousands of people, no one of them audible."""
    t = axis(length)
    x = band(rng.standard_normal(len(t)), low, high) * (1 + motion * np.sin(2 * np.pi * 0.7 * t))
    return np.stack([x, np.roll(band(rng.standard_normal(len(t)), low, high), 300) * 0.0 + band(rng.standard_normal(len(t)), low, high)], 1) * level


def roar(length, size=1.0):
    """A lion: a big throat with a rasp in it."""
    t = axis(length)
    u = t / length
    pitch = (82 + 30 * np.sin(np.pi * u ** 0.5)) / size * (1 + 0.04 * np.sin(2 * np.pi * 23 * t))
    voice = np.tanh(2.2 * buzz(pitch, 30)) * (0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 36 * t)))
    x = formants(voice, ((330, 120, 1.0), (760, 200, 0.8), (1500, 400, 0.35))) + band(rng.standard_normal(len(t)), 500, 3500) * 0.25 * np.sin(np.pi * u)
    return x * np.sin(np.pi * u ** 0.6) ** 1.2 * ramp(len(t), 0.05, length * 0.4)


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


def trim(x, until, release=0.004):
    """Stops a sound dead, the way a cut does."""
    n = int(until * SR)
    x = x[:n].copy()
    r = int(release * SR)
    x[-r:] *= np.linspace(1, 0, r) if x.ndim == 1 else np.linspace(1, 0, r)[:, None]
    return x


def master(mix, decay, low, high, predelay, lufs, peak, name, lead=0.02):
    out = mix.render(decay=decay, low=low, high=high, predelay=predelay)
    out = np.stack([band(out[:, c], 45, 14500) for c in range(2)], 1)
    out = np.tanh(out * 1.1) / 1.1
    out = out[: int(6.1 * SR)]
    out *= ramp(len(out), lead, 0.15)[:, None]
    save(name, out, lufs, peak)


# ── مفيش لعيبة ──────────────────────────────────────────────────────────────────
def no_players():
    b = json.loads((ROOT / "src/celebration/no-players/beats.json").read_text())
    mix = Mix(6.4)
    cut = b["cut"]
    # The build-up the room was promised: a drum roll, a brass chord swelling, a rising shimmer. It stops dead.
    roll = Mix(cut + 0.2)
    t = 0.04
    while t < cut:
        u = t / cut
        roll.add(t, thud(0.55 + 0.35 * u, 105) * 0.5, 0.3 + 0.5 * u, rng.uniform(-0.3, 0.3), 0.3)
        t += 0.115 - 0.07 * u
    fanfare(roll, 0.12, (-12, -5, 0, 4, 7), cut - 0.1, 0.78, 1.1)
    roll.add(0.1, whoosh(cut - 0.1, 400, 7000, 1.0), 0.28, 0, 0.3)
    for at in (0.2, 0.34, 0.5):
        roll.add(at, sparkle(1 + at), 0.1, rng.uniform(-0.6, 0.6), 0.4)
    built = roll.render(decay=1.4, low=200, high=5200, predelay=0.02)
    built = trim(built, cut, 0.006)
    i = int(0 * SR)
    mix.dry[i : i + len(built)] += built
    # Needle off the record: the cut is the joke.
    t = axis(0.16)
    mix.add(cut - 0.01, band(rng.standard_normal(len(t)), 700, 6500) * np.exp(-t * 28) * 0.5 + np.sin(2 * np.pi * np.cumsum(2200 * np.exp(-t * 14)) / SR) * 0.12, 0.34, 0, 0.1)

    # A bare café: only what people make by moving.
    mix.add(b["chair"], scrape(0.34, 820), 0.55, -0.25, 0.25)
    mix.add(b["chair"] + 0.33, thud(0.45, 140), 0.32, -0.25, 0.2)
    mix.add(b["table"], scrape(0.2, 1200), 0.38, 0.35, 0.25)
    mix.add(b["table"] + 0.2, knock(0.9), 0.5, 0.35, 0.25)
    mix.add(b["glass"], glass_clink(0.9), 0.5, 0.35, 0.3)
    # An old desk fan starts: a motor that takes a moment, a hum with a blade ticking through it.
    fan = axis(4.5)
    spin = np.clip(fan / 0.9, 0, 1) ** 1.4
    motor = (np.sin(2 * np.pi * np.cumsum(50 + 12 * spin) / SR) * 0.4 + np.sin(2 * np.pi * np.cumsum(100 + 24 * spin) / SR) * 0.2) * spin
    air = band(rng.standard_normal(len(fan)), 300, 2800) * 0.18 * spin * (0.8 + 0.2 * np.sin(2 * np.pi * 6 * fan))
    mix.add(b["fan"], (motor + air) * ramp(len(fan), 0.5, 0.3), 0.3, 0.8, 0.15)
    mix.add(b["drop"], thud(1.0, 64), 0.7, -0.2, 0.25)
    mix.add(b["drop"] + 0.02, rustle(0.22, 0.6), 0.45, -0.2, 0.2)
    mix.add(b["seat"], scrape(0.12, 520) * 0.7, 0.3, -0.2, 0.2)
    mix.add(b["cross"], rustle(0.26, 0.5), 0.4, -0.2, 0.2)
    mix.add(b["paper"], rustle(0.62, 1.2), 0.55, 0, 0.2)
    mix.add(b["paper"] + 0.2, knock(0.7), 0.2, 0, 0.2)
    mix.add(b["lower"], rustle(0.3, 1.0), 0.4, 0, 0.2)
    mix.add(b["right"], rustle(0.12, 0.6), 0.22, 0.2, 0.2)
    mix.add(b["left"], rustle(0.12, 0.6), 0.22, -0.3, 0.2)
    for at in b["cricket"]:
        mix.add(at, cricket(), 0.3, 0.8, 0.3)
    mix.add(b["yawn"], meow()[: int(0.3 * SR)] * 0.6, 0.45, -0.6, 0.3)
    mix.add(b["reach"], glass_clink(0.7) * 0.5, 0.28, 0.2, 0.3)
    mix.add(b["lift"], rustle(0.12, 0.4), 0.18, 0, 0.2)
    mix.add(b["sip"] - 0.12, slurp(0.34), 0.55, 0, 0.2)
    mix.add(b["sip"] + 0.28, sigh(0.4), 0.28, 0, 0.3)
    mix.add(b["set"], glass_clink(1.0), 0.55, 0.3, 0.3)
    mix.add(b["clink"], glass_clink(0.8) * 0.5, 0.25, 0.4, 0.3)
    # The words are the loudest thing since the cut: hand-painted sign, slapped up.
    for key, size in (("word0", 1.1), ("word1", 1.2), ("name", 1.6)):
        at = b[key]
        mix.add(at, thud(size, 70), 0.85, 0, 0.2)
        mix.add(at, knock(1.1 - 0.15 * size), 0.55, 0, 0.2)
    mix.add(b["wave"], whoosh(0.3, 500, 4000, 0.5), 0.3, 0.3, 0.2)
    # The fan gets the last word: a gust, the paper catching it, the whole screen papered over.
    mix.add(b["gust"], whoosh(0.5, 250, 3800, 0.2), 0.55, 0.6, 0.3)
    mix.add(b["gust"] + 0.02, rustle(0.5, 1.4), 0.6, 0, 0.2)
    mix.add(b["fly"], whoosh(0.3, 300, 2500, 0.8), 0.42, 0, 0.3)
    mix.add(b["cover"] - 0.02, thud(0.9, 90), 0.5, 0, 0.3)
    mix.add(b["home"] - 0.02, thud(0.7, 110), 0.5, 0, 0.25)
    mix.add(b["home"], sparkle(0.9), 0.16, 0.2, 0.4)
    master(mix, 0.45, 220, 4800, 0.012, -16.5, 0.8, "celebration-no-players")


# ── SUIIII ──────────────────────────────────────────────────────────────────────
def suiii():
    b = json.loads((ROOT / "src/celebration/suiii/beats.json").read_text())
    mix = Mix(6.4)
    land = b["land"]
    hush0, hush1 = b["apex"] - 0.14, b["apex"] + 0.3
    # The stadium: it breathes, swells with the run, goes quiet for the jump, then explodes.
    n1 = int((hush0 - 0.2) * SR)
    bed = crowd_bed(hush0 - 0.2, 0.3, 220, 3000, 0.25)
    bed *= (0.3 + 0.9 * np.linspace(0, 1, len(bed)) ** 1.3)[:, None] * ramp(len(bed), 0.8, 0.12)[:, None]
    blend(mix, 0.2, bed, 0.55, 0.3)
    for i, at in enumerate(b["lights"]):
        mix.add(at, lamp_clunk(), 0.8 - 0.05 * i, (-0.7 + 0.47 * i), 0.3)
    # Boots on grass: two thumps a stride, quick, then a skid.
    k = b["run"]
    while k < b["stop"]:
        mix.add(k, footstep(0.75) * 0.6, 0.5, 0.0, 0.1)
        k += 0.16
    mix.add(b["stop"], whoosh(0.3, 300, 3000, 0.2), 0.3, 0, 0.2)
    # Gathering: a low rising tone and a long rush — held breath.
    t = axis(b["jump"] - b["crouch"])
    u = t / t[-1]
    mix.add(b["crouch"], (np.sin(2 * np.pi * np.cumsum(70 + 170 * u ** 2) / SR) * 0.3 + band(rng.standard_normal(len(t)), 600, 6000) * 0.15 * u) * u, 0.5, 0, 0.3)
    mix.add(b["jump"], whoosh(0.5, 200, 5000, 0.2), 0.42, 0, 0.3)
    # The hush: one held bell-like air tone, and nothing under it.
    t = axis(hush1 - hush0 + 0.1)
    mix.add(hush0, np.sin(2 * np.pi * 1040 * t) * np.sin(np.pi * t / t[-1]) ** 2 * 0.12, 1, 0, 0.5)
    # The landing: sub, turf, shockwave and everyone at once.
    mix.add(land, thud(2.6, 46), 1.0, 0, 0.3)
    mix.add(land, thud(1.0, 120), 0.6, 0, 0.2)
    t = axis(0.5)
    mix.add(land, band(rng.standard_normal(len(t)), 120, 6500) * np.exp(-t * 14), 0.7, 0, 0.35)
    blend(mix, land, shout(1.6, 40, 170, 560, 0.2, "o") * 1.0, 0.45, 0.4)
    blend(mix, land + 0.05, shout(1.2, 30, 200, 700, 0.3, "e"), 0.32, 0.4)
    blend(mix, land + 0.1, crowd_bed(2.4, 0.2, 250, 3600, 0.3) * ramp(int(2.4 * SR), 0.05, 1.2)[:, None], 0.6, 0.3)
    blend(mix, land + 0.15, applause(2.8, 60), 0.3, 0.3)
    for at, size in zip(b["fire"], (1.0, 0.9, 1.0, 1.15)):
        mix.add(at - 0.18, whoosh(0.2, 700, 4500, 0.3), 0.14, 0.0, 0.3)
        mix.add(at, burst(size), 0.5, rng.uniform(-0.7, 0.7), 0.35)
    # The word: eleven letters, each a rising plink, then a brass stack on the last.
    for i in range(11):
        at = b["word"] + i * 0.055
        mix.add(at, pluck(660 * 2 ** (i / 12 * 1.2), 0.3) * 0.7, 0.3, -0.5 + 0.1 * i, 0.3)
    fanfare(mix, b["word"] + 0.4, (-12, -5, 0, 4, 7), 0.9, 0.7, 1.15)
    mix.add(b["word"], thud(1.6, 55), 0.8, 0, 0.2)
    # Confetti cannons, the board, the point to the sky.
    mix.add(b["confetti"], thud(0.8, 90), 0.4, -0.3, 0.3)
    mix.add(b["confetti"] + 0.03, rustle(0.9, 1.3), 0.3, 0, 0.4)
    mix.add(b["board"], thud(0.8, 100), 0.35, 0, 0.3)
    mix.add(b["board"] + 0.4, bell_cluster(1180, 1.2), 0.22, 0.2, 0.4)
    mix.add(4.1, whoosh(0.34, 500, 5000, 0.2), 0.22, 0.4, 0.3)
    # The kick: a thump, and a ball that grows until it fills the world.
    mix.add(b["kick"], thud(1.2, 90), 0.65, -0.2, 0.2)
    mix.add(b["kick"], knock(1.4) * 0.5, 0.3, 0, 0.2)
    mix.add(b["kick"] + 0.02, whoosh(b["cover"] - b["kick"], 200, 6500, 1.2), 0.6, 0, 0.4)
    mix.add(b["cover"] - 0.02, thud(1.6, 60), 0.75, 0, 0.3)
    mix.add(b["home"] - 0.02, thud(0.7, 120), 0.5, 0, 0.25)
    mix.add(b["home"], sparkle(0.9), 0.16, 0.2, 0.4)
    master(mix, 0.9, 200, 4800, 0.02, -15.5, 0.8, "celebration-suiii")


# ── الملك وصل ───────────────────────────────────────────────────────────────────
def king():
    b = json.loads((ROOT / "src/celebration/king/beats.json").read_text())
    mix = Mix(6.4)
    # Doors: heavy wood on iron, grinding open, with a golden shimmer in the gap.
    mix.add(b["doors"], rumble(0.8, 30, 180, 0.4), 1.4, 0, 0.3)
    mix.add(b["doors"], scrape(0.7, 240) * 0.9, 0.8, -0.3, 0.3)
    mix.add(b["doors"] + 0.05, scrape(0.7, 260) * 0.9, 0.8, 0.3, 0.3)
    mix.add(b["doors"] + 0.7, thud(1.8, 44), 0.8, 0, 0.35)
    mix.add(b["doors"] + 0.4, sparkle(0.8), 0.14, 0, 0.5)
    # The carpet unrolls: cloth and soft thumps.
    mix.add(b["carpet"], rustle(0.6, 0.35), 0.45, 0, 0.3)
    for i in range(5):
        mix.add(b["carpet"] + 0.1 + 0.12 * i, thud(0.4, 90), 0.2, 0, 0.25)
    # Lions, each with a roar and a gold thud.
    for i, at in enumerate(b["lions"]):
        mix.add(at, thud(1.2, 58), 0.7, -0.5 + i, 0.3)
        mix.add(at + 0.05, roar(0.85, 1.0 + 0.1 * i), 0.62, -0.6 + 1.2 * i, 0.35)
        mix.add(at + 0.02, bell_cluster(330, 1.0), 0.14, -0.5 + i, 0.4)
    # The throne rises: stone grinding upward, a rising chord underneath.
    mix.add(b["throne"], rumble(0.8, 28, 140, 0.3), 0.7, 0, 0.35)
    mix.add(b["throne"], scrape(0.7, 180) * 0.7, 0.28, 0, 0.3)
    fanfare(mix, b["throne"] + 0.3, (-17, -10, -5), 0.9, 0.35, 0.5)
    mix.add(b["throne"] + 0.72, thud(1.4, 48), 0.65, 0, 0.35)
    mix.add(b["throne"] + 0.7, bell_cluster(520, 1.4), 0.2, 0, 0.4)
    # The king descends: cloth rush, a harp sweeping down, a soft landing.
    mix.add(b["descend"], whoosh(0.74, 250, 3600, 0.1), 0.4, 0, 0.3)
    for i in range(10):
        mix.add(b["descend"] + 0.05 * i, pluck(1568 * 2 ** (-i * 2 / 12), 0.7) * 0.5, 0.2, -0.5 + 0.1 * i, 0.4)
    mix.add(b["land"], thud(0.9, 80), 0.5, 0, 0.3)
    mix.add(b["land"], rustle(0.25, 0.4), 0.3, 0, 0.3)
    # The crown: a shimmer climbing for 0.6 s, a drum roll, then the peak.
    cd = b["crownLands"] - b["crown"]
    t = axis(cd)
    u = t / cd
    mix.add(b["crown"], np.sin(2 * np.pi * np.cumsum(500 * 2 ** (u * 2.2)) / SR) * 0.14 * u ** 1.5, 0.8, 0, 0.5)
    mix.add(b["crown"], whoosh(cd, 600, 9000, 1.2), 0.26, 0, 0.5)
    k = b["crown"] + 0.1
    while k < b["crownLands"] - 0.05:
        mix.add(k, thud(0.5, 105) * 0.5, 0.24 + 0.5 * (k - b["crown"]) / cd, rng.uniform(-0.3, 0.3), 0.3)
        k += 0.06
    peak = b["crownLands"]
    mix.add(peak, thud(2.4, 44), 1.0, 0, 0.4)
    mix.add(peak, timpani(0, 1.4), 0.9, 0, 0.4)
    mix.add(peak, timpani(7, 1.1), 0.6, 0.1, 0.4)
    fanfare(mix, peak + 0.01, (-24, -12, -5, 0, 4, 7, 12), 1.9, 1.1, 1.3)
    fanfare(mix, peak + 0.02, (0, 4, 7, 12, 16), 1.7, 0.7, 1.5)
    t = axis(1.4)
    mix.add(peak, band(rng.standard_normal(len(t)), 3500, 13000) * np.exp(-t * 3.2) * 0.4, 0.5, 0, 0.5)
    mix.add(peak, bell_cluster(880, 2.2), 0.3, -0.2, 0.5)
    mix.add(peak + 0.03, bell_cluster(1318, 2.0), 0.22, 0.3, 0.5)
    for i in range(14):
        mix.add(peak + 0.05 + 0.045 * i, sparkle(1.0 + 0.1 * (i % 5)), 0.08, rng.uniform(-0.8, 0.8), 0.5)
    # The words land on the brass, the name on a plucked chord.
    for key, root in (("word0", 7), ("word1", 12)):
        at = b[key]
        mix.add(at, timpani(root - 12, 1.1), 0.7, 0, 0.35)
        fanfare(mix, at, (root - 12, root - 5, root), 0.4, 0.55, 1.2)
    for i, f in enumerate((392, 494, 587, 784)):
        mix.add(b["name"] + 0.04 * i, pluck(f, 1.0), 0.32, -0.3 + 0.2 * i, 0.4)
    # Coins for show: a light, uneven rain of clinks.
    at = b["coins"]
    while at < b["retreat"] - 0.05:
        mix.add(at, coin_clink(rng.uniform(0.85, 1.2)), rng.uniform(0.09, 0.2), rng.uniform(-0.9, 0.9), 0.4)
        at += rng.uniform(0.03, 0.12)
    mix.add(b["wave"], whoosh(0.4, 400, 3500, 0.4), 0.14, 0.3, 0.3)
    # Leaving: the throne sinks, the crown flies, the doors close on the room and open on the results.
    mix.add(b["retreat"], rumble(0.5, 30, 130, 0.2), 0.5, 0, 0.35)
    mix.add(b["fly"], whoosh(0.4, 700, 8000, 0.6), 0.3, 0.3, 0.4)
    mix.add(b["fly"] + 0.05, sparkle(1.2), 0.15, 0.3, 0.5)
    mix.add(b["close"], whoosh(b["cover"] - b["close"], 120, 2500, 1.2), 0.4, 0, 0.35)
    mix.add(b["cover"] - 0.03, thud(2.2, 42), 0.95, 0, 0.4)
    mix.add(b["cover"] - 0.03, scrape(0.2, 300) * 0.4, 0.3, 0, 0.3)
    mix.add(b["open"], sparkle(0.8), 0.14, 0, 0.5)
    mix.add(b["home"] - 0.02, bell_cluster(1046, 1.0), 0.16, 0.2, 0.4)
    master(mix, 1.3, 180, 5200, 0.025, -15.0, 0.8, "celebration-king")


BUILD = {"no-players": no_players, "suiii": suiii, "king": king}
for name in sys.argv[1:] or list(BUILD):
    rng = np.random.default_rng(2026)
    BUILD[name]()
