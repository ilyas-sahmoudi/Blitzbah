# Ambiance des 3 morceaux : nappes lentes, basse profonde, pluie ou vent, battements binauraux, grande réverbération.
import json, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
score = json.load(open('score.json'))
CFG = {
 'nuit':   dict(bed='rain', beat=10.0, carrier=146.83, ir=4.0, wet=0.32, pad=0.050, title='Nuit profonde'),
 'abysse': dict(bed='wind', beat=6.0,  carrier=130.81, ir=6.5, wet=0.42, pad=0.060, title='Abysse'),
 'brume':  dict(bed='rain', beat=9.0,  carrier=110.00, ir=3.5, wet=0.28, pad=0.040, title='Brume'),
}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def ir(sec, seed):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR
    h = r.standard_normal((n, 2)) * np.exp(-t * 6.9 / sec)[:, None]
    h = sosfilt(butter(1, 3500, 'lp', fs=SR, output='sos'), h, axis=0)   # réverbération sombre
    return h / np.sqrt(np.sum(h ** 2, 0))
for name, s in score.items():
    c = CFG[name]; n = int(s['dur'] * SR); t = np.arange(n) / SR
    pads = np.zeros((n, 2)); sub = np.zeros(n)
    seg = s['seg']; sched = s['sched']
    for i, (start, ch) in enumerate(sched + [[sched[-1][0] + seg, sched[-1][1]]]):
        last = i == len(sched)
        a, b = int(max(0, start - 1.5) * SR), min(n, int((start + seg + (8 if last else 2.5)) * SR))
        tt = np.arange(b - a) / SR; L = len(tt)
        env = np.minimum(1, tt / 2.8) ** 2
        rel = (seg + (5 if last else 0.8)); env *= np.clip(1 - (tt - rel) / 3.0, 0, 1)
        for m in ch[1:]:
            for det, gl, gr in [(0.9977, 0.85, 0.4), (1.0023, 0.4, 0.85)]:
                f = hz(m) * det; ph = np.random.default_rng(m).random() * 6.28
                tone = np.sin(2*np.pi*f*tt + ph) + 0.32*np.sin(4*np.pi*f*tt + ph) + 0.12*np.sin(6*np.pi*f*tt) + 0.05*np.sin(8*np.pi*f*tt)
                pads[a:b, 0] += tone * env * gl; pads[a:b, 1] += tone * env * gr
        fs = hz(ch[0] - 12 if ch[0] >= 40 else ch[0])
        sub[a:b] += np.sin(2*np.pi*fs*tt) * env
    pads *= c['pad'] * (1 + 0.12 * np.sin(2*np.pi*t/9.0))[:, None]       # respiration lente
    pads = sosfilt(butter(2, 1800, 'lp', fs=SR, output='sos'), pads, axis=0)
    sub = np.stack([sub, sub], 1) * 0.09
    piano = np.fromfile(f'piano_{name}.f32', dtype=np.float32).reshape(-1, 2).astype(np.float64)[:n]
    piano = np.vstack([piano, np.zeros((n - len(piano), 2))])
    piano = sosfilt(butter(1, 5000, 'lp', fs=SR, output='sos'), piano, axis=0) * (1.9 if name == 'abysse' else 1.6)
    dry = pads + piano
    wet = fftconvolve(dry, ir(c['ir'], 5), axes=0)[:n] * c['wet'] * 9
    music = dry + wet + sub
    # fond : pluie (bruit brun + souffle) ou vent (souffle qui monte et descend)
    r = np.random.default_rng(3); w = r.standard_normal((n, 2))
    if c['bed'] == 'rain':
        br = np.cumsum(w, 0); br = sosfilt(butter(1, 30, 'hp', fs=SR, output='sos'), br, axis=0)
        hiss = sosfilt(butter(2, [500, 3200], 'bp', fs=SR, output='sos'), w, axis=0)
        bed = br / br.std() * 0.6 + hiss / hiss.std() * 0.4
    else:
        bed = sosfilt(butter(2, [150, 900], 'bp', fs=SR, output='sos'), w, axis=0)
        bed = bed / bed.std() * (0.6 + 0.4 * np.sin(2*np.pi*t[:, None]/17 + np.array([[0, 1.3]])))
    bed = bed / bed.std() * 0.022
    bina = np.stack([np.sin(2*np.pi*c['carrier']*t), np.sin(2*np.pi*(c['carrier']+c['beat'])*t)], 1) * 0.016
    mix = music + bed + bina
    g = np.ones(n); fi, fo = int(4 * SR), int(7 * SR)
    g[:fi] = np.linspace(0, 1, fi) ** 2; g[-fo:] = np.linspace(1, 0, fo) ** 1.5
    mix *= g[:, None]
    rms = np.sqrt(np.mean(mix ** 2)); mix *= 10 ** (-19 / 20) / rms         # même volume que les autres morceaux
    pk = np.max(np.abs(mix))
    if pk > 0.89: mix = 0.89 * np.tanh(mix / 0.89)
    mix.astype(np.float32).tofile(f'{name}.f32')
    print(name, 'crête', round(float(pk), 3), 'durée', round(n / SR, 1))
