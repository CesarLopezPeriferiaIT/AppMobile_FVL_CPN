/**
 * Builds src/design-system/tokens/tokens.generated.ts from tokens.json (W3C DTCG).
 * Resolves {alias} references, drops $-metadata and emits a typed `as const` object
 * formatted with the project's Prettier config.
 * Usage: node scripts/build-tokens.mjs [--check]
 *   --check  exits with code 1 when the generated file is out of date (for CI).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'src/design-system/tokens/tokens.json');
const target = join(root, 'src/design-system/tokens/tokens.generated.ts');

const tree = JSON.parse(readFileSync(source, 'utf8'));

const lookup = (path) => {
  const node = path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), tree);
  if (node === undefined) throw new Error(`Alias sin destino: {${path}}`);
  return node;
};

const resolve = (value, trail = []) => {
  if (typeof value === 'string') {
    const alias = /^\{([^}]+)\}$/.exec(value);
    if (!alias) return value;
    if (trail.includes(alias[1]))
      throw new Error(`Alias circular: ${[...trail, alias[1]].join(' -> ')}`);
    const node = lookup(alias[1]);
    const raw = node && typeof node === 'object' && '$value' in node ? node.$value : node;
    return resolve(raw, [...trail, alias[1]]);
  }
  if (Array.isArray(value)) return value.map((item) => resolve(item, trail));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, trail)]));
  }
  return value;
};

const strip = (node) => {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    if ('$value' in node) return resolve(node.$value);
    return Object.fromEntries(
      Object.entries(node)
        .filter(([key]) => !key.startsWith('$'))
        .map(([key, value]) => [key, strip(value)]),
    );
  }
  return node;
};

const raw = `/**
 * GENERADO por scripts/build-tokens.mjs a partir de tokens.json. NO editar a mano:
 * cambie tokens.json y ejecute npm run tokens:build.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export const tokens = ${JSON.stringify(strip(tree), null, 2)} as const;

export type Tokens = typeof tokens;
`;

const output = await prettier.format(raw, {
  ...(await prettier.resolveConfig(target)),
  filepath: target,
});

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch {
    current = '';
  }
  if (current.replace(/\r\n/g, '\n') !== output) {
    process.stderr.write(
      'tokens.generated.ts está desactualizado. Ejecute npm run tokens:build.\n',
    );
    process.exit(1);
  }
  process.stdout.write('tokens.generated.ts está al día.\n');
} else {
  writeFileSync(target, output);
  process.stdout.write(`Generado ${target}\n`);
}
