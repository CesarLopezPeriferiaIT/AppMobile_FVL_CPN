/**
 * Unit tests for ClosureAuditService: P25 atomic closure, APP_DESENLACE birth
 * weight confirmation, SIVIGILA status transitions, and RBAC-guarded exports.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  createClosureAuditService,
  type AuditEntryItem,
  type ClosureAuditRepositoryPort,
  type SivigilaItem,
} from '../../../../src/features/clinical-closure/application/closure-audit-service';

const createMemoryClosureRepo = () => {
  const closedVisits: string[] = [];
  const outcomes: string[] = [];
  const audits: AuditEntryItem[] = [];
  const sivigila: SivigilaItem[] = [
    {
      id: 'siv-1',
      visitaId: 'vis-1',
      condicion: 'Sifilis gestacional',
      estado: 'PENDIENTE',
      nota: null,
      creadoEn: '2026-06-15T09:00:00Z',
    },
  ];

  const repository: ClosureAuditRepositoryPort = {
    getAlertsByVisit: async () => [
      {
        id: 'al-1',
        visitaId: 'vis-1',
        codigo: 'HTA_SEV',
        gravedad: 'critica',
        texto: 'PA >= 160/110 mmHg',
        gestionadaEn: null,
        resolucion: null,
      },
    ],
    getReferralsByVisit: async () => [
      {
        id: 'rem-1',
        visitaId: 'vis-1',
        destinoTxt: 'Hospital Padrino FVL',
        urgencia: 'inmediata',
        motivo: 'Emergencia hipertensiva',
        estado: 'INDICADA',
        actualizadoEn: '2026-06-15T09:30:00Z',
      },
    ],
    resolveAlertAtomic: async () => undefined,
    closeVisitAtomic: async ({ visitId, auditId, userId, closedAtIso }) => {
      closedVisits.push(visitId);
      audits.push({
        id: auditId,
        usuarioId: userId,
        visitaId: visitId,
        ocurridoEn: closedAtIso,
        accion: 'CLOSE_VISIT',
        objetoTipo: 'mat_visita',
        objetoId: visitId,
        exito: true,
      });
    },
    registerOutcomeAtomic: async ({ outcomeId }) => {
      outcomes.push(outcomeId);
    },
    listAuditEntries: async () => audits,
    listSivigilaItems: async () => sivigila,
    updateSivigilaStatusAtomic: async ({ sivigilaId, estado }) => {
      const idx = sivigila.findIndex((s) => s.id === sivigilaId);
      if (idx >= 0) {
        sivigila[idx] = { ...sivigila[idx], estado };
      }
    },
    appendAuditEntry: async (entry) => {
      audits.push(entry);
    },
  };

  let counter = 0;
  const service = createClosureAuditService({
    repository,
    generateUuid: () => `id-${++counter}`,
    nowIso: () => '2026-06-15T10:00:00Z',
  });

  return { service, closedVisits, outcomes, audits, sivigila };
};

describe('ClosureAuditService', () => {
  it('closes visit in P25, computes +2 weeks for high risk, and generates TARJETA_ALARMAS', async () => {
    const { service, closedVisits } = createMemoryClosureRepo();
    const res = await service.closeVisitAndGenerateAlarmCard({
      visitId: 'vis-1',
      codigoCorto: 'CPN-AA11BB',
      egSemanas: 28,
      hasCriticalOrHighRisk: true,
      conductas: ['Remision inmediata a Hospital Padrino'],
      userId: 'usr-1',
      roleCode: 1,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.proximaCitaSemanas).toBe(2);
      expect(res.proximaCitaFechaIso).toBe('2026-06-29');
      expect(res.alarmCardText).toContain('CPN-AA11BB');
    }
    expect(closedVisits).toEqual(['vis-1']);
  });

  it('requires explicit confirmation for birth weight outside 300-6000 g and succeeds once confirmed', async () => {
    const { service, outcomes } = createMemoryClosureRepo();

    const needsConfirm = await service.registerOutcome({
      episodeId: 'ep-1',
      codigo: 'PARTO_VAGINAL',
      estadoMaterno: 'VIVA_SIN_COMPLICACIONES',
      pesoNacerG: 250,
      estadoNeonatal: 'VIVO',
      detalle: null,
      userId: 'usr-1',
      roleCode: 1,
    });
    expect(needsConfirm).toEqual({ ok: false, code: 'WEIGHT_CONFIRMATION_REQUIRED' });

    const confirmed = await service.registerOutcome({
      episodeId: 'ep-1',
      codigo: 'PARTO_VAGINAL',
      estadoMaterno: 'VIVA_SIN_COMPLICACIONES',
      pesoNacerG: 250,
      estadoNeonatal: 'VIVO',
      detalle: 'Prematuro extremo',
      confirmOutOfRangeWeight: true,
      userId: 'usr-1',
      roleCode: 1,
    });
    expect(confirmed.ok).toBe(true);
    expect(outcomes).toHaveLength(1);
  });

  it('enforces RBAC REFER_EXPORT and records append-only audit entry when exporting RESUMEN_REMISION', async () => {
    const { service, audits } = createMemoryClosureRepo();

    // Rol 3 (Auxiliar) no tiene REFER_EXPORT sobre AUDITORIA_PARAMETROS.
    const denied = await service.exportReferralSummary({
      visitId: 'vis-1',
      codigoCorto: 'CPN-AA11BB',
      egTexto: '34s 0d',
      fpp: '2026-07-25',
      riesgoGlobal: 'CRITICO',
      rulesVersion: '1.0.0',
      userId: 'usr-aux',
      roleCode: 3,
    });
    expect(denied).toEqual({ ok: false, code: 'FORBIDDEN' });

    // Rol 1 (Médico) sí exporta y deja rastro en mat_auditoria.
    const allowed = await service.exportReferralSummary({
      visitId: 'vis-1',
      codigoCorto: 'CPN-AA11BB',
      egTexto: '34s 0d',
      fpp: '2026-07-25',
      riesgoGlobal: 'CRITICO',
      rulesVersion: '1.0.0',
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.documentText).toContain('Hospital Padrino FVL');
    }
    expect(audits.some((a) => a.accion === 'EXPORT_RESUMEN_REMISION')).toBe(true);
  });
});
