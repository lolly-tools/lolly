// SPDX-License-Identifier: MPL-2.0
/**
 * Office asset helpers for `#/assets` and picker flows:
 *   - `.docx` assets open in Doc Studio or Write (alongside `#/assets` Convert & Download)
 *   - `.xlsx`, `.csv`, and `.tsv` assets open in `#/data` (Spreadsheet) or route into
 *     table and chart tools (`pricing-table`, `scorecard`, `quote`, `agenda`, `chart`).
 */

import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { choiceDialog } from '../components/confirm-dialog.ts';
import { t, tRaw } from '../i18n.ts';
import { readAssetFile } from '../lib/asset-open-handoff.ts';
import {
  availableTableTools,
  openDocxInDocStudio,
  openDocxInWrite,
  readOfficeTableInteractive,
  seedForTableTool,
} from '../lib/drop-router-office.ts';
import {
  openToolWithSeed,
  setPendingSpreadsheetFile,
  setPendingToolSeed,
} from '../lib/drop-router.ts';
import { icon } from '../lib/icons.ts';
import { workspaceTemplateOf } from '../lib/workspace-templates.ts';
import { navigateTo } from '../nav.ts';

function defaultNavigate(hash: string): void {
  if (typeof window !== 'undefined') navigateTo(hash);
}

export type OfficeAssetFormat = 'docx' | 'xlsx' | 'csv' | 'tsv';

const OFFICE_FORMATS = new Set<OfficeAssetFormat>(['docx', 'xlsx', 'csv', 'tsv']);

export interface OfficeAssetRoute {
  id: 'doc-studio' | 'write' | 'spreadsheet' | 'use-in-tool';
  label: string;
  icon: string;
  hash: string;
}

/** Recognise a stored `.docx`, `.xlsx`, `.csv`, or `.tsv` library asset. */
export function officeFormatOf(ref: AssetRef): OfficeAssetFormat | null {
  if (workspaceTemplateOf(ref)) return null;
  const candidate = String(
    ref.original?.format ?? ref.format ?? ref.meta?.format ?? '',
  ).toLowerCase();
  if (OFFICE_FORMATS.has(candidate as OfficeAssetFormat)) {
    return candidate as OfficeAssetFormat;
  }
  const name = String(ref.meta?.name ?? '');
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  return OFFICE_FORMATS.has(ext as OfficeAssetFormat) ? (ext as OfficeAssetFormat) : null;
}

/** App and tool routes offered in `#/assets` -> `Open with` for a single Office asset. */
export function officeAssetRouteChoices(
  ref: AssetRef,
  hasTool: (toolId: string) => boolean = () => true,
): OfficeAssetRoute[] {
  const fmt = officeFormatOf(ref);
  if (!fmt) return [];
  if (fmt === 'docx') {
    const routes: OfficeAssetRoute[] = [];
    if (hasTool('doc-studio')) {
      routes.push({
        id: 'doc-studio',
        label: t('Edit in Doc Studio'),
        icon: icon('document'),
        hash: '#/tool/doc-studio',
      });
    }
    if (hasTool('write')) {
      routes.push({
        id: 'write',
        label: t('Open in Write'),
        icon: icon('document'),
        hash: '#/tool/write',
      });
    }
    return routes;
  }
  const routes: OfficeAssetRoute[] = [
    {
      id: 'spreadsheet',
      label: t('Open in Spreadsheet'),
      icon: icon('table'),
      hash: '#/data',
    },
  ];
  if (availableTableTools(hasTool).length > 0) {
    routes.push({
      id: 'use-in-tool',
      label: t('Use in tool…'),
      icon: icon('externalLink'),
      hash: '#/data',
    });
  }
  return routes;
}

/**
 * Open a tabular asset (`.xlsx` / `.csv` / `.tsv`) in a table or chart tool.
 * When `explicitToolId` is omitted, prompts the user to pick one of the available tools.
 */
export async function openTabularAssetInTool(
  host: HostV1,
  ref: AssetRef,
  opts: {
    toolId?: string;
    sheet?: number | string;
    hasTool?: (toolId: string) => boolean;
    isCurrent?: () => boolean;
    navigate?: (hash: string) => void;
  } = {},
): Promise<boolean> {
  const file = await readAssetFile(host, ref);
  const hasTool = opts.hasTool ?? (() => true);
  let chosenId = opts.toolId;
  if (!chosenId) {
    const tools = availableTableTools(hasTool);
    if (!tools.length) throw new Error(t('No compatible table or chart tool is available.'));
    const picked = await choiceDialog({
      title: t('Use in tool'),
      message: tRaw('Choose a tool to open “{name}” in.', { name: file.name }),
      choices: tools.map((dest, idx) => ({
        id: dest.id,
        label: dest.label,
        primary: idx === 0,
      })),
    });
    if (!picked) return false;
    chosenId = picked;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const grid = await readOfficeTableInteractive(bytes, file.name, opts.sheet);
  if (!grid) return false;
  if (opts.isCurrent && !opts.isCurrent()) return false;
  const seed = seedForTableTool(chosenId, grid);
  if (!seed) throw new Error(t('This tool does not accept tabular data.'));
  if (opts.navigate || typeof window === 'undefined') {
    setPendingToolSeed(chosenId, seed);
    (opts.navigate ?? defaultNavigate)(`#/tool/${encodeURIComponent(chosenId)}`);
  } else {
    openToolWithSeed(chosenId, seed);
  }
  return true;
}

/** Execute one of the `officeAssetRouteChoices` actions on `ref`. */
export async function executeOfficeAssetRoute(
  host: HostV1,
  ref: AssetRef,
  routeId: OfficeAssetRoute['id'],
  opts: {
    hasTool?: (toolId: string) => boolean;
    isCurrent?: () => boolean;
    navigate?: (hash: string) => void;
  } = {},
): Promise<void> {
  const isCurrent = opts.isCurrent ?? (() => true);
  const route = opts.navigate ?? defaultNavigate;
  if (routeId === 'use-in-tool') {
    await openTabularAssetInTool(host, ref, opts);
    return;
  }
  const file = await readAssetFile(host, ref);
  if (!isCurrent()) return;
  if (routeId === 'doc-studio') {
    openDocxInDocStudio(file, setPendingToolSeed, route);
    return;
  }
  if (routeId === 'write') {
    await openDocxInWrite(file, 'Assets');
    return;
  }
  if (routeId === 'spreadsheet') {
    setPendingSpreadsheetFile(file);
    route('#/data');
  }
}
