# Écrit la liste des morceaux originaux de Blitzbah dans src/store/music.ts (entre les repères <match-tracks>),
# à partir de tracks.json (après make-music.py)
import json, os
here = os.path.dirname(__file__)
tracks = json.load(open(os.path.join(here, 'tracks.json'), encoding='utf-8'))
lines = ['// <match-tracks> écrit par tools/audio/match/to-ts.py : la musique originale de Blitzbah', 'const BLITZBAH_TRACKS: Track[] = [']
for t in tracks:
    if t['moment'] == 'theme':
        lines.append(f"  {{ id: '{t['id']}', mood: 'blitzbah', title: {json.dumps(t['title'], ensure_ascii=False)}, by: 'Blitzbah', src: '/music/blitzbah-theme.mp3' }},")
    else:
        lines.append(f"  {{ id: '{t['id']}', mood: 'match', moment: '{t['moment']}', title: {json.dumps(t['title'], ensure_ascii=False)}, by: 'Blitzbah', src: '/music/match/{t['id']}.mp3' }},")
lines += ['];', '// </match-tracks>']
path = os.path.join(here, '..', '..', '..', 'src', 'store', 'music.ts')
src = open(path, encoding='utf-8').read()
a = src.index('// <match-tracks>'); b = src.index('// </match-tracks>') + len('// </match-tracks>')
open(path, 'w', encoding='utf-8').write(src[:a] + '\n'.join(lines) + src[b:])
print(len(tracks), 'morceaux')
