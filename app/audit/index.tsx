/**
 * Local append-only audit log and SIVIGILA pending notifications screen (APP_AUDIT).
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  makeStyles,
  SectionHeader,
  Stack,
  Text,
  useTheme,
} from '../../src/design-system';
import { useAuthStore } from '../../src/features/authentication';
import {
  getClosureAuditService,
  type AuditEntryItem,
  type SivigilaItem,
} from '../../src/features/clinical-closure';
import { ClinicalBadge } from '../../src/shared/components/clinical-badge';

const DEFAULT_ROLE_CODE = 1;

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
}));

export default function AuditScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const user = useAuthStore((state) => state.user);
  const [auditEntries, setAuditEntries] = useState<readonly AuditEntryItem[]>([]);
  const [sivigilaItems, setSivigilaItems] = useState<readonly SivigilaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const service = await getClosureAuditService();
      const view = await service.getAuditAndSivigilaView(DEFAULT_ROLE_CODE);
      if (view.ok) {
        setAuditEntries(view.auditEntries);
        setSivigilaItems(view.sivigilaItems);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const markNotified = useCallback(
    async (sivigilaId: string): Promise<void> => {
      if (!user) {
        return;
      }
      const service = await getClosureAuditService();
      await service.updateSivigilaStatus({
        sivigilaId,
        estado: 'NOTIFICADA',
        nota: 'Notificada desde APP_AUDIT',
        userId: user.id,
        roleCode: DEFAULT_ROLE_CODE,
      });
      await loadData();
    },
    [user, loadData],
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMd">Auditoria y SIVIGILA</Text>
        <Text variant="small" tone="secondary">
          Bitacora inmutable (append-only) y seguimiento local de notificaciones obligatorias.
        </Text>

        {loading ? (
          <Text variant="small" tone="secondary">
            Cargando registros locales...
          </Text>
        ) : (
          <>
            <SectionHeader title="Pendientes SIVIGILA" />
            {sivigilaItems.length === 0 ? (
              <Text variant="small" tone="secondary">
                Sin notificaciones SIVIGILA registradas.
              </Text>
            ) : (
              sivigilaItems.map((item) => (
                <Card key={item.id}>
                  <Stack gap="1">
                    <ClinicalBadge
                      tone={item.estado === 'PENDIENTE' ? 'warning' : 'success'}
                      label={`${item.condicion} · ${item.estado}`}
                    />
                    {item.estado === 'PENDIENTE' ? (
                      <Button
                        variant="secondary"
                        fullWidth
                        label="Marcar como notificada"
                        onPress={() => {
                          void markNotified(item.id);
                        }}
                      />
                    ) : null}
                  </Stack>
                </Card>
              ))
            )}

            <SectionHeader title={`Bitacora append-only (${auditEntries.length})`} />
            {auditEntries.map((entry) => (
              <Card key={entry.id}>
                <Stack gap="1">
                  <Text variant="label">{entry.accion}</Text>
                  <Text variant="small" tone="secondary">
                    {entry.ocurridoEn} · {entry.objetoTipo} ({entry.exito ? 'OK' : 'ERROR'})
                  </Text>
                </Stack>
              </Card>
            ))}
          </>
        )}

        <Button variant="secondary" fullWidth label="Volver" onPress={() => router.back()} />
      </ScrollView>
    </View>
  );
}
