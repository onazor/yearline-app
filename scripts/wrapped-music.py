# makes the music of the yearly story, public/wrapped.m4a, from nothing but sine waves and noise, so it has no copyright of others
# run it with: python3 scripts/wrapped-music.py (needs numpy, scipy, and ffmpeg)
import subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

rate, bpm, bars = 44100, 100, 40
beat = 60 / bpm
length = int((bars * 4 * beat + 3) * rate)
random = np.random.default_rng(2026)
dry, wet = np.zeros((length, 2)), np.zeros((length, 2))  # wet goes through the echo of a room
drums = np.zeros((length, 2))

hz = lambda note: 440 * 2 ** ((note - 69) / 12)
seconds = lambda duration: np.arange(int(duration * rate)) / rate
low = lambda sound, cut: sosfilt(butter(2, cut, "low", fs=rate, output="sos"), sound)
high = lambda sound, cut: sosfilt(butter(2, cut, "high", fs=rate, output="sos"), sound)

def put(track, at_beat, sound, volume, side=0.0):
    start = int(at_beat * beat * rate)
    end = min(length, start + len(sound))
    if start < length: track[start:end] += sound[: end - start, None] * volume * np.array([min(1, 1 - side), min(1, 1 + side)])

def keys(note, duration):
    # a soft electric piano: a tone whose brightness fades faster than its body
    t = seconds(duration + 0.6)
    tone = np.sin(2 * np.pi * hz(note) * t + 1.4 * np.exp(-t * 5) * np.sin(2 * np.pi * hz(note) * t)) + 0.12 * np.exp(-t * 9) * np.sin(2 * np.pi * hz(note) * 7 * t)
    return tone * np.minimum(1, t / 0.008) * np.exp(-t * 0.9) * np.clip((duration + 0.6 - t) / 0.6, 0, 1)

def pluck(note):
    # a wooden bar, like a marimba
    t = seconds(0.9)
    return (np.sin(2 * np.pi * hz(note) * t) * np.exp(-t * 7) + 0.35 * np.sin(2 * np.pi * hz(note) * 3.93 * t) * np.exp(-t * 24)) * np.minimum(1, t / 0.002)

def bass(note, duration):
    t = seconds(duration)
    tone = np.sin(2 * np.pi * hz(note) * t) + 0.35 * np.sin(4 * np.pi * hz(note) * t) + 0.12 * np.sin(6 * np.pi * hz(note) * t)
    return tone * np.minimum(1, t / 0.006) * np.exp(-t * 1.6) * np.clip((duration - t) / 0.04, 0, 1)

def bell(note, duration):
    t = seconds(duration + 1)
    return (np.sin(2 * np.pi * hz(note) * t + 0.9 * np.exp(-t * 3) * np.sin(2 * np.pi * hz(note) * 2 * t)) * np.exp(-t * 2.2) + 0.2 * np.sin(4 * np.pi * hz(note) * t) * np.exp(-t * 4)) * np.minimum(1, t / 0.005) * np.clip((duration + 1 - t) / 0.3, 0, 1)

