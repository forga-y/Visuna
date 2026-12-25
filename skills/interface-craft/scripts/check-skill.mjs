#!/usr/bin/env node
/**
 * Portable self-check for the interface-craft skill.
 * Validates frontmatter, budget, links, code fences, two-level pattern indexes,
 * unique pattern IDs/sections, prompt-based card structure, templates, evals,
 * and leaks of business-domain or implementation-technology terms.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const skillDir = path.resolve(__dirname, '..');
const skillName = path.basename(skillDir);

const errors = [];
const fail = (msg) => errors.push(msg);
const read = (p) => fs.readFileSync(p, 'utf8');
const rel = (p) => path.relative(skillDir, p).replaceAll('\\', '/');

function walk(dir, filter) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, filter));
    else if (!filter || filter(full)) out.push(full);
  }
  return out;
}

function extractDescription(block) {
  const lines = block.split('\n');
  const start = lines.findIndex((l) => /^description:\s*/.test(l));
  if (start === -1) return '';
  const first = lines[start].replace(/^description:\s*/, '').trim();
  const collected = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^\S/.test(lines[i])) break;
    if (lines[i].trim()) collected.push(lines[i].trim());
  }
  if (['>-', '>', '|-', '|'].includes(first)) return collected.join(' ').trim();
  return [first, ...collected].join(' ').trim();
}

// 1. SKILL.md frontmatter and size budget
const skillPath = path.join(skillDir, 'SKILL.md');
if (!fs.existsSync(skillPath)) {
  fail('SKILL.md missing');
} else {
  const skill = read(skillPath).replace(/\r\n/g, '\n');
  const fmMatch = skill.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fmMatch) {
    fail('SKILL.md frontmatter missing');
  } else {
    const block = fmMatch[1];
    const nameMatch = block.match(/^name:\s*["']?([^"'\n]+?)["']?\s*$/m);
    const name = nameMatch ? nameMatch[1].trim() : '';
    if (name !== skillName) fail(`name "${name}" does not match directory "${skillName}"`);

    const desc = extractDescription(block);
    if (!desc) fail('description missing');
    if (desc.length > 1024) fail(`description too long: ${desc.length} > 1024`);
    if (!/Use when/.test(desc)) fail('description missing "Use when"');
    if (!/Not for/.test(desc)) fail('description missing "Not for"');
    if (!/^metadata:\s*$/m.test(block) || !/^\s{2}version:\s*"\d+\.\d+\.\d+"/m.test(block)) {
      fail('metadata.version missing or not semver');
    }
  }

  const lines = skill.split('\n').length;
  const nonWsChars = skill.replace(/\s+/g, '').length;
  if (lines >= 500) fail(`SKILL.md too long: ${lines} lines (budget <500)`);
  if (nonWsChars > 12000) fail(`SKILL.md body too long: ${nonWsChars} non-whitespace chars (budget <12000)`);
}

