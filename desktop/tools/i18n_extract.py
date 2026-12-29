# Liste les textes à traduire : T("..."), QT_TRANSLATE_NOOP("ChessGame", "...") et qsTranslate (QML).
import glob, json, re, sys
lit = r'"(?:[^"\\]|\\.)*"'
patterns = [re.compile(r'\bT\(\s*((?:' + lit + r'\s*)+)\)'),
            re.compile(r'QT_TRANSLATE_NOOP\(\s*"ChessGame"\s*,\s*((?:' + lit + r'\s*)+)\)'),
            re.compile(r'qsTranslate\(\s*"ChessGame"\s*,\s*((?:' + lit + r'\s*)+)\)')]
def unquote(chunk):
    parts = re.findall(lit, chunk)
    return ''.join(json.loads(p) for p in parts)
found = []
files = sorted(glob.glob('src/**/*.cpp', recursive=True) + glob.glob('src/**/*.h', recursive=True) + glob.glob('resources/qml/*.qml'))
for f in files:
    text = open(f, encoding='utf-8').read()
    for pat in patterns:
        for m in pat.finditer(text):
            s = unquote(m.group(1))
            if s not in found: found.append(s)
json.dump(found, sys.stdout, ensure_ascii=False, indent=0)
