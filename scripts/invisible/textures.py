"""Build reproducible source textures. No recorded rain, crowds or paper demos."""
from pathlib import Path
import numpy as np
from scipy import signal
import soundfile as sf

out = Path("artifacts/mcd/out")
out.mkdir(parents=True, exist_ok=True)
fs = 20000
n = fs * 5
rng = np.random.default_rng(6551)


def filtered(x, lo, hi):
    return signal.sosfilt(signal.butter(3, (lo, hi), fs=fs, btype="bandpass", output="sos"), x)


rain = filtered(rng.normal(size=n), 650, 7600) * .13
applause = np.zeros(n)
for _ in range(1600):
    i = rng.integers(n - 1000)
    t = np.arange(1000) / fs
    f = rng.uniform(600, 5000)
    a = rng.exponential(.24)
    rain[i:i + len(t)] += a * np.exp(-t * rng.uniform(150, 700)) * (
        np.sin(2 * np.pi * f * t * (1 + 4 * t)) + rng.normal(size=len(t)))
for who in range(42):
    f = rng.uniform(850, 2800)
    period = rng.uniform(.22, .46)
    power = rng.exponential(.45)
    for start in np.arange(rng.uniform(0, period), 5, period):
        i = int(fs * (start + rng.normal(0, .023)))
        if not 0 < i < n - 1500:
            continue
        t = np.arange(1500) / fs
        clap = rng.normal(size=len(t))
        clap = filtered(clap, f * .45, f * 1.6) + .3 * clap
        applause[i:i + len(t)] += power * clap * np.exp(-t * rng.uniform(90, 270))
t = np.arange(fs) / fs
applause += signal.fftconvolve(applause, filtered(rng.normal(size=fs), 150, 5200)
                               * np.exp(-t * 9) * .028)[:n]
for name, y in [('rain', rain), ('applause', applause)]:
    sf.write(out / (name + '.wav'), .8 * y / np.max(np.abs(y)), fs, subtype='PCM_24')

# Reference for low-variance channel regularization in edit_measured_stats.m
f = np.fft.rfftfreq(20 * fs, 1 / fs)
pink = np.fft.irfft(np.fft.rfft(rng.normal(size=20 * fs)) / np.sqrt(np.maximum(1, f)))
sf.write(out / 'pink_noise_20s_20kHz.wav', .85 * pink / np.max(abs(pink)), fs)
