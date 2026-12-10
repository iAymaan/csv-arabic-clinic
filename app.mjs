import { decode, detectDelimiter, parse, repairArabicMojibake, serialize } from './csv.mjs';

const byId = id => document.getElementById(id);
const input = byId('file');
const drop = byId('drop');
const status = byId('status');
const workspace = byId('workspace');
const result = byId('result');
const encoding = byId('encoding');
const separator = byId('delimiter');
const repair = byId('repair');
const repairOption = byId('repair-option');
let selected, rows, delimiter, generation = 0;

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle('error', error);
}

function render() {
  result.hidden = true;
  rows = undefined;
  repairOption.hidden = true;
  try {
    const decoded = decode(selected.buffer, encoding.value);
    delimiter = separator.value === 'auto' ? detectDelimiter(decoded.text)
      : separator.value === 'tab' ? '\t' : separator.value;
    const delimiterError = 'فاصل الأعمدة غير واضح. اختر الفاصل يدويًا وراجع المعاينة.';
    if (delimiter === null) throw new Error(delimiterError);
    rows = parse(decoded.text, delimiter);
    const expectedColumns = rows.find(row => row.some(Boolean))?.length ?? 1;
    if (separator.value === 'auto' && rows.some(row => row.some(Boolean) && row.length !== expectedColumns)) {
      throw new Error(delimiterError);
    }
    if (!rows.length) throw new Error('الملف فارغ.');
    const hasMojibake = rows.some(row => row.some(cell => repairArabicMojibake(cell) !== cell));
    repairOption.hidden = !hasMojibake;
    if (hasMojibake && repair.checked) rows = rows.map(row => row.map(repairArabicMojibake));
    const table = byId('preview');
    table.replaceChildren();
    const body = table.createTBody();
    for (const row of rows.slice(0, 15)) {
      const tr = body.insertRow();
      for (const value of row.slice(0, 20)) {
        const cell = tr.insertCell();
        cell.dir = 'auto';
        cell.textContent = value.slice(0, 250);
      }
    }
    const label = { ',': 'فاصلة', ';': 'فاصلة منقوطة', '\t': 'جدولة', '|': 'شرطة عمودية' }[delimiter];
    message(`${selected.name} · ${decoded.encoding.toUpperCase()} · ${label} · ${rows.length} صف. المعاينة تعرض حتى 15 صفًا و20 عمودًا و250 حرفًا لكل خلية.`);
    if (hasMojibake && !repair.checked) {
      status.textContent += ' وجدنا نصًا عربيًا قد يكون مشوّهًا. فعّل الإصلاح وراجع المعاينة.';
    }
    result.hidden = false;
  } catch (error) {
    message(error instanceof TypeError ? 'تعذّر قراءة النص بالترميز المحدد. جرّب ترميزًا آخر.' : error.message, true);
  }
}

async function load(file, sourceEncoding = 'auto') {
  if (!file) return;
  const current = ++generation;
  selected = undefined;
  rows = undefined;
  workspace.hidden = true;
  if (file.size > 10 * 1024 * 1024) {
    message('حجم الملف أكبر من 10 ميغابايت.', true);
    return;
  }
  message('جارٍ قراءة الملف…');
  try {
    const buffer = await file.arrayBuffer();
    if (current !== generation) return;
    selected = { name: file.name, buffer };
    encoding.value = sourceEncoding;
    separator.value = 'auto';
    repair.checked = false;
    workspace.hidden = false;
    render();
  } catch {
    if (current === generation) message('تعذّر فتح الملف.', true);
  }
}

byId('pick').onclick = () => input.click();
input.onchange = () => { load(input.files[0]); input.value = ''; };
byId('demo').onclick = () => {
  const sample = Uint8Array.from(atob('x+Hjz+3kyTvH4djhyMfKDQrPyO07MTI1DQrH4d7H5dHJOzk4DQra4/jH5Ds0Mg0K'), char => char.charCodeAt(0));
  load(new File([sample], 'arabic-example.csv'), 'windows-1256');
};
for (const control of [encoding, separator, repair]) control.onchange = () => { if (selected) render(); };
drop.ondragover = event => { event.preventDefault(); drop.classList.add('drag'); };
drop.ondragleave = event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('drag'); };
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove('drag');
  load(event.dataTransfer.files[0]);
};
byId('download').onclick = () => {
  if (!rows || result.hidden) return;
  const csv = serialize(rows, delimiter, byId('protect').checked);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = selected.name.replace(/\.[^.]+$/, '') + '-excel.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
