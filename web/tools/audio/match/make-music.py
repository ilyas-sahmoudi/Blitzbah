# Musique originale de Blitzbah, fabriquée ici de A à Z (aucun enregistrement, aucun échantillon) :
#   - le thème de l'appli (menus) : public/music/blitzbah-theme.mp3
#   - la playlist des parties : 30 morceaux, 5 par moment du match (ouverture, milieu de partie,
#     tension, avantage, finale, zeitnot) : public/music/match/<id>.mp3
# Chaque morceau est composé par des règles (gamme, accords, motif, arpèges, basse, rythme) avec une graine fixe,
# puis joué par de petits instruments de synthèse (piano, cloches, cordes pincées, nappes, basse, percussions douces).
# Usage : python make-music.py [id ...]     (sans argument : tout)    puis la liste est écrite dans tracks.json
import json, os, subprocess, sys
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 32000
OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'public', 'music')
rng0 = np.random.default_rng(2027)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, order=2): return sosfilt(butter(order, min(f, SR / 2 - 100), 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, min(hi, SR / 2 - 100)], 'band', fs=SR, output='sos'), x, axis=0)

def env(n, a, r, hold):
    """attaque a, tenue jusqu'à hold (s), relâchement r (s) ; n échantillons"""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    rel = np.clip((t - hold) / max(r, 1e-4), 0, 1)
    return e * (1 - rel) ** 2

# ---------- instruments (mono) ----------
@lru_cache(maxsize=4096)
def piano(m, dur, vel):
    f = mtof(m); L = dur + 0.9; n = int(L * SR); t = np.arange(n) / SR
    out = np.zeros(n); B = 0.00035
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > SR / 2 - 500: break
        tau = (1.8 / (1 + 0.45 * k)) * (261 / f) ** 0.35
        out += np.sin(2 * np.pi * fk * t + k) * np.exp(-t / tau) / k ** 1.25
    ham = np.random.default_rng(m).standard_normal(int(0.012 * SR)) * np.exp(-np.arange(int(0.012 * SR)) / (0.003 * SR))
    out[:len(ham)] += lp(ham, 2500) * 0.25
    return (out * env(n, 0.004, 0.35, dur) * vel).astype(np.float32)

@lru_cache(maxsize=4096)
def epiano(m, dur, vel):
    f = mtof(m); L = dur + 0.8; n = int(L * SR); t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) * np.exp(-t / 2.2) + 0.25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.9)
    out += 0.18 * np.sin(2 * np.pi * f * 7.02 * t) * np.exp(-t / 0.05)          # le petit « tine » de l'attaque
    out *= 1 + 0.12 * np.sin(2 * np.pi * 4.6 * t)                                # léger trémolo
    return (out * env(n, 0.003, 0.3, dur) * vel).astype(np.float32)

@lru_cache(maxsize=4096)
def bell(m, dur, vel):
    f = mtof(m); L = max(dur, 0.6) + 1.6; n = int(L * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, tau in [(1, 1, 1.6), (2.0, 0.5, 1.1), (2.76, 0.45, 0.8), (4.07, 0.25, 0.5), (5.43, 0.18, 0.35)]:
        if f * ratio < SR / 2 - 500: out += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / tau)
    return (out * env(n, 0.002, 0.6, L - 0.6) * vel * 0.6).astype(np.float32)

@lru_cache(maxsize=4096)
def pluck(m, dur, vel):
    f = mtof(m); L = min(dur, 1.2) + 0.4; n = int(L * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, 12):
        if f * k > SR / 2 - 500: break
        out += np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.5 + 1.6 * k)) / k
    return (out * env(n, 0.002, 0.15, min(dur, 1.2)) * vel).astype(np.float32)

def saw(f, t, kmax=18):
    out = np.zeros_like(t)
    for k in range(1, kmax + 1):
        if f * k > SR / 2 - 800: break
        out += np.sin(2 * np.pi * f * k * t) / k
    return out

