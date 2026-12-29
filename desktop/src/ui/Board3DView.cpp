#include "Board3DView.h"
#include "Tr.h"

#include <QCoreApplication>
#include <QCursor>
#include <QDir>
#include <QFile>
#include <QMenu>
#include <QQmlContext>
#include <QQuickWidget>
#include <QVBoxLayout>
#include <cstdlib>

#include "GameSession.h"
#include "PieceSet.h"

namespace {

QString typeLetter(PieceType type) {
    switch (type) {
    case PieceType::Pawn:   return "P";
    case PieceType::Knight: return "N";
    case PieceType::Bishop: return "B";
    case PieceType::Rook:   return "R";
    case PieceType::Queen:  return "Q";
    case PieceType::King:   return "K";
    default: return QString();
    }
}

}  // namespace

// =====================================================
// LISTE DES PIÈCES
// =====================================================

int PieceListModel::rowCount(const QModelIndex& parent) const {
    return parent.isValid() ? 0 : static_cast<int>(items.size());
}

QVariant PieceListModel::data(const QModelIndex& index, int role) const {
    if (!index.isValid() || index.row() >= static_cast<int>(items.size())) return QVariant();
    const Slot& s = items[index.row()];
    switch (role) {
    case TypeRole:  return typeLetter(s.type);
    case WhiteRole: return s.color == PieceColor::White;
    case RowRole:   return s.row;
    case ColRole:   return s.col;
    case AliveRole: return s.alive;
    default: return QVariant();
    }
}

QHash<int, QByteArray> PieceListModel::roleNames() const {
    return {{TypeRole, "pieceType"}, {WhiteRole, "white"}, {RowRole, "boardRow"},
            {ColRole, "boardCol"}, {AliveRole, "alive"}};
}

void PieceListModel::rebuild(const Board& board) {
    beginResetModel();
    items.clear();
    for (int r = 0; r < 8; r++)
        for (int c = 0; c < 8; c++) {
            const Piece& p = board.pieceAt(r, c);
            if (!p.isEmpty()) items.push_back({p.type, p.color, r, c, true});
        }
    endResetModel();
}

int PieceListModel::findAlive(int row, int col) const {
    for (std::size_t i = 0; i < items.size(); i++) {
        if (items[i].alive && items[i].row == row && items[i].col == col) return static_cast<int>(i);
    }
    return -1;
}

void PieceListModel::changed(int index) {
    QModelIndex i = this->index(index);
    emit dataChanged(i, i);
}

bool PieceListModel::applyMove(const Board& before, const Move& move, const Board& after) {
    int moving = findAlive(move.fromRow, move.fromCol);
    if (moving < 0) return false;

    // Pièce prise (y compris en passant).
    int captured = findAlive(move.toRow, move.toCol);
    if (captured < 0 && before.isCapture(move)) captured = findAlive(move.fromRow, move.toCol);
    if (captured >= 0) {
        items[captured].alive = false;
        changed(captured);
    }

    items[moving].row = move.toRow;
    items[moving].col = move.toCol;
    items[moving].type = after.pieceAt(move.toRow, move.toCol).type;   // promotion
    changed(moving);

    // Roque : la tour bouge aussi.
    if (items[moving].type == PieceType::King && std::abs(move.toCol - move.fromCol) == 2) {
        int rookFrom = move.toCol == 6 ? 7 : 0;
        int rookTo = move.toCol == 6 ? 5 : 3;
        int rook = findAlive(move.fromRow, rookFrom);
        if (rook >= 0) {
            items[rook].col = rookTo;
            changed(rook);
        }
    }

    // Vérification : la liste doit correspondre exactement au plateau.
    int count = 0;
    for (const Slot& s : items) {
        if (!s.alive) continue;
        count++;
        const Piece& p = after.pieceAt(s.row, s.col);
        if (p.type != s.type || p.color != s.color) return false;
    }
    int onBoard = 0;
    for (int r = 0; r < 8; r++)
        for (int c = 0; c < 8; c++)
            if (!after.pieceAt(r, c).isEmpty()) onBoard++;
    return count == onBoard;
}

// =====================================================
// PONT C++ / QML
// =====================================================

Board3DController::Board3DController(GameSession* gameSession, QObject* parent)
    : QObject(parent), session(gameSession), colors(Theme::boardThemes().first()) {
    connect(session, &GameSession::displayChanged, this, &Board3DController::onDisplayChanged);
    connect(session, &GameSession::thinkingChanged, this, &Board3DController::bump);
    shownBoard = session->displayedBoard();
    shownIndex = session->displayedIndex();
    model.rebuild(shownBoard);

    // Modèles réalistes : dossier « assets3d » à côté du programme. Sinon, pièces simples.
    QString dir = QCoreApplication::applicationDirPath() + "/assets3d";
    hasAssets = QFile::exists(dir + "/KW.qml") && QFile::exists(dir + "/Chessboard.qml");
    assetsPath = QUrl::fromLocalFile(QDir(dir).absolutePath()).toString();
}

