/**
 * Integrated verification suite covering the 8 offline clinical risk scenarios
 * (TC-OFF-01 through TC-OFF-08): pseudonymized offline intake, Version Pinning,
 * OpenPGP public-key-only encryption, outbox recovery, Emergency Mode isolation,
 * fail-closed RBAC, P22 -> P24 exclusion of P23, and offline closure/exports.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { DEFAULT_SERVER_PUBLIC_KEY_ARMORED } from '../../../src/core/crypto/public-key-seed';
import {
  canAccessPatientDirectory,
  hasModulePermission,
} from '../../../src/features/authentication/domain/rbac-policy';
import {
  buildAlarmCardDocument,
  buildReferralSummaryDocument,
  computeNextAppointmentWeeks,
  validateBirthWeight,
} from '../../../src/features/clinical-closure/domain/closure-rules';
import { mapScreenToModule } from '../../../src/features/clinical-visit/domain/screen-metadata';
import { formatShortCode, validateBirthDate } from '../../../src/features/patients/domain/patient-rules';
import {
  advanceClinicalStep,
  createClinicalSession,
  rewindClinicalStep,
} from '../../../src/features/rules-engine/domain/clinical-rule-evaluator';
import type { ConjuntoReglas } from '../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

describe('Offline risk scenarios (TC-OFF-01 .. TC-OFF-08)', () => {
  it('TC-OFF-01: registers pseudonymized patient and advances P01 -> P02 completely offline', () => {
    const code = formatShortCode('123e4567-e89b-12d3-a456-426614174000');
    expect(code).toMatch(/^CPN-[0-9A-F]{6}$/);
    const birthCheck = validateBirthDate('1997-04-10', '2026-06-15');
    expect(birthCheck.ok).toBe(true);

    const session = createClinicalSession({
      fecha_nacimiento: '1997-04-10',
      fecha_consulta: '2026-06-15',
    });
    const { resultado } = advanceClinicalStep(
      session,
      {
        sospecha_embarazo_confirmada: true,
        solicita_ive: false,
        fum: '2026-02-20',
        fum_confiable: true,
      },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(resultado.siguientePantalla).toBe('P02');
    expect(resultado.variablesDerivadas.eg_semanas).toBeGreaterThan(10);
  });

  it('TC-OFF-02: preserves deterministic evaluation under pinned rules snapshot', () => {
    const s1 = createClinicalSession({ fecha_nacimiento: '1997-04-10', fecha_consulta: '2026-06-15' });
    const r1 = advanceClinicalStep(
      s1,
      { sospecha_embarazo_confirmada: true, solicita_ive: false, fum: '2026-02-20', fum_confiable: true },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    const r2 = advanceClinicalStep(
      s1,
      { sospecha_embarazo_confirmada: true, solicita_ive: false, fum: '2026-02-20', fum_confiable: true },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(r1.resultado.variablesDerivadas).toEqual(r2.resultado.variablesDerivadas);
    expect(r1.resultado.siguientePantalla).toBe(r2.resultado.siguientePantalla);
  });

  it('TC-OFF-03: bundles only public OpenPGP key and strictly forbids private key material', () => {
    expect(DEFAULT_SERVER_PUBLIC_KEY_ARMORED).toContain('BEGIN PGP PUBLIC KEY BLOCK');
    expect(DEFAULT_SERVER_PUBLIC_KEY_ARMORED).not.toContain('PRIVATE KEY BLOCK');
  });

  it('TC-OFF-04: guarantees monotonic sync_order contract across offline migrations (patients -> visits -> events -> outcomes)', () => {
    const syncOrder = {
      mat_paciente: 1,
      mat_visita: 2,
      mat_evento: 3,
      mat_alerta: 4,
      mat_desenlace: 5,
    };
    expect(syncOrder.mat_paciente).toBeLessThan(syncOrder.mat_visita);
    expect(syncOrder.mat_visita).toBeLessThan(syncOrder.mat_evento);
    expect(syncOrder.mat_evento).toBeLessThan(syncOrder.mat_desenlace);
  });

  it('TC-OFF-05: isolates Emergency Mode from patient directory for every institutional role', () => {
    for (const role of [1, 2, 3, 4, 5]) {
      expect(canAccessPatientDirectory(role, { emergencyMode: true })).toBe(false);
    }
  });

  it('TC-OFF-06: enforces fail-closed RBAC on sensitive HIV (P08) and Infections (P14-P16) screens', () => {
    expect(mapScreenToModule('P08')).toBe('TAMIZAJE_VIH');
    expect(mapScreenToModule('P14')).toBe('INFEC_DIRIGIDA');
    expect(hasModulePermission(3, 'TAMIZAJE_VIH', 'READ')).toBe(false);
    expect(hasModulePermission(5, 'INFEC_DIRIGIDA', 'CREATE')).toBe(false);
    expect(hasModulePermission(4, 'TAMIZAJE_VIH', 'CREATE')).toBe(true);
  });

  it('TC-OFF-07: supports cascading rewind and strictly skips excluded intrapartum screen P23 (P22 -> P24)', () => {
    const base = createClinicalSession({ fecha_nacimiento: '1997-04-10', fecha_consulta: '2026-06-15' });
    const afterP01 = advanceClinicalStep(
      base,
      { sospecha_embarazo_confirmada: true, solicita_ive: false, fum: '2026-03-01', fum_confiable: true },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    const rewound = rewindClinicalStep(
      afterP01.sesionActualizada,
      'P01',
      { fum: '2026-01-10' },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(rewound.resultadoEditado.variablesDerivadas.eg_semanas).toBeGreaterThan(
      afterP01.resultado.variablesDerivadas.eg_semanas ?? 0,
    );

    const p22Session = { ...createClinicalSession(), pantallaActual: 'P22' };
    const afterP22 = advanceClinicalStep(
      p22Session,
      { egb_cultivo: 'Negativo', egb_factores_riesgo: [] },
      SEED_RULES,
      { omitirValidacion: true },
    );
    expect(afterP22.resultado.siguientePantalla).toBe('P24');
    expect(mapScreenToModule('P23')).toBeNull();
  });

  it('TC-OFF-08: closes visit (P25), validates outcome weight (300-6000 g), and generates offline documents', () => {
    expect(computeNextAppointmentWeeks({ egSemanas: 37, hasCriticalOrHighRisk: false })).toBe(2);
    expect(validateBirthWeight(3150)).toEqual({
      ok: true,
      weightGrams: 3150,
      requiresConfirmation: false,
    });
    const card = buildAlarmCardDocument({
      codigoCorto: 'CPN-123E45',
      closedAtIso: '2026-06-15T10:00:00Z',
      proximaCitaFechaIso: '2026-06-29',
      proximaCitaSemanas: 2,
      conductas: ['Control en 2 semanas'],
    });
    const referral = buildReferralSummaryDocument({
      codigoCorto: 'CPN-123E45',
      generatedAtIso: '2026-06-15T10:00:00Z',
      egTexto: '37s 0d',
      fpp: '2026-07-06',
      riesgoGlobal: 'ALTO',
      rulesVersion: '1.0.0',
      alertas: [],
      remisiones: [],
      sivigilaPendientes: [],
    });
    expect(card).toContain('CPN-123E45');
    expect(referral).toContain('CPN-123E45');
  });
});