@lru_cache(maxsize=2048)
def pad_note(m, dur, vel, bright):
    f = mtof(m); L = dur + 1.4; n = int(L * SR); t = np.arange(n) / SR
    out = sum(saw(f * d, t, 10) for d in (0.996, 1.0, 1.004)) / 3
    out = lp(out, 700 + 1600 * bright)
    return (out * env(n, 0.9, 1.3, dur) * vel * 0.5).astype(np.float32)

@lru_cache(maxsize=4096)
def strings_stac(m, dur, vel):
    f = mtof(m); L = dur + 0.25; n = int(L * SR); t = np.arange(n) / SR
    out = lp(saw(f, t, 14) + 0.5 * saw(f * 1.003, t, 14), 2200)
    return (out * env(n, 0.012, 0.18, dur) * vel * 0.55).astype(np.float32)

@lru_cache(maxsize=2048)
def bass(m, dur, vel):
    f = mtof(m); L = dur + 0.15; n = int(L * SR); t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    e = env(n, 0.008, 0.1, dur) * (0.7 + 0.3 * np.exp(-t / 0.25))
    return (lp(out, 900) * e * vel).astype(np.float32)

@lru_cache(maxsize=4096)
def flute(m, dur, vel):
    f = mtof(m); L = dur + 0.3; n = int(L * SR); t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.3, 0, 1)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    out = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = bp(np.random.default_rng(m).standard_normal(n), f * 0.8, f * 3) * 0.05
    return ((out + breath) * env(n, 0.07, 0.2, dur) * vel * 0.7).astype(np.float32)

INSTR = {'piano': piano, 'epiano': epiano, 'bell': bell, 'pluck': pluck, 'strings': strings_stac, 'flute': flute}

# ---------- percussions ----------
def _noise(n, seed): return np.random.default_rng(seed).standard_normal(n)
@lru_cache(maxsize=None)
def drum(kind):
    if kind == 'kick':
        n = int(0.45 * SR); t = np.arange(n) / SR
        f = 45 + 85 * np.exp(-t / 0.045); ph = 2 * np.pi * np.cumsum(f) / SR
        return (np.sin(ph) * np.exp(-t / 0.16)).astype(np.float32)
    if kind == 'soft':     # grosse caisse feutrée
        n = int(0.35 * SR); t = np.arange(n) / SR
        f = 50 + 40 * np.exp(-t / 0.03); ph = 2 * np.pi * np.cumsum(f) / SR
        return (np.sin(ph) * np.exp(-t / 0.12) * 0.8).astype(np.float32)
    if kind == 'snare':
        n = int(0.25 * SR); t = np.arange(n) / SR
        x = bp(_noise(n, 3), 1200, 7000) * np.exp(-t / 0.07) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
        return (x * 0.5).astype(np.float32)
    if kind == 'clap':
        n = int(0.3 * SR); x = np.zeros(n)
        for d in (0, 0.011, 0.022):
            i = int(d * SR); L = n - i; x[i:] += _noise(L, int(d * 1000)) * np.exp(-np.arange(L) / (0.012 * SR if d < 0.02 else 0.08 * SR))
        return (bp(x, 900, 5000) * 0.35).astype(np.float32)
    if kind == 'hat':
        n = int(0.06 * SR); return (hp(_noise(n, 5), 7000) * np.exp(-np.arange(n) / (0.012 * SR)) * 0.25).astype(np.float32)
    if kind == 'ohat':
        n = int(0.25 * SR); return (hp(_noise(n, 6), 6500) * np.exp(-np.arange(n) / (0.07 * SR)) * 0.18).astype(np.float32)
    if kind == 'shaker':
        n = int(0.09 * SR); t = np.arange(n) / SR
        return (bp(_noise(n, 7), 4000, 9000) * np.sin(np.pi * t / t[-1]) * 0.16).astype(np.float32)
    if kind == 'tick':     # le tic-tac de la pendule
        n = int(0.03 * SR); t = np.arange(n) / SR
        return ((np.sin(2 * np.pi * 2400 * t) + 0.6 * np.sin(2 * np.pi * 3700 * t)) * np.exp(-t / 0.004) * 0.22).astype(np.float32)
    if kind == 'timpani':
        n = int(1.4 * SR); t = np.arange(n) / SR
        f = 65 * (1 + 0.06 * np.exp(-t / 0.1)); ph = 2 * np.pi * np.cumsum(f) / SR
        x = np.sin(ph) * np.exp(-t / 0.6) + lp(_noise(n, 9), 400) * np.exp(-t / 0.05) * 0.4
        return (x * 0.7).astype(np.float32)
    if kind == 'heart':    # battement de cœur (deux coups)
        a = drum('soft'); n = len(a) + int(0.18 * SR); x = np.zeros(n, np.float32); x[:len(a)] += a; x[int(0.18 * SR):] += a * 0.7
        return x
    raise ValueError(kind)

