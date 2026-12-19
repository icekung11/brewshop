import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..', '..');

const indexCssPath = path.join(repoRoot, 'frontend', 'src', 'styles', 'index.css');
const cssPath = path.join(repoRoot, 'frontend', 'src', 'styles', 'brew.css');
const htmlPath = path.join(__dirname, 'index.html');
const jsPath = path.join(__dirname, 'app.js');

const indexCss = fs.readFileSync(indexCssPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('index.css bridges Tailwind v4 @theme inline to brew.css tokens as single source of truth', () => {
  assert.ok(indexCss.includes('@import "tailwindcss";'), 'index.css must import tailwindcss');
  assert.ok(indexCss.includes('@theme inline'), 'index.css must declare @theme inline');

  const expectedMappings = [
    '--color-primary: var(--brew-primary)',
    '--color-background: var(--brew-bg)',
    '--color-surface: var(--brew-surface)',
    '--color-accent: var(--brew-accent)',
    '--color-foreground: var(--brew-text)',
    '--color-muted: var(--brew-text-muted)',
    '--color-border: var(--brew-border)',
    '--color-border-control: var(--brew-border-control)',
    '--color-success: var(--brew-success)',
    '--color-warning: var(--brew-warning)',
    '--color-error: var(--brew-error)',
    '--font-sans: var(--brew-font-sans)',
    '--font-display: var(--brew-font-display)'
  ];

  for (const mapping of expectedMappings) {
    assert.ok(indexCss.includes(mapping), `Expected index.css @theme inline to include ${mapping}`);
  }
  assert.equal(/#[0-9a-fA-F]{3,6}/.test(indexCss), false, 'index.css should reference --brew-* tokens rather than duplicating hex values');
});

test('brew.css contains §12.2 brand tokens, accessible control/focus tokens, and Tailwind aliases', () => {
  const requiredTokens = [
    '#3E2723', '#F8F4ED', '#FFFFFF', '#65734B', '#241C18', '#6B625B',
    '#DED6CC', '#857A70', '#166534', '#92400E', '#B91C1C', '#991B1B',
    'Noto Sans Thai', 'Inter', 'Playfair Display',
    '1280px', '44px',
    '--brew-border-control: var(--brew-color-stone-500)',
    '--brew-focus: var(--brew-accent-hover)',
    '--brew-focus-on-dark: var(--brew-color-cream-100)',
    '--color-primary: var(--brew-primary)',
    '--color-background: var(--brew-bg)',
    '--color-surface: var(--brew-surface)',
    '--color-accent: var(--brew-accent)',
    '--color-foreground: var(--brew-text)',
    '--color-muted: var(--brew-text-muted)',
    '--color-border: var(--brew-border)',
    '--color-border-control: var(--brew-border-control)',
    '--color-success: var(--brew-success)',
    '--color-warning: var(--brew-warning)',
    '--color-error: var(--brew-error)',
    '--font-sans: var(--brew-font-sans)',
    '--font-display: var(--brew-font-display)',
    '@layer base',
    '@layer components',
    'prefers-reduced-motion: reduce',
    ':focus-visible',
    '.brew-footer :where(a, button, [tabindex]):focus-visible'
  ];

  for (const token of requiredTokens) {
    assert.ok(css.includes(token), `Expected brew.css to include ${token}`);
  }
  assert.equal(css.includes('@import url('), false, 'brew.css must not block on external @import url()');
});

test('brew.css defines all MVP flow components, responsive 360-1440px rules, and overflow guards', () => {
  const openBraces = (css.match(/\{/g) || []).length;
  const closeBraces = (css.match(/\}/g) || []).length;
  assert.equal(openBraces, closeBraces, 'CSS braces must be balanced');

  const requiredClasses = [
    '.brew-grid', '.brew-catalog-grid', '.brew-split-layout',
    '.brew-option-group', '.brew-stepper', '.brew-cart-item',
    '.brew-summary-card', '.brew-sticky-bar', '.brew-timeline',
    '.brew-auth-card', '.brew-password-toggle', '.brew-portal',
    '.brew-kanban', '.brew-table-wrap', '.brew-kpi-grid', '.brew-modal-backdrop',
    '.brew-btn--ghost-danger', '.brew-btn--danger:hover:not(:disabled)'
  ];
  for (const cls of requiredClasses) {
    assert.ok(css.includes(cls), `Expected brew.css to define ${cls}`);
  }

  assert.ok(css.includes('repeat(4, minmax(0, 1fr))'), 'Expected 4-col mobile grid');
  assert.ok(css.includes('repeat(8, minmax(0, 1fr))'), 'Expected 8-col tablet grid');
  assert.ok(css.includes('repeat(12, minmax(0, 1fr))'), 'Expected 12-col desktop grid');
  assert.ok(css.includes('overflow-x: clip'), 'Expected 360px horizontal overflow guard');
  assert.ok(css.includes('min-width: 0;'), 'Expected min-width: 0 overflow guards on inputs/cards/grid items');
  assert.ok(css.includes('flex-wrap: wrap;'), 'Expected wrapping header/nav to prevent tablet/desktop overflow');
  assert.equal(css.includes('min-height: 36px'), false, 'Interactive controls in brew.css must use >= 44px touch targets');
});

test('WCAG 2.2 AA contrast ratio >= 4.5:1 (text) and >= 3.0:1 (UI controls & focus) across all pairs', () => {
  const textPairs = [
    ['#241C18', '#F8F4ED', 'Main text on background'],
    ['#241C18', '#FFFFFF', 'Main text on surface'],
    ['#241C18', '#EFE8DC', 'Table header & neutral badge'],
    ['#241C18', '#FEF2F2', 'Error description text on error background'],
    ['#241C18', '#FFFBEB', 'Notice text on warning background'],
    ['#6B625B', '#FFFFFF', 'Muted text on surface'],
    ['#6B625B', '#F8F4ED', 'Muted text on background'],
    ['#6B625B', '#FBF9F5', 'Muted text on surface-muted'],
    ['#6B625B', '#EFE8DC', 'Muted text on kanban column background'],
    ['#525E3C', '#FFFFFF', 'Hero eyebrow on surface'],
    ['#FFFFFF', '#3E2723', 'Primary CTA & selected pills'],
    ['#FFFFFF', '#65734B', 'Accent button & count pill'],
    ['#FFFFFF', '#525E3C', 'Accent hover button'],
    ['#FFFFFF', '#B91C1C', 'Danger button'],
    ['#FFFFFF', '#991B1B', 'Danger hover button'],
    ['#166534', '#ECFDF5', 'Success badge & timeline done'],
    ['#166534', '#FFFFFF', 'Owner net sales highlight on white'],
    ['#92400E', '#FFFBEB', 'Warning badge & low stock'],
    ['#B91C1C', '#FEF2F2', 'Error badge, validation & cancelled'],
    ['#B91C1C', '#FFFFFF', 'Destructive ghost action on white'],
    ['#E7DDD3', '#3E2723', 'Footer muted text on primary'],
    ['#F8F4ED', '#3E2723', 'Footer link text on primary']
  ];

  for (const [fg, bg, label] of textPairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 must be >= 4.5:1`);
  }

  const nonTextUiPairs = [
    ['#857A70', '#FFFFFF', 'Input/secondary button border on white (SC 1.4.11)'],
    ['#857A70', '#F8F4ED', 'Control border on background (SC 1.4.11)'],
    ['#525E3C', '#FFFFFF', 'Focus outline on white surface (SC 2.4.11)'],
    ['#525E3C', '#F8F4ED', 'Focus outline on cream background (SC 2.4.11)'],
    ['#525E3C', '#EFE8DC', 'Focus outline on kanban/subtle background (SC 2.4.11)'],
    ['#F8F4ED', '#3E2723', 'Focus outline on dark footer/primary (SC 2.4.11)'],
    ['#F8F4ED', '#241C18', 'Focus outline on dark prototype bar (SC 2.4.11)']
  ];

  for (const [fg, bg, label] of nonTextUiPairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 3.0, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 must be >= 3.0:1`);
  }
});

test('Prototype HTML links brew.css, uses tokens/44px controls, and includes WCAG 2.2 AA landmarks & modal', () => {
  assert.ok(html.includes('lang="th"'));
  assert.ok(html.includes('href="../../../frontend/src/styles/brew.css"'));
  assert.ok(html.includes('class="brew-skip-link"'));
  assert.ok(html.includes('<header class="brew-header">'));
  assert.ok(html.includes('<main id="main-content"'));
  assert.ok(html.includes('<footer id="about-store"'));
  assert.ok(html.includes('aria-live="polite"'));
  assert.ok(html.includes('role="dialog"'));
  assert.ok(html.includes('aria-modal="true"'));
  assert.ok(html.includes('brew-bottom-nav'));
  assert.ok(html.includes('min-height: var(--brew-touch-target)'), 'Prototype toolbar controls must use 44px touch target token');
  assert.ok(html.includes('var(--brew-focus-on-dark)'), 'Dark prototype bar must use high-contrast dark-surface focus ring');
});

test('Prototype JS covers all MVP flows, keyboard-scrollable tables, and Round 1 catalog contract', () => {
  const requiredFlows = [
    '#/menu', '#/cart', '#/checkout', '#/orders/', '#/login', '#/account', '#/staff', '#/admin', '#/owner',
    '/products?page=', 'totalElements', 'fieldErrors', 'traceId', 'PRODUCT_NOT_FOUND',
    'BRULE-018', 'handleModalKeydown', 'brew-btn--ghost-danger',
    'class="brew-table-wrap" tabindex="0" role="region"'
  ];
  for (const marker of requiredFlows) {
    assert.ok(js.includes(marker), `Expected app.js to cover ${marker}`);
  }
  assert.equal(js.includes('<td class="brew-trace-code">'), false, 'Do not place .brew-trace-code directly on <td>');

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const idMatches = [...js.matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1]).filter((v) => v.length > 10);
  assert.ok(idMatches.length >= 6, 'Expected at least 6 UUID mock products');
  for (const id of idMatches) {
    assert.match(id, uuidRegex, `Mock product id ${id} must be a valid UUID`);
  }
});
