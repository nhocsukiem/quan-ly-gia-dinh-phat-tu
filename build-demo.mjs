import fs from 'node:fs';

const root = new URL('.', import.meta.url);
let html = fs.readFileSync(new URL('Index.html', root), 'utf8');
for (const name of ['Styles', 'Script']) {
  const marker = `<?!= include('${name}'); ?>`;
  if (!html.includes(marker)) throw new Error(`Thiếu vị trí chèn ${name} trong Index.html`);
  html = html.replace(marker, fs.readFileSync(new URL(`${name}.html`, root), 'utf8'));
}

const out = new URL('docs/index.html', root);
fs.mkdirSync(new URL('docs/', root), { recursive: true });
fs.writeFileSync(out, html);
console.log('Đã tạo docs/index.html cho GitHub Pages');
