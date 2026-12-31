# Blitzbah

A chess game I built from scratch: on the web, on your phone and on Windows.

**Play it here: https://blitzbah.vercel.app** (also at https://shmd-chess.pages.dev). It's free.

Blitzbah was first called SHMD Chess.

![Home page](docs/screenshots/home.jpg)

## What you can do

- **Play the AI**: 7 levels, from beginner to expert, picked from your Elo. The chess engine is my own, written in C++ and running in the browser with WebAssembly.
- **Take the level test with the coach**: 10 positions that get harder when you find the move and easier when you miss. The coach explains every answer, then gives you your starting Elo, your strengths and the AI level that fits you.
- **Get help from the coach**: ask for a hint during a game, and get a full review at the end (accuracy, blunders, mistakes and the best move).
- **Play online**: rated games with an Elo ranking, challenge a friend with a simple link, chat with your friends, join a clan.
- **Solve puzzles**: a daily puzzle, mates in 1, 2 or 3, Puzzle Rush, and puzzles made from your own games.
- **Read the champion books**: five big books, each about a great champion (Capablanca, Steinitz, Morphy, Carlsen, Kasparov), with chapters, animated diagrams and pages that turn.
- **Customize everything** in the shop: boards (all free), piece styles, avatars, frames and effects.
- **Come back every day**: daily and weekly missions, a daily gift, a free spin of the lucky wheel, trophies and limited events (like New Year 2027).
- **Switch between a 2D and a 3D board** in one click.
- **Use it your way**: French, English or Darija (right to left), five color themes, and music made just for Blitzbah (a theme for the menus and a 30-track playlist that follows the moment of the game).
- **Same account everywhere**: sign in with email or Google, on PC or on your phone.

## Screenshots

| | |
|---|---|
| ![Level test with the coach](docs/screenshots/level-test.jpg) | ![Level test result](docs/screenshots/level-result.jpg) |
| Level test: the coach explains each answer | Your starting Elo and what to work on |
| ![Game against the AI](docs/screenshots/game.jpg) | ![3D board](docs/screenshots/board-3d.jpg) |
| A game against the AI, with the coach | The 3D board |
| ![Coach review](docs/screenshots/coach-review.jpg) | ![Champion book](docs/screenshots/library.jpg) |
| The coach reviews the whole game | A champion book |

<p align="center"><img src="docs/screenshots/phone.jpg" alt="Blitzbah on a phone" width="260"></p>

## How it is built

- `engine/`: the C++ engine (rules and AI), shared by the website and the Windows app.
  For the website it is compiled to WebAssembly (`engine/build.sh`).
- `web/`: the website (React + TypeScript + Vite, Three.js for the 3D board).
- `server/`: the API for accounts, ranking, chat and online games (Cloudflare Workers + Durable Objects + D1 database).
- `shared/`: code shared by the website and the server (shop, coins, Elo, events, the level test).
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
