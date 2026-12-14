# Reporte final · Guía por voz (TTS)

**Rama:** `design-system/ap-v2` · **Fecha:** 11 dic 2026 · **Estado:** implementado y probado en Jest. Falta la validación en dispositivo, que requiere recompilar la app.

## 1. Resultado

| Indicador | Valor |
|---|---|
| Formularios integrados | **9** (ingreso por correo, código, registro, PIN para crear o confirmar, PIN para desbloquear, registro de gestante, búsqueda, desenlace y visita clínica de 25 pasos) |
| Motor | **expo-speech ~58.0.4** (nativo, licencia MIT, oficial de Expo), cargado de forma diferida; proveedor en la nube preparado pero inactivo |
| Campos sensibles protegidos | **126**: correo ×2, código, PIN ×2, 4 del desenlace y 117 variables de la visita clínica |
| Pruebas | 23 nuevas · suite total **1.242 pruebas pasan** |

| Commit | Etapa |
|---|---|
| `d47dcfb` | Servicio TTS, proveedores y configuración |
| `b43ae18` | Anuncios desde los campos del DS, control y `VoiceGuidedForm` |
| `0a64227` | Piloto: registro de gestante |
| `d9776df` | Resto de formularios |

## 2. Validación final

| Criterio | Estado | Evidencia |
|---|---|---|
| Con `TTS_ENABLED=false` no se carga el motor ni aparece el control | ✅ con matiz | Prueba «flag off». El paquete JS sigue en el bundle, pero no se importa ni se inicializa |
| El interruptor activa y desactiva al instante y la preferencia persiste | ✅ | Prueba «switch… persists» |
| Ningún campo sensible lee su valor | ✅ | Pruebas de ámbito sensible y de frases. Además, ningún valor escrito se lee nunca |
| No se acumulan lecturas al pasar rápido entre campos | ✅ | Cada lectura cancela la anterior y el foco espera 300 ms (prueba del servicio) |
| Build, lint y tests | ✅ | `tsc` sin errores, ESLint sin errores nuevos y 1.242 tests |

## 3. Limitaciones conocidas

1. **Hay que recompilar la app** (módulo nativo). La versión de desarrollo instalada hoy no trae el motor y oculta el control.
2. **No se probó en el dispositivo:** faltan la matriz de voces en español en Android e iOS y la prueba manual con TalkBack y VoiceOver.
3. **El flag es de compilación:** apagarlo exige publicar una nueva versión.
4. **Sin atajos de teclado web** (Alt+V, Esc): en móvil se usan el interruptor y Silenciar lectura.
5. **La visita clínica no lee el total de pasos**, porque el flujo se ramifica.
6. **Sin telemetría:** la app no tiene un sistema de analítica.

## 4. Pendientes `[POR CONFIRMAR]`

| # | Decisión | Responsable sugerido |
|---|---|---|
| 1 | Si se mantiene que en lo clínico solo se leen preguntas y errores, o si se define una lista blanca de opciones que sí se pueden leer | Equipo clínico y legal |
| 2 | Flag remoto para apagar la voz sin publicar una nueva versión (endpoint en Back_FVL_CPN) | Backend |
| 3 | Voz premium en la nube a través del backend (costo, latencia y uso sin conexión) | Producto |
