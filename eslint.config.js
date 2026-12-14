/**
 * ESLint configuration: Expo rules plus the FVL V1.0.7 restrictions
 * (no any, no classes, no console) and Prettier formatting.
 *
 * @author Juan David Romero
 * @version 1.0.0
 */

const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

const NO_CLASSES = 'El manual FVL exige estilo funcional: usa funciones y objetos, no clases.';

const CLASS_RESTRICTIONS = [
  { selector: 'ClassDeclaration', message: NO_CLASSES },
  { selector: 'ClassExpression', message: NO_CLASSES },
];

// Sistema de diseño: todo color, medida y fuente sale de src/design-system (tokens.json).
const DS_MESSAGE =
  'Use tokens de src/design-system (useTheme / makeStyles), no valores escritos a mano.';
const STYLE_KEYS =
  '^(fontSize|lineHeight|letterSpacing|padding\\w*|margin\\w*|gap|rowGap|columnGap|\\w*[rR]adius|\\w*Width|\\w*Height|width|height|top|right|bottom|left|inset|opacity|shadowOpacity|elevation)$';
const DS_RESTRICTIONS = [
  { selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]', message: `Color HEX: ${DS_MESSAGE}` },
  { selector: 'Literal[value=/^(rgb|rgba|hsl|hsla)\\(/]', message: `Color RGB/HSL: ${DS_MESSAGE}` },
  {
    selector: `Property[key.name=/${STYLE_KEYS}/][value.type='Literal'][value.raw=/^(?!0$)[0-9.]+$/]`,
    message: `Medida numérica: ${DS_MESSAGE}`,
  },
  {
    selector: `Property[key.name=/${STYLE_KEYS}/] > UnaryExpression[operator='-'] > Literal`,
    message: `Medida numérica: ${DS_MESSAGE}`,
  },
  {
    selector: "Property[key.name=/^(fontFamily|fontWeight)$/][value.type='Literal']",
    message: `Fuente o peso escrito a mano: use las variantes de <Text> o theme.text.`,
  },
  {
    selector: 'JSXAttribute[name.name=/^(size|width|height)$/] Literal[raw=/^[0-9]/]',
    message: `Tamaño fijo en JSX: use <Icon size> o theme.size.`,
  },
];

const FEATURE = './src/features/*';

// Límites entre capas: cada zona lista de dónde NO puede importar su `target`.
const LAYER_BOUNDARIES = [
  {
    target: `${FEATURE}/domain/**`,
    from: [
      `${FEATURE}/application/**`,
      `${FEATURE}/infrastructure/**`,
      `${FEATURE}/presentation/**`,
      './src/core/**',
      './src/shared/**',
      './src/types/**',
      './app/**',
    ],
    message: 'domain solo puede importar domain.',
  },
  {
    target: `${FEATURE}/application/**`,
    from: [
      `${FEATURE}/infrastructure/**`,
      `${FEATURE}/presentation/**`,
      './src/shared/**',
      './app/**',
    ],
    message: 'application no puede importar infrastructure, presentation, shared ni app.',
  },
  {
    target: `${FEATURE}/infrastructure/**`,
    from: [`${FEATURE}/presentation/**`, './src/shared/**', './app/**'],
    message: 'infrastructure no puede importar presentation, shared ni app.',
  },
  {
    target: './src/design-system/**',
    from: ['./src/features/**', './src/shared/**', './src/core/**', './app/**'],
    message: 'design-system es autónomo: no puede importar features, shared, core ni app.',
  },
  {
    target: './src/core/**',
    from: ['./src/features/**', './src/shared/**', './app/**'],
    message: 'core no puede importar features, shared ni app.',
  },
];

module.exports = defineConfig([
  expoConfig,
  prettierRecommended,
  {
    ignores: ['dist/*', 'ios/*', 'android/*', 'coverage/*', '.expo/*'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': ['error', ...CLASS_RESTRICTIONS],
      'import/no-restricted-paths': ['error', { zones: LAYER_BOUNDARIES }],
    },
  },
  {
    // Cero valores escritos a mano en la app: los tokens y el tema son la única fuente.
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    ignores: [
      'src/design-system/tokens/**',
      'src/design-system/theme/**',
      // Dimensiones intrínsecas de los PNG de marca, no medidas de diseño.
      'src/core/theme/brand-assets.ts',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...CLASS_RESTRICTIONS, ...DS_RESTRICTIONS],
    },
  },
  {
    // Las reglas puras no dependen de librerías: solo imports relativos (que la zona anterior limita a domain).
    files: ['src/features/*/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^[^.]',
              message: 'domain no puede importar paquetes externos (React, Expo, axios…).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/core/network/http-log.ts'],
    rules: {
      'no-console': 'off',
    },
  },
]);
