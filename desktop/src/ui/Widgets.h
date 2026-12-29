#ifndef WIDGETS_H
#define WIDGETS_H

#include <QLabel>
#include <QTableWidget>
#include <QVariantAnimation>
#include <QWidget>

#include "Piece.h"
#include "Theme.h"

class GameSession;

// Barre verticale qui montre qui a l'avantage (blanc en bas, noir en haut).
class EvalBar : public QWidget {
    Q_OBJECT
public:
    explicit EvalBar(GameSession* session, QWidget* parent = nullptr);
    QSize sizeHint() const override { return QSize(26, 400); }
    void setFlipped(bool value) { flipped = value; update(); }

protected:
    void paintEvent(QPaintEvent* event) override;

private:
    GameSession* session;
    bool flipped = false;
    double shownFraction = 0.5;   // part de la barre pour les blancs
    QVariantAnimation animation;
    void refresh();
};

// Carte d'un joueur : nom, pièces prises, avantage matériel et pendule.
class PlayerPanel : public QWidget {
    Q_OBJECT
public:
    PlayerPanel(GameSession* session, QWidget* parent = nullptr);
    void setColor(PieceColor color);
    void refresh();

private:
    GameSession* session;
    PieceColor color = PieceColor::White;
    QLabel* avatar;
    QLabel* name;
    QLabel* captured;
    QLabel* clock;
};

// Liste des coups (une ligne par coup : numéro, blancs, noirs). Cliquer sur un coup
// affiche la position à ce moment de la partie.
class MoveList : public QTableWidget {
    Q_OBJECT
public:
    explicit MoveList(GameSession* session, QWidget* parent = nullptr);

private:
    GameSession* session;
    bool updating = false;
    void refresh();
};

// Table de jeu derrière l'échiquier : texture (bois, feutre…), lumière au centre, bords sombres.
class TableView : public QWidget {
    Q_OBJECT
public:
    explicit TableView(QWidget* parent = nullptr);
    void setTheme(const Theme::BoardColors& colors);

protected:
    void paintEvent(QPaintEvent* event) override;
    void resizeEvent(QResizeEvent* event) override;

private:
    QPixmap texture;
    QPixmap scaled;   // texture à la taille du widget, recalculée au redimensionnement
    void rescale();
};

#endif
