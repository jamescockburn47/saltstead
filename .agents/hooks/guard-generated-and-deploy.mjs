// Antigravity PreToolUse hook (.agents/hooks.json):
// 1. Denies direct hand-edits or shell writes to generated files:
//    - src/earthdata.js (regenerate via `node scripts/build-earthdata.mjs`)
//    - src/harbour-berths.js (regenerate via `npm run generate:harbour`)
// 2. Denies bare `vercel` deploys (must use `npm run deploy`).
// 3. Forces explicit user approval (`force_ask`) before `npm run deploy`,
//    `scripts/deploy.mjs`, or destructive git commands (`reset --hard`,
//    `clean -f`, `push --force`, `checkout --`).

const GENERATED = [
  {
    pattern: 'earthdata\\.js',
    label: 'src/earthdata.js',
    regen: 'node scripts/build-earthdata.mjs',
  },
  {
    pattern: 'harbour-berths\\.js',
    label: 'src/harbour-berths.js',
    regen: 'npm run generate:harbour',
  },
];

const END = '(?=$|[\\s\'";&|)])';

function buildCmdMatchers(filePattern) {
  return [
    '>{1,2}\\s*[\'"]?[^\\s\'"|;&]*' + filePattern + END,
    '\\bsed\\b[^|;&]*\\s-i\\S*[^|;&]*' + filePattern + END,
    '\\bperl\\b[^|;&]*\\s-i\\S*[^|;&]*' + filePattern + END,
    '\\b(tee|truncate|sponge|shred)\\b[^|;&]*' + filePattern + END,
    '\\b(mv|cp)\\b\\s+(-\\S+\\s+)*\\S+\\s+[^\\s;&|]*' + filePattern + END,
    '\\brm\\b[^|;&]*' + filePattern + END,
    '\\b(set-content|out-file|add-content|copy-item|move-item|remove-item)\\b[^|;&]*' + filePattern + END,
  ].map((s) => new RegExp(s, 'i'));
}

const GUARDED_RULES = GENERATED.map((entry) => ({
  ...entry,
  fileRe: new RegExp('[\\\\/]' + entry.pattern + '$', 'i'),
  cmdRes: buildCmdMatchers(entry.pattern),
}));

const BARE_VERCEL_RE = /(?:^|[;&|]\s*)(?:npx\s+)?vercel(?:\s|$)/i;
const DEPLOY_RE = /\b(?:npm\s+run\s+deploy|scripts[\\/]deploy\.mjs)\b/i;
const DESTRUCTIVE_GIT_RE = /\bgit\b[^;&|]*(?:\breset\s+--hard\b|\bclean\s+-[a-z]*f|\bpush\b[^;&|]*(?:--force(?:-with-lease)?|\s-f(?:\s|$))|\bcheckout\s+--\s)/i;

let raw = '';
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  let payload = {};
  try { payload = JSON.parse(raw); } catch {}

  const toolCall = payload.toolCall || {};
  const args = toolCall.args || {};
  const filePath = String(args.Path || args.file_path || '');
  const command = String(args.CommandLine || args.command || '');

  for (const rule of GUARDED_RULES) {
    const fileHit = filePath && rule.fileRe.test(filePath);
    const cmdHit = command && rule.cmdRes.some((re) => re.test(command));
    if (fileHit || cmdHit) {
      process.stdout.write(JSON.stringify({
        decision: 'deny',
        reason: `${rule.label} is generated. Edit its builder and regenerate via \`${rule.regen}\`; never hand-edit or overwrite the generated output.`,
      }));
      return;
    }
  }

  if (command && BARE_VERCEL_RE.test(command)) {
    process.stdout.write(JSON.stringify({
      decision: 'deny',
      reason: 'Do not run bare `vercel` in Saltstead. Production deploys must go through `npm run deploy` after passing `npm run verify` and receiving explicit user approval.',
    }));
    return;
  }

  if (command && DEPLOY_RE.test(command)) {
    process.stdout.write(JSON.stringify({
      decision: 'force_ask',
      reason: 'Deployment to www.saltstead.app requires explicit user approval and is never implicit in a review or update loop.',
    }));
    return;
  }

  if (command && DESTRUCTIVE_GIT_RE.test(command)) {
    process.stdout.write(JSON.stringify({
      decision: 'force_ask',
      reason: 'Destructive git operation detected. Saltstead often carries uncommitted local work on main; confirm explicitly before discarding or force-pushing.',
    }));
    return;
  }

  process.stdout.write('{}');
});
