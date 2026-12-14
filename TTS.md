# Guía por voz (TTS) en formularios

Lee en voz alta el título, el paso, la etiqueta de cada campo, la selección y los errores mientras el usuario completa un formulario. Complementa la accesibilidad nativa: **se silencia sola si TalkBack o VoiceOver están activos**.

## 1. Cómo funciona

| Capa | Dónde | Qué hace |
|---|---|---|
| Configuración de la organización | `.env` → `EXPO_PUBLIC_TTS_ENABLED`, `EXPO_PUBLIC_TTS_FORMS` | Enciende el módulo y limita los formularios |
| Preferencia del usuario | Interruptor «Guía por voz» en una franja inferior (`VoiceGuidanceDock`) que aparece al llegar a la parte inferior del formulario (o de inmediato si cabe en pantalla; siempre visible con lector de pantalla) | Activa o desactiva la voz, guarda velocidad, volumen y voz |
| Servicio | `src/features/voice-guidance/application/tts-service.ts` | Cancela la lectura anterior, espera 300 ms en el foco y respeta el lector de pantalla |
| Motor | `infrastructure/native-tts-provider.ts` (expo-speech) | Voz nativa del dispositivo en `es-CO`, con respaldo en `es-419` y `es` |
| Eventos de los campos | `src/design-system/components/field-announcer.tsx` | Los campos del DS publican foco, selección y error; el DS no sabe nada de voz |
| Integración | `<VoiceGuidedForm>` | Conecta los campos de un formulario con la voz y lee el título |

## 2. Configuración

### Nivel 1: organización (variables de compilación)

```
EXPO_PUBLIC_TTS_ENABLED=true            # cualquier otro valor la apaga
EXPO_PUBLIC_TTS_FORMS=patient-register,clinical-visit   # vacío = todos
```

- Con la voz apagada no se inicializa el motor ni aparece el control.
- Cambiar estas variables **requiere publicar una nueva versión de la app**; no hay flag remoto.

| Id de formulario | Pantalla |
|---|---|
| `email-sign-in` | Ingreso por correo |
| `email-code` | Código de acceso |
| `registration` | Registro de usuario |
| `pin` | Crear, confirmar y desbloquear PIN |
| `patient-register` | Registro de gestante |
| `patient-search` | Buscar gestante |
| `outcome` | Desenlace obstétrico y neonatal |
| `clinical-visit` | Pasos P01 a P25 de la visita |

### Nivel 2: usuario

- **Interruptor** «Guía por voz» (rol `switch`), botón **Silenciar lectura** y **Ajustes de voz**: activación, velocidad (0.5x a 2x), volumen (bajo, medio, alto), voz en español y **Probar voz**.
- La preferencia se guarda en el dispositivo (`secureStorage`, clave `voice-guidance.preferences`). **Por defecto está desactivada.**
- En las pantallas de PIN no se muestra el control, para no estorbar el teclado; la preferencia igual aplica.

## 3. Qué se lee y qué no

| Evento | Se lee |
|---|---|
| Entrar al formulario | Título e instrucción |
| Paso de la visita | «Paso 3: Signos vitales» (el flujo se ramifica: no hay total fijo) |
| Foco en un campo | Etiqueta, «obligatorio», ayuda y formato |
| Selección | «Opción seleccionada»; en campos sensibles, sin decir cuál |
| Error | Al perder el foco: el mensaje del campo. Al enviar: «Hay N campos por corregir» y el primero |

**Nunca se lee:**
- Lo que el usuario escribe, en ningún campo.
- En campos **sensibles**, ni la ayuda ni el formato (pueden incluir datos personales) ni la opción elegida.

## 4. Habilitar un formulario nuevo

1. Envuelva el contenido del formulario:

```tsx
<VoiceGuidedForm
  formId="mi-formulario"
  title={FORM_TITLE}             // el mismo texto que se ve en pantalla
  instruction={FORM_INSTRUCTION}
  submitErrors={submitErrors}    // lista nueva tras cada envío
  liveMessage={statusMessage}    // aviso o error general ya visible
>
  …campos del DS…
</VoiceGuidedForm>
```

2. Use los campos del DS (`TextField`, `SelectField`, `SegmentedControl`, `Checkbox`, `Chip` con `groupLabel`, `DatePickerField`). Se conectan solos.
3. **No escriba textos nuevos para la voz:** reutilice las constantes que ya muestra la pantalla.
4. Agregue el id a la tabla de la sección 2.

## 5. Marcar campos sensibles

- **Un campo:** `<TextField sensitive … />` (también `SelectField` y `SegmentedControl`). Los campos con `secureTextEntry` ya son sensibles.
- **Un formulario completo** (datos clínicos): `<VoiceGuidedForm sensitive>`.
- Hoy son sensibles: el correo y el código de acceso, el PIN, el desenlace y toda la visita clínica.

## 6. Cambiar de proveedor

- `TTSProvider` es la interfaz (`isSupported`, `speak`, `cancel`, `getVoices`).
- `createCloudTTSProvider` está preparado para una voz premium. `[POR CONFIRMAR]` Debe pasar por el backend, que guarda las credenciales: **ninguna clave puede ir en la app**.
- Para usarlo, pase `createService` a `VoiceGuidanceProvider` con el proveedor nuevo.

## 7. Requisitos y limitaciones

- **expo-speech es un módulo nativo:** hay que **recompilar e instalar la app** (`npx expo run:android` / `run:ios` o un build de EAS). En un binario anterior, el control simplemente no aparece.
- El paquete JS de expo-speech queda dentro del bundle aunque la variable esté apagada; con la voz apagada, solo no se carga ni se inicializa.
- Las voces disponibles dependen del motor TTS del dispositivo. Si no hay voz en español, el sistema usa la predeterminada.
- Los atajos de teclado de web (Alt+V, Esc) no aplican en móvil; los reemplazan el interruptor y el botón Silenciar lectura.

## 8. Pruebas

```powershell
npx jest tests/features/voice-guidance
```

Las pruebas cubren las reglas, el servicio (cancelación, espera de 300 ms, interruptor, lector de pantalla y cambio de proveedor), el piloto de registro de gestante, el flag apagado, el equipo sin motor de voz, la lista de formularios y la privacidad clínica.
