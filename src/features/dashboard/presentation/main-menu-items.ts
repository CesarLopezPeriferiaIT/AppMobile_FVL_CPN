/**
 * Main menu entries (home, guide and information) shared by the dashboard tabs
 * and the persistent menu bar shown on every other authenticated screen.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type MainMenuIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type MainMenuItem = {
  /** Nombre de la pestaña dentro de app/dashboard. */
  readonly name: 'index' | 'guia' | 'informacion';
  readonly title: string;
  readonly icon: MainMenuIconName;
  /** Ruta absoluta de la pestaña. */
  readonly href: '/dashboard' | '/dashboard/guia' | '/dashboard/informacion';
};

export const MAIN_MENU_ITEMS: readonly MainMenuItem[] = [
  { name: 'index', title: 'Inicio', icon: 'home-outline', href: '/dashboard' },
  { name: 'guia', title: 'Guía', icon: 'script-text-outline', href: '/dashboard/guia' },
  {
    name: 'informacion',
    title: 'Información',
    icon: 'information-outline',
    href: '/dashboard/informacion',
  },
];
