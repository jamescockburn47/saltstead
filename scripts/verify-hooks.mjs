import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

// Verify all three harness hook configs parse cleanly and reference real scripts.
const claude = JSON.parse(readFileSync('.claude/settings.json', 'utf8'));
const codex = JSON.parse(readFileSync('.codex/hooks.json', 'utf8'));
const agy = JSON.parse(readFileSync('.agents/hooks.json', 'utf8'));
assert(claude.hooks?.PreToolUse?.length >= 1, '.claude/settings.json PreToolUse');
assert(codex.hooks?.PreToolUse?.length >= 1, '.codex/hooks.json PreToolUse');
assert(agy['saltstead-guards']?.PreToolUse?.length >= 1, '.agents/hooks.json PreToolUse');
assert(existsSync('scripts/hook-guard-earthdata.mjs'));
assert(existsSync('.agents/hooks/guard-generated-and-deploy.mjs'));

const runClaudeHook = (tool_input) => {
  const r = spawnSync(process.execPath, ['scripts/hook-guard-earthdata.mjs'], {
    input: JSON.stringify({ tool_input }), encoding: 'utf8',
  });
  assert.equal(r.status, 0);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : null;
};
const runAgyHook = (name, args) => {
  const r = spawnSync(process.execPath, ['.agents/hooks/guard-generated-and-deploy.mjs'], {
    input: JSON.stringify({ toolCall: { id: '1', name, args } }), encoding: 'utf8',
  });
  assert.equal(r.status, 0);
  return JSON.parse(r.stdout).decision || null;
};

for (const [label, fn] of [
  ['claude/codex', (kind, val) => runClaudeHook(kind === 'file' ? { file_path: val } : { command: val })],
  ['antigravity', (kind, val) => runAgyHook(kind === 'file' ? 'edit_file' : 'run_command',
    kind === 'file' ? { Path: val } : { CommandLine: val })],
]) {
  assert.equal(fn('file', 'src/earthdata.js'), 'deny', `${label}: deny earthdata.js edit`);
  assert.equal(fn('file', 'src/harbour-berths.js'), 'deny', `${label}: deny harbour-berths.js edit`);
  assert.equal(fn('cmd', 'echo x > src/harbour-berths.js'), 'deny', `${label}: deny redirect to harbour-berths.js`);
  assert.equal(fn('cmd', 'vercel --prod'), 'deny', `${label}: deny bare vercel`);
  assert.ok(['ask', 'force_ask'].includes(fn('cmd', 'npm run deploy')), `${label}: guard npm run deploy`);
  assert.ok(['ask', 'force_ask'].includes(fn('cmd', 'git reset --hard HEAD')), `${label}: guard destructive git`);
  assert.equal(fn('cmd', 'npm run generate:harbour'), null, `${label}: allow harbour regeneration`);
  assert.equal(fn('cmd', 'npm run verify'), null, `${label}: allow npm run verify`);
}
console.log('verify-hooks: OK — Claude, Codex and Antigravity PreToolUse guards verified for generated files, deploy and git safety.');
