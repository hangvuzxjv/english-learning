const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const assetsDir = path.join(root, 'assets');
const indexPath = path.join(dist, 'index.html');

if (!fs.existsSync(indexPath)) {
  throw new Error('Expo web export did not create dist/index.html');
}

for (const filename of ['manifest.json', 'icon-192.png', 'icon-512.png']) {
  const source = path.join(publicDir, filename);
  if (!fs.existsSync(source)) throw new Error(`Missing generated web asset: ${source}`);
  fs.copyFileSync(source, path.join(dist, filename));
}
fs.copyFileSync(path.join(assetsDir, 'apple-touch-icon.png'), path.join(dist, 'apple-touch-icon.png'));

let html = fs.readFileSync(indexPath, 'utf8');
html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>English Learning</title>');

const headTags = [];
if (!html.includes('rel="manifest"')) headTags.push('<link rel="manifest" href="./manifest.json">');
if (!html.includes('rel="apple-touch-icon"')) headTags.push('<link rel="apple-touch-icon" href="./apple-touch-icon.png">');
if (!html.includes('name="theme-color"')) headTags.push('<meta name="theme-color" content="#58CC02">');
if (headTags.length) html = html.replace('</head>', `    ${headTags.join('\n    ')}\n  </head>`);

fs.writeFileSync(indexPath, html);
