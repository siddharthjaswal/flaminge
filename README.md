<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-night.webp">
    <img src=".github/readme/banner-day.webp" width="100%" alt="Flamingle. Your closet called. It wants to be worn. Three flamingos at sunset: one in sunglasses sipping from a coconut, one holding up a teal dress, one strutting in heels and a sun hat.">
  </picture>
</p>

<p align="center">
  <b>You own forty tops. You wear four. Let's talk about it.</b>
</p>

<p align="center">
  <a href="#what-it-does">What it does</a> &nbsp;&nbsp;
  <a href="#get-dressed">Get dressed</a> &nbsp;&nbsp;
  <a href="#under-the-hood">Under the hood</a> &nbsp;&nbsp;
  <a href="#not-runway-ready-yet">Not runway-ready yet</a>
</p>

Flamingle puts your real closet on your phone. Photograph your clothes, slide together an outfit, and see it on you before you've even left the bed. Then change your mind. Twice. Nobody has to know.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/closet-night.webp">
    <img src=".github/readme/closet-day.webp" width="100%" alt="The closet on a wide screen: your photo and chosen outfit on the left, rails of tops and bottoms on pink hangers on the right.">
  </picture>
</p>

## What it does

<table>
  <tr>
    <td width="33%" valign="top">
      <img src=".github/readme/icon-hanger.svg" width="44" alt=""><br>
      <b>Hangs up your clothes</b><br>
      Snap a photo, drag one in or paste it. Finally, something in your life is organised.
    </td>
    <td width="33%" valign="top">
      <img src=".github/readme/icon-link.svg" width="44" alt=""><br>
      <b>Raids the shops</b><br>
      Paste a product link and it fetches the photo, the name and a good guess at the type. Try it before you buy it.
    </td>
    <td width="33%" valign="top">
      <img src=".github/readme/icon-mirror.svg" width="44" alt=""><br>
      <b>Tries it on for you</b><br>
      Add a Gemini key and AI dresses your own photo. No queue, no curtain, no lighting that hates you.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src=".github/readme/icon-looks.svg" width="44" alt=""><br>
      <b>Remembers every look</b><br>
      Outfits are saved, and the same one is never paid for twice. We respect a repeat. We don't bill for it.
    </td>
    <td valign="top">
      <img src=".github/readme/icon-lock.svg" width="44" alt=""><br>
      <b>Keeps its mouth shut</b><br>
      Photos are private and location data is stripped out. One button deletes the lot.
    </td>
    <td valign="top">
      <img src=".github/readme/icon-moon.svg" width="44" alt=""><br>
      <b>Dresses for the hour</b><br>
      Hot pink by day, neon by night. It follows your phone, or your mood.
    </td>
  </tr>
</table>

<p align="center">
  <img src=".github/readme/phone-welcome.webp" width="31%" alt="Intro page on a phone, with a sample closet to play with and a Continue with Google button.">
  &nbsp;
  <img src=".github/readme/phone-add.webp" width="31%" alt="Adding an ivory kurta: the photo hangs on a rail above five clothing types.">
  &nbsp;
  <img src=".github/readme/phone-closet.webp" width="31%" alt="The closet at night: a clay shirt and indigo jeans picked on two rails.">
</p>

<p align="center"><sub>Real screenshots, sample clothes. The models are drawings and have never once complained about the lighting.</sub></p>

## Get dressed

You'll need Node 24, pnpm and Docker (or OrbStack). Shoes optional.

```bash
pnpm install
pnpm db:start                # prints your local Supabase keys
cp .env.example .env.local   # paste the publishable and secret keys in here
pnpm dev
```

Open http://localhost:3000 and strut.

**No Gemini key?** Still works. Try-ons come back as a sample layout with no AI and no bill. Add `GEMINI_API_KEY` to `.env.local` when you want the real thing.

## Under the hood

It's a Next.js web app you can install on your home screen, with Supabase behind it for accounts, data and photos.

| Looking for | It's in |
| --- | --- |
| Screens | `src/app` (`welcome`, and `(app)` for closet, add, looks, you) |
| Everything that changes data | `src/app/actions.ts` |
| Try-on models | `src/lib/tryon`, chosen in `index.ts` |
| Shop link imports | `src/lib/import` |
| Every colour, day and night | `src/app/globals.css` |
| Tables and access rules | `supabase/migrations` |

<details>
<summary><b>The small print, for people who read labels</b></summary>
<br>

- **The name:** the project is `flaminge`. The name people see is Flamingle, set in `src/lib/app.ts`.
- **Sign-in:** signed-out visitors see `/welcome`. "Continue with Google" is a mock that creates a guest account tied to that browser. Swap it in `src/lib/auth.ts`.
- **Theme:** the phone decides unless someone picks one on the You tab.
- **Shop links:** the shop's photo is shown before anything is saved, and the type is guessed from its name (`src/lib/guess-category.ts`). Some shops block this, so the app asks for a screenshot instead.
- **Photos:** private storage, shown through links that expire after an hour.
- **Try-ons:** run after the response is sent, and the look page checks until they finish.

</details>

### The palette

<img src=".github/readme/palette.webp" width="100%" alt="Blush #ffd0e4, Flamingo #ff6fb1, Pool #18c5cc, Sunset #ffc043, Plum #2a0f45, Midnight #1f0a36">

## Before you walk out the door

Check yourself in the mirror:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
node --env-file=.env.local scripts/check-access.mjs   # proves nobody can peek in your closet
```

## Not runway-ready yet

Gorgeous, yes. Finished, no. Before letting real people in:

- [ ] Replace the mock with real Google sign-in, or clearing the browser loses the closet. Then add "Sign out".
- [ ] Move try-ons from `after()` to a job queue, so a server restart can't drop one.
- [ ] Turn on CAPTCHA for guest sign-ins and set a budget cap with the AI provider. The daily limits here count rows, so deleting an account resets them.
- [ ] Turn on anonymous sign-ins if you use a hosted Supabase project. `supabase/config.jsonc` only covers local.
- [ ] Use a paid-tier Gemini key. Google uses free-tier content to improve its products, and nobody agreed to model for that.

One more thing: a look shows you the style, not the fit. Flamingle can't tell you whether the zip will close. That's between you and the zip.

<p align="center">
  <br>
  <img src=".github/readme/logo.svg" width="88" alt="Flamingle's logo: a flamingo in sunglasses, taking no questions">
  <br>
  <sub>Stand on one leg. Look fabulous.</sub>
</p>
