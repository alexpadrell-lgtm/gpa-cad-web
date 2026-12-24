"""Construye docs/, lo que publica GitHub Pages: python3 fuente/build.py
Parte de fuente/base (la versión publicada en el artefacto) y le añade los módulos de fuente/src.
Cada sustitución se comprueba: si la base cambia y no encaja, falla en vez de publicar algo a medias."""
import hashlib, json, pathlib, re, shutil
D = pathlib.Path(__file__).parent; B, S, O = D/'base', D/'src', D.parent/'docs'
h = (B/'index.html').read_text()
def cambia(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a[:80]); h = h.replace(a, b)
def quita(ini, fin):
    global h
    assert h.count(ini) == 1, ini; i = h.index(ini); h = h[:i] + h[h.index(fin, i)+len(fin):]
quita('<script id="gpa-zip">', '</script>'); quita('<style id="gpa-lib-css">', '</style>'); quita('<script id="gpa-lib">', '</script>')
h = re.sub(r'<link[^>]*fonts\.g[^>]*>\n?', '', h); assert 'googleapis' not in h
cambia('let e=await fetch("ejemplo.dxf")', 'if(await window.__gpaWeb.hayArchivos())return;let e=await fetch("ejemplo.dxf")')
cambia('Al venir de DWG, las presentaciones no se incluyen en esta versi\\xF3n.', 'Al venir de DWG, el DXF no lleva las presentaciones: siguen en el DWG original, en Versiones.')
# Guardar un plano que viene de DWG: DXF completo de LibreDWG con los cambios aplicados encima (presentaciones, directrices, tablas…)
cambia('l=[...t.blocks.values()].filter(o=>o._new),r,n;try{if(e.isDxf&&e.text){', 'l=[...t.blocks.values()].filter(o=>o._new),r,n;try{if(!e.isDxf&&!e.text&&window.__gpaDxfCompleto)await window.__gpaDxfCompleto(e);if(e.text&&!window.__gpaSimple){')
cambia('n=e.name.replace(/\\.dxf$/i,"")+".dxf"}else r=', 'n=e.name.replace(/\\.(dwg|dxf)$/i,"")+".dxf"}else r=')
cambia('e.isDxf&&e.enc||"utf-8"', '!window.__gpaSimple&&e.text&&e.enc||"utf-8"')
cambia('e.isDxf||(c+="', '!window.__gpaSimple&&e.text||(c+="')
src = {p.name: p.read_text() for p in S.iterdir()}
caras = ''.join(f'@font-face{{font-family:"{f}";font-weight:{w};font-display:swap;src:url(fuentes/{n}-latin-{w}-normal.woff2) format("woff2")}}'
    for f, n, ws in (('IBM Plex Sans Condensed','ibm-plex-sans-condensed',(400,500,600,700)),('IBM Plex Mono','ibm-plex-mono',(400,500))) for w in ws)
cambia('<title>GPA CAD</title>', '''<title>GPA CAD</title>
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="iconos/192.png"><link rel="apple-touch-icon" href="iconos/180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="GPA CAD"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="robots" content="noindex">
<style>'''+caras+'</style>')
i = h.index('<script>(()=>{var cl='); h = h[:i] + '<script>' + src['plataforma.js'] + src['zip.js'] + '</script>\n' + h[i:]
i = h.rindex('</body>'); h = h[:i] + f"<style>{src['interfaz.css']}</style>\n<script>{src['archivos.js']}</script>\n<script>{src['interfaz.js']}</script>\n" + h[i:]
shutil.rmtree(O, ignore_errors=True); O.mkdir()
w = (B/'worker.js').read_text(); a = 'if(e!=="open")return;'; assert w.count(a) == 1
(O/'worker.js').write_text(w.replace(a, 'if(e==="dxf"){try{let P=await Vu(),o=P.dwg_write_dxf(r);if(!o||!o.length)throw new Error("conversi\\xF3n vac\\xEDa");let[f,A]=Hu(o);self.postMessage({id:l,ok:!0,text:f,enc:A})}catch(x){self.postMessage({id:l,ok:!1,error:String(x&&x.message||x)})}return}'+a))
for f in ('libredwg-web.wasm','ejemplo.dxf'): shutil.copy(B/f, O/f)
shutil.copy(S/'nuevo.dxf', O/'nuevo.dxf') if (S/'nuevo.dxf').exists() else shutil.copy(D/'nuevo.dxf', O/'nuevo.dxf')
shutil.copytree(D/'iconos', O/'iconos'); shutil.copytree(D/'fuentes', O/'fuentes')
(O/'manifest.webmanifest').write_text(json.dumps({'id':'./','name':'GPA CAD','short_name':'GPA CAD','lang':'es','start_url':'./','scope':'./','display':'standalone','background_color':'#14181d','theme_color':'#f7f8f9',
  'icons':[{'src':f'iconos/{n}.png','sizes':f'{n}x{n}','type':'image/png','purpose':p} for n in (192,512) for p in ('any','maskable')]}, ensure_ascii=False))
(O/'.nojekyll').write_text('')
m = hashlib.sha256(h.encode() + src['sw.js'].encode())
for p in sorted(O.rglob('*')):
    if p.is_file(): m.update(p.read_bytes())
v = m.hexdigest()[:10]
(O/'index.html').write_text(h.replace('__VERSION__', v))
fs = ['./'] + sorted(p.relative_to(O).as_posix() for p in O.rglob('*') if p.is_file() and p.name not in ('.nojekyll',))
(O/'sw.js').write_text(src['sw.js'].replace('__VERSION__', v).replace('__FILES__', json.dumps(fs)))
print('versión', v, len(fs), 'archivos')
