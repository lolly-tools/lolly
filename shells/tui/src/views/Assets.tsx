// SPDX-License-Identifier: MPL-2.0
/**
 * Assets - browse the SAME on-disk asset registry the web Assets view shows
 * (catalog/assets/index.json). A searchable, windowed list with a live detail line;
 * keyboard-first (j/k move, / search, 1–4 switch section). Favourite (f) and hide (d)
 * assets - persisted on the profile like the web Assets view; favourites sort to the top and
 * lead the asset picker, hidden assets drop out of the picker. To USE an asset, open a
 * tool and press ⏎ on an `asset` input - the picker there reads this same catalog.
 * `o` opens a folder on this computer in the same list, with the facts
 * `lolly assets <folder>` prints; `s` steps its sort.
 */
import { useEffect, useMemo, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import TextInput from 'ink-text-input';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { LIBRARY_SORTS, readLibraryFolder, sortLibrary, type LibraryEntry, type LibrarySort } from '@lolly-tools/node-shell/library-folder';
import { loadAssets } from '../catalog.ts';
import type { AssetRow } from '../catalog.ts';
import { getProfile, setProfile } from '../store.ts';
import { filterAssets, assetEmoji, assetDetail, libraryRow } from '../lib/asset-list.ts';
import { expandHome, resolveAssetRef } from '../lib/asset-ref.ts';
import { loadFavourites, loadHidden, withFavouriteToggled, withHiddenToggled, sortFavouritesFirst } from '../lib/asset-favourites.ts';
import type { NavTarget } from '../nav.ts';
import { useTermSize } from '../hooks.ts';
import { theme } from '../theme.ts';
import { Tabs } from '../components/Tabs.tsx';
import { Footer } from '../components/Footer.tsx';

export function Assets({ onNav, onQuit, onOpenTool }: { onNav: (t: NavTarget) => void; onQuit: () => void; onOpenTool?: (toolId: string, query: string, values?: Record<string, unknown>) => void }) {
  const { cols, rows } = useTermSize();
  const [assets, setAssets] = useState<AssetRow[] | null>(null);
  const [profile, setProf] = useState<Record<string, unknown>>({});
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [sel, setSel] = useState(0);
  const [folder, setFolder] = useState<{ root: string; files: LibraryEntry[] } | null>(null);
  const [sort, setSort] = useState<LibrarySort>('name');
  const [asking, setAsking] = useState(false);
  const [path, setPath] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => { void loadAssets().then(setAssets).catch(() => setAssets([])); }, []);
  useEffect(() => { void getProfile().then(setProf); }, []);

  const favs = useMemo(() => loadFavourites(profile), [profile]);
  const hidden = useMemo(() => loadHidden(profile), [profile]);

  // Filter by search, then float favourites to the top. Hidden assets stay visible here
  // (marked) so they can be un-hidden - only the picker drops them.
  const filtered = useMemo(() => {
    if (folder) return filterAssets(sortLibrary(folder.files, sort).map(libraryRow), query);
    return assets ? sortFavouritesFirst(filterAssets(assets, query), favs) : [];
  }, [assets, query, favs, folder, sort]);
  const clamped = Math.min(Math.max(sel, 0), Math.max(0, filtered.length - 1));

  // Windowed edge-scroll so the list never reflows (fixed-height body).
  const listH = Math.max(3, rows - 8);
  const [scroll, setScroll] = useState(0);
  useEffect(() => {
    setScroll(s => {
      let n = s;
      if (clamped < n) n = clamped;
      else if (clamped >= n + listH) n = clamped - listH + 1;
      return Math.min(Math.max(0, n), Math.max(0, filtered.length - listH));
    });
  }, [clamped, listH, filtered.length]);
  const folderId = useMemo(() => new Map(folder?.files.map(file => [file.path, file.id])), [folder]);
  const windowed = filtered.slice(scroll, scroll + listH);
  const current = filtered[clamped];

  // The export tool places pictures, so a folder's fonts and 3D files have no `e`.
  const canExport = !folder || current?.type === 'raster' || current?.type === 'vector';

  // Persist a profile change (favourite/hide toggle) - update the view immediately, write in the background.
  function persist(next: Record<string, unknown>): void { setProf(next); void setProfile(next); }

  async function openFolder(value: string): Promise<void> {
    setAsking(false);
    if (!value.trim()) return;
    const root = resolve(expandHome(value.trim()));
    if (!(await stat(root).catch(() => null))?.isDirectory()) { setNote(`${root} is not a folder.`); return; }
    setNote('Reading the folder…');
    try {
      setFolder({ root, files: await readLibraryFolder(root) });
      setQuery(''); setSel(0); setNote('');
    } catch (error) { setNote((error as Error).message); }
  }

  useInput((input, key) => {
    if (asking) { if (key.escape) setAsking(false); return; }
    if (searching) { if (key.escape) setSearching(false); return; }
    if (note) setNote('');
    if (input === '1') return onNav('tools');
    if (input === '2') return onNav('projects');
    if (input === '3') return onNav('profile');
    if (input === '5') return onNav('system');
    if (input === 'q') return onQuit();
    if (input === '/') { setSearching(true); return; }
    if (input === 'o') { setPath(''); setNote(''); setAsking(true); return; }
    if (folder) {
      if (key.escape) { setFolder(null); setQuery(''); setSel(0); return; }
      if (input === 's') { setSort(by => LIBRARY_SORTS[(LIBRARY_SORTS.indexOf(by) + 1) % LIBRARY_SORTS.length]!); setSel(0); return; }
    }
    if (!folder && input === 'f' && current) { persist(withFavouriteToggled(profile, current.id)); return; }
    if (!folder && input === 'd' && current) { persist(withHiddenToggled(profile, current.id)); return; }
    // e → render THIS asset to any format: open the asset-export tool seeded with it.
    if (input === 'e' && current && canExport && onOpenTool) {
      if (folder) {
        void resolveAssetRef(current.id, { assets: { get: async () => null } })
          .then(src => onOpenTool('asset-export', '', { src }), (error: Error) => setNote(error.message));
        return;
      }
      onOpenTool('asset-export', 'src=' + encodeURIComponent(current.id));
      return;
    }
    setSel(s => {
      let n = Math.min(Math.max(s, 0), Math.max(0, filtered.length - 1));
      if (key.downArrow || input === 'j') n += 1;
      else if (key.upArrow || input === 'k') n -= 1;
      else if (input === 'g') n = 0;
      else if (input === 'G') n = filtered.length - 1;
      return Math.min(Math.max(0, n), Math.max(0, filtered.length - 1));
    });
  });

  const total = folder?.files.length ?? assets?.length ?? 0;
  const favCount = favs.size, hidCount = hidden.size;

  return (
    <Box flexDirection="column" width={cols} height={rows}>
      <Box justifyContent="space-between">
        <Tabs active="catalog" />
        <Box paddingX={1}>
          <Text color={theme.dim}>
            {filtered.length} {folder ? 'file' : 'asset'}{filtered.length === 1 ? '' : 's'}
            {total !== filtered.length ? ` / ${total}` : ''}
            {folder ? `  ·  by ${sort}` : ''}
            {!folder && favCount ? `  ·  ★${favCount}` : ''}{!folder && hidCount ? `  ·  ${hidCount} hidden` : ''}
          </Text>
        </Box>
      </Box>

      <Box paddingX={1}>
        {asking
          ? (<><Text color={theme.accentName}>Folder: </Text><TextInput value={path} onChange={setPath} onSubmit={value => { void openFolder(value); }} /></>)
          : note ? <Text wrap="truncate-middle">{note}</Text>
          : searching
          ? (<><Text color={theme.accentName}>Search: </Text><TextInput value={query} onChange={setQuery} onSubmit={() => { setSearching(false); setSel(0); }} /></>)
          : (<Text color={theme.dim}>{query ? `Filter: ${query}  (/ to change)` : folder?.root ?? 'Press / to search  ·  f favourite · d hide'}</Text>)}
      </Box>

      <Box flexDirection="column" paddingX={1} flexGrow={1} overflow="hidden">
        {assets === null && !folder
          ? <Text color={theme.dim}>Loading catalog…</Text>
          : filtered.length === 0
            ? <Text color={theme.dim}>{folder && !query ? 'No files Lolly can use here.' : `Nothing matches “${query}”.`}</Text>
            : windowed.map((a, i) => {
                const active = scroll + i === clamped;
                const isFav = favs.has(a.id), isHid = hidden.has(a.id);
                return (
                  <Text key={a.id} wrap="truncate-end" color={active ? theme.accentName : isHid ? theme.dim : undefined}>
                    {active ? '▸ ' : '  '}{isFav ? '★ ' : '  '}{assetEmoji(a.type)} {folder ? folderId.get(a.id) ?? a.name : a.id}
                    <Text color={theme.dim}>{'   ' + (isHid ? '(hidden) ' : '') + (folder ? a.description ?? '' : a.name)}</Text>
                  </Text>
                );
              })}
      </Box>

      {current
        ? (
          <Box paddingX={1} flexDirection="column" flexShrink={0}>
            <Text color={theme.dim} wrap="truncate-end">{folder ? current.id : assetDetail(current)}</Text>
          </Box>
        )
        : null}

      <Footer
        note={current && !folder ? `${favs.has(current.id) ? '★ favourite' : 'f: favourite'} · ${hidden.has(current.id) ? 'd: un-hide' : 'd: hide'} · “${current.id}”` : undefined}
        shortcuts={[
          { key: 'j/k', label: 'move' },
          { key: '/', label: 'search' },
          ...(onOpenTool && canExport ? [{ key: 'e', label: 'export' }] : []),
          { key: 'o', label: 'open folder' },
          ...(folder ? [{ key: 's', label: 'sort' }, { key: 'esc', label: 'catalog' }] : [{ key: 'f', label: 'favourite' }, { key: 'd', label: 'hide' }]),
          { key: '1/2/3', label: 'tools/proj/profile' },
          { key: 'q', label: 'quit' },
        ]}
      />
    </Box>
  );
}
