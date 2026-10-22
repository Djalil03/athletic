# Muscle map generator: left half of each view; the right half is mirrored.
FRONT = {
  'body': [
    'M100 8 C112 8 120 18 120 32 C120 46 112 54 100 54 C88 54 80 46 80 32 C80 18 88 8 100 8 Z',  # head
    'M57 146 Q51 147 48 152 L56 156 Q60 150 57 146 Z',  # elbow
    'M73 284 Q72 296 76 302 L90 302 Q93 294 92 286 Z',  # knee
    'M80 304 L92 304 Q94 340 92 376 L86 380 Q84 340 80 304 Z',  # shin
    'M84 384 L94 384 Q98 396 96 404 L78 404 Q78 394 84 384 Z',  # foot
  ],
  'neck': ['M91 56 L109 56 L110 68 L90 68 Z'],
  'traps': ['M89 59 L88 70 L70 75 Q78 64 89 59 Z'],
  'front-delts': ['M70 79 Q61 80 57 92 Q58 104 63 106 Q70 98 74 84 Z'],
  'side-delts': ['M67 77 Q51 78 47 96 L50 108 Q54 92 60 84 Z'],
  'chest': ['M98 78 L77 80 Q69 94 70 108 Q84 118 98 113 Z'],
  'biceps': ['M60 110 Q52 112 49 124 Q48 136 52 144 Q58 146 61 140 Q64 124 64 112 Z'],
  'brachioradialis': ['M47 156 Q41 166 39 180 L44 182 Q50 170 53 158 Z'],
  'forearm-flexors': ['M56 158 Q52 172 48 190 L55 192 Q61 172 61 156 Z'],
  'fingers': ['M41 196 L55 197 Q55 210 51 220 Q45 225 39 220 Q36 208 41 196 Z'],
  'core': ['M98 117 L85 119 Q82 150 86 184 L98 190 Z',
           'M82 119 L73 114 Q68 140 73 166 L82 178 Q79 150 82 119 Z'],
  'abductors': ['M75 176 Q67 184 66 200 Q66 210 70 214 L76 196 Q78 186 84 180 Z'],
  'adductors': ['M98 196 L88 199 Q85 228 92 252 L98 250 Z'],
  'quads': ['M86 190 L79 198 Q69 226 70 254 Q71 272 74 281 Q82 287 91 282 Q93 258 88 232 Q85 210 86 190 Z'],
  'calves': ['M78 306 Q70 330 73 366 L79 370 Q80 336 82 306 Z'],
}
BACK = {
  'body': [
    'M100 8 C112 8 120 18 120 32 C120 46 112 54 100 54 C88 54 80 46 80 32 C80 18 88 8 100 8 Z',
    'M57 146 Q51 147 48 152 L56 156 Q60 150 57 146 Z',
    'M41 196 L55 197 Q55 210 51 220 Q45 225 39 220 Q36 208 41 196 Z',  # hand
    'M74 300 Q74 308 77 312 L93 312 Q95 306 94 300 Z',  # back of knee
    'M84 384 L94 384 Q98 396 96 404 L78 404 Q78 394 84 384 Z',
    'M82 374 L92 374 L92 382 L84 382 Z',  # ankle
  ],
  'neck': ['M91 56 L109 56 L109 64 L91 64 Z'],
  'traps': ['M100 61 L90 63 L68 76 L83 84 L100 104 Z'],
  'rear-delts': ['M68 80 Q60 82 57 94 Q58 104 63 106 Q70 96 80 86 Z'],
  'side-delts': ['M66 77 Q51 78 47 96 L50 108 Q54 92 60 84 Z'],
  'triceps': ['M60 110 Q52 112 49 124 Q48 136 52 144 Q58 146 62 140 Q65 124 64 112 Z'],
  'forearm-extensors': ['M47 156 Q41 168 39 190 L46 192 Q52 172 61 158 Z'],
  'upper-back': ['M98 108 L84 89 Q79 104 82 121 L98 131 Z'],
  'lats': ['M79 88 Q66 98 69 128 Q72 150 84 166 L98 170 L98 135 L80 125 Q75 106 79 88 Z'],
  'lower-back': ['M98 174 L86 170 Q83 180 85 192 L98 194 Z'],
  'abductors': ['M84 175 L74 178 Q67 186 68 196 L79 196 Q80 186 86 180 Z'],
  'glutes': ['M98 197 L82 199 Q70 212 73 234 Q86 246 98 239 Z'],
  'hamstrings': ['M97 244 L76 242 Q68 268 75 298 L94 298 Q99 270 97 244 Z'],
  'calves': ['M94 314 L77 314 Q69 334 74 356 Q84 368 92 358 Q99 338 94 314 Z'],
}
def svg(view, parts, demo=None):
    demo = demo or {}
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 412" data-view="{view}" class="muscle-map">']
    def g(inner):
        return f'<g>{inner}</g><g transform="matrix(-1 0 0 1 200 0)">{inner}</g>'
    body = ''.join(f'<path class="mm-body" d="{d}"/>' for d in parts['body'])
    out.append(g(body))
    for key, ds in parts.items():
        if key == 'body': continue
        cls = demo.get(key, '')
        inner = ''.join(f'<path class="mm-muscle {cls}" data-muscle="{key}" d="{d}"/>' for d in ds)
        out.append(g(inner))
    out.append('</svg>')
    return ''.join(out)
