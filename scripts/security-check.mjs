import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.html',
  '.css',
  '.yml',
  '.yaml',
  '.md',
]);

const SECRET_PATTERNS = [
  { name: 'OpenAI/Anthropic-style key', re: /\bsk-[A-Za-z0-9_-]{24,}\b/g },
  { name: 'GitHub PAT', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g },
  { name: 'GitHub fine-grained PAT', re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private key block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g },
  { name: 'Slack token', re: /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/g },
  { name: 'Stripe live/restricted key', re: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/g },
  { name: 'JWT token', re: /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b/g },
  { name: 'Hardcoded Bearer token', re: /\bBearer\s+[A-Za-z0-9._~+/=-]{24,}\b/g },
];

const DANGEROUS_SINK_PATTERNS = [
  { name: 'eval()', re: /\beval\s*\(/ },
  { name: 'new Function', re: /\bnew\s+Function\s*\(/ },
  { name: 'dangerouslySetInnerHTML', re: /\bdangerouslySetInnerHTML\b/ },
  { name: 'innerHTML', re: /\.innerHTML\b/ },
  { name: 'outerHTML', re: /\.outerHTML\b/ },
  { name: 'insertAdjacentHTML', re: /\.insertAdjacentHTML\b/ },
  { name: 'document.write', re: /\bdocument\.write\s*\(/ },
  { name: 'onMessageExternal', re: /\bonMessageExternal\b/ },
  { name: 'externally_connectable', re: /\bexternally_connectable\b/ },
];

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.playwright-cli') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

// 1. Secret scan across source, scripts, workflows, docs, and built outputs
const scanTargets = [
  ...walkFiles(path.join(ROOT, 'src')),
  ...walkFiles(path.join(ROOT, 'scripts')),
  ...walkFiles(path.join(ROOT, 'public')),
  ...walkFiles(path.join(ROOT, '.github')),
  ...walkFiles(path.join(ROOT, 'docs')),
  ...walkFiles(path.join(ROOT, 'dist')),
  ...walkFiles(path.join(ROOT, 'extension')),
  ...['manifest.json', 'package.json', 'vite.config.ts', 'index.html', 'popup.html', 'offscreen.html', '.env.example', 'README.md', 'README.en.md']
    .map((f) => path.join(ROOT, f))
    .filter((f) => fs.existsSync(f)),
];

for (const file of scanTargets) {
  const rel = path.relative(ROOT, file);
  if (rel.endsWith('.map') && (rel.startsWith('dist' + path.sep) || rel.startsWith('extension' + path.sep))) {
    errors.push(`Source map shipped in build output: ${rel}`);
    continue;
  }
  if (!TEXT_EXTENSIONS.has(path.extname(file)) && path.basename(file) !== '.env.example') {
    continue;
  }
  const content = fs.readFileSync(file, 'utf8');
  for (const pat of SECRET_PATTERNS) {
    pat.re.lastIndex = 0;
    if (pat.re.test(content)) {
      errors.push(`Potential secret (${pat.name}) in ${rel}`);
    }
  }
}

// 2. Dangerous DOM / code execution sinks in src/
for (const file of walkFiles(path.join(ROOT, 'src'))) {
  const rel = path.relative(ROOT, file);
  if (rel.endsWith('.test.ts') || rel.endsWith('.test.tsx')) continue;
  if (!/\.(ts|tsx|js|jsx|mjs)$/.test(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  // Strip line/block comments before checking sink patterns
  const stripped = content
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const sink of DANGEROUS_SINK_PATTERNS) {
    if (sink.re.test(stripped)) {
      errors.push(`Dangerous sink (${sink.name}) detected in ${rel}`);
    }
  }
}

// 3. Manifest V3 security invariants
for (const manifestRel of ['manifest.json', 'dist/manifest.json', 'extension/manifest.json']) {
  const manifestPath = path.join(ROOT, manifestRel);
  if (!fs.existsSync(manifestPath)) continue;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const csp = manifest.content_security_policy?.extension_pages || '';
  if (!csp.includes("script-src 'self'") || !csp.includes("object-src 'none'")) {
    errors.push(`Weak or missing MV3 CSP in ${manifestRel}`);
  }
  if (csp.includes("'unsafe-eval'") || csp.includes("'unsafe-inline'")) {
    errors.push(`Unsafe CSP directive in ${manifestRel}`);
  }
  const allPerms = [
    ...(manifest.permissions || []),
    ...(manifest.host_permissions || []),
    ...(manifest.optional_host_permissions || []),
  ];
  if (allPerms.includes('<all_urls>') || allPerms.includes('*://*/*')) {
    errors.push(`Overbroad permission (<all_urls> or *://*/*) in ${manifestRel}`);
  }
  if (manifest.externally_connectable) {
    errors.push(`Unexpected externally_connectable in ${manifestRel}`);
  }
}

// 4. GitHub Actions workflow injection check
for (const wfFile of walkFiles(path.join(ROOT, '.github', 'workflows'))) {
  if (!/\.ya?ml$/.test(wfFile)) continue;
  const rel = path.relative(ROOT, wfFile);
  const lines = fs.readFileSync(wfFile, 'utf8').split(/\r?\n/);
  let inRunBlock = false;
  let runIndent = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const runMatch = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(line);
    if (runMatch) {
      inRunBlock = runMatch[2].trim() === '|' || runMatch[2].trim() === '>';
      runIndent = runMatch[1].length;
      if (/\$\{\{\s*(github\.ref_name|github\.head_ref|inputs\.)/.test(runMatch[2])) {
        errors.push(`Direct expression interpolation in run command at ${rel}:${i + 1}`);
      }
      continue;
    }
    if (inRunBlock) {
      const currentIndent = (line.match(/^(\s*)/) || [''])[0].length;
      if (line.trim() !== '' && currentIndent <= runIndent) {
        inRunBlock = false;
      } else if (/\$\{\{\s*(github\.ref_name|github\.head_ref|inputs\.)/.test(line)) {
        errors.push(`Direct expression interpolation in run script at ${rel}:${i + 1}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('[security-check] FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[security-check] PASSED (${scanTargets.length} files scanned, 0 secrets, 0 source maps, 0 unsafe sinks, strict MV3 CSP & CI verified)`
);
