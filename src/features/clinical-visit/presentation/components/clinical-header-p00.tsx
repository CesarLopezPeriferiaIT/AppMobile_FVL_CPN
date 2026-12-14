/**
 * Persistent clinical header P-00 displayed across all prenatal screens
 * showing pseudonymized code, maternal age, gestational age, trimester,
 * global risk badge, and active critical alert count.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ComponentProps, ReactElement } from 'react';
import { View } from 'react-native';

import { makeStyles, Text } from '../../../../design-system';
import { ClinicalBadge } from '../../../../shared/components/clinical-badge';
import type { ClinicalHeaderSummary } from '../../domain/screen-metadata';

type ClinicalHeaderP00Props = {
  readonly summary: ClinicalHeaderSummary;
  readonly screenId: string;
};

type BadgeTone = ComponentProps<typeof ClinicalBadge>['tone'];

const RISK_TONE: Readonly<Record<ClinicalHeaderSummary['riesgoGlobal'], BadgeTone>> = {
  CRITICO: 'critical',
  ALTO: 'warning',
  BAJO: 'success',
};

const useStyles = makeStyles((t) => ({
  container: {
    backgroundColor: t.color.bg.brand,
    paddingHorizontal: t.space['4'],
    paddingVertical: t.space['3'],
    gap: t.space['1'],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.space['1'],
  },
  metaRow: {
    flexDirection: 'row',
    gap: t.space['4'],
    flexWrap: 'wrap',
  },
}));

export function ClinicalHeaderP00({ summary, screenId }: ClinicalHeaderP00Props): ReactElement {
  const styles = useStyles();
  return (
    <View style={styles.container} accessibilityRole="header">
      <View style={styles.topRow}>
        <Text variant="bodyStrong" tone="onBrand">
          {summary.codigoCorto} · {screenId}
        </Text>
        <ClinicalBadge
          tone={RISK_TONE[summary.riesgoGlobal]}
          label={
            summary.alertasCriticasCount > 0
              ? `${summary.riesgoGlobal} (${summary.alertasCriticasCount} criticas)`
              : `RIESGO ${summary.riesgoGlobal}`
          }
        />
      </View>

      <View style={styles.metaRow}>
        <Text variant="small" tone="onBrand">
          Edad: {summary.edadMaterna !== null ? `${summary.edadMaterna} a` : '-'}
        </Text>
        <Text variant="small" tone="onBrand">
          EG: {summary.egTexto}
        </Text>
        <Text variant="small" tone="onBrand">
          Trim: {summary.trimestre ? `${summary.trimestre}T` : '-'}
        </Text>
      </View>
    </View>
  );
}
