/**
 * Persistent main menu bar (Inicio, Guía, Información) for the authenticated
 * screens that live outside the dashboard tabs: patients, visit, outcomes,
 * audit and emergency. The dashboard keeps its own tab bar, and the terms
 * screen hides the menu so it cannot be skipped. It renders the design system
 * `BottomNav`, the same bar as the dashboard tabs.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router, usePathname } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { BottomNav, makeStyles, type NavItem } from '../../../design-system';
import { MAIN_MENU_ITEMS, type MainMenuItem } from './main-menu-items';

/** Rutas donde la barra no se dibuja: las pestañas ya la tienen y los términos son obligatorios. */
const HIDDEN_PREFIXES = ['/dashboard', '/terms'] as const;

/** Estas pantallas viven fuera del menú: ninguna pestaña se marca como activa. */
const NO_ACTIVE_TAB = '';

const NAV_ITEMS: readonly NavItem<string>[] = MAIN_MENU_ITEMS.map((item) => ({
  key: item.name,
  label: item.title,
  icon: item.icon,
}));

/** Indica si la barra persistente debe mostrarse en la ruta actual. */
export const shouldShowPersistentMenu = (pathname: string): boolean =>
  !HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const useStyles = makeStyles((t) => ({
  bar: {
    backgroundColor: t.component.bottomNav.bg,
    ...t.elevation.raised,
  },
}));

export const PersistentMainMenu = (): ReactElement | null => {
  const styles = useStyles();
  const pathname = usePathname();

  if (!shouldShowPersistentMenu(pathname)) {
    return null;
  }

  const openTab = (name: string): void => {
    const item = MAIN_MENU_ITEMS.find((candidate: MainMenuItem) => candidate.name === name);
    if (item) {
      // Vuelve a la instancia del menú que ya está en la pila en lugar de apilar otra.
      router.dismissTo(item.href);
    }
  };

  return (
    <View style={styles.bar}>
      <BottomNav items={NAV_ITEMS} active={NO_ACTIVE_TAB} onChange={openTab} />
    </View>
  );
};
