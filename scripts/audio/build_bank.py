#!/usr/bin/env python3
"""Offline builder for assets/audio/*.mp3 and src/audio/audio-bank.js. Not part of the game or of CI.

usage: python3 scripts/audio/build_bank.py <folder holding clones of the source repositories>

Needs numpy, scipy and ffmpeg. Every source is CC0 or Unlicense; docs/AUDIO_ASSETS.md lists them.
Each bank is one mono MP3: a click near the start, then every sound one after another. The game
finds the click after decoding, so slice positions stay right whatever delay a decoder adds.
Loops are stored with their own continuation on both sides, so they repeat without a gap.
"""
import hashlib, json, os, subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
SRC = os.path.abspath(sys.argv[1])
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'audio')
rng = np.random.default_rng(20261225)
used = {}

DRUMS = 'virtuosity_drums/Samples'
PERC = 'world-percussion/samples'
GTR = 'karoryfer.black-and-green-guitars/Samples/green'
BASS = 'karoryfer.growlybass/sustain'
PAN = 'jlearman.SteelDrum/flac'
SAX = 'karoryfer.weresax/Samples/alto'
BRASS = 'synth-brass-1/samples'
WATER = 'opengameart-sound-effect-10/40-cc0-water-splash-slime-sfx/water-splash-slime-sfx'
CAR = 'opengameart-sound-effect-11/racing-car-engine-sound-loops'
GULL = 'opengameart-sound-effect-10/solo-seagull-sound-effects'
CHEER = 'opengameart-sound-effect-8/cheers-0'


def load(rel):
    path = os.path.join(SRC, rel)
    used[rel] = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(float)


def n(sec): return int(round(sec * SR))
def t(sec): return np.arange(n(sec)) / SR
def norm(x, peak=0.9): return x * (peak / (np.abs(x).max() + 1e-12))
def sos(x, kind, freq, order=2): return signal.sosfilt(signal.butter(order, freq, kind, fs=SR, output='sos'), x)
def hp(x, f, o=2): return sos(x, 'highpass', f, o)
def lp(x, f, o=2): return sos(x, 'lowpass', f, o)
def bp(x, a, b, o=2): return sos(x, 'bandpass', [a, b], o)
def drive(x, k): return np.tanh(x * k) / np.tanh(k)


def peak_eq(x, f, gain_db, q=1.0):
    a = 10 ** (gain_db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b0, b1, b2, a0, a1, a2 = 1 + al * a, -2 * c, 1 - al * a, 1 + al / a, -2 * c, 1 - al / a
    return signal.lfilter([b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0], x)


def trim(x, level=0.02, pre=0.002):
    on = int(np.argmax(np.abs(x) > level * np.abs(x).max()))
    return x[max(0, on - n(pre)):]


def cut(x, sec, fade=0.06):
    x = x[:n(sec)].copy()
    if len(x) < n(sec): x = np.pad(x, (0, n(sec) - len(x)))
    f = n(fade); x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    a = n(0.0015); x[:a] *= np.linspace(0, 1, a)
    return x


def pitch(x, semis):
    r = 2 ** (semis / 12)
    return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)


def add(*parts):
    out = np.zeros(max(len(p) for p in parts))
    for p in parts: out[:len(p)] += p
    return out


def at(x, sec): return np.concatenate([np.zeros(n(sec)), x])


def noise(sec): return rng.standard_normal(n(sec))


def loop_noise(sec, shape):
    """Noise that repeats exactly after sec: random phases under a chosen spectrum."""
    size = n(sec); fr = np.fft.rfftfreq(size, 1 / SR)
    spec = shape(np.maximum(fr, 1)) * np.exp(2j * np.pi * rng.random(len(fr)))
    spec[0] = 0
    return norm(np.fft.irfft(spec, size))


def make_loop(x, sec, fade):
    """Cross-fades the end of a recording into its start."""
    size, f = n(sec), n(fade)
    y = x[:size + f].copy(); w = np.sqrt(np.linspace(0, 1, f))
    y[:f] = y[:f] * w + y[size:size + f] * w[::-1]
    return y[:size]


