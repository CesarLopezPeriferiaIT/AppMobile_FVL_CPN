/**
 * Brand pieces of the authentication screens: the app icon (PIN, login and
 * launch screen) and the partner logos, program logo and version label shared
 * by the login and the launch screen.
 * The images come from core/theme/brand-assets.ts; a missing one is hidden.
 * Sizes, spacing and colors come from the design system.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { Image, View } from 'react-native';

import { brand, brandAssets, type BrandLogo } from '../../../../core/theme';
import { Icon, makeStyles, Text, tokens, type Theme } from '../../../../design-system';
import { appVersionLabel } from '../app-version';

// Ícono genérico de la app (120 pt): dos íconos XL más un paso de espacio 6 del DS.
const appIconSize = (t: Pick<Theme, 'size' | 'space'>): number => t.size.iconXl * 2 + t.space['6'];

// PENDIENTE: el círculo del ícono mide unos 132 pt en las pantallas de PIN del Figma; el PNG trae margen.
// 144 pt = tres íconos XL del DS.
export const PIN_ICON_SIZE = tokens.primitive.size.iconXl * 3;

const useStyles = makeStyles((t) => ({
  branding: {
    alignItems: 'center',
    gap: t.space['3'],
    marginTop: t.space['3'],
  },
  partnerLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space['6'],
  },
  iconFallback: {
    width: appIconSize(t),
    height: appIconSize(t),
    borderRadius: t.radius.full,
    backgroundColor: t.color.bg.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

const Logo = ({ logo }: { readonly logo: BrandLogo }): ReactElement => (
  <Image
    source={logo.source}
    // Dimensiones intrínsecas del PNG de marca (brand-assets.ts), no medidas de diseño.
    style={{ width: logo.width, height: logo.height }}
    resizeMode="contain"
    accessible
    accessibilityRole="image"
    accessibilityLabel={logo.label}
  />
);

const AppIconFallback = (): ReactElement => {
  const styles = useStyles();
  return (
    // Mientras llega el ícono de la app se muestra el ícono genérico de brand.ts.
    <View style={styles.iconFallback} importantForAccessibility="no-hide-descendants">
      <Icon name={brand.headerIcon} size="xl" tone="onBrand" />
    </View>
  );
};

export const AppIcon = ({ size }: { readonly size?: number }): ReactElement =>
  brandAssets.appIcon ? (
    <Logo
      logo={size ? { ...brandAssets.appIcon, width: size, height: size } : brandAssets.appIcon}
    />
  ) : (
    <AppIconFallback />
  );

// Logos aliados, logo del programa y versión: los comparten el login y la pantalla inicial.
export const PartnerLogos = (): ReactElement | null => {
  const styles = useStyles();
  return brandAssets.partnerLogos.length > 0 ? (
    <View style={styles.partnerLogos}>
      {brandAssets.partnerLogos.map((logo) => (
        <Logo key={logo.label} logo={logo} />
      ))}
    </View>
  ) : null;
};

export const ProgramLogo = (): ReactElement | null =>
  brandAssets.programLogo ? <Logo logo={brandAssets.programLogo} /> : null;

export const VersionLabel = (): ReactElement | null => {
  const versionLabel = appVersionLabel();
  return versionLabel ? (
    <Text variant="body" tone="brand">
      {versionLabel}
    </Text>
  ) : null;
};

export const LoginBranding = (): ReactElement => {
  const styles = useStyles();
  return (
    <View style={styles.branding}>
      <PartnerLogos />
      <ProgramLogo />
      <VersionLabel />
      <AppIcon />
    </View>
  );
};
