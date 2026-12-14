/**
 * Bottom tabs of the main menu: home, guide and information. The tab bar is
 * the design system `BottomNav` (Android: indicator pill, iOS: underlined
 * active label).
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Stack, Tabs } from 'expo-router';
import type { ComponentProps, ReactElement } from 'react';

import { BottomNav, type NavItem } from '../../../design-system';
import { MAIN_MENU_ITEMS, type MainMenuItem } from './main-menu-items';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const NAV_ITEMS: readonly NavItem<MainMenuItem['name']>[] = MAIN_MENU_ITEMS.map((item) => ({
  key: item.name,
  label: item.title,
  icon: item.icon,
}));

const isMenuTab = (name: string): name is MainMenuItem['name'] =>
  NAV_ITEMS.some((item) => item.key === name);

// Mismo comportamiento que la barra por defecto: emite tabPress y solo navega si cambia de pestaña.
const DashboardTabBar = ({ state, emitter, navigateToTab }: TabBarProps): ReactElement => {
  const focusedName = state.routes[state.index]?.name ?? '';
  const active = isMenuTab(focusedName) ? focusedName : 'index';

  const onChange = (name: MainMenuItem['name']): void => {
    const route = state.routes.find((candidate) => candidate.name === name);
    if (!route) {
      return;
    }
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (name !== focusedName && !event.defaultPrevented) {
      navigateToTab(route.key);
    }
  };

  return <BottomNav items={NAV_ITEMS} active={active} onChange={onChange} />;
};

export const DashboardTabs = (): ReactElement => (
  <>
    <Stack.Screen options={{ statusBarStyle: 'dark' }} />
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <DashboardTabBar {...props} />}>
      {MAIN_MENU_ITEMS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
          }}
        />
      ))}
    </Tabs>
  </>
);
