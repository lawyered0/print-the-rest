const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const notices = [
  'LICENSE',
  'node_modules/pdf-lib/LICENSE.md',
  'node_modules/@pdf-lib/standard-fonts/LICENSE.md',
  'node_modules/@pdf-lib/upng/LICENSE',
  'node_modules/pako/LICENSE',
  'node_modules/tslib/LICENSE.txt',
].map((file) => file + '\n' + read(file).trim());
notices.push(
  read('node_modules/pako/lib/zlib/deflate.js')
    .split('\n')
    .slice(2, 21)
    .join('\n'),
);
const lib =
  '/*\n' +
  notices.join('\n\n') +
  '\n*/\n' +
  read('node_modules/pdf-lib/dist/pdf-lib.min.js').split(
    '//# sourceMappingURL',
  )[0];
const app = read('src/pdf.js') + '\n' + read('src/ui.js');
const html = read('src/index.html')
  .replace('/* LIBRARY */', () => lib)
  .replace('/* APPLICATION */', () => app);
if (
  !html.includes('function readForm(') ||
  (!html.includes('function PDFDocument') && html.length < 500000)
)
  throw Error('Incomplete application bundle');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html);
