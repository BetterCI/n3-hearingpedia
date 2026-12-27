"""Build the classroom stimulus bank from Audio-CMN 64k MP3s (see LICENSE.txt).
Usage: python scripts/prepare-speech-in-noise.py path/to/audio-cmn/64k
Requires numpy, soundfile and scipy. No network access is needed during the site build.
"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal

words = "ling2 yi1 er4 san1 si4 wu3 liu4 qi1 ba1 jiu3 shu3 niu2 hu3 tu4 long2 she2 ma3 yang2 hou2 ji1 gou3 zhu1 图书馆 运动会 自行车 办公室 计算机 公共汽车".split()
# Hand-checked boundaries in centiseconds. Retain unvoiced onsets and tone tails.
windows = [
    (28, 91), (22, 78), (25, 63), (24, 90), (20, 89), (21, 125), (18, 77),
    (19, 88), (22, 74), (26, 103), (18, 126), (24, 81), (17, 107), (21, 64),
    (22, 76), (16, 91), (22, 118), (19, 80), (15, 87), (16, 79), (25, 97),
    (23, 72), (16, 126), (24, 145), (12, 138), (18, 130), (16, 136), (22, 160),
]
root = Path(sys.argv[1])
clips = []
for i, (name, (start, end)) in enumerate(zip(words, windows, strict=True)):
    src = root / ('syllabs' if i < 22 else 'hsk') / f'cmn-{name}.mp3'
    x, rate = sf.read(src, always_2d=True)
    x = signal.resample_poly(x.mean(axis=1), 16000, rate)
    x = signal.sosfiltfilt(signal.butter(3, 80, 'highpass', fs=16000, output='sos'), x)
    x = x[160 * start:160 * end]
    x[:160] *= np.linspace(0, 1, 160)
    x[-160:] *= np.linspace(1, 0, 160)
    clip = np.zeros(160 * (112 if i < 22 else 160))
    clip[:len(x)] = x
    clip *= 0.06 / np.sqrt(np.mean(clip**2))
    assert np.max(np.abs(clip)) < 1, name
    clips.append(clip)

folder = Path(__file__).resolve().parents[1] / 'public/audio/speech-in-noise'
folder.mkdir(exist_ok=True)
sf.write(folder / 'mandarin.wav', np.concatenate(clips), 16000, subtype='PCM_16')
