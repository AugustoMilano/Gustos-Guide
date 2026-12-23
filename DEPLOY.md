# Deploy

The published site is Cloudflare Pages, project `gustos-guide`. The public address is https://gustosguide.com (www redirects to the apex in the browser). https://gustos-guide.pages.dev still serves the same build. The app is a static Vite build. Guide routes live in the URL hash (`#/explore`), so a host does not need an SPA rewrite. `/terms`, `/privacy`, and `/support` are real HTML files.

## Cloudflare Pages (direct upload)

From a machine where Wrangler is logged in:

```bash
npm run build
npm run deploy:cf
```

`deploy:cf` runs `wrangler pages deploy dist --project-name gustos-guide`.

`npm run build` checks copy, writes the Terms, Privacy, and Support pages, writes `public/sitemap.xml` and Open Graph cards, typechecks, builds, then stamps `dist/sw.js`. The sitemap, canonical URLs, and `robots.txt` use `https://gustosguide.com`. Set `SITE_URL` before the build only if a preview should list a different origin.

The service-worker cache name is the commit that was built. In a git checkout, `scripts/stamp-sw.mjs` reads `git rev-parse HEAD`. A source archive has no `.git` directory, so set `GUSTO_BUILD_SHA` to that commit's full 40-character hex SHA before `npm run build`. When `GUSTO_BUILD_SHA` is set, git is not called. A blank value falls back to git. A short SHA, `HEAD`, or any other non-hex value stops the build. If the variable is unset and git cannot be read, the build stops. The script does not invent a SHA and does not need a git binary on the archive path.

```bash
export GUSTO_BUILD_SHA=<40-character commit sha>
npm ci
npm run build
npm run deploy:cf
```

`node scripts/stamp-sw.test.mjs` checks the env stamp, the git fallback, and that a directory with no git fails closed.

`public/_headers` is copied into `dist`. Files under `/assets/` (content-hashed) use `Cache-Control: public, max-age=31536000, immutable`. `/`, `/index.html`, and `/sw.js` use `Cache-Control: no-cache`, so the next visit revalidates the shell and the worker.

## Vercel

1. Push the branch, then import the repository in Vercel.
2. Framework preset: **Vite**.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. `vercel.json` in the repo root records the same settings.

The committed sitemap uses https://gustosguide.com. Set `SITE_URL` before `npm run build` only for a one-off preview.

Hash routes are not separate documents. Crawlers that ignore the hash will only see the shell. The sitemap still lists `#/guide/…` and `#/place/…` URLs. Open Graph tags are set in the browser after navigation; the shared images are `public/og/og.svg`, `public/og/place.svg`, and `public/og/guides/<slug>.svg`.

No environment variables are required for the local demo. Lists, ranks, notifications, and Gusto's Score stay in this browser.

## Owner sign-in (local mode)

Without Supabase, the visitor "Sign in" only stores a name and lists in that browser. It never makes anyone the owner. Owner tools (the score and photo queues) unlock only after the server checks the owner password at `/#/owner` (also `https://gustosguide.com/owner`).

- `functions/api/owner/login.ts` checks the password against `OWNER_PASSWORD_HASH` (PBKDF2-SHA256, 100,000 rounds) and sets `__Host-gg_owner`, an HttpOnly, Secure, SameSite=Strict cookie signed with `OWNER_SESSION_SECRET`. It lasts 30 days.
- `functions/api/owner/session.ts` answers `{ owner, configured }`. The page only asks when this browser signed in as owner before, so visitors make no extra request.
- `functions/api/owner/logout.ts` clears the cookie.
- Any future Function that writes owner data must call `requireOwner()` from `functions/_lib/owner-auth.ts`.

Secrets live on the Pages project only, never in the repo or a `VITE_` variable:

```bash
node scripts/owner-password-hash.mjs            # the owner types the password; prints the hash
npx wrangler pages secret put OWNER_PASSWORD_HASH --project-name gustos-guide
openssl rand -base64 48 | npx wrangler pages secret put OWNER_SESSION_SECRET --project-name gustos-guide
```

Until both are set, `/owner` says sign-in is not set up and nobody is the owner. Rotating `OWNER_SESSION_SECRET` signs the owner out everywhere. Optional: a Cloudflare WAF rate-limit rule on `POST /api/owner/login` (for example 10 per 10 minutes per IP); the Function also brakes repeated tries.

`npm run test:owner` checks the hash, the cookie, cross-site refusal, and that a typed name never grants owner.

## Supabase

Leave these unset to stay local. Seeded friends are not included unless a dev server is started with `VITE_DEMO_FRIENDS=1`. Production builds ignore that flag:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

