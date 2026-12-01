// Repository check for the Platformer app. Runs in CI and locally (`node test/check.mjs`), no dependencies.
// It guards what a release must never lose: the engine pin and its licence, a parseable app declaration
// (a raw apostrophe in the single-quoted robutler:widget meta drops the whole declaration with no error),
// the entry pin, and the platform copy rules for user-facing text.
import fs from 'node:fs';
import crypto from 'node:crypto';

const fail = [];
const read = (p) => fs.readFileSync(p, 'utf8');
const must = (cond, msg) => { if (!cond) fail.push(msg); };

// The engine is the pinned library npm:littlejsengine@1.31.0, never a copy in the served tree.
const PIN = 'npm:littlejsengine@1.31.0';
must(!fs.existsSync('app/vendor'), 'app/vendor/ is back: the engine comes from the library pin');
for (const f of ['LICENSE', 'NOTICE', 'robutler.json']) must(fs.existsSync(f), `missing ${f}`);
must(/Frank Force/.test(read('LICENSE')) && /MIT/.test(read('LICENSE')), 'licence text lost');
must(read('NOTICE').includes('littlejsengine@1.31.0'), 'NOTICE does not name the pinned engine release');

const manifest = JSON.parse(read('app/widget.json'));
// A release from a tag needs the pin frozen to the 64 character release root the environment serves ("#<root>");
// a draft pushed with the CLI takes the plain form.
const pin = manifest.libs && manifest.libs.littlejsengine;
must(typeof pin === 'string' && (pin === PIN || new RegExp(`^${PIN.replace(/[.@]/g, '\\$&')}#[0-9a-f]{64}$`).test(pin)),
  `app/widget.json must pin libs.littlejsengine = ${PIN}, optionally frozen as ${PIN}#<64 hex root>`);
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
for (const f of ['app/app.js', ...fs.readdirSync('app').filter((f) => /^game.*\.js$/.test(f)).map((f) => 'app/' + f)]) {
  const src = read(f);
  must(!/vendor\//.test(src), `${f} imports a vendored copy`);
  if (/import \* as LJS/.test(src)) must(/from 'littlejsengine'/.test(src), `${f} must import the engine by its pinned name, 'littlejsengine'`);
}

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