t = seconds(0.32)
kick = np.sin(2 * np.pi * (48 * t + 95 / 28 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
t = seconds(0.22)
clap = high(low(random.normal(size=len(t)), 5200), 900) * sum(np.where(t >= d, np.exp(-(t - d) * (60 if d < 0.02 else 24)), 0) for d in (0, 0.011, 0.023)) * 0.5
t = seconds(0.06)
hat = high(random.normal(size=len(t)), 7500) * np.exp(-t * 75)
t = seconds(0.12)
shaker = high(low(random.normal(size=len(t)), 9000), 4500) * np.sin(np.pi * t / 0.12) ** 2

# F major 9, A minor 7, D minor 9, B flat major 9, and a second ending that leads back
chords = [(41, [57, 60, 64, 67]), (45, [55, 60, 64, 67]), (38, [57, 60, 64, 65]), (46, [57, 60, 62, 65]), (41, [57, 60, 64, 67]), (45, [55, 60, 64, 69]), (43, [58, 62, 65, 69]), (48, [58, 62, 65, 67])]
pattern = [0, 2, 1, 3, 2, 1, 3, 2]
melody = [(0, 72, 1), (1, 76, 0.5), (1.5, 77, 1.5), (3.5, 76, 0.5), (4, 72, 2), (6.5, 69, 0.5), (7, 72, 1), (8, 74, 1), (9, 77, 0.5), (9.5, 76, 1.5), (11.5, 74, 0.5), (12, 72, 1.5), (13.5, 69, 0.5), (14, 67, 2),
          (16, 72, 1), (17, 76, 0.5), (17.5, 79, 1.5), (19.5, 77, 0.5), (20, 76, 2), (22.5, 72, 0.5), (23, 76, 1), (24, 77, 1), (25, 76, 0.5), (25.5, 74, 1.5), (27.5, 72, 0.5), (28, 74, 1.5), (29.5, 76, 0.5), (30, 79, 2)]

for bar in range(bars):
    root, notes = chords[bar % 8]
    start = bar * 4
    full = 8 <= bar < 16 or 20 <= bar < 36
    ending = bar >= 36
    for i, note in enumerate(notes):
        for at, long, loud in ((0, 1.4, 1), (1.5, 0.9, 0.75), (2.75, 1.1, 0.8)) if full else ((0, 3.6, 1),):
            sound = keys(note, long * beat)
            put(dry, start + at + i * 0.012, sound, 0.075 * loud, (i - 1.5) * 0.18)
            put(wet, start + at + i * 0.012, sound, 0.05 * loud)
    if not ending:
        for i, step in enumerate(pattern):
            if bar < 4 and i % 2: continue
            sound = pluck(notes[step] + 12)
            put(dry, start + i / 2, sound, 0.1 * (1 if i % 4 == 0 else 0.7), 0.45 if i % 2 else -0.45)
            put(wet, start + i / 2, sound, 0.09)
    if 4 <= bar < 16 or 20 <= bar < 38:
        for at, long, up in ((0, 1.3, 0), (1.5, 0.45, 0), (2.5, 0.45, 12), (3, 0.9, 7)) if full else ((0, 2.5, 0), (3, 0.9, 7)): put(dry, start + at, bass(root + up - (12 if root + up > 52 else 0), long * beat), 0.3)
    if full:
        for at in range(4): put(drums, start + at, kick, 0.62)
        for at in (1, 3): put(drums, start + at, clap, 0.3); put(wet, start + at, clap, 0.06)
    if 4 <= bar < 36 and not 16 <= bar < 18:
        for i in range(8): put(drums, start + i / 2 + (0.03 if i % 2 else 0), hat, 0.085 if i % 2 else 0.04, 0.2)
        for i in range(16) if full else (): put(drums, start + i / 4, shaker, 0.05 if i % 4 == 2 else 0.025, -0.3)
for first in (20, 28):
    for at, note, long in melody:
        sound = bell(note + 12, long * beat)
        put(dry, first * 4 + at, sound, 0.075, 0.12); put(wet, first * 4 + at, sound, 0.09)

# the room: noise that fades within two seconds
t = seconds(2)
for side in range(2):
    room = low(random.normal(size=len(t)), 4200) * np.exp(-t * 3.4)
    dry[:, side] += fftconvolve(wet[:, side], room / np.sqrt(np.sum(room ** 2)))[:length] * 0.55

# the other sounds step back for a moment at each kick
duck = np.ones(length)
for bar in [*range(8, 16), *range(20, 36)]:
    for at in range(4):
        start = int((bar * 4 + at) * beat * rate)
        t = seconds(0.3)
        duck[start:start + len(t)] = 1 - 0.38 * np.exp(-t * 11)
mix = high((dry * duck[:, None] + drums).T, 28).T
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.5)
mix *= np.clip((length - np.arange(length)) / (2.5 * rate), 0, 1)[:, None]
with tempfile.NamedTemporaryFile(suffix=".wav") as file:
    wavfile.write(file.name, rate, (mix / np.max(np.abs(mix)) * 0.89 * 32767).astype(np.int16))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", file.name, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-map_metadata", "-1", "public/wrapped.m4a"], check=True)