When both are set at build time, the bundle signs in with an email magic link and does not show demo friends. Optional:

- `VITE_AUTH_PROVIDERS` — comma list. `x` shows Continue with X. `google` and `apple` show those buttons.

Magic link and every OAuth provider, including X, return to `{window.location.origin}/auth/callback`. That page forwards to `/` with the code in the query string, then the app exchanges it and opens the hash route the person started from. A sign-in started on gustosguide.com, www, or pages.dev comes back to that same host. www.gustosguide.com is sent to the apex before the app renders. The client uses PKCE (`flowType: 'pkce'`).

1. Apply `supabase/schema.sql` in the SQL editor or with psql. Re-running it is safe. It creates tables, grants, RLS, the private `place-photos` bucket, and realtime on `notifications`, `plans`, `plan_members`, and `plan_votes`. If profiles already exist, also run `supabase/migrations/20261019120000_handle_lowercase_first.sql` so new X handles keep their capitals (`AugustoTMilano` stays `augustotmilano` instead of `ugustoilano`).
2. Authentication → URL configuration: Site URL `https://gustosguide.com`. Redirect URLs: `https://gustosguide.com/**`, `https://www.gustosguide.com/**`, and `https://gustos-guide.pages.dev/**`, and `gustosguide://auth/callback` for the iOS app. Those wildcards cover `/auth/callback`. The hash on a return URL is ignored when Supabase checks that list.
3. Authentication → Email: magic link on. Password sign-in is unused. Paste each file in `supabase/templates/` into the matching template (magic link, confirmation, invite, recovery, email change). Every template keeps `{{ .ConfirmationURL }}` and shows the tile from `https://gustosguide.com/logo-email.png` (`public/logo-email.png`). Suggested subjects: “Sign in to Gusto's Guide”, “Confirm your email”, “You're invited to Gusto's Guide”, “Sign in to Gusto's Guide”, “Confirm this email”.
4. The built-in mailer is for testing. It is rate-limited (often 2 emails per hour) and, on the free plan, only delivers to the project’s team until you set custom SMTP. Auth also has its own email rate limit (default 30 per hour) once SMTP is custom.
5. After the owner signs up once, in the SQL editor: `update public.profiles set is_owner = true where id = '<auth user uuid>';` The browser cannot set that flag. Only that account publishes Gusto's Score.
6. X / Twitter (OAuth 2.0) uses `external_x_enabled`, `external_x_client_id`, and `external_x_secret`. The provider callback is `https://<project-ref>.supabase.co/auth/v1/callback`. Terms and privacy for the X app are `https://gustosguide.com/terms` and `https://gustosguide.com/privacy`. This build sets `VITE_AUTH_PROVIDERS=x`. Google and Apple stay off until their client IDs exist.
7. Add the two `VITE_` variables in the host environment, then rebuild and upload.

Do not put a secret or service-role key in `VITE_` variables. The publishable key is what the browser sends as `apikey`. Row level security is what limits it.

## Origin

Cursor Cloud Agents treat this repository as the source of truth. Publishing is a direct upload from another machine with `npm run deploy:cf`. Do not run that from an agent session unless you mean to publish.

## Install and offline

`public/manifest.webmanifest` makes the built site installable. `public/sw.js` is registered only in production, with `updateViaCache: 'none'`, so Vite's dev server is left alone and the browser does not keep an old worker script.

Each production build names the cache `gusto-<commit>`. Install calls `skipWaiting` and does not fetch the shell first: that fetch never finished while the previous worker still owned the page, so the update stayed in `installing`. Activate deletes every other cache, calls `clients.claim`, and loads each already-open window once with a `gusto-build` query so the browser does not restore the frozen document. The page removes that query immediately. The hash route stays, and saved scores stay in local storage. A page that already had a worker also reloads once on `controllerchange`. Returning to the tab calls `registration.update()`.

`status.js` is the unhashed bootloader: it injects the hashed entry chunk. The build rewrites the document to `status.js?v=<commit>` so a browser that kept the previous `/status.js` for hours does not boot the old bundle. `/status.js` is also `Cache-Control: no-store`. Hashed `/assets/` responses are cache-first. If one of those scripts 404s because the running shell is from the previous deploy, the worker returns a module that reloads once onto this build instead of leaving the route blank. Old chunk filenames do not need to stay on the CDN.

The HTML shell is network-first and bypasses the HTTP cache. A failed navigation falls back to the cached `index.html`. `sw.js` itself is always fetched from the network. Saved lists already live in `localStorage`, so they are still there when the shell loads offline.
