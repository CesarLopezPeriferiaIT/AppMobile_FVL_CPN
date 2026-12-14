/**
 * Hook that loads institutional Aloevera and Gilroy font families with a safe
 * fallback to system fonts so startup never blocks on font loading errors.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import * as Font from 'expo-font';
import { useEffect, useState } from 'react';

// Las fuentes se empaquetan localmente para garantizar disponibilidad 100 % offline.
const APP_FONT_MAP = {
  'Aloevera-Regular': require('../../../assets/fonts/Aloevera-Regular.otf'),
  'Aloevera-SemiBold': require('../../../assets/fonts/Aloevera-SemiBold.otf'),
  'Gilroy-Regular': require('../../../assets/fonts/Gilroy-Regular.ttf'),
  'Gilroy-Bold': require('../../../assets/fonts/Gilroy-Bold.ttf'),
} as const;

export const useAppFonts = (): { readonly loaded: boolean } => {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    Font.loadAsync(APP_FONT_MAP)
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { loaded };
};
