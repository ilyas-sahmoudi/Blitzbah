#ifndef PIECESET_H
#define PIECESET_H

#include <QHash>
#include <QPixmap>

#include "Piece.h"

// Dessins des pièces (fichiers SVG intégrés). Les images sont calculées une fois
// pour chaque taille puis gardées en mémoire, pour un affichage rapide.
class PieceSet {
public:
    static QPixmap pixmap(const Piece& piece, int size);

private:
    static QHash<QString, QPixmap>& cache();
};

#endif
