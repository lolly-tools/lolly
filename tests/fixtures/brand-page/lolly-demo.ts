// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs';
import type { BrandPageInputV1 } from '../../../engine/src/brand-page.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string): Buffer => readFileSync(new URL(path, root));

/** Lolly Demo's own files, with fixture usage text and no inferred permission. */
export function lollyDemoPageInput(): BrandPageInputV1 {
  const ids = ['primary', 'reverse', 'mono'] as const;
  return {
    id: 'lolly-demo', name: 'Lolly Demo',
    tokens: JSON.parse(read('brands/lolly-demo/catalog/assets/lolly/tokens/demo.json').toString('utf8')),
    usage: { statement: 'Show the Lolly Demo marks unchanged in this fixture.', contact: 'marks@example.test', url: 'https://example.test/terms' },
    catalog: {
      assets: ids.map(id => ({ id: `lolly/logo/${id}`, name: id, type: 'vector', tags: ['logo', id === 'reverse' ? 'on-dark' : 'on-light', ...(id === 'mono' ? ['mono'] : [])] })),
      logos: { onLight: 'lolly/logo/primary', onDark: 'lolly/logo/reverse' },
    },
    logos: ids.map(id => ({ id: `lolly/logo/${id}`, name: id, format: 'svg', bytes: read(`brands/lolly-demo/catalog/assets/lolly/logo/${id}.svg`) })),
    include: ids.map(id => `lolly/logo/${id}`),
  };
}
