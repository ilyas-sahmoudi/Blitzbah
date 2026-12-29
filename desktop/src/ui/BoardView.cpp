#include "BoardView.h"
#include "Tr.h"

#include <QMenu>
#include <QMouseEvent>
#include <QPainter>
#include <QPainterPath>
#include <QtMath>

#include "GameSession.h"
#include "PieceSet.h"

namespace {

const QColor LAST_MOVE(255, 235, 59, 95);
const QColor SELECTED(255, 235, 59, 140);
const QColor HINT_DOT(0, 0, 0, 50);
const QColor HINT_ARROW(108, 179, 78, 200);

}  // namespace

BoardView::BoardView(GameSession* gameSession, QWidget* parent)
    : QWidget(parent), session(gameSession), colors(Theme::boardThemes().first()) {
    setMouseTracking(true);
    setSizePolicy(QSizePolicy::Expanding, QSizePolicy::Expanding);

    animation.setDuration(180);
    animation.setEasingCurve(QEasingCurve::OutCubic);
    animation.setStartValue(0.0);
    animation.setEndValue(1.0);
    connect(&animation, &QVariantAnimation::valueChanged, this, [this](const QVariant& value) {
        animationProgress = value.toDouble();
        update();
    });
    connect(&animation, &QVariantAnimation::finished, this, [this]() {
        animationProgress = 1.0;
        animatedMove = Move();
        update();
    });

    connect(session, &GameSession::displayChanged, this, &BoardView::onDisplayChanged);
    connect(session, &GameSession::thinkingChanged, this, [this]() { update(); });
}

void BoardView::setFlipped(bool value) {
    flipped = value;
    update();
}

void BoardView::setColors(const Theme::BoardColors& newColors) {
    colors = newColors;
    update();
}

void BoardView::showHint(const Move& move) {
    hintMove = move;
    update();
}

void BoardView::onDisplayChanged(const Move& move, bool animate) {
    clearSelection();
    hintMove = Move();
    animation.stop();
    if (animate && move.isValid()) {
        animatedMove = move;
        animationProgress = 0.0;
        animation.start();
    } else {
        animatedMove = Move();
        animationProgress = 1.0;
    }
    update();
}

// =====================================================
// GÉOMÉTRIE
// =====================================================

// Le cadre autour des cases fait 0,45 case de chaque côté.
const double FRAME_RATIO = 0.45;

int BoardView::squareSize() const {
    return static_cast<int>(qMin(width(), height()) / (8 + 2 * FRAME_RATIO));
}

QRectF BoardView::boardRect() const {
    int side = squareSize() * 8;
    return QRectF((width() - side) / 2.0, (height() - side) / 2.0, side, side);
}

QRectF BoardView::squareRect(int row, int col) const {
    int size = squareSize();
    int r = flipped ? 7 - row : row;
    int c = flipped ? 7 - col : col;
    QRectF board = boardRect();
    return QRectF(board.left() + c * size, board.top() + r * size, size, size);
}

bool BoardView::squareAt(const QPointF& pos, int& row, int& col) const {
    QRectF board = boardRect();
    if (!board.contains(pos)) return false;
    int size = squareSize();
    col = static_cast<int>((pos.x() - board.left()) / size);
    row = static_cast<int>((pos.y() - board.top()) / size);
    col = qBound(0, col, 7);
    row = qBound(0, row, 7);
    if (flipped) {
        row = 7 - row;
        col = 7 - col;
    }
    return true;
}

void BoardView::resizeEvent(QResizeEvent* event) {
    QWidget::resizeEvent(event);
    update();
}

// =====================================================
// SOURIS : clic-clic ou glisser-déposer
// =====================================================

void BoardView::select(int row, int col) {
    selectedRow = row;
    selectedCol = col;
    targets = session->currentBoard().legalMovesFrom(row, col);
}

void BoardView::clearSelection() {
    selectedRow = selectedCol = -1;
    targets.clear();
    dragging = false;
}

