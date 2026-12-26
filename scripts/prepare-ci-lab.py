"""Regenerate the Labs teaching envelopes with the article's Python encoder.

Run python scripts/prepare-ci-lab.py with NumPy and SciPy. Output is little-endian
float32, time-major. First 96 rounds: article example. Next 4,800: LibriSpeech
5703-47212-0000 excerpt (credit and CC BY 4.0 in the source audio folder).
"""
from pathlib import Path
import sys

import numpy as np
from scipy.io import wavfile

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'public/code/ci-coding'))
sys.dont_write_bytecode = True
import teaching_encoder as ci

folder = root / 'public/audio/cochlear-implant-sound-perception'
fs, speech = wavfile.read(folder / 'reference.wav')
assert speech.dtype == np.int16 and speech.shape == (6 * fs,)
_, voice_env, _ = ci.analyse(speech.astype(float) / 32768, fs=fs)
_, _, _, demo_env, _, cis, ace = ci.demo()
ci.verify(cis, ace)

def rounds(env, rate):
    assert rate % ci.RATE == 0
    sampled = env[:, ::rate // ci.RATE].T.astype('<f4')
    # Rounding should not change which electrodes the teaching model selects.
    full = env[:, ::rate // ci.RATE].T
    assert np.array_equal(np.argsort(-full, kind='stable'), np.argsort(-sampled, kind='stable'))
    return sampled

data = np.vstack([rounds(demo_env, ci.FS), rounds(voice_env, fs)])
assert data.shape == (4896, 8) and np.all(np.isfinite(data))
data.tofile(root / 'public/data/ci-envelopes.f32')
print('Saved', data.shape, 'selection rounds × channels')
