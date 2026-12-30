#include "ChessEngine.h"

#include <sstream>

#include <algorithm>
#include <map>
#include <random>

namespace {

const int MATE_SCORE = 100000;
const int INFINITY_SCORE = 1000000;
const int MAX_QUIESCENCE_PLY = 12;
const int MATE_THRESHOLD = MATE_SCORE - 1000;
const std::size_t TABLE_SIZE = 1 << 18;

int pieceValue(PieceType type) {
    switch (type) {
    case PieceType::Pawn:   return 100;
    case PieceType::Knight: return 320;
    case PieceType::Bishop: return 330;
    case PieceType::Rook:   return 500;
    case PieceType::Queen:  return 900;
    case PieceType::King:   return 0;
    default: return 0;
    }
}

// Tables de position (du point de vue des blancs, ligne 0 = 8e rangée) :
// bonus quand une pièce est sur une bonne case.
const int PAWN_TABLE[8][8] = {
    {  0,  0,  0,  0,  0,  0,  0,  0},
    { 50, 50, 50, 50, 50, 50, 50, 50},
    { 10, 10, 20, 30, 30, 20, 10, 10},
    {  5,  5, 10, 25, 25, 10,  5,  5},
    {  0,  0,  0, 20, 20,  0,  0,  0},
    {  5, -5,-10,  0,  0,-10, -5,  5},
    {  5, 10, 10,-20,-20, 10, 10,  5},
    {  0,  0,  0,  0,  0,  0,  0,  0}};

const int KNIGHT_TABLE[8][8] = {
    {-50,-40,-30,-30,-30,-30,-40,-50},
    {-40,-20,  0,  0,  0,  0,-20,-40},
    {-30,  0, 10, 15, 15, 10,  0,-30},
    {-30,  5, 15, 20, 20, 15,  5,-30},
    {-30,  0, 15, 20, 20, 15,  0,-30},
    {-30,  5, 10, 15, 15, 10,  5,-30},
    {-40,-20,  0,  5,  5,  0,-20,-40},
    {-50,-40,-30,-30,-30,-30,-40,-50}};

const int BISHOP_TABLE[8][8] = {
    {-20,-10,-10,-10,-10,-10,-10,-20},
    {-10,  0,  0,  0,  0,  0,  0,-10},
    {-10,  0,  5, 10, 10,  5,  0,-10},
    {-10,  5,  5, 10, 10,  5,  5,-10},
    {-10,  0, 10, 10, 10, 10,  0,-10},
    {-10, 10, 10, 10, 10, 10, 10,-10},
    {-10,  5,  0,  0,  0,  0,  5,-10},
    {-20,-10,-10,-10,-10,-10,-10,-20}};

const int ROOK_TABLE[8][8] = {
    {  0,  0,  0,  0,  0,  0,  0,  0},
    {  5, 10, 10, 10, 10, 10, 10,  5},
    { -5,  0,  0,  0,  0,  0,  0, -5},
    { -5,  0,  0,  0,  0,  0,  0, -5},
    { -5,  0,  0,  0,  0,  0,  0, -5},
    { -5,  0,  0,  0,  0,  0,  0, -5},
    { -5,  0,  0,  0,  0,  0,  0, -5},
    {  0,  0,  0,  5,  5,  0,  0,  0}};

const int QUEEN_TABLE[8][8] = {
    {-20,-10,-10, -5, -5,-10,-10,-20},
    {-10,  0,  0,  0,  0,  0,  0,-10},
    {-10,  0,  5,  5,  5,  5,  0,-10},
    { -5,  0,  5,  5,  5,  5,  0, -5},
    {  0,  0,  5,  5,  5,  5,  0, -5},
    {-10,  5,  5,  5,  5,  5,  0,-10},
    {-10,  0,  5,  0,  0,  0,  0,-10},
    {-20,-10,-10, -5, -5,-10,-10,-20}};

// Roi en milieu de partie : à l'abri derrière ses pions.
const int KING_MIDDLE_TABLE[8][8] = {
    {-30,-40,-40,-50,-50,-40,-40,-30},
    {-30,-40,-40,-50,-50,-40,-40,-30},
    {-30,-40,-40,-50,-50,-40,-40,-30},
    {-30,-40,-40,-50,-50,-40,-40,-30},
    {-20,-30,-30,-40,-40,-30,-30,-20},
    {-10,-20,-20,-20,-20,-20,-20,-10},
    { 20, 20,  0,  0,  0,  0, 20, 20},
    { 20, 30, 10,  0,  0, 10, 30, 20}};

// Roi en finale : il doit venir au centre.
const int KING_END_TABLE[8][8] = {
    {-50,-40,-30,-20,-20,-30,-40,-50},
    {-30,-20,-10,  0,  0,-10,-20,-30},
    {-30,-10, 20, 30, 30, 20,-10,-30},
    {-30,-10, 30, 40, 40, 30,-10,-30},
    {-30,-10, 30, 40, 40, 30,-10,-30},
    {-30,-10, 20, 30, 30, 20,-10,-30},
    {-30,-30,  0,  0,  0,  0,-30,-30},
    {-50,-30,-30,-30,-30,-30,-30,-50}};

int positionBonus(PieceType type, int row, int col, bool endgame) {
    switch (type) {
    case PieceType::Pawn:   return PAWN_TABLE[row][col];
    case PieceType::Knight: return KNIGHT_TABLE[row][col];
    case PieceType::Bishop: return BISHOP_TABLE[row][col];
    case PieceType::Rook:   return ROOK_TABLE[row][col];
    case PieceType::Queen:  return QUEEN_TABLE[row][col];
    case PieceType::King:   return endgame ? KING_END_TABLE[row][col] : KING_MIDDLE_TABLE[row][col];
    default: return 0;
    }
}

// Lignes d'ouverture connues (notation : case de départ + case d'arrivée).
const char* const OPENING_LINES[] = {
    "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6",          // Espagnole
    "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6",          // Italienne
    "e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6",          // Écossaise
    "e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4",          // Petrov
    "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6",// Sicilienne Najdorf
    "e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5",// Sicilienne
    "e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7",          // Française
    "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5",          // Caro-Kann
    "e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6",          // Scandinave
    "d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7",          // Gambit dame refusé
    "d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4",          // Slave
    "d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8",          // Nimzo-indienne
    "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6",          // Est-indienne
    "c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5",          // Anglaise
    "g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7",          // Réti
};

Move parseMove(const std::string& text) {
    return Move('8' - text[1], text[0] - 'a', '8' - text[3], text[2] - 'a');
}

// Pour chaque position du livre : les coups qu'on peut y jouer.
const std::map<std::uint64_t, std::vector<Move>>& openingBook() {
    static const std::map<std::uint64_t, std::vector<Move>> book = [] {
        std::map<std::uint64_t, std::vector<Move>> result;
        for (const char* line : OPENING_LINES) {
            Board board;
            std::istringstream in(line);
            std::string text;
            while (in >> text) {
                Move move = parseMove(text);
                auto& moves = result[board.hash()];
                if (std::find(moves.begin(), moves.end(), move) == moves.end()) moves.push_back(move);
                if (!board.makeMove(move)) break;
            }
        }
        return result;
    }();
    return book;
}

std::mt19937& randomGenerator() {
    static std::mt19937 generator{std::random_device{}()};
    return generator;
}

int toTable(int score, int ply) {
    if (score > MATE_THRESHOLD) return score + ply;
    if (score < -MATE_THRESHOLD) return score - ply;
    return score;
}

int fromTable(int score, int ply) {
    if (score > MATE_THRESHOLD) return score - ply;
    if (score < -MATE_THRESHOLD) return score + ply;
    return score;
}

}  // namespace

