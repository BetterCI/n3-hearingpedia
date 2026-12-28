"""Prepare listening contrasts, preserving common sections and relative levels."""
from pathlib import Path
import numpy as np
from scipy import signal, ndimage
import soundfile as sf

work = Path('artifacts/mcd')
media = Path('public/museum/invisible')
fs = 16000
rng = np.random.default_rng(127)
media.mkdir(parents=True, exist_ok=True)


def read(name):
    x, sr = sf.read(work / 'out' / (name + '.wav'))
    return signal.resample_poly(x, fs, sr) if sr != fs else x


def rms(x):
    return np.sqrt(np.mean(x ** 2))


def unit(x):
    return x / rms(x)


def fade(x, ms=10):
    x = x.copy()
    a = np.sin(np.linspace(0, np.pi / 2, int(fs * ms / 1000))) ** 2
    x[:len(a)] *= a
    x[-len(a):] *= a[::-1]
    return x


def save(name, x, level=.065, ms=10, common=None):
    # Each grain already has its own ramps. Keep all six repeats bit identical.
    if not name.startswith('repeat-'):
        x = fade(x, ms)
    x *= min(level / rms(x), .71 / np.max(abs(x))) if common is None else common
    assert x.ndim == 1 and 0 < rms(x) and max(abs(x)) < .72 and x[0] == x[-1] == 0
    sf.write(media / (name + '.wav'), x, fs, subtype='PCM_16')
    print(f'{name:25} {len(x)/fs:.2f}s  {20*np.log10(rms(x)):.1f}dBFS  peak {max(abs(x)):.3f}')


def together(items, level=.068):
    gain = min(level / max(rms(x) for x in items.values()),
               .71 / max(np.max(abs(x)) for x in items.values()))
    for name, x in items.items():
        save(name, x, common=gain)


def silence(seconds):
    return np.zeros(int(seconds * fs))


for lang in ('zh', 'en'):
    for size in (30, 60, 120, 240, 480, 960):
        save(f'quilt-{size}-{lang}', read(f'quilt-{lang}-{size}'))
    ref, sr = sf.read(work / f'pool-{lang}.wav')
    assert sr == fs
    save('quilt-ref-' + lang, ref[:46080])

    voices = {}
    for key in ('harm', 'jitter'):
        a = unit(read(f'{key}-{lang}-sine'))
        b = unit(read(f'{key}-{lang}-restoration'))
        voices[f'{key}-solo-{lang}'] = a
        voices[f'{key}-pair-{lang}'] = unit(np.pad(a, (0, len(b) - len(a))) + b)
    together(voices)
    dry = read(f'sine-{lang}_orig')
    save('model-ref-' + lang, dry)
    save('model-fit-' + lang, read(f'sine-{lang}_129_synth'))

    # Preserve the direct sound and the same tail energy in both rooms.
    tail = read('room')[1:]
    tail = tail / np.linalg.norm(tail) * 1.35
    for key, ir in [('decay', tail), ('reverse', tail[::-1])]:
        y = signal.fftconvolve(dry, np.r_[1., ir])
        save('room-' + key + '-' + lang, y, level=.065)

# The first and last claps are sample-identical across conditions.
claps = unit(read('applause'))
mask = fade(2.8 * unit(rng.normal(size=fs * 2)), 5)
claps_cut = np.r_[fade(claps[:2 * fs], 5), silence(2), fade(claps[-fs:], 5)]
gap = np.r_[fade(claps[:int(1.8 * fs)], 5), silence(2.4), fade(claps[-int(.8 * fs):], 5)]
cover = np.r_[silence(2), mask, silence(1)]
together({'crowd-mask': claps_cut + cover, 'crowd-gap': gap + cover,
          'crowd-mute': claps_cut, 'crowd-full': claps + cover}, .051)

# A fixed target in changing backgrounds versus changing both.
def grain(i):
    return unit(fade(read('grain' + str(i)), 8))


def train(first, second):
    return np.hstack([np.r_[grain(a) + (grain(b) if b else 0.), silence(.09)]
                      for a, b in zip(first, second)])


together({'repeat-fixed': train([1] * 6, range(2, 8)), 'repeat-mixed': train(range(8, 14), range(2, 8)),
          'repeat-only': train([1] * 6, [0] * 6)})

# Three non-overlapping bands of equal width. A short, identical probe
# follows each standard. Only the probe's middle band changes level.
def band(low, dur):
    x = silence(dur)
    freqs = np.fft.rfftfreq(len(x), 1/fs)
    bins = np.fft.rfft(rng.normal(size=len(x)))
    return fade(unit(np.fft.irfft(bins * ((freqs >= low) & (freqs < low + 600)))), 12)


short = band(400, .3) + band(1600, .3)
centre = band(1000, .3)
mixture = band(1000, 1.1) * 2.5 + np.pad(short, int(.4*fs))
together({'spectrum-' + key: np.r_[mixture, silence(.35), short + scale * centre, silence(.25)]
          for key, scale in [('empty', 0), ('faint', .32), ('full', 1)]})

for kind in ('metal', 'glass', 'wood', 'ceramic'):
    y = read('hit-' + kind)
    y = np.r_[silence(.045), y]
    save('hit-' + kind, np.r_[y[:12000], y], level=.044)

# Reduced one-dimensional contact model. Sample a shared corrugated strip
# at constant tangential velocity. The roller's centre clears the local
# circular footprint. Under gravity it repeatedly loses and regains contact.
dx = .00005
strip = np.arange(0, 2.3, dx)
rough = (8e-6 * rng.normal(size=len(strip)) + 125e-6 * np.sin(2 * np.pi * strip / .013 + 1.4 * np.sin(128 * strip))
         + 11e-6 * np.sin(2 * np.pi * strip / .0039) + 6e-6 * np.sin(2 * np.pi * strip / .0017))
radius = .013
offset = np.arange(-60, 61) * dx
floor = ndimage.grey_dilation(rough, structure=np.sqrt(radius ** 2 - offset ** 2) - radius)
# A larger resonant panel with the same modes under both excitations.
t = np.arange(2400)/fs
body = sum(a*np.sin(2*np.pi*f*t)*np.exp(-t*b) for f, a, b in
           [(133, 1., 64), (285, .9, 95), (448, .75, 132), (799, .52, 153),
            (1221, .31, 190), (1830, .16, 187), (2360, .1, 201)])

for speed, tag in [(.31, 'slow'), (.67, 'fast')]:
    points = np.arange(fs * 3) * speed / fs
    profile = np.interp(points, strip, rough)
    friction = np.tanh(2 * unit(np.diff(profile, prepend=profile[0])))
    track = np.interp(points, strip, floor)
    z, v = track[0], 0.
    impulse = np.zeros(len(track))
    for i, h in enumerate(track):
        v -= 9.81 / fs
        z += v / fs
        if z < h:
            rate = (h - track[max(0, i - 1)]) * fs
            impulse[i] = max(0, rate - v)
            v += 1.16 * impulse[i]
            z = h
    for method, force in [('roll', unit(impulse) + .008 * unit(friction)), ('slide', friction + .04 * unit(profile))]:
        y = signal.fftconvolve(fade(force, 80), body)
        if method == 'slide':
            y += .39 * rms(y) * unit(np.pad(fade(friction, 80), (0, len(body)-1)))
        save(method + '-' + tag, y, level=.048)

for name, stem in [('fit', 'texture'), ('ref', 'rain'), ('noise', 'sm_noise_rain')]:
    save('rain-' + name, read(stem)[:fs * 3], level=.022)
