export function decode(buffer, encoding = 'auto') {
  const bytes = new Uint8Array(buffer);
  if (encoding === 'auto') {
    if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
    else if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
    else {
      try {
        return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
      } catch {
        encoding = 'windows-1256';
      }
    }
  }
  return { text: new TextDecoder(encoding, { fatal: true }).decode(bytes), encoding };
}

export function parse(text, delimiter, limit = Infinity) {
  if (!text) return [];
  const rows = [];
  let row = [], value = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (char === delimiter || char === '\n' || char === '\r') {
      row.push(value);
      value = '';
      closed = false;
      if (char !== delimiter) {
        rows.push(row);
        if (rows.length === limit) return rows;
        row = [];
        if (char === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (closed) {
      throw new Error('يوجد نص بعد إغلاق علامة اقتباس في أحد الحقول.');
    } else if (char === '"' && !value) {
      quoted = true;
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error('يوجد حقل بعلامة اقتباس غير مغلقة.');
  if (row.length || value || closed || !/[\r\n]$/.test(text)) {
    rows.push([...row, value]);
  }
  return rows;
}

export function detectDelimiter(text) {
  let best = ',', score = 0;
  for (const delimiter of [',', ';', '\t', '|']) {
    try {
      const rows = parse(text, delimiter, 24).filter(row => row.some(Boolean));
      if (!rows.length || rows[0].length < 2) continue;
      const matching = rows.filter(row => row.length === rows[0].length).length;
      const candidate = (matching / rows.length) * 1000 + Math.min(rows[0].length, 100);
      if (candidate > score) { best = delimiter; score = candidate; }
    } catch {
      // Another delimiter may correctly parse quoted fields.
    }
  }
  return best;
}

export function serialize(rows, delimiter = ',', protect = true) {
  return '\uFEFF' + rows.map(row => row.map(cell => {
    if (protect && (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(cell) && !/^-\d+(?:\.\d+)?$/.test(cell) || /^[\t\r\n]/.test(cell))) {
      cell = "'" + cell;
    }
    return cell.includes(delimiter) || /["\r\n]/.test(cell)
      ? '"' + cell.replaceAll('"', '""') + '"'
      : cell;
  }).join(delimiter)).join('\r\n') + '\r\n';
}
