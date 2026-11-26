// Repository check for the Platformer app. Runs in CI and locally (`node test/check.mjs`), no dependencies.
// It guards what a release must never lose: the engine pin and its licence, a parseable app declaration
// (a raw apostrophe in the single-quoted robutler:widget meta drops the whole declaration with no error),
// the entry pin, and the platform copy rules for user-facing text.
import fs from 'node:fs';
import crypto from 'node:crypto';

const fail = [];
const read = (p) => fs.readFileSync(p, 'utf8');
const must = (cond, msg) => { if (!cond) fail.push(msg); };

const ENGINE = 'app/vendor/littlejs/littlejs.esm.min.js';
const notice = read('NOTICE');
const pinned = (notice.match(/sha256 ([0-9a-f]{64})/) || [])[1];
const actual = crypto.createHash('sha256').update(fs.readFileSync(ENGINE)).digest('hex');
must(pinned === actual, `${ENGINE} sha256 ${actual} does not match NOTICE (${pinned})`);
for (const f of ['LICENSE', 'NOTICE', 'app/vendor/littlejs/LICENSE', 'app/vendor/littlejs/COPYRIGHT.txt', 'robutler.json'])
  must(fs.existsSync(f), `missing ${f}`);
must(/Frank Force/.test(read('LICENSE')) && /MIT/.test(read('app/vendor/littlejs/LICENSE')), 'licence text lost');

JSON.parse(read('app/widget.json'));
JSON.parse(read('app/gameLevelData.json'));
const rj = JSON.parse(read('robutler.json'));
must(rj.sourcePath === 'app' && rj.build === null, 'robutler.json must name sourcePath app and no build');
for (const f of fs.readdirSync('app')) must(!/^(README|NOTICE|LICENSE|robutler\.json|test)/i.test(f), `app/${f} would be served; keep repo files at the root`);
const html = read('app/index.html');
const meta = html.match(/name="robutler:widget" content='([^']*)'/);
must(!!meta, 'robutler:widget meta not found');
if (meta) {
  const decl = JSON.parse(meta[1]);
  must(decl.interface && decl.interface.commands && decl.interface.commands.getState, 'getState command not declared');
}
must(/app\.js\?v=\d+/.test(html), 'entry pin app.js?v=N missing');

for (const f of fs.readdirSync('app').filter((f) => /^game.*\.js$/.test(f)).map((f) => 'app/' + f))
  must(!/\.\.\/\.\.\/dist\//.test(read(f)), `${f} still imports the upstream dist path`);

// User-facing copy: index.html text and README. No "widget" outside code identifiers, no em-dash, no emoji.
const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<meta[^>]*>/g, (m) => (/robutler:widget"/.test(m) ? (meta ? meta[1] : '') : ''));
must(!/widget/i.test(visible.replace(/robutler:widget/g, '')), 'user-facing text in index.html says "widget"');
for (const [name, text] of [['index.html', visible], ['README.md', read('README.md')]]) {
  must(!/—/.test(text), `${name} has an em-dash`);
  must(!/\p{Extended_Pictographic}/u.test(text), `${name} has an emoji`);
}

if (fail.length) { console.error(fail.map((f) => 'FAIL ' + f).join('\n')); process.exit(1); }
console.log('check ok');
