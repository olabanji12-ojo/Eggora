import { buildSync } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const tempDir = mkdtempSync(join(tmpdir(), 'eggora-test-'));
const outFile = join(tempDir, 'eggoraStore.test.mjs');

try {
  buildSync({
    entryPoints: ['tests/eggoraStore.test.ts'],
    outfile: outFile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    loader: {
      '.png': 'dataurl',
    },
  });

  const result = spawnSync(process.execPath, ['--test', outFile], {
    stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