void BoardView::mousePressEvent(QMouseEvent* event) {
    if (event->button() == Qt::RightButton) {
        clearSelection();
        hintMove = Move();
        update();
        return;
    }
    if (event->button() != Qt::LeftButton || !session->canHumanMove()) return;

    int row, col;
    if (!squareAt(event->position(), row, col)) return;

    // Une pièce est déjà choisie et on clique sur une case où elle peut aller : on joue.
    for (const Move& m : targets) {
        if (m.toRow == row && m.toCol == col) {
            tryMove(row, col);
            return;
        }
    }

    const Piece& piece = session->currentBoard().pieceAt(row, col);
    if (piece.color == session->currentBoard().sideToMove()) {
        pressedOnSelected = (row == selectedRow && col == selectedCol);
        select(row, col);
        dragging = true;
        dragPos = event->position();
    } else {
        clearSelection();
    }
    update();
}

void BoardView::mouseMoveEvent(QMouseEvent* event) {
    int row, col;
    bool overPiece = false;
    if (squareAt(event->position(), row, col) && session->canHumanMove()) {
        const Piece& p = session->currentBoard().pieceAt(row, col);
        overPiece = p.color == session->currentBoard().sideToMove();
    }
    if (dragging) {
        dragPos = event->position();
        setCursor(Qt::ClosedHandCursor);
        update();
    } else {
        setCursor(overPiece ? Qt::OpenHandCursor : Qt::ArrowCursor);
    }
}

void BoardView::mouseReleaseEvent(QMouseEvent* event) {
    if (!dragging || event->button() != Qt::LeftButton) return;
    dragging = false;
    setCursor(Qt::ArrowCursor);

    int row, col;
    if (squareAt(event->position(), row, col)) {
        if (row == selectedRow && col == selectedCol) {
            // Simple clic sur la pièce : on la garde choisie (ou on l'enlève si déjà choisie).
            if (pressedOnSelected) clearSelection();
        } else {
            tryMove(row, col);
            return;
        }
    }
    update();
}

void BoardView::tryMove(int toRow, int toCol) {
    std::vector<Move> candidates;
    for (const Move& m : targets) {
        if (m.toRow == toRow && m.toCol == toCol) candidates.push_back(m);
    }
    if (candidates.empty()) {
        clearSelection();
        update();
        return;
    }

    Move move = candidates.front();
    if (candidates.size() > 1) {
        // Promotion : petit menu avec les dessins des pièces.
        PieceColor color = session->currentBoard().sideToMove();
        QMenu menu(this);
        struct Choice { PieceType type; const char* name; };
        const Choice choices[] = {{PieceType::Queen, QT_TRANSLATE_NOOP("ChessGame", "Dame")}, {PieceType::Rook, QT_TRANSLATE_NOOP("ChessGame", "Tour")},
                                  {PieceType::Bishop, QT_TRANSLATE_NOOP("ChessGame", "Fou")}, {PieceType::Knight, QT_TRANSLATE_NOOP("ChessGame", "Cavalier")}};
        for (const Choice& c : choices) {
            QAction* action = menu.addAction(QIcon(PieceSet::pixmap(Piece(c.type, color), 48)), T(c.name));
            action->setData(static_cast<int>(c.type));
        }
        menu.setStyleSheet("QMenu { icon-size: 40px; font-size: 15px; }");
        QRectF target = squareRect(toRow, toCol);
        QAction* chosen = menu.exec(mapToGlobal(target.center().toPoint()));
        if (!chosen) {
            clearSelection();
            update();
            return;
        }
        PieceType wanted = static_cast<PieceType>(chosen->data().toInt());
        for (const Move& m : candidates) {
            if (m.promotion == wanted) move = m;
        }
    }
    clearSelection();
    session->playHumanMove(move);
    update();
}

// =====================================================
// DESSIN
// =====================================================

