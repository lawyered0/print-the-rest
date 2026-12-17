const $ = (id) => document.getElementById(id);
function el(tag, s = '', cls = '') {
  let a = document.createElement(tag);
  a.textContent = s;
  a.className = cls;
  return a;
}
function msg(s) {
  $('status').textContent = s;
}
let entries = [],
  demoBytes = null,
  busy = false;
const selected = () => entries.filter((x) => x.selected);
function update() {
  const count = selected().length;
  $('count').textContent = count + ' of ' + entries.length + ' selected';
  $('save').disabled = $('print').disabled = !count;
  for (const e of entries) {
    e.check.checked = e.selected;
    e.card.classList.toggle('off', !e.selected);
  }
}
function render(result, name) {
  entries = result.seen;
  $('doc').textContent = name;
  $('cards').replaceChildren();
  $('source').hidden = !demoBytes;
  const n = selected().length;
  $('headline').textContent = n
    ? n === 1
      ? 'One answer worth checking'
      : n + ' answers worth checking'
    : 'Review your saved answers';
  $('hint').textContent = n
    ? 'Long or potentially clipped answers are preselected. You can change the selection below.'
    : 'No obvious overflow. Select any answer you’d like to print separately.';
  $('warning').textContent = result.skipped
    ? result.skipped + ' other fields skipped. Check the original for details.'
    : '';
  for (const e of entries) {
    const card = (e.card = el('article', '', 'card')),
      head = el('div', '', 'head'),
      label = el('label'),
      check = (e.check = el('input'));
    check.type = 'checkbox';
    check.onchange = () => {
      e.selected = check.checked;
      update();
    };
    label.append(
      check,
      region(e.page) + ' · ' + e.text.length.toLocaleString() + ' characters',
    );
    head.append(label);
    if (e.selected)
      head.append(
        el('span', e.likely ? 'May be cut off' : 'Long answer', 'badge'),
      );
    const inp = el('input', '', 'label'),
      original = e.label;
    inp.value = e.label;
    inp.maxLength = 180;
    inp.setAttribute('aria-label', 'Answer heading for ' + original);
    inp.oninput = () => {
      e.label = inp.value.trim() || original;
    };
    inp.onblur = () => {
      inp.value = e.label;
    };
    const body = el('p', e.text, 'answer');
    body.dir = 'auto';
    card.append(head, inp, body);
    $('cards').append(card);
  }
  update();
  $('start').hidden = true;
  $('review').hidden = false;
}
async function openFile(file) {
  if (busy) return;
  busy = true;
  msg('Reading saved answers on this device…');
  try {
    if (file && file.size > 30000000) throw Error('Choose a PDF under 30 MB.');
    const data = file ? await file.arrayBuffer() : await example();
    const result = await readForm(data);
    demoBytes = file ? null : data;
    render(result, file ? file.name : 'Sample return request');
    msg('');
  } catch (e) {
    msg(
      /encrypt/i.test(e.message)
        ? 'Encrypted PDFs aren’t supported.'
        : /^(This form|Choose a|No editable|No saved)/.test(e.message)
          ? e.message
          : 'This file could not be read. Try the original filled PDF.',
    );
  } finally {
    busy = false;
  }
}
function saveData(data, name) {
  const url = URL.createObjectURL(
      new Blob([data], { type: 'application/pdf' }),
    ),
    a = el('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
$('choose').onclick = () => $('pick').click();
$('pick').onchange = () => {
  if ($('pick').files.length) openFile($('pick').files[0]);
  $('pick').value = '';
};
$('demo').onclick = () => openFile(null);
$('source').onclick = () => saveData(demoBytes, 'Sample-Form.pdf');
$('clear').onclick = () => {
  entries = [];
  demoBytes = null;
  $('cards').replaceChildren();
  $('printout').replaceChildren();
  $('doc').textContent = '';
  $('start').hidden = false;
  $('review').hidden = true;
  msg('');
};
$('all').onclick = $('none').onclick = (e) => {
  entries.forEach((x) => (x.selected = e.target.id === 'all'));
  update();
};
$('save').onclick = async () => {
  const current = entries;
  const batch = selected().map(({ label, text, page }) => ({
    label,
    text,
    page,
  }));
  if (!batch.length) return;
  try {
    msg('');
    const data = await buildSheet(batch);
    if (entries.length && current === entries)
      saveData(data, 'Full-Answers.pdf');
  } catch (e) {
    if (current !== entries) return;
    msg(
      'For these characters or this layout, use Print selected and choose Save as PDF.',
    );
    $('status').scrollIntoView({ block: 'center' });
  }
};
function printable() {
  const box = $('printout');
  box.replaceChildren(
    el('h2', 'Full answers'),
    el('small', 'Supplement · Text from selected form fields'),
  );
  for (const e of selected()) {
    const p = el('p', e.text);
    p.dir = 'auto';
    box.append(el('h3', region(e.page) + ' · ' + e.label), p);
  }
}
window.onbeforeprint = printable;
$('print').onclick = () => {
  printable();
  window.print();
};
window.ondragover = window.ondrop = (e) => e.preventDefault();
$('drop').ondragover = (e) => {
  e.preventDefault();
  $('drop').classList.add('hover');
};
$('drop').ondragleave = () => $('drop').classList.remove('hover');
$('drop').ondrop = (e) => {
  e.preventDefault();
  $('drop').classList.remove('hover');
  const files = e.dataTransfer.files;
  if (files.length !== 1) msg('Choose one PDF at a time.');
  else openFile(files[0]);
};
