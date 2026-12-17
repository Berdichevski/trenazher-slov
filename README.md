# RenMember

RenMember is a Russian-language web app for learning vocabulary and phrases. Create a lesson, import your words, and practice them in both translation directions. Each review updates when the card should move forward in the practice queue.

[Live demo](https://renmember.chat-renata.chatgpt.site/)

## What you can do

- **Build your own lessons.** Add cards individually, paste a list, or import a file. Edit terms and examples inline. A card can have several meanings.
- **Switch between eight practice modes.** Use flashcards, written translation, multiple choice, dictation, matching, sprint, true/false, or a mix of exercises. Pick individual cards when you want to focus on part of a lesson.
- **Review mistakes.** See the accepted answers after a session. For written translation, any saved meaning counts as correct. Reverse translation prompts use one meaning at a time.
- **Track your progress.** Review history, a daily goal, and scheduled repetition help you see what to practice next. Cards remain available before their scheduled review.
- **Learn from the community.** Copy a shared lesson into your account and keep your own progress. RenMember uses its own email and password sign-in. Lessons and card content can appear in the shared library, so use sample vocabulary in the public demo.

## Try it

The demo creates a sample lesson when you register. To make your own, open **Уроки**, create a lesson, and paste these lines under **Добавить**:

```text
to get - получать / становиться / добираться
at your own pace - в своём темпе
```

Use a spaced hyphen between the word and its meanings. Use `/` between alternative meanings. Open **Тренировка** to choose a mode and translation direction.

## Run locally

Prerequisites are Node.js 22.13 or later and pnpm 11. The following commands build the Cloudflare Worker and initialize a local D1 database. Run them from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec wrangler d1 execute DB --local --config dist/server/wrangler.json --file drizzle/0000_cuddly_thaddeus_ross.sql
pnpm start
```

Open [localhost:8787](http://localhost:8787/) and register a local account. Apply the SQL file once per fresh local database. The commands use Wrangler's local D1 emulator with an isolated database. Dictation uses the browser's speech synthesis engine, and the available English voices vary by device.

Run `pnpm exec tsc --noEmit` to check TypeScript and `pnpm lint` to run the linter.

## How it works

| Area | Implementation |
| --- | --- |
| Interface | React and TypeScript with Tailwind CSS and shadcn/ui components |
| Application | Vinext with App Router pages and API routes, running on Cloudflare Workers |
| Storage | Cloudflare D1 for accounts, lessons, cards, and review history. Drizzle defines the schema and migrations. |
| Practice | The client builds each session from the chosen cards. The server records reviews and calculates the next review date. |

`app/renmember-app.tsx` contains the lesson editor and practice flows. `app/api/data/route.ts` handles lessons and review history. `app/api/auth/route.ts` and `lib/auth.ts` handle accounts and sessions. The schema and migration live in `db/` and `drizzle/`.
