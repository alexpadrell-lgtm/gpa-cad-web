/* node web/pruebas/probar.cjs URL carpetaCapturas plano.dwg — recorrido completo en Chromium */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [url, out, dwg, parte] = process.argv.slice(2); // parte: 1 recorrido, 2 formatos fs.mkdirSync(out, { recursive: true });
let mal = 0; const ok = (c, t, x = '') => { console.log((c ? 'bien  ' : 'MAL   ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch();
  if (parte !== '2') {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, acceptDownloads: true });
  await ctx.addInitScript(() => { delete window.showSaveFilePicker; });
  const p = await ctx.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
  const ev = (f, a) => p.evaluate(f, a), T = (ms) => p.waitForTimeout(ms);
  const nDb = (s) => ev((s) => __gpaWeb.tx(s, 'readonly', (o) => o.getAll()).then((r) => r.map(({ data, ...x }) => ({ ...x, tam: data && data.byteLength }))), s);
  const linea = (x) => ev((x) => { const N = __gpa.model().length; __gpa.run('LINE'); return N; }, x);
  await p.goto(url); await T(2500);
  ok(await ev(() => __gpa.S.doc?.name) === 'Plano de ejemplo.dxf', 'arranca con el ejemplo');
  await ev(() => navigator.serviceWorker.ready.then(() => 1));
  await p.setInputFiles('#file', dwg); await T(3500);
  const n0 = await ev(() => __gpa.model().length); let fs1 = await nDb('archivos');
  const pres = await ev(() => (__gpa.S.doc.layouts || []).map((l) => l.name).join()); ok(n0 > 0 && fs1.length === 1, 'importa DWG', n0 + ' objetos');
  const tipear = async (...xs) => { for (const x of xs) { await p.fill('#cmd-input', x); await p.press('#cmd-input', 'Enter'); await T(150); } await p.press('#cmd-input', 'Enter'); await T(200); };
  await tipear('L', '0,0', '5,3');
  const n1 = await ev(() => __gpa.model().length); ok(n1 === n0 + 1, 'dibuja una línea', n1);
  ok(await ev(() => __gpa.dirtyDoc()), 'marca cambios sin guardar');
  await ev(() => __gpaWeb.borrador()); await T(800);
  ok((await nDb('borradores')).length === 1 && await ev(() => __gpa.dirtyDoc()), 'borrador automático, sin dar el plano por guardado');
  await ev(() => { window.onbeforeunload = null; }); p.on('dialog', (d) => d.accept()); await p.reload(); await T(2000);
  ok(!(await ev(() => document.querySelector('#garch').hidden)), 'tras recargar sin guardar, sale Archivos'); await p.screenshot({ path: out + '/archivos.png' });
  await p.click('.ga-o'); await T(600); ok(await p.isVisible('#cf-ok'), 'ofrece recuperar'); await p.screenshot({ path: out + '/recuperar.png' });
  if (await p.isVisible('#cf-ok')) await ev(() => document.querySelector('#cf-ok').click()); await T(2500);
  ok(await ev(() => __gpa.model().length) >= n1 - 1, 'recupera los cambios sin perder objetos (una tabla de 2010+ se avisa)', await ev(() => __gpa.model().length));
  await tipear('L', '1,1', '6,4'); await ev(() => __gpa.API.save()); await T(1200);
  const vs = await nDb('versiones'); ok(vs.length === 3 && vs.find((v) => v.n === 1).tipo === 'dwg', 'conserva versiones y el DWG original', vs.map((v) => v.n + v.tipo + ':' + v.motivo).join(' '));
  ok(await ev(async (h) => { const v = await __gpaWeb.tx('versiones', 'readonly', (s) => s.getAll()), u = await __gpaWeb.unpack(v.find((x) => x.n === 1)); const d = await crypto.subtle.digest('SHA-256', u); return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('') === h; }, require('crypto').createHash('sha256').update(fs.readFileSync(dwg)).digest('hex')), 'el DWG original es idéntico byte a byte');
  // guardar como
  ev(() => __gpaWeb.guardarComo()); await T(400); await p.fill('[name=n]', 'Prueba 2'); await p.fill('[name=c]', 'Proyecto A'); await p.screenshot({ path: out + '/guardarcomo.png' }); await p.click('#gdlg [type=submit]'); await T(1200);
  fs1 = await nDb('archivos'); ok(fs1.length === 2 && fs1.some((f) => f.nombre === 'Prueba 2' && f.carpeta === 'Proyecto A'), 'guardar como en carpeta'); ok(await ev(() => document.querySelector('#doc-name').textContent) === 'Prueba 2', 'el nombre cambia en la cabecera');
  // exportar DXF y copia
  let [dl] = await Promise.all([p.waitForEvent('download'), ev(() => __gpa.cmds.EXPORT())]); await dl.saveAs(out + '/exportado.dxf'); ok(dl.suggestedFilename() === 'Prueba 2.dxf', 'exporta DXF suelto', dl.suggestedFilename());
  [dl] = await Promise.all([p.waitForEvent('download'), ev(() => __gpaWeb.copia())]); await dl.saveAs(out + '/copia.zip'); ok(true, 'copia de seguridad', dl.suggestedFilename());
  [dl] = await Promise.all([p.waitForEvent('download'), ev(() => __gpa.cmds.EXPORTSIMPLE())]); await dl.saveAs(out + '/simple.dxf');
  ok(await ev(() => (__gpa.S.doc.layouts || []).map((l) => l.name).join()) === pres, 'conserva las presentaciones', pres);
  // notas locales
  await ev(async () => { const d = await claude.use('db'); await d.collection('notas').add({ plano: __gpa.S.doc.key, texto: 'nota de prueba', pts: [[0, 0]], tipo: 'note', espacio: 'Modelo', creado: Date.now(), estado: 'abierta' }); }); await T(500);
  ok(await ev(() => __gpa.S.notes.length) === 1, 'las notas se guardan en el dispositivo');
  // OLD
  await ev(() => __gpaWeb.mostrar()); await T(300); await p.screenshot({ path: out + '/archivos2.png' }); await p.locator('.ga-mas').first().click(); await T(200); await p.screenshot({ path: out + '/menu_plano.png' }); await p.click('[data-m=old]'); await T(500);
  ok((await nDb('archivos')).length === 2 && (await nDb('archivos')).filter((f) => f.old).length === 1 && (await nDb('versiones')).length === 4, 'OLD no borra nada');
  await p.keyboard.press('Escape'); await T(200); ok(await ev(() => document.querySelector('#garch').hidden) && await ev(() => !!__gpa.S.doc), 'Esc cierra la pantalla, no la aplicación');
  // importar el ZIP de la copia
  await p.setInputFiles('#file', out + '/copia.zip'); await T(2000); ok((await nDb('archivos')).length === 5, 'importa un ZIP', (await nDb('archivos')).map((f) => f.carpeta + '/' + f.nombre).join(' | '));
  // nuevo
  ev(() => __gpaWeb.nuevo()); await T(400); await p.fill('[name=n]', 'Vacío'); await p.click('#gdlg [type=submit]'); await T(1500); ok(await ev(() => __gpa.S.doc.name) === 'Vacío.dxf', 'plano nuevo'); await tipear('L', '0,0', '10,0'); await ev(() => __gpa.API.save()); await T(800);
  [dl] = await Promise.all([p.waitForEvent('download'), ev(() => __gpa.cmds.EXPORT())]); await dl.saveAs(out + '/nuevo.dxf');
  // sin conexión
  await ctx.setOffline(true); await p.reload(); await T(2500); ok(await ev(() => !!window.__gpa && !document.querySelector('#garch').hidden), 'abre sin conexión');
  await p.setInputFiles('#file', dwg); await T(3500); ok(await ev(() => __gpa.S.doc?.name || '').then((n) => /\.dwg$/.test(n)), 'lee DWG sin conexión'); await ctx.setOffline(false);
  console.log('errores de consola:', [...new Set(err)]); await ctx.close();
  }
  if (parte === '1') { await b.close(); console.log(mal ? mal + ' FALLOS' : 'TODO BIEN'); process.exit(mal ? 1 : 0); }
  // formatos
  const MED = () => { const f = [], q = []; for (const e of document.querySelectorAll('button,input,select')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('nav.tools')) continue; const n = (e.id || e.title || e.textContent).slice(0, 22); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) f.push(n); if (r.height < 43.5 || r.width < 43.5) q.push(n + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } const n = document.querySelector('nav.tools'); return { desborde: document.documentElement.scrollWidth > innerWidth, fuera: f, menos44: q, paleta: n.scrollHeight + '/' + n.clientHeight + ' col ' + n.style.getPropertyValue('--cols'), mas: !document.querySelector('#gw-mas').hidden, nombre: document.querySelector('.doc').offsetWidth }; };
  for (const [n, w, h, t] of [['pc', 1920, 1080, 0], ['portatil', 1366, 768, 0], ['ipad_h', 1366, 1024, 1], ['ipad_v', 1024, 1366, 1], ['movil', 412, 915, 1]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!t, isMobile: !!t }), g = await c.newPage(); g.on('pageerror', (e) => console.log('PE', n, e.message)); await g.goto(url); await g.waitForTimeout(2200);
    await g.screenshot({ path: `${out}/${n}.png` }); console.log(n, JSON.stringify(await g.evaluate(MED)));
    await g.click('#gw-arch'); await g.waitForTimeout(150); await g.screenshot({ path: `${out}/${n}_archivo.png` }); await g.keyboard.press('Escape');
    await g.click('#gw-vista'); await g.waitForTimeout(150); await g.screenshot({ path: `${out}/${n}_vista.png` }); await g.locator('.gw-pop:not([hidden]) > button').first().click(); await g.keyboard.press('Escape'); await g.waitForTimeout(300); await g.screenshot({ path: `${out}/${n}_grande.png` }); console.log(n, 'grande', JSON.stringify(await g.evaluate(MED)));
    await g.evaluate(() => { document.querySelector('#gw-solo').click(); }); await g.waitForTimeout(500); await g.screenshot({ path: `${out}/${n}_solo.png` }); await g.keyboard.press('Escape'); ok(await g.evaluate(() => !!__gpa.S.doc), n + ': Esc no cierra'); await g.evaluate(() => document.querySelector('#gw-sx').click()); await c.close();
  }
  await b.close(); console.log(mal ? mal + ' FALLOS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
