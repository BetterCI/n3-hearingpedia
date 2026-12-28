"""Run with the CC BY 3.0 source WebM, see public/museum/credits.txt.
Dependencies: numpy, imageio-ffmpeg, soundfile, praat-parselmouth.
The atlas shares a sample clock with the WAV. No online assets at runtime.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np
import soundfile as sf
import parselmouth as pm
import imageio_ffmpeg as ff

out = Path('public/museum')
voice = Path('public/audio')
def convert(*args):
    subprocess.run([ff.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', sys.argv[1], *args], check=True)

# Two triplets, 4.8 s apart. Sample audio once. Tile video to avoid
# independent media clocks and seek latency during the comparison.
convert('-ss','0.72','-t','4.8','-ar','16000','-ac','1',str(out/'syllable.wav'))
for k in range(2):
    start = .72 + k*4.8
    convert('-vf', f'trim=start={start}:duration=4.8,setpts=PTS-STARTPTS,fps=25,crop=960:720:490:188,scale=320:240,tile=10x12',
            '-frames:v','1','-quality','78',str(out/f'lips{k}.webp'))

for lang, file, start, dur, ceiling in [
    ('zh','speech-in-noise/mandarin.wav',24.64,1.04,5500),
    ('en','cochlear-implant-sound-perception/reference.wav',1.48,1.64,4900)
]:
    samples, rate = sf.read(voice/file)
    assert rate == 16000
    clip = samples[round(start*rate):round((start+dur)*rate)]
    sf.write(out/(lang+'.wav'),clip,rate)
    formants = pm.Sound(clip,rate).to_formant_burg(.005,5,ceiling,.025)
    # Interpolate unreliable frames and smooth over 15 ms. Synthesizer
    # uses the measured short-time amplitude of the corresponding band.
    tracks = []
    for n in range(1,4):
        track = np.array([formants.get_value_at_time(n,t) for t in np.arange(0,dur,.005)])
        good = np.flatnonzero(np.isfinite(track))
        track = np.interp(np.arange(len(track)), good, track[good])
        tracks.append(np.convolve(np.pad(track,1,mode='edge'),[.25,.5,.25],'valid'))
    import json
    (out/(lang+'.json')).write_text(json.dumps(np.round(tracks).astype(int).tolist()))
