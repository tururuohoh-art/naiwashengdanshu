import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const file = (name) => readFileSync(new URL(name, root), 'utf8');
const assets = [
  'vendor/three.min.js',
  'vendor/confetti.browser.min.js',
  'help-menu.js',
  'profile.js',
  'heart-curve.js',
  'frog-model.js',
  'canvas-scene.js',
];
const notices = ['src/LICENSE', 'src/vendor/three-LICENSE', 'src/vendor/confetti-LICENSE'].map(file).join('\n\n');

function replaceOnce(text, marker, replacement) {
  const index = text.indexOf(marker);
  if (index < 0 || text.indexOf(marker, index + marker.length) >= 0) {
    throw new Error(`Expected one occurrence of ${marker}`);
  }
  return text.slice(0, index) + replacement + text.slice(index + marker.length);
}

function inlineScript(source) {
  if (/<\/script/i.test(source)) throw new Error('Unexpected script closing tag in source');
  return '<script>\n' + source + '\n</script>';
}

const preview = readFileSync(new URL('src/assets/tree-preview.jpg', root)).toString('base64');
const sceneStyles = file('src/scene.css').replace('assets/tree-preview.jpg', `data:image/jpeg;base64,${preview}`);
let scene = replaceOnce(file('src/index.html'), '<link rel="stylesheet" href="scene.css" />', '<style>\n' + sceneStyles + '</style>');
scene = replaceOnce(scene, '<!-- PROFILE_UI -->', file('src/profile-ui.html'));
for (const asset of assets) {
  scene = replaceOnce(scene, `<script src="${asset}"></script>`, inlineScript(file('src/' + asset)));
}
if (notices.includes('-->')) throw new Error('Unexpected end of license comment');
scene = replaceOnce(scene, '</html>', '<!-- Bundled library license notices\n' + notices + '\n-->\n</html>');
const templates = {
  scene,
  entry: file('src/account-entry.html'),
  entryScript: file('src/entry.js'),
  missing: '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>链接不存在</title><p>这棵圣诞树的链接不存在。</p><a href="/">返回首页</a></html>',
};

const code = replaceOnce(file('worker/index.js'), "import { templates } from './templates.js';", 'const templates = ' + JSON.stringify(templates) + ';');
const dist = new URL('dist/', root);
rmSync(dist, { recursive: true, force: true });
mkdirSync(new URL('server/', dist), { recursive: true });
mkdirSync(new URL('.openai/', dist), { recursive: true });
writeFileSync(new URL('server/index.js', dist), code);
writeFileSync(new URL('.openai/hosting.json', dist), file('.openai/hosting.json'));
console.log('Built dist/server/index.js');
