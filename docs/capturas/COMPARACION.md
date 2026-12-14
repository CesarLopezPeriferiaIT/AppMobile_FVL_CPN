# Comparación diseño vs. implementación · AP DS v2

**Dispositivo:** Android físico, 1220×2712 · **Fecha:** 11 dic 2026 · **Rama:** `design-system/ap-v2`
**Referencia:** `AP_mockup_design_system_v2.html`, vista Android (`20-mockup-*`, `21-mockup-*`)

## 1. Conclusión

La implementación **reproduce el DS con fidelidad** en color, tipografía, campos, mensajes y botones. No hay regresiones visuales bloqueantes. Hay **3 diferencias menores**, todas atribuibles a decisiones ya aprobadas o a vacíos del DS.

## 2. Comparación por componente

| Componente | Mockup | Dispositivo | Veredicto |
|---|---|---|---|
| Tipografía | Aloevera en títulos, Gilroy en texto | Igual (`01-inicio`, `10-catalogo-01`) | ✅ |
| Paleta | Petróleo #023739, lima #95D31D, niebla | Igual; contraste calculado en vivo | ✅ |
| Botón primario | Petróleo, 48 px, píldora en Android | Igual (`10-catalogo-03`) | ✅ |
| Botón accent / secundario / danger | Lima con texto oscuro / borde sutil / crítico | Igual | ✅ |
| Botón deshabilitado | Gris sólido | Petróleo al 50 % de opacidad | 🟡 Tono similar, no idéntico |
| Campo con unidad | Etiqueta, valor y unidad «lpm» a la derecha | Igual (`10-catalogo-04`) | ✅ |
| Campo con error | Borde crítico y mensaje debajo | Igual | ✅ |
| Segmentado Sí/No | Seleccionado: fondo niebla y borde oscuro | Igual (`10-catalogo-05`) | ✅ |
| Checkbox | Casilla vacía con borde | Casilla petróleo con ícono de check de MaterialCommunityIcons | 🟡 Ícono mapeado (decisión aprobada) |
| Mensajes success/warning/critical/info | Fondo suave, ícono y título | Igual (`10-catalogo-06`) | ✅ |
| Contexto y progreso | Barra de visita y pasos «Paso 3 de 7» | Igual (`10-catalogo-07`) | ✅ |
| Pantalla de PIN | No existe en el DS | Tokens del DS (`01-inicio`) | 🟡 Componente propio (decisión aprobada) |

## 3. Hallazgos de la sesión

| Hallazgo | Acción |
|---|---|
| `app.config.ts` no cargaba los tokens (import sin extensión en ESM de Node), lo que impedía iniciar Metro | **Corregido** en `61fa025`, con prueba de regresión |
| La muestra `text.secondary` del catálogo mostraba el HEX del fondo | **Corregido** |
| Advertencias de expo-router: `patients`, `visit` y `outcomes` no existen como rutas en `_layout.tsx` | Previas a la migración (commit base); se dejan como deuda |
| El borde de los inputs (1,69:1) se percibe tenue también en el dispositivo | Confirma el incumplimiento AA ya reportado |

## 4. No cubierto

- iOS, porque no hay dispositivo disponible.
- Texto al 150 y 200 %, TalkBack y VoiceOver.
- Pantallas autenticadas (inicio, visita), porque requieren sesión con el backend.