# ---------------------------------------------------------------- instruments (music bank)
def kit(name, close, sec, wet=0.5, pre=lambda x: x):
    folder = {'kick': 'kick', 'snare': 'snare', 'hh': 'hh', 'crash': 'crash', 'ltom': 'ltom', 'htom': 'htom', 'ride': 'ride'}[name.split('_')[0]]
    mics = [('mid', 0.7), ('oh', wet), ('room', wet * 0.7)] + ([(close, 1.0)] if close else [])
    x = add(*[g * load(f'{DRUMS}/{m}/{folder}/{m}_{name}.flac') for m, g in mics])
    return cut(trim(pre(x)), sec, min(0.12, sec * 0.4))


music = []   # (name, audio, root midi or None, loop)
def m(name, x, root=None, loop=False, peak=0.89): music.append((name, norm(x, peak), root, loop))


punch = lambda k: (lambda x: drive(norm(x), k))
m('kick', punch(1.8)(peak_eq(peak_eq(kit('kick_snon_vl4_rr2', 'kickmic', 0.34, 0.25), 62, 5, 1.1), 3200, 5, 1.0)))
m('snare', punch(1.7)(peak_eq(peak_eq(kit('snare_center_vl30', 'snaremic', 0.36, 0.55), 210, 3), 4500, 4)))
m('ghost', kit('snare_center_vl8', 'snaremic', 0.16, 0.3))
m('stick', kit('snare_crossstick_vl14', 'snaremic', 0.18, 0.4))
m('hat', hp(kit('hh_closed_vl3_rr1', None, 0.10, 0.6), 500))
m('hat2', hp(kit('hh_closed_vl2_rr2', None, 0.09, 0.6), 500))
m('open', hp(kit('hh_open_vl3_rr1', None, 0.42, 0.6), 500))
m('ride', hp(kit('ride_bell_vl3_rr1', None, 0.5, 0.6), 300))
m('crash', hp(kit('crash_crash_vl3_rr1', None, 1.7, 0.8), 250))
m('tomhi', punch(1.4)(kit('htom_center_vl14', None, 0.42, 0.5)))
m('tomlo', punch(1.4)(kit('ltom_center_vl14', None, 0.55, 0.5)))
m('conga', cut(trim(load(f'{PERC}/HighConga/v3_01_01.flac')), 0.30))
m('tumba', cut(trim(load(f'{PERC}/LowConga/v4_01_01.flac')), 0.38))
m('slap', cut(trim(peak_eq(load(f'{PERC}/MutedConga/High_v2_02_02.flac'), 1800, 6)), 0.16))
m('shaker', cut(trim(load(f'{PERC}/EggShaker/slow_01.wav')), 0.11, 0.03))
m('clave', cut(trim(load(f'{PERC}/Claves/02.flac')), 0.16))
m('clap', cut(trim(load(f'{PERC}/HandClap/01_07.flac')), 0.22))
m('tamb', cut(trim(load(f'{PERC}/Tambourine/01_01.flac')), 0.20))

for file, root in (('e2', 28.26), ('a2', 32.95), ('eb3', 39.01), ('a3', 44.96)):
    x = trim(load(f'{BASS}/{file}_f_rr1.wav'))[:n(1.2)]
    x = add(0.75 * lp(drive(norm(x), 1.6), 900), 0.55 * bp(drive(norm(x), 5), 500, 3200))   # audible on phone speakers too
    m(f'bass{int(round(root))}', cut(x, 0.85, 0.12), root)

def amp(x): return peak_eq(lp(hp(drive(norm(x), 1.8), 180), 7000), 2600, 4)
for file, root in (('e4', 52.10), ('a4', 57.05), ('d5', 61.91), ('g5', 67.06), ('c6', 71.98)):
    m(f'chank{int(round(root))}', cut(amp(trim(load(f'{GTR}/stac/staccato_{file}_rr1.wav'))), 0.26, 0.09), root)

def surf(x):
    """Lead guitar with tremolo picking room: a short comb of springs."""
    x = np.concatenate([amp(x), np.zeros(n(0.3))]); y = x.copy()
    for d, g in ((0.031, 0.32), (0.047, 0.26), (0.071, 0.2), (0.103, 0.15), (0.149, 0.1)):
        y[n(d):] += g * bp(x, 500, 4200)[:-n(d)]
    return y
