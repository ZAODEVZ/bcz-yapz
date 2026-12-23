# CLAUDE.md - BCZ YapZ

## What this is

BCZ YapZ archive site. Long-form interviews hosted by Zaal. Episodes drop on YouTube; transcripts archived here.

Static content site. Markdown in `content/` is the source of truth; every archive page renders from it and stays static.

One small dynamic layer sits on top (Zaal's ask, 16 Dec 2026): Farcaster sign-in, comments on episodes, and an admin panel (`/admin`) with admins and per-episode guest admins. It lives only in `src/app/api/`, `src/lib/server/`, `src/lib/roles.ts`, `src/app/admin/`, `src/app/login/` and the `Comments` / `SignInButton` components. Tables are in `supabase/schema.sql`; env vars in `.env.example`. Without the env vars the site builds and runs as before and the comment box stays hidden.

## Stack

Next 16 App Router, React 19, Tailwind v4, TypeScript strict, Vitest.

Deps: `gray-matter`, `zod`, `next`, `react`, `react-dom`. That's it. The comment layer talks to Supabase over plain `fetch` (no supabase-js).

## Conventions

- `"use client"` directive on any component using hooks/event handlers (`EpisodeList`, `EpisodeListCard`)
- Mobile-first. Tailwind responsive prefixes.
- Dark theme: navy `#0a1628` background, gold `#f5a623` accent. Match existing component style; do not introduce new palette colors.
- `@/` import alias maps to `./src/`
- Tailwind v4 only. No inline styles, no CSS modules.
- No emojis anywhere. No em dashes. Hyphens instead.
- TypeScript strict. No `any`. Use `unknown` for untrusted input + narrow.
- Frontmatter must validate against `EpisodeFrontmatterSchema`. Add new fields to the schema before relying on them.

## Adding an episode (the loop)

1. Scaffold the file: `npm run new-ep -- --slug guest-name --guest "Guest Name" --org "Org"` - creates `content/transcripts/<today>-<slug>.md` with valid frontmatter and auto-increments the episode number. If the episode has a file in `content/upcoming`, run this before deleting it: it writes `comment_slug`, which keeps the comments from the upcoming page. A transcript written by hand needs `comment_slug` added by hand.
2. Resolve guest handles: `npm run resolve-guest -- "Guest Name"` (or `--handle`/`--x-handle` for direct lookup). Copy the printed `guest_links` YAML into the transcript file.
3. Paste the timestamped transcript into the `## Transcript` section.
4. Validate: `npm run typecheck && npm run test`
5. After publishing on YouTube, fill `youtube_url` + `youtube_video_id`.
6. Generate description via the repo's Claude skill: `/bcz-yapz-description <slug>` - writes to `content/youtube-descriptions/<slug>.md`.
7. Rip MP3 + upload to Cloudflare R2: `npm run rip:audio -- --slug <slug>` (needs `AUDIO_HOST_*` env vars - see `scripts/PODCAST-SETUP.md`).
8. Generate social drafts: `npm run draft-socials -- --slug <slug>` - writes `content/socials/<slug>.md` with one-click compose URLs for Farcaster + X with the guests already @-tagged.
9. Regenerate Bonfire ingest: `npm run ingest:bonfire`.
10. Commit + push. Vercel autodeploys to bczyapz.com.

Shortcut for the local steps: `npm run ep:publish -- --slug <slug>` runs 4, 8 and 9 and prints which of the other steps are still open for that episode. Add `--check` to report without running anything. It never posts, uploads or pushes. Python tests: `npm run test:py`.

X Spaces archive (ORD-926): `npm run spaces:index -- --archive <extracted X archive> --out <private folder>` builds a private index of past Spaces (ids, hosts, speakers, matching audio files) from Zaal's own X data archive. Read only and offline; it refuses an output folder inside this public repo or inside any other git repo (unless git ignores it), and will not overwrite an index file it did not make. Speaker lists are other people's data and never get committed here.

`npm run assemble` reads the intro and outro from `BCZ_INTRO` / `BCZ_OUTRO` when set, else `~/Movies/templetes/`.

## Skill location

The `bcz-yapz-description` skill lives in this repo at `.claude/skills/bcz-yapz-description/SKILL.md`. It loads in any Claude Code session started inside a clone of this repo and uses repo-relative paths only. If you change content paths, update the skill too.

## Per-file commands

| Pattern | Test | Lint |
|---------|------|------|
| `src/lib/**/*.ts` | `npx vitest run src/lib/<name>` | `npx tsc --noEmit` |
| `src/app/**/*.tsx` | `npx vitest run` | `npx tsc --noEmit` |

## Don't

- Don't let the archive depend on the database. Episode, topic and guest pages stay static; only the comment layer reads Supabase, client-side.
- Don't widen auth beyond the comment layer. Sign-in is Farcaster only, verified server-side with Neynar; never trust a fid from the browser.
- Don't add API routes outside `src/app/api/auth`, `api/me`, `api/comments` and `api/admin` without a reason written in the PR.
- Never import `src/lib/server/*` from a client component: it holds the Supabase service role key.
- Don't break the frontmatter schema without updating `EpisodeFrontmatterSchema` and tests.
- Don't commit `.env`. The only secrets are the comment layer's (Neynar, Supabase service role, session secret); they live in Vercel env vars.

## History

Graduated from `github.com/bettercallzaal/zaoos` (ZAO OS monorepo) on 2026-05-06. Per the monorepo-as-lab pattern, code was deleted from ZAO OS once moved here and a 301 redirect was set up.
