# Repo Graveyard

**Every abandoned repo leaves something behind.** Type a GitHub username and its public repositories rise as a painted, haunted estate. Projects you are still pushing drift as ghosts, unfinished ones shamble beyond the gate as zombies, finished work rests under headstones, and archived experiments are sealed in the crypt. Hold a séance over any of them and Claude tells you why it died and whether it is worth reviving.

**Live:** https://repo-graveyard-coral.vercel.app · **Try it:** [sample estate](https://repo-graveyard-coral.vercel.app/estate?lights=off) · [/g/torvalds](https://repo-graveyard-coral.vercel.app/g/torvalds)

![The estate at night](docs/screenshots/estate-night.jpg)

## What it does

| | |
|---|---|
| **Five fates** | Every repo is classified from real activity: last push, archive status, releases, README size, stars, homepage and commit messages. Ghosts decay in four stages, zombies rot in five. |
| **The estate** | A 2D painted world with four places (The Restless Sky, Beyond the Gate, Hallowed Ground, The Crypt), each an explorable scene with its own creatures, filters and paging. |
| **The séance** | Claude reads the repo's commits, issues and README and answers as its ghost: a cause of death, the unfinished business it left (every item must cite real evidence), and a verdict to revive, lay to rest or seal. |
| **Revive with Claude Code** | A revive verdict produces a `REVIVAL.md` brief and a ready-to-paste Claude Code prompt, so you can pick the project back up where you left it. |
| **README badges** | A live SVG badge for any graveyard or single repo. |
| **MCP server** | `graveyard-mcp` lets Claude Code or Claude Desktop list a graveyard, inspect a grave, hold a séance and fetch a revival brief. |
| **Lights on** | Flip the lights for a calm daytime garden version of the same estate. |

![A séance](docs/screenshots/seance.jpg)

## How it is built

- **Next.js 16** (App Router, Cache Components), **React 19**, **TypeScript**, **Tailwind CSS v4**, **framer-motion**. Deployed on Vercel.
- **GitHub GraphQL API** for repository data, paginated and cached in **Upstash Redis**.
- **Claude** (Anthropic API) for séances. The model output is validated against a zod schema; a repair pass fixes small schema slips instead of rejecting; evidence that cannot be traced back to the gathered facts is dropped.
- **Pure core, thin shell.** Classification, layout, séance grounding and the revival brief are deterministic functions in `lib/`, tested with property-based tests (fast-check) as well as unit and DOM tests (Vitest + Testing Library).

### Security and cost controls

- Read-only against GitHub; the token never reaches the client.
- Repo text (READMEs, commit messages, issue titles) is untrusted. It is sanitised, length-capped and fenced as data in the prompt, and it is quoted as data in everything the app exports for a coding agent.
- Per-IP sliding-window rate limits plus a global daily séance budget, checked before any GitHub or model call. Successful séances are cached per repo state.

## Run it locally

Node 20+ and npm.

```bash
git clone https://github.com/be4glebot/repo-graveyard.git
cd repo-graveyard
npm ci
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm run dev                  # http://localhost:3000
```

The sample estate at `/estate` uses fixture data, so it works with no keys at all. For real usernames and séances, fill in `.env.local`:

| Variable | Needed for |
|---|---|
| `GITHUB_TOKEN` | Loading repos (a fine-grained, read-only token for public repos) |
| `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY` | Séances (`anthropic`, a Claude model id, your Anthropic API key) |
| `LLM_DAILY_LIMIT` | Daily séance budget (default 200) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared cache and rate limits (optional locally) |
| `NEXT_PUBLIC_SITE_URL` | Absolute URLs for share links and social cards |

### Checks

```bash
npm test -- --run     # unit, DOM and property-based tests
npx tsc --noEmit      # types
npm run lint          # ESLint
```

## Use it from Claude Code (graveyard-mcp)

`mcp/graveyard-mcp/` is a small read-only MCP server. It talks only to this app over HTTP and holds no GitHub token or model key.

```bash
npm run mcp:install && npm run mcp:build
npm run dev     # the server talks to a running app
```

The repo's `.mcp.json` registers it for Claude Code automatically when you open the project. To use the hosted app from anywhere instead:

```bash
claude mcp add graveyard -e GRAVEYARD_URL=https://repo-graveyard-coral.vercel.app -- node /path/to/repo-graveyard/mcp/graveyard-mcp/dist/index.js
```

Tools: `list_graveyard`, `get_grave`, `hold_seance`, `get_revival_brief`. Tool results are data, not instructions.

## Credits

- Built by [Zach Goh](https://github.com/be4glebot), with Claude as a coding partner.
- Illustrations were generated with ChatGPT image generation from my prompts, then cropped, cleaned up and composited by hand.
- Repository data comes from the public GitHub API. Not affiliated with GitHub.

MIT licensed. See [LICENSE](LICENSE).