DRUMS = {   # position dans la mesure (en temps) : instrument
    'none': [],
    'shaker': [(i * 0.5, 'shaker') for i in range(8)],
    'soft': [(0, 'soft'), (2, 'soft'), (1, 'shaker'), (3, 'shaker')] + [(i + 0.5, 'hat') for i in range(4)],
    'groove': [(0, 'kick'), (1.5, 'kick'), (2, 'kick'), (1, 'snare'), (3, 'snare')] + [(i * 0.5, 'hat') for i in range(8)],
    'heart': [(0, 'heart'), (2, 'heart')],
    'drive': [(i, 'kick') for i in range(4)] + [(1, 'clap'), (3, 'clap')] + [(i * 0.5 + 0.25, 'hat') for i in range(8)] + [(i + 0.5, 'ohat') for i in range(4)],
    'tick': [(i * 0.5, 'tick') for i in range(8)] + [(0, 'kick'), (2, 'kick'), (2.75, 'kick')] + [(1, 'snare'), (3, 'snare')],
    'epic': [(0, 'timpani'), (2.5, 'soft'), (3, 'soft')],
}

SCALES = {
    'major': [0, 2, 4, 5, 7, 9, 11], 'lydian': [0, 2, 4, 6, 7, 9, 11], 'mixolydian': [0, 2, 4, 5, 7, 9, 10],
    'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'phrygian': [0, 1, 3, 5, 7, 8, 10],
    'harmonic': [0, 2, 3, 5, 7, 8, 11], 'pentamin': [0, 3, 5, 7, 10], 'pentamaj': [0, 2, 4, 7, 9],
}

def degree_note(root, scale, deg):
    s = SCALES[scale]; o, i = divmod(deg, len(s))
    return root + 12 * o + s[i]

def chord_of(root, scale, deg, size=4):
    return [degree_note(root, scale, deg + 2 * j) for j in range(size)]

