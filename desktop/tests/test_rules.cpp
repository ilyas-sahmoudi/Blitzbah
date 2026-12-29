// Tests automatiques des règles du jeu.
// "Perft" compte tous les coups possibles jusqu'à une profondeur donnée et compare
// avec des valeurs de référence connues : si un seul coup est faux, le total change.

#include <chrono>
#include <cstdint>
#include <iostream>
#include <string>

#include "Board.h"
#include "ChessEngine.h"
#include "../src/core/Pgn.h"

namespace {

int failures = 0;

void check(bool condition, const std::string& name) {
    std::cout << (condition ? "  OK    " : "  ECHEC ") << name << "\n";
    if (!condition) failures++;
}

std::uint64_t perft(const Board& board, int depth) {
    if (depth == 0) return 1;
    std::uint64_t nodes = 0;
    for (const Move& m : board.legalMoves()) {
        if (depth == 1) {
            nodes++;
            continue;
        }
        Board next = board;
        next.applyMove(m, false);
        nodes += perft(next, depth - 1);
    }
    return nodes;
}

void testPerft(const std::string& name, const std::string& fen, int depth,
               std::uint64_t expected) {
    Board board;
    board.loadFEN(fen);
    board.clearHistory();
    std::uint64_t result = perft(board, depth);
    check(result == expected, "perft " + name + " profondeur " + std::to_string(depth) +
                                  " : " + std::to_string(result) + " (attendu " +
                                  std::to_string(expected) + ")");
}

EngineSettings testSettings(int depth) {
    EngineSettings s;
    s.maxDepth = depth;
    s.timeLimitMs = 60000;
    s.randomMargin = 0;
    s.useOpeningBook = false;
    return s;
}

Move parse(const std::string& uci) {
    Move m(('8' - uci[1]), uci[0] - 'a', ('8' - uci[3]), uci[2] - 'a');
    if (uci.size() == 5) {
        switch (uci[4]) {
        case 'q': m.promotion = PieceType::Queen; break;
        case 'r': m.promotion = PieceType::Rook; break;
        case 'b': m.promotion = PieceType::Bishop; break;
        case 'n': m.promotion = PieceType::Knight; break;
        }
    }
    return m;
}

}  // namespace