if __name__ == '__main__':
    import sys
    open('front.svg','w').write(svg('front', FRONT))
    open('back.svg','w').write(svg('back', BACK))
    demo = {'lats':'is-primary','biceps':'is-secondary','rear-delts':'is-secondary','brachioradialis':'is-secondary','forearm-flexors':'is-secondary','upper-back':'is-secondary'}
    css = '''body{margin:0;background:#0b0d11;display:flex;gap:24px;padding:24px;font-family:sans-serif}
.panel{display:flex;gap:16px;padding:16px;border-radius:24px}
.dark{background:#14171d}.light{background:#ffffff}
svg{width:200px;height:412px}
.dark .mm-body{fill:#272c36}.dark .mm-muscle{fill:#1f232b;stroke:#3a404c;stroke-width:.8}
.dark .is-primary{fill:#ff6a33;stroke:#ff8a5c}.dark .is-secondary{fill:#ff6a33;fill-opacity:.38;stroke:#ff8a5c;stroke-opacity:.6}
.light .mm-body{fill:#dfe3ea}.light .mm-muscle{fill:#e9ecf1;stroke:#c3c9d3;stroke-width:.8}
.light .is-primary{fill:#ff5a1f;stroke:#b83508}.light .is-secondary{fill:#ff5a1f;fill-opacity:.32;stroke:#b83508;stroke-opacity:.5}
.lbl .mm-muscle{fill-opacity:1}'''
    html = f'<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body>'
    for theme in ('dark','light'):
        html += f'<div class="panel {theme}">{svg("front",FRONT,demo)}{svg("back",BACK,demo)}</div>'
    html += '</body></html>'
    open('preview.html','w').write(html)
    # all-muscles map: each key a distinct hue for debugging
    import colorsys
    keys = sorted(set(list(FRONT)+list(BACK))-{'body'})
    css2 = 'body{margin:0;background:#fff;display:flex;gap:16px;padding:16px;font:11px sans-serif} svg{width:300px;height:618px} .mm-body{fill:#ccc} .mm-muscle{stroke:#333;stroke-width:.4}'
    for i,k in enumerate(keys):
        r,gg,b = colorsys.hsv_to_rgb(i/len(keys),.55,.95)
        css2 += f' [data-muscle="{k}"]{{fill:rgb({int(r*255)},{int(gg*255)},{int(b*255)})}}'
    legend = ''.join(f'<div><span style="display:inline-block;width:10px;height:10px" data-muscle-l="{k}"></span> {k}</div>' for k in keys)
    open('debug.html','w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>{css2}</style></head><body>{svg("front",FRONT)}{svg("back",BACK)}<div>{legend}</div></body></html>')
