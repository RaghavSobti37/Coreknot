#!/usr/bin/env node
/**
 * CoreKnot check — one command for every gate that must pass before code reaches `main`.
 * Same steps CI runs (.github/workflows/ci.yml), grouped as Security / Backend / Frontend & design.
 *
 *   npm run check            # everything (≈ what CI does)
 *   npm run check -- --quick # skip the full test suites; runs the targeted security tests only
 *   npm run check -- --only=security,backend
 *
 * Exits non-zero if any step fails, and prints a summary table.
 */
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** Security-critical test files — always run, even with --quick. */
const SECURITY_TESTS = [
  'tests/shows.integration.test.js',
  'tests/newUserLoginFixes.test.js',
  'tests/adminCreateUserClerkWarnings.test.js',
  'tests/tenantIsolation.integration.test.js',
  'tests/rejectClientTenantSpoof.test.js',
  'tests/bypassTenantPolicy.test.js',
];

const STEPS = [
  // --- Security
  { group: 'security', name: 'No secrets / PII files committed', cmd: ['node', 'scripts/checkCommittedExposure.js'] },
  { group: 'security', name: 'Secrets pattern audit', cmd: [npm, 'run', 'audit:secrets'] },
  { group: 'security', name: 'Dependency audit (server, critical)', cmd: [npm, 'audit', '--workspace=coreknot-server', '--audit-level=critical'] },
  { group: 'security', name: 'Dependency audit (client, critical)', cmd: [npm, 'audit', '--workspace=CoreKnot-client', '--audit-level=critical'] },
  { group: 'security', name: 'Tenant-bypass static suite', cmd: ['node', 'Taskmaster/server/scripts/runQaSuite3Static.js'] },
  { group: 'security', name: 'Locked brand zones untouched', cmd: ['node', 'scripts/check-locked-zones.mjs', 'origin/main'] },
  {
    group: 'security',
    name: 'Auth, tenant isolation & Shows security tests',
    cmd: [npm, 'test', '--workspace=coreknot-server', '--', ...SECURITY_TESTS],
    env: { NODE_ENV: 'test' },
  },
  // --- Backend
  { group: 'backend', name: 'OpenAPI version drift', cmd: ['node', 'scripts/generate-openapi.mjs', '--check'] },
  {
    group: 'backend',
    name: 'Server test suite (Jest + coverage)',
    cmd: [npm, 'test', '--workspace=coreknot-server', '--', '--coverage'],
    env: { NODE_ENV: 'test', NODE_OPTIONS: '--experimental-vm-modules --max-old-space-size=6144' },
    slow: true,
  },
  // --- Frontend & design
  { group: 'frontend', name: 'Lint (client)', cmd: [npm, 'run', 'lint', '--workspace=CoreKnot-client', '--', '--quiet'] },
  {
    group: 'frontend',
    name: 'Client unit tests',
    cmd: [npm, 'test', '--workspace=CoreKnot-client'],
    // Node 25+ ships a global localStorage that hides jsdom's; turn it off so tests behave like CI (Node 22).
    env: Number(process.versions.node.split('.')[0]) >= 25 ? { NODE_OPTIONS: '--no-experimental-webstorage' } : {},
    slow: true,
  },
  { group: 'frontend', name: 'Production build', cmd: [npm, 'run', 'build', '--workspace=CoreKnot-client'] },
  { group: 'frontend', name: 'Generated docs in sync', cmd: [npm, 'run', 'docs:check'] },
];

const selected = STEPS.filter((s) => (!only || only.has(s.group)) && !(quick && s.slow));
const results = [];

for (const step of selected) {
  const started = Date.now();
  process.stdout.write(`\n▶ [${step.group}] ${step.name}\n`);
  // Windows needs a shell to run npm.cmd; pass one pre-joined command string (all args are our own constants).
  const isWin = process.platform === 'win32';
  const [bin, ...rest] = step.cmd;
  const res = spawnSync(isWin ? step.cmd.join(' ') : bin, isWin ? [] : rest, {
    stdio: 'inherit',
    shell: isWin,
    env: { ...process.env, HUSKY: '0', ...(step.env || {}) },
  });
  const ok = res.status === 0;
  results.push({ ...step, ok, secs: Math.round((Date.now() - started) / 1000) });
  process.stdout.write(`${ok ? '✓' : '✗'} ${step.name} (${results.at(-1).secs}s)\n`);
}

console.log('\nCoreKnot check summary');
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.group.padEnd(8)}  ${r.name}  (${r.secs}s)`);
const failed = results.filter((r) => !r.ok);
if (quick) console.log('\n(--quick: full test suites skipped — CI still runs them)');
if (failed.length) {
  console.error(`\n${failed.length} check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} checks passed.`);