EngineSettings EngineSettings::forLevel(int level) {
    EngineSettings s;
    // 7 niveaux, du plus faible au plus fort :
    //  0 Débutant : voit un demi-coup, joue souvent au hasard et laisse tomber des pièces (même la dame).
    //  1 Novice   : un demi-coup, fait souvent une grosse faute (une pièce).
    //  2 Facile   : un demi-coup, fait parfois une faute (une pièce légère au plus).
    //  3 Moyen    : 2 demi-coups, fait parfois une petite faute (un pion, une mauvaise case).
    //  4 Confirmé : 3 demi-coups, fait rarement une petite faute.
    //  5 Difficile : 4 demi-coups, sans faute.
    //  6 Expert   : aussi loin que le temps le permet.
    switch (level) {
    case 0:
        s.maxDepth = 1; s.timeLimitMs = 200; s.randomMargin = 150;
        s.mistakeChance = 60; s.mistakeMaxLoss = 1000; s.useOpeningBook = false;
        break;
    case 1:
        s.maxDepth = 1; s.timeLimitMs = 300; s.randomMargin = 90;
        s.mistakeChance = 45; s.mistakeMaxLoss = 700;
        break;
    case 2:
        s.maxDepth = 1; s.timeLimitMs = 300; s.randomMargin = 60;
        s.mistakeChance = 30; s.mistakeMaxLoss = 400;
        break;
    case 3:
        s.maxDepth = 2; s.timeLimitMs = 600; s.randomMargin = 35;
        s.mistakeChance = 20; s.mistakeMaxLoss = 250;
        break;
    case 4:
        s.maxDepth = 3; s.timeLimitMs = 800; s.randomMargin = 20;
        s.mistakeChance = 10; s.mistakeMaxLoss = 150;
        break;
    case 5:  s.maxDepth = 4;  s.timeLimitMs = 1500; break;
    // 7 : analyse du coach (pas un niveau de jeu) : rapide, sans hasard ni livre d'ouvertures,
    // pour donner une vraie évaluation de chaque position de la partie.
    case ANALYSIS_LEVEL: s.maxDepth = 5; s.timeLimitMs = 350; s.useOpeningBook = false; break;
    default: s.maxDepth = 30; s.timeLimitMs = 4000; break;
    }
    return s;
}

