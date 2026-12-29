#include "Widgets.h"
#include "Tr.h"

#include <QHBoxLayout>
#include <QHeaderView>
#include <QPainter>
#include <QPainterPath>
#include <cmath>

#include "GameSession.h"
#include "PieceSet.h"
#include "Theme.h"

// =====================================================
// BARRE D'AVANTAGE
// =====================================================

EvalBar::EvalBar(GameSession* gameSession, QWidget* parent)
    : QWidget(parent), session(gameSession) {
    setFixedWidth(26);
    animation.setDuration(400);
    animation.setEasingCurve(QEasingCurve::OutCubic);
    connect(&animation, &QVariantAnimation::valueChanged, this, [this](const QVariant& v) {
        shownFraction = v.toDouble();
        update();
    });
    connect(session, &GameSession::evaluationChanged, this, &EvalBar::refresh);
}

void EvalBar::refresh() {
    double target = 0.5;
    if (session->mateIn() != 0) {
        target = session->mateIn() > 0 ? 1.0 : 0.0;
    } else if (session->hasEvaluation()) {
        // Courbe douce : +1 pion ≈ 60 %, +5 pions ≈ 95 %.
        double pawns = session->evaluation() / 100.0;
        target = 0.5 + 0.5 * std::tanh(pawns / 3.0);
    }
    animation.stop();
    animation.setStartValue(shownFraction);
    animation.setEndValue(target);
    animation.start();
}

void EvalBar::paintEvent(QPaintEvent*) {
    QPainter painter(this);
    painter.setRenderHint(QPainter::Antialiasing);
    QRectF area = rect().adjusted(2, 0, -2, 0);
    QPainterPath clip;
    clip.addRoundedRect(area, 5, 5);
    painter.setClipPath(clip);

    double whiteHeight = area.height() * shownFraction;
    QRectF whiteRect, blackRect;
    if (!flipped) {
        whiteRect = QRectF(area.left(), area.bottom() - whiteHeight, area.width(), whiteHeight);
        blackRect = QRectF(area.left(), area.top(), area.width(), area.height() - whiteHeight);
    } else {
        whiteRect = QRectF(area.left(), area.top(), area.width(), whiteHeight);
        blackRect = QRectF(area.left(), area.top() + whiteHeight, area.width(), area.height() - whiteHeight);
    }
    painter.fillRect(blackRect, QColor(64, 61, 57));
    painter.fillRect(whiteRect, QColor(240, 240, 240));

    // Score écrit du côté de celui qui a l'avantage.
    QString text;
    if (session->mateIn() != 0) {
        text = "M" + QString::number(std::abs(session->mateIn()));
    } else if (session->hasEvaluation()) {
        text = QString::number(std::abs(session->evaluation()) / 100.0, 'f', 1);
    }
    bool whiteAhead = session->mateIn() != 0 ? session->mateIn() > 0 : session->evaluation() >= 0;
    QFont f = font();
    f.setPixelSize(10);
    f.setBold(true);
    painter.setFont(f);
    painter.setPen(whiteAhead ? QColor(60, 60, 60) : QColor(230, 230, 230));
    bool atBottom = whiteAhead != flipped;
    QRectF textRect = atBottom ? QRectF(area.left(), area.bottom() - 18, area.width(), 16)
                               : QRectF(area.left(), area.top() + 2, area.width(), 16);
    painter.drawText(textRect, Qt::AlignCenter, text);
}

// =====================================================
// CARTE D'UN JOUEUR
// =====================================================

