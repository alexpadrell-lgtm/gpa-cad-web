/* node fuente/pruebas/rotulos.cjs URL carpeta — rótulos de los iconos con ratón, lápiz y dedo */
const { chromium } = require('playwright'); let mal = 0; const ok = (c, t, x = '') => { console.log((c ? 'bien  ' : 'MAL   ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch(), [url, out] = process.argv.slice(2);
  const c = await b.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => { mal++; console.log('PE', e.message); });
  await p.goto(url); await p.waitForTimeout(2000); const T = (ms) => p.waitForTimeout(ms), d = await c.newCDPSession(p);
  const rot = () => p.evaluate(() => { const r = document.querySelector('#gw-rot'), q = r.getBoundingClientRect(); return r.hidden ? null : { t: r.firstChild.textContent, s: r.querySelector('small')?.textContent || '', x: q.left, y: q.top, r: q.right, b: q.bottom }; });
  const caja = (s) => p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, t: q.top, b: q.bottom }; }, s);
  for (const [s, n] of [['[data-cmd=LINE]', 'Línea'], ['[data-cmd=DIMLINEAR]', 'Cota lineal'], ['#undo', 'Deshacer'], ['[data-cmd=MIRROR]', 'Simetría'], ['#pm-shapes', 'Formas paramétricas']]) {
    const q = await caja(s); await p.mouse.move(700, 500); await T(60); await p.mouse.move(q.x, q.y); await T(480); const r = await rot();
    ok(r && r.t === n && r.y >= q.b && r.x >= 0, 'ratón encima de ' + s, r && r.t + ' / ' + r.s); if (s === '[data-cmd=MIRROR]') await p.screenshot({ path: out + '/rotulo.png' });
    ok(await p.evaluate((s) => !document.querySelector(s).title, s), '  sin aviso doble del navegador');
  }
  let q = await caja('#st-otrack'); await p.mouse.move(q.x, q.y); await T(480); let r = await rot(); ok(r && r.b <= q.t && r.r <= 1366, 'abajo del todo, sale por encima', r && r.t);
  await p.mouse.move(700, 500); await T(80); ok(!(await rot()) && await p.evaluate(() => document.querySelector('[data-cmd=LINE]').title.startsWith('LINE')), 'al salir desaparece');
  await p.evaluate(() => document.querySelector('[data-cmd=CIRCLE] svg').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'pen', pointerId: 9, buttons: 0 }))); await T(450); r = await rot(); ok(r && r.t === 'Círculo', 'lápiz acercado sin tocar');
  await p.evaluate(() => document.querySelector('[data-cmd=CIRCLE] svg').dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'pen', pointerId: 9, buttons: 0 }))); await T(60); ok(!(await rot()), 'al alejar el lápiz desaparece');
  const todos = await p.evaluate(() => [...document.querySelectorAll('nav.tools button')].filter((b) => !b.title && b.offsetWidth).map((b) => b.outerHTML.slice(0, 60))); ok(!todos.length, 'todas las herramientas tienen rótulo', todos.join());
  q = await caja('[data-cmd=CIRCLE]'); const env = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), ocup = () => p.evaluate(() => __gpa.ED.busy);
  await env('touchStart', [{ x: q.x, y: q.y }]); await T(600); r = await rot(); await env('touchEnd', []); await T(200); ok(r && r.t === 'Círculo' && !(await ocup()), 'dedo mantenido: dice qué es y no ejecuta');
  await T(2300); ok(!(await rot()), 'se quita solo'); await p.touchscreen.tap(q.x, q.y); await T(250); ok(await ocup(), 'toque corto: ejecuta la orden'); await p.keyboard.press('Escape');
  await p.mouse.click(q.x, q.y); await T(200); ok(await ocup(), 'clic de ratón: ejecuta la orden'); await b.close(); console.log(mal ? mal + ' FALLOS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('ERR', e.message); process.exit(2); });
