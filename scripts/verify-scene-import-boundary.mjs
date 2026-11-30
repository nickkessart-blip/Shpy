import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const sceneRoot = fileURLToPath(new URL('../src/game/scenes/', import.meta.url));
const violations = [];
const configImportPattern = /(?:from\s*|import\s*\(\s*)['"][^'"]*\/app\/GameConfig(?:\.ts)?['"]/m;

async function inspectDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      await inspectDirectory(absolutePath);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const source = await (await import('node:fs/promises')).readFile(absolutePath, 'utf8');
    if (configImportPattern.test(source)) {
      violations.push(relative(sceneRoot, absolutePath).split('\\\\').join('/'));
    }
  }
}

await inspectDirectory(sceneRoot);
if (violations.length > 0) {
  console.error('Scene modules must not import GameConfig (it registers scenes and would create an ESM cycle):');
  for (const path of violations) console.error(' - ' + path);
  process.exitCode = 1;
} else {
  console.log('Scene/config import boundary verified.');
}
