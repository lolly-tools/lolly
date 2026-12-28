// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { applyGenerated, collectGenerated } from '../scripts/generated-files.ts';

const FILES = ['notes/README.md', 'api/[...path].js', 'data.json'];

function setup(t: TestContext) {
  const top = mkdtempSync(join(tmpdir(), 'lolly-generated-'));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const write = (root: string, file: string, text: string | Buffer): void => {
    mkdirSync(dirname(join(top, root, file)), { recursive: true });
    writeFileSync(join(top, root, file), text);
  };
  for (const file of FILES) {
    write('built', file, file === 'data.json' ? '{"new":true}' : `new ${file}`);
    write('main', file, file === 'data.json' ? '{}' : `old ${file}`);
  }
  const [built, main, carried] = [join(top, 'built'), join(top, 'main'), join(top, 'carried')];
  const digest = collectGenerated(built, carried, FILES);
  const unchanged = (): void => {
    assert.equal(readFileSync(join(main, 'data.json'), 'utf8'), '{}');
    assert.equal(readFileSync(join(main, 'notes/README.md'), 'utf8'), 'old notes/README.md');
  };
  return { main, carried, digest, write, unchanged };
}

test('the named files arrive with the bytes that were built', (t) => {
  const { main, carried, digest } = setup(t);
  applyGenerated(main, carried, digest, FILES);
  assert.equal(readFileSync(join(main, 'api/[...path].js'), 'utf8'), 'new api/[...path].js');
  assert.equal(readFileSync(join(main, 'data.json'), 'utf8'), '{"new":true}');
});

test('anything else stops the run before a file is written', (t) => {
  const cases: [string, RegExp, (s: ReturnType<typeof setup>) => void][] = [
    ['an extra file', /Unexpected files: \.github\/workflows\/x\.yml/, (s) => s.write('carried', '.github/workflows/x.yml', 'on: push')],
    ['a missing file', /ENOENT/, (s) => rmSync(join(s.carried, 'data.json'))],
    ['a changed byte', /do not match their digest/, (s) => s.write('carried', 'data.json', '{"new":false}')],
    ['a link', /Not a plain file/, (s) => { rmSync(join(s.carried, 'data.json')); symlinkSync('/etc/hosts', join(s.carried, 'data.json')); }],
  ];
  for (const [name, message, change] of cases) {
    const s = setup(t);
    change(s);
    assert.throws(() => applyGenerated(s.main, s.carried, s.digest, FILES), message, name);
    s.unchanged();
  }
});

test('a binary, broken JSON or a file the repository does not hold is refused', (t) => {
  const again = (s: ReturnType<typeof setup>, files: string[]): string => collectGenerated(s.carried, `${s.carried}-again`, files);
  const binary = setup(t);
  binary.write('carried', 'notes/README.md', Buffer.from([65, 0, 66]));
  assert.throws(() => applyGenerated(binary.main, binary.carried, again(binary, FILES), FILES), /Not a text file/);
  binary.unchanged();
  const broken = setup(t);
  broken.write('carried', 'data.json', '{');
  assert.throws(() => applyGenerated(broken.main, broken.carried, again(broken, FILES), FILES), SyntaxError);
  broken.unchanged();
  const added = setup(t);
  added.write('carried', 'new.md', 'text');
  assert.throws(() => applyGenerated(added.main, added.carried, again(added, [...FILES, 'new.md']), [...FILES, 'new.md']), /ENOENT/);
  added.unchanged();
});

test('a name outside the repository is refused', (t) => {
  const { main, carried, digest } = setup(t);
  for (const file of ['../x', '/etc/hosts', 'a/../b', '.git/config', 'a\\b']) {
    assert.throws(() => applyGenerated(main, carried, digest, [file]), /Not a path inside the repository/, file);
  }
});
