// PORT-61: the Node line (ADR-001, ADR-005: Node 24 LTS) and the Playwright version must agree everywhere,
// so a Dependabot bump of one side alone fails `npm run lint` (and so CI) instead of breaking the build or e2e later.
import { readFileSync } from 'node:fs';

const NODE_LINE = '24';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const lock = JSON.parse(read('package-lock.json')).packages;
const pkg = JSON.parse(read('package.json')).devDependencies;
const lockVersion = (name) => lock[`node_modules/${name}`]?.version;
const major = (v) => String(v).replace(/^[^\d]*/, '').split('.')[0];
const first = (text, re) => re.exec(text)?.[1];

const errors = [];
const expectEqual = (what, actual, expected) => {
  if (actual !== expected) errors.push(`${what}: expected ${expected}, found ${actual}`);
};

expectEqual('.nvmrc', read('.nvmrc').trim(), NODE_LINE);
expectEqual('Dockerfile NODE_IMAGE major', first(read('Dockerfile'), /^ARG NODE_IMAGE=node:(\d+)\./m), NODE_LINE);
expectEqual('compose.yaml node image major', first(read('compose.yaml'), /image:\s+node:(\d+)\./), NODE_LINE);
expectEqual('@types/node (package.json) major', major(pkg['@types/node']), NODE_LINE);
expectEqual('@types/node (lockfile) major', major(lockVersion('@types/node')), NODE_LINE);
for (const m of read('.github/workflows/ci.yml').matchAll(/^\s+node-version:\s*(\S+)/gm)) {
  expectEqual('ci.yml node-version', m[1], NODE_LINE);
}

const image = first(read('compose.test.yaml'), /image:\s+mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-noble/);
const playwright = lockVersion('@playwright/test');
expectEqual('Playwright image tag vs locked @playwright/test', image, playwright);
expectEqual('locked playwright-core vs @playwright/test', lockVersion('playwright-core'), playwright);

if (errors.length) {
  console.error(`check-versions: ${errors.length} mismatch(es)\n - ${errors.join('\n - ')}`);
  process.exit(1);
}
console.log(`check-versions: OK (Node ${NODE_LINE}, Playwright ${playwright})`);