int main() {
    std::cout << "Generation des coups (perft)\n";
    const std::string start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const std::string kiwipete =
        "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    const std::string endgame = "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1";
    const std::string promotions =
        "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1";

    testPerft("depart", start, 1, 20);
    testPerft("depart", start, 2, 400);
    testPerft("depart", start, 3, 8902);
    testPerft("depart", start, 4, 197281);
    testPerft("kiwipete (roque, en passant)", kiwipete, 1, 48);
    testPerft("kiwipete (roque, en passant)", kiwipete, 2, 2039);
    testPerft("kiwipete (roque, en passant)", kiwipete, 3, 97862);
    testPerft("finale", endgame, 4, 43238);
    testPerft("promotions", promotions, 3, 9467);

    std::cout << "\nFEN\n";
    {
        Board b;
        b.loadFEN(kiwipete);
        check(b.toFEN() == kiwipete, "lecture puis ecriture FEN identiques");
    }

    std::cout << "\nFins de partie\n";
    {
        Board b;
        for (const char* m : {"f2f3", "e7e5", "g2g4"}) b.makeMove(parse(m));
        b.makeMove(parse("d8h4"));
        check(b.status() == GameStatus::Checkmate, "mat en deux coups (Fool's mate)");
    }
    {
        Board b;
        b.loadFEN("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
        check(b.status() == GameStatus::Stalemate, "pat detecte");
    }
    {
        Board b;
        b.loadFEN("8/8/4k3/8/8/3BK3/8/8 w - - 0 1");
        check(b.status() == GameStatus::InsufficientMaterial, "roi + fou contre roi = nulle");
    }
    {
        Board b;
        for (int i = 0; i < 2; i++) {
            for (const char* m : {"g1f3", "g8f6", "f3g1", "f6g8"}) b.makeMove(parse(m));
        }
        check(b.status() == GameStatus::ThreefoldRepetition, "triple repetition");
    }
    {
        Board b;
        b.loadFEN("8/8/4k3/8/8/4K3/8/R7 w - - 99 80");
        b.makeMove(parse("a1a2"));
        check(b.status() == GameStatus::FiftyMoveRule, "regle des 50 coups");
    }

    std::cout << "\nRegles speciales\n";
    {
        Board b;
        b.loadFEN("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
        check(b.makeMove(parse("e1g1")) && b.pieceAt(7, 5).type == PieceType::Rook,
              "petit roque deplace la tour");
    }
    {
        Board b;
        b.loadFEN("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
        check(b.makeMove(parse("e5d6")) && b.pieceAt(3, 3).isEmpty(),
              "prise en passant retire le pion");
    }
    {
        Board b;
        b.loadFEN("4k3/1P6/8/8/8/8/8/4K3 w - - 0 1");
        check(b.makeMove(parse("b7b8n")) && b.pieceAt(0, 1).type == PieceType::Knight,
              "promotion en cavalier");
    }
    {
        Board b;
        b.loadFEN("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1");
        check(b.toSAN(parse("e1c1")) == "O-O-O", "notation du grand roque");
        check(b.toSAN(parse("a1a8")) == "Ra8+", "notation de l'echec");
        b.loadFEN("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1");
        check(b.toSAN(parse("a1a8")) == "Ra8#", "notation du mat");
    }

    std::cout << "\nFormat PGN\n";
    {
        PgnGame game;
        game.tags["White"] = "Ilyas";
        game.tags["Black"] = "IA";
        game.tags["Result"] = "0-1";
        Board b;
        for (const char* m : {"f2f3", "e7e5", "g2g4", "d8h4"}) {
            Move mv = parse(m);
            game.moves.push_back(mv);
            b.makeMove(mv);
        }
        std::string text = Pgn::write(game);
        check(text.find("1. f3 e5 2. g4 Qh4# 0-1") != std::string::npos, "ecriture PGN");
        PgnGame back;
        std::string error;
        check(Pgn::read(text, back, error) && back.moves == game.moves &&
                  back.tags["White"] == "Ilyas",
              "relecture du PGN ecrit");
    }
    {
        const std::string pgn =
            "[Event \"Test\"]\n\n1. e4 {bon coup} e5 2. Nf3 (2. f4 exf4) Nc6 3. Bb5 a6 "
            "4. O-O Nf6 5. d4 exd4 6. e5 Ne4 1/2-1/2";
        PgnGame g;
        std::string error;
        check(Pgn::read(pgn, g, error) && g.moves.size() == 12,
              "lecture PGN avec commentaires et variantes");
    }

    std::cout << "\nNotation UCI (jeu en ligne)\n";
    {
        Board b;
        Move e4 = b.moveFromUCI("e2e4");
        check(e4.isValid() && Board::toUCI(e4) == "e2e4", "UCI e2e4");
        check(!b.moveFromUCI("e2e5").isValid(), "UCI coup illegal refuse");
        check(!b.moveFromUCI("n'importe").isValid(), "UCI texte invalide refuse");
        Board c;
        c.loadFEN("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
        check(c.moveFromUCI("e1g1").isValid() && c.moveFromUCI("e1c1").isValid(), "UCI roques e1g1 / e1c1");
        Board p;
        p.loadFEN("8/P7/8/8/8/8/8/k6K w - - 0 1");
        Move promo = p.moveFromUCI("a7a8n");
        check(promo.isValid() && promo.promotion == PieceType::Knight, "UCI promotion en cavalier");
    }

    std::cout << "\nIntelligence artificielle\n";
    {
        // Mat du couloir : la tour noire va en a1.
        Board b;
        b.loadFEN("r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1");
        ChessEngine engine(testSettings(2));
        check(engine.bestMove(b) == parse("a8a1"), "l'IA trouve le mat en un");
    }
    {
        // Le cavalier noir peut prendre la dame blanche gratuitement.
        Board b;
        b.loadFEN("4k3/8/8/8/2n5/8/3Q4/4K3 b - - 0 1");
        ChessEngine engine(testSettings(3));
        check(engine.bestMove(b) == parse("c4d2"), "l'IA prend la dame offerte");
    }
    {
        // Les blancs aussi : l'IA joue bien des deux cotes.
        Board b;
        b.loadFEN("4k3/3q4/8/2N5/8/8/8/4K3 w - - 0 1");
        ChessEngine engine(testSettings(3));
        check(engine.bestMove(b) == parse("c5d7"), "l'IA joue aussi avec les blancs");
    }
    {
        Board b;
        auto t0 = std::chrono::steady_clock::now();
        ChessEngine engine(testSettings(4));
        Move m = engine.bestMove(b);
        auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(
                      std::chrono::steady_clock::now() - t0).count();
        check(m.isValid(), "coup d'ouverture profondeur 4 en " + std::to_string(ms) + " ms");
    }

    {
        // Le meme position atteinte par deux ordres de coups differents a la meme empreinte.
        Board a, b;
        for (const char* m : {"g1f3", "g8f6", "b1c3"}) a.makeMove(parse(m));
        for (const char* m : {"b1c3", "g8f6", "g1f3"}) b.makeMove(parse(m));
        check(a.hash() == b.hash(), "hachage identique pour une transposition");
    }
    {
        Board b;
        ChessEngine engine(EngineSettings::forLevel(1));
        SearchResult r = engine.search(b);
        check(r.fromBook && r.bestMove.isValid(), "premier coup tire du livre d'ouvertures");
    }
    {
        // Position calme du milieu de partie : le niveau Expert respecte sa limite de temps.
        Board b;
        b.loadFEN("r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R2QK2R w KQ - 0 8");
        EngineSettings s = EngineSettings::forLevel(3);
        s.timeLimitMs = 1500;
        ChessEngine engine(s);
        auto t0 = std::chrono::steady_clock::now();
        SearchResult r = engine.search(b);
        auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(
                      std::chrono::steady_clock::now() - t0).count();
        check(r.bestMove.isValid() && ms < 2500,
              "Expert : profondeur " + std::to_string(r.depthReached) + " atteinte en " +
                  std::to_string(ms) + " ms");
    }

    std::cout << "\n" << (failures == 0 ? "Tous les tests passent." : "Des tests echouent.")
              << "\n";
    return failures == 0 ? 0 : 1;
}