# ---------- composition ----------
def compose(p):
    r = np.random.default_rng(p['seed'])
    bpm, beats = p['bpm'], p.get('meter', 4)
    beat = 60 / bpm; bar = beats * beat
    prog = p['prog']; nbars = p['bars']
    root, scale = p['root'], p['scale']
    events = []    # (temps, piste, instrument, note, durée, vel, pan)
    sec = p.get('sections', None) or (['intro'] * 4 + ['a'] * 8 + ['b'] * 8 + ['c'] * 8 + ['outro'] * 4)
    sec = (sec * ((nbars // len(sec)) + 1))[:nbars]
    # motif de 2 mesures : rythme + mouvement dans la gamme
    rhythm = p.get('motif_rhythm') or sorted(set(round(x * 2) / 2 for x in r.choice(np.arange(0, 2 * beats, 0.5), size=r.integers(4, 7), replace=False)))
    steps = [int(x) for x in r.choice([-2, -1, -1, 1, 1, 2, 0, 3, -3], size=len(rhythm))]
    lead_low = p.get('lead_oct', 5) * 12 + 12
    for b in range(nbars):
        t0 = b * bar; s = sec[b]
        deg = prog[b % len(prog)]
        ch = chord_of(root, scale, deg, 4)
        # nappe
        if s != 'none' and p.get('pad', True):
            for m in ch[:3]:
                events.append((t0, 'pad', 'pad', m + 12 * p.get('pad_oct', 0), bar * 0.98, 0.16 if s in ('intro', 'outro') else 0.2, r.uniform(-0.5, 0.5)))
        # basse
        if s in p.get('bass_in', ('a', 'b', 'c')):
            for pos in p.get('bass_pat', [0, 2]):
                if pos >= beats: continue
                note = ch[0] - 24 + (12 if ch[0] - 24 < 30 else 0)
                events.append((t0 + pos * beat, 'bass', 'bass', note, beat * p.get('bass_len', 1.6), 0.55, 0))
        # arpèges / ostinato
        if s in p.get('arp_in', ('a', 'b', 'c')):
            div = p.get('arp_div', 0.5); pat = p.get('arp_pat', 'up')
            tones = ch + [ch[0] + 12, ch[1] + 12]
            seq = {'up': tones, 'updown': tones + tones[-2:0:-1], 'pulse': [ch[0], ch[0] + 12] * 4,
                   'broken': [ch[0], ch[2], ch[1], ch[3], ch[2], ch[0] + 12]}[pat]
            n = int(beats / div)
            for k in range(n):
                m = seq[k % len(seq)] + 12 * p.get('arp_oct', 0)
                accent = 1.0 if (k * div) % 1 == 0 else 0.78
                events.append((t0 + k * div * beat, 'arp', p.get('arp_inst', 'pluck'), m, div * beat * 0.9, 0.22 * accent, (k % 2 - 0.5) * 0.5))
        # mélodie (motif répété avec variations, notes calées sur l'accord aux temps forts)
        if s in p.get('lead_in', ('b', 'c', 'outro')):
            half = b % 2
            cur = degree_note(root, scale, p.get('lead_start', 7))
            vary = r.random() < 0.35
            for j, (pos, st) in enumerate(zip(rhythm, steps)):
                if not (half * beats <= pos < (half + 1) * beats): continue
                if 'motif_degrees' in p:
                    # motif écrit note par note ; la 2e phrase de 2 mesures lui répond un peu plus bas
                    shift = 0 if (b // 2) % 2 == 0 else p.get('answer_shift', -2)
                    m = degree_note(root, scale, p['motif_degrees'][j] + shift)
                else:
                    st2 = st + (int(r.choice([-1, 1])) if vary and j % 2 else 0)
                    cur_deg = p.get('lead_start', 7) + sum(steps[:j + 1]) + (st2 - st)
                    m = degree_note(root, scale, cur_deg)
                    if pos % beats == 0:     # temps fort : la note de l'accord la plus proche
                        m = min([c + 12 * o for c in ch for o in range(-1, 4)], key=lambda x: abs(x - m))
                while m < lead_low: m += 12
                while m > lead_low + 19: m -= 12
                nxt = [x for x in rhythm if x > pos]
                dur = ((nxt[0] if nxt else 2 * beats) - pos) * beat
                vel = (0.5 if s == 'outro' else 0.62) * (1.0 if pos % 1 == 0 else 0.85)
                events.append((t0 + (pos - half * beats) * beat, 'lead', p.get('lead_inst', 'piano'), m, min(dur * 0.95, 2.2), vel, 0.1))
        # contre-chant (cloches) dans la partie c
        if s == 'c' and p.get('counter', True) and b % 2 == 1:
            m = ch[2] + 24
            events.append((t0 + beat * (beats - 1), 'counter', 'bell', m, beat, 0.22, -0.3))
        # percussions
        if s in p.get('drum_in', ('b', 'c')):
            for pos, kind in DRUMS[p.get('drums', 'none')]:
                if pos < beats: events.append((t0 + pos * beat, 'drums', kind, 0, 0, 1.0, 0))
        elif s == 'a' and p.get('drums', 'none') != 'none' and p.get('light_a', True):
            for pos, kind in DRUMS['shaker']:
                if pos < beats: events.append((t0 + pos * beat, 'drums', kind, 0, 0, 0.7, 0))
    return events, nbars * bar

def render(p):
    events, length = compose(p)
    n = int((length + 3.0) * SR)
    bus = {k: np.zeros((n, 2), np.float32) for k in ('pad', 'bass', 'arp', 'lead', 'counter', 'drums')}
    for (t, track, inst, m, dur, vel, pan) in events:
        if track == 'drums': x = drum(inst) * vel
        elif inst == 'pad': x = pad_note(m, round(dur, 3), round(vel, 3), p.get('bright', 0.4))
        elif inst == 'bass': x = bass(m, round(dur, 3), round(vel, 3))
        else: x = INSTR[inst](m, round(dur, 3), round(vel, 3))
        i = int(t * SR); j = min(n, i + len(x))
        if i >= n: continue
        gl, gr = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
        bus[track][i:j, 0] += x[:j - i] * gl; bus[track][i:j, 1] += x[:j - i] * gr
    # réverbération (salle douce) sur nappe, arpèges, mélodie, contre-chant
    rl = p.get('reverb', 2.2); L = int(rl * SR); tt = np.arange(L) / SR
    rr = np.random.default_rng(1)
    ir = np.stack([rr.standard_normal(L), rr.standard_normal(L)], 1) * np.exp(-tt * 6.9 / rl)[:, None]
    ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum(0))
    send = bus['pad'] * 0.9 + bus['arp'] * 0.5 + bus['lead'] * 0.45 + bus['counter'] * 0.7
    wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:n] for c in range(2)], 1)
    # écho pour la mélodie
    d = int(beat_s(p) * 0.75 * SR)
    echo = np.zeros_like(bus['lead']); echo[d:, 0] = bus['lead'][:-d, 1] * 0.28; echo[2 * d:, 1] = bus['lead'][:-2 * d, 0] * 0.18
    mix = (bus['pad'] * p.get('pad_gain', 0.8) + bus['bass'] * 0.75 + bus['arp'] * p.get('arp_gain', 0.8) + bus['lead'] * 1.0
           + bus['counter'] * 0.8 + bus['drums'] * p.get('drum_gain', 0.7) + echo + wet * p.get('wet', 0.32))
    mix = hp(mix, 30)
    # fondus d'entrée et de sortie (les morceaux s'enchaînent en fondu)
    fade_in, fade_out = int(1.5 * SR), int(4.0 * SR)
    mix[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    mix[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None] ** 2
    rms = np.sqrt(np.mean(mix ** 2)) + 1e-9
    mix *= 0.12 / rms                       # même volume pour tous les morceaux
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)  # limiteur doux
    return mix.astype(np.float32)

