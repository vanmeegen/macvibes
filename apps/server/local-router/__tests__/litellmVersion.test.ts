import { describe, expect, test } from 'bun:test';
import {
  BOESARTIGE_LITELLM_VERSIONEN,
  LITELLM_VERSION,
  brauchtLitellmInstallation,
  litellmInstallSpec,
} from '../litellmVersion';

describe('LiteLLM-Version der Bridge (fest gepinnt)', () => {
  test('installiert wird genau die gepinnte Version, nie „die neueste“', () => {
    expect(litellmInstallSpec()).toBe(`litellm[proxy]==${LITELLM_VERSION}`);
    expect(LITELLM_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('der Pin ist keine der 2026 kompromittierten PyPI-Versionen', () => {
    expect(BOESARTIGE_LITELLM_VERSIONEN).toEqual(['1.82.7', '1.82.8', '1.107.0']);
    expect(BOESARTIGE_LITELLM_VERSIONEN).not.toContain(LITELLM_VERSION);
  });

  test('fehlende oder abweichende Installation braucht eine (Neu-)Installation', () => {
    expect(brauchtLitellmInstallation(null)).toBe(true);
    expect(brauchtLitellmInstallation('1.92.0')).toBe(true);
    expect(brauchtLitellmInstallation('1.107.0')).toBe(true);
    expect(brauchtLitellmInstallation(LITELLM_VERSION)).toBe(false);
  });
});