ChessEngine::ChessEngine(EngineSettings engineSettings)
    : settings(engineSettings), table(TABLE_SIZE) {}

// =====================================================
// ÉVALUATION
// =====================================================

int ChessEngine::evaluate(const Board& board) const {
    int nonPawnMaterial = 0;
    bool queens = false;
    int whiteBishops = 0, blackBishops = 0;
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& p = board.pieceAt(r, c);
            if (p.type == PieceType::Queen) queens = true;
            if (p.type == PieceType::Bishop) (p.color == PieceColor::White ? whiteBishops : blackBishops)++;
            if (p.type != PieceType::Pawn && p.type != PieceType::King)
                nonPawnMaterial += pieceValue(p.type);
        }
    }
    bool endgame = !queens || nonPawnMaterial <= 1300;

    int score = 0;  // positif = avantage blanc
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& p = board.pieceAt(r, c);
            if (p.isEmpty()) continue;
            if (p.color == PieceColor::White) {
                score += pieceValue(p.type) + positionBonus(p.type, r, c, endgame);
            } else {
                // Les tables sont écrites pour les blancs : on les retourne pour les noirs.
                score -= pieceValue(p.type) + positionBonus(p.type, 7 - r, c, endgame);
            }
        }
    }
    // La paire de fous vaut un peu plus que deux fous séparés.
    if (whiteBishops >= 2) score += 30;
    if (blackBishops >= 2) score -= 30;

    return board.sideToMove() == PieceColor::White ? score : -score;
}

// =====================================================
// RECHERCHE
// =====================================================

void ChessEngine::orderMoves(const Board& board, std::vector<Move>& moves, const Move& first) const {
    // Les coups prometteurs d'abord (meilleur coup déjà connu, prises, promotions) :
    // l'élagage alpha-bêta coupe alors beaucoup plus de branches.
    auto score = [&](const Move& m) {
        if (first.isValid() && m == first) return 1000000;
        int s = 0;
        const Piece& target = board.pieceAt(m.toRow, m.toCol);
        if (!target.isEmpty()) {
            s += 10 * pieceValue(target.type) - pieceValue(board.pieceAt(m.fromRow, m.fromCol).type);
        } else if (board.isCapture(m)) {
            s += 10 * pieceValue(PieceType::Pawn);
        }
        if (m.promotion != PieceType::None) s += pieceValue(m.promotion);
        return s;
    };
    std::stable_sort(moves.begin(), moves.end(),
                     [&score](const Move& a, const Move& b) { return score(a) > score(b); });
}

bool ChessEngine::outOfTime() {
    if (timeUp) return true;
    if ((nodes & 1023) == 0) {
        if (stopRequested || std::chrono::steady_clock::now() >= deadline) timeUp = true;
    }
    return timeUp;
}