void Board3DController::bump() {
    rev++;
    emit revisionChanged();
}

void Board3DController::setFlipped(bool value) {
    if (isFlipped == value) return;
    isFlipped = value;
    emit flippedChanged();
}

void Board3DController::setColors(const Theme::BoardColors& value) {
    colors = value;
    bump();
}

void Board3DController::showHint(const Move& move) {
    hintMove = move;
    bump();
}

void Board3DController::onDisplayChanged(const Move& move, bool) {
    selectedRow = selectedCol = -1;
    targets.clear();
    hintMove = Move();

    const Board& now = session->displayedBoard();
    int index = session->displayedIndex();
    bool oneStep = move.isValid() && index == shownIndex + 1;
    if (!oneStep || !model.applyMove(shownBoard, move, now)) model.rebuild(now);
    shownBoard = now;
    shownIndex = index;
    bump();
}

int Board3DController::highlight(int row, int col) const {
    const Board& board = session->displayedBoard();
    if (hintMove.isValid() && ((row == hintMove.fromRow && col == hintMove.fromCol) ||
                               (row == hintMove.toRow && col == hintMove.toCol)))
        return 6;
    for (const Move& m : targets) {
        if (m.toRow == row && m.toCol == col) return board.pieceAt(row, col).isEmpty() ? 3 : 4;
    }
    if (row == selectedRow && col == selectedCol) return 2;
    const Piece& p = board.pieceAt(row, col);
    if (p.type == PieceType::King && p.color == board.sideToMove() && board.isInCheck(p.color)) return 5;
    const Move& last = board.lastMove();
    if (last.isValid() && ((row == last.fromRow && col == last.fromCol) ||
                           (row == last.toRow && col == last.toCol)))
        return 1;
    return 0;
}

void Board3DController::squareClicked(int row, int col) {
    if (!session->canHumanMove() || row < 0 || col < 0 || row > 7 || col > 7) return;
    const Board& board = session->currentBoard();

    std::vector<Move> candidates;
    for (const Move& m : targets) {
        if (m.toRow == row && m.toCol == col) candidates.push_back(m);
    }
    if (!candidates.empty()) {
        Move move = candidates.front();
        if (candidates.size() > 1) {
            QMenu menu;
            struct Choice { PieceType type; const char* name; };
            const Choice choices[] = {{PieceType::Queen, QT_TRANSLATE_NOOP("ChessGame", "Dame")}, {PieceType::Rook, QT_TRANSLATE_NOOP("ChessGame", "Tour")},
                                      {PieceType::Bishop, QT_TRANSLATE_NOOP("ChessGame", "Fou")}, {PieceType::Knight, QT_TRANSLATE_NOOP("ChessGame", "Cavalier")}};
            for (const Choice& c : choices) {
                QAction* a = menu.addAction(QIcon(PieceSet::pixmap(Piece(c.type, board.sideToMove()), 48)), T(c.name));
                a->setData(static_cast<int>(c.type));
            }
            QAction* chosen = menu.exec(QCursor::pos());
            if (!chosen) {
                selectedRow = selectedCol = -1;
                targets.clear();
                bump();
                return;
            }
            for (const Move& m : candidates) {
                if (m.promotion == static_cast<PieceType>(chosen->data().toInt())) move = m;
            }
        }
        session->playHumanMove(move);
        return;
    }

    const Piece& piece = board.pieceAt(row, col);
    if (piece.color == board.sideToMove() && !(row == selectedRow && col == selectedCol)) {
        selectedRow = row;
        selectedCol = col;
        targets = board.legalMovesFrom(row, col);
    } else {
        selectedRow = selectedCol = -1;
        targets.clear();
    }
    bump();
}

// =====================================================
// WIDGET
// =====================================================

Board3DView::Board3DView(GameSession* session, QWidget* parent) : QWidget(parent) {
    bridge = new Board3DController(session, this);
    view = new QQuickWidget(this);
    view->setResizeMode(QQuickWidget::SizeRootObjectToView);
    view->rootContext()->setContextProperty("chess", bridge);
    view->setSource(QUrl("qrc:/qml/Board3D.qml"));
    view->setSizePolicy(QSizePolicy::Expanding, QSizePolicy::Expanding);

    auto* layout = new QVBoxLayout(this);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->addWidget(view);
}

Board3DView::~Board3DView() {
    // La scène utilise le pont : on la détruit d'abord.
    delete view;
}
