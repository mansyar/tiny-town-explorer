import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Asserts the production build stays inside its size budgets: total `dist`
 * size, plus the service-worker precache (entry count and KiB).
 *
 * Budgets were initialized from a measured `pnpm build` of `main` (src
 * unchanged on this branch): dist 4,271.17 KiB, precache 49 entries /
 * 4,252.93 KiB of distinct files. Each budget sits at most ~10% above its
 * measured value; tighten them whenever a build comes in well under.
 *
 * Usage: `pnpm build && pnpm check:budgets`
 */

const DIST_TOTAL_BUDGET_KIB = 4600;
const PRECACHE_ENTRIES_BUDGET = 53;
const PRECACHE_KIB_BUDGET = 4600;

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
 * Reads the precache manifest out of the generated service worker
 * (`precacheAndRoute([{url, revision}, ...])` in `dist/sw.js`).
 *
 * The entry count is taken as generated, matching the PWA plugin's own
 * report. Sizes are summed over distinct URLs: the manifest generated
 * today lists the three PWA icons twice, and a duplicate entry must not
 * double-count bytes that are cached once.
 */
function readPrecache(failures) {
  const swPath = join(DIST_DIR, 'sw.js');
  if (!existsSync(swPath)) {
    failures.push(
      'precache manifest not found: dist/sw.js is missing — run `pnpm build` first',
    );
    return undefined;
  }
  const source = readFileSync(swPath, 'utf8');
  const marker = 'precacheAndRoute([';
  const manifestStart = source.indexOf(marker) + marker.length;
  // The generated call is `precacheAndRoute([...], {})` — the manifest
  // array ends at the first `],` after the marker.
  const manifestEnd = source.indexOf('],', manifestStart);
  if (manifestStart < marker.length || manifestEnd === -1) {
    failures.push(
      'precache manifest not found: no precacheAndRoute([...]) in dist/sw.js',
    );
    return undefined;
  }
  const manifest = source.slice(manifestStart, manifestEnd);
  const urls = [...manifest.matchAll(/\{url:"([^"]+)",revision:(?:"[^"]*"|null)\}/g)].map(
    (match) => match[1],
  );
  if (urls.length === 0) {
    failures.push('precache manifest is empty: no entries parsed from dist/sw.js');
    return undefined;
  }
  let bytes = 0;
  for (const url of new Set(urls)) {
    const file = join(DIST_DIR, url.replace(/^\/+/, ''));
    if (!existsSync(file)) {
      failures.push(`precache entry "${url}" has no file under dist/`);
    } else {
      bytes += statSync(file).size;
    }
  }
  return { entries: urls.length, bytes };
}

function main() {
  if (!existsSync(DIST_DIR)) {
    process.stderr.write('check-budgets: dist/ not found — run `pnpm build` first.\n');
    process.exitCode = 1;
    return;
  }

  const failures = [];
  const distBytes = directorySize(DIST_DIR);
  process.stdout.write(
    `dist-total: ${formatKiB(distBytes)} (${distBytes} bytes) — budget ${DIST_TOTAL_BUDGET_KIB} KiB\n`,
  );
  if (distBytes > DIST_TOTAL_BUDGET_KIB * 1024) {
    failures.push(
      `dist-total budget exceeded: actual ${formatKiB(distBytes)} > budget ` +
        `${DIST_TOTAL_BUDGET_KIB} KiB`,
    );
  }

  const precache = readPrecache(failures);
  if (precache !== undefined) {
    process.stdout.write(
      `precache-entries: ${precache.entries} — budget ${PRECACHE_ENTRIES_BUDGET}\n` +
        `precache-size: ${formatKiB(precache.bytes)} — budget ${PRECACHE_KIB_BUDGET} KiB\n`,
    );
    if (precache.entries > PRECACHE_ENTRIES_BUDGET) {
      failures.push(
        `precache-entries budget exceeded: actual ${precache.entries} > budget ` +
          `${PRECACHE_ENTRIES_BUDGET}`,
      );
    }
    if (precache.bytes > PRECACHE_KIB_BUDGET * 1024) {
      failures.push(
        `precache-size budget exceeded: actual ${formatKiB(precache.bytes)} > budget ` +
          `${PRECACHE_KIB_BUDGET} KiB`,
      );
    }
  }

  if (failures.length > 0) {
    for (const failure of failures) {
      process.stderr.write(`check-budgets: ${failure}\n`);
    }
    process.exitCode = 1;
    return;
  }
  process.stdout.write('check-budgets: all budgets OK\n');
}

main();
