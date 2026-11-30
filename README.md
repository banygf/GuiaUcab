# GuiaUCAB · Expo (React Native)

Versión nativa de la app web de `../src`, escrita con componentes de React Native (`View`, `Text`, `Pressable`, `ScrollView`, `TextInput`, `Modal`, `Image`) en lugar de HTML/Tailwind.

## Ejecutar

```bash
cd mobile
npm install        # o pnpm install
npx expo start     # escanea el QR con Expo Go, o pulsa a / i para emulador
npm run typecheck  # tsc --noEmit
```

## Equivalencias web → nativo

| Web | Nativo |
| --- | --- |
| `div`, `section`, `article` | `View` |
| `p`, `h1`–`h4`, `span` | `Text` (componente `Txt`) |
| `button` | `Pressable` (`Btn`, `Chip`, `RoundBtn`) |
| `input`, `textarea` | `TextInput` (`Field`) |
| `select` | `Modal` con hoja inferior (`Select`, `SelectOrType`) |
| `overflow-x-auto` con flechas | `ScrollView horizontal` (`ScrollRow`) |
| `img` | `Image` |
| Tailwind / `theme.css` | `StyleSheet` en línea + paleta en `src/theme.tsx` (claro/oscuro) |
| `sonner` toasts | `toast` / `ToastHost` en `src/ui.tsx` |
| Recharts | barras con `react-native-svg` (`Bars` en `src/media.tsx`) |
| `<input type=file>` | `expo-image-picker`, `expo-document-picker` |
| `MediaRecorder` | `expo-av` (`AudioRecorder`, `AudioPlayer`) |
| Descargas CSV/PDF | `expo-file-system` + `expo-sharing` (`src/files.ts`) |
| Enlace a Google Calendar | `Linking.openURL` |

## Estructura

- `App.tsx`: estado global, encabezado, notificaciones y barra de navegación inferior.
- `src/data.ts`: modelos y datos de ejemplo (portados sin cambios de lógica).
- `src/*.tsx`: pantallas (`Auth`, `Home`, `MaterialScreen`, `ForumScreen`, `CalendarScreen`, `Tutorias`, `CourseDetail`, `LastMinute`, `Profile`).

Notas: las fechas se escriben como `AAAA-MM-DD` (sin selector nativo de fecha), y el tema se inicia según el modo del sistema.
