# Compose les notes de piano des 3 morceaux (originaux) et les écrit en JSON pour le piano de synth.mjs.
import json, random
TRACKS = {
 'nuit': dict(bpm=54, beats=8, loops=5, scale=[62,64,65,67,69,70,72,74,76,77,79,81],
   chords=[[38,50,57,62,64,65],[46,53,57,62,69],[43,55,58,62,65],[45,57,62,64,67]], style='melody', seed=11),
 'abysse': dict(bpm=48, beats=8, loops=5, scale=[79,82,84,86,87,91],
   chords=[[36,48,55,60,62,63],[44,51,55,60,63],[41,53,56,60,63,67],[43,55,60,62,67]], style='bells', seed=23),
 'brume': dict(bpm=60, beats=8, loops=5, scale=[69,71,72,74,76,77,79,81],
   chords=[[45,57,60,64,71],[41,53,57,60,64],[48,55,60,62,64],[40,52,55,59,62]], style='arp', seed=37),
}
out = {}
for name, c in TRACKS.items():
    rnd = random.Random(c['seed']); beat = 60 / c['bpm']; seg = c['beats'] * beat
    notes = []; t0 = 4 * beat  # le piano entre après l'ambiance
    sched = []
    n_seg = c['loops'] * len(c['chords'])
    for k in range(n_seg):
        ch = c['chords'][k % len(c['chords'])]; start = t0 + k * seg
        sched.append([start - t0, ch])
        last_loop = k >= n_seg - len(c['chords'])
        if c['style'] == 'melody':
            pos = rnd.choice([[0, 3, 4.5, 6], [0, 2, 5], [1, 3.5, 6], [0, 4, 5.5, 7]])
            tones = [m for m in c['scale'] if (m % 12) in {x % 12 for x in ch}]
            p = rnd.choice(tones[2:])
            for j, b in enumerate(pos):
                if j:  # pas à pas dans la gamme, vers une note de l'accord
                    i = c['scale'].index(p) + rnd.choice([-2, -1, -1, 1, 1, 2])
                    p = c['scale'][max(0, min(len(c['scale']) - 1, i))]
                notes.append([start + b * beat, rnd.uniform(1.6, 3.0) * beat, p, round(rnd.uniform(0.27, 0.4), 3)])
            if k % 2 == 0: notes.append([start, 4 * beat, ch[1], 0.28])          # basse douce au changement d'accord
        elif c['style'] == 'bells':
            for b in rnd.sample([0, 2.5, 4, 5.5, 6.5], rnd.choice([1, 2])):
                notes.append([start + b * beat, 6 * beat, rnd.choice(c['scale']), round(rnd.uniform(0.18, 0.28), 3)])
            notes.append([start, 6 * beat, ch[1], 0.22])
        else:  # arpèges lents, comme un piano lo-fi
            arp = ch[1:] + [ch[2] + 12]
            for j in range(16):
                m = arp[[0, 1, 2, 3, 4, 3, 2, 1][j % 8]]
                notes.append([start + j * 0.5 * beat, 1.2 * beat, m, round(rnd.uniform(0.17, 0.24), 3)])
            if k % 2 == 1:
                notes.append([start + 2 * beat, 3 * beat, rnd.choice(c['scale']), 0.3])
        if last_loop and k == n_seg - 1:
            notes.append([start + seg, 10 * beat, ch[1], 0.3]); notes.append([start + seg, 10 * beat, ch[3], 0.25])
    dur = t0 + n_seg * seg + 10 * beat + 6
    out[name] = dict(notes=notes, sched=[[s + t0, ch] for s, ch in sched], seg=seg, dur=dur, bpm=c['bpm'])
    print(name, len(notes), 'notes', round(dur, 1), 's')
json.dump(out, open('score.json', 'w'))
