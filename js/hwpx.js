/* hwpx.js — 한글(HWPX) 서식 채우기와 내려받기. 브라우저 안에서만 만든다(서버로 보내지 않음).
   - 템플릿: vendor/tpl-221.js (서식 2-2-1 + 붙임 조사표, 자리표시자 {{키}} · 줄 반복 {{키[]}})
   - 압축: 무압축(STORE) ZIP. mimetype을 맨 앞에 둔다(HWPX 규칙). */
(function (global) {
  const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // {{키[]}}가 든 문단을 줄 수만큼 복제하고, {{키}}를 값으로 바꾼다
  function fill(xml, vals, lists) {
    let s = xml;
    for (const [key, lines] of Object.entries(lists || {})) {
      const mk = `{{${key}[]}}`;
      let pos;
      while ((pos = s.indexOf(mk)) >= 0) {
        const a = s.lastIndexOf('<hp:p ', pos), b = s.indexOf('</hp:p>', pos) + 7;
        const para = s.slice(a, b), arr = lines && lines.length ? lines : [''];
        s = s.slice(0, a) + arr.map(l => para.replace(mk, esc(l))).join('') + s.slice(b);
      }
    }
    s = s.replace(/\{\{[^{}]+\[\]\}\}/g, '');   // 값을 주지 않은 줄 반복 자리는 비움(빈 서식)
    return s.replace(/\{\{([^{}\[\]]+)\}\}/g, (m, k) => esc(vals[k] ?? ''));
  }

  // CRC32 + 무압축 ZIP
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(order, files) {
    const te = new TextEncoder(), parts = [], central = []; let off = 0;
    const names = ['mimetype', ...order.filter(n => n !== 'mimetype')];
    for (const name of names) {
      const data = te.encode(files[name]), nm = te.encode(name), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nm, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nm);
      off += 30 + nm.length + data.length;
    }
    const csize = central.reduce((n, u) => n + u.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, names.length, true); end.setUint16(10, names.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/hwp+zip' });
  }

  function build(tpl, vals, lists) {
    const files = { ...tpl.files };
    files['Contents/section0.xml'] = fill(tpl.files['Contents/section0.xml'], vals, lists);
    return zip(tpl.order, files);
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  global.Hwpx = { fill, zip, build, download, crc32 };
})(window);
