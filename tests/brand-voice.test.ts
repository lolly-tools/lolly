// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVoiceFinding, brandVoiceMarkdown, brandVoiceOf, brandVoiceReading, checkBrandVoice, isPrivateField, voiceMessage, voiceReads, withBrandVoice,
  type BrandVoiceV1,
} from '../engine/src/brand-voice.ts';

const voice: BrandVoiceV1 = {
  terms: [
    { use: 'sign in', instead: ['login', 'log in'] },
    { use: 'cloud platform', instead: ['cloud', 'cloud solution'], reason: 'We sell one platform.' },
    { use: 'internet', instead: ['Internet'] },
  ],
  avoid: [{ text: 'leverage', replace: 'use' }, { text: 'synergy', reason: 'It says nothing.' }, { text: 'art' }, { text: 'open' }],
  names: ['openSUSE', 'SUSE', 'Rancher', 'Open Build Service'],
};
const said = (text: string, v = voice): string[] => checkBrandVoice(text, v).map(f => `${f.code}|${f.found}|${f.replacement ?? ''}`);
const fixed = (text: string, v = voice): string => {
  let out = text;
  for (let i = 0; i < 20; i++) {
    const f = checkBrandVoice(out, v).find(x => x.replacement !== undefined);
    if (!f) return out;
    out = applyVoiceFinding(out, f, v)!;
  }
  throw new Error('a fix raised another finding');
};

test('a finding has an exact range, a stable code, a message and a replacement', () => {
  const text = 'Please login now.';
  const [f] = checkBrandVoice(text, voice);
  assert.deepEqual(f, { code: 'voice.term', index: 7, length: 5, found: 'login', messageKey: 'replace', params: { use: 'sign in', found: 'login' }, replacement: 'sign in' });
  assert.equal(text.slice(f!.index, f!.index + f!.length), 'login');
  assert.equal(voiceMessage(f!), 'Write “sign in”, not “login”.');
  assert.equal(voiceMessage(checkBrandVoice('Pure synergy', voice)[0]!), 'Avoid “synergy”. It says nothing.');
  assert.equal(applyVoiceFinding('Please log out now.', f!, voice), null, 'text that moved on is left alone');
});

test('a replacement takes the case the text was written in', () => {
  assert.equal(fixed('Login to start'), 'Sign in to start');
  assert.equal(fixed('Log In Here'), 'Sign In Here');
  assert.equal(fixed('LOG IN HERE'), 'SIGN IN HERE');
  assert.equal(fixed('We leverage it'), 'We use it');
  const sles: BrandVoiceV1 = { terms: [{ use: 'Linux Server', instead: ['LS'] }] };
  assert.equal(fixed('Our LS works', sles), 'Our Linux Server works');
});

test('inflections, compounds and longer words do not match', () => {
  for (const text of ['logins', 'leveraged', 'leverages', 'smart', 'state-of-the-art', 'artful', 'reopen', 'open-ended', "art's sake", 'login2', 'my_login']) {
    assert.deepEqual(said(text), [], text);
  }
  assert.deepEqual(said('art'), ['voice.avoid|art|']);
  assert.deepEqual(said('“art”, she said'), ['voice.avoid|art|']);
  assert.deepEqual(said("l'art moderne"), ['voice.avoid|art|'], 'an elided article is not part of the word');
});

test('addresses, handles, file names, code and placeholders are not writing', () => {
  for (const text of [
    'https://example.com/login', 'www.login.com', 'login.example.com', 'mail login@example.com', 'ask @login', '#login',
    'open login.html'.slice(5), '`login`', '{{login}}', 'see /app/login', 'suse.com', 'HTTPS://SUSE.COM/open', '(https://a.example/art)', 'info@suse.de',
  ]) assert.deepEqual(said(text), [], text);
  assert.deepEqual(said('login at https://example.com/login'), ['voice.term|login|sign in'], 'the word beside an address still counts');
  assert.deepEqual(said('詳細はhttps://example.com/loginをご覧'), []);
});

test('names keep their capitals, except where a sentence or a heading in capitals explains the difference', () => {
  assert.deepEqual(said('We ship Suse and rancher.'), ['voice.name|Suse|SUSE', 'voice.name|rancher|Rancher']);
  assert.deepEqual(said('SUSE’s Rancher'), []);
  assert.deepEqual(said("Suse's team"), ['voice.name|Suse|SUSE']);
  assert.deepEqual(said('Suse-based'), ['voice.name|Suse|SUSE']);
  assert.deepEqual(said('OpenSUSE is out. OpenSUSE is free.'), [], 'a sentence may start with a capital');
  assert.deepEqual(said('Try OpenSUSE today'), ['voice.name|OpenSUSE|openSUSE']);
  assert.deepEqual(said('MEET RANCHER TODAY'), []);
  assert.deepEqual(said('Meet RANCHER today'), ['voice.name|RANCHER|Rancher']);
});

