"""Erzeugt aus app/style.css einen Dunkel-Block (html.dunkel ...). Helle Farben werden dunkel, dunkle Schrift hell.
Kopfzeile (schon dunkel) und Markenrot bleiben. Ausgabe auf stdout."""
import re, sys, colorsys

css = open(sys.argv[1], encoding='utf-8').read()
css = css.split('/* DUNKEL-START */')[0]
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)

AUSNAHMEN = re.compile(r'^(header|nav|\.marke|\.logo|#status|\.punkt|\.toast|\.updfenster|dialog::backdrop)\b|^header ')
FARB_PROPS = ('color', 'background', 'background-color', 'border', 'border-color', 'border-top', 'border-bottom', 'border-left', 'border-right', 'outline', 'box-shadow', 'border-top-color', 'border-bottom-color', 'border-left-color', 'border-right-color')

def hex2rgb(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def rgb2hex(r, g, b):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(x * 255))) for x in (r, g, b))

def dunkel(hexf, prop):
    r, g, b = hex2rgb(hexf)
    hh, l, s = colorsys.rgb_to_hls(r, g, b)
    if prop == 'color':
        # Schrift: dunkle Töne hell machen, helle Töne (z. B. weiße Schrift auf Rot) lassen
        if l < 0.62: l = 1 - l * 0.55 if s < 0.25 else min(0.82, 0.55 + (0.62 - l) * 0.5)
        return rgb2hex(*colorsys.hls_to_rgb(hh, l, s))
    # Hintergründe/Ränder: sehr helle Flächen -> dunkle Flächen, Farbton bleibt (gedämpft)
    if l > 0.80:
        nl = 0.11 + (1 - l) * 0.9 if 'border' not in prop and prop != 'outline' else 0.30 + (1 - l) * 0.6
        ns = s * (0.45 if s > 0 else 0)
        return rgb2hex(*colorsys.hls_to_rgb(hh, nl, ns))
    if 0.62 < l <= 0.80 and ('border' in prop or prop == 'outline'):
        return rgb2hex(*colorsys.hls_to_rgb(hh, 0.36, s * 0.6))
    return None  # kräftige Farben (Rot, Grün, Gelb der Balken) bleiben

out = []
for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
    sels = [x.strip() for x in m.group(1).split(',') if x.strip()]
    if not sels or sels[0].startswith('@'): continue
    sels = [x for x in sels if not AUSNAHMEN.search(x)]
    if not sels: continue
    neu = []
    for decl in m.group(2).split(';'):
        if ':' not in decl: continue
        p, v = decl.split(':', 1); p = p.strip(); v = v.strip()
        if p not in FARB_PROPS: continue
        geaendert = False
        def ersetze(mm):
            global geaendert
            x = dunkel(mm.group(0), p)
            return x if x else mm.group(0)
        v2 = re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', ersetze, v)
        if v2 != v: neu.append(p + ':' + v2)
    if neu:
        out.append(','.join('html.dunkel ' + s for s in sels) + '{' + ';'.join(neu) + '}')

basis = """html.dunkel{color-scheme:dark;--rand:#3a3f47;--text:#e5e7eb;--grau:#23272e}
html.dunkel body{background:#16181c;color:var(--text)}
html.dunkel input,html.dunkel select,html.dunkel textarea{background:#1f2329;color:var(--text);border-color:#3a3f47}
html.dunkel dialog{background:#1e2126;color:var(--text)}
html.dunkel a{color:#93c5fd}
html.dunkel header a,html.dunkel nav a,html.dunkel .btn{color:inherit}
html.dunkel .btn.primaer{color:#fff}
html.dunkel .liste th{background:#0f1115}
html.dunkel .liste.pruef th{background:#9b0009}
html.dunkel .liste.pruef th.q.akt{background:#6d0006}"""
print('/* DUNKEL-START: automatisch erzeugt aus den Farben oben (.github/scripts/darkgen.py) */')
print(basis)
print('\n'.join(out))