for file, root in (('e5', 64.04), ('b5', 70.97), ('g6', 78.91)):
    m(f'lead{int(round(root))}', cut(surf(trim(load(f'{GTR}/ord/twang_{file}_f_rr1.wav'))[:n(1.1)]), 1.05, 0.35), root)

def cab(x): return lp(peak_eq(hp(x, 85), 2300, 5, 0.8), 4600, 3)
def power(files, sec, k=9):
    x = add(*[norm(trim(load(f'{GTR}/{f}')))[:n(sec + 0.1)] * g for f, g in files])
    x = cab(drive(hp(norm(x), 95), k))
    return cut(x * np.exp(-np.arange(len(x)) / SR * 0.9), sec, min(0.25, sec * 0.5))
m('power40', power([('ord/twang_e3_f_rr1.wav', 1), ('ord/twang_b3_f_rr1.wav', .8), ('ord/twang_e4_f_rr1.wav', .5)], 1.25), 40.1)
m('power45', power([('ord/twang_a3_f_rr1.wav', 1), ('ord/twang_e4_f_rr1.wav', .8), ('ord/twang_a4_f_rr1.wav', .5)], 1.25), 45.05)
m('chug40', power([('stac/staccato_e3_rr1.wav', 1), ('stac/staccato_b3_rr1.wav', .8)], 0.2, 7), 40.1)

for file, root in (('060__C4', 60.09), ('067__G4', 67.01), ('072__C5', 71.93), ('079__G5', 79.12)):
    x = load(f'{PAN}/SteelDrum_{file}_4.flac')
    m(f'pan{int(round(root))}', cut(trim(x), 0.95, 0.3), root)

def section(sax, brass, up, root):
    """Horn section: alto sax, a second take a touch sharp, and a synth brass double."""
    a = norm(trim(load(f'{SAX}/{sax}_f_rr1_cnd.wav'))[:n(1.3)])
    b = norm(trim(pitch(load(f'{BRASS}/{brass}.flac')[:n(2.5)], up))[:n(1.3)])
    x = add(a, 0.5 * at(pitch(a, 0.09), 0.008), 0.62 * b, 0.4 * at(pitch(b, -0.07), 0.011))
    return cut(peak_eq(hp(drive(norm(x), 1.5), 160), 2200, 3), 0.85, 0.12)
m('horn60', section('c3', 'C4', 0.14, 60), 60.0)
m('horn67', section('g3', 'F#4', 1.0, 67), 67.02)
m('horn74', section('d4', 'C5', 1.94, 74), 74.0)
m('horn80', section('ab4', 'C6', -4.04, 80), 80.0)

def bell(midi, sec):
    f = 440 * 2 ** ((midi - 69) / 12); tt = t(sec)
    mod = 2.4 * np.exp(-tt * 7) * np.sin(2 * np.pi * f * 3.5 * tt)
    x = np.exp(-tt * 3.6) * np.sin(2 * np.pi * f * tt + mod) + 0.35 * np.exp(-tt * 5) * np.sin(2 * np.pi * f * 2.003 * tt)
    return cut(x, sec, 0.3)
m('bell72', bell(72, 1.15), 72); m('bell84', bell(84, 1.0), 84)

def marimba(midi, sec):
    f = 440 * 2 ** ((midi - 69) / 12); tt = t(sec)
    x = np.exp(-tt * 7) * np.sin(2 * np.pi * f * tt) + 0.3 * np.exp(-tt * 18) * np.sin(2 * np.pi * f * 3.93 * tt) \
        + 0.14 * np.exp(-tt * 38) * np.sin(2 * np.pi * f * 9.5 * tt)
    return cut(x + 0.1 * bp(noise(sec), 700, 2500) * np.exp(-tt * 160), sec, 0.12)
m('wood60', marimba(60, 0.5), 60); m('wood74', marimba(74, 0.4), 74)

def pad(midi, sec=1.6):
    """Detuned saws whose partials all fit the loop length, so it repeats exactly."""
    f0 = 440 * 2 ** ((midi - 69) / 12); tt = t(sec); x = np.zeros(len(tt))
    for cents in (-11, -4, 5, 12):
        f = round(f0 * 2 ** (cents / 1200) * sec) / sec; ph = rng.random() * 6.28
        for k in range(1, 40):
            if f * k > 5200: break
            x += np.sin(2 * np.pi * f * k * tt + ph * k) / k * (1 / (1 + (f * k / 1500) ** 2))
    return x