PlayerPanel::PlayerPanel(GameSession* gameSession, QWidget* parent)
    : QWidget(parent), session(gameSession) {
    setObjectName("card");
    setAttribute(Qt::WA_StyledBackground, true);
    setFixedHeight(60);

    avatar = new QLabel;
    avatar->setFixedSize(40, 40);
    avatar->setAlignment(Qt::AlignCenter);
    avatar->setStyleSheet("background: #3A3D46; border-radius: 6px;");

    name = new QLabel;
    QFont nameFont = name->font();
    nameFont.setBold(true);
    name->setFont(nameFont);
    captured = new QLabel;
    captured->setObjectName("muted");

    auto* texts = new QVBoxLayout;
    texts->setSpacing(1);
    texts->addWidget(name);
    texts->addWidget(captured);

    clock = new QLabel;
    clock->setMinimumWidth(120);
    clock->setAlignment(Qt::AlignRight | Qt::AlignVCenter);
    QFont clockFont("Consolas");
    clockFont.setStyleHint(QFont::Monospace);
    clockFont.setPixelSize(24);
    clockFont.setBold(true);
    clock->setFont(clockFont);

    auto* layout = new QHBoxLayout(this);
    layout->setContentsMargins(10, 6, 10, 6);
    layout->addWidget(avatar);
    layout->addLayout(texts, 1);
    layout->addWidget(clock);

    connect(session, &GameSession::clockChanged, this, &PlayerPanel::refresh);
    connect(session, &GameSession::displayChanged, this, &PlayerPanel::refresh);
    connect(session, &GameSession::historyChanged, this, &PlayerPanel::refresh);
    connect(session, &GameSession::thinkingChanged, this, &PlayerPanel::refresh);
}

void PlayerPanel::setColor(PieceColor newColor) {
    color = newColor;
    avatar->setPixmap(PieceSet::pixmap(Piece(PieceType::King, color), 32));
    refresh();
}

void PlayerPanel::refresh() {
    QString title = session->playerName(color);
    if (session->isAIThinking() && session->isAIColor(color)) title += T("   ·  réfléchit…");
    name->setText(title);

    // Pièces prises par ce joueur = pièces adverses qui manquent sur le plateau.
    const Board& board = session->displayedBoard();
    const PieceType types[] = {PieceType::Queen, PieceType::Rook, PieceType::Bishop,
                               PieceType::Knight, PieceType::Pawn};
    const int initial[] = {1, 2, 2, 2, 8};
    const int value[] = {9, 5, 3, 3, 1};
    PieceColor enemy = opposite(color);
    int myMaterial = 0, enemyMaterial = 0;
    QList<Piece> taken;
    for (int i = 0; i < 5; i++) {
        int mine = 0, theirs = 0;
        for (int r = 0; r < 8; r++)
            for (int c = 0; c < 8; c++) {
                if (board.pieceAt(r, c).is(types[i], color)) mine++;
                if (board.pieceAt(r, c).is(types[i], enemy)) theirs++;
            }
        myMaterial += mine * value[i];
        enemyMaterial += theirs * value[i];
        for (int k = theirs; k < initial[i]; k++) taken.append(Piece(types[i], enemy));
    }

    const int icon = 18;
    QPixmap strip(qMax(1, static_cast<int>(taken.size()) * 12 + 50), icon);
    strip.fill(Qt::transparent);
    QPainter painter(&strip);
    painter.setRenderHint(QPainter::SmoothPixmapTransform);
    int x = 0;
    for (const Piece& p : taken) {
        painter.drawPixmap(x, 0, PieceSet::pixmap(p, icon));
        x += 12;
    }
    int advantage = myMaterial - enemyMaterial;
    if (advantage > 0) {
        painter.setPen(Theme::TextMuted);
        QFont f = font();
        f.setPixelSize(12);
        painter.setFont(f);
        painter.drawText(QRect(x + (taken.isEmpty() ? 0 : 8), 0, 40, icon), Qt::AlignVCenter,
                         "+" + QString::number(advantage));
    }
    painter.end();
    captured->setPixmap(strip);

    // Pendule
    if (!session->hasClock()) {
        clock->setText("—");
        clock->setStyleSheet("color: #6A6E78; background: transparent;");
        return;
    }
    qint64 ms = session->remainingMs(color);
    QString text;
    if (ms < 10000) {
        text = QString("0:%1.%2").arg(ms / 1000, 2, 10, QChar('0')).arg((ms % 1000) / 100);
    } else {
        qint64 seconds = (ms + 999) / 1000;
        text = QString("%1:%2").arg(seconds / 60).arg(seconds % 60, 2, 10, QChar('0'));
    }
    clock->setText(text);
    bool running = session->isClockRunningFor(color);
    QString style = "border-radius: 6px; padding: 2px 10px;";
    if (running && ms < 20000) style += "background: #E0564B; color: white;";
    else if (running) style += "background: #E8E9EC; color: #1E1F24;";
    else style += "background: #353841; color: #9A9EA8;";
    clock->setStyleSheet(style);
}

