# Recrée translations/*.ts à partir des listes de traductions (une liste par langue, même ordre que i18n_extract.py).
import json, sys, importlib.util, re, os
from xml.sax.saxutils import escape
src = json.load(open('/tmp/strings.json'))
os.makedirs('translations', exist_ok=True)
FR_QT = {"&Yes": "&Oui", "&No": "&Non", "OK": "OK", "Cancel": "Annuler"}
def write(lang, tr, qt):
    out = ['<?xml version="1.0" encoding="utf-8"?>', '<!DOCTYPE TS>', f'<TS version="2.1" language="{lang}" sourcelanguage="fr">',
           '<context>', '    <name>ChessGame</name>']
    for s, t in zip(src, tr):
        out += ['    <message>', f'        <source>{escape(s)}</source>', f'        <translation>{escape(t)}</translation>', '    </message>']
    out += ['</context>', '<context>', '    <name>QPlatformTheme</name>']
    for s, t in qt.items():
        out += ['    <message>', f'        <source>{escape(s)}</source>', f'        <translation>{escape(t)}</translation>', '    </message>']
    out += ['</context>', '</TS>', '']
    open(f'translations/chessgame_{lang}.ts', 'w', encoding='utf-8').write('\n'.join(out))
for lang in sys.argv[1:]:
    if lang == 'fr':
        write('fr', src, FR_QT); continue
    spec = importlib.util.spec_from_file_location(lang, f'/tmp/i18n/{lang}.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    assert len(m.T) == len(src), (lang, len(m.T), len(src))
    for i, (s, t) in enumerate(zip(src, m.T)):
        for ph in re.findall(r'%\d', s):
            assert ph in t, (lang, i, s, t)
    write(lang, m.T, m.QT)
    print(lang, 'ok')
