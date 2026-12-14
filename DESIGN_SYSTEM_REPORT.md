# Reporte final · AP Design System v2 en Control Prenatal

**Rama:** `design-system/ap-v2` · **Fecha:** 11 dic 2026 · **Estado:** fases 3, 4 y 5 completas. Comparación en Android hecha; iOS pendiente.

## 1. Resultado

| Indicador | Valor |
|---|---|
| Tokens | **213**: 85 primitivos, 55 semánticos, 67 de componente y 6 de plataforma |
| Componentes | **37** (más 2 utilidades: `FieldLabel` y `FieldMessages`) |
| Pantallas migradas | **18 rutas** y 38 archivos de presentación: **274 valores escritos a mano → 0** |
| Incumplimientos de contraste AA | **0 en texto** · **6 combinaciones de interfaz < 3:1** (4 tokens) |
| Pruebas | 101 suites, **1.205 tests pasan** (1.154 previos + 51 del DS) |

| Commit | Contenido |
|---|---|
| `f823827` | Commit base con el trabajo en curso, previo a la migración |
| `87b59bf` | Fase 3: tokens DTCG, generador, tema y capa de compatibilidad |
| `add382a` | Fase 4: componentes, catálogo `/design-system` y regla de lint |
| `bbede6d` | Fase 5: migración de pantallas |

## 2. Validación final

| Criterio | Estado | Evidencia |
|---|---|---|
| Cada color, fuente y espaciado del DS existe como token | ✅ | `tokens.json`; la equivalencia de cada HEX está en `$description` |
| La búsqueda de HEX, RGB y px da 0 resultados fuera de los tokens | ✅ con 1 excepción | Única excepción: `brand.ts` → `androidIconBackground` (ver §5) |
| Cada componente tiene todos sus estados en el catálogo | ✅ | Ruta `/design-system`; *pressed* y foco son interactivos |
| Los temas claro y oscuro cambian sin errores | ⚠️ Solo claro | El oscuro es `[NO DEFINIDO EN DS]`; la arquitectura ya lo soporta |
| El build, el lint y los tests pasan | ✅ con matiz | `tsc` ✅ · tests ✅ · regla DS 0 errores · el lint global arrastra deuda previa (§6) |
| Capturas comparativas diseño vs. implementación | ✅ Android | `docs/capturas/COMPARACION.md`: fiel al DS, 3 diferencias menores; iOS pendiente |

## 3. Inconsistencias del DS (reportadas, no corregidas en el DS)

1. **Tokens oficiales incompletos.** `AP_design_tokens_v2.json` define 15 colores, 4 tamaños de fuente y 4 radios. El mockup usa ~40 HEX, 22 tamaños y 29 radios más. Se consolidaron en escalas (ver `DESIGN_SYSTEM.md` §6).
2. **Valores casi duplicados:** 12 variantes del fondo «niebla», 6 bordes y 4 tonos de texto oscuro.
3. **Conflicto de radio del botón:** el JSON dice 13; en Android es 24. Se resolvió por plataforma.
4. **Espaciado fuera del ritmo de 4 px** (5, 6, 7, 9, 13, 15, 17, 21 y 25 px). Se ajustó a la escala.
5. **Estados faltantes:** *pressed* de secondary, ghost y danger; carga (*loading*); foco solo como contorno global. Los que se agregaron están marcados `[NO DEFINIDO EN DS]` en `tokens.json`.
6. **Hover global del mockup:** `.button:hover` aplica el petróleo oscuro también a secondary, ghost y danger. Parece un error del mockup y no se replicó.
7. **Alcance:** el DS es de **Atención al Parto** y su estado es *«Propuesta para validación»*. Se aplicó a **Control Prenatal** con la aprobación de este proyecto.

## 4. Combinaciones sin contraste AA

**Texto:** las 22 combinaciones texto/fondo cumplen 4,5:1. El test `tokens.test.ts` lo verifica en cada build.

**Componentes de interfaz** (criterio 1.4.11, mínimo 3:1). Se implementaron tal cual y se reportan al dueño del DS:

