# Sistema de diseño · AP Design System v2 en Control Prenatal

**Regla única:** todo color, medida, radio, sombra, fuente y peso de la app sale de `src/design-system`. Ningún archivo de `app/` o `src/` puede escribir un HEX, un `rgb()`, un número de estilo ni una fuente a mano: ESLint lo bloquea.

| Pieza | Ubicación |
|---|---|
| Fuente única de tokens (W3C DTCG) | `src/design-system/tokens/tokens.json` |
| Tokens generados (no editar) | `src/design-system/tokens/tokens.generated.ts` |
| Tema en tiempo de ejecución | `src/design-system/theme/` (`useTheme`, `makeStyles`, `ThemeProvider`, tema de Paper) |
| Componentes | `src/design-system/components/` |
| Catálogo visual (solo desarrollo) | ruta `/design-system` · `src/design-system/catalog/catalog-screen.tsx` |
| Pruebas | `tests/design-system/` |
| Fuente del diseño | `../AP_Design_System_v2/AP_mockup_design_system_v2.html` y `AP_design_tokens_v2.json` |

---

## 1. Cómo usar los tokens

### Arquitectura en 3 niveles

| Nivel | Ejemplo | Quién lo usa |
|---|---|---|
| **Primitivo**: valor crudo del DS | `primitive.color.teal.950 = #023739`, `primitive.space.4 = 16` | Solo los tokens semánticos y de componente |
| **Semántico**: intención | `color.bg.brand`, `color.text.secondary`, `color.status.critical.fg`, `color.border.focus` | Pantallas y componentes |
| **De componente**: decisión de un componente | `component.button.primary.bg.pressed`, `component.field.border.invalid` | Componentes del DS |
| **Plataforma** | `touchMin` (44 pt iOS / 48 dp Android), `buttonRadius` (13 / 24), lectura 17 pt / 16 sp | Se resuelve sola según `Platform.OS` |

Un tema nuevo (por ejemplo oscuro) **solo cambia los semánticos**: los componentes no se tocan.

### En código

```tsx
import { makeStyles, Text, Button, Stack } from '../../design-system';

const useStyles = makeStyles((t) => ({
  card: {
    padding: t.space['4'],              // 16
    borderRadius: t.radius.lg,          // 18
    backgroundColor: t.color.bg.surface,
    borderColor: t.color.border.subtle,
    borderWidth: t.borderWidth.hairline,
    ...t.elevation.card,
  },
}));

export const Resumen = () => {
  const styles = useStyles();
  return (
    <Stack gap="3" style={styles.card}>
      <Text variant="titleSm">Signos vitales</Text>
      <Text variant="small" tone="secondary">Última toma hace 10 min</Text>
      <Button label="Registrar" onPress={...} />
    </Stack>
  );
};
```

### Escalas disponibles

| Familia | Tokens |
|---|---|
| Espaciado (ritmo de 4 px) | `space['0'|'1'|'2'|'3'|'4'|'5'|'6'|'8'|'10']` = 0, 4, 8, 12, 16, 20, 24, 32, 40 |
| Radios | `radius.sm` 10 (input) · `md` 13 (botón iOS, aviso) · `lg` 18 (card) · `xl` 24 (modal, botón Android) · `full` |
| Tipografía | `display` 31 · `title` 27 · `titleMd` 24 · `titleSm` 19 · `body`/`bodyStrong` 16-17 · `label`/`small` 14 · `caption`/`captionStrong`/`kicker` 12 |
| Familias | Aloevera (títulos) · Gilroy Regular/Bold (texto e interfaz) |
| Elevación | `none` · `card` · `raised` · `toast` · `modal` |
| Movimiento | `motion.duration.fast` 150 ms · `motion.easing.standard` (ease de CSS) · respeta "reducir movimiento" |

### Cambiar o agregar un token

1. Edite `src/design-system/tokens/tokens.json`. Use alias `{primitive.color...}` en lugar de repetir valores.
2. Ejecute `npm run tokens:build`.
3. `npm test` valida la sincronía (`tokens:check`), la plataforma y el contraste AA.

---

## 2. Catálogo de componentes

Abra la ruta **`/design-system`** en un build de desarrollo. Muestra todas las variantes y estados; *pressed* y *foco* se ven al presionar o al navegar con teclado.

