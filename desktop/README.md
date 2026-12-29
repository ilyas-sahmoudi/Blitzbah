<p align="center"><img src="docs/logo.png" width="140" alt="Game logo"></p>

# Chess game for Windows — C++ / Qt 6

A chess game for Windows: play against the computer, with two players on the same PC, or online against a friend.

Web version: **[SHMD Chess](https://shmd-chess.pages.dev)**, in the same project (parent folder).

Personal project started in **May 2026**. I wrote the first version by hand in C++,
then improved it step by step: full rules, a stronger AI, a 3D view and online play.

![Screenshot of the game](docs/capture.png)

## What the game does

- **Against the AI** (4 levels), **two players** on the same PC, or **online** with a game code
- All the rules: castling, en passant, promotion, checkmate, stalemate, draws
- **Chess clock** (blitz, rapid, classical…)
- **3D view** of the board, which you can rotate with the mouse
- AI **hints**, undo a move, replay the game
- Games saved in **PGN** format (readable on chess.com and lichess)
- Calm background music that you can turn off, and 5 board colors

## Online play

1. New game → **Online** → **Create a game**. The game gives you a 6-letter code.
2. Your friend chooses **Join with a code** and types this code.

During the game, you can chat with your opponent and send quick reactions.
At the end, the **Rematch** button starts a new game with the colors swapped.

The server checks every move and runs the clock, so nobody can cheat.
It runs on Cloudflare Workers (`server/` folder).

## Tech

| Part | Tools |
| --- | --- |
| Rules and AI | C++17, no Qt (`../engine` folder, shared with the website; `src/core` for PGN) |
| Interface | Qt 6 Widgets, Qt Quick 3D for the 3D view |
| Online play | WebSocket, JavaScript server (Cloudflare Workers / Node.js) |
| Tests | CTest for the rules and the AI, Node.js tests for the server |

The AI looks for the best move with the **minimax (negamax) algorithm with alpha-beta pruning**
and stops in time when there is a clock.

## Build

You need Qt 6 and CMake. In Qt Creator: open `CMakeLists.txt`, then run.
The engine is in `../engine`, so keep the `desktop` and `engine` folders side by side.

From the `desktop` folder:

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build
```

## Credits

- 2D pieces: "cburnett", Colin M. L. Burnett (Wikimedia Commons), BSD / GPL / GFDL license.
- 3D board and pieces: "A Beautiful Game", MaterialX Project / ASWF (2020) and Ed Mackey (2022),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license.
- Logo: avatar made with Notion Avatar Maker (CC0 license).
- Background music: composed for the game with a small Python script (`tools/musique.py`).

## License

The code is under the [MIT](LICENSE) license. The 2D pieces, the 3D models and the logo keep their own license (see Credits).

## Author

**Ilyas Sahmoudi**, software engineering student at ESISA (Fès)
· [Portfolio](https://ilyassahmoudi-portfolio.vercel.app) · [LinkedIn](https://www.linkedin.com/in/ilyas-sahmoudi/) · [GitHub](https://github.com/ilyas-sahmoudi)
