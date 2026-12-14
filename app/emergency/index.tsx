/**
 * Emergency Mode screen accessible without login or connectivity, isolated
 * from the patient directory and displaying a permanent critical banner.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Icon, makeStyles, Stack, Text } from '../../src/design-system';
import { ClinicalBadge } from '../../src/shared/components/clinical-badge';

const EMERGENCY_PROTOCOLS = [
  {
    id: 'claves-roja-azul',
    title: 'Emergencia hipertensiva / Eclampsia',
    summary: 'PA >= 160/110 mmHg o signos de alarma neurologicos. Activar Codigo Azul Obstetrico.',
  },
  {
    id: 'hemorragia-obstetrica',
    title: 'Hemorragia obstetrica activa',
    summary: 'Sangrado vaginal abundante o inestabilidad hemodinamica. Activar Codigo Rojo.',
  },
  {
    id: 'sepsis-materna',
    title: 'Sospecha de sepsis materna',
    summary:
      'Fiebre >= 38 C, taquicardia, taquipnea o alteracion del estado mental. Remision inmediata.',
  },
] as const;

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  banner: {
    backgroundColor: t.color.bg.criticalStrong,
    paddingHorizontal: t.space['4'],
    paddingVertical: t.space['2'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
  },
  bannerTextWrap: {
    flex: 1,
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
  backButton: {
    marginTop: t.space['2'],
  },
}));

export default function EmergencyScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.banner} accessibilityRole="alert">
        <Icon name="alert-octagon" size="md" tone="onCritical" />
        <View style={styles.bannerTextWrap}>
          <Text variant="bodyStrong" tone="onCritical">
            MODO EMERGENCIA ACTIVO
          </Text>
          <Text variant="caption" tone="onCritical">
            Sin persistencia de paciente ni acceso al directorio clinico.
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <ClinicalBadge tone="critical" label="Atencion critica inmediata" />
        <Text variant="titleMd">Protocolo de estabilizacion rapida</Text>
        <Text variant="small" tone="secondary">
          Use este modo para consulta inmediata de conductas criticas sin requerir conexion ni
          inicio de sesion. Los datos de gestantes permanecen bloqueados por privacidad.
        </Text>

        {EMERGENCY_PROTOCOLS.map((protocol) => (
          <Card key={protocol.id} variant="emergency">
            <Stack gap="1">
              <Text variant="bodyStrong">{protocol.title}</Text>
              <Text variant="small" tone="secondary">
                {protocol.summary}
              </Text>
            </Stack>
          </Card>
        ))}

        <Button
          variant="secondary"
          fullWidth
          label="Salir de modo emergencia"
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Salir de modo emergencia"
        />
      </ScrollView>
    </View>
  );
}
