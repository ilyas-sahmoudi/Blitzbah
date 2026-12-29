#ifndef BOARD_H
#define BOARD_H

#include <cstdint>
#include <string>
#include <vector>
#include "Move.h"
#include "Piece.h"

// État de la partie après un coup.
enum class GameStatus {
    Ongoing,
    Checkmate,
    Stalemate,
    FiftyMoveRule,
    ThreefoldRepetition,
    InsufficientMaterial
};

// Plateau d'échecs avec toutes les règles officielles :
// roque, prise en passant, promotion, échec, mat, pat et nulles.
class Board {
public:
    Board();

    // Remet la position de départ.
    void reset();

    // Lit / écrit une position au format FEN (utilisé pour la sauvegarde et les tests).
    bool loadFEN(const std::string& fen);
    std::string toFEN() const;

    const Piece& pieceAt(int row, int col) const { return squares[row][col]; }
    PieceColor sideToMove() const { return turn; }
    int fullmoveNumber() const { return fullmoves; }
    const Move& lastMove() const { return previousMove; }

    // Coups légaux de la couleur qui doit jouer.
    std::vector<Move> legalMoves() const;
    std::vector<Move> legalMovesFrom(int row, int col) const;

    // Coups qui respectent le déplacement des pièces, sans vérifier si le roi reste en échec
    // (plus rapide : l'IA fait elle-même cette vérification après avoir joué le coup).
    std::vector<Move> pseudoLegalMoves() const;

    // Joue un coup après avoir vérifié qu'il est légal.
    bool makeMove(const Move& move);

    // Joue un coup sans vérification (le moteur ne joue que des coups légaux).
    void applyMove(const Move& move, bool recordHistory = true);

    bool isInCheck(PieceColor color) const;
    bool isSquareAttacked(int row, int col, PieceColor attacker) const;
    bool isCapture(const Move& move) const;
    bool isPromotionMove(int fromRow, int fromCol, int toRow) const;

    GameStatus status() const;

    // Notation algébrique (ex. "Nf3", "exd5", "O-O", "e8=Q+"). À appeler AVANT de jouer le coup.
    std::string toSAN(const Move& move) const;

    // Notation UCI (e2e4, e7e8q), utilisée pour le jeu en ligne.
    static std::string toUCI(const Move& move);
    // Coup légal correspondant à un texte UCI, ou un coup invalide.
    Move moveFromUCI(const std::string& text) const;

    // Le moteur n'a pas besoin de l'historique des positions : on le vide pour copier vite.
    void clearHistory() { positionHistory.clear(); hashHistory.clear(); }

    // Empreinte de la position (hachage de Zobrist), utilisée par l'IA pour reconnaître
    // une position déjà analysée ou déjà jouée.
    std::uint64_t hash() const;
    const std::vector<std::uint64_t>& playedPositions() const { return hashHistory; }

private:
    Piece squares[8][8];
    PieceColor turn = PieceColor::White;

    bool whiteKingSide = true;
    bool whiteQueenSide = true;
    bool blackKingSide = true;
    bool blackQueenSide = true;

    int enPassantRow = -1;   // case où un pion peut prendre en passant
    int enPassantCol = -1;

    int halfmoveClock = 0;   // pour la règle des 50 coups
    int fullmoves = 1;

    Move previousMove;
    std::vector<std::string> positionHistory;  // pour la triple répétition
    std::vector<std::uint64_t> hashHistory;    // mêmes positions, pour l'IA

    void generatePseudoLegalMoves(std::vector<Move>& moves) const;
    void addPawnMoves(int row, int col, std::vector<Move>& moves) const;
    void addSlidingMoves(int row, int col, const int directions[][2], int count,
                         std::vector<Move>& moves) const;
    void addStepMoves(int row, int col, const int offsets[][2], int count,
                      std::vector<Move>& moves) const;
    void addCastlingMoves(int row, int col, std::vector<Move>& moves) const;

    bool findKing(PieceColor color, int& row, int& col) const;
    bool hasInsufficientMaterial() const;
    std::string positionKey() const;
};

#endif
