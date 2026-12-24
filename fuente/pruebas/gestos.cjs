/* node fuente/pruebas/gestos.cjs URL — toques de dos y tres dedos */
const { chromium } = require('playwright');
let mal = 0; const ok = (c, t, x = '') => { console.log((c ? 'bien  ' : 'MAL   ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch();
  for (const [n, w, h] of [['ipad_h', 1366, 1024], ['ipad_v', 1024, 1366]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true }), p = await c.newPage(); p.on('pageerror', (e) => { mal++; console.log('PE', e.message); });
    await p.goto(process.argv[2]); await p.waitForTimeout(2000); const d = await c.newCDPSession(p), T = (ms) => p.waitForTimeout(ms);
    const env = (type, pts) => d.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const P = (k, e = 0) => Array.from({ length: k }, (_, i) => [w / 2 - 80 + i * 90 - (i ? -e : e), h / 2 + i * 15]);
    // los dedos llegan y se van de uno en uno, como en la realidad
    const toque = async (k, j = 0) => { for (let i = 1; i <= k; i++) await env('touchStart', P(k).slice(0, i)); if (j) await env('touchMove', P(k, j)); for (let i = k - 1; i >= 0; i--) await env('touchEnd', P(k, j).slice(0, i)); await T(250); };
    const num = () => p.evaluate(() => __gpa.model().length), vista = () => p.evaluate(() => JSON.stringify(__gpa.API.view())), sel = () => p.evaluate(() => __gpa.S.sel.size + '/' + __gpa.ED.busy);
    const cmd = async (...xs) => { for (const x of xs) { await p.fill('#cmd-input', x); await p.press('#cmd-input', 'Enter'); await T(120); } };
    const n0 = await num(); await cmd('L', '0,0', '3,3', '', 'L', '1,0', '4,3', ''); const n2 = await num(), v = await vista();
    await toque(2); ok(await num() === n2 - 1, n + ': dos dedos deshacen'); ok(await vista() === v, n + ': la vista no se mueve'); ok(await sel() === '0/false', n + ': no designa ni inicia nada', await sel());
    await toque(2, 5); ok(await num() === n0, n + ': deshace aunque los dedos tiemblen'); ok(await vista() === v, n + ': el temblor no mueve la vista');
    await toque(2); ok(await num() === n0, n + ': sin nada que deshacer no pasa nada');
    await toque(3); ok(await num() === n0 + 1, n + ': tres dedos rehacen'); await toque(3); ok(await num() === n2, n + ': tres dedos rehacen otra vez'); ok(await vista() === v, n + ': la vista sigue igual');
    await env('touchStart', P(2)); for (let e = 10; e <= 90; e += 20) await env('touchMove', P(2, e)); await env('touchEnd', []); await T(250); ok(await num() === n2 && await vista() !== v, n + ': el zoom con dos dedos no deshace');
    await env('touchStart', P(2)); await T(600); await env('touchEnd', []); await T(200); ok(await num() === n2, n + ': dejar dos dedos apoyados no deshace');
    const v2 = await vista(); await env('touchStart', P(1)); for (let i = 1; i < 6; i++) await env('touchMove', [[w / 2 - 80 + i * 20, h / 2]]); await env('touchEnd', []); await T(200); ok(await num() === n2 && await vista() !== v2, n + ': un dedo sigue desplazando');
    await cmd('L', '0,0', '2,0', '2,2'); const a = await num(); await toque(2); const e1 = await p.evaluate(() => [__gpa.ED.busy, document.querySelector('#cmd-log').textContent.slice(-60)]); ok(e1[0], n + ': con la orden LINE en marcha quita el último tramo y sigue', a + '→' + await num() + ' ' + e1[1]); await toque(3); await p.keyboard.press('Escape'); await T(150);
    const m = await num(); await p.evaluate(([x, y]) => { const f = (t, type, id, dx) => document.querySelector('#ov').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: type, pointerId: id, clientX: x + dx, clientY: y, button: 0, buttons: 1 })); f('pointerdown', 'pen', 50, 0); f('pointerdown', 'touch', 51, 60); f('pointerdown', 'touch', 52, 120); f('pointerup', 'touch', 51, 60); f('pointerup', 'touch', 52, 120); f('pointercancel', 'pen', 50, 0); }, [w / 2, h / 2]); await T(200); ok(await num() === m, n + ': la mano apoyada con el lápiz no deshace');
    await c.close();
  }
  await b.close(); console.log(mal ? mal + ' FALLOS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('ERR', e.message); process.exit(2); });
