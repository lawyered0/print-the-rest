const test = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, PDFName, StandardFonts } = require('pdf-lib');
const { readForm, buildSheet, example, lines } = require('../src/pdf.js');

test('recover the end of the sample and leave out the order number', async () => {
  const original = await example();
  const saved = original.slice();
  const { seen } = await readForm(original);
  assert.equal(seen.length, 2);
  const chosen = seen.filter((x) => x.selected);
  assert.equal(chosen.length, 1);
  assert.match(chosen[0].text, /include the delivery charge\.$/);
  assert.equal(chosen[0].page, 1);
  const output = await PDFDocument.load(await buildSheet(chosen));
  assert.equal(output.getPageCount(), 1);
  assert.equal(output.catalog.has(PDFName.of('AcroForm')), false);
  assert.deepEqual(original, saved);
});

test('skip hidden, nonprinting, file selector and password fields', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const page = doc.addPage();
  const form = doc.getForm();
  for (const [i, name] of [
    'Visible',
    'Password',
    'Hidden',
    'Screen only',
    'NoView',
    'File',
  ].entries()) {
    const field = form.createTextField(name);
    field.addToPage(page, { x: 60, y: 80 + i * 45, width: 180, height: 28 });
    field.setText(name);
    if (i === 1) field.enablePassword();
    if (i === 5) field.enableFileSelection();
    field.acroField.getWidgets()[0].setFlags([4, 4, 6, 0, 36, 4][i]);
  }
  const { seen, skipped } = await readForm(await doc.save());
  assert.deepEqual(
    seen.map((x) => [x.page, x.text]),
    [[2, 'Visible']],
  );
  assert.equal(skipped, 5);
});

test('wrap words and long strings without dropping a character', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const text =
    'The receipt number was ' + 'ABC0123'.repeat(110) + ' on Tuesday.';
  const wrapped = lines(text, font, 12, 505);
  assert.equal(wrapped.join(''), text);
  for (const line of wrapped)
    assert.ok(font.widthOfTextAtSize(line, 12) <= 506);
  const bytes = await buildSheet([
    { label: 'Receipt', page: 2, text: text.repeat(9) },
  ]);
  assert.ok((await PDFDocument.load(bytes)).getPageCount() > 1);
});

test('reject flat documents, XFA and an empty selection', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  await assert.rejects(readForm(await doc.save()), /No editable/);
  doc.getForm();
  doc.catalog
    .lookup(PDFName.of('AcroForm'))
    .set(PDFName.of('XFA'), doc.context.obj([]));
  await assert.rejects(
    readForm(await doc.save({ updateFieldAppearances: false })),
    /XFA/,
  );
  await assert.rejects(buildSheet([]), /Choose an answer/);
});