test('a case-only term leaves the start of a sentence alone', () => {
  assert.deepEqual(said('Internet speed. Internet cafe.\nInternet'), []);
  assert.deepEqual(said('Fast Internet'), ['voice.term|Internet|internet']);
  assert.deepEqual(said('fast internet'), []);
});

test('rules that overlap give one finding, and the longest match is the one', () => {
  assert.deepEqual(said('a cloud solution'), ['voice.term|cloud solution|cloud platform']);
  assert.deepEqual(said('a cloud platform'), [], 'the approved phrase holds a word it replaces');
  assert.deepEqual(said('the Open Build Service'), [], 'a name holds a word to avoid');
  assert.deepEqual(said('the open build service'), ['voice.name|open build service|Open Build Service']);
  assert.deepEqual(said('login', { terms: voice.terms!, avoid: [{ text: 'login' }] }), ['voice.term|login|sign in'], 'the rule with a replacement wins a tie');
  assert.deepEqual(said('Try Rancher', { names: ['Rancher'], terms: [{ use: 'SUSE Rancher', instead: ['Rancher'] }] }), ['voice.term|Rancher|SUSE Rancher']);
  assert.equal(fixed('Try Rancher', { names: ['Rancher'], terms: [{ use: 'SUSE Rancher', instead: ['Rancher'] }] }), 'Try SUSE Rancher');
});

test('canonical forms, odd spaces and curly apostrophes match, with ranges in the original text', () => {
  const v: BrandVoiceV1 = { avoid: [{ text: 'café', replace: 'coffee shop' }, { text: 'don’t', replace: 'do not' }, { text: 'log in', replace: 'sign in' }, { text: 'cafe' }] };
  const nfd = 'A cafe\u0301 here';
  const [f] = checkBrandVoice(nfd, v);
  assert.equal(nfd.slice(f!.index, f!.index + f!.length), 'cafe\u0301');
  assert.equal(applyVoiceFinding(nfd, f!, v), 'A coffee shop here');
  assert.deepEqual(said("I don't", v), ["voice.avoid|don't|do not"]);
  assert.deepEqual(said('to log\u00a0\n in', v), ['voice.avoid|log\u00a0\n in|sign in']);
  assert.deepEqual(said('İ😀 cafe 😀', v), ['voice.avoid|cafe|'], 'folding that changes length keeps the offsets right');
  assert.deepEqual(said('ΟΔΟΣ οδός', { avoid: [{ text: 'οδος' }] }), ['voice.avoid|ΟΔΟΣ|']);
  assert.deepEqual(said('Плохой вход, входы', { avoid: [{ text: 'вход' }] }), ['voice.avoid|вход|']);
});

test('languages written without spaces match whole words only', () => {
  assert.deepEqual(said('東京都に行く', { avoid: [{ text: '京都' }] }), []);
  assert.deepEqual(said('京都に行く', { avoid: [{ text: '京都', replace: '洛中' }] }), ['voice.avoid|京都|洛中']);
  assert.deepEqual(said('メールアドレス', { avoid: [{ text: 'メール' }] }), []);
  assert.deepEqual(said('メールを送る', { avoid: [{ text: 'メール' }] }), ['voice.avoid|メール|']);
  assert.deepEqual(said('最新のSuseを使う', { names: ['SUSE'] }), ['voice.name|Suse|SUSE']);
  assert.deepEqual(said('로그인을 하세요. 로그인창', { avoid: [{ text: '로그인' }] }), ['voice.avoid|로그인|'], 'a particle is not part of the word');
});

test('sentence length counts words, not abbreviations, decimals or symbols', () => {
  const v: BrandVoiceV1 = { maxSentenceWords: 5 };
  assert.deepEqual(checkBrandVoice('One two three four five. One two three four five!', v), []);
  const [f] = checkBrandVoice('Short. One two e.g. three version 3.5 six & seven. Short.', v);
  assert.deepEqual([f!.code, f!.found, f!.params], ['voice.sentence', 'One two e.g. three version 3.5 six & seven.', { count: 8, max: 5 }]);
  assert.equal(f!.replacement, undefined);
  assert.equal(voiceMessage(f!), 'This sentence has 8 words. The limit is 5.');
  assert.equal(checkBrandVoice('one two three\nfour five six', v).length, 0, 'a line break ends a sentence');
  assert.equal(checkBrandVoice('私は昨日東京で友達と美味しい寿司を食べました。', v).length, 1);
});

