import { execSync } from 'node:child_process';

const PATTERNS = [
  'gsk_[A-Za-z0-9]{20,}',
  'sk-[A-Za-z0-9]{20,}',
  'gh[pousr]_[A-Za-z0-9]{20,}',
  'AKIA[0-9A-Z]{16}',
  'AIza[0-9A-Za-z\\-_]{35}',
];

let failed = false;

for (const mode of ['', '--cached']) {
  for (const pat of PATTERNS) {
    try {
      const cmd = `git grep -n -E "${pat}" ${mode} -- . ":!tests/secret-scan.mjs"`;
      const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (out) {
        console.error(`[SECRET SCAN BLOCKED] Pattern ${pat} matched:\n${out}`);
        failed = true;
      }
    } catch {
      // git grep exits 1 when no matches found (expected clean state)
    }
  }
}

if (failed) {
  process.exit(1);
}

console.log('Secret scan passed: 0 leaked credentials found.');