bool ChessEngine::isRepetition(std::uint64_t key) const {
    if (gamePositions.count(key)) return true;
    return std::find(searchPath.begin(), searchPath.end(), key) != searchPath.end();
}

int ChessEngine::quiescence(const Board& board, int alpha, int beta, int ply) {
    nodes++;
    if (outOfTime()) return 0;

    // On ne s'arrête pas au milieu d'un échange de pièces : on continue les prises
    // jusqu'à une position calme, sinon l'IA croit gagner une pièce qu'elle va reperdre.
    int standPat = evaluate(board);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (ply >= MAX_QUIESCENCE_PLY + 20) return alpha;

    std::vector<Move> captures;
    for (const Move& m : board.pseudoLegalMoves()) {
        if (board.isCapture(m) || m.promotion == PieceType::Queen) captures.push_back(m);
    }
    orderMoves(board, captures, Move());

    PieceColor mover = board.sideToMove();
    for (const Move& m : captures) {
        Board next = board;
        next.applyMove(m, false);
        if (next.isInCheck(mover)) continue;   // coup illégal
        int score = -quiescence(next, -beta, -alpha, ply + 1);
        if (timeUp) return 0;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
    }
    return alpha;
}

int ChessEngine::negamax(const Board& board, int depth, int alpha, int beta, int ply) {
    nodes++;
    if (outOfTime()) return 0;

    std::uint64_t key = board.hash();
    // Revenir à une position déjà vue = nulle : l'IA l'évite quand elle gagne.
    if (ply > 0 && isRepetition(key)) return 0;

    TableEntry& entry = table[key & (TABLE_SIZE - 1)];
    Move tableMove;
    if (entry.key == key) {
        tableMove = entry.best;
        if (entry.depth >= depth) {
            int stored = fromTable(entry.score, ply);
            if (entry.flag == 0) return stored;
            if (entry.flag == 1 && stored >= beta) return stored;
            if (entry.flag == 2 && stored <= alpha) return stored;
        }
    }

    PieceColor mover = board.sideToMove();
    bool inCheck = board.isInCheck(mover);
    if (inCheck && ply < 40) depth++;   // on regarde plus loin quand le roi est en échec
    if (depth <= 0) {
        // Feuille : on vérifie seulement qu'il reste un coup légal (sinon mat ou pat).
        if (board.legalMoves().empty()) return inCheck ? -(MATE_SCORE - ply) : 0;
        return quiescence(board, alpha, beta, ply);
    }

    std::vector<Move> moves = board.pseudoLegalMoves();
    orderMoves(board, moves, tableMove);
    int originalAlpha = alpha;
    Move best;
    int legalCount = 0;

    searchPath.push_back(key);
    for (const Move& m : moves) {
        Board next = board;
        next.applyMove(m, false);
        if (next.isInCheck(mover)) continue;   // coup illégal : le roi resterait en échec
        legalCount++;
        if (!best.isValid()) best = m;
        int score = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
        if (timeUp) {
            searchPath.pop_back();
            return 0;
        }
        if (score > alpha) {
            alpha = score;
            best = m;
        }
        if (alpha >= beta) break;   // coupure : l'adversaire évitera cette branche
    }
    searchPath.pop_back();

    if (legalCount == 0) {
        // Mat : très mauvais (et plus il arrive tôt, pire c'est). Pat : nulle.
        return inCheck ? -(MATE_SCORE - ply) : 0;
    }

    entry.key = key;
    entry.depth = depth;
    entry.best = best;
    entry.score = toTable(alpha, ply);
    entry.flag = alpha <= originalAlpha ? 2 : (alpha >= beta ? 1 : 0);
    return alpha;
}

Move ChessEngine::bookMove(const Board& board) const {
    const auto& book = openingBook();
    auto it = book.find(board.hash());
    if (it == book.end()) return Move();
    std::vector<Move> legal = board.legalMoves();
    std::vector<Move> candidates;
    for (const Move& m : it->second) {
        if (std::find(legal.begin(), legal.end(), m) != legal.end()) candidates.push_back(m);
    }
    if (candidates.empty()) return Move();
    std::uniform_int_distribution<std::size_t> pick(0, candidates.size() - 1);
    return candidates[pick(randomGenerator())];
}