test('only writing is read: not sample text, data, personal details or code', () => {
  assert.equal(voiceReads({ type: 'text', default: 'Now playing' }, 'Now playing'), false);
  assert.equal(voiceReads({ type: 'longtext' }, 'Login today'), true);
  assert.equal(voiceReads({}, 'Login today'), true, 'a block field without a type is text');
  for (const spec of [{ type: 'url' }, { type: 'text', pattern: '.' }, { type: 'text', display: 'curve' }, { type: 'longtext', dataSource: {} }, { type: 'text', sharePrivacy: 'personal' }, { type: 'text', bindToProfile: 'firstname' }]) {
    assert.equal(voiceReads(spec, 'Login today'), false, JSON.stringify(spec));
  }
  for (const code of ['{"login":1}', '<b>login</b>', 'const login = () => 1', '.login {\n color: red;\n}']) assert.equal(voiceReads({ type: 'longtext' }, code), false, code);
});

test('no voice, no findings', () => {
  assert.deepEqual(checkBrandVoice('login', null), []);
  assert.deepEqual(checkBrandVoice('login', {}), []);
  assert.deepEqual(brandVoiceReading(undefined), { state: 'absent', voice: null, problems: [] });
  assert.equal(brandVoiceReading({ terms: [], names: [] }).state, 'absent');
});

test('a record with a row that cannot be read is refused whole and says where', () => {
  const reading = brandVoiceReading({ names: ['SUSE'], terms: [{ use: 'sign in', instead: [] }], avoid: [{ text: ' ' }], maxSentenceWords: 2 });
  assert.equal(reading.state, 'unreadable');
  assert.deepEqual(reading.problems.map(p => p.pointer), ['/voice/terms/0/instead', '/voice/avoid/0/text', '/voice/maxSentenceWords']);
  assert.equal(brandVoiceReading('SUSE').state, 'unreadable');
  assert.equal(brandVoiceReading({ names: Array(501).fill('a') }).state, 'unreadable');
});

test('writing a voice changes that key only, and taking the voice away leaves the document as it was', () => {
  const doc = { color: { a: { $value: '#fff', $type: 'color' } }, $extensions: { other: { a: 1 }, 'com.suse.lolly': { sizeSets: [] } } };
  const next = withBrandVoice(doc, voice);
  assert.deepEqual(brandVoiceOf(JSON.parse(JSON.stringify(next))).voice, voice);
  assert.deepEqual((next.$extensions as typeof doc.$extensions)['com.suse.lolly'].sizeSets, []);
  assert.deepEqual(withBrandVoice(next, { terms: [] }), doc);
  assert.deepEqual(withBrandVoice(withBrandVoice({}, voice), null), {});
  assert.throws(() => withBrandVoice(doc, { avoid: [{ text: '' }] }));
});

test('long text with many rules stays quick', () => {
  const many: BrandVoiceV1 = { avoid: Array.from({ length: 500 }, (_, i) => ({ text: `word${i}` })), maxSentenceWords: 20 };
  const started = performance.now();
  checkBrandVoice('a.'.repeat(50_000), many);
  checkBrandVoice('/'.repeat(100_000), many);
  checkBrandVoice('word word7 '.repeat(10_000), many);
  assert.ok(performance.now() - started < 5_000);
});

