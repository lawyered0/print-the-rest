'use strict';
const {
  PDFDocument,
  PDFName,
  PDFTextField,
  StandardFonts: Fonts,
  rgb,
} = typeof module === 'object' ? require('pdf-lib') : PDFLib;
const N = PDFName.of;
function tidy(s) {
  return s.replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
}
function lines(s, font, size, width) {
  const result = [];
  for (const paragraph of tidy(s).split('\n')) {
    let current = '',
      w = 0,
      last = 0;
    for (const c of paragraph) {
      const dw = font.widthOfTextAtSize(c, size);
      if (current && w + dw > width) {
        const cut = last || current.length;
        result.push(current.slice(0, cut));
        current = current.slice(cut);
        w = font.widthOfTextAtSize(current, size);
        last = 0;
        if (current && w + dw > width) {
          result.push(current);
          current = '';
          w = 0;
        }
      }
      current += c;
      w += dw;
      if (c === ' ') last = current.length;
    }
    result.push(current);
  }
  return result;
}
function region(p) {
  return p != null ? 'Page ' + p : 'Page unknown';
}
async function readForm(data) {
  const doc = await PDFDocument.load(data, { updateMetadata: false });
  const ac = doc.catalog.lookup(N('AcroForm'));
  if (ac?.has(N('XFA')))
    throw Error(
      'This form uses XFA. Try opening the original in Acrobat Reader.',
    );
  if (!ac)
    throw Error(
      'No editable form fields found. Try the filled copy from before printing, scanning or flattening.',
    );
  const pages = new Map(),
    widgets = new Map(),
    seen = [];
  doc.getPages().forEach((p, i) => {
    pages.set(p.ref.toString(), i + 1);
    const ann = p.node.Annots();
    if (ann)
      for (let j = 0; j < ann.size(); j++) widgets.set(ann.lookup(j), i + 1);
  });
  const font = await doc.embedFont(Fonts.Helvetica);
  let skipped = 0,
    total = 0;
  for (const f of doc.getForm().getFields()) {
    if (!(f instanceof PDFTextField)) continue;
    try {
      if (f.isPassword() || f.isFileSelector()) {
        skipped++;
        continue;
      }
      const a = f.acroField,
        value = a.getValue();
      if (!value?.decodeText) {
        if (a.dict.has(N('RV'))) skipped++;
        continue;
      }
      const text = tidy(value.decodeText());
      if (!text.trim()) continue;
      // Require the PDF Print flag and exclude Invisible, Hidden and NoView widgets.
      const ws = a.getWidgets().filter((w) => (w.getFlags() & 39) === 4);
      if (!ws.length) {
        skipped++;
        continue;
      }
      const w = ws[0],
        page = widgets.get(w.dict) ?? pages.get(w.P()?.toString());
      if (!page) {
        skipped++;
        continue;
      }
      let name =
        f.getName().split('.').pop().replace(/_/g, ' ').trim() || 'Answer';
      const tip = a.dict.lookup(N('TU'))?.decodeText?.()?.trim();
      const label = (
        tip &&
        !/^(add more|if necessary|type here|click here|enter text|text field|additional page)/i.test(
          tip,
        )
          ? tip
          : name
      )
        .replace(/\s+/g, ' ')
        .slice(0, 180);
      const rect = w.getRectangle(),
        size =
          Number(a.getDefaultAppearance()?.match(/([\d.]+)\s+Tf/)?.[1]) || 11;
      let likely = false;
      try {
        // Approximate the visible space using Helvetica. Readers can render different fonts.
        const count = lines(
          text,
          font,
          size,
          Math.max(1, rect.width - 4),
        ).length;
        likely =
          count >
          (f.isMultiline()
            ? Math.max(1, Math.floor((rect.height - 3) / (size * 1.15)))
            : 1);
      } catch {}
      total += text.length;
      const selected = likely || text.length >= 120 || text.includes('\n');
      seen.push({
        page,
        top: rect.y + rect.height,
        label,
        text,
        selected,
        likely,
      });
    } catch {
      skipped++;
    }
  }
  if (seen.length > 1500 || total > 500000)
    throw Error('This form has too much text for this version.');
  if (!seen.length)
    throw Error(
      'No saved answers in printable text boxes. Try an editable, filled PDF. Scans and flattened files have no recoverable form values here.',
    );
  seen.sort((a, b) => a.page - b.page || b.top - a.top);
  return { seen, skipped };
}
async function buildSheet(entries) {
  if (!entries.length) throw Error('Choose an answer first.');
  const d = await PDFDocument.create(),
    normal = await d.embedFont(Fonts.Helvetica),
    bold = await d.embedFont(Fonts.HelveticaBold);
  d.setTitle('Full answers');
  d.setCreator('Print the Rest');
  const blue = rgb(0.12, 0.27, 0.63),
    ink = rgb(0.09, 0.14, 0.23),
    muted = rgb(0.32, 0.38, 0.47),
    rule = rgb(0.8, 0.84, 0.89);
  let page,
    y,
    n = 0;
  function draw(text, x, y, font, size, color) {
    page.drawText(text, { x, y, font, size, color });
  }
  function line(y) {
    page.drawLine({
      start: { x: 50, y },
      end: { x: 562, y },
      color: rule,
      thickness: 0.8,
    });
  }
  function newPage() {
    if (++n > 350) throw Error('Too many pages. Select fewer answers.');
    page = d.addPage([612, 792]);
    draw('Full answers', 50, 735, bold, 22, ink);
    draw('SUPPLEMENT', 481, 737, bold, 10, blue);
    line(719);
    line(52);
    draw('Text from selected form fields', 50, 34, normal, 9, muted);
    draw('Sheet ' + n, 502, 34, bold, 9, muted);
    y = 690;
  }
  newPage();
  for (const e of entries) {
    const heading = lines(e.label, bold, 13, 505);
    const body = lines(e.text, normal, 12, 505);
    const head = (continued) => {
      draw(
        (
          'Original ' +
          region(e.page).toLowerCase() +
          (continued ? '   /   continued' : '')
        ).toUpperCase(),
        50,
        y,
        bold,
        9.5,
        blue,
      );
      y -= 21;
      for (const s of heading) {
        draw(s, 50, y, bold, 13, ink);
        y -= 17;
      }
      y -= 5;
    };
    if (y - 26 - heading.length * 17 - Math.min(2, body.length) * 18 < 64)
      newPage();
    head(false);
    for (const s of body) {
      if (y < 70) {
        newPage();
        head(true);
      }
      if (s) draw(s, 50, y, normal, 12, ink);
      y -= 18;
    }
    y -= 24;
  }
  return d.save();
}
async function example() {
  const doc = await PDFDocument.create(),
    p = doc.addPage([612, 792]),
    f = doc.getForm(),
    font = await doc.embedFont(Fonts.Helvetica);
  p.drawText('Sample return request', { x: 50, y: 704, size: 24, font });
  p.drawText('What did the seller agree to?', {
    x: 50,
    y: 644,
    size: 13,
    font,
  });
  const t = f.createTextField('What did the seller agree to?');
  t.enableMultiline();
  t.addToPage(p, { x: 50, y: 587, width: 300, height: 42 });
  t.setFontSize(13);
  t.setText(
    'They agreed to refund the full amount if the goods were returned by Friday.\n\nI returned them on Thursday at 11 am. The store gave me a receipt and confirmed that the refund would include the delivery charge.',
  );
  p.drawText('Order number', { x: 50, y: 518, size: 13, font });
  const other = f.createTextField('Order number');
  other.addToPage(p, { x: 50, y: 479, width: 170, height: 26 });
  other.setText('EXAMPLE-001');
  return doc.save();
}

if (typeof module === 'object')
  module.exports = { readForm, buildSheet, example, lines };
