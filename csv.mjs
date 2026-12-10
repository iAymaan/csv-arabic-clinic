export function decode(buffer, encoding = 'auto') {
  const bytes = new Uint8Array(buffer);
  const automatic = encoding === 'auto';
  if (automatic) {
    if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
    else if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
    else encoding = 'utf-8';
  }
  let text;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch (error) {
    if (!automatic || encoding !== 'utf-8') throw error;
    throw new Error('تعذّر تحديد الترميز تلقائيًا. اختر ترميز الملف يدويًا، مثل Windows-1256 أو UTF-16.');
  }
  if (automatic && encoding === 'utf-8' && /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text)) {
    throw new Error('قد يكون الملف UTF-16 من دون علامة ترميز. اختر UTF-16 LE أو UTF-16 BE وراجع المعاينة.');
  }
  return { text, encoding: encoding === 'utf-8' ? 'UTF-8' : encoding };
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
  const candidates = [];
  let hasSeparator = false;
  for (const delimiter of [',', ';', '\t', '|']) {
    try {
      const rows = parse(text, delimiter, 24).filter(row => row.some(Boolean));
      if (!rows.some(row => row.length > 1)) continue;
      hasSeparator = true;
      if (rows.length > 1 && rows.every(row => row.length === rows[0].length)) {
        candidates.push(delimiter);
      }
    } catch {
      // Another delimiter may correctly parse quoted fields.
    }
  }
  if (candidates.length === 1) return candidates[0];
  return candidates.length || hasSeparator ? null : ',';
}

const cp1252 = new TextDecoder('windows-1252');
const continuationBytes = new Map();
for (let byte = 0x80; byte <= 0xbf; byte++) {
  continuationBytes.set(cp1252.decode(Uint8Array.of(byte)), byte);
  continuationBytes.set(String.fromCharCode(byte), byte);
}
const utf8 = new TextDecoder('utf-8', { fatal: true });

export function repairArabicMojibake(text) {
  return text.replace(/[ØÙÚÛ]([^ØÙÚÛ\n\r])/gu, (pair, trailing) => {
    const byte = continuationBytes.get(trailing);
    if (byte === undefined) return pair;
    const decoded = utf8.decode(Uint8Array.of(pair.charCodeAt(0), byte));
    return /\p{Script=Arabic}/u.test(decoded) ? decoded : pair;
  });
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
