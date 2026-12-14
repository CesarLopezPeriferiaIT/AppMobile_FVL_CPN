/**
 * Unit tests for AP_Design_System_v2 tokens, Paper theme mapping, and Android API < 31 fallback.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { colors, designTokens, paperTheme } from '../../../src/core/theme';
import { shouldUseSolidSurfaceFallback } from '../../../src/shared/components/safe-blur-surface';

describe('AP_Design_System_v2 theme and accessibility helpers', () => {
  it('maps institutional FVL colors into paperTheme', () => {
    expect(colors.primary).toBe('#023739');
    expect(colors.accent).toBe('#95D31D');
    expect(colors.background).toBe('#EEF4F3');
    expect(paperTheme.colors.primary).toBe('#023739');
    expect(paperTheme.colors.primaryContainer).toBe('#95D31D');
    expect(paperTheme.colors.error).toBe('#B42337');
    expect(designTokens.controls.primaryMinHeight).toBeGreaterThanOrEqual(48);
  });

  it('activates solid surface fallback on Android API < 31 and disables it on API >= 31 or iOS', () => {
    expect(shouldUseSolidSurfaceFallback('android', 26)).toBe(true);
    expect(shouldUseSolidSurfaceFallback('android', 30)).toBe(true);
    expect(shouldUseSolidSurfaceFallback('android', 31)).toBe(false);
    expect(shouldUseSolidSurfaceFallback('ios', 17)).toBe(false);
  });
});
