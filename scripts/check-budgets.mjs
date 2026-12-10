import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Reports the production build's sizes: total `dist` size, plus the
 * service-worker precache (entry count and KiB).
 *
 * REPORT-ONLY (owner directive, 2026-12-10 — Fidelity First): budgets are
 * reports, not gates. This script always exits 0 and never fails CI;
 * optimization is deferred. Reference figures from the measured `main`
 * build (@888d961): dist 4,271.17 KiB, precache 49 entries / 4,252.93 KiB
 * of distinct files.
 *
 * Usage: `pnpm build && pnpm check:budgets`
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST_DIR = join(ROOT, 'dist');

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(2)} KiB`;
}

/** Sum of every file size under a directory, recursively. */
function directorySize(directory) {
  let total = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      total += directorySize(entryPath);
    } else if (entry.isFile()) {
      total += statSync(entryPath).size;
    }
  }
  return total;
}

/**
 * Reads the precache entries out of the generated service worker
 * (`precacheAndRoute([{url, revision}, ...])` in `dist/sw.js`).
 *
 * The entry count is taken as generated, matching the PWA plugin's own
 * report. Sizes are summed over distinct URLs: the manifest generated
 * today lists the three PWA icons twice, and a duplicate entry must not
 * double-count bytes that are cached once.
 */
function readPrecache() {
  const swPath = join(DIST_DIR, 'sw.js');
  if (!existsSync(swPath)) {
    process.stdout.write('precache: dist/sw.js not found — nothing to report\n');
    return undefined;
  }
  const source = readFileSync(swPath, 'utf8');
  const marker = 'precacheAndRoute([';
  const manifestStart = source.indexOf(marker) + marker.length;
  // The generated call is `precacheAndRoute([...], {})` — the manifest
  // array ends at the first `],` after the marker.
  const manifestEnd = source.indexOf('],', manifestStart);
  if (manifestStart < marker.length || manifestEnd === -1) {
    process.stdout.write('precache: no precacheAndRoute([...]) found in dist/sw.js\n');
    return undefined;
  }
  const manifest = source.slice(manifestStart, manifestEnd);
  const urls = [...manifest.matchAll(/\{url:"([^"]+)",revision:(?:"[^"]*"|null)\}/g)].map(
    (match) => match[1],
  );
  let bytes = 0;
  for (const url of new Set(urls)) {
    const file = join(DIST_DIR, url.replace(/^\/+/, ''));
    if (existsSync(file)) {
      bytes += statSync(file).size;
    }
  }
  return { entries: urls.length, bytes };
}

function main() {
  // Report-only: every path exits 0. Missing output is reported, not gated.
  if (!existsSync(DIST_DIR)) {
    process.stdout.write(
      'check-budgets: dist/ not found — run `pnpm build` first (report only)\n',
    );
    return;
  }

  const distBytes = directorySize(DIST_DIR);
  process.stdout.write(`dist-total: ${formatKiB(distBytes)} (${distBytes} bytes)\n`);

  const precache = readPrecache();
  if (precache !== undefined) {
    process.stdout.write(
      `precache-entries: ${precache.entries}\n` +
        `precache-size: ${formatKiB(precache.bytes)}\n`,
    );
  }

  process.stdout.write('check-budgets: report only (not a gate)\n');
}

main();