void BoardView::drawArrow(QPainter& painter, const Move& move, const QColor& color) const {
    QPointF from = squareRect(move.fromRow, move.fromCol).center();
    QPointF to = squareRect(move.toRow, move.toCol).center();
    double size = squareSize();
    QLineF line(from, to);
    double headLength = size * 0.42;
    double width = size * 0.16;
    QLineF shaft(from, to);
    shaft.setLength(line.length() - headLength * 0.9);

    painter.setPen(QPen(color, width, Qt::SolidLine, Qt::FlatCap));
    painter.drawLine(shaft);

    double angle = qAtan2(to.y() - from.y(), to.x() - from.x());
    QPointF left = to - QPointF(qCos(angle - 0.45) * headLength, qSin(angle - 0.45) * headLength);
    QPointF right = to - QPointF(qCos(angle + 0.45) * headLength, qSin(angle + 0.45) * headLength);
    QPainterPath head;
    head.moveTo(to);
    head.lineTo(left);
    head.lineTo(right);
    head.closeSubpath();
    painter.setPen(Qt::NoPen);
    painter.setBrush(color);
    painter.drawPath(head);
}

void BoardView::paintEvent(QPaintEvent*) {
    QPainter painter(this);
    painter.setRenderHint(QPainter::Antialiasing);
    painter.setRenderHint(QPainter::SmoothPixmapTransform);

    const Board& board = session->displayedBoard();
    int size = squareSize();
    QRectF frame = boardRect();

    // Cadre du plateau, posé sur la table avec une ombre
    double border = size * FRAME_RATIO;
    QRectF outer = frame.adjusted(-border, -border, border, border);
    painter.setPen(Qt::NoPen);
    for (int i = 14; i >= 1; i--) {
        painter.setBrush(QColor(0, 0, 0, 9));
        painter.drawRoundedRect(outer.adjusted(-i, -i + 8, i, i + 8), 12 + i, 12 + i);
    }
    QLinearGradient wood(outer.topLeft(), outer.bottomRight());
    wood.setColorAt(0.0, colors.frame.lighter(135));
    wood.setColorAt(0.5, colors.frame);
    wood.setColorAt(1.0, colors.frame.darker(140));
    painter.setBrush(wood);
    painter.drawRoundedRect(outer, 12, 12);
    if (colors.table == "bois" || colors.table == "feutre") {
        // Cadre en bois : on ajoute les veines du bois par-dessus la couleur.
        static const QPixmap grain(":/tables/bois.jpg");
        QPainterPath framePath;
        framePath.addRoundedRect(outer, 12, 12);
        painter.save();
        painter.setClipPath(framePath);
        painter.setOpacity(0.45);
        painter.setCompositionMode(QPainter::CompositionMode_Overlay);
        painter.drawPixmap(outer, grain, QRectF(0, 0, grain.height(), grain.height()));
        painter.restore();
    }
    painter.setBrush(Qt::NoBrush);
    painter.setPen(QPen(QColor(255, 255, 255, 40), 1.5));
    painter.drawRoundedRect(outer.adjusted(1.5, 1.5, -1.5, -1.5), 11, 11);
    painter.setPen(QPen(QColor(0, 0, 0, 120), 3));
    painter.drawRect(frame.adjusted(-2, -2, 2, 2));

    // Coordonnées sur le cadre, comme sur un vrai échiquier
    QFont coordFont = font();
    coordFont.setPixelSize(qMax(10, static_cast<int>(border * 0.5)));
    coordFont.setBold(true);
    painter.setFont(coordFont);
    painter.setPen(colors.frame.lighter(260));
    for (int i = 0; i < 8; i++) {
        int col = flipped ? 7 - i : i;
        int row = flipped ? 7 - i : i;
        QRectF below(frame.left() + i * size, frame.bottom(), size, border);
        QRectF above(frame.left() + i * size, outer.top(), size, border);
        QRectF left(outer.left(), frame.top() + i * size, border, size);
        QRectF right(frame.right(), frame.top() + i * size, border, size);
        QString file(QChar('a' + col));
        QString rank = QString::number(8 - row);
        painter.drawText(below, Qt::AlignCenter, file);
        painter.drawText(above, Qt::AlignCenter, file);
        painter.drawText(left, Qt::AlignCenter, rank);
        painter.drawText(right, Qt::AlignCenter, rank);
    }

    QPainterPath clip;
    clip.addRect(frame);
    painter.setClipPath(clip);

    const Move& last = board.lastMove();
    int kingRow = -1, kingCol = -1;
    if (board.isInCheck(board.sideToMove())) {
        for (int r = 0; r < 8; r++)
            for (int c = 0; c < 8; c++)
                if (board.pieceAt(r, c).is(PieceType::King, board.sideToMove())) {
                    kingRow = r;
                    kingCol = c;
                }
    }

    // Cases
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            QRectF rect = squareRect(r, c);
            painter.fillRect(rect, (r + c) % 2 == 0 ? colors.light : colors.dark);
            if (last.isValid() && ((r == last.fromRow && c == last.fromCol) ||
                                   (r == last.toRow && c == last.toCol)))
                painter.fillRect(rect, LAST_MOVE);
            if (r == selectedRow && c == selectedCol) painter.fillRect(rect, SELECTED);
            if (r == kingRow && c == kingCol) {
                QRadialGradient glow(rect.center(), size * 0.6);
                glow.setColorAt(0.0, QColor(255, 40, 40, 230));
                glow.setColorAt(0.55, QColor(230, 30, 30, 140));
                glow.setColorAt(1.0, QColor(230, 30, 30, 0));
                painter.fillRect(rect, glow);
            }
        }
    }

    // Pièces (sauf celle qu'on fait glisser ou qu'on anime)
    bool animating = animatedMove.isValid() && animationProgress < 1.0;
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& piece = board.pieceAt(r, c);
            if (piece.isEmpty()) continue;
            if (dragging && r == selectedRow && c == selectedCol) continue;
            if (animating && r == animatedMove.toRow && c == animatedMove.toCol) continue;
            if (animating && piece.type == PieceType::Rook &&
                board.pieceAt(animatedMove.toRow, animatedMove.toCol).type == PieceType::King &&
                qAbs(animatedMove.toCol - animatedMove.fromCol) == 2 && r == animatedMove.toRow &&
                c == (animatedMove.toCol == 6 ? 5 : 3)) {
                // Roque : la tour glisse aussi.
                int fromCol = animatedMove.toCol == 6 ? 7 : 0;
                QPointF start = squareRect(r, fromCol).topLeft();
                QPointF end = squareRect(r, c).topLeft();
                QPointF pos = start + (end - start) * animationProgress;
                painter.drawPixmap(QRectF(pos, QSizeF(size, size)).toRect(), PieceSet::pixmap(piece, size));
                continue;
            }
            painter.drawPixmap(squareRect(r, c).toRect(), PieceSet::pixmap(piece, size));
        }
    }

    // Coups possibles : un point sur une case vide, un anneau sur une pièce à prendre.
    painter.setPen(Qt::NoPen);
    for (const Move& m : targets) {
        QRectF rect = squareRect(m.toRow, m.toCol);
        if (!board.pieceAt(m.toRow, m.toCol).isEmpty()) {
            QPainterPath ring;
            ring.addRect(rect);
            ring.addEllipse(rect.center(), size * 0.48, size * 0.48);
            ring.setFillRule(Qt::OddEvenFill);
            painter.setBrush(HINT_DOT);
            painter.drawPath(ring);
        } else {
            painter.setBrush(HINT_DOT);
            painter.drawEllipse(rect.center(), size * 0.16, size * 0.16);
        }
    }

    if (hintMove.isValid()) drawArrow(painter, hintMove, HINT_ARROW);

    // Pièce animée
    if (animating) {
        const Piece& piece = board.pieceAt(animatedMove.toRow, animatedMove.toCol);
        QPointF start = squareRect(animatedMove.fromRow, animatedMove.fromCol).topLeft();
        QPointF end = squareRect(animatedMove.toRow, animatedMove.toCol).topLeft();
        QPointF pos = start + (end - start) * animationProgress;
        painter.drawPixmap(QRectF(pos, QSizeF(size, size)).toRect(), PieceSet::pixmap(piece, size));
    }

    // Pièce tenue à la souris (un peu plus grande)
    if (dragging && selectedRow >= 0) {
        const Piece& piece = board.pieceAt(selectedRow, selectedCol);
        int big = static_cast<int>(size * 1.12);
        QRectF rect(dragPos.x() - big / 2.0, dragPos.y() - big / 2.0, big, big);
        painter.drawPixmap(rect.toRect(), PieceSet::pixmap(piece, big));
    }

    painter.setClipping(false);
}
