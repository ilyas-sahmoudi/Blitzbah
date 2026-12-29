#ifndef BOARD3DVIEW_H
#define BOARD3DVIEW_H

#include <QAbstractListModel>
#include <QColor>
#include <QWidget>
#include <vector>

#include "Board.h"
#include "Theme.h"

class GameSession;
class QQuickWidget;

// Liste des pièces pour la scène 3D. Chaque pièce garde la même ligne d'un coup à l'autre :
// la scène peut donc la faire glisser d'une case à l'autre au lieu de la redessiner.
class PieceListModel : public QAbstractListModel {
    Q_OBJECT
public:
    enum Roles { TypeRole = Qt::UserRole + 1, WhiteRole, RowRole, ColRole, AliveRole };

    struct Slot {
        PieceType type;
        PieceColor color;
        int row;
        int col;
        bool alive;
    };

    explicit PieceListModel(QObject* parent = nullptr) : QAbstractListModel(parent) {}

    int rowCount(const QModelIndex& parent = QModelIndex()) const override;
    QVariant data(const QModelIndex& index, int role) const override;
    QHash<int, QByteArray> roleNames() const override;

    void rebuild(const Board& board);
    bool applyMove(const Board& before, const Move& move, const Board& after);

private:
    std::vector<Slot> items;
    int findAlive(int row, int col) const;
    void changed(int index);
};

// Pont entre la partie (C++) et la scène 3D (QML).
class Board3DController : public QObject {
    Q_OBJECT
    Q_PROPERTY(QObject* pieces READ pieces CONSTANT)
    Q_PROPERTY(int revision READ revision NOTIFY revisionChanged)
    Q_PROPERTY(bool flipped READ flipped NOTIFY flippedChanged)
    Q_PROPERTY(QColor lightColor READ lightColor NOTIFY revisionChanged)
    Q_PROPERTY(QColor darkColor READ darkColor NOTIFY revisionChanged)
    Q_PROPERTY(bool realistic READ realistic CONSTANT)
    Q_PROPERTY(QString assetsUrl READ assetsUrl CONSTANT)
public:
    explicit Board3DController(GameSession* session, QObject* parent = nullptr);

    QObject* pieces() { return &model; }
    int revision() const { return rev; }
    bool flipped() const { return isFlipped; }
    QColor lightColor() const { return colors.light; }
    QColor darkColor() const { return colors.dark; }
    bool realistic() const { return hasAssets; }
    QString assetsUrl() const { return assetsPath; }

    void setFlipped(bool value);
    void setColors(const Theme::BoardColors& value);
    void showHint(const Move& move);

    // 0 rien, 1 dernier coup, 2 pièce choisie, 3 case possible, 4 prise possible,
    // 5 roi en échec, 6 conseil de l'IA
    Q_INVOKABLE int highlight(int row, int col) const;
    Q_INVOKABLE void squareClicked(int row, int col);

signals:
    void revisionChanged();
    void flippedChanged();

private slots:
    void onDisplayChanged(const Move& move, bool animate);

private:
    GameSession* session;
    PieceListModel model;
    Board shownBoard;
    int shownIndex = -1;
    int rev = 0;
    bool isFlipped = false;
    Theme::BoardColors colors;
    bool hasAssets = false;     // modèles 3D réalistes présents à côté de l'exécutable
    QString assetsPath;

    int selectedRow = -1;
    int selectedCol = -1;
    std::vector<Move> targets;
    Move hintMove;

    void bump();
};

// Widget qui contient la scène 3D (Qt Quick 3D).
class Board3DView : public QWidget {
    Q_OBJECT
public:
    explicit Board3DView(GameSession* session, QWidget* parent = nullptr);
    ~Board3DView() override;
    Board3DController* controller() { return bridge; }

private:
    Board3DController* bridge;
    QQuickWidget* view;
};

#endif
