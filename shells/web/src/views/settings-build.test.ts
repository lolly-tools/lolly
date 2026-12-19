// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDetailsHtml } from './settings-build.ts';

type BuildDetailsGlobal = {
  __LOLLY_BUILD_DETAILS__?: {
    shell: string;
    release?: string;
    development: boolean;
    revision: string;
    date: string;
  };
};

const globals = globalThis as unknown as BuildDetailsGlobal;

function withBuildDetails(value: BuildDetailsGlobal['__LOLLY_BUILD_DETAILS__'], fn: () => void): void {
  const hadKey = Object.hasOwn(globals, '__LOLLY_BUILD_DETAILS__');
  const previous = globals.__LOLLY_BUILD_DETAILS__;
  if (value === undefined) {
    delete globals.__LOLLY_BUILD_DETAILS__;
  } else {
    globals.__LOLLY_BUILD_DETAILS__ = value;
  }
  try {
    fn();
  } finally {
    if (hadKey) globals.__LOLLY_BUILD_DETAILS__ = previous;
    else delete globals.__LOLLY_BUILD_DETAILS__;
  }
}

test('buildDetailsHtml returns empty string when __LOLLY_BUILD_DETAILS__ is absent', () => {
  withBuildDetails(undefined, () => {
    assert.equal(buildDetailsHtml(), '');
  });
});

test('buildDetailsHtml includes the release in production and post-release builds', () => {
  withBuildDetails(
    {
      shell: 'Web',
      release: '2.3.1',
      development: false,
      revision: '7b6552bdad01',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(html.includes('<small>Build · 2.3.1 · Web · 2026-12-19 21:00 UTC · 7b6552bdad01</small>'));
    },
  );

  withBuildDetails(
    {
      shell: 'Web',
      release: '2.3.1 + dev',
      development: false,
      revision: 'e0480fea654f',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(html.includes('<small>Build · 2.3.1 + dev · Web · 2026-12-19 21:00 UTC · e0480fea654f</small>'));
    },
  );
});

test('buildDetailsHtml includes release on development server builds', () => {
  withBuildDetails(
    {
      shell: 'Desktop',
      release: '2.3.1 + dev',
      development: true,
      revision: 'e0480fea654f',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(html.includes('<small>Development build · 2.3.1 + dev · Desktop · 2026-12-19 21:00 UTC · e0480fea654f</small>'));
    },
  );
});

test('buildDetailsHtml omits the release segment when release is missing or empty', () => {
  withBuildDetails(
    {
      shell: 'Web',
      development: false,
      revision: 'e0480fea654f',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(html.includes('<small>Build · Web · 2026-12-19 21:00 UTC · e0480fea654f</small>'));
    },
  );

  withBuildDetails(
    {
      shell: 'Web',
      release: '',
      development: false,
      revision: '',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(html.includes('<small>Build · Web · 2026-12-19 21:00 UTC</small>'));
    },
  );
});

test('buildDetailsHtml escapes HTML special characters in release', () => {
  withBuildDetails(
    {
      shell: 'Web',
      release: '2.3.1+<script>',
      development: false,
      revision: 'e0480fea654f',
      date: '2026-12-19T21:00:00.000Z',
    },
    () => {
      const html = buildDetailsHtml();
      assert.ok(!html.includes('<script>'));
      assert.ok(html.includes('2.3.1+&lt;script&gt;'));
    },
  );
});
