#ifndef MOVE_H
#define MOVE_H

#include "Piece.h"

// Un coup : case de départ, case d'arrivée et, pour un pion qui arrive
// sur la dernière rangée, la pièce choisie pour la promotion.
// Les lignes vont de 0 (rangée 8, côté des noirs) à 7 (rangée 1).
struct Move {
    int fromRow = -1;
    int fromCol = -1;
    int toRow = -1;
    int toCol = -1;
    PieceType promotion = PieceType::None;

    Move() = default;
    Move(int fr, int fc, int tr, int tc, PieceType promo = PieceType::None)
        : fromRow(fr), fromCol(fc), toRow(tr), toCol(tc), promotion(promo) {}

    bool isValid() const { return fromRow >= 0; }

    bool operator==(const Move& other) const {
        return fromRow == other.fromRow && fromCol == other.fromCol &&
               toRow == other.toRow && toCol == other.toCol &&
               promotion == other.promotion;
    }
    bool operator!=(const Move& other) const { return !(*this == other); }
};

#endif