| Token | Dónde | Ratio | Impacto |
|---|---|---|---|
| `border.default` #B7CCC4 / blanco | Borde de input, select y segmented, y botón secundario | 1,69:1 | 🔴 El límite del campo no se distingue |
| `border.subtle` #DCE6E3 / blanco | Barra de paso pendiente | 1,27:1 | 🟠 El progreso pendiente no se percibe |
| `icon.muted` #91B2A1 / canvas | Ícono de estado vacío | 2,20:1 | 🟡 Es decorativo |
| `bg.accent` #95D31D / blanco | Lima usada como indicador | 1,81:1 | 🟡 No se usa como indicador hoy |

La prueba `reports the DS gap` falla a propósito cuando el DS corrija estos valores, para que se actualice el reporte.

## 5. Elementos `[NO DEFINIDO EN DS]`

| Elemento | Decisión tomada |
|---|---|
| Tema oscuro | No implementado; `themes` está listo para agregarlo |
| Degradados (cabecera y botón de emergencia) | Petróleo → petróleo hover y crítico → crítico intenso, solo con tokens |
| Fondo del ícono adaptativo de Android | Se conserva `#E6F4FE` de Expo, con excepción de lint documentada |
| *Pressed* de secondary, ghost y danger | `bg.subtle`, `bg.subtle` y `red.900` |
| Fuente monoespaciada (pantalla de configuración) | `bodyStrong` |
| Indicador de carga | `ActivityIndicator` con el color del tema |
| Superficie translúcida (`safe-blur-surface`) | Superficie sólida |
| Medidas compuestas: 48, 56 y 60 px de margen superior; botón de emergencia de 172 px; lista de años de 240 px; teclas del PIN | Sumas de tokens, para no alterar el layout |
| PIN pad, date picker y bottom sheet | Se mantienen como componentes propios, estilizados solo con tokens |

## 6. Deuda pendiente

| # | Pendiente | Prioridad |
|---|---|---|
| 1 | **Capturas en iOS** y con texto al 150 y 200 % (Android al 100 % ya está hecho) | Alta |
| 2 | **Revisión visual en dispositivo** de los cambios visibles (§7) | Alta |
| 3 | **Validación con lectores de pantalla** (TalkBack y VoiceOver); el mismo DS la deja pendiente | Alta |
| 4 | Definir con el dueño del DS los 4 tokens de contraste insuficiente | Media |
| 5 | Retirar la capa `src/core/theme` (`colors`, `designTokens`): solo la usan `tests/core/theme` y el tipo `SemanticTone` del dominio | Media |
| 6 | Adoptar el layout de inicio del DS (QuickCards, HeroCard, ListCards), que cambia textos y requiere aprobación de producto | Media |
| 7 | Deuda de lint previa, ajena al DS: ~6.000 errores Prettier por CRLF de Windows, 2 `set-state-in-effect`, 3 `no-restricted-paths`, 5 BOM y 1 `no-unused-vars` | Media |
| 8 | Reemplazar `TextInput`, `Dialog` y `Portal` de Paper en el date picker cuando el DS defina un selector de fecha | Baja |

## 7. Cambios visibles a revisar en el dispositivo

- **Fondo de pantalla:** pasa de `#EEF4F3` a `#F8FAF9` (fondo del contenido móvil del DS).
- **Tipografía:** la escala se ajustó a los pasos del DS (por ejemplo, 13 → 14, 15 → 16/17 y 32-40 → 31). Los dígitos del PIN ahora usan Aloevera.
- **Radios de campos:** pasan de 24-26 a 10 (`radius.input` del DS). Los botones usan 13 en iOS y 24 en Android.
- **Mensajes de error (`Notice`):** pasan del lima a rosa crítico con ícono. Los avisos de sincronización usan info y warning.
- **Navegación inferior:** es el `BottomNav` del DS (indicador en Android, etiqueta subrayada en iOS).
- **Tarjetas de protocolo de emergencia:** usan la variante `emergency` (fondo rosa, borde suave).
- **Campos clínicos:** la etiqueta y la unidad se ven por separado («Peso» + «kg»).
- **Errores en línea:** se alinean a la izquierda, junto al campo.
- **Ícono de los botones:** se ubica a la izquierda del texto.
