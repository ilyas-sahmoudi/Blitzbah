#include "PieceSet.h"

#include <QGuiApplication>
#include <QPainter>
#include <QSvgRenderer>

namespace {

QString fileName(const Piece& piece) {
    QString name = piece.color == PieceColor::White ? "w" : "b";
    switch (piece.type) {
    case PieceType::King:   return name + "K";
    case PieceType::Queen:  return name + "Q";
    case PieceType::Rook:   return name + "R";
    case PieceType::Bishop: return name + "B";
    case PieceType::Knight: return name + "N";
    case PieceType::Pawn:   return name + "P";
    default: return QString();
    }
}

}  // namespace

QHash<QString, QPixmap>& PieceSet::cache() {
    static QHash<QString, QPixmap> pixmaps;
    return pixmaps;
}

QPixmap PieceSet::pixmap(const Piece& piece, int size) {
    if (piece.isEmpty() || size <= 0) return QPixmap();
    QString name = fileName(piece);
    QString key = name + QString::number(size);

    auto& pixmaps = cache();
    auto it = pixmaps.find(key);
    if (it != pixmaps.end()) return it.value();

    // Image nette sur les écrans haute résolution.
    qreal ratio = qApp ? qApp->devicePixelRatio() : 1.0;
    QPixmap image(QSize(size, size) * ratio);
    image.fill(Qt::transparent);
    QSvgRenderer renderer(QString(":/pieces/%1.svg").arg(name));
    QPainter painter(&image);
    painter.setRenderHint(QPainter::Antialiasing);
    renderer.render(&painter);
    painter.end();
    image.setDevicePixelRatio(ratio);

    pixmaps.insert(key, image);
    return image;
}
