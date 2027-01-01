import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = resolve(TEST_DIR, '..');

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function stripCssComments(cssText) {
  return cssText.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseDeclarations(declarationBlock) {
  const declarations = {};
  for (const rawEntry of declarationBlock.split(';')) {
    const colonIndex = rawEntry.indexOf(':');
    if (colonIndex === -1) {
      continue;
    }
    const prop = normalizeWhitespace(rawEntry.slice(0, colonIndex));
    const val = normalizeWhitespace(rawEntry.slice(colonIndex + 1));
    if (prop && val) {
      declarations[prop] = val;
    }
  }
  return declarations;
}

function findMatchingBrace(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i += 1) {
    if (text[i] === '{') {
      depth += 1;
    } else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function parseRuleBlocks(cssText, media = null) {
  const clean = stripCssComments(cssText);
  const rules = [];
  let cursor = 0;

  while (cursor < clean.length) {
    const openBrace = clean.indexOf('{', cursor);
    if (openBrace === -1) {
      break;
    }
    const closeBrace = findMatchingBrace(clean, openBrace);
    if (closeBrace === -1) {
      break;
    }
    const prelude = normalizeWhitespace(clean.slice(cursor, openBrace));
    const body = clean.slice(openBrace + 1, closeBrace);
    cursor = closeBrace + 1;

    if (!prelude) {
      continue;
    }
    if (prelude.startsWith('@media')) {
      const mediaCondition = normalizeWhitespace(prelude.slice('@media'.length));
      rules.push(...parseRuleBlocks(body, mediaCondition));
      continue;
    }
    if (prelude.startsWith('@')) {
      continue;
    }
    const selectors = prelude
      .split(',')
      .map((sel) => normalizeWhitespace(sel))
      .filter(Boolean);
    rules.push({
      media,
      selectors,
      declarations: parseDeclarations(body),
    });
  }

  return rules;
}

function collectSelectorDeclarations(rules, selector, media = null) {
  const merged = {};
  for (const rule of rules) {
    if (rule.media === media && rule.selectors.includes(selector)) {
      Object.assign(merged, rule.declarations);
    }
  }
  return merged;
}

function extractBaselineCommentVersion(indexCss) {
  const match = indexCss.match(/@shapeshiftoss\/swap-widget@(\d+\.\d+\.\d+)/);
  return match ? match[1] : null;
}

function extractReferencedWidgetClasses(indexCss) {
  const clean = stripCssComments(indexCss);
  const matches = clean.match(/\.ssw-[a-z0-9-]+/g) || [];
  return [...new Set(matches)].sort();
}

function normalizePinnedVersion(rawSpec) {
  return String(rawSpec || '').replace(/^[~^]/, '').trim();
}

const EXPECTED_UPSTREAM_INPUT_STYLES = [
  {
    selector: '.ssw-amount-input',
    expected: {
      background: 'none',
      border: 'none',
      'font-size': '32px',
      'font-weight': '500',
      color: 'var(--ssw-text-primary)',
      outline: 'none',
    },
    mustOmit: ['padding', 'border-radius'],
  },
  {
    selector: '.ssw-receive-input',
    expected: {
      background: 'none',
      border: 'none',
      outline: 'none',
      'font-size': '14px',
      'font-family': 'monospace',
      color: 'var(--ssw-text-primary)',
    },
    mustOmit: ['padding', 'border-radius'],
  },
  {
    selector: '.ssw-chain-search',
    expected: {
      padding: '10px 12px 10px 36px',
      border: '1px solid var(--ssw-border)',
      'border-radius': 'var(--ssw-radius-sm)',
      background: 'var(--ssw-bg-input)',
      color: 'var(--ssw-text-primary)',
      'font-size': '14px',
      outline: 'none',
    },
    mustOmit: [],
  },
  {
    selector: '.ssw-token-search',
    expected: {
      padding: '10px 12px 10px 36px',
      border: '1px solid var(--ssw-border)',
      'border-radius': 'var(--ssw-radius-sm)',
      background: 'var(--ssw-bg-input)',
      color: 'var(--ssw-text-primary)',
      'font-size': '14px',
      outline: 'none',
    },
    mustOmit: [],
  },
  {
    selector: '.ssw-chain-search:focus',
    expected: { 'border-color': 'var(--ssw-accent)' },
    mustOmit: [],
  },
  {
    selector: '.ssw-token-search:focus',
    expected: { 'border-color': 'var(--ssw-accent)' },
    mustOmit: [],
  },
  {
    selector: '.ssw-slippage-custom input',
    expected: {
      padding: '10px 28px 10px 12px',
      border: '1px solid var(--ssw-border)',
      'border-radius': 'var(--ssw-radius-sm)',
      background: 'var(--ssw-bg-tertiary)',
      color: 'var(--ssw-text-primary)',
      'font-size': '14px',
      outline: 'none',
    },
    mustOmit: [],
  },
  {
    selector: '.ssw-slippage-custom input:focus',
    expected: { 'border-color': 'var(--ssw-accent)' },
    mustOmit: [],
  },
  {
    selector: '.ssw-slippage-custom.ssw-selected input',
    expected: {
      background: 'var(--ssw-accent-light)',
      'border-color': 'var(--ssw-accent)',
    },
    mustOmit: [],
  },
];

function validateCssOverrideContract({
  indexCss,
  packageJson,
  installedWidgetVersion,
  upstreamCss,
}) {
  const errors = [];
  const commentVersion = extractBaselineCommentVersion(indexCss);
  const declaredVersion = normalizePinnedVersion(
    packageJson?.dependencies?.['@shapeshiftoss/swap-widget']
  );

  if (!commentVersion) {
    errors.push(
      'frontend/src/index.css is missing the @shapeshiftoss/swap-widget@X.Y.Z baseline comment.'
    );
  } else {
    if (commentVersion !== declaredVersion) {
      errors.push(
        `Baseline comment in frontend/src/index.css (${commentVersion}) does not match frontend/package.json (${declaredVersion}). Re-audit copied CSS rules in index.css before updating the comment.`
      );
    }
    if (commentVersion !== installedWidgetVersion) {
      errors.push(
        `Baseline comment in frontend/src/index.css (${commentVersion}) does not match installed @shapeshiftoss/swap-widget (${installedWidgetVersion}).`
      );
    }
  }

  const upstreamClean = stripCssComments(upstreamCss);
  const upstreamClasses = new Set(upstreamClean.match(/\.ssw-[a-z0-9-]+/g) || []);
  for (const cls of extractReferencedWidgetClasses(indexCss)) {
    if (!upstreamClasses.has(cls)) {
      errors.push(
        `Selector class ${cls} referenced in frontend/src/index.css no longer exists in @shapeshiftoss/swap-widget/dist/index.css.`
      );
    }
  }

  const rules = parseRuleBlocks(upstreamCss);

  const widgetDecls = collectSelectorDeclarations(rules, '.ssw-widget');
  if (widgetDecls['min-width'] !== '420px') {
    errors.push(
      `Upstream .ssw-widget min-width changed from '420px' to '${widgetDecls['min-width'] ?? '(unset)'}' — review .ssw-widget override in frontend/src/index.css.`
    );
  }

  const chainListDecls = collectSelectorDeclarations(rules, '.ssw-chain-list');
  if (chainListDecls['min-height'] !== '300px') {
    errors.push(
      `Upstream .ssw-chain-list min-height changed from '300px' to '${chainListDecls['min-height'] ?? '(unset)'}' — review short-screen .ssw-chain-list override in frontend/src/index.css.`
    );
  }

  const stackedModalDecls = collectSelectorDeclarations(
    rules,
    '.ssw-modal-content',
    '(max-width: 600px)'
  );
  if (stackedModalDecls['flex-direction'] !== 'column') {
    errors.push(
      "Upstream @media (max-width: 600px) no longer sets '.ssw-modal-content { flex-direction: column }' — review 600px media-query scoping in frontend/src/index.css."
    );
  }

  for (const spec of EXPECTED_UPSTREAM_INPUT_STYLES) {
    const decls = collectSelectorDeclarations(rules, spec.selector);
    if (Object.keys(decls).length === 0) {
      errors.push(`Upstream input selector '${spec.selector}' was not found.`);
      continue;
    }
    for (const [prop, expectedVal] of Object.entries(spec.expected)) {
      if (decls[prop] !== expectedVal) {
        errors.push(
          `Upstream '${spec.selector}' property '${prop}' drifted: expected '${expectedVal}', got '${decls[prop] ?? '(unset)'}'. Update restated input styles in frontend/src/index.css.`
        );
      }
    }
    for (const omittedProp of spec.mustOmit) {
      if (Object.hasOwn(decls, omittedProp)) {
        errors.push(
          `Upstream '${spec.selector}' now sets '${omittedProp}: ${decls[omittedProp]}' (previously relied on browser UA default). Update frontend/src/index.css.`
        );
      }
    }
  }

  return errors;
}

function loadRepoFixture() {
  const indexCss = readFileSync(resolve(FRONTEND_DIR, 'src/index.css'), 'utf8');
  const packageJson = JSON.parse(
    readFileSync(resolve(FRONTEND_DIR, 'package.json'), 'utf8')
  );
  const installedWidgetPkg = JSON.parse(
    readFileSync(
      resolve(FRONTEND_DIR, 'node_modules/@shapeshiftoss/swap-widget/package.json'),
      'utf8'
    )
  );
  const upstreamCss = readFileSync(
    resolve(FRONTEND_DIR, 'node_modules/@shapeshiftoss/swap-widget/dist/index.css'),
    'utf8'
  );
  return {
    indexCss,
    packageJson,
    installedWidgetVersion: installedWidgetPkg.version,
    upstreamCss,
  };
}

describe('CSS override drift guard (@shapeshiftoss/swap-widget)', () => {
  it('matches installed @shapeshiftoss/swap-widget CSS and baseline version comment', () => {
    const fixture = loadRepoFixture();
    const errors = validateCssOverrideContract(fixture);
    assert.deepEqual(errors, [], `CSS override drift detected:\n- ${errors.join('\n- ')}`);
  });

  it('fails when @shapeshiftoss/swap-widget is bumped without re-auditing index.css', () => {
    const fixture = loadRepoFixture();
    const bumpedPkg = {
      ...fixture.packageJson,
      dependencies: {
        ...fixture.packageJson.dependencies,
        '@shapeshiftoss/swap-widget': '0.16.0',
      },
    };
    const errors = validateCssOverrideContract({
      ...fixture,
      packageJson: bumpedPkg,
      installedWidgetVersion: '0.16.0',
    });
    assert.ok(
      errors.some((e) => e.includes('does not match frontend/package.json (0.16.0)')),
      `Expected baseline mismatch error, got: ${JSON.stringify(errors)}`
    );
  });

  it('fails when an overridden .ssw-* class is renamed upstream', () => {
    const fixture = loadRepoFixture();
    const mutatedUpstream = fixture.upstreamCss.replaceAll(
      '.ssw-quotes-modal-backdrop',
      '.ssw-quotes-backdrop-v2'
    );
    const errors = validateCssOverrideContract({
      ...fixture,
      upstreamCss: mutatedUpstream,
    });
    assert.ok(
      errors.some((e) => e.includes('.ssw-quotes-modal-backdrop')),
      `Expected missing selector error, got: ${JSON.stringify(errors)}`
    );
  });

  it('fails when upstream restated input declarations drift', () => {
    const fixture = loadRepoFixture();
    const mutatedUpstream = fixture.upstreamCss
      .replaceAll('font-family: monospace;', 'font-family: var(--ssw-font-mono);')
      .replace('padding: 10px 12px 10px 36px;', 'padding: 12px 14px 12px 40px;');
    const errors = validateCssOverrideContract({
      ...fixture,
      upstreamCss: mutatedUpstream,
    });
    assert.ok(
      errors.some((e) => e.includes("'.ssw-receive-input' property 'font-family' drifted")),
      `Expected .ssw-receive-input font-family drift error, got: ${JSON.stringify(errors)}`
    );
    assert.ok(
      errors.some((e) => e.includes("'.ssw-chain-search' property 'padding' drifted")),
      `Expected .ssw-chain-search padding drift error, got: ${JSON.stringify(errors)}`
    );
  });

  it('fails when upstream changes a bare input to set explicit padding', () => {
    const fixture = loadRepoFixture();
    const mutatedUpstream = fixture.upstreamCss.replace(
      '.ssw-amount-input {',
      '.ssw-amount-input {\n  padding: 4px 8px;'
    );
    const errors = validateCssOverrideContract({
      ...fixture,
      upstreamCss: mutatedUpstream,
    });
    assert.ok(
      errors.some((e) => e.includes("'.ssw-amount-input' now sets 'padding: 4px 8px'")),
      `Expected mustOmit padding error, got: ${JSON.stringify(errors)}`
    );
  });

  it('fails when upstream shifts the 600px modal stacking breakpoint', () => {
    const fixture = loadRepoFixture();
    const mutatedUpstream = fixture.upstreamCss.replace(
      '@media (max-width: 600px)',
      '@media (max-width: 640px)'
    );
    const errors = validateCssOverrideContract({
      ...fixture,
      upstreamCss: mutatedUpstream,
    });
    assert.ok(
      errors.some((e) => e.includes('@media (max-width: 600px)')),
      `Expected breakpoint drift error, got: ${JSON.stringify(errors)}`
    );
  });
});
