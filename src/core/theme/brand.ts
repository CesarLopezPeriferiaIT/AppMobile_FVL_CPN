/**
 * Identity of this app: together with colors.ts, brand-assets.ts, the assets/
 * images and the .env, it is the only thing that changes when the template is
 * cloned for another FVL app. It has no React Native imports so app.config.ts can read it.
 *
 * @author Juan David Romero
 * @version 1.1.0
 */

// Extensión explícita: app.config.ts carga este archivo con ESM nativo de Node.
import { tokens } from '../../design-system/tokens/tokens.generated.ts';

export const brand = {
  appName: 'FVL',
  // Título de la pantalla inicial y del menú principal.
  title: 'Control Prenatal App',
  slug: 'fvl-app',
  // PENDIENTE: lo define FVL. Cambiarlo después de publicar invalida instalaciones y llaves del keychain.
  bundleId: 'co.fvl.app',
  tagline: 'Tu cuenta, en un solo lugar y de forma segura.',
  // Nombre de MaterialCommunityIcons (@expo/vector-icons) que se muestra en la cabecera del login.
  headerIcon: 'heart-pulse',
  // Etapa que acompaña la versión en el login ("Versión x.y.z (Beta)"); la versión sale de app.config.ts.
  releaseStage: 'Beta',
  // Colores nativos que se pintan antes de cargar JavaScript (ícono adaptativo de Android y splash).
  // [NO DEFINIDO EN DS] El DS no define el fondo del ícono adaptativo; se conserva el valor de Expo
  // hasta que FVL lo entregue.
  // eslint-disable-next-line no-restricted-syntax -- valor nativo pendiente de definición por FVL.
  androidIconBackground: '#E6F4FE',
  // Fondo del contenido móvil del DS (.phone-content), igual al de la pantalla inicial.
  splashBackground: tokens.semantic.color.bg.canvas,
  // PENDIENTE de confirmar con el diseño y FVL: tiempo mínimo visible de la pantalla inicial.
  splashMinDurationMs: 1500,
} as const;