m('pad55', pad(55), 55, True); m('pad67', pad(67), 67, True)

# ---------------------------------------------------------------- sound effects
sfx = []
def s(name, x, root=None, loop=False, peak=0.89): sfx.append((name, norm(x, peak), root, loop))

def engine(rpm, sec, car, car_f):
    """Four-stroke triple under a hull: firing pulses through two exhaust resonances, plus the recorded car loop."""
    cycles = max(4, int(round(rpm / 60 * 0.5 * sec / 1)))          # one cycle = two turns = three firings
    size = n(cycles / (rpm / 120)); x = np.zeros(size)
    for c in range(cycles):
        for cyl in range(3):
            p = int((c + (cyl + rng.normal(0, .012)) / 3) * size / cycles) % size
            x[p] += 1 + rng.normal(0, .09) + (0.16 if cyl == 0 else 0)
    y = np.tile(x, 3)
    body = sum(g * signal.lfilter(*signal.iirpeak(f, q, fs=SR), y) for f, q, g in ((rpm / 40, 1.4, 1.0), (330, 1.6, 1.1), (760, 1.8, 0.8), (1700, 2.2, 0.5)))
    gargle = bp(np.tile(rng.standard_normal(size), 3), 250, 2600) * (0.3 + np.abs(lp(np.tile(x, 3), 90)) / (np.abs(lp(x, 90)).max() + 1e-9))
    out = drive(norm(body) * 0.9 + 0.10 * norm(gargle), 2.2)
    rec = norm(load(f'{CAR}/{car}.wav')); rec = pitch(np.tile(rec, 8), 12 * np.log2((rpm / 40) / car_f))
    rec = drive(rec, 3.0)[:size + n(0.12)]
    out = norm(out[size:2 * size]) * 0.8 + 0.42 * norm(make_loop(rec, size / SR, 0.1))[:size]
    return lp(np.tile(out, 3), 6500)[size:2 * size]
s('engineLow', engine(2600, 1.2, 'loop_1_0', 59.6), 65.0, True)          # root = firing frequency in Hz
s('engineHigh', engine(6800, 0.9, 'loop_5_0', 76.4), 170.0, True)

def jet(sec=1.4):
    x = loop_noise(sec, lambda f: 1 / (1 + ((f - 1500) / 900) ** 2) + 0.35 / (1 + ((f - 420) / 200) ** 2))
    tt = t(sec); whine = sum(np.sin(2 * np.pi * round(fr * sec) / sec * tt + 0.6 * np.sin(2 * np.pi * 5 / sec * tt)) * g
                             for fr, g in ((610, .10), (1220, .07), (1835, .05)))
    return x + whine
s('jet', jet(), None, True)

water = load(f'{WATER}/loop_rain.ogg'); lap = load(f'{WATER}/loop_water_02.ogg')
rush = norm(make_loop(water, 2.6, 0.5)) * 0.8 + 0.6 * loop_noise(2.6, lambda f: f ** -0.6 / (1 + (f / 5200) ** 4) * (f > 180))
s('rush', rush, None, True)
sea_t = t(5.6)
swell = 0.45 + 0.55 * (0.5 - 0.5 * np.cos(2 * np.pi * sea_t / 2.8 + 0.7 * np.sin(2 * np.pi * sea_t / 5.6)))
sea = 0.55 * norm(make_loop(lap, 5.6, 0.8)) + 0.8 * swell * loop_noise(5.6, lambda f: f ** -0.75 / (1 + (f / 3400) ** 3) * (f > 90))
s('sea', sea, None, True)

def splash(files, sec, thump, body):
    parts = [norm(trim(load(f'{WATER}/{f}.ogg'), 0.05)) * g for f, g in files]
    tt = t(sec)
    parts.append(thump * np.sin(2 * np.pi * (52 * tt + 34 * (1 - np.exp(-tt * 14)) / 14 * 2)) * np.exp(-tt * 9))
    parts.append(body * lp(hp(noise(sec), 300), 5200) * np.minimum(1, tt / 0.012) * np.exp(-tt * 5.5) * 0.4)
    return cut(drive(norm(add(*parts)), 1.5), sec, 0.35)
