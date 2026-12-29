#ifndef BOARDVIEW_H
#define BOARDVIEW_H

#include <QPointF>
#include <QVariantAnimation>
#include <QWidget>
#include <vector>

#include "Move.h"
#include "Theme.h"

class GameSession;

// Le plateau : dessin, glisser-déposer, clics, animations, flèche de conseil.
class BoardView : public QWidget {
    Q_OBJECT
public:
    explicit BoardView(GameSession* session, QWidget* parent = nullptr);

    QSize sizeHint() const override { return QSize(680, 680); }
    QSize minimumSizeHint() const override { return QSize(360, 360); }

    void setFlipped(bool value);
    bool isFlipped() const { return flipped; }
    void setColors(const Theme::BoardColors& colors);
    void showHint(const Move& move);

protected:
    void paintEvent(QPaintEvent* event) override;
    void mousePressEvent(QMouseEvent* event) override;
    void mouseMoveEvent(QMouseEvent* event) override;
    void mouseReleaseEvent(QMouseEvent* event) override;
    void resizeEvent(QResizeEvent* event) override;

private slots:
    void onDisplayChanged(const Move& move, bool animate);

private:
    GameSession* session;
    Theme::BoardColors colors;
    bool flipped = false;

    // Sélection et glisser-déposer
    int selectedRow = -1;
    int selectedCol = -1;
    std::vector<Move> targets;
    bool dragging = false;
    bool pressedOnSelected = false;
    QPointF dragPos;

    // Animation d'un coup
    QVariantAnimation animation;
    Move animatedMove;
    double animationProgress = 1.0;

    Move hintMove;

    int squareSize() const;
    QRectF boardRect() const;
    QRectF squareRect(int row, int col) const;
    bool squareAt(const QPointF& pos, int& row, int& col) const;
    void select(int row, int col);
    void clearSelection();
    void tryMove(int toRow, int toCol);
    void drawArrow(class QPainter& painter, const Move& move, const QColor& color) const;
};

#endif