| Familia | Componentes | Variantes y estados |
|---|---|---|
| Texto e íconos | `Text`, `Icon` | 11 variantes tipográficas, tonos semánticos; 23 íconos del DS mapeados a MaterialCommunityIcons |
| Acciones | `Button`, `IconButton`, `TextButton` | primary · accent · secondary · danger · ghost; default, pressed, focus, disabled, loading; ancho completo |
| Captura | `TextField`, `SearchField`, `SelectField` | obligatorio, unidad, ayuda, error, deshabilitado, multilínea, foco |
| Selección | `SegmentedControl`, `Checkbox`, `Chip` | seleccionado, error, deshabilitado, foco |
| Estados | `Pill`, `Count`, `Notice`, `ErrorText`, `OfflineBar`, `ProtocolBanner` | critical · warning · success · info · neutral |
| Superficies | `Card`, `QuickCard`, `ListCard`, `HeroCard`, `Avatar` | default · emergencia · presionable |
| Estructura | `Screen`, `Stack`, `ScreenIntro`, `SectionHeader`, `ContextBar`, `StepProgress`, `EmptyState`, `Disclosure`, `Divider` | — |
| Navegación | `AppHeader`, `BottomNav`, `Tabs` | iOS (chevrón, etiqueta subrayada) · Android (flecha, indicador) |
| Superposiciones | `Modal`, `Toast` | — |
| Datos | `DataTable` | encabezado, filas, scroll horizontal |

---

## 3. Lo que se debe hacer y lo que no

| ✅ Hacer | ❌ No hacer |
|---|---|
| Usar componentes del DS antes que estilos propios | Recrear un botón o un campo con `Pressable` + estilos |
| Tomar valores de `useTheme()` / `makeStyles` | Escribir `#023739`, `padding: 12`, `fontSize: 15`, `fontWeight: '700'` |
| Usar tokens semánticos (`color.text.secondary`) | Usar primitivos en pantallas (`primitive.color.sage['600']`) |
| Comunicar estados con ícono + texto + color | Depender solo del color |
| Texto petróleo sobre lima (`text.onAccent`) | Texto blanco sobre lima (1,81:1) |
| Una acción dominante por contexto | Dos botones primarios juntos |
| Etiqueta visible y unidad junto al valor | Usar el *placeholder* como etiqueta |
| Mantener la escala de texto del sistema (hasta 200 %) | `allowFontScaling={false}` |
| Áreas táctiles de 44 pt / 48 dp (`t.touchMin`) | Controles más pequeños sin `hitSlop` |
| Marcar con `// [NO DEFINIDO EN DS]` lo que el DS no cubre | Inventar colores o tamaños nuevos |

---

## 4. Cómo agregar un componente nuevo

1. **Confirme que el DS lo define.** Si no existe en `AP_Design_System_v2`, documéntelo como `[NO DEFINIDO EN DS]` y pida la definición antes de inventarlo.
2. **Tokens primero.** Agregue los tokens de componente en `tokens.json` (`component.<nombre>.*`) con alias a semánticos y ejecute `npm run tokens:build`.
3. **Implemente** en `src/design-system/components/<familia>.tsx`:
   - estilos con `makeStyles((t) => ...)`, sin literales;
   - props tipadas y `readonly`;
   - accesibilidad: `accessibilityRole`, `accessibilityState` (disabled, selected, checked, busy, expanded), etiqueta obligatoria cuando no hay texto visible, foco con `useFocusRing` + `focusRingStyle`, área táctil ≥ `t.touchMin`.
4. **Exporte** desde `components/index.ts`.
5. **Catálogo:** agregue todas sus variantes y estados en `catalog-screen.tsx`.
6. **Pruebas:** roles, estados y callbacks en `tests/design-system/components.test.tsx`; contraste en `tokens.test.ts` si agrega colores.
7. **Verifique:** `npm run tokens:check && npm run typecheck && npm run lint && npm test`.

---

## 5. Comandos

| Comando | Para qué |
|---|---|
| `npm run tokens:build` | Regenera `tokens.generated.ts` desde `tokens.json` |
| `npm run tokens:check` | Falla si el generado está desactualizado (CI) |
| `npm run lint` | Incluye la regla que bloquea valores escritos a mano |
| `npm test` | Pruebas de tokens, contraste y componentes |

---

## 6. Consolidación de valores del DS

El mockup usaba ~40 HEX, 22 tamaños de fuente y 29 radios fuera de sus tokens. Se consolidaron en escalas; la equivalencia de cada valor original está en el `$description` de cada token en `tokens.json`. Ejemplos:

| Original del mockup | Token |
|---|---|
| `#12383a`, `#173b3c`, `#143637` | `primitive.color.teal.900` (#163C3D, `--ink`) |
| `#edf2ef`, `#edf3f0`, `#edf4f0`, `#edf4f1`, `#edf5f0`, `#eef2f0`, `#f0f4f2`, `#f0f4f3`, `#f0f5f2` | `primitive.color.sage.50` (#EEF4F3, `--canvas`) |
| `#b8ccc5`, `#bdcec7`, `#bbcfc8`, `#bacfc3`, `#becdc7`, `#bfd9cb` | `primitive.color.sage.300` (#B7CCC4) |
| Radios 16, 17 y 18 px | `radius.lg` (18) |
| Tamaños 9, 10 y 11 px | `font.size.12` |
