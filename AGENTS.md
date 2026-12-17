# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v54.0.0/ before writing any code.

## Native builds only (no Expo Go)

Always use a native Dev Client / release build for QA (`npm run android` or `npm run android:prod`). Never use Expo Go — Metro over `:8081` is unreliable here (ECONNRESET / tunnel issues). Emulator → host backend: `EXPO_PUBLIC_BACKEND_BASE_URL=http://10.0.2.2:3000`.

## Project agent skills

Repo-local skills live in `.agents/skills/`.

Read the matching skill **before** substantial work:

| When working on… | Skill |
|------------------|--------|
| Client fetch / mutate / lists / pagination / offline list cache / loading / errors | `drishx-client-api` |

See `.agents/README.md` for the full catalog.
