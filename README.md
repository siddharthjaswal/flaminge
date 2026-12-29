# Flamingle

Add photos of your clothes and one of yourself, slide the rails to pick an outfit, and see it on you.
Built as an installable web app (PWA). The project is called `flaminge`; the name people see is set in `src/lib/app.ts`.

## Run it

You need Node 24, pnpm and Docker (or OrbStack).

1. `pnpm install`
2. `pnpm db:start`, which prints the local Supabase keys
3. `cp .env.example .env.local`, then paste in the publishable and secret keys
4. `pnpm dev`, then open http://localhost:3000

Without `GEMINI_API_KEY`, try-ons return a sample layout with no AI and no cost.

## How it fits together

| Part | Where |
| --- | --- |
| Screens | `src/app` (`welcome`, and `(app)` for closet, add, looks, you) |
| Everything that changes data | `src/app/actions.ts` |
| Try-on models | `src/lib/tryon`, chosen in `index.ts` |
| Importing from shop links | `src/lib/import` |
| Tables and access rules | `supabase/migrations` |

- **Sign-in:** signed-out visitors see `/welcome`. "Continue with Google" is a mock that creates a guest account tied to that browser. Swap it in `src/lib/auth.ts`.
- **Look:** all colours live in `src/app/globals.css`, once for day and once for night. The phone decides unless someone picks a theme on the You tab.
- **Shop links:** the Add screen shows the shop's photo before anything is saved, and guesses the type from its name (`src/lib/guess-category.ts`).
- **Photos:** private storage, shown through links that expire after an hour. EXIF and location data are removed.
- **Try-ons:** run after the response is sent, and the look page checks until they finish. The same look is never generated twice.

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`
- `node --env-file=.env.local scripts/check-access.mjs` proves people can't reach each other's data

## Before real users

- Replace the mock with real Google sign-in, or clearing the browser loses the closet. Then add "Sign out".
- Move try-ons from `after()` to a job queue, so a server restart can't drop one.
- Turn on CAPTCHA for anonymous sign-ins and set a budget cap with the AI provider. The daily limits here count rows, so deleting an account resets them.
- Enable anonymous sign-ins on the hosted Supabase project. `supabase/config.jsonc` only covers local.
- Use a paid-tier Gemini key. Google uses free-tier content to improve its products.