s('splashBig', splash([('splash_11', 1), ('splash_07', .7), ('splash_04', .7)], 1.35, 0.9, 0.7))
s('splashMid', splash([('splash_05', 1), ('splash_12', .6)], 0.95, 0.45, 0.4))
s('splashSmall', splash([('splash_02', 1)], 0.6, 0.12, 0.15))
s('spray', cut(hp(norm(trim(load(f'{WATER}/splash_01.ogg'), 0.05)), 700), 0.8, 0.35))

def sweep_noise(sec, f_of_t, width, env):
    """Noise through a moving band, block by block."""
    x = noise(sec); size = 1024; hop = 256; win = np.hanning(size); out = np.zeros(len(x) + size); fr = np.fft.rfftfreq(size, 1 / SR)
    for i in range(0, len(x) - size, hop):
        c = f_of_t(i / SR); shape = np.exp(-((np.log2(np.maximum(fr, 20) / c)) / width) ** 2)
        out[i:i + size] += np.fft.irfft(np.fft.rfft(x[i:i + size] * win) * shape) * win
    return norm(out[:len(x)]) * env(t(sec))
def boost():
    sec = 1.15; tt = t(sec)
    air = sweep_noise(sec, lambda q: 350 * 2 ** (3.4 * min(1, q / 0.42)), 0.75, lambda q: np.minimum(1, q / 0.05) * np.exp(-np.maximum(0, q - 0.4) * 4.2))
    f = 90 * 2 ** (2.1 * np.minimum(1, tt / 0.35)); tone = np.sin(2 * np.pi * np.cumsum(f) / SR); tone = drive(tone, 2.5) * np.exp(-tt * 4)
    hit = np.sin(2 * np.pi * 60 * tt) * np.exp(-tt * 13)
    return cut(drive(air + 0.32 * lp(tone, 1800) + 0.6 * hit, 1.4), sec, 0.3)
s('boost', boost())

def flyby():
    sec = 0.75; env = lambda q: np.exp(-((q - 0.30) / 0.15) ** 2)
    air = sweep_noise(sec, lambda q: 1900 * 2 ** (-1.5 * q / sec), 0.9, env); tt = t(sec)
    f = 215 * (1 - 0.22 / (1 + np.exp(-(tt - 0.3) * 18))); buzz = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR)
    return cut(air + 0.4 * bp(buzz, 180, 2400) * env(tt), sec, 0.2)
s('flyby', flyby())

def steel(midi, sec, gain=1.0):
    files = ((60.09, '060__C4'), (67.01, '067__G4'), (71.93, '072__C5'), (79.12, '079__G5'))
    root, file = min(files, key=lambda f: abs(f[0] - midi))
    return gain * cut(norm(trim(pitch(load(f'{PAN}/SteelDrum_{file}_4.flac'), midi - root))), sec, sec * 0.45)
def horns(midis, sec, dly=0.0):
    out = []
    for i, midi in enumerate(midis):
        file, brass, root, broot = min((('c3', 'C4', 60.0, 59.86), ('g3', 'F#4', 67.02, 66.02), ('d4', 'C5', 74.0, 72.06)), key=lambda f: abs(f[2] - midi))
        a = norm(trim(pitch(load(f'{SAX}/{file}_f_rr1_cnd.wav')[:n(2)], midi - root)))
        b = norm(trim(pitch(load(f'{BRASS}/{brass}.flac')[:n(3)], midi - broot)))
        out.append(at(cut(a + 0.8 * b[:len(a)], sec, min(0.18, sec * 0.4)), dly * i))
    return drive(norm(add(*out)), 1.6)
