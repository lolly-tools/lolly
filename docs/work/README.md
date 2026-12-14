# Lolly Work documentation source

The complete documentation lives at <https://lolly.tools/info>, and every Lolly and Lolly Work deployment that serves the web build hosts the same signed documentation set at `/info/`. This directory is the canonical source for Lolly Work guides. Edit these files and their entries in [../manifest.json](../manifest.json), then run `node scripts/sync-docs-navigation.ts` in the Lolly repository.

Write a Lolly Work version as `%work{version}` and the Helm chart version as `%work{chart}`, in prose and in commands alike. Both read `workImport` in [../manifest.json](../manifest.json), which records the Lolly Work commit, release version and Helm chart version these guides describe; update `workImport` when a Lolly Work release ships. `docs/build.ts` expands each token across every locale and refuses an unknown token.

Imported Lolly Work prose, marks and screenshot credentials retain MPL-2.0 and any third-party notices. [LICENSE](LICENSE) retains the original terms. Screenshot capture and signing live in the Lolly Work repository; use `LW_DOCS_OUTPUT_ROOT` to write new captures into `docs/shots/work/`, then review and commit the signed files here without rewriting existing signed SVG bytes.