SearchResult ChessEngine::search(const Board& rootBoard) {
    SearchResult result;
    nodes = 0;
    timeUp = false;
    deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(settings.timeLimitMs);

    std::vector<Move> moves = rootBoard.legalMoves();
    if (moves.empty()) return result;
    int whiteSign = rootBoard.sideToMove() == PieceColor::White ? 1 : -1;

    if (settings.useOpeningBook) {
        Move book = bookMove(rootBoard);
        if (book.isValid()) {
            result.bestMove = book;
            result.fromBook = true;
            result.score = whiteSign * evaluate(rootBoard);
            return result;
        }
    }

    Board board = rootBoard;
    gamePositions.clear();
    const auto& played = rootBoard.playedPositions();
    for (std::size_t i = 0; i + 1 < played.size(); i++) gamePositions.insert(played[i]);
    board.clearHistory();
    searchPath.clear();
    std::uint64_t rootKey = board.hash();

    Move best = moves.front();
    int bestScore = 0;
    std::vector<std::pair<Move, int>> lastScores;

    // Approfondissement itératif : chaque tour plus profond profite du précédent
    // (meilleur coup essayé en premier, table de transposition remplie).
    for (int depth = 1; depth <= settings.maxDepth; depth++) {
        orderMoves(board, moves, best);
        int alpha = -INFINITY_SCORE;
        Move iterationBest = moves.front();
        std::vector<std::pair<Move, int>> scores;

        searchPath.push_back(rootKey);
        for (const Move& m : moves) {
            Board next = board;
            next.applyMove(m, false);
            // Avec un choix au hasard, on veut la vraie valeur de chaque coup (fenêtre large).
            bool everyScore = settings.randomMargin > 0 || settings.mistakeChance > 0;
            int lowerBound = everyScore ? -INFINITY_SCORE : alpha;
            int score = -negamax(next, depth - 1, -INFINITY_SCORE, -lowerBound, 1);
            if (timeUp) break;
            scores.emplace_back(m, score);
            if (score > alpha) {
                alpha = score;
                iterationBest = m;
            }
        }
        searchPath.pop_back();

        if (timeUp && depth > 1) break;   // profondeur pas terminée : on garde la précédente
        best = iterationBest;
        bestScore = alpha;
        lastScores = scores;
        result.depthReached = depth;
        if (timeUp || std::abs(bestScore) > MATE_THRESHOLD) break;
    }

    // Niveaux faciles : un peu de hasard parmi les coups presque aussi bons.
    // Pas quand un mat est en vue (pour ou contre) : on garde le meilleur coup.
    bool calm = !lastScores.empty() && std::abs(bestScore) < MATE_THRESHOLD;
    if (settings.randomMargin > 0 && calm) {
        std::vector<Move> close;
        for (const auto& [m, s] : lastScores) {
            if (s >= bestScore - settings.randomMargin) close.push_back(m);
        }
        if (!close.empty()) {
            std::uniform_int_distribution<std::size_t> pick(0, close.size() - 1);
            best = close[pick(randomGenerator())];
        }
    }

    // Erreur volontaire : un coup nettement moins bon, mais pas plus mauvais que
    // mistakeMaxLoss et jamais un coup qui se fait mater.
    if (settings.mistakeChance > 0 && calm) {
        std::uniform_int_distribution<int> percent(0, 99);
        if (percent(randomGenerator()) < settings.mistakeChance) {
            std::vector<std::pair<Move, int>> worse;
            for (const auto& [m, s] : lastScores) {
                int loss = bestScore - s;
                if (loss > settings.randomMargin && loss <= settings.mistakeMaxLoss && s > -MATE_THRESHOLD)
                    worse.emplace_back(m, s);
            }
            if (!worse.empty()) {
                std::uniform_int_distribution<std::size_t> pick(0, worse.size() - 1);
                const auto& chosen = worse[pick(randomGenerator())];
                best = chosen.first;
                bestScore = chosen.second;
                result.mistake = true;
            }
        }
    }

    result.bestMove = best;
    result.score = whiteSign * bestScore;
    result.mateFound = std::abs(bestScore) > MATE_THRESHOLD;
    if (result.mateFound) {
        int plies = MATE_SCORE - std::abs(bestScore);
        result.mateIn = (result.score > 0 ? 1 : -1) * ((plies + 1) / 2);
    }
    result.nodes = nodes;
    return result;
}
