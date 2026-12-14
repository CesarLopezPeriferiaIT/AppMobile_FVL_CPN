/**
 * Visual catalog of the design system (dev only, route /design-system): every
 * token family and every component with its documented variants and states.
 * Pressed and focus states are interactive (touch or hardware keyboard).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useState, type ReactElement, type ReactNode } from 'react';
import { View } from 'react-native';

import { contrastRatio } from '../tokens/contrast';
import { makeStyles, useTheme } from '../theme/theme-provider';
import type { TextVariant } from '../theme/theme';
import {
  AppHeader,
  Avatar,
  BottomNav,
  Button,
  Card,
  Checkbox,
  Chip,
  ContextBar,
  Count,
  DataTable,
  Disclosure,
  Divider,
  EmptyState,
  HeroCard,
  IconButton,
  ListCard,
  Modal,
  Notice,
  OfflineBar,
  Pill,
  ProtocolBanner,
  QuickCard,
  Screen,
  ScreenIntro,
  SearchField,
  SectionHeader,
  SegmentedControl,
  SelectField,
  Stack,
  StepProgress,
  Tabs,
  Text,
  TextButton,
  TextField,
  Toast,
  type ButtonVariant,
} from '../components';

const useCatalogStyles = makeStyles((t) => ({
  section: { gap: t.space['3'] },
  swatch: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: t.radius.md,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
    overflow: 'hidden',
    backgroundColor: t.color.bg.surface,
  },
  swatchColor: { height: t.size.control },
  swatchInfo: { padding: t.space['2'] },
  spaceBar: {
    height: t.space['3'],
    backgroundColor: t.color.bg.accent,
    borderRadius: t.radius.full,
  },
  radiusBox: {
    width: t.size.control,
    height: t.size.control,
    borderWidth: t.borderWidth.thick,
    borderColor: t.color.border.brand,
    backgroundColor: t.color.bg.surface,
  },
  elevationBox: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: t.space['4'],
    borderRadius: t.radius.lg,
    backgroundColor: t.color.bg.surface,
  },
}));

const Section = ({ title, children }: { readonly title: string; readonly children: ReactNode }) => {
  const styles = useCatalogStyles();
  return (
    <View style={styles.section}>
      <Divider />
      <Text variant="titleMd">{title}</Text>
      {children}
    </View>
  );
};

const TEXT_VARIANTS: readonly TextVariant[] = [
  'display',
  'title',
  'titleMd',
  'titleSm',
  'body',
  'bodyStrong',
  'label',
  'small',
  'caption',
  'captionStrong',
  'kicker',
];

const BUTTON_VARIANTS: readonly ButtonVariant[] = [
  'primary',
  'accent',
  'secondary',
  'danger',
  'ghost',
];

type Row = { readonly hora: string; readonly fc: string; readonly pa: string };
const ROWS: readonly Row[] = [
  { hora: '08:00', fc: '145 lpm', pa: '110/70' },
  { hora: '08:30', fc: '142 lpm', pa: '112/72' },
];

export const DesignSystemCatalog = (): ReactElement => {
  const theme = useTheme();
  const styles = useCatalogStyles();
  const [answer, setAnswer] = useState<'si' | 'no' | null>(null);
  const [checked, setChecked] = useState(true);
  const [chip, setChip] = useState('todas');
  const [tab, setTab] = useState<'alerta' | 'manejo'>('alerta');
  const [nav, setNav] = useState<'inicio' | 'pacientes' | 'perfil'>('inicio');
  const [modal, setModal] = useState(false);
  const [toast, setToast] = useState(false);

  const swatches: readonly [string, string, string][] = [
    ['bg.brand', theme.color.bg.brand, theme.color.text.onBrand],
    ['bg.accent', theme.color.bg.accent, theme.color.text.onAccent],
    ['bg.canvas', theme.color.bg.canvas, theme.color.text.primary],
    ['bg.subtle', theme.color.bg.subtle, theme.color.text.primary],
    ['bg.surface', theme.color.bg.surface, theme.color.text.primary],
    ['text.secondary', theme.color.bg.surface, theme.color.text.secondary],
    ['status.critical', theme.color.status.critical.bg, theme.color.status.critical.fg],
    ['status.warning', theme.color.status.warning.bg, theme.color.status.warning.fg],
    ['status.success', theme.color.status.success.bg, theme.color.status.success.fg],
    ['status.info', theme.color.status.info.bg, theme.color.status.info.fg],
  ];

  return (
    <Screen
      header={<AppHeader title="Sistema de diseño" onBack={() => undefined} backLabel="Volver" />}
    >
      <ScreenIntro
        kicker="AP · Sistema de diseño v2"
        title="Catálogo de componentes"
        description="Tokens y componentes con sus variantes y estados. Presione o enfoque con teclado para ver pressed y foco."
      />

      <Section title="Color y contraste">
        <Stack direction="row" wrap gap="2">
          {swatches.map(([name, bg, fg]) => (
            <View key={name} style={styles.swatch}>
              <View style={[styles.swatchColor, { backgroundColor: bg }]} />
              <View style={styles.swatchInfo}>
                <Text variant="captionStrong">{name}</Text>
                <Text variant="caption" tone="secondary">
                  {`${name.startsWith('text.') ? fg : bg} · ${contrastRatio(fg, bg).toFixed(2)}:1`}
                </Text>
              </View>
            </View>
          ))}
        </Stack>
      </Section>

      <Section title="Tipografía">
        {TEXT_VARIANTS.map((variant) => (
          <Text key={variant} variant={variant}>
            {`${variant} · Cada atención cuenta`}
          </Text>
        ))}
      </Section>

      <Section title="Espaciado, radios y elevación">
        {(Object.keys(theme.space) as (keyof typeof theme.space)[]).map((key) => (
          <Stack key={key} direction="row" align="center" gap="2">
            <Text variant="caption" tone="secondary">{`space.${key} · ${theme.space[key]}`}</Text>
            <View style={[styles.spaceBar, { width: theme.space[key] }]} />
          </Stack>
        ))}
        <Stack direction="row" wrap gap="3">
          {(Object.keys(theme.radius) as (keyof typeof theme.radius)[]).map((key) => (
            <Stack key={key} align="center" gap="1">
              <View style={[styles.radiusBox, { borderRadius: theme.radius[key] }]} />
              <Text variant="caption" tone="secondary">
                {key}
              </Text>
            </Stack>
          ))}
        </Stack>
        <Stack direction="row" wrap gap="3">
          {(Object.keys(theme.elevation) as (keyof typeof theme.elevation)[]).map((key) => (
            <View key={key} style={[styles.elevationBox, theme.elevation[key]]}>
              <Text variant="caption">{`elevation.${key}`}</Text>
            </View>
          ))}
        </Stack>
      </Section>

      <Section title="Botones">
        {BUTTON_VARIANTS.map((variant) => (
          <Stack key={variant} gap="2">
            <Text variant="captionStrong" tone="secondary">
              {variant}
            </Text>
            <Stack direction="row" wrap gap="2">
              <Button label="Default" variant={variant} onPress={() => setToast(true)} />
              <Button label="Con ícono" variant={variant} icon="plus" />
              <Button label="Deshabilitado" variant={variant} disabled />
              <Button label="Cargando" variant={variant} loading />
            </Stack>
          </Stack>
        ))}
        <Button label="Guardar y continuar" fullWidth />
        <Stack direction="row" gap="2" align="center">
          <IconButton icon="search" accessibilityLabel="Buscar" />
          <IconButton icon="close" accessibilityLabel="Cerrar" disabled />
          <TextButton label="Ver todas" />
          <TextButton label="No disponible" disabled />
        </Stack>
      </Section>

      <Section title="Captura">
        <TextField
          label="Frecuencia cardíaca fetal"
          required
          unit="lpm"
          keyboardType="numeric"
          defaultValue="145"
        />
        <TextField label="Documento" hint="Solo números, sin puntos." />
        <TextField
          label="Fecha de nacimiento"
          required
          error="La fecha no puede ser posterior a hoy."
          defaultValue="2030-01-01"
        />
        <TextField label="Campo deshabilitado" disabled defaultValue="No editable" />
        <TextField label="Observaciones" multiline />
        <SearchField label="Buscar paciente" placeholder="Nombre o documento" />
        <SelectField label="Tipo de documento" value={null} onPress={() => undefined} required />
        <SelectField label="Aseguradora" value="EPS Ejemplo" onPress={() => undefined} />
        <SegmentedControl
          label="¿Dolor abdominal?"
          options={[
            { value: 'si', label: 'Sí' },
            { value: 'no', label: 'No' },
          ]}
          value={answer}
          onChange={setAnswer}
          required
          error={answer ? null : 'Seleccione una opción.'}
        />
        <SegmentedControl
          label="Selección deshabilitada"
          options={[
            { value: 'si', label: 'Sí' },
            { value: 'no', label: 'No' },
          ]}
          value="no"
          onChange={() => undefined}
          disabled
        />
        <Checkbox label="Acción verificada" checked={checked} onChange={setChecked} />
        <Checkbox
          label="Con descripción"
          description="Texto de apoyo del criterio."
          checked={false}
          onChange={() => undefined}
        />
        <Checkbox label="Deshabilitado" checked disabled onChange={() => undefined} />
        <Stack direction="row" wrap gap="2">
          {['todas', 'activas', 'cerradas'].map((value) => (
            <Chip
              key={value}
              label={value}
              selected={chip === value}
              onPress={() => setChip(value)}
            />
          ))}
          <Chip label="deshabilitado" disabled />
        </Stack>
      </Section>

      <Section title="Mensajes y estados">
        <Stack direction="row" wrap gap="2" align="center">
          <Pill tone="critical" label="Crítico" />
          <Pill tone="warning" label="Revisión" />
          <Pill tone="success" label="Completo" />
          <Pill tone="info" label="Información" />
          <Pill tone="neutral" label="Borrador" />
          <Count value={3} label="pendientes" />
        </Stack>
        <Notice
          tone="success"
          title="Registro conservado"
          message="La acción se completó en el ejemplo."
        />
        <Notice
          tone="warning"
          title="Pendiente de revisión"
          message="Confirma la información antes de continuar."
        />
        <Notice
          tone="critical"
          title="Regla de seguridad"
          message="NO tacto vaginal sin ecografía previa."
        />
        <Notice tone="info" message="Contexto y recordatorios." />
        <OfflineBar message="Sin conexión. Los registros se guardan en el dispositivo." />
        <ProtocolBanner tag="Protocolo" title="Hemorragia posparto" body="Active el código rojo." />
      </Section>

      <Section title="Superficies">
        <Card>
          <Text variant="bodyStrong">Card base</Text>
          <Text variant="small" tone="secondary">
            Superficie con borde sutil.
          </Text>
        </Card>
        <Stack direction="row" gap="3">
          <QuickCard
            icon="user"
            title="Pacientes"
            subtitle="Buscar o registrar"
            onPress={() => undefined}
          />
          <QuickCard
            icon="shield"
            title="Emergencia"
            subtitle="Rutas críticas"
            emergency
            onPress={() => undefined}
          />
        </Stack>
        <ListCard
          title="Ana Pérez"
          subtitle="CC 1234 · 32+4 semanas"
          initials="AP"
          status={{ tone: 'warning', label: 'Revisión' }}
          meta={
            <Text variant="caption" tone="secondary">
              Última visita: hoy 08:30
            </Text>
          }
          onPress={() => undefined}
        />
        <HeroCard
          kicker="Control prenatal"
          title="Cada atención cuenta"
          body="Registra y continúa la atención."
          icon="heart"
        />
        <Stack direction="row" gap="2">
          <Avatar initials="AP" label="Ana Pérez" />
          <Avatar initials="LM" />
        </Stack>
      </Section>

      <Section title="Estructura y navegación">
        <SectionHeader
          title="Visitas activas"
          action={{ label: 'Ver todas', onPress: () => undefined }}
        />
        <ContextBar title="Visita 0001" detail="32+4 semanas · Ejemplo" />
        <StepProgress current={3} total={7} label="Ingreso · Signos vitales" />
        <Tabs
          items={[
            { key: 'alerta', label: 'Alerta' },
            { key: 'manejo', label: 'Manejo' },
          ]}
          active={tab}
          onChange={setTab}
        />
        <Disclosure title="Detalle del criterio">
          <Text variant="small">Contenido expandible.</Text>
        </Disclosure>
        <EmptyState
          title="Sin visitas"
          description="Cree una visita para comenzar."
          action={{ label: 'Nueva visita', onPress: () => undefined }}
        />
        <DataTable
          caption="Signos vitales"
          rows={ROWS}
          rowKey={(row) => row.hora}
          columns={[
            { key: 'hora', title: 'Hora', render: (row) => row.hora },
            { key: 'fc', title: 'FC fetal', render: (row) => row.fc },
            { key: 'pa', title: 'PA', render: (row) => row.pa },
          ]}
        />
        <BottomNav
          items={[
            { key: 'inicio', label: 'Inicio', icon: 'home' },
            { key: 'pacientes', label: 'Pacientes', icon: 'user' },
            { key: 'perfil', label: 'Perfil', icon: 'folder' },
          ]}
          active={nav}
          onChange={setNav}
        />
      </Section>

      <Section title="Superposiciones">
        <Stack direction="row" gap="2" wrap>
          <Button label="Abrir modal" variant="secondary" onPress={() => setModal(true)} />
          <Button
            label="Mostrar toast"
            variant="secondary"
            onPress={() => setToast((value) => !value)}
          />
        </Stack>
      </Section>

      <Modal
        visible={modal}
        title="Confirmar envío"
        description="El registro se enviará cuando haya conexión."
        onDismiss={() => setModal(false)}
        actions={
          <>
            <Button label="Confirmar" fullWidth onPress={() => setModal(false)} />
            <Button
              label="Cancelar"
              variant="secondary"
              fullWidth
              onPress={() => setModal(false)}
            />
          </>
        }
      />
      <Toast visible={toast} message="Ejemplo de confirmación: registro conservado." />
    </Screen>
  );
};
