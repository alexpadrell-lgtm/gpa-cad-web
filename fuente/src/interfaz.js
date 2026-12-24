/* GPA CAD web · interfaz: menú Archivo, menú Vista, tamaño de iconos, solo dibujo, barra flotante y versiones nuevas. */
(() => {
  const G = window.__gpa, W = window.__gpaWeb; if (!G || !W) return;
  const $ = (s) => document.querySelector(s), S = G.S, API = G.API, root = document.documentElement;
  const get = (k, d) => localStorage.getItem(k) ?? d;
  const mk = (id, cls, html, title) => { const b = document.createElement("button"); b.type = "button"; b.id = id; b.className = cls; b.innerHTML = html; if (title) b.title = title; return b; };

  /* Cabecera */
  const top = $("header.top"), bA = mk("gw-arch", "btn primary gw-x", "Archivo", "Archivo: abrir, guardar, exportar"), bV = mk("gw-vista", "btn gw-x", "Vista", "Vista: fondo, colores, grosores y tamaño de iconos");
  const bS = mk("gw-solo", "btn icon gw-x", '<svg viewBox="0 0 20 20"><path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5"/></svg>', "Solo dibujo: esconde las barras");
  bS.setAttribute("aria-label", "Solo dibujo");
  $("#open").before(bA); $(".lyc").after(bV); top.append(bS);
  const pops = [];
  function pop(btn, fill) {
    const p = document.createElement("div"); p.className = "gw-pop"; p.hidden = true; document.body.append(p); pops.push(p);
    btn.setAttribute("aria-expanded", "false"); p._b = btn;
    btn.onclick = () => { const ab = !p.hidden; cierra(); if (ab) return; fill(p); p.hidden = false; btn.setAttribute("aria-expanded", "true");
      const r = btn.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.left)) + "px"; p.style.top = r.bottom + 6 + "px"; };
    return p;
  }
  const cierra = () => pops.forEach((p) => { p.hidden = true; p._b.setAttribute("aria-expanded", "false"); });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".gw-pop") && !pops.some((p) => p._b.contains(e.target))) cierra(); }, true);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && pops.some((p) => !p.hidden)) { e.preventDefault(); e.stopImmediatePropagation(); cierra(); } }, true);
  const fila = (p, t, k, fn, off) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = "<span>" + t + "</span><i>" + (k || "") + "</i>"; b.disabled = !!off; b.onclick = () => { cierra(); fn(); }; p.append(b); };
  pop(bA, (p) => {
    p.innerHTML = ""; const n = !S.doc, id = W.abierto();
    fila(p, "Archivos", "", () => W.mostrar()); fila(p, "Plano nuevo", "", () => W.nuevo()); fila(p, "Importar DWG, DXF o ZIP", "", () => $("#file").click());
    p.append(document.createElement("hr"));
    fila(p, "Guardar", "Ctrl+S", () => API.save(), n); fila(p, "Guardar como", "", () => W.guardarComo(), n); fila(p, "Renombrar", "", () => W.renombrar(id), !id); fila(p, "Versiones", "", () => W.versiones(id), !id);
    p.append(document.createElement("hr"));
    fila(p, "Exportar DXF", "", () => G.cmds.EXPORT(), n); fila(p, "Exportar DXF simplificado", "", () => G.cmds.EXPORTSIMPLE(), n); fila(p, "PDF e impresión", "Ctrl+P", () => G.cmds.PLOT(), n); fila(p, "Copia de seguridad", "", () => W.copia());
  });
  const vc = $("header.top > .view-ctl"), pV = pop(bV, () => pinta());
  pV.append(vc); const hr = document.createElement("hr"), bI = document.createElement("button"), bF = document.createElement("button"); bI.type = bF.type = "button"; pV.append(hr, bI, bF);
  function pinta() {
    const g = root.dataset.iconos === "grande";
    bI.innerHTML = "<span>Tamaño de iconos</span><i>" + (g ? "Grande" : "Normal") + "</i>"; bF.innerHTML = "<span>Barra flotante</span><i>" + (S.fbar ? "Visible" : "Oculta") + "</i>";
  }
  const iconos = (v) => { root.dataset.iconos = v; localStorage.setItem("gpa-iconos", v); pinta(); setTimeout(() => dispatchEvent(new Event("resize")), 60); };
  bI.onclick = () => iconos(root.dataset.iconos === "grande" ? "normal" : "grande");
  bF.onclick = () => { $("#st-fbar").click(); pinta(); };

  /* Paleta: las columnas necesarias para que quepa; si aun así no cabe, un botón visible avanza */
  const nav = $("nav.tools"), mas = mk("gw-mas", "", "Más ▾", "Ver el resto de herramientas"); nav.parentElement.append(mas);
  function paleta() {
    if (innerWidth > 600) for (let c = 2; c <= 3; c++) { nav.style.setProperty("--cols", c); if (nav.scrollHeight <= nav.clientHeight + 1) break; } else nav.style.removeProperty("--cols");
    flecha();
  }
  function flecha() {
    mas.hidden = true; nav.style.paddingBottom = "";
    if (nav.scrollHeight <= nav.clientHeight + 2) return;
    nav.style.paddingBottom = "52px";
    const r = nav.getBoundingClientRect(), q = nav.parentElement.getBoundingClientRect(), fin = nav.scrollTop + nav.clientHeight >= nav.scrollHeight - 4;
    mas.hidden = false; mas.textContent = fin ? "▴" : "Más ▾"; mas.dataset.fin = fin ? 1 : ""; mas.style.cssText = "left:" + (r.left - q.left) + "px;width:" + (r.width - 1) + "px;top:" + (r.bottom - q.top - 44) + "px";
  }
  if (getComputedStyle(nav.parentElement).position === "static") nav.parentElement.style.position = "relative";
  nav.addEventListener("scroll", flecha, { passive: true });
  mas.onclick = () => nav.scrollTo({ top: mas.dataset.fin ? 0 : nav.scrollTop + nav.clientHeight * 0.7, behavior: "smooth" });
  new ResizeObserver(paleta).observe(nav.parentElement); addEventListener("resize", paleta);

  /* Solo dibujo */
  const sal = document.createElement("div"); sal.id = "gw-sal"; $("#stage").append(sal);
  const sB = mk("gw-sg", "btn", "Guardar"), sX = mk("gw-sx", "btn", "Mostrar barras"); sal.append(sB, sX); sB.onclick = () => API.save();
  sal.addEventListener("pointerdown", (e) => e.stopPropagation());
  async function solo(on) {
    document.body.classList.toggle("solo", on); dispatchEvent(new Event("resize"));
    if (W.ios || !document.documentElement.requestFullscreen) return;
    try {
      if (on) { await root.requestFullscreen(); await navigator.keyboard?.lock?.(["Escape"]); }   // Esc sigue siendo del dibujo
      else if (document.fullscreenElement) { navigator.keyboard?.unlock?.(); await document.exitFullscreen(); }
    } catch {}
  }
  bS.onclick = () => solo(true); sX.onclick = () => solo(false);

  /* Barra flotante: encoger. Moverla ya era posible arrastrando la cabecera */
  const fb = $("#fbar");
  if (fb) {
    const e = mk("gw-enc", "", "", "Encoger o ampliar la barra"); fb.querySelector(".fb-h").after(e);
    const pon = (m) => { fb.classList.toggle("mini-b", m); e.textContent = m ? "▾" : "▴"; e.setAttribute("aria-label", m ? "Ampliar la barra" : "Encoger la barra"); localStorage.setItem("gpa-fmini", m ? 1 : ""); dispatchEvent(new Event("resize")); };
    e.addEventListener("click", (x) => { x.stopPropagation(); pon(!fb.classList.contains("mini-b")); }); pon(!!get("gpa-fmini", ""));
  }
  const ai = $("#ai-fab"); if (ai) ai.style.display = "none";   // el asistente necesita Claude
  iconos(get("gpa-iconos", "normal")); paleta();

  /* Toque con dos dedos: deshacer. Con tres: rehacer.
     Solo cuenta si todos los dedos bajan y suben casi a la vez y sin moverse; si no, es zoom o desplazamiento.
     Con el lápiz apoyado o recién levantado no se atiende, para que la mano no deshaga nada. */
  const stg = $("#stage"), dedos = new Map(); let gt = null, lapiz = 0;
  const vis = () => { const v = API.view(); return v && { ...v }; };
  function bajar(e) {
    if (e.pointerType === "pen") { lapiz = Infinity; gt = null; return; }
    if (e.pointerType !== "touch" || !stg.contains(e.target)) return;
    const t = performance.now();
    if (!dedos.size) gt = { t, max: 0, ok: t - lapiz > 500 && S.doc && /^(cv|ov|stage)$/.test(e.target.id), v: S.doc && vis() };
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    if (gt) { gt.max = Math.max(gt.max, dedos.size); if (t - gt.t > 220 || !/^(cv|ov|stage)$/.test(e.target.id)) gt.ok = false; }
  }
  function mover(e) { const d = dedos.get(e.pointerId); if (d && gt && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 14) gt.ok = false; }
  function subir(e) {
    if (e.pointerType === "pen") { lapiz = performance.now(); return; }
    if (!dedos.delete(e.pointerId)) return;
    if (e.type === "pointercancel" && gt) gt.ok = false;
    if (dedos.size) return;
    const g = gt; gt = null;
    if (!g || !g.ok || g.max < 2 || g.max > 3 || performance.now() - g.t > 380) return;
    setTimeout(() => {                                       // después de que el programa cierre su propio gesto
      if (g.v) { Object.assign(API.view(), g.v); S.dirty = S.ovDirty = true; }
      if (g.max === 2) { const b = fb && fb.querySelector('[data-a="undo"]'), n = S.undo.length, c = G.ED.busy; b ? b.click() : API.undo(); if (!c) API.toast(n ? "Deshacer" : "Nada que deshacer"); }
      else if (G.ED.busy) API.toast("Termina la orden para rehacer");
      else { const n = S.redo.length; API.redo(); API.toast(n ? "Rehacer" : "Nada que rehacer"); }
    }, 0);
  }
  addEventListener("pointerdown", bajar, true); addEventListener("pointermove", mover, true); addEventListener("pointerup", subir, true); addEventListener("pointercancel", subir, true);

  /* Rótulo bajo cada icono: ratón o lápiz encima, y con el dedo al tocar o al mantener pulsado (mantener no ejecuta la orden).
     Mientras se ve, se retira el «title» para que no salga además el aviso del navegador. */
  const rot = document.createElement("div"); rot.id = "gw-rot"; rot.hidden = true; rot.setAttribute("role", "tooltip"); document.body.append(rot);
  let de = null, tit = "", tE = 0, tQ = 0, tL = 0, largo = null, visto = 0, fijo = false;
  const may = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function partir(t) {
    let m = /^([A-Z][A-Z0-9]*)\s*(?:\(([^)]+)\))?\s*·\s*([^·]+?)(?:\s*·\s*(.+))?$/.exec(t);
    if (m) { const [n, ...d] = m[3].split(/[,:]\s*/); return [may(n), [m[1], m[2], d.join(", "), m[4]].filter(Boolean).join(" · ")]; }
    m = /^([^(:]+?)\s*(?:\(([^)]*)\))?(?::\s*(.+))?$/.exec(t);
    return m && (m[2] || m[3]) ? [may(m[1]), [m[2], m[3]].filter(Boolean).join(" · ")] : [may(t), ""];
  }
  function suelta() { fijo = false; clearTimeout(tE); clearTimeout(tQ); clearTimeout(tL); if (de) { if (!de.title) de.title = tit; if (!rot.hidden) visto = performance.now(); } de = null; rot.hidden = true; }
  function toma(b) { suelta(); de = b; tit = b.title; b.removeAttribute("title"); if (!b.hasAttribute("aria-label") && !b.textContent.trim()) b.setAttribute("aria-label", partir(tit)[0]); }
  function ense() {
    if (!de || !de.isConnected) return suelta();
    const [n, d] = partir(tit); rot.textContent = n; if (d) { const s = document.createElement("small"); s.textContent = d; rot.append(s); }
    rot.hidden = false; const r = de.getBoundingClientRect(), w = rot.offsetWidth, h = rot.offsetHeight;
    rot.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + "px";
    rot.style.top = (r.bottom + 6 + h > innerHeight - 4 ? r.top - h - 6 : r.bottom + 6) + "px";
  }
  const icono = (e) => { const b = e.target.closest && e.target.closest("button, select"); return b && (b === de || b.title) && !b.closest("#lyc-dd") ? b : null; };
  addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch" || e.buttons) return;
    const b = icono(e); if (b === de) return; if (!b) return suelta();
    toma(b); tE = setTimeout(ense, performance.now() - visto < 500 ? 0 : 350);
  }, true);
  // El lápiz que se aleja de la pantalla solo avisa con «pointerout». Tras un toque, el rótulo espera a su tiempo.
  addEventListener("pointerout", (e) => { if (de && !fijo && e.pointerType !== "touch" && !e.buttons && !de.contains(e.relatedTarget)) suelta(); }, true);
  addEventListener("pointerdown", (e) => {
    largo = null; const b = icono(e); if (!b) return suelta();
    if (e.pointerType === "mouse") { clearTimeout(tE); rot.hidden = true; return; }
    if (b !== de) toma(b); clearTimeout(tE);
    tL = setTimeout(() => { largo = b; ense(); }, 450);
  }, true);
  addEventListener("pointerup", (e) => { if (e.pointerType === "mouse" || !de) return; clearTimeout(tL); if (!icono(e)) return suelta(); if (de.tagName === "SELECT") return suelta(); ense(); fijo = true; tQ = setTimeout(suelta, largo ? 2200 : 1300); }, true);
  addEventListener("pointercancel", suelta, true); addEventListener("wheel", suelta, { capture: true, passive: true }); nav.addEventListener("scroll", suelta, { passive: true });
  addEventListener("click", (e) => { if (largo && largo.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } largo = null; }, true);
  addEventListener("contextmenu", (e) => { if (largo && largo.contains(e.target)) e.preventDefault(); }, true);

  /* Sin conexión y versiones nuevas */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    const av = document.createElement("div"); av.id = "gw-avi"; av.hidden = true; av.setAttribute("role", "status"); document.body.append(av);
    let pedido = false;
    const avisa = (w) => {
      av.innerHTML = "<span>Hay una versión nueva de GPA CAD.</span>"; const a = mk("", "btn primary", "Actualizar"), d = mk("", "btn", "Luego"); av.append(a, d); av.hidden = false;
      d.onclick = () => { av.hidden = true; };
      a.onclick = async () => { if (G.dirtyDoc()) { API.toast("Guarda antes el plano abierto."); return; } pedido = true; w.postMessage("activar"); };
    };
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (pedido) location.reload(); });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => {
      if (r.waiting && navigator.serviceWorker.controller) avisa(r.waiting);
      r.addEventListener("updatefound", () => { const w = r.installing; w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) avisa(w); }); });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update().catch(() => {}); });
    }).catch((e) => console.warn("sin modo sin conexión", e));
  }
})();