test('the Markdown escapes what a person typed', () => {
  const md = brandVoiceMarkdown({ terms: [{ use: 'a|b', instead: ['<c>', 'd'] }], examples: ['One\nline # not a heading'], maxSentenceWords: 20 });
  assert.match(md, /- Write “a\\\|b”, not “\\<c\\>” or “d”\./);
  assert.match(md, /\n> One line # not a heading\n/);
  assert.match(md, /At most 20 words/);
});

test('a password, a key or a personal field is never read', () => {
  for (const id of ['wifiKey', 'wifiSsid', 'password', 'apiToken', 'contactEmail', 'phone', 'handle']) {
    assert.equal(isPrivateField({ id }), true, id);
    assert.equal(voiceReads({ id, type: 'text' }, 'my login'), false, id);
  }
  assert.equal(isPrivateField({ id: 'a', sharePrivacy: 'personal' }), true);
  assert.equal(isPrivateField({ id: 'a', bindToProfile: 'firstname' }), true);
  assert.equal(voiceReads({ id: 'headline', type: 'text' }, 'my login'), true);
});

test('a suggestion for a word that has grown since is refused', () => {
  const login: BrandVoiceV1 = { terms: [{ use: 'sign in', instead: ['login'] }] };
  const [finding] = checkBrandVoice('my login', login);
  assert.equal(applyVoiceFinding('my login', finding!, login), 'my sign in');
  assert.equal(applyVoiceFinding('my logins', finding!, login), null);
  assert.equal(applyVoiceFinding('oh login', finding!, login), 'oh sign in');
});

test('signs, explicit capitals and paths in other scripts', () => {
  const say = (text: string, v: BrandVoiceV1): string[] => checkBrandVoice(text, v).map(f => `${f.found}>${f.replacement ?? ''}`);
  const cpp: BrandVoiceV1 = { terms: [{ use: 'Rust', instead: ['C++'] }] };
  assert.deepEqual(say('Use C++17 or C++, not C++.', cpp), ['C++>Rust', 'C++>Rust']);
  assert.deepEqual(say('We write C++で and C++를', cpp).length, 2);
  assert.deepEqual(say('C++ and C# but C', { avoid: [{ text: 'C' }] }), ['C>']);
  assert.deepEqual(say('BUY A PHONE', { terms: [{ use: 'iPhone', instead: ['phone'] }] }), ['PHONE>iPhone']);
  assert.deepEqual(say('BUY A PHONE', { terms: [{ use: 'handset', instead: ['phone'] }] }), ['PHONE>HANDSET']);
  const city: BrandVoiceV1 = { avoid: [{ text: '東京', replace: '首都' }] };
  assert.deepEqual(say('https://example.com/東京 https://東京.jp/a https://example.com/a/東京/b', city), []);
  assert.deepEqual(say('東京はhttps://example.comです。東京', city).length, 2);
});

test('an approved longer replacement is not replaced again', () => {
  const cloud: BrandVoiceV1 = { avoid: [{ text: 'cloud', replace: 'cloud platform' }] };
  const [first] = checkBrandVoice('Our cloud', cloud);
  const fixed = applyVoiceFinding('Our cloud', first!, cloud)!;
  assert.equal(fixed, 'Our cloud platform');
  assert.deepEqual(checkBrandVoice(fixed, cloud), []);
});

test('an edit keeps fields from a newer version, in the record and in its rows', () => {
  const raw = JSON.parse('{"terms":[{"use":"sign in","instead":["login"],"since":2},{"use":"a","instead":["b"]}],"avoid":[{"text":"synergy","tag":"x"}],"tone":{"warm":1},"__proto__":{"own":1}}') as unknown;
  const doc = { $extensions: { 'com.suse.lolly': { voice: raw } } };
  const edited = brandVoiceOf(doc).voice!;
  edited.terms![0]!.reason = 'Why';
  const stored = (withBrandVoice(doc, edited).$extensions as typeof doc.$extensions)['com.suse.lolly'].voice as Record<string, unknown>;
  assert.deepEqual(stored.terms, [{ use: 'sign in', instead: ['login'], reason: 'Why', since: 2 }, { use: 'a', instead: ['b'] }]);
  assert.deepEqual(stored.avoid, [{ text: 'synergy', tag: 'x' }]);
  assert.deepEqual(stored.tone, { warm: 1 });
  assert.ok(Object.hasOwn(stored, '__proto__'));
  const emptied = (withBrandVoice(doc, null).$extensions as typeof doc.$extensions)['com.suse.lolly'].voice as Record<string, unknown>;
  assert.deepEqual(Object.keys(emptied).sort(), ['__proto__', 'tone']);
});

test('a hostile record or text stays inside its time and memory', () => {
  const started = process.cpuUsage();
  const terms = Array.from({ length: 500 }, () => ({ use: 'x', instead: Array.from({ length: 20 }, () => 'a') }));
  assert.equal(checkBrandVoice('a '.repeat(1_000), { terms }).length, 200);
  const nested = Array.from({ length: 60 }, (_, i) => ({ text: 'a '.repeat(i + 1).trim() }));
  assert.equal(checkBrandVoice('a '.repeat(50_000), { avoid: nested }).length, 200);
  checkBrandVoice(`${'!'.repeat(200_000)}x`, { maxSentenceWords: 20 });
  checkBrandVoice(`${'."'.repeat(100_000)}x`, { maxSentenceWords: 20 });
  // Processor time, because a shared machine stretches the clock. A quadratic scan takes minutes.
  const spent = process.cpuUsage(started).user / 1000;
  assert.ok(spent < 5_000, `${spent} ms`);
});
