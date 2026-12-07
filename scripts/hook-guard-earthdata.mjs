// PreToolUse hook (.claude/settings.json & .codex/hooks.json, matcher Edit|Write|Bash|PowerShell):
// Denies hand-edits or shell writes to generated src/earthdata.js and src/harbour-berths.js,
// denies bare `vercel` deploys, and asks before `npm run deploy` or destructive git commands.
const GENERATED = [
  { pattern: 'earthdata\\.js', label: 'src/earthdata.js', regen: 'node scripts/build-earthdata.mjs' },
  { pattern: 'harbour-berths\\.js', label: 'src/harbour-berths.js', regen: 'npm run generate:harbour' },
];
const END = '(?=$|[\\s\'";&|)])';
const cmdMatchers = (p) => [
  '>{1,2}\\s*[\'"]?[^\\s\'"|;&]*' + p + END,
  '\\bsed\\b[^|;&]*\\s-i\\S*[^|;&]*' + p + END,
  '\\bperl\\b[^|;&]*\\s-i\\S*[^|;&]*' + p + END,
  '\\b(tee|truncate|sponge|shred)\\b[^|;&]*' + p + END,
  '\\b(mv|cp)\\b\\s+(-\\S+\\s+)*\\S+\\s+[^\\s;&|]*' + p + END,
  '\\brm\\b[^|;&]*' + p + END,
  '\\b(set-content|out-file|add-content|copy-item|move-item|remove-item)\\b[^|;&]*' + p + END,
].map((s) => new RegExp(s, 'i'));
const RULES = GENERATED.map((g) => ({ ...g, fileRe: new RegExp('[\\\\/]' + g.pattern + '$', 'i'), cmdRes: cmdMatchers(g.pattern) }));
const BARE_VERCEL_RE = /(?:^|[;&|]\s*)(?:npx\s+)?vercel(?:\s|$)/i;
const DEPLOY_RE = /\b(?:npm\s+run\s+deploy|scripts[\\/]deploy\.mjs)\b/i;
const DESTRUCTIVE_GIT_RE = /\bgit\b[^;&|]*(?:\breset\s+--hard\b|\bclean\s+-[a-z]*f|\bpush\b[^;&|]*(?:--force(?:-with-lease)?|\s-f(?:\s|$))|\bcheckout\s+--\s)/i;

const emit = (decision, reason) => console.log(JSON.stringify({
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
}));

let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(raw).tool_input || {}; } catch {}
  const filePath = String(input.file_path || '');
  const cmd = String(input.command || '');
  for (const r of RULES) {
    if ((filePath && r.fileRe.test(filePath)) || (cmd && r.cmdRes.some((rx) => rx.test(cmd)))) {
      emit('deny', `${r.label} is generated. Edit its builder and regenerate via \`${r.regen}\`; never the output.`);
      return;
    }
  }
  if (cmd && BARE_VERCEL_RE.test(cmd)) {
    emit('deny', 'Do not run bare `vercel` in Saltstead; use `npm run deploy` after passing `npm run verify` with user approval.');
    return;
  }
  if (cmd && DEPLOY_RE.test(cmd)) {
    emit('ask', 'Deployment to www.saltstead.app requires explicit user approval.');
    return;
  }
  if (cmd && DESTRUCTIVE_GIT_RE.test(cmd)) {
    emit('ask', 'Destructive git command requires explicit user confirmation.');
  }
});