def beat_s(p): return 60 / p['bpm']

def encode(mix, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-b:a', '64k', '-metadata', 'artist=Blitzbah', path], input=mix.tobytes(), check=True)

# ---------- les morceaux ----------
def presets():
    T = []
    def add(id, title, moment, **kw):
        kw.setdefault('seed', abs(hash(id)) % 10_000 if False else sum(map(ord, id)) * 7 + len(T))
        T.append(dict(id=id, title=title, moment=moment, **kw))
    # Le thème de l'appli : le motif « Blitzbah » est écrit note par note (ré mineur : ré fa la sol fa mi ré…)
    add('blitzbah-theme', 'Blitzbah (thème)', 'theme', bpm=92, root=62, scale='minor', prog=[0, 5, 2, 6], bars=40,
        sections=['intro'] * 4 + ['a'] * 8 + ['b'] * 8 + ['c'] * 8 + ['b'] * 8 + ['outro'] * 4,
        motif_rhythm=[0, 0.5, 1, 1.5, 2.5, 3, 4, 5, 5.5, 6.5], motif_degrees=[7, 9, 11, 10, 9, 8, 7, 8, 9, 11], answer_shift=-1, lead_inst='piano', lead_start=7, lead_in=('a', 'b', 'c', 'outro'),
        arp_inst='epiano', arp_pat='broken', arp_div=0.5, bass_pat=[0, 1.5, 2, 3.5], drums='groove', bright=0.55, reverb=2.4, seed=2027)
    # Ouverture : calme et curieux
    for i, (title, root, sc, bpm, inst) in enumerate([('Premiers pas', 60, 'major', 76, 'piano'), ('Aube sur l\u2019échiquier', 65, 'lydian', 72, 'epiano'),
            ('Le pion avance', 62, 'mixolydian', 82, 'piano'), ('Cavalier curieux', 67, 'pentamaj', 80, 'flute'), ('Matin calme', 64, 'major', 70, 'epiano')]):
        add(f'ouverture-{i + 1}', title, 'ouverture', bpm=bpm, root=root, scale=sc, prog=[[0, 4, 5, 3], [0, 3, 4, 3], [0, 6, 3, 4], [0, 2, 3, 4], [0, 5, 3, 4]][i],
            bars=28, lead_inst=inst, arp_inst='pluck' if inst != 'pluck' else 'epiano', arp_pat=['up', 'broken', 'updown', 'up', 'broken'][i], arp_div=0.5,
            bass_pat=[0, 2], drums='shaker' if i % 2 == 0 else 'none', drum_in=('b', 'c'), bright=0.45, reverb=2.6, lead_start=[7, 9, 7, 6, 8][i])
    # Milieu de partie : concentré, pulsation régulière
    for i, (title, root, sc, bpm) in enumerate([('Plan de jeu', 62, 'dorian', 92), ('Le centre', 57, 'minor', 96), ('Manœuvres', 64, 'dorian', 90),
            ('Fil tendu', 60, 'minor', 98), ('Structure de pions', 59, 'dorian', 94)]):
        add(f'milieu-{i + 1}', title, 'milieu', bpm=bpm, root=root, scale=sc, prog=[[0, 3, 6, 4], [0, 5, 3, 4], [0, 1, 3, 4], [0, 6, 5, 4], [0, 3, 4, 6]][i],
            bars=32, lead_inst=['epiano', 'piano', 'bell', 'piano', 'epiano'][i], arp_inst='pluck', arp_pat=['updown', 'up', 'broken', 'pulse', 'updown'][i],
            arp_div=0.25 if i % 2 else 0.5, bass_pat=[0, 1.5, 2, 3], drums='soft', drum_in=('b', 'c'), bright=0.5, reverb=2.0, lead_start=[7, 7, 9, 6, 8][i])
    # Tension : échec, menace, position difficile
    for i, (title, root, sc, bpm) in enumerate([('Échec !', 57, 'phrygian', 108), ('Clouage', 62, 'harmonic', 104), ('Sous pression', 55, 'phrygian', 112),
            ('Le roi en danger', 60, 'harmonic', 100), ('Fourchette', 58, 'minor', 116)]):
        add(f'tension-{i + 1}', title, 'tension', bpm=bpm, root=root, scale=sc, prog=[[0, 1, 0, 6], [0, 5, 4, 4], [0, 1, 6, 0], [0, 4, 5, 4], [0, 0, 5, 6]][i],
            bars=32, lead_inst=['bell', 'piano', 'bell', 'strings', 'piano'][i], arp_inst='strings', arp_pat='pulse', arp_div=0.25, arp_oct=-1,
            bass_pat=[0, 0.75, 2, 2.75], drums='heart' if i % 2 == 0 else 'groove', drum_in=('a', 'b', 'c'), light_a=False, bright=0.3, reverb=2.8,
            lead_in=('c', 'outro'), counter=True, lead_start=[7, 7, 8, 6, 7][i], pad_gain=1.0)
    # Avantage : ça sent la victoire
    for i, (title, root, sc, bpm) in enumerate([('Avantage', 64, 'major', 108), ('Le vent tourne', 62, 'mixolydian', 112), ('Attaque royale', 67, 'major', 116),
            ('Couronne', 60, 'lydian', 104), ('Élan', 65, 'major', 110)]):
        add(f'avantage-{i + 1}', title, 'avantage', bpm=bpm, root=root, scale=sc, prog=[[0, 4, 5, 3], [0, 6, 3, 4], [0, 3, 4, 4], [0, 1, 4, 5], [3, 4, 0, 5]][i],
            bars=32, lead_inst=['bell', 'piano', 'flute', 'bell', 'piano'][i], arp_inst='epiano', arp_pat=['updown', 'broken', 'up', 'updown', 'broken'][i],
            arp_div=0.25, bass_pat=[0, 1, 2, 3], drums='drive' if i % 2 == 0 else 'groove', drum_in=('b', 'c'), bright=0.7, reverb=2.0, lead_start=[9, 7, 8, 9, 7][i])
    # Finale : peu de pièces, chaque coup compte
    for i, (title, root, sc, bpm) in enumerate([('Finale', 57, 'minor', 70), ('Dernier pion', 62, 'minor', 66), ('Roi actif', 60, 'dorian', 74),
            ('Opposition', 55, 'harmonic', 68), ('Promotion', 59, 'minor', 72)]):
        add(f'finale-{i + 1}', title, 'finale', bpm=bpm, root=root, scale=sc, prog=[[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 3, 4], [0, 5, 4, 4], [5, 6, 0, 0]][i],
            bars=28, lead_inst='piano', arp_inst=['epiano', 'pluck', 'epiano', 'strings', 'pluck'][i], arp_pat='broken', arp_div=0.5,
            bass_pat=[0], bass_len=3.6, drums='epic', drum_in=('c',), bright=0.35, reverb=3.2, lead_start=[7, 9, 7, 7, 8][i], pad_gain=1.0)
    # Zeitnot : plus que quelques secondes à la pendule
    for i, (title, root, sc, bpm) in enumerate([('Zeitnot', 57, 'minor', 140), ('Drapeau', 60, 'phrygian', 146), ('Dernières secondes', 62, 'harmonic', 136),
            ('Course contre la montre', 55, 'minor', 150), ('Blitz', 64, 'dorian', 144)]):
        add(f'zeitnot-{i + 1}', title, 'zeitnot', bpm=bpm, root=root, scale=sc, prog=[[0, 5, 6, 4], [0, 1, 0, 6], [0, 4, 5, 4], [0, 6, 5, 6], [0, 3, 6, 4]][i],
            bars=40, lead_inst=['pluck', 'bell', 'piano', 'pluck', 'bell'][i], arp_inst='pluck', arp_pat='updown', arp_div=0.25,
            bass_pat=[0, 0.5, 1.5, 2, 2.5, 3.5], bass_len=0.4, drums='tick', drum_in=('a', 'b', 'c'), light_a=False, bright=0.5, reverb=1.4,
            lead_in=('b', 'c'), lead_start=[7, 7, 8, 7, 9][i], wet=0.22)
    return T

if __name__ == '__main__':
    only = set(sys.argv[1:])
    tracks = presets()
    for p in tracks:
        if only and p['id'] not in only: continue
        path = os.path.join(OUT, 'blitzbah-theme.mp3' if p['moment'] == 'theme' else f"match/{p['id']}.mp3")
        encode(render(p), path)
        print('ok', p['id'], flush=True)
    with open(os.path.join(os.path.dirname(__file__), 'tracks.json'), 'w', encoding='utf-8') as f:
        json.dump([{k: p[k] for k in ('id', 'title', 'moment', 'bpm')} for p in tracks], f, ensure_ascii=False, indent=1)
