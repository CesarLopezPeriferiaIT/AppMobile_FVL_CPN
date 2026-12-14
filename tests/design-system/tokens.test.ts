/**
 * Design tokens: generated file in sync with tokens.json, platform resolution and
 * WCAG 2.2 AA contrast of every semantic text/background pair the DS uses.
 * Known DS failures (non-text UI < 3:1) are asserted as reported, not fixed.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { contrastRatio, createTheme, tokens } from '../../src/design-system';

const root = join(__dirname, '..', '..');

describe('design tokens', () => {
  it('keeps tokens.generated.ts in sync with tokens.json', () => {
    expect(() =>
      execFileSync('node', [join(root, 'scripts/build-tokens.mjs'), '--check'], {
        cwd: root,
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('lets Expo load app.config.ts, which reads the tokens with native Node ESM', () => {
    const script =
      "import('./app.config.ts').then((m) => { m.default({ config: {} }); })" +
      '.catch((e) => { console.error(e.message); process.exit(1); })';
    expect(() =>
      execFileSync('node', ['--no-warnings', '-e', script], { cwd: root, stdio: 'pipe' }),
    ).not.toThrow();
  });

  it('resolves every alias to a concrete value', () => {
    expect(JSON.stringify(tokens)).not.toMatch(/\{[a-z]+\.[^}]*\}/);
  });

  it('applies the platform rules of the DS', () => {
    const ios = createTheme('ios');
    const android = createTheme('android');
    expect([ios.touchMin, android.touchMin]).toEqual([44, 48]);
    expect([ios.buttonRadius, android.buttonRadius]).toEqual([13, 24]);
    expect([ios.text.body.fontSize, android.text.body.fontSize]).toEqual([17, 16]);
    expect(android.text.body.lineHeight).toBe(Math.round(16 * 1.45));
  });

  it('keeps the institutional colors of the DS', () => {
    const { color } = createTheme('android');
    expect(color.bg.brand).toBe('#023739');
    expect(color.bg.accent).toBe('#95D31D');
    expect(color.status.critical.fg).toBe('#B42337');
  });
});

describe('WCAG 2.2 AA contrast', () => {
  const { color } = createTheme('android');
  const textPairs: readonly [string, string, string][] = [
    ['text.primary / bg.canvas', color.text.primary, color.bg.canvas],
    ['text.primary / bg.surface', color.text.primary, color.bg.surface],
    ['text.primary / bg.subtle', color.text.primary, color.bg.subtle],
    ['text.secondary / bg.surface', color.text.secondary, color.bg.surface],
    ['text.secondary / bg.canvas', color.text.secondary, color.bg.canvas],
    ['text.secondary / bg.subtle', color.text.secondary, color.bg.subtle],
    ['text.secondary / bg.muted', color.text.secondary, color.bg.muted],
    ['text.onBrand / bg.brand', color.text.onBrand, color.bg.brand],
    ['text.onBrand / bg.brandHover', color.text.onBrand, color.bg.brandHover],
    ['text.onBrandMuted / bg.brand', color.text.onBrandMuted, color.bg.brand],
    ['text.onAccent / bg.accent', color.text.onAccent, color.bg.accent],
    ['text.onAccent / bg.accentHover', color.text.onAccent, color.bg.accentHover],
    ['text.onCritical / status.critical.fg', color.text.onCritical, color.status.critical.fg],
    ['text.onCritical / bg.criticalStrong', color.text.onCritical, color.bg.criticalStrong],
    [
      'text.onCriticalMuted / bg.criticalStrong',
      color.text.onCriticalMuted,
      color.bg.criticalStrong,
    ],
    ['critical', color.status.critical.fg, color.status.critical.bg],
    ['warning', color.status.warning.fg, color.status.warning.bg],
    ['success', color.status.success.fg, color.status.success.bg],
    ['info', color.status.info.fg, color.status.info.bg],
    ['neutral', color.status.neutral.fg, color.status.neutral.bg],
    ['critical / surface', color.status.critical.fg, color.bg.surface],
    ['emergency card', tokens.component.card.emergency.fg, tokens.component.card.emergency.bg],
  ];

  it.each(textPairs)('%s meets 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the focus ring above 3:1', () => {
    expect(contrastRatio(color.border.focus, color.bg.canvas)).toBeGreaterThanOrEqual(3);
  });

  // Incumplimientos del DS (criterio 1.4.11, componentes de interfaz < 3:1). Se reportan, no se corrigen.
  it.each([
    ['border.default / bg.surface (input, secundario, segmented)', color.border.default],
    ['border.subtle / bg.surface (barra de paso pendiente)', color.border.subtle],
    ['icon.muted / bg.surface (estado vacío)', color.icon.muted],
  ])('reports the DS gap: %s', (_name, fg) => {
    expect(contrastRatio(fg, color.bg.surface)).toBeLessThan(3);
  });
});
