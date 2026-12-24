/* GPA CAD web · plataforma (1/2). Se carga antes del programa.
   Almacén en el dispositivo (IndexedDB) y sustituto local de window.claude: notas y trazos funcionan sin Claude.
   Regla: aquí no se borra nunca un plano ni una versión. Lo que ya no sirve pasa a OLD. */
(() => {
  const VERSION = "__VERSION__";
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, ko) => {
    const r = indexedDB.open("gpa-cad", 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore("archivos", { keyPath: "id" });
      d.createObjectStore("versiones", { keyPath: "id" }).createIndex("archivo", "archivo");
      d.createObjectStore("borradores", { keyPath: "archivo" });
      d.createObjectStore("carpetas", { keyPath: "nombre" });
      d.createObjectStore("docs", { keyPath: "k" }).createIndex("col", "col");
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; ko(r.error); };
    r.onblocked = () => { dbp = null; ko(new Error("cierra las otras ventanas de GPA CAD")); };
  }));
  // Ejecuta fn(store…) en una transacción y resuelve cuando está escrita de verdad (oncomplete).
  async function tx(stores, mode, fn) {
    const d = await open();
    return new Promise((ok, ko) => {
      const t = d.transaction(stores, mode, mode === "readwrite" ? { durability: "strict" } : undefined);
      let out;
      const res = fn(...[].concat(stores).map((s) => t.objectStore(s)));
      if (res && "onsuccess" in res) res.onsuccess = () => { out = res.result; }; else out = res;
      t.oncomplete = () => ok(out);
      t.onerror = t.onabort = () => ko(t.error || new Error("no se ha podido escribir en el dispositivo"));
    });
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  async function pipe(u8, T, f) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T(f))).arrayBuffer()); }
  async function pack(u8) {
    if (typeof CompressionStream !== "function") return { z: "", data: u8.slice().buffer };
    return { z: "gzip", data: (await pipe(u8, CompressionStream, "gzip")).buffer };
  }
  async function unpack(v) { return v.z === "gzip" ? pipe(new Uint8Array(v.data), DecompressionStream, "gzip") : new Uint8Array(v.data); }

  /* Sustituto de la base de datos del artefacto, solo con lo que usa el programa */
  const subs = new Set();
  const rowsOf = async (col) => tx("docs", "readonly", (s) => s.index("col").getAll(col));
  async function fire(col) { for (const s of [...subs]) if (s.col === col) s.run(); }
  const query = (col, f) => ({
    onSnapshot(cb, err) {
      const s = { col, run: async () => { try { const r = (await rowsOf(col)).filter((d) => !f || d.data[f[0]] === f[1]); if (subs.has(s)) cb({ docs: r.map((d) => ({ id: d.id, data: () => d.data })) }); } catch (e) { err && err(e); } } };
      subs.add(s); s.run();
      return () => subs.delete(s);
    },
  });
  const put = async (col, id, data) => { await tx("docs", "readwrite", (s) => s.put({ k: col + "/" + id, col, id, data: JSON.parse(JSON.stringify(data)) })); fire(col); };
  const localDb = {
    collection: (col) => ({
      ...query(col, null),
      where: (campo, _op, v) => query(col, [campo, v]),
      doc: (id) => ({ set: (d) => put(col, id, d), delete: async () => { await tx("docs", "readwrite", (s) => s.delete(col + "/" + id)); fire(col); } }),
      add: async (d) => { const id = uid(); await put(col, id, d); return { id }; },
    }),
  };

  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Entrega un archivo: hoja de compartir en iPad e iPhone, «Guardar como» o descarga en el PC.
  async function entregar(name, blob) {
    const f = new File([blob], name, { type: /\.pdf$/i.test(name) ? "application/pdf" : /\.zip$/i.test(name) ? "application/zip" : "application/octet-stream" });
    if (ios && navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; } catch (e) {
        if (e.name === "AbortError") return false;
        // Safari exige un toque reciente; si el DXF ha tardado en prepararse, se pide otro toque.
        return window.__gpaWeb.pedirToque(name, () => navigator.share({ files: [f] }));
      }
    }
    if (!ios && window.showSaveFilePicker) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: name });
        const w = await h.createWritable(); await w.write(blob); await w.close(); return true;
      } catch (e) { if (e.name === "AbortError") return false; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return true;
  }

  window.claude = { use: async (n) => (n === "db" ? localDb : n === "downloads" ? { save: ({ filename, data }) => entregar(filename, data) } : null) };
  window.__gpaWeb = { VERSION, tx, uid, pack, unpack, entregar, ios, hayArchivos: async () => { try { return (await tx("archivos", "readonly", (s) => s.count())) > 0; } catch { return false; } } };
})();