// 2. Markdown links and code fences across the entire tree
const mdFiles = walk(skillDir, (file) => file.endsWith('.md'));
for (const file of mdFiles) {
  const text = read(file).replace(/\r\n/g, '\n');
  if (((text.match(/^```/gm) || []).length % 2) !== 0) fail(`unbalanced code fences: ${rel(file)}`);
  const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRe.exec(text))) {
    const target = match[1].trim();
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const clean = target.split('#')[0];
    if (!clean) continue;
    const resolved = path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(resolved)) fail(`broken link in ${rel(file)}: ${target}`);
  }
}

// 3. References hierarchical structure & two-level indexes
const refsDir = path.join(skillDir, 'references');
const refsIndex = path.join(refsDir, 'README.md');
if (!fs.existsSync(refsIndex)) {
  fail('missing references/README.md');
} else {
  const refsIndexText = read(refsIndex);
  if (!refsIndexText.includes('guides/README.md')) fail('references/README.md missing guides/README.md');
  if (!refsIndexText.includes('patterns/INDEX.md')) fail('references/README.md missing patterns/INDEX.md');
  for (const entry of fs.readdirSync(refsDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md') {
      fail(`stray file in references/ root (move to guides/ or patterns/): ${entry.name}`);
    }
  }
}

// 3a. Guides directory coverage
const guidesDir = path.join(refsDir, 'guides');
const guidesIndex = path.join(guidesDir, 'README.md');
if (!fs.existsSync(guidesDir) || !fs.existsSync(guidesIndex)) {
  fail('missing references/guides/README.md');
} else {
  const guidesIndexText = read(guidesIndex);
  for (const file of fs.readdirSync(guidesDir).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
    if (!guidesIndexText.includes(file)) fail(`references/guides/${file} not listed in guides/README.md`);
  }
}

// 3b. Patterns directory two-level index, unique IDs, and prompt-card format
const patternsDir = path.join(refsDir, 'patterns');
const patternsRootIndex = path.join(patternsDir, 'INDEX.md');
let patternCount = 0;
if (!fs.existsSync(patternsDir) || !fs.existsSync(patternsRootIndex)) {
  fail('missing references/patterns/INDEX.md');
} else {
  const rootIndexText = read(patternsRootIndex);
  if (!rootIndexText.includes('capture-loop.md')) {
    fail('references/patterns/capture-loop.md not listed in patterns/INDEX.md');
  }
  const seenIds = new Map();

  for (const entry of fs.readdirSync(patternsDir, { withFileTypes: true })) {
    if (entry.isFile()) {
      if (entry.name !== 'INDEX.md' && entry.name !== 'capture-loop.md') {
        fail(`stray file in references/patterns/ root: ${entry.name}`);
      }
      continue;
    }
    if (!entry.isDirectory()) continue;

    if (!/^\d{2}-[a-z0-9-]+$/.test(entry.name)) {
      fail(`invalid pattern domain folder name (expected NN-kebab-case): ${entry.name}`);
    }
    if (!rootIndexText.includes(`${entry.name}/INDEX.md`)) {
      fail(`domain ${entry.name}/INDEX.md not listed in patterns/INDEX.md`);
    }

    const domainDir = path.join(patternsDir, entry.name);
    const domainIndex = path.join(domainDir, 'INDEX.md');
    if (!fs.existsSync(domainIndex)) {
      fail(`missing ${entry.name}/INDEX.md`);
      continue;
    }
    const domainIndexText = read(domainIndex);
    const cards = fs.readdirSync(domainDir).filter((f) => f.endsWith('.md') && f !== 'INDEX.md');
    if (cards.length === 0) {
      fail(`empty pattern domain directory (create domains only when populated): ${entry.name}`);
    }

    for (const card of cards) {
      const idMatch = card.match(/^(P\d{3})-[a-z0-9-]+\.md$/);
      if (!idMatch) {
        fail(`invalid pattern filename "${entry.name}/${card}" (expected PNNN-kebab-case.md)`);
        continue;
      }
      const id = idMatch[1];
      if (seenIds.has(id)) {
        fail(`duplicate pattern ID ${id}: ${seenIds.get(id)} and ${entry.name}/${card}`);
      } else {
        seenIds.set(id, `${entry.name}/${card}`);
      }
      if (!domainIndexText.includes(card)) {
        fail(`${entry.name}/${card} not listed in ${entry.name}/INDEX.md`);
      }

      const cardText = read(path.join(domainDir, card)).replace(/\r\n/g, '\n');
      for (const reqSection of ['## 何时使用', '## 复现提示词', '## 效果细节', '## 避坑', '## 验收要点']) {
        if (!cardText.includes(reqSection)) {
          fail(`pattern card ${entry.name}/${card} missing section "${reqSection}"`);
        }
      }
      const promptSection = cardText.match(/## 复现提示词\s*\n([\s\S]*?)(?=\n## |$)/);
      if (!promptSection) {
        fail(`pattern card ${entry.name}/${card} missing prompt section`);
      } else {
        const quoteLines = promptSection[1].split('\n').filter((l) => /^\s*>/.test(l));
        const promptText = quoteLines.map((l) => l.replace(/^\s*>\s?/, '').trim()).join(' ').trim();
        if (!promptText) {
          fail(`pattern card ${entry.name}/${card} has no blockquote prompt under "## 复现提示词"`);
        } else {
          if (quoteLines.length !== 1) {
            fail(`pattern card ${entry.name}/${card} prompt must be one single blockquote line`);
          }
          if (promptText.length > 240) {
            fail(`pattern card ${entry.name}/${card} prompt too long: ${promptText.length} > 240 chars`);
          }
          const sentenceEnders = (promptText.match(/[。！？!?]/g) || []).length;
          if (sentenceEnders > 1) {
            fail(`pattern card ${entry.name}/${card} prompt must be one self-contained sentence`);
          }
        }
      }
      if (/https?:\/\/|www\./i.test(cardText)) {
        fail(`pattern card ${entry.name}/${card} must not reference external websites or URLs`);
      }
      patternCount += 1;
    }
  }
}

// 3c. Templates index coverage
const templatesDir = path.join(skillDir, 'templates');
const templatesIndex = path.join(templatesDir, 'README.md');
if (!fs.existsSync(templatesIndex)) {
  fail('missing templates/README.md');
} else {
  const indexText = read(templatesIndex);
  for (const file of fs.readdirSync(templatesDir).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
    if (!indexText.includes(file)) fail(`templates/${file} not listed in templates/README.md`);
  }
  const checklistPath = path.join(templatesDir, 'verification-checklist.template.md');
  if (fs.existsSync(checklistPath)) {
    const checklist = read(checklistPath).replace(/\r\n/g, '\n');
    const itemCount = (checklist.match(/^\d+\. \[ \]/gm) || []).length;
    if (itemCount !== 30) fail(`verification checklist must contain 30 numbered items, found ${itemCount}`);
  }
}

// 4. SKILL.md O(1) resource table check (guides, top-level pattern index, templates, scripts; never leaf Pxxx files)
const resourceTable = fs.existsSync(skillPath) ? read(skillPath) : '';
if (fs.existsSync(guidesDir)) {
  for (const file of fs.readdirSync(guidesDir).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
    if (!resourceTable.includes(`references/guides/${file}`)) {
      fail(`references/guides/${file} not referenced in SKILL.md resource table`);
    }
  }
}
if (!resourceTable.includes('references/patterns/INDEX.md')) {
  fail('references/patterns/INDEX.md not referenced in SKILL.md resource table');
}
for (const sub of ['templates', 'scripts']) {
  const dir = path.join(skillDir, sub);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile())) {
    if (file === 'README.md') continue;
    if (!resourceTable.includes(`${sub}/${file}`)) {
      fail(`${sub}/${file} not referenced in SKILL.md resource table`);
    }
  }
}

// 5. Evals structure
const evalPath = path.join(skillDir, 'evals', 'trigger_queries.json');
if (!fs.existsSync(evalPath)) {
  fail('evals/trigger_queries.json missing');
} else {
  try {
    const items = JSON.parse(read(evalPath));
    if (!Array.isArray(items)) fail('evals must be a JSON array');
    else {
      if (!items.some((x) => x.should_trigger === true)) fail('evals missing positive query');
      if (!items.some((x) => x.should_trigger === false)) fail('evals missing negative query');
      if (items.length < 8) fail(`evals too few queries: ${items.length} < 8`);
      items.forEach((item, i) => {
        if (typeof item.query !== 'string' || !item.query.trim()) fail(`eval[${i}] missing query`);
        if (typeof item.should_trigger !== 'boolean') fail(`eval[${i}] should_trigger not boolean`);
        if (typeof item.rationale !== 'string' || !item.rationale.trim()) fail(`eval[${i}] missing rationale`);
      });
    }
  } catch (err) {
    fail(`evals JSON parse error: ${err.message}`);
  }
}

// 6. Content hygiene: no host-project, domain-business, or implementation-tech leakage in markdown content
const forbiddenTokens = [
  // former host-project traces
  'FolioBranch',
  'foliobranch',
  'MarketingPage',
  'BrowserClipper',
  'ui-modernization',
  'Atelier Lens',
  'atelier-lens',
  // concrete business-domain vocabulary (must stay generic)
  '流派',
  '印相',
  '暗房',
  '胶片',
  '镜头',
  '焦段',
  '速记',
  '回收站',
  // implementation technology, framework, styling or tooling terms
  'React',
  'Vue',
  'Svelte',
  'Angular',
  'Tailwind',
  'Framer',
  'AnimatePresence',
  'TypeScript',
  'JavaScript',
  'CSS',
  'HTML',
  'DOM',
  'ARIA',
  'aria-',
  'role=',
  'data-shape',
  'data-theme',
  'prefers-reduced-motion',
  'backdrop-filter',
  'overflow-hidden',
  'min-w-0',
  'break-words',
  'rounded-',
  'position: absolute',
  'cubic-bezier',
  'package.json',
  'npm ',
  'lint',
  'typecheck',
  'Token Studio',
  'token',
  'Token',
];
for (const file of mdFiles) {
  const content = read(file);
  for (const token of forbiddenTokens) {
    if (content.includes(token)) {
      fail(`non-portable/tech-domain term "${token}" found in ${rel(file)}`);
    }
  }
}

const result = {
  ok: errors.length === 0,
  skill: skillName,
  markdownFiles: mdFiles.length,
  patternCards: patternCount,
  errors,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result, null, 2));
} else if (result.ok) {
  console.log(`[${skillName}] check passed (${mdFiles.length} markdown files, ${patternCount} pattern cards)`);
} else {
  console.error(`[${skillName}] ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
}

process.exit(result.ok ? 0 : 1);
