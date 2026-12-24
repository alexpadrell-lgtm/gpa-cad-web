/* GPA CAD web · gestor de archivos. Se carga después del programa y se apoya en window.__gpa.
   Cada plano es una ficha (archivos) con todas sus versiones (versiones). La primera es el original importado, DWG incluido.
   Hay además un borrador automático por plano. Nada se borra: solo se pasa a OLD. */
(() => {
  const G = window.__gpa, W = window.__gpaWeb;
  if (!G || !W) return;
  const S = G.S, API = G.API, { tx, uid, pack, unpack } = W;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " kB");
  const when = (t) => new Date(t).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const stem = (n) => n.replace(/^.*[\\/]/, "").replace(/\.(dwg|dxf)$/i, "").trim() || "Plano";
  const clean = (n) => String(n || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim().slice(0, 120);
  const why = (e) => (e && e.name === "QuotaExceededError" ? "no queda espacio en el dispositivo" : (e && e.message) || String(e));
  const all = (st) => tx(st, "readonly", (s) => s.getAll());
  const getF = (id) => tx("archivos", "readonly", (s) => s.get(id));
  const versOf = async (id) => (await tx("versiones", "readonly", (s) => s.index("archivo").getAll(id))).sort((a, b) => b.n - a.n);
  let cur = null;                                  // id del plano abierto en el gestor
  const linked = () => (S.doc && cur && S.doc === cur.doc ? cur.id : null);

  let persistTried = false;
  async function persist() { if (persistTried || !navigator.storage?.persist) return; persistTried = true; try { await navigator.storage.persist(); } catch {} }

  function thumb() {
    try {
      const c = $("#cv"), w = 320, h = 200, o = document.createElement("canvas"); o.width = w; o.height = h;
      const k = Math.max(w / c.width, h / c.height), x = o.getContext("2d");
      x.fillStyle = S.bgDark ? "#1b1f24" : "#fff"; x.fillRect(0, 0, w, h);
      x.drawImage(c, (w - c.width * k) / 2, (h - c.height * k) / 2, c.width * k, c.height * k);
      return o.toDataURL("image/jpeg", 0.7);
    } catch { return ""; }
  }

  /* ── Escritura ── */
  async function crear(nombre, carpeta, u8, tipo, extra = {}) {
    const id = uid(), t = Date.now(), p = await pack(u8);
    const usados = new Set((await all("archivos")).filter((f) => f.carpeta === carpeta && !f.old).map((f) => f.nombre.toLowerCase()));
    let nom = clean(nombre) || "Plano", i = 2; const base = nom;
    while (usados.has(nom.toLowerCase())) nom = base + " (" + i++ + ")";
    const f = { id, nombre: nom, carpeta, creado: t, modificado: t, bytes: u8.length, n: 1, old: false, mini: "", clave: "", ...extra };
    await tx(["archivos", "versiones"], "readwrite", (a, v) => { a.put(f); v.put({ id: id + "/1", archivo: id, n: 1, fecha: t, bytes: u8.length, tipo, motivo: extra.motivo || "Original", ...p }); });
    persist();
    return f;
  }
  // La ficha se lee dentro de la misma transacción: dos ventanas no se pisan el número de versión.
  async function versionar(id, u8, tipo, motivo, mini) {
    const p = await pack(u8), t = Date.now();
    await tx(["archivos", "versiones", "borradores"], "readwrite", (a, v, b) => {
      a.get(id).onsuccess = (e) => {
        const f = e.target.result; f.n++; f.modificado = t; f.bytes = u8.length; if (mini) f.mini = mini;
        a.put(f); v.put({ id: id + "/" + f.n, archivo: id, n: f.n, fecha: t, bytes: u8.length, tipo, motivo, ...p }); b.delete(id);
      };
    });
  }
  const editar = (id, fn) => tx("archivos", "readwrite", (a) => { a.get(id).onsuccess = (e) => { const f = e.target.result; fn(f); a.put(f); }; });

  const bytesOf = (d) => (typeof d === "string" ? new TextEncoder().encode(d) : d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d));
  let modo = null;                                 // null: guardar · {borrador} · {como, carpeta}
  // El programa llama aquí con el DXF ya escrito. true: guardado. false: el plano sigue «con cambios».
  window.__gpaLibSave = async (name, data) => {
    const m = modo, doc = S.doc, id = linked(), u8 = bytesOf(data);
    try {
      if (m && m.borrador) {
        if (id) { const p = await pack(u8); await tx("borradores", "readwrite", (s) => s.put({ archivo: id, fecha: Date.now(), bytes: u8.length, ...p })); m.ok = true; }
        return false;
      }
      if (m && m.como) {
        const f = await crear(m.como, m.carpeta, u8, "dxf", { mini: thumb(), motivo: "Guardar como", clave: doc.key });
        const antes = id; enlazar(doc, f);
        if (antes) await tx("borradores", "readwrite", (s) => s.delete(antes));
        return true;
      }
      if (!id) { const f = await crear(stem(doc.name), "", u8, "dxf", { mini: thumb(), motivo: "Guardado", clave: doc.key }); enlazar(doc, f); return true; }
      await versionar(id, u8, "dxf", "Guardado", thumb());
      return true;
    } catch (e) { console.error(e); API.toast((m && m.borrador ? "No se ha podido guardar el borrador: " : "No se ha guardado: ") + why(e)); return false; }
  };
  // DXF completo del DWG abierto. Va en un lector aparte, que se cierra al acabar para devolver la memoria al iPad.
  window.__gpaDxfCompleto = async (doc) => {
    const id = linked(); if (!id || doc !== S.doc || doc.sinCompleto) return;
    let w = null;
    try {
      API.toast("Preparando el DXF completo…");
      const v = (await versOf(id)).filter((x) => x.tipo === "dwg").find((x) => x.n === cur.ver) || (await versOf(id)).find((x) => x.tipo === "dwg");
      if (!v) return;
      const buf = (await unpack(v)).buffer; w = new Worker("worker.js", { type: "module" });
      const r = await new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error("tarda demasiado")), 180000); w.onmessage = (e) => { if (!("ok" in e.data)) return; clearTimeout(t); ok(e.data); }; w.onerror = (e) => { clearTimeout(t); ko(new Error(e.message || "lector")); }; w.postMessage({ cmd: "dxf", id: 1, buf }, [buf]); });
      if (!r.ok) throw new Error(r.error);
      const hs = new Set(); for (const m of r.text.matchAll(/\n[ \t]*(?:5|105)[ \t]*\r?\n[ \t]*([0-9A-Fa-f]+)[ \t]*(?=\r?\n)/g)) hs.add(m[1].toUpperCase().replace(/^0+/, ""));
      const faltan = [...doc.orig.keys()].filter((h) => !hs.has(String(h).toUpperCase().replace(/^0+/, "")));
      const otros = faltan.filter((h) => doc.orig.get(h).type !== "ACAD_TABLE");
      if (otros.length) throw new Error("faltan " + otros.length + " objetos");
      // LibreDWG no sabe leer las tablas de 2010 en adelante y deja una entidad vacía que estropearía el DXF: se quita y se avisa.
      doc.text = r.text.replace(/(^|\n)[ \t]*0[ \t]*\r?\nACAD_TABLE[ \t]*\r?\n(?=[ \t]*0[ \t]*\r?\n)/g, "$1")
        .replace(/(\n[ \t]*141[ \t]*\r?\n[^\n]*\n)[ \t]*6[ \t]*\r?\n[^\n]*\n(?=[ \t]*142[ \t]*\r?\n)/g, "$1");   // DWG de 2000: código repetido en LAYOUT
      doc.enc = r.enc;
      if (faltan.length) { doc.tablas = faltan.length; const t = faltan.length + (faltan.length === 1 ? " tabla" : " tablas") + " de AutoCAD no se pueden pasar a DXF: siguen en el DWG original, en Versiones."; API.cmdLog(t); setTimeout(() => API.toast(t), 1500); }
    } catch (e) { doc.sinCompleto = true; console.warn("DXF completo:", e); API.cmdLog("No se ha podido hacer el DXF completo (" + why(e) + "): se guarda el simplificado. El DWG original sigue en Versiones."); }
    finally { w && w.terminate(); }
  };
  function enlazar(doc, f) {
    if (S.doc !== doc) return;
    cur = { doc, id: f.id, ver: f.ver };
    const ext = /\.dwg$/i.test(doc.name) ? ".dwg" : ".dxf";
    doc.name = f.nombre + ext; const el = $("#doc-name"); if (el) el.textContent = f.nombre;
  }

  /* ── Borrador automático: a los 20 s del último cambio y al salir de la aplicación ── */
  let sig = null, sucioDesde = 0, ocupado = false, coste = 0, ultimo = 0;
  const firma = () => (S.undo ? S.undo.length + "/" + (S.undo.at(-1) ? idTx(S.undo.at(-1)) : 0) : "");
  const ids = new WeakMap(); let nTx = 0;
  const idTx = (o) => { if (typeof o !== "object") return o; if (!ids.has(o)) ids.set(o, ++nTx); return ids.get(o); };
  async function borrador() {
    if (ocupado || modo || !linked() || !G.dirtyDoc() || G.ED.busy) return;
    ocupado = true; const t0 = performance.now(), f = firma(), m = (modo = { borrador: true });
    try { await API.save(); if (m.ok) { sig = f; ultimo = Date.now(); } } catch (e) { console.error(e); } finally { modo = null; ocupado = false; coste = performance.now() - t0; }
  }
  setInterval(() => {
    const f = firma();
    if (!linked() || !G.dirtyDoc() || f === sig) { sucioDesde = 0; prev = f; return; }
    if (f !== prev || !sucioDesde) { prev = f; sucioDesde = Date.now(); return; }
    const espera = coste > 1500 ? 60000 : 20000;    // planos muy grandes: menos a menudo
    if (Date.now() - sucioDesde > (window.__gpaBorradorMs || espera)) borrador();
  }, 1000);
  let prev = null;
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && firma() !== sig) borrador(); });

  /* ── Abrir ── */
  async function cambiosOk() { return !(S.doc && G.dirtyDoc()) ? true : G.confirm("Hay cambios sin guardar en " + S.doc.name + ". ¿Abrir otro plano de todas formas?", "Abrir sin guardar"); }
  async function abrir(id, ver) {
    if (!(await cambiosOk())) return;
    const f = await getF(id); let src = null, rec = false;
    if (!ver) {
      const b = await tx("borradores", "readonly", (s) => s.get(id));
      if (b && b.fecha > f.modificado) {
        rec = await G.confirm("«" + f.nombre + "» tiene cambios sin guardar del " + when(b.fecha) + ". ¿Recuperarlos?", "Recuperar");
        if (rec) src = { ...b, tipo: "dxf" };
      }
    }
    if (!src) { const vs = await versOf(id); src = ver ? vs.find((v) => v.n === ver) : vs[0]; }
    const u8 = await unpack(src), antes = S.doc;
    // Las notas y los trazos se enlazan por la clave del plano: es la misma en todas sus versiones.
    window.__gpaKeyOverride = f.clave || null;
    cerrar();
    try { await G.openBuffer(f.nombre + "." + src.tipo, u8.buffer); } finally { window.__gpaKeyOverride = null; }
    if (S.doc === antes || !S.doc) return;
    enlazar(S.doc, { ...f, ver: src.n }); sig = null;
    if (!f.clave) await editar(id, (x) => { x.clave = S.doc.key; });
    localStorage.setItem("gpa-ultimo", id);
    if (!f.mini) setTimeout(async () => { if (linked() === id) await editar(id, (x) => { x.mini = thumb(); }); }, 900);
    if (rec) { API.toast("Cambios recuperados y guardados como versión nueva."); await versionar(id, u8, "dxf", "Recuperado", ""); }
    else if (ver) API.toast("Versión " + ver + " abierta. Si guardas, queda como versión nueva.");
  }
  async function importar(files) {
    const hechos = [], mal = [];
    for (const file of files) {
      try {
        const u8 = new Uint8Array(await file.arrayBuffer());
        const items = /\.zip$/i.test(file.name) ? (await W.unzip(u8)).filter((x) => /\.(dwg|dxf)$/i.test(x.name)) : [{ name: file.name, u8 }];
        if (!items.length) throw new Error("no contiene planos DWG o DXF");
        for (const it of items) {
          if (!/\.(dwg|dxf)$/i.test(it.name)) throw new Error("no es DWG ni DXF");
          if (!it.u8.length) throw new Error("está vacío. Si está en iCloud, espera a que se descargue");
          const partes = it.name.split("/"), carpeta = partes.length > 1 ? clean(partes[0]) : (vista.tipo === "carpeta" ? vista.v : "");
          if (carpeta) await tx("carpetas", "readwrite", (s) => s.put({ nombre: carpeta }));
          hechos.push(await crear(stem(it.name), carpeta, it.u8, /\.dwg$/i.test(it.name) ? "dwg" : "dxf"));
        }
      } catch (e) { mal.push(file.name + ": " + why(e)); }
    }
    if (mal.length) API.toast("No se ha importado " + mal.join(" · "));
    if (hechos.length === 1 && !mal.length) await abrir(hechos[0].id);
    else if (hechos.length) { if (!mal.length) API.toast(hechos.length + " planos importados."); mostrar(); }
  }
  // Abrir y soltar pasan por el gestor. Las tablas CTB siguen su camino de siempre.
  const esPlano = (fs) => [...fs].some((f) => /\.(dwg|dxf|zip)$/i.test(f.name));
  const inp = $("#file"); inp.multiple = true;
  if (!W.ios) inp.accept = ".dwg,.dxf,.zip,.ctb";
  window.addEventListener("change", (e) => {
    if (e.target !== inp || !esPlano(inp.files)) return;
    e.stopImmediatePropagation(); const fs = [...inp.files]; inp.value = ""; importar(fs);
  }, true);
  window.addEventListener("drop", (e) => {
    const fs = e.dataTransfer?.files; if (!fs || !fs.length || !esPlano(fs)) return;
    e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.remove("drop"); importar([...fs]);
  }, true);

  /* ── Diálogos propios (Safari no muestra bien prompt() en la pantalla de inicio) ── */
  const dlg = document.createElement("div"); dlg.id = "gdlg"; dlg.hidden = true; document.body.appendChild(dlg);
  let fin = null;
  function dialogo(html, leer) {
    if (fin) fin(null);
    return new Promise((ok) => {
      dlg.innerHTML = '<form class="gd" autocomplete="off">' + html + "</form>"; dlg.hidden = false;
      fin = (v) => { dlg.hidden = true; dlg.innerHTML = ""; fin = null; ok(v); };
      $("form", dlg).onsubmit = (e) => { e.preventDefault(); const v = leer(dlg); if (v) fin(v); };
      $("[data-no]", dlg).onclick = () => fin(null);
      const i = $("input", dlg); if (i) { i.focus(); i.select(); }
    });
  }
  dlg.addEventListener("click", (e) => { if (e.target === dlg && fin) fin(null); });
  dlg.addEventListener("keydown", (e) => { e.stopPropagation(); });
  const pie = (t) => '<div class="gd-b"><button type="button" class="btn" data-no>Cancelar</button><button type="submit" class="btn primary">' + t + "</button></div>";
  const carpetas = async () => [...new Set([...(await all("carpetas")).map((c) => c.nombre), ...(await all("archivos")).filter((f) => f.carpeta).map((f) => f.carpeta)])].sort((a, b) => a.localeCompare(b, "es"));
  async function pedirNombre(titulo, nombre, carpeta, boton, conCarpeta = true) {
    const cs = await carpetas();
    return dialogo("<h2>" + titulo + '</h2><label>Nombre<input name="n" maxlength="120" value="' + esc(nombre) + '"></label>' +
      (conCarpeta ? '<label>Carpeta<input name="c" list="gd-cs" maxlength="120" placeholder="Sin carpeta" value="' + esc(carpeta) + '"></label><div class="gd-cs">' + cs.map((c) => '<button type="button" class="chip" data-c="' + esc(c) + '">' + esc(c) + "</button>").join("") + "</div>" : "") + pie(boton),
      (d) => { const n = clean($("[name=n]", d).value); return n ? { n, c: conCarpeta ? clean($("[name=c]", d).value) : carpeta } : null; });
  }
  dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (b) $("[name=c]", dlg).value = b.dataset.c; });
  W.pedirToque = async (name, fn) => {
    let r = false;
    await new Promise((ok) => {
      dialogo("<h2>" + esc(name) + '</h2><p>El archivo está listo.</p><div class="gd-b"><button type="button" class="btn" data-no>Cancelar</button><button type="button" class="btn primary" data-s>Guardar o compartir</button></div>', () => null).then(ok);
      $("[data-s]", dlg).onclick = async () => { try { await fn(); r = true; } catch {} if (fin) fin(null); };
    });
    return r;
  };

  /* ── Órdenes ── */
  async function guardarComo() {
    if (!S.doc) return API.toast("No hay ningún plano abierto.");
    const f = linked() ? await getF(linked()) : null;
    const r = await pedirNombre("Guardar como", f ? f.nombre + " copia" : stem(S.doc.name), f ? f.carpeta : "", "Guardar");
    if (!r) return;
    if (r.c) await tx("carpetas", "readwrite", (s) => s.put({ nombre: r.c }));
    modo = { como: r.n, carpeta: r.c };
    try { await API.save(); } finally { modo = null; }
  }
  async function renombrar(id) {
    const f = await getF(id), r = await pedirNombre("Nombre y carpeta", f.nombre, f.carpeta, "Aceptar"); if (!r) return;
    if (r.c) await tx("carpetas", "readwrite", (s) => s.put({ nombre: r.c }));
    await editar(id, (x) => { x.nombre = r.n; x.carpeta = r.c; });
    if (linked() === id) enlazar(S.doc, { id, nombre: r.n });
  }
  async function duplicar(id) {
    const f = await getF(id), v = (await versOf(id))[0], u8 = await unpack(v);
    await crear(f.nombre + " copia", f.carpeta, u8, v.tipo, { mini: f.mini, motivo: "Copia de " + f.nombre });
  }
  async function nuevo() {
    const r = await pedirNombre("Plano nuevo, en metros", "Plano", vista.tipo === "carpeta" ? vista.v : "", "Crear"); if (!r) return;
    if (r.c) await tx("carpetas", "readwrite", (s) => s.put({ nombre: r.c }));
    const u8 = new Uint8Array(await (await fetch("nuevo.dxf")).arrayBuffer());
    abrir((await crear(r.n, r.c, u8, "dxf")).id);
  }
  async function exportar(id, ver) {
    const f = await getF(id), vs = await versOf(id), v = ver ? vs.find((x) => x.n === ver) : vs[0];
    await W.entregar(f.nombre + "." + v.tipo, new Blob([await unpack(v)]));
  }
  async function copia() {
    API.toast("Preparando la copia de seguridad…");
    const fs = await all("archivos"), usados = new Set();
    async function* it() {
      for (const f of fs) {
        const vs = await versOf(f.id), poner = [vs[0]]; if (vs.length > 1) poner.push(vs.at(-1));
        for (const v of poner) {
          let n = (f.old ? "OLD/" : f.carpeta ? f.carpeta + "/" : "") + f.nombre + (v !== vs[0] ? " (original)" : ""), k = n, i = 2;
          while (usados.has(k + "." + v.tipo)) k = n + " " + i++; usados.add(k + "." + v.tipo);
          yield { name: k + "." + v.tipo, u8: await unpack(v) };
        }
      }
      const docs = await all("docs");
      yield { name: "notas-y-trazos.json", u8: new TextEncoder().encode(JSON.stringify(docs)) };
    }
    const z = await W.zip(it());
    if (await W.entregar("GPA CAD copia " + new Date().toISOString().slice(0, 10) + ".zip", z)) { localStorage.setItem("gpa-copia", Date.now()); if (!pan.hidden) mostrar(); }
  }

  /* ── Pantalla Archivos ── */
  const pan = document.createElement("section"); pan.id = "garch"; pan.hidden = true; pan.setAttribute("aria-label", "Archivos"); document.body.appendChild(pan);
  let vista = { tipo: "recientes", v: "" }, buscar = "", verVers = null;
  const cerrar = () => { pan.hidden = true; document.body.classList.remove("en-archivos"); };
  async function mostrar() {
    pan.hidden = false; document.body.classList.add("en-archivos");
    const [fs, cs, bs] = await Promise.all([all("archivos"), carpetas(), all("borradores")]);
    const bor = new Map(bs.map((b) => [b.archivo, b.fecha])), vivos = fs.filter((f) => !f.old), q = buscar.toLowerCase();
    let L = vista.tipo === "old" ? fs.filter((f) => f.old) : vista.tipo === "carpeta" ? vivos.filter((f) => f.carpeta === vista.v) : vivos;
    if (q) L = L.filter((f) => (f.nombre + " " + f.carpeta).toLowerCase().includes(q));
    L.sort((a, b) => b.modificado - a.modificado);
    const nav = (t, v, txt, n) => '<button type="button" class="ga-n" data-nav="' + t + '" data-v="' + esc(v) + '" aria-pressed="' + (vista.tipo === t && vista.v === v) + '"><span>' + esc(txt) + "</span><i>" + n + "</i></button>";
    const cop = +localStorage.getItem("gpa-copia") || 0; let esp = "";
    try { const e = await navigator.storage.estimate(); esp = size(e.usage || 0) + " en este dispositivo"; } catch {}
    const foco = document.activeElement?.id === "ga-q";
    pan.innerHTML = '<header class="ga-h"><h1>Archivos</h1><input id="ga-q" type="search" placeholder="Buscar plano" value="' + esc(buscar) + '"><button type="button" class="btn" data-a="nuevo">Nuevo</button><button type="button" class="btn primary" data-a="importar">Importar</button>' +
      (S.doc ? '<button type="button" class="btn" data-a="volver">Volver al plano</button>' : "") + '</header><div class="ga-m"><nav class="ga-nav">' +
      nav("recientes", "", "Recientes", vivos.length) + cs.map((c) => nav("carpeta", c, c, vivos.filter((f) => f.carpeta === c).length)).join("") + nav("carpeta", "", "Sin carpeta", vivos.filter((f) => !f.carpeta).length) + nav("old", "", "OLD", fs.filter((f) => f.old).length) +
      '<button type="button" class="ga-n" data-a="carpeta"><span>Nueva carpeta</span></button><div class="ga-p">' + esp + "<br>" + (cop ? "Última copia: " + when(cop) : "Sin copia de seguridad") + '</div><button type="button" class="btn" data-a="copia">Copia de seguridad</button></nav><div class="ga-l">' +
      (L.length ? L.map((f) => '<article class="ga-f"><button type="button" class="ga-o" data-a="abrir" data-id="' + f.id + '">' + (f.mini ? '<img alt="" src="' + f.mini + '">' : '<span class="ga-v"></span>') + '<span class="ga-t">' + esc(f.nombre) + "</span><span class=\"ga-s\">" + when(f.modificado) + " · " + size(f.bytes) + "</span>" +
        (bor.has(f.id) && bor.get(f.id) > f.modificado ? '<span class="ga-b">Cambios sin guardar</span>' : f.carpeta && vista.tipo === "recientes" ? '<span class="ga-s">' + esc(f.carpeta) + "</span>" : "") + '</button><button type="button" class="ga-mas" data-a="mas" data-id="' + f.id + '" aria-label="Más opciones de ' + esc(f.nombre) + '">⋯</button></article>').join("")
        : '<p class="ga-e">' + (q ? "Ningún plano coincide con la búsqueda." : vista.tipo === "old" ? "OLD está vacía." : "No hay planos aquí. Pulsa Importar para traer un DWG, un DXF o un ZIP.") + "</p>") + "</div></div>";
    if (foco) { const i = $("#ga-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
  async function menuDe(id) {
    const f = await getF(id), it = (a, t) => '<button type="button" class="gd-i" data-m="' + a + '">' + t + "</button>";
    const p = dialogo("<h2>" + esc(f.nombre) + "</h2>" + it("ren", "Renombrar o cambiar de carpeta") + it("dup", "Duplicar") + it("ver", "Versiones") + it("exp", "Exportar a Archivos o AirDrop") + it("old", f.old ? "Sacar de OLD" : "Pasar a OLD") + '<div class="gd-b"><button type="button" class="btn" data-no>Cerrar</button></div>', () => null);
    let el = null; dlg.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { el = b.dataset.m; if (el === "exp") exportar(id).catch((e) => API.toast("No se ha exportado: " + why(e))); fin && fin(null); }));
    await p;
    if (el === "ren") await renombrar(id);
    if (el === "dup") await duplicar(id);
    if (el === "old") await editar(id, (x) => { x.old = !x.old; });
    if (el === "ver") return versiones(id);
    if (el && el !== "exp") mostrar();
  }
  async function versiones(id) {
    const f = await getF(id), vs = await versOf(id);
    let el = null;
    const p = dialogo("<h2>Versiones de " + esc(f.nombre) + '</h2><div class="gd-v">' + vs.map((v) => '<div><span>' + v.n + " · " + esc(v.motivo) + "<br><small>" + when(v.fecha) + " · " + v.tipo.toUpperCase() + " · " + size(v.bytes) + '</small></span><button type="button" class="btn" data-vx="' + v.n + '">Exportar</button><button type="button" class="btn" data-va="' + v.n + '">Abrir</button></div>').join("") + '</div><div class="gd-b"><button type="button" class="btn" data-no>Cerrar</button></div>', () => null);
    dlg.querySelectorAll("[data-vx]").forEach((b) => (b.onclick = () => exportar(id, +b.dataset.vx).catch((e) => API.toast("No se ha exportado: " + why(e)))));
    dlg.querySelectorAll("[data-va]").forEach((b) => (b.onclick = () => { el = +b.dataset.va; fin(null); }));
    await p; if (el) await abrir(id, el);
  }
  const acc = {
    nuevo, importar: () => inp.click(), volver: cerrar, copia, abrir: (b) => abrir(b.dataset.id), mas: (b) => menuDe(b.dataset.id),
    async carpeta() { const r = await pedirNombre("Nueva carpeta", "Proyecto", "", "Crear", false); if (r) { await tx("carpetas", "readwrite", (s) => s.put({ nombre: r.n })); vista = { tipo: "carpeta", v: r.n }; mostrar(); } },
  };
  pan.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.nav) { vista = { tipo: b.dataset.nav, v: b.dataset.v }; return void mostrar(); }
    const fn = acc[b.dataset.a]; if (fn) Promise.resolve(fn(b)).catch((x) => { console.error(x); API.toast("No se ha podido: " + why(x)); });
  });
  pan.addEventListener("input", (e) => { if (e.target.id === "ga-q") { buscar = e.target.value; mostrar(); } });
  // Esc cierra el diálogo o la pantalla, nunca la aplicación. El resto de teclas no llega al dibujo.
  window.addEventListener("keydown", (e) => {
    if (dlg.hidden && pan.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); if (fin) fin(null); else if (S.doc) cerrar(); return; }
    if (!e.target.closest?.("#gdlg, #garch")) e.stopImmediatePropagation();
  }, true);
  pan.addEventListener("keydown", (e) => e.stopPropagation());

  const run = (fn) => { const c = async () => fn(); c.anySpace = true; c.noRepeat = true; return c; };
  Object.assign(G.cmds, { SAVEAS: run(guardarComo), OPEN: run(mostrar), NEW: run(nuevo), EXPORT: run(async () => { window.__gpaExport = true; const s = S.savedTx, l = S.layersChanged; try { await API.save(); } finally { window.__gpaExport = false; S.savedTx = s; S.layersChanged = l; } }),
    EXPORTSIMPLE: run(async () => { window.__gpaExport = window.__gpaSimple = true; const s = S.savedTx, l = S.layersChanged; try { await API.save(); } finally { window.__gpaExport = window.__gpaSimple = false; S.savedTx = s; S.layersChanged = l; } }) });
  Object.assign(G.alias, { GUARDARCOMO: "SAVEAS", ABRIR: "OPEN", NUEVO: "NEW", EXPORTAR: "EXPORT", DXFOUT: "EXPORT" });
  Object.assign(W, { mostrar, guardarComo, nuevo, copia, importar, borrador, versiones, renombrar, abierto: linked, abrir });
  W.hayArchivos().then((h) => { if (h) mostrar(); });
})();
