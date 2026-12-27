// Run with Node 24 after pnpm build. The offline file contains the same controls,
// workers and speech samples as the on-site labs. Assets stay local to the file.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, basename, dirname, sep } from 'node:path';
import { instruments } from '../src/data/clinic-rooms.ts';
const astro = createRequire(import.meta.resolve('astro'));
const { parse, serializeOuter } = astro('parse5');
const { buildSync } = astro('esbuild');
const dist = resolve('dist');
const output = resolve('artifacts/virtual-ent/听力中心.html');
const base = (process.env.BASE_PATH || '/n3-hearingpedia').replace(/\/$/, '');
const file = (path) => {
  if (!path.startsWith(base + '/')) throw new Error('Unexpected path ' + path);
  const absolute = resolve(dist, path.slice(base.length + 1));
  if (!absolute.startsWith(dist + sep)) throw new Error('Outside build directory');
  return absolute;
};
const read = (path) => readFileSync(path, 'utf8');
const data = (src, mime) => 'data:' + mime + ';base64,' + readFileSync(file(src)).toString('base64');
const attr = (el, key) => el.attrs?.find((a) => a.name === key)?.value;
const remove = (el) => {
  el.parentNode.childNodes = el.parentNode.childNodes.filter((child) => child !== el);
};
function* nodes(root) {
  yield root;
  for (const child of root.childNodes ?? []) yield* nodes(child);
}
const bundle = (path) =>
  buildSync({ entryPoints: [path], bundle: true, format: 'esm', minify: true, write: false }).outputFiles[0].text;
function script(src) {
  const path = file(src);
  let js = bundle(path);
  // Astro emits worker assets separately. A file URL cannot import a module
  // worker, so build the worker as a self-contained same-origin blob.
  js = js.replace(
    /new URL\(([`'"])([^`'"]+\.worker-[^"'\x60]+\.js)\1,[^)]*import\.meta\.url\)/g,
    (_, _quote, worker) =>
      'URL.createObjectURL(new Blob([' + JSON.stringify(bundle(file(worker))) + '],{type:"text/javascript"}))',
  );
  if (js.includes('import.meta.url')) throw new Error('Unpacked worker in ' + src);
  return js.replace(/<\/script/gi, '<\\/script');
}
const styleFiles = {},
  samples = {},
  labs = {};
function collect(route, hospital) {
  const doc = parse(read(file(base + route + 'index.html')));
  const all = [...nodes(doc)];
  const main = all.find((el) => el.tagName === 'main');
  const scripts = all.filter((el) => el.tagName === 'script' && attr(el, 'src'));
  const entry = scripts.find((el) => basename(attr(el, 'src')).startsWith(hospital ? 'hospital.' : 'virtual-'));
  if (!main || !entry) throw new Error('Cannot package ' + route);
  const styles = all
    .filter((el) => el.tagName === 'link' && attr(el, 'rel') === 'stylesheet')
    .map((el) => {
      const src = attr(el, 'href');
      const key = basename(src);
      styleFiles[key] ??= read(file(src));
      return key;
    });
  const inline = all
    .filter((el) => el.tagName === 'style')
    .map((el) => serializeOuter(el))
    .join('');
  for (const el of [...nodes(main)]) {
    if (el.tagName === 'script' && attr(el, 'id') !== 'clinic-catalog') {
      remove(el);
      continue;
    }
    if (el.tagName === 'img' && attr(el, 'src')?.startsWith(base + '/images/teaching-clinic/')) {
      el.attrs.find((a) => a.name === 'src').value = data(attr(el, 'src'), 'image/png');
    }
    if (el.tagName === 'a') {
      const href = attr(el, 'href');
      if (href && href.startsWith(base + '/')) {
        if (attr(el, 'id') === 'clinic-lab') el.attrs = el.attrs.filter((a) => a.name !== 'href');
        else if (hospital && el.parentNode.attrs?.some((a) => a.value === 'clinic-path')) {
          el.parentNode.childNodes[0] = { nodeName: '#text', value: '离线体验', parentNode: el.parentNode };
        } else if (hospital) remove(el);
        else el.attrs.push({ name: 'hidden', value: '' });
      }
    }
    if (attr(el, 'id') === 'hospital') el.attrs = el.attrs.filter((a) => a.name !== 'style');
    for (const a of el.attrs ?? []) {
      if (a.name.startsWith('data-') && a.value.startsWith(base + '/audio/') && a.value.endsWith('.wav')) {
        const src = a.value;
        samples[src] ??= data(src, 'audio/wav');
        a.value = '@@speech:' + src + '@@';
      }
    }
  }
  return { styles, html: inline + serializeOuter(main), js: script(attr(entry, 'src')) };
}
const page = collect('/hospital/', true);
for (const { lab } of instruments) labs[lab] ??= collect('/lab/' + lab + '/', false);
const css = page.styles
  .map((name) => styleFiles[name])
  .join('\n')
  .replaceAll('var(--cast)', 'url("' + data(base + '/images/teaching-clinic/cast.png', 'image/png') + '")');
const archive = JSON.stringify({ labs, samples, styleFiles }).replaceAll('<', '\\u003c');
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>n³ 听力与平衡中心 · 离线见习</title><style>' +
  css +
  '</style></head><body>' +
  page.html +
  '<script type="application/json" id="clinic-archive">' +
  archive +
  '</script><script type="module">' +
  page.js +
  '</script></body></html>';
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, html, 'utf8');
console.log(
  Object.keys(labs).length +
    ' labs, ' +
    Object.keys(samples).length +
    ' speech samples, ' +
    Buffer.byteLength(html) +
    ' bytes',
);