// =====================================================
// LISTE DES COUPS
// =====================================================

MoveList::MoveList(GameSession* gameSession, QWidget* parent)
    : QTableWidget(parent), session(gameSession) {
    setColumnCount(3);
    horizontalHeader()->hide();
    verticalHeader()->hide();
    horizontalHeader()->setSectionResizeMode(0, QHeaderView::Fixed);
    horizontalHeader()->setSectionResizeMode(1, QHeaderView::Stretch);
    horizontalHeader()->setSectionResizeMode(2, QHeaderView::Stretch);
    setColumnWidth(0, 44);
    verticalHeader()->setDefaultSectionSize(30);
    setEditTriggers(QAbstractItemView::NoEditTriggers);
    setSelectionMode(QAbstractItemView::SingleSelection);
    setShowGrid(false);
    setFocusPolicy(Qt::NoFocus);

    connect(session, &GameSession::historyChanged, this, &MoveList::refresh);
    connect(this, &QTableWidget::cellClicked, this, [this](int row, int column) {
        if (column == 0) return;
        int index = row * 2 + column;   // nombre de coups joués après ce coup
        if (index <= session->lastIndex()) session->goToIndex(index);
    });
}

void MoveList::refresh() {
    updating = true;
    const QStringList& sans = session->sanMoves();
    int rows = (static_cast<int>(sans.size()) + 1) / 2;
    setRowCount(rows);
    for (int r = 0; r < rows; r++) {
        auto* number = new QTableWidgetItem(QString("%1.").arg(r + 1));
        number->setForeground(Theme::TextMuted);
        number->setFlags(Qt::ItemIsEnabled);
        setItem(r, 0, number);
        for (int c = 0; c < 2; c++) {
            int i = r * 2 + c;
            setItem(r, c + 1, new QTableWidgetItem(i < sans.size() ? sans[i] : QString()));
        }
    }
    int shown = session->displayedIndex();
    clearSelection();
    if (shown > 0) {
        int row = (shown - 1) / 2;
        int column = (shown - 1) % 2 + 1;
        setCurrentCell(row, column);
        scrollToItem(item(row, column));
    }
    updating = false;
}

// =====================================================
// TABLE DE JEU
// =====================================================

TableView::TableView(QWidget* parent) : QWidget(parent) {
    setAttribute(Qt::WA_OpaquePaintEvent, false);
}

void TableView::setTheme(const Theme::BoardColors& colors) {
    texture = QPixmap(":/tables/" + colors.table + ".jpg");
    rescale();
    update();
}

void TableView::resizeEvent(QResizeEvent* event) {
    QWidget::resizeEvent(event);
    rescale();
}

void TableView::rescale() {
    if (texture.isNull() || width() <= 0 || height() <= 0) return;
    scaled = texture.scaled(size(), Qt::KeepAspectRatioByExpanding, Qt::SmoothTransformation);
}

void TableView::paintEvent(QPaintEvent*) {
    QPainter p(this);
    p.setRenderHint(QPainter::Antialiasing);
    QRectF area = rect();
    QPainterPath clip;
    clip.addRoundedRect(area, 14, 14);
    p.setClipPath(clip);

    if (!scaled.isNull()) {
        p.drawPixmap(QPointF((width() - scaled.width()) / 2.0, (height() - scaled.height()) / 2.0), scaled);
    } else {
        p.fillRect(area, Theme::Panel);
    }

    // Lumière douce au centre, bords plus sombres : comme une lampe au-dessus de la table.
    double radius = qMax(width(), height()) * 0.75;
    QRadialGradient light(area.center(), radius);
    light.setColorAt(0.0, QColor(255, 235, 200, 38));
    light.setColorAt(0.45, QColor(0, 0, 0, 0));
    light.setColorAt(1.0, QColor(0, 0, 0, 175));
    p.fillRect(area, light);
}
