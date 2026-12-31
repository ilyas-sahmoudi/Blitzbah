# Blitzbah

A chess game for the web and for Windows, in one project.

Play it here: **https://blitzbah.vercel.app** (also at https://shmd-chess.pages.dev)

Blitzbah was first called SHMD Chess.

## What you can do

- Play against the AI (several levels), against a friend online, or with two players on the same screen
- Create an account with email or Google, then climb the ranking with your Elo rating
- Take the coach's level test (10 adaptive positions) to start at your real Elo instead of a default rating
- Solve chess puzzles and complete daily missions to earn coins
- Unlock boards, piece styles and avatars in the shop
- Switch between a 2D board and a 3D board
- Pick your theme: matte black, gold, silver, pink or royal blue
- Listen to Blitzbah's own music: a theme for the menus and a 30-track playlist that follows the moment of the game

## How it is built

- `engine/`: the C++ engine (rules and AI), shared by the website and the Windows app.
  For the website it is compiled to WebAssembly (`engine/build.sh`).
- `web/`: the website (React + TypeScript + Vite, Three.js for the 3D board).
- `server/`: the API for accounts, ranking and online games (Cloudflare Workers + Durable Objects + D1 database).
- `shared/`: code shared by the website and the server (shop, coins, Elo).
- `tools/`: helper scripts (chess puzzles).
- `desktop/`: the Windows app (C++ / Qt 6), with its own online game server (`desktop/server/`).

## Run it locally

On Windows, double-click `Lancer SHMD Chess.bat`, or run:

```bash
cd server && npm install && npm run dev     # API on port 8787
cd web && npm install && npm run dev        # website on http://localhost:5173
```

Google sign-in needs an OAuth client ID: put it in `web/.env.local`
(`VITE_GOOGLE_CLIENT_ID=...`) and in `server/wrangler.toml` (`GOOGLE_CLIENT_ID`).

## Deploy

On Windows, double-click `Publier SHMD Chess.cmd`: it does both steps below.

Always deploy the API first, then the website:

```bash
cd server
npx wrangler d1 migrations apply shmd-chess --remote   # 0. the database (new columns, e.g. 0005_elo.sql)
npx wrangler deploy                                    # 1. the API (shmd-chess-api)
cd ../web
npm run build
npx wrangler pages deploy --branch main                # 2. the website, with its /api proxy
```

The website calls the API on its own address (`https://shmd-chess.pages.dev/api`): the proxy in
`web/functions/api/` forwards each request to the Worker through a service binding (`web/wrangler.toml`).
The session is an HttpOnly cookie that lasts 30 days and is renewed when the player comes back.
It only works when the website and the API share the same address, so do not set `VITE_API_URL` for the online version.

To test the proxy as it runs online: start the API (`cd server && npm run dev`), then
`cd web && npm run build && npx wrangler pages dev --port 4173` and open http://localhost:4173.

## The Windows app

See `desktop/README.md`. It uses the engine in `engine/`, so keep both folders side by side.

```bash
cmake -S desktop -B desktop/build
cmake --build desktop/build
ctest --test-dir desktop/build
```

## Credits

- 2D pieces: "cburnett", Colin M. L. Burnett (Wikimedia Commons), BSD / GPL / GFDL license.
- 3D pieces (Staunton style) and sounds: made for this project.
- Music: the Blitzbah theme and the 30-track "Match" playlist, original music made for this project, see `web/public/music/LISEZMOI.txt`.

### Second address on Vercel

The same website is also on Vercel (**https://blitzbah.vercel.app**, and the older https://shmd-chess.vercel.app), deployed from `web/` (see `web/vercel.json`): `/api` is forwarded to the
Worker, so the session cookie still works. Vercel cannot forward WebSockets, so this copy is built with
`VITE_WS_ORIGIN=wss://shmd-chess-api.ilyas-sahmoudi.workers.dev`: the lobby and the games then connect to
the Worker directly with a one-time ticket (`POST /api/ws-ticket`, valid 60 seconds).

## Author

**Ilyas Sahmoudi**, software engineering student at ESISA (Fès)
· [Portfolio](https://ilyassahmoudi-portfolio.vercel.app) · [LinkedIn](https://www.linkedin.com/in/ilyas-sahmoudi/) · [GitHub](https://github.com/ilyas-sahmoudi)
