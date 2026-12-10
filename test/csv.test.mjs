import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, detectDelimiter, parse, repairArabicMojibake, serialize } from '../csv.mjs';

test('decodes UTF-8 and UTF-16 with BOM, and accepts explicitly chosen legacy encoding', () => {
  const word = 'دبي';
  for (const bytes of [
    Buffer.from('\uFEFF' + word),
    Buffer.from('\uFEFF' + word, 'utf16le'),
  ]) assert.equal(decode(bytes).text, word);
  const legacy = Uint8Array.of(0xcf, 0xc8, 0xed);
  assert.throws(() => decode(legacy), /اختر ترميز الملف يدويًا/);
  assert.equal(decode(legacy, 'windows-1256').text, word);
});

test('detects separators without counting characters inside quoted fields', () => {
  assert.equal(detectDelimiter('"اسم, كامل";المدينة\r\n"أحمد, علي";دبي'), ';');
  assert.equal(detectDelimiter('اسم\tمدينة\nأحمد\tدبي'), '\t');
});

test('round-trips multiline, quoted and empty cells', () => {
  const rows = [['أحمد, علي', 'قال "مرحبًا"'], ['أ\r\nب', ''], ['']];
  const output = serialize(rows);
  assert.equal(output.charCodeAt(0), 0xfeff);
  assert.deepEqual(parse(output.slice(1), ','), rows);
});

test('rejects broken quotes and handles empty input', () => {
  assert.throws(() => parse('"unfinished', ','));
  assert.throws(() => parse('"closed"x,1', ','));
  assert.deepEqual(parse('', ','), []);
});

test('exports potential formulas as text by default and preserves numeric negatives', () => {
  const rows = [['=1+1', ' +1', '-42', '@SUM(A1)', '\t=2']];
  assert.deepEqual(parse(serialize(rows).slice(1), ','), [["'=1+1", "' +1", '-42', "'@SUM(A1)", "'\t=2"]]);
  assert.deepEqual(parse(serialize(rows, ',', false).slice(1), ','), rows);
});

test('asks for manual encoding when BOM-less UTF-16 could decode as UTF-8', () => {
  const text = 'name,city\nA,Dubai';
  const le = Buffer.from(text, 'utf16le');
  const be = Buffer.from(le).swap16();
  assert.throws(() => decode(le), /UTF-16/);
  assert.throws(() => decode(be), /UTF-16/);
  assert.equal(decode(le, 'utf-16le').text, text);
  assert.equal(decode(be, 'utf-16be').text, text);
});

test('keeps competing separators ambiguous even when one produces more columns', () => {
  const csv = 'الاسم,ملاحظات;أ;ب\r\nدبي,مراجعة;ج;د';
  assert.equal(detectDelimiter(csv), null);
  assert.deepEqual(parse(csv, ',')[1], ['دبي', 'مراجعة;ج;د']);
  assert.equal(detectDelimiter('الاسم,ملاحظات\nدبي,مراجعة;لاحقًا'), ',');
  assert.equal(detectDelimiter('عنوان واحد\nالقاهرة'), ',');
  assert.equal(detectDelimiter('اسم,مدينة\nصف ناقص'), null);
});

test('repairs recoverable Arabic mojibake alongside intact text', () => {
  assert.equal(repairArabicMojibake('اسم: Ø§Ù… | déjà vu'), 'اسم: ام | déjà vu');
  assert.equal(repairArabicMojibake('Ø§Ù\u0085'), 'ام');
  assert.equal(repairArabicMojibake('ØØ§; Øresund; 東京'), 'Øا; Øresund; 東京');
  assert.equal(repairArabicMojibake('؟؟؟ \uFFFD'), '؟؟؟ \uFFFD');
});
