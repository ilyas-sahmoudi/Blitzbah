#ifndef PIECE_H
#define PIECE_H

// Types de base du jeu : pièces et couleurs.
// Cette partie n'utilise pas Qt, pour pouvoir être testée seule.

enum class PieceType { None, Pawn, Knight, Bishop, Rook, Queen, King };
enum class PieceColor { None, White, Black };

inline PieceColor opposite(PieceColor color) {
    if (color == PieceColor::White) return PieceColor::Black;
    if (color == PieceColor::Black) return PieceColor::White;
    return PieceColor::None;
}

struct Piece {
    PieceType type = PieceType::None;
    PieceColor color = PieceColor::None;

    Piece() = default;
    Piece(PieceType t, PieceColor c) : type(t), color(c) {}

    bool isEmpty() const { return type == PieceType::None; }
    bool is(PieceType t, PieceColor c) const { return type == t && color == c; }

    bool operator==(const Piece& other) const {
        return type == other.type && color == other.color;
    }
    bool operator!=(const Piece& other) const { return !(*this == other); }
};

#endif
