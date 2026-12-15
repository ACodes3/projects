import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Run from the workspace root after building all packages.
const root = process.cwd();
const base = 'packages/fhir-faker';
const paths = [
  'README.md',
  'packages/core/README.md',
  'packages/medmock/README.md',
  `${base}/README.md`,
  `${base}/CHANGELOG.md`,
  `${base}/docs/API.md`,
  `${base}/docs/ARCHITECTURE.md`,
  `${base}/docs/USAGE.md`,
];
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
const docs = Object.fromEntries(paths.map((path) => [path, read(path)]));
let links = 0;
for (const [path, text] of Object.entries(docs)) {
  assert.match(text, /^# .+\n/, `${path}: missing document title`);
  assert.ok(text.endsWith('\n'), `${path}: missing final newline`);
  assert.equal((text.match(/^```/gm) ?? []).length % 2, 0, `${path}: unbalanced fences`);
  assert.ok(!text.includes('\u0000'), `${path}: embedded NUL`);
  for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
    const destination = match[1];
    if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(destination)) continue;
    const target = resolve(root, dirname(path), destination.split('#')[0]);
    assert.ok(existsSync(target), `${path}: missing link target ${destination}`);
    links++;
  }
}

const api = docs[`${base}/docs/API.md`];
const runtimeSection = api.split('## Runtime exports\n')[1].split('## Type-only exports\n')[0];
const typeSection = api.split('## Type-only exports\n')[1].split('## Runtime signatures\n')[0];
const names = (section) => [...section.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((match) => match[1]);
const runtimeNames = names(runtimeSection);
const typeNames = names(typeSection);
const actual = await import(pathToFileURL(join(root, base, 'dist/index.js')).href);
assert.deepEqual(
  runtimeNames.slice().sort(),
  Object.keys(actual).sort(),
  'Runtime API inventory drift',
);

// The current public source entry point uses named and wildcard re-exports. Traverse the
// re-export barrels, and compare the documented type-only inventory with those declarations.
const visited = new Set();
const declaredTypes = new Set();
const declaredValues = new Set();
function visit(file) {
  if (visited.has(file)) return;
  visited.add(file);
  const content = readFileSync(file, 'utf8');
  for (const match of content.matchAll(/export\s+(type\s+)?\{([^}]+)\}\s+from\s+['"][^'"]+['"]/g)) {
    const destination = match[1] ? declaredTypes : declaredValues;
    for (const entry of match[2]
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)) {
      destination.add(entry.split(/\s+as\s+/).at(-1));
    }
  }
  for (const match of content.matchAll(/export\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    visit(resolve(dirname(file), match[1].replace(/\.js$/, '.ts')));
  }
}
visit(join(root, base, 'src/index.ts'));
assert.deepEqual(
  typeNames.slice().sort(),
  [...declaredTypes].sort(),
  'Type-only API inventory drift',
);
assert.deepEqual(
  runtimeNames.slice().sort(),
  [...declaredValues].sort(),
  'Source runtime inventory drift',
);

// Execute actual documented examples. Use temporary files and resolve only the documented
// local package imports. The package is private and no npm installation or network is needed.
const temporary = mkdtempSync(join(tmpdir(), 'healthkitos-fhir-docs-'));
let examples = 0;
function execute(code, suffix, name) {
  const file = join(temporary, `example-${examples}${suffix}`);
  for (const pkg of ['core', 'medmock', 'fhir-faker']) {
    const url = pathToFileURL(join(root, 'packages', pkg, 'dist/index.js')).href;
    code = code
      .replaceAll(`'@healthkitos/${pkg}'`, `'${url}'`)
      .replaceAll(`"@healthkitos/${pkg}"`, `"${url}"`)
      .replaceAll(`'./packages/${pkg}/dist/index.js'`, `'${url}'`)
      .replaceAll(`"./packages/${pkg}/dist/index.js"`, `"${url}"`);
  }
  writeFileSync(file, code, 'utf8');
  const flags = suffix === '.mts' ? ['--experimental-strip-types'] : [];
  const result = spawnSync(process.execPath, [...flags, file], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
  });
  assert.equal(result.status, 0, `${name}: ${result.error ?? result.stderr}`);
  examples++;
  return result.stdout;
}
try {
  const snippets = [
    ...docs[`${base}/README.md`].matchAll(/^```(?:typescript|ts)\n([\s\S]*?)^```/gm),
  ];
  assert.equal(snippets.length, 20, 'README example inventory changed; review documentation gate');
  for (const [index, snippet] of snippets.entries()) {
    execute(snippet[1], '.mts', `FHIR Faker README example ${index + 1}`);
  }
  const usage = docs[`${base}/docs/USAGE.md`].match(/^```js\n([\s\S]*?)^```/m);
  assert.ok(usage, 'Missing executable workflow');
  assert.match(execute(usage[1], '.mjs', 'Usage workflow'), /FHIR documentation example: PASS/);
  const quickStart = docs['README.md']
    .split('## FHIR Faker\n')[1]
    .split('## MedMock\n')[0]
    .match(/node --input-type=module -e "([^\n]+)"/);
  assert.ok(quickStart, 'Missing root FHIR quick start');
  assert.match(execute(quickStart[1], '.mjs', 'Root quick start'), /valid: true/);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

console.log(
  JSON.stringify(
    {
      documents: paths.length,
      localLinkChecks: links,
      runtimeExports: runtimeNames.length,
      typeOnlyExports: typeNames.length,
      executedExamples: examples,
      failures: 0,
      passed: true,
    },
    null,
    2,
  ),
);
console.log('FHIR documentation verification: PASS');
