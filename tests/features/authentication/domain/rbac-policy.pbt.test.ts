/**
 * Property-based tests for fail-closed RBAC policy, sensitive module masking,
 * and unconditional patient-directory isolation in Emergency Mode.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  canAccessPatientDirectory,
  hasModulePermission,
  isSensitiveModule,
  isValidRoleCode,
  type CpnAction,
  type CpnModule,
  type RoleCode,
} from '../../../../src/features/authentication/domain/rbac-policy';

const ALL_MODULES: readonly CpnModule[] = [
  'PACIENTE_EPISODIO',
  'INGRESO_RIESGO',
  'TAMIZAJE_GENERAL',
  'TAMIZAJE_VIH',
  'ENDOCRINO_ESPECIAL',
  'INFEC_DIRIGIDA',
  'HTA_PREVENCION',
  'ECOGRAFIAS',
  'BIENESTAR_PARTO_CIERRE',
  'AUDITORIA_PARAMETROS',
];

const ALL_ACTIONS: readonly CpnAction[] = ['READ', 'CREATE', 'REFER_EXPORT'];
const ALL_ROLES: readonly RoleCode[] = [1, 2, 3, 4, 5];

describe('RBAC policy invariants (PBT)', () => {
  it('denies any unknown role code fail-closed across every module and action', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -100, max: 100 }).filter((code) => !isValidRoleCode(code)),
        fc.constantFrom(...ALL_MODULES),
        fc.constantFrom(...ALL_ACTIONS),
        (invalidRole, module, action) => {
          expect(hasModulePermission(invalidRole, module, action)).toBe(false);
          expect(canAccessPatientDirectory(invalidRole)).toBe(false);
        },
      ),
    );
  });

  it('always blocks patient directory and PACIENTE_EPISODIO in Emergency Mode for every role', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ALL_ROLES),
        fc.constantFrom(...ALL_ACTIONS),
        (roleCode, action) => {
          expect(
            hasModulePermission(roleCode, 'PACIENTE_EPISODIO', action, { emergencyMode: true }),
          ).toBe(false);
          expect(canAccessPatientDirectory(roleCode, { emergencyMode: true })).toBe(false);
        },
      ),
    );
  });

  it('grants Ginecologo (role 4) a superset of every other role permissions', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...ALL_ROLES),
        fc.constantFrom(...ALL_MODULES),
        fc.constantFrom(...ALL_ACTIONS),
        (roleCode, module, action) => {
          if (hasModulePermission(roleCode, module, action)) {
            expect(hasModulePermission(4, module, action)).toBe(true);
          }
        },
      ),
    );
  });

  it('restricts sensitive modules (TAMIZAJE_VIH, INFEC_DIRIGIDA) for auxiliary/midwife roles', () => {
    expect(isSensitiveModule('TAMIZAJE_VIH')).toBe(true);
    expect(isSensitiveModule('INFEC_DIRIGIDA')).toBe(true);
    expect(isSensitiveModule('INGRESO_RIESGO')).toBe(false);

    for (const restrictedRole of [3, 5] as const) {
      expect(hasModulePermission(restrictedRole, 'TAMIZAJE_VIH', 'READ')).toBe(false);
      expect(hasModulePermission(restrictedRole, 'INFEC_DIRIGIDA', 'READ')).toBe(false);
    }
  });
});