tom = lambda sec: norm(kit('ltom_center_vl14', None, sec, 0.4))
cym = lambda sec: norm(hp(kit('crash_crash_vl3_rr1', None, sec, 0.8), 300))
s('count', add(steel(67, 0.4), 0.8 * tom(0.4), 0.25 * cut(hp(noise(0.05), 3000), 0.05, 0.03)))
s('go', add(horns((60, 67, 72, 76), 0.62), 0.55 * cym(1.1), 0.7 * tom(0.5), 0.5 * steel(79, 0.6)))
s('gate', add(steel(76, 0.5, .8), at(steel(83, 0.6), 0.075)))
s('lap', add(steel(72, 0.4, .8), at(steel(76, 0.4, .8), 0.09), at(steel(79, 0.4, .9), 0.18), at(steel(84, 0.7), 0.27)))
s('finalLap', add(horns((67, 72, 76), 0.2), at(horns((67, 72, 76), 0.2), 0.19), at(horns((69, 74, 78), 0.62), 0.38), at(0.4 * cym(0.9), 0.38)))
s('up', add(steel(79, 0.22, .8), at(steel(84, 0.4), 0.07)))
s('down', add(steel(67, 0.22, .8), at(steel(62, 0.35), 0.08)))
s('tap', cut(norm(trim(load(f'{PERC}/Claves/02.flac'))) * 0.6 + 0.5 * steel(84, 0.1)[:n(0.1)].sum() * 0, 0.07, 0.04), peak=0.6)
s('cheer', cut(trim(peak_eq(hp(load(f'{CHEER}/cheers_1.ogg'), 180), 2500, 5), 0.05), 1.75, 0.5))
s('gullA', cut(trim(hp(load(f'{GULL}/Seagull Ambient 4.wav'), 500), 0.06), 0.85, 0.25))
s('gullB', cut(trim(hp(load(f'{GULL}/Seagull Ambient 5.wav'), 500), 0.06), 1.15, 0.3))

# ---------------------------------------------------------------- write
PAD = 0.12      # continuation stored on both sides of a loop
GAP = 0.05
def write(kind, items, quality):
    out = [np.zeros(n(0.06))]; click = np.zeros(n(0.06)); click[:n(0.0008)] = 0.95; out.append(click)
    pos = n(0.12); table = {}
    for name, x, root, loop in items:
        if loop: x = np.concatenate([x[-n(PAD):], x, x[:n(PAD)]])
        start = pos / SR + (PAD if loop else 0); length = len(x) / SR - (2 * PAD if loop else 0)
        row = [round(start - 0.06, 5), round(length, 5)]           # measured from the click
        if root is not None or loop: row.append(root if root is not None else 0)
        if loop: row.append(1)
        table[name] = row
        out += [x, np.zeros(n(GAP))]; pos += len(x) + n(GAP)
    mix = np.concatenate(out).astype(np.float32)
    path = os.path.join(OUT, f'{kind}.mp3'); os.makedirs(OUT, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', '-b:a', quality, '-compression_level', '0', '-id3v2_version', '0', '-write_id3v1', '0', path], input=mix.tobytes(), check=True)
    data = open(path, 'rb').read()
    print(kind, len(items), 'sounds', round(len(mix) / SR, 1), 's', len(data), 'bytes')
    return {'file': f'assets/audio/{kind}.mp3', 'version': hashlib.sha256(data).hexdigest()[:10], 'seconds': round(len(mix) / SR, 3), 'bytes': len(data), 'sounds': table}

banks = {'sfx': write('sfx', sfx, '56k'), 'music': write('music', music, '56k')}
rows = lambda b: ',\n'.join('        ' + json.dumps(k) + ': ' + json.dumps(v) for k, v in b['sounds'].items())
js = ["// Generated by scripts/audio/build_bank.py. Do not edit by hand.",
      "// Where each sound sits in assets/audio/*.mp3: [seconds after the click, length, root (midi note, or Hz for engines), loop].",
      "(function (root) {", "  'use strict';", "  const banks = {"]
for i, (kind, b) in enumerate(banks.items()):
    js += [f"    {kind}: {{", f"      file: '{b['file']}', version: '{b['version']}', seconds: {b['seconds']}, bytes: {b['bytes']},", "      sounds: {", rows(b), "      }", "    }" + (',' if i == 0 else '')]
js += ["  };", "  if (typeof module !== 'undefined' && module.exports) module.exports = banks;", "  root.JETSKI_AUDIO_BANK = banks;", "})(typeof window !== 'undefined' ? window : globalThis);", ""]
open(os.path.join(ROOT, 'src', 'audio', 'audio-bank.js'), 'w').write('\n'.join(js))
open(os.path.join(OUT, 'SOURCES-SHA256.txt'), 'w').write(''.join(f'{h}  {p}\n' for p, h in sorted(used.items())))
