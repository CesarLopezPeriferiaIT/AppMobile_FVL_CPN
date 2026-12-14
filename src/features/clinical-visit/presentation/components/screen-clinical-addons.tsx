/**
 * Screen-specific clinical panels complementing the motor-driven form across
 * intake/priority screens (P04, P05 AMBER, P06) and specialized screens
 * (P13 ACM, P14-P22 including P16 Universal Conducts and P17 HTA + VPH).
 *
 * @author Arquitectura Software FVL
 * @version 1.2.0
 */

import type { ReactElement } from 'react';

import { Card, makeStyles, Stack, Text } from '../../../../design-system';
import { ClinicalBadge } from '../../../../shared/components/clinical-badge';
import type {
  ConjuntoReglas,
  DatosClinicos,
  VariablesDerivadas,
} from '../../../rules-engine/domain/engine/tipos';
import { buildSpecializedGuidance } from '../../domain/specialized-guidance';

type ScreenClinicalAddonsProps = {
  readonly screenId: string;
  readonly derivadas: VariablesDerivadas;
  readonly datos?: DatosClinicos;
  readonly reglas?: ConjuntoReglas;
};

const useStyles = makeStyles((t) => ({
  amberCard: {
    backgroundColor: t.color.status.warning.bg,
    borderColor: t.color.status.warning.fg,
  },
}));

export function ScreenClinicalAddons({
  screenId,
  derivadas,
  datos = {},
  reglas,
}: ScreenClinicalAddonsProps): ReactElement | null {
  const styles = useStyles();
  if (screenId === 'P04') {
    const targetVisits = derivadas.meta_controles ?? 7;
    return (
      <Card>
        <Stack gap="1">
          <ClinicalBadge tone="info" label={`Meta sugerida: ${targetVisits} controles`} />
          <Text variant="bodyStrong">Calendario de controles prenatales</Text>
          <Text variant="small" tone="secondary">
            1.er trimestre (&lt;12 s): Ingreso, datacion y tamizajes prioritarios.{'\n'}
            2.o trimestre (13-27 s): Controles mensuales, ecografia detalle anatomico y PTOG.{'\n'}
            3.er trimestre (28-40 s): Controles cada 4 semanas hasta sem 36 y cada 2 semanas hasta
            el parto.
          </Text>
        </Stack>
      </Card>
    );
  }

  if (screenId === 'P05') {
    return (
      <Stack gap="2">
        {derivadas.imc !== null ? (
          <Card>
            <Stack gap="1">
              <Text variant="bodyStrong">
                IMC calculado: {derivadas.imc.toFixed(1)} kg/m2 (
                {derivadas.clasificacion_imc_adulto ?? 'Calculado'})
              </Text>
              {derivadas.imc >= 40 ? (
                <ClinicalBadge
                  tone="critical"
                  label="IMC >= 40: Obesidad morbida — Alto riesgo obstetrico"
                />
              ) : derivadas.imc >= 35 ? (
                <ClinicalBadge tone="warning" label="IMC >= 35: Obesidad grado II — Prioritario" />
              ) : null}
            </Stack>
          </Card>
        ) : null}

        <Card style={styles.amberCard}>
          <Stack gap="1">
            <ClinicalBadge tone="warning" label="AVISO AMBAR — Parametro institucional" />
            <Text variant="small" tone="secondary">
              Las metas de ganancia de peso gestacional por trimestre son parametrizables por la
              institucion y no se fijan de forma rigida en la aplicacion (sin curvas Atalah
              hardcodeadas). Valide la meta con el protocolo nutricional vigente de su IPS.
            </Text>
          </Stack>
        </Card>
      </Stack>
    );
  }

  if (screenId === 'P06') {
    return (
      <Card>
        <Stack gap="1">
          <ClinicalBadge tone="info" label="Enrutador de tamizajes 1.er trimestre" />
          <Text variant="small" tone="secondary">
            Seleccione los paraclinicos disponibles o pendientes para dirigir el flujo hacia Sifilis
            (P07), VIH (P08), Glucosa (P09), Tiroides (P10), Anemia (P11), Urocultivo (P12) y
            Hemoclasificacion/Rh (P13).
          </Text>
        </Stack>
      </Card>
    );
  }

  if (reglas) {
    const specialized = buildSpecializedGuidance({ screenId, datos, derivadas, reglas });
    if (specialized) {
      return (
        <Card>
          <Stack gap="1">
            <Text variant="bodyStrong">{specialized.title}</Text>
            {specialized.badges.map((badge, index) => (
              <ClinicalBadge key={`${screenId}-b-${index}`} tone={badge.tone} label={badge.label} />
            ))}
            {specialized.highlights.map((line, index) => (
              <Text key={`${screenId}-h-${index}`} variant="small" tone="secondary">
                • {line}
              </Text>
            ))}
          </Stack>
        </Card>
      );
    }
  }

  return null;
}
