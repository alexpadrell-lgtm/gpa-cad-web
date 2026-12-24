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
