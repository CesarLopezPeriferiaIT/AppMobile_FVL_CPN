/**
 * Tests for the persistent main menu bar: visible on authenticated screens
 * outside the dashboard tabs, hidden on the tabs and on the terms screen, and
 * returning to the matching dashboard tab when pressed.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  DashboardTabs,
  PersistentMainMenu,
  shouldShowPersistentMenu,
} from '../../../../src/features/dashboard';

jest.setTimeout(20_000);

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const RootLayout = (): ReactElement => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <Stack screenOptions={{ headerShown: false }} />
    <PersistentMainMenu />
  </SafeAreaProvider>
);

const screenWithText = (text: string) => {
  const ScreenWithText = (): ReactElement => <Text>{text}</Text>;
  return ScreenWithText;
};

const routes = {
  _layout: RootLayout,
  'dashboard/_layout': DashboardTabs,
  'dashboard/index': screenWithText('Pantalla Inicio'),
  'dashboard/guia': screenWithText('Pantalla Guía'),
  'dashboard/informacion': screenWithText('Pantalla Información'),
  'patients/search': screenWithText('Buscar gestante'),
  'visit/[visitId]/screen/[screenId]': screenWithText('Pantalla de visita'),
  'terms/index': screenWithText('Términos'),
};

describe('shouldShowPersistentMenu', () => {
  it.each([
    ['/patients/search', true],
    ['/patients/register', true],
    ['/patients/abc/history', true],
    ['/visit/v1/screen/P03', true],
    ['/outcomes/e1', true],
    ['/audit', true],
    ['/emergency', true],
    ['/dashboard', false],
    ['/dashboard/guia', false],
    ['/terms', false],
  ])('%s → %s', (pathname, expected) => {
    expect(shouldShowPersistentMenu(pathname)).toBe(expected);
  });
});

describe('PersistentMainMenu', () => {
  it('shows Inicio, Guía e Información on a screen outside the tabs', async () => {
    await renderRouter(routes, { initialUrl: '/patients/search' });
    expect(screen.getByText('Buscar gestante')).toBeTruthy();
    for (const tab of ['Inicio', 'Guía', 'Información']) {
      expect(screen.getByLabelText(tab)).toBeTruthy();
    }
  });

  it('does not duplicate the menu on the dashboard tabs', async () => {
    await renderRouter(routes, { initialUrl: '/dashboard' });
    expect(screen.getAllByLabelText('Inicio')).toHaveLength(1);
  });

  it('is hidden on the terms screen', async () => {
    await renderRouter(routes, { initialUrl: '/terms' });
    expect(screen.queryByLabelText('Inicio')).toBeNull();
  });

  it.each([
    ['Inicio', '/dashboard', 'Pantalla Inicio'],
    ['Guía', '/dashboard/guia', 'Pantalla Guía'],
    ['Información', '/dashboard/informacion', 'Pantalla Información'],
  ])('goes from a visit screen to %s', async (label, path, text) => {
    await renderRouter(routes, { initialUrl: '/visit/v1/screen/P03' });
    await fireEvent.press(screen.getByLabelText(label));
    expect(screen).toHavePathname(path);
    expect(screen.getByText(text)).toBeTruthy();
  });
});
