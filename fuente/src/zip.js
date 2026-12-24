/* GPA CAD web · ZIP mínimo: copia de seguridad completa e importación de los ZIP que exporta el artefacto. */
(() => {
  let table = null;
  const crc32 = (u8) => {
    if (!table) { table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
    let c = 0xffffffff;
    for (let i = 0; i < u8.length; i++) c = table[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const via = async (u8, T, f) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T(f))).arrayBuffer());
  // files: iterador asíncrono de { name, u8 }
  async function zip(files) {
    const out = [], dir = []; let off = 0, n = 0;
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for await (const { name, u8 } of files) {
      const nm = new TextEncoder().encode(name), crc = crc32(u8);
      const def = typeof CompressionStream === "function" ? await via(u8, CompressionStream, "deflate-raw") : null;
      const m = def && def.length < u8.length ? 8 : 0, body = m ? def : u8;
      const head = (central) => {
        const b = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0;
        const w2 = (v) => { b.setUint16(o, v, true); o += 2; }, w4 = (v) => { b.setUint32(o, v >>> 0, true); o += 4; };
        w4(central ? 0x02014b50 : 0x04034b50); if (central) w2(20); w2(20); w2(0x0800); w2(m); w2(time); w2(date); w4(crc); w4(body.length); w4(u8.length); w2(nm.length); w2(0);
        if (central) { w2(0); w2(0); w2(0); w4(0); w4(off); }
        return new Uint8Array(b.buffer);
      };
      dir.push(head(true), nm); out.push(new Blob([head(false), nm, body])); off += 30 + nm.length + body.length; n++;
    }
    const cd = dir.reduce((s, x) => s + x.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, n, true); end.setUint16(10, n, true); end.setUint32(12, cd, true); end.setUint32(16, off, true);
    return new Blob([...out, ...dir, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  async function unzip(u8) {
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), res = [];
    let e = u8.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("el ZIP no es válido");
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error("el ZIP está dañado");
      const m = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), lo = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (name.endsWith("/") || name.startsWith("__MACOSX")) continue;
      const a = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u8.slice(a, a + cs);
      if (m !== 0 && m !== 8) throw new Error("compresión no admitida en " + name);
      const data = m ? await via(raw, DecompressionStream, "deflate-raw") : raw;
      if (crc32(data) !== crc) throw new Error(name + " está dañado dentro del ZIP");
      res.push({ name, u8: data });
    }
    return res;
  }
  Object.assign(window.__gpaWeb, { zip, unzip });
})();
