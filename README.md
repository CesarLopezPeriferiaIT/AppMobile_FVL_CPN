# Plantilla de login FVL

App móvil en Expo (React Native + TypeScript) que sirve de base de ingreso para las apps de FVL (HPP, AP, CPN): registro en una pantalla aparte (correo, rol, departamento, municipio, términos y autorización de datos, con confirmación del correo), inicio de sesión con correo y código de 6 caracteres enviado al correo (sin contraseña), PIN local de 4 dígitos por dispositivo para el acceso diario sin conexión, sesión de 60 días y base local cifrada con cola de sincronización.

## Requisitos

- Node.js 22 y npm 10.
- Xcode (simulador iOS) o Android Studio (emulador), para los builds de desarrollo.
- Un backend accesible (local o remoto) para la renovación de sesión, el cierre de sesión y la API Key de la instalación. El envío y la verificación del código usan `POST /auth/login` y `POST /auth/login/code`.

## Instalar y correr

```bash
npm install            # aplica patches/ automáticamente (postinstall)
cp .env.example .env   # completar EXPO_PUBLIC_APP_ENV y EXPO_PUBLIC_API_HOST
npx expo start
```

Metro lee `.env` solo al arrancar: después de cambiarlo, reiniciar con `npx expo start -c`.

## Variables de entorno

Ambas son obligatorias; si falta una o es inválida, la app no arranca y muestra "Configuración inválida". Quedan dentro del binario: nunca deben llevar credenciales, tokens ni API Keys.

```bash
# Ambiente del backend al que apunta la app: dev, qas o prd
EXPO_PUBLIC_APP_ENV=dev

# Host del backend sin barra final (https:// obligatorio en qas y prd)
EXPO_PUBLIC_API_HOST=http://localhost:3000
```

`EXPO_PUBLIC_HTTP_LOG` es **temporal y opcional**, solo para depurar contra el backend local: con `true` y `EXPO_PUBLIC_APP_ENV=dev` imprime en la consola de Metro una línea por petición HTTP (método, ruta, estado, duración y `error.codigo`), nunca cuerpos, cabeceras, tokens ni correos. Se retira antes de compilar para qas o prd.

## Sincronización con Back_FVL_CPN

La información clínica se guarda primero en la base local y en la cola `outbox`. Con `EXPO_PUBLIC_CPN_API_HOST` configurado, la cola sube a Back_FVL_CPN en tres momentos: al iniciar sesión, al volver la red y al regresar la app a primer plano. Si esa variable está vacía, los datos se quedan en el teléfono hasta que se configure.

- **Envío por lotes:** cada ciclo envía lotes de hasta 25 operaciones a `POST /sync/push-batch`, cifrados con OpenPGP, firmados con la misma API Key y el mismo token de la sesión, y con renovación de la sesión ante un 401. Cada lote lleva el identificador estable de la instalación.
- **Una operación por cambio:** cada entrada de la cola se convierte en una operación del contrato (`src/features/offline/domain/cpn-sync-operation.ts`). Cada operación lleva el tipo de entidad del servidor, su id, el orden de sincronización (1 a 5), la huella SHA-256 del contenido y, en las actualizaciones, la versión de fila conocida.
- **Resultado de cada operación:**
  - `APLICADA` o `DUPLICADA_IDEMPOTENTE`: sale de la cola y la fila local pasa a `SYNCED` con la versión de fila del servidor.
  - `CONFLICTO`: gana el servidor (política provisional, pendiente de FVL).
  - `RECHAZADA_VALIDACION`: queda como fallida con el código del servidor.
  - Sin red: el lote queda pendiente sin gastar intentos.
  - Error 5xx: se reintenta con espera creciente.
- **Estado de cada fila:** una fila sigue `PENDING` mientras otra operación de la cola la mencione, por ejemplo una visita con su cierre todavía sin enviar.
- **Pendiente:** la descarga de cambios (`GET /sync/pull-changes`) aún no está implementada.


**Versión de reglas en los eventos.** Cada evento clínico viaja con `parametroVersionId` y `contenidoVersionId`. Las reglas embebidas usan los mismos ids que publica el servidor (`src/features/rules-engine/domain/seed-version-ids.ts`), así el servidor puede guardar datación (P01) y riesgo (P03). Los ids locales de builds anteriores (`param-seed-v1.0.0`, `rules-seed-v1.0.0`) se traducen al enviar.

## Verificar

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Metro (`expo start`) |
| `npm run ios` / `npm run android` | Build de desarrollo e instalación en simulador o emulador |
| `npm run prebuild` | Genera `ios/` y `android/` (no se versionan) |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run lint` | ESLint, incluidos los límites entre capas |
| `npm run format` / `npm run format:check` | Prettier |
| `npm test` / `npm run test:coverage` | Jest, con umbral de cobertura del 80 % |

## Convenciones

- Cada feature tiene `domain/`, `application/`, `infrastructure/` y `presentation/`; los puertos de un feature van juntos en `application/ports.ts`.
- El `StyleSheet.create` va al final del archivo de la pantalla o componente; un `*.styles.ts` aparte solo si lo importan dos o más archivos.
