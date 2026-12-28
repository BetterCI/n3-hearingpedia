"""Offline preparation. See docs/listening-study.md for sources, rights and onset conventions."""
from pathlib import Path
import argparse, base64, json, io, subprocess
import cv2
import imageio_ffmpeg as ff
import numpy as np
import parselmouth as pm
import soundfile as sf
from scipy.signal import butter, sosfiltfilt

SR = 16000
OUT = Path("public/museum/listening")
# Release/burst estimates, seconds from container zero, not the first voiced cycle.
RELEASE = {"ba": [1.03, 2.03, 3.07], "pa": [1.48, 2.42, 3.40], "ka": [1.42, 2.31, 3.21]}
# Validation split of google/fleurs. Column order: language, sentence ID, file, cut, Burg ceiling.
SOURCES = {
    "restoration-zh": ("cmn_hans_cn", 1648, "12669688310041695222", .64, 3.42, 5500),
    "restoration-en": ("en_us", 1648, "12428655597216442259", .78, 3.60, 4900),
    "song-zh": ("cmn_hans_cn", 1560, "11081214312128087497", 4.78, 6.60, 4900),
    "song-en": ("en_us", 1560, "10765076284259209003", 2.22, 4.58, 5500),
    "sine-zh": ("cmn_hans_cn", 1593, "12271166592937959079", .68, 3.23, 5500),
    "sine-en": ("en_us", 1593, "10567709020684252271", .98, 3.60, 5500),
    "verbal-zh": ("cmn_hans_cn", 1559, "10364886378944165104", 4.74, 5.34, 4900),
    "verbal-en": ("en_us", 1559, "10305808618795196942", 3.27, 3.97, 4900),
    "phantom-zh": ("cmn_hans_cn", 1593, "12271166592937959079", 1.35, 1.83, 5500),
    "phantom-en": ("en_us", 1593, "10567709020684252271", 1.68, 2.21, 5500),
}

def pcm(x):
    assert np.isfinite(x).all() and np.max(np.abs(x)) > .00001
    buf = io.BytesIO()
    sf.write(buf, .82*x/np.max(abs(x)), SR, subtype="PCM_16", format="WAV")
    return buf.getvalue()

def fade(x, ms=8):
    n = int(ms*SR/1000)
    w = np.sin(np.linspace(0, np.pi/2, n))**2
    x[:n] *= w
    x[-n:] *= w[::-1]
    return x

def media(path, *args):
    return subprocess.check_output([ff.get_ffmpeg_exe(), "-v", "error", "-i", str(path), *args, "-"])

def tokens(path, onsets, crop):
    if len(onsets)!=3 or min(np.diff(onsets)) < .78:
        raise ValueError("Three measured onsets separated by at least 780 ms required")
    samples = np.frombuffer(media(path, "-af", "aresample=16000:async=1:first_pts=0", "-ac","1","-f","f32le"), "<f4")
    # Resample by presentation timestamp before extracting individual windows.
    video = np.frombuffer(media(path,"-an","-vf",f"crop={crop},fps=25:start_time=0,scale=320:240","-pix_fmt","bgr24","-f","rawvideo"),"u1").reshape(-1,240,320,3)
    audio = np.zeros(SR*48//10)
    tiled = []
    for i,t in enumerate(onsets):
        start = round(t*SR)-4800
        if start<0 or start+12480>len(samples) or t+.48>len(video)/25:
            raise ValueError("Leave at least 300 ms before and 480 ms after each onset")
        # 780 ms real speech; hold a quiet boundary frame outside this window.
        pos = round(SR*(i*1.6+.26))
        a = samples[start:start+12480].astype(float)
        if np.std(a[4800:9500]) < 1e-5: raise ValueError("Silent token")
        audio[pos:pos+len(a)]=fade(a-a.mean(),16)
        for k in range(40):
            tiled.append(video[round(t*25)+max(-7,min(11,k-14))])
    grid=np.array(tiled).reshape(12,10,240,320,3).transpose(0,2,1,3,4).reshape(2880,3200,3)
    ok,payload=cv2.imencode(".webp",grid,[cv2.IMWRITE_WEBP_QUALITY,80])
    if not ok:raise ValueError("WebP encoding failed")
    return pcm(audio),payload.tobytes()

def tracks(x,ceiling):
    formants=pm.Sound(x,SR).to_formant_burg(.005,5,ceiling,.025)
    rows=[]
    for n in range(1,4):
        r=np.array([formants.get_value_at_time(n,i/SR) for i in range(0,len(x),80)])
        ok=np.flatnonzero(np.isfinite(r))
        r=np.interp(np.arange(len(r)),ok,r[ok])
        rows.append(np.convolve(np.pad(r,1,mode="edge"),[.25,.5,.25],"valid"))
    return np.round(rows).astype(int).tolist()

def build(root):
    OUT.mkdir(exist_ok=True,parents=True)
    for token,marks in RELEASE.items():
        wav,webp=tokens(root/f"{token.upper()}_{token}.wmv",marks,"260:194:290:264")
        (OUT/(token+".webp")).write_bytes(webp)
        if token != "ka":(OUT/(token+".wav")).write_bytes(wav)
    for key,(language,idx,name,left,right,ceiling) in SOURCES.items():
        x,s=sf.read(root/(name+".wav"))
        if s!=SR or x.ndim!=1: raise ValueError(name)
        x=fade(sosfiltfilt(butter(3,75,fs=s,btype="highpass",output="sos"),x)[round(left*s):round(right*s)].copy())
        (OUT/(key+".wav")).write_bytes(pcm(x))
        if key.startswith(("sine", "restoration", "song")):
            (OUT/(key+".json")).write_text(json.dumps(tracks(x,ceiling)),encoding="utf8")

def pack(args):
    import re
    if not re.fullmatch("[A-Z][0-9]{2,4}",args.speaker):raise ValueError("Use a pseudonymous code such as M02")
    if not args.authorized:raise ValueError("Confirm the speaker consented to local audiovisual recombination")
    a,va=tokens(args.a,args.a_onsets,args.crop)
    _,vb=tokens(args.b,args.b_onsets,args.crop)
    def enc(d):return base64.b64encode(d).decode()
    data=dict(version=1,code=args.speaker,language=args.language,pcm=enc(a),faces=[enc(va),enc(vb)])
    target=Path(args.speaker+".n3av")
    with target.open("x",encoding="ascii") as f:json.dump(data,f)
    print("Local file only. Do not commit or redistribute.",target)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--sources",type=Path)
    p.add_argument("--speaker")
    p.add_argument("--language",choices=["zh","en"],default="zh")
    p.add_argument("--authorized",action="store_true")
    p.add_argument("--a",type=Path)
    p.add_argument("--b",type=Path)
    p.add_argument("--crop",default="iw:ih:0:0")
    for k in ("a","b"): p.add_argument("--"+k+"-onsets",nargs=3,type=float)
    args=p.parse_args()
    if args.sources:build(args.sources)
    elif args.speaker and args.a and args.b and args.a_onsets and args.b_onsets:pack(args)
    else:p.error("Supply --sources or a local recording pair with onset times")
