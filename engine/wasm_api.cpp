// Interface entre le moteur C++ (règles + IA) et le site web.
// Compilé en WebAssembly (build.sh). Les fonctions reçoivent la liste des coups joués
// depuis le début (UCI séparés par des espaces) et renvoient du JSON.
#include <cstdlib>
#include <sstream>
#include <string>

#include "Board.h"
#include "ChessEngine.h"

namespace {

std::string output;   // dernier résultat, lu par JavaScript

// Rejoue la partie. Renvoie faux si un coup n'est pas légal.
bool replay(const char* moves, Board& board, std::string* sans = nullptr) {
    board.reset();
    std::istringstream in(moves ? moves : "");
    std::string uci;
    while (in >> uci) {
        Move move = board.moveFromUCI(uci);
        if (!move.isValid()) return false;
        if (sans) *sans += (sans->empty() ? "\"" : ",\"") + board.toSAN(move) + "\"";
        board.applyMove(move, true);
    }
    return true;
}

const char* statusName(GameStatus status) {
    switch (status) {
    case GameStatus::Checkmate: return "checkmate";
    case GameStatus::Stalemate: return "stalemate";
    case GameStatus::FiftyMoveRule: return "fifty";
    case GameStatus::ThreefoldRepetition: return "repetition";
    case GameStatus::InsufficientMaterial: return "material";
    default: return "ongoing";
    }
}

}  // namespace

extern "C" {

// Mémoire pour les chaînes envoyées par JavaScript.
__attribute__((export_name("alloc"))) char* alloc(int size) { return static_cast<char*>(std::malloc(size)); }
__attribute__((export_name("dealloc"))) void dealloc(char* p) { std::free(p); }

// État de la partie : position (FEN), trait, statut, échec, coups légaux, notation SAN.
__attribute__((export_name("game_state"))) const char* game_state(const char* moves) {
    Board board;
    std::string sans;
    if (!replay(moves, board, &sans)) { output = "{\"error\":\"illegal\"}"; return output.c_str(); }
    std::string legal;
    for (const Move& m : board.legalMoves()) legal += (legal.empty() ? "\"" : ",\"") + Board::toUCI(m) + "\"";
    output = "{\"fen\":\"" + board.toFEN() + "\",\"turn\":\"" +
             (board.sideToMove() == PieceColor::White ? "w" : "b") + "\",\"status\":\"" +
             statusName(board.status()) + "\",\"check\":" + (board.isInCheck(board.sideToMove()) ? "true" : "false") +
             ",\"legal\":[" + legal + "],\"san\":[" + sans + "]}";
    return output.c_str();
}

// Coup de l'IA. level : 0 Débutant, 1 Novice, 2 Facile, 3 Moyen, 4 Confirmé, 5 Difficile, 6 Expert.
// "mistake" : vrai si le niveau a choisi exprès un coup moins bon.
__attribute__((export_name("best_move"))) const char* best_move(const char* moves, int level) {
    Board board;
    if (!replay(moves, board)) { output = "{\"error\":\"illegal\"}"; return output.c_str(); }
    ChessEngine engine(EngineSettings::forLevel(level));
    SearchResult r = engine.search(board);
    output = "{\"move\":\"" + (r.bestMove.isValid() ? Board::toUCI(r.bestMove) : std::string()) +
             "\",\"score\":" + std::to_string(r.score) + ",\"mate\":" + std::to_string(r.mateFound ? r.mateIn : 0) +
             ",\"depth\":" + std::to_string(r.depthReached) + ",\"book\":" + (r.fromBook ? "true" : "false") +
             ",\"mistake\":" + (r.mistake ? "true" : "false") + "}";
    return output.c_str();
}

}  // extern "C"

// WebAssembly sans exceptions : si la bibliothèque standard voulait en lancer une
// (mémoire épuisée), on arrête simplement le programme.
extern "C" void* __cxa_allocate_exception(std::size_t) { std::abort(); }
extern "C" void __cxa_throw(void*, void*, void (*)(void*)) { std::abort(); }
extern "C" void __cxa_rethrow() { std::abort(); }
extern "C" void* __cxa_begin_catch(void*) { std::abort(); }
extern "C" void __cxa_end_catch() {}
