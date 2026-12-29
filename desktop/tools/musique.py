# Compose la musique d'ambiance du jeu (resources/sounds/music.mp3) et le son des messages.
# Lancer : python3 tools/musique.py, puis convertir les .wav en .mp3 (ffmpeg).
# Musique d'ambiance calme pour ChessGame, générée de zéro (aucun échantillon externe).
import numpy as np
SR = 44100
BPM = 70
beat = 60 / BPM
bars = 16
L = int(round(bars * 4 * beat * SR))
rng = np.random.default_rng(7)

def midi(n): return 440 * 2 ** ((n - 69) / 12)

out = np.zeros((2, 2 * L))  # rendu sur deux tours pour boucler proprement

def add(sig, start, pan=0.0):
    s = int(start * SR)
    if s >= out.shape[1]: return
    sig = sig[: out.shape[1] - s]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    out[0, s:s+len(sig)] += sig * l
    out[1, s:s+len(sig)] += sig * r

def epiano(note, dur, vel):
    n = int((dur + 2.5) * SR); t = np.arange(n) / SR
    f = midi(note)
    mod = np.sin(2*np.pi*f*t) * 1.2 * np.exp(-t*3)
    car = np.sin(2*np.pi*f*t + mod)
    car += 0.25*np.sin(2*np.pi*2*f*t)*np.exp(-t*4)
    env = np.minimum(1, t/0.004) * np.exp(-t*1.1)
    rel = np.clip(1 - (t - dur)/0.6, 0, 1); env *= np.where(t > dur, rel, 1)
    return car * env * vel

def pad(notes, dur):
    n = int((dur + 1.5) * SR); t = np.arange(n) / SR
    sig = np.zeros(n)
    for k, note in enumerate(notes):
        f = midi(note)
        for det in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (det/12)
            ph = rng.uniform(0, 2*np.pi)
            sig += np.sin(2*np.pi*ff*t + ph) + 0.3*np.sin(4*np.pi*ff*t + ph)
    env = np.minimum(1, t/1.2) * np.clip((dur + 1.5 - t)/1.5, 0, 1)
    return sig * env / (len(notes)*3)

def bass(note, dur):
    n = int((dur + 0.3) * SR); t = np.arange(n)/SR
    f = midi(note)
    sig = np.sin(2*np.pi*f*t) + 0.2*np.sin(4*np.pi*f*t)
    env = np.minimum(1, t/0.02) * np.exp(-t*0.6) * np.clip((dur + 0.3 - t)/0.3, 0, 1)
    return sig*env

def shaker(vel):
    n = int(0.08*SR); t = np.arange(n)/SR
    noise = rng.normal(0, 1, n)
    noise = np.diff(noise, prepend=0)  # plus aigu
    return noise * np.exp(-t*60) * vel

# Progression douce : Am9 - Fmaj7 - Cmaj7 - G6 (2 mesures chacun → 8 mesures, répété)
chords = [
    ([57, 60, 64, 67, 71], 45),   # Am9
    ([53, 57, 60, 64, 69], 41),   # Fmaj7
    ([48, 55, 59, 64, 67], 48),   # Cmaj7
    ([55, 59, 62, 64, 69], 43),   # G6/9
]
scale = [57, 60, 62, 64, 67, 69, 72, 74, 76]   # pentatonique de la mineur

for loop in range(2):
    base_t = loop * bars * 4 * beat
    for bar in range(bars):
        notes, root = chords[(bar // 2) % 4]
        t0 = base_t + bar * 4 * beat
        if bar % 2 == 0:
            add(pad(notes, 8 * beat) * 0.22, t0, 0.0)
            add(bass(root, 3.5*beat) * 0.30, t0, 0.0)
            add(bass(root + 7 if root < 47 else root - 5, 3.5*beat) * 0.22, t0 + 4*beat, 0.0)
        # accords égrenés au piano électrique
        pattern = [0, 1.5, 2.5, 3.0] if bar % 2 == 0 else [0, 1.0, 2.5]
        for i, p in enumerate(pattern):
            note = notes[(i + bar) % len(notes)] + 12
            add(epiano(note, beat*0.9, 0.10 + 0.03*rng.random()), t0 + p*beat + rng.uniform(0, 0.015),
                rng.uniform(-0.4, 0.4))
        # petite mélodie, une mesure sur deux, à partir de la mesure 4
        if bar >= 4 and bar % 2 == 1:
            for k in range(3):
                note = scale[rng.integers(2, len(scale))] + 12
                add(epiano(note, beat*0.7, 0.07), t0 + (0.5 + k*1.25)*beat, rng.uniform(-0.6, 0.6))
        # shaker très léger sur les contretemps, à partir de la mesure 2
        if bar >= 2:
            for k in range(8):
                add(shaker(0.025 if k % 2 else 0.012), t0 + k*0.5*beat, 0.3)

# Boucle sans coupure : on garde le 2e tour (il contient la fin du 1er tour dans son début).
loop = out[:, L:2*L].copy()
# écho doux (réverbération simple)
for d, g in ((0.031, 0.25), (0.067, 0.18), (0.113, 0.12), (0.19, 0.08)):
    k = int(d*SR)
    loop[0] += g*np.roll(loop[1], k); loop[1] += g*np.roll(loop[0], k)
# filtre passe-bas doux pour un son chaud
from numpy.fft import rfft, irfft
for c in range(2):
    spec = rfft(loop[c]); fr = np.fft.rfftfreq(L, 1/SR)
    spec *= 1/np.sqrt(1 + (fr/5500)**4)
    loop[c] = irfft(spec, L)
loop /= np.max(np.abs(loop)) / 0.6
pcm = (loop.T * 32767).astype(np.int16)
import wave
w = wave.open('music.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes(pcm.tobytes()); w.close()
print('durée', L/SR)

# Son de message : deux notes douces
n = int(0.6*SR); t = np.arange(n)/SR
ding = np.zeros(n)
for st, note in ((0, 76), (0.11, 81)):
    s = int(st*SR); tt = t[:n-s]
    ding[s:] += np.sin(2*np.pi*midi(note)*tt) * np.exp(-tt*7) * np.minimum(1, tt/0.003)
ding /= np.max(np.abs(ding)) / 0.5
w = wave.open('message.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((ding*32767).astype(np.int16).tobytes()); w.close()
