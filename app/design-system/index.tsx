/**
 * Route /design-system: visual catalog of the design system, available only in
 * development builds. Production builds redirect to the start screen.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';

import { DesignSystemCatalog } from '../../src/design-system/catalog/catalog-screen';

export default function DesignSystemRoute(): ReactElement {
  return __DEV__ ? <DesignSystemCatalog /> : <Redirect href="/" />;
}
