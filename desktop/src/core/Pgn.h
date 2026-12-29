#ifndef PGN_H
#define PGN_H

#include <map>
#include <string>
#include <vector>

#include "Board.h"

// Format PGN : le format standard pour enregistrer une partie d'échecs.
// Il se lit sur chess.com, lichess, et dans tous les logiciels d'échecs.
struct PgnGame {
    std::map<std::string, std::string> tags;   // Event, Date, White, Black, Result...
    std::string startFen;                      // vide = position de départ normale
    std::vector<Move> moves;
};

namespace Pgn {

// Écrit une partie au format PGN.
std::string write(const PgnGame& game);

// Lit une partie PGN. Renvoie false (et un message) si un coup est illisible ou illégal.
bool read(const std::string& text, PgnGame& game, std::string& error);

// Cherche le coup légal qui correspond à une notation comme "Nf3", "exd5" ou "O-O".
bool findMove(const Board& board, const std::string& san, Move& move);

}  // namespace Pgn

#endif
