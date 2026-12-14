/**
 * GENERADO por scripts/build-tokens.mjs a partir de tokens.json. NO editar a mano:
 * cambie tokens.json y ejecute npm run tokens:build.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export const tokens = {
  primitive: {
    color: {
      teal: {
        '100': '#CCE2DA',
        '800': '#075457',
        '900': '#163C3D',
        '950': '#023739',
      },
      sage: {
        '25': '#F8FAF9',
        '50': '#EEF4F3',
        '100': '#EAF1ED',
        '200': '#DCE6E3',
        '300': '#B7CCC4',
        '400': '#91B2A1',
        '600': '#566D6D',
      },
      white: '#FFFFFF',
      transparent: '#00000000',
      whiteAlpha15: '#FFFFFF26',
      lime: {
        '50': '#F0F8DE',
        '400': '#A4E52C',
        '500': '#95D31D',
      },
      red: {
        '50': '#FFF0F1',
        '100': '#F0D7D8',
        '700': '#B42337',
        '900': '#7C2331',
      },
      amber: {
        '50': '#FFF5DD',
        '700': '#805500',
      },
      green: {
        '50': '#E9F6EE',
        '700': '#176342',
      },
      blue: {
        '50': '#EDF5FB',
        '500': '#377E9C',
        '700': '#215E83',
      },
      shadow: '#023739',
      overlay: '#032C2F65',
    },
    font: {
      family: {
        headingRegular: 'Aloevera-Regular',
        headingSemibold: 'Aloevera-SemiBold',
        bodyRegular: 'Gilroy-Regular',
        bodyBold: 'Gilroy-Bold',
      },
      size: {
        '12': 12,
        '14': 14,
        '16': 16,
        '17': 17,
        '19': 19,
        '24': 24,
        '27': 27,
        '31': 31,
        '48': 48,
      },
      lineHeight: {
        tight: 1.2,
        snug: 1.4,
        normal: 1.45,
        relaxed: 1.6,
      },
      letterSpacing: {
        tight: -0.7,
        normal: 0,
        wide: 1,
      },
    },
    space: {
      '0': 0,
      '1': 4,
      '2': 8,
      '3': 12,
      '4': 16,
      '5': 20,
      '6': 24,
      '8': 32,
      '10': 40,
    },
    radius: {
      sm: 10,
      md: 13,
      lg: 18,
      xl: 24,
      full: 999,
    },
    borderWidth: {
      hairline: 1,
      thick: 2,
      focus: 3,
    },
    size: {
      progressBar: 3,
      iconXs: 13,
      iconSm: 18,
      iconMd: 21,
      iconXl: 48,
      checkbox: 20,
      avatar: 38,
      control: 48,
      touchIos: 44,
      touchAndroid: 48,
      textareaMin: 95,
      quickCardMin: 106,
      modalMaxWidth: 420,
      viewport: 390,
    },
    opacity: {
      disabled: 0.5,
      decorative: 0.55,
    },
    duration: {
      fast: 150,
    },
    easing: {
      standard: [0.25, 0.1, 0.25, 1],
    },
  },
  semantic: {
    color: {
      bg: {
        canvas: '#F8FAF9',
        subtle: '#EEF4F3',
        muted: '#EAF1ED',
        surface: '#FFFFFF',
        brand: '#023739',
        brandHover: '#075457',
        accent: '#95D31D',
        accentHover: '#A4E52C',
        accentSoft: '#F0F8DE',
        criticalStrong: '#7C2331',
        overlay: '#032C2F65',
        onBrandSubtle: '#FFFFFF26',
      },
      text: {
        primary: '#163C3D',
        secondary: '#566D6D',
        brand: '#023739',
        onBrand: '#FFFFFF',
        onBrandMuted: '#CCE2DA',
        onAccent: '#023739',
        onCritical: '#FFFFFF',
        onCriticalMuted: '#FFF0F1',
      },
      border: {
        subtle: '#DCE6E3',
        default: '#B7CCC4',
        strong: '#91B2A1',
        brand: '#023739',
        focus: '#377E9C',
        critical: '#B42337',
        criticalSoft: '#F0D7D8',
      },
      icon: {
        muted: '#91B2A1',
      },
      status: {
        critical: {
          fg: '#B42337',
          bg: '#FFF0F1',
        },
        warning: {
          fg: '#805500',
          bg: '#FFF5DD',
        },
        success: {
          fg: '#176342',
          bg: '#E9F6EE',
        },
        info: {
          fg: '#215E83',
          bg: '#EDF5FB',
        },
        neutral: {
          fg: '#566D6D',
          bg: '#EAF1ED',
        },
      },
      shadow: '#023739',
    },
    typography: {
      display: {
        fontFamily: 'Aloevera-SemiBold',
        fontSize: 31,
        lineHeight: 1.2,
        letterSpacing: -0.7,
      },
      title: {
        fontFamily: 'Aloevera-SemiBold',
        fontSize: 27,
        lineHeight: 1.2,
        letterSpacing: -0.7,
      },
      titleMd: {
        fontFamily: 'Aloevera-SemiBold',
        fontSize: 24,
        lineHeight: 1.2,
        letterSpacing: 0,
      },
      titleSm: {
        fontFamily: 'Gilroy-Bold',
        fontSize: 19,
        lineHeight: 1.2,
        letterSpacing: 0,
      },
      body: {
        fontFamily: 'Gilroy-Regular',
        fontSize: 16,
        lineHeight: 1.45,
        letterSpacing: 0,
      },
      bodyStrong: {
        fontFamily: 'Gilroy-Bold',
        fontSize: 16,
        lineHeight: 1.45,
        letterSpacing: 0,
      },
      label: {
        fontFamily: 'Gilroy-Bold',
        fontSize: 14,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      small: {
        fontFamily: 'Gilroy-Regular',
        fontSize: 14,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      caption: {
        fontFamily: 'Gilroy-Regular',
        fontSize: 12,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      captionStrong: {
        fontFamily: 'Gilroy-Bold',
        fontSize: 12,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      kicker: {
        fontFamily: 'Gilroy-Bold',
        fontSize: 12,
        lineHeight: 1.4,
        letterSpacing: 1,
      },
    },
    elevation: {
      none: {
        color: '#023739',
        offsetX: 0,
        offsetY: 0,
        blur: 0,
        opacity: 0,
        elevation: 0,
      },
      card: {
        color: '#023739',
        offsetX: 0,
        offsetY: 3,
        blur: 8,
        opacity: 0.012,
        elevation: 1,
      },
      raised: {
        color: '#023739',
        offsetX: 0,
        offsetY: 6,
        blur: 24,
        opacity: 0.031,
        elevation: 2,
      },
      toast: {
        color: '#023739',
        offsetX: 0,
        offsetY: 5,
        blur: 18,
        opacity: 0.2,
        elevation: 6,
      },
      modal: {
        color: '#023739',
        offsetX: 0,
        offsetY: 20,
        blur: 60,
        opacity: 0.2,
        elevation: 12,
      },
    },
  },
  platform: {
    ios: {
      touchMin: 44,
      readingSize: 17,
      buttonRadius: 13,
    },
    android: {
      touchMin: 48,
      readingSize: 16,
      buttonRadius: 24,
    },
  },
  component: {
    button: {
      primary: {
        bg: {
          default: '#023739',
          pressed: '#075457',
        },
        fg: '#FFFFFF',
        border: '#023739',
      },
      accent: {
        bg: {
          default: '#95D31D',
          pressed: '#A4E52C',
        },
        fg: '#023739',
        border: '#95D31D',
      },
      secondary: {
        bg: {
          default: '#FFFFFF',
          pressed: '#EEF4F3',
        },
        fg: '#023739',
        border: '#B7CCC4',
      },
      danger: {
        bg: {
          default: '#B42337',
          pressed: '#7C2331',
        },
        fg: '#FFFFFF',
        border: '#B42337',
      },
      ghost: {
        bg: {
          default: '#00000000',
          pressed: '#EEF4F3',
        },
        fg: '#023739',
        border: '#00000000',
      },
      minHeight: 48,
      paddingX: 16,
      paddingY: 12,
      gap: 8,
      iconSize: 18,
      disabledOpacity: 0.5,
    },
    field: {
      bg: {
        default: '#FFFFFF',
        disabled: '#EEF4F3',
      },
      border: {
        default: '#B7CCC4',
        focus: '#377E9C',
        invalid: '#B42337',
        disabled: '#DCE6E3',
      },
      radius: 10,
      minHeight: 48,
      paddingX: 12,
      gap: 8,
    },
    selection: {
      bg: {
        default: '#FFFFFF',
        selected: '#EEF4F3',
      },
      border: {
        default: '#B7CCC4',
        selected: '#023739',
      },
    },
    chip: {
      bg: {
        default: '#FFFFFF',
        selected: '#023739',
      },
      fg: {
        default: '#163C3D',
        selected: '#FFFFFF',
      },
      border: {
        default: '#DCE6E3',
        selected: '#023739',
      },
    },
    card: {
      bg: '#FFFFFF',
      border: '#DCE6E3',
      radius: 18,
      padding: 16,
      emergency: {
        bg: '#FFF0F1',
        border: '#F0D7D8',
        fg: '#7C2331',
      },
    },
    notice: {
      radius: 13,
      padding: 16,
    },
    progress: {
      pending: '#DCE6E3',
      done: '#023739',
    },
    bottomNav: {
      bg: {
        ios: '#FFFFFF',
        android: '#EEF4F3',
      },
      indicator: '#CCE2DA',
      fg: {
        default: '#566D6D',
        active: '#023739',
      },
    },
    modal: {
      radius: 24,
      padding: 32,
    },
    toast: {
      bg: '#023739',
      fg: '#FFFFFF',
      radius: 13,
    },
  },
} as const;

export type Tokens = typeof tokens;
