# TABSLAYER

**Your open tabs become monsters: a Chrome side-panel RPG where every spell really mutes, sleeps, groups or archives them, in an arena the AI writes and OpenUI renders.**

Built for the [OpenUI Buildathon](https://www.burnthechat.com/) (Wildcard track).

▶ **Demo video:** https://youtu.be/9Y_plShzAaA

## Try it

1. Download `tabslayer-extension-*-chrome.zip` from the [latest release](../../releases/latest) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the unzipped folder.
3. Click the TABSLAYER icon in the toolbar to open the side panel. Start with **Practice battle** (pretend tabs), then fight your real ones.

The release build talks to the hosted backend, so the AI works out of the box. Nothing closes without your OK, and closed tabs are saved to Bookmarks › TABSLAYER Archive first.

- `extension/`: Chrome MV3 extension (WXT, React 19, Tailwind, OpenUI `@openuidev/react-lang`).
- `backend/`: tiny Node server that streams OpenUI Lang from an LLM (Nebius Token Factory, OpenAI-compatible).

## How it works

1. **Intel** (`extension/lib/intel.ts`) reads your tabs and sorts them into packs: duplicate copies (boss), tabs playing audio, stale tabs, docs, Q&A, searches, heavy media, misc. Pinned tabs never fight.
2. **AI** (`backend/`) receives only site names and cleaned titles, never URLs, and writes an **OpenUI Lang** program that names the dungeon and every monster and gives one hint.
3. **OpenUI** renders that program with our component library (`extension/ui/library.tsx`). The model supplies names and flavor only. Every live number comes from the engine.
4. **Engine** (`extension/lib/engine.ts`) is pure game logic: mana, focus, intents, which tabs a spell may touch.
5. **Executor** (`extension/lib/executor.ts`) is the only code that changes Chrome. It re-checks each tab before acting. Archive bookmarks every tab, verifies the bookmarks, and only then closes the tabs. "Undo" reopens them.

If the AI is off, slow, or wrong, a template program with the same components is used, so the game always runs.

## Run it

```sh
# backend: needs NEBIUS_API_KEY in backend/.env (see backend/.env.example)
cd backend && pnpm install && pnpm dev            # http://localhost:8787

# extension
cd extension && pnpm install && pnpm build
# Chrome > chrome://extensions > Developer mode > Load unpacked > extension/.output/chrome-mv3
```

Click the toolbar icon to open the side panel. Set `VITE_AI=off` when building to play with template names and no AI calls.

## Checks

```sh
cd extension
pnpm compile        # types
pnpm test:engine    # full simulated practice battle + safety rules, no browser
pnpm gen:prompt     # regenerate backend/prompts/arena-system.txt from the OpenUI library
pnpm exec tsx scripts/live-ai.ts   # opt-in: one real AI call through the local backend
```

## Spend guards

One AI call per battle (cached per tab set) and one for the chronicle. The backend validates the manifest, caps tokens, and limits each client to 20 calls per 10 minutes and the whole server to 300 calls a day (`RATE_LIMIT`, `DAILY_CALL_CAP`).

## Deploy the backend to AWS (one-time setup)

The deploy script uses a named AWS CLI profile (see `ALLOWED_PROFILES` in `backend/scripts/deploy.ts`; override with `TABSLAYER_AWS_PROFILE`).

An admin of the AWS account does this once in the console:

1. **IAM › Roles › Create role.** Trusted entity: AWS service, Lambda. Permission: `AWSLambdaBasicExecutionRole`. Name: `tabslayer-backend-role`.
2. Make sure the deploying IAM user can pass that role to Lambda (`iam:PassRole` on it). `AWSLambda_FullAccess` includes this.

Then, from `backend/`: `pnpm run deploy` (plain `pnpm deploy` is a different, built-in pnpm command). It bundles the code, creates or updates the `tabslayer-backend` function in us-east-1, and prints a public streaming Function URL. Put that URL in `extension/.env` as `VITE_BACKEND_URL` and rebuild the extension.

## Demo video

`demo/` drives the real extension in Chromium with real tabs and records it:

```sh
cd demo && pnpm install
pnpm exec tsx record.ts --dry        # headless run of the scripted battle, no recording
pnpm exec tsx record.ts --preflight  # opens the windows and saves one test frame to check
pnpm exec tsx record.ts              # records demo/out/raw.mp4 (pins the two demo windows on top)
python make-video.py                 # title card + captions + end card -> demo/out/tabslayer-demo.mp4
```
