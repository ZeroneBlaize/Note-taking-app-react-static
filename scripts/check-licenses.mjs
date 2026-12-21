import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_EXPRESSIONS = [
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'BlueOak-1.0.0',
  'CC-BY-4.0',
  'CC0-1.0',
  'Python-2.0',
  'Unlicense',
  'WTFPL',
  'MPL-2.0',
];

function isPermissive(license) {
  if (!license || typeof license !== 'string') return false;
  const cleaned = license.trim();
  if (ALLOWED_EXPRESSIONS.includes(cleaned)) return true;
  if (cleaned.includes(' OR ')) {
    const parts = cleaned
      .replace(/[()]/g, '')
      .split(/\s+OR\s+/)
      .map((s) => s.trim());
    return parts.some((p) => ALLOWED_EXPRESSIONS.includes(p));
  }
  return false;
}

const lockPath = path.resolve('package-lock.json');
if (!fs.existsSync(lockPath)) {
  console.error('No package-lock.json found to audit.');
  process.exit(1);
}

const seen = new Map();
const violations = [];
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));

for (const [pkgPath, meta] of Object.entries(lock.packages ?? {})) {
  if (!pkgPath) continue;
  const nameMatch = pkgPath.match(/node_modules\/(.+)$/);
  const pkgName = nameMatch ? nameMatch[1] : pkgPath;
  const key = `${pkgName}@${meta.version ?? 'unknown'}`;
  if (seen.has(key)) continue;
  const lic = meta.license ?? null;
  seen.set(key, lic ?? 'UNKNOWN');
  if (!isPermissive(lic)) {
    violations.push({ pkg: key, license: lic ?? 'UNKNOWN' });
  }
}

if (violations.length > 0) {
  console.error('License check FAILED for packages:');
  for (const v of violations) {
    console.error(`  - ${v.pkg}: ${v.license}`);
  }
  process.exit(1);
}

console.log(`License audit PASSED: ${seen.size} unique installed packages use approved OSS licenses.`);
