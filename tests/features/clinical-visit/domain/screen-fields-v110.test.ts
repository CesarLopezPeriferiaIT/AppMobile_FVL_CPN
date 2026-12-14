/**
 * Unit tests for the v1.1.0 capture adjustments of the CPN rules seed:
 * conditional visibility of the interpregnancy interval (P03) and anemia
 * alarm signs (P11), and mandatory psychosocial fields in P03.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { getScreenFields } from '../../../../src/features/clinical-visit/domain/screen-metadata';
import type { ConjuntoReglas } from '../../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

/** Devuelve el descriptor de un campo de la pantalla indicada. */
const campo = (pantalla: string, clave: string, datos: Record<string, unknown>) => {
  const descriptor = getScreenFields(pantalla, SEED_RULES, datos as never).find(
    (f) => f.key === clave,
  );
  if (!descriptor) {
    throw new Error(`Campo ${clave} no encontrado en ${pantalla}`);
  }
  return descriptor;
};

describe('Ajustes de captura v1.1.0 en la semilla de reglas', () => {
  it('usa la semilla v1.1.0', () => {
    expect(SEED_RULES.meta.version).toBe('1.1.0');
  });

  it('P03: el intervalo intergenésico solo es visible con partos, cesáreas o abortos previos', () => {
    expect(
      campo('P03', 'intervalo_intergenesico_meses', { partos: 0, cesareas: 0, abortos: 0 }).visible,
    ).toBe(false);
    expect(campo('P03', 'intervalo_intergenesico_meses', {}).visible).toBe(false);
    expect(
      campo('P03', 'intervalo_intergenesico_meses', { partos: 1, cesareas: 0, abortos: 0 }).visible,
    ).toBe(true);
    expect(
      campo('P03', 'intervalo_intergenesico_meses', { partos: 0, cesareas: 1, abortos: 0 }).visible,
    ).toBe(true);
    expect(
      campo('P03', 'intervalo_intergenesico_meses', { partos: 0, cesareas: 0, abortos: 1 }).visible,
    ).toBe(true);
  });

  it('P03: puntaje biopsicosocial y factores psicosociales son obligatorios', () => {
    expect(campo('P03', 'puntaje_biopsicosocial', {}).required).toBe(true);
    expect(campo('P03', 'factores_psicosociales_mayores', {}).required).toBe(true);
    expect(campo('P03', 'intervalo_intergenesico_meses', { partos: 2 }).required).toBe(false);
  });

  it('P11: los signos de alarma de anemia solo son visibles con Hb < 11 g/dL', () => {
    expect(campo('P11', 'anemia_signos_alarma', { hemoglobina: 11.0 }).visible).toBe(false);
    expect(campo('P11', 'anemia_signos_alarma', { hemoglobina: 12.4 }).visible).toBe(false);
    expect(campo('P11', 'anemia_signos_alarma', {}).visible).toBe(false);
    expect(campo('P11', 'anemia_signos_alarma', { hemoglobina: 10.9 }).visible).toBe(true);
    expect(campo('P11', 'anemia_signos_alarma', { hemoglobina: 6.5 }).visible).toBe(true);
  });
});
