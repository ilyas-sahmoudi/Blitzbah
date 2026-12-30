#ifndef CHESSENGINE_H
#define CHESSENGINE_H

#include <atomic>
#include <chrono>
#include <cstdint>
#include <unordered_set>
#include <vector>

#include "Board.h"

// Réglages d'un niveau de l'IA.
struct EngineSettings {
    int maxDepth = 4;          // profondeur maximale (en demi-coups)
    int timeLimitMs = 1000;    // temps de réflexion maximal
    int randomMargin = 0;      // > 0 : choisit au hasard parmi les coups presque aussi bons
    int mistakeChance = 0;     // % des coups où l'IA fait exprès une erreur (niveaux bas)
    int mistakeMaxLoss = 0;    // une erreur volontaire coûte au plus ceci (centipions)
    bool useOpeningBook = true;

    // 0 Débutant, 1 Novice, 2 Facile (profondeur 1), 3 Moyen (2), 4 Confirmé (3), 5 Difficile (4), 6 Expert (max).
    static constexpr int LEVEL_COUNT = 7;
    static constexpr int ANALYSIS_LEVEL = 7;   // analyse du coach, pas un niveau de jeu
    static EngineSettings forLevel(int level);
};

// Résultat d'une recherche.
struct SearchResult {
    Move bestMove;
    int score = 0;         // en centipions, du point de vue des blancs (+ = avantage blanc)
    int depthReached = 0;
    bool mateFound = false;
    int mateIn = 0;        // si mat trouvé : nombre de coups (+ les blancs matent, - les noirs)
    bool fromBook = false;
    bool mistake = false;  // coup choisi exprès moins bon (niveaux Débutant à Confirmé)
    long long nodes = 0;
};

// Intelligence artificielle :
//  - livre d'ouvertures pour les premiers coups ;
//  - approfondissement itératif (profondeur 1, puis 2, puis 3...) jusqu'à la limite de temps ;
//  - negamax avec élagage alpha-bêta et recherche de calme sur les prises ;
//  - table de transposition : une position déjà analysée n'est pas recalculée ;
//  - évite (ou recherche) la répétition selon qu'elle gagne ou qu'elle perd.
class ChessEngine {
public:
    explicit ChessEngine(EngineSettings settings = EngineSettings());

    SearchResult search(const Board& board);
    Move bestMove(const Board& board) { return search(board).bestMove; }

    // Permet à l'interface d'arrêter une recherche en cours.
    void stop() { stopRequested = true; }

private:
    struct TableEntry {
        std::uint64_t key = 0;
        int depth = -1;
        int score = 0;
        std::uint8_t flag = 0;   // 0 exact, 1 borne basse, 2 borne haute
        Move best;
    };

    EngineSettings settings;
    std::vector<TableEntry> table;
    std::unordered_set<std::uint64_t> gamePositions;   // positions déjà jouées dans la partie
    std::vector<std::uint64_t> searchPath;              // positions de la branche en cours
    std::chrono::steady_clock::time_point deadline;
    std::atomic<bool> stopRequested{false};
    bool timeUp = false;
    long long nodes = 0;

    int negamax(const Board& board, int depth, int alpha, int beta, int ply);
    int quiescence(const Board& board, int alpha, int beta, int ply);
    int evaluate(const Board& board) const;
    void orderMoves(const Board& board, std::vector<Move>& moves, const Move& first) const;
    bool outOfTime();
    bool isRepetition(std::uint64_t key) const;
    Move bookMove(const Board& board) const;
};

#endif
