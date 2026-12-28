"""Join three FLEURS utterances per language for quilting, with short ramps."""
from pathlib import Path
import numpy as np
import soundfile as sf
folder = Path('artifacts/phase2')
out = Path('artifacts/mcd')
for lang, ids in [('zh',[12271166592937959079,11081214312128087497,12669688310041695222]),
                  ('en',[10567709020684252271,10765076284259209003,12428655597216442259])]:
    pieces=[]
    for ident in ids:
        x,sr=sf.read(folder/f'{ident}.wav')
        assert sr==16000 and x.ndim==1
        active=np.where(abs(x)>.03*max(abs(x)))[0]
        x=x[max(0,active[0]-400):active[-1]+400]
        x=x-np.mean(x)
        ramp=np.linspace(0,1,200)
        x[:200]*=ramp
        x[-200:]*=ramp[::-1]
        pieces.append(x/np.std(x))
    pool=np.hstack(pieces)
    sf.write(out/f'pool-{lang}.wav',pool*.85/max(abs(pool)),sr)
    print(lang,len(pool)/sr)
