#include "MainWindow.h"
#include "Tr.h"

#include <QApplication>
#include <QClipboard>
#include <QComboBox>
#include <QFile>
#include <QFileDialog>
#include <QGridLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QMessageBox>
#include <QPainter>
#include <QPainterPath>
#include <QActionGroup>
#include <QInputDialog>
#include <QLineEdit>
#include <QMenu>
#include <QPointer>
#include <QProcess>
#include <QPushButton>
#include <QSettings>
#include <QShortcut>
#include <QStackedWidget>
#include <QTimer>
#include <QTextStream>
#include <QUrl>
#include <QVBoxLayout>

#include "../net/OnlineClient.h"
#include "Board3DView.h"
#include "BoardView.h"
#include "ChatPanel.h"
#include "NewGameDialog.h"
#include "Pages.h"
#include "Profile.h"
#include "SoundManager.h"
#include "Theme.h"
#include "Widgets.h"

namespace {

// Icônes de navigation dessinées (même rendu sur tous les ordinateurs).
QIcon navigationIcon(int kind) {   // 0 début, 1 précédent, 2 suivant, 3 fin
    QPixmap pixmap(QSize(36, 36) * 2);
    pixmap.setDevicePixelRatio(2);
    pixmap.fill(Qt::transparent);
    QPainter p(&pixmap);
    p.setRenderHint(QPainter::Antialiasing);
    p.setPen(Qt::NoPen);
    p.setBrush(QColor(0xE8, 0xE9, 0xEC));
    bool left = kind <= 1;
    auto triangle = [&](double x) {
        QPainterPath path;
        if (left) {
            path.moveTo(x + 9, 9);
            path.lineTo(x, 18);
            path.lineTo(x + 9, 27);
        } else {
            path.moveTo(x, 9);
            path.lineTo(x + 9, 18);
            path.lineTo(x, 27);
        }
        path.closeSubpath();
        p.drawPath(path);
    };
    if (kind == 1 || kind == 2) {
        triangle(13.5);
    } else {
        triangle(left ? 15 : 12);
        p.drawRoundedRect(QRectF(left ? 11 : 22, 9, 3, 18), 1, 1);
    }
    return QIcon(pixmap);
}

}  // namespace

MainWindow::MainWindow(QWidget* parent) : QMainWindow(parent) {
    setWindowTitle(T("Jeu d'échecs"));
    resize(1280, 820);

    sounds = new SoundManager(this);
    QSettings audio;
    sounds->setMuted(audio.value("audio/muted", false).toBool());
    sounds->setMusicOn(audio.value("audio/music", true).toBool());
    profile = new Profile(this);
    session = new GameSession(sounds, this);
    board = new BoardView(session);
    evalBar = new EvalBar(session);
    topPlayer = new PlayerPanel(session);
    bottomPlayer = new PlayerPanel(session);
    moveList = new MoveList(session);
    online = new OnlineClient(this);

    // Centre : joueur du haut, plateau, joueur du bas.
    auto* center = new QVBoxLayout;
    center->setSpacing(8);
    center->addWidget(topPlayer);
    boardStack = new QStackedWidget;
    boardStack->addWidget(board);
    // Bulle qui affiche un instant la réaction de l'adversaire au-dessus du plateau.
    toast = new QLabel(boardStack);
    toast->setObjectName("toast");
    toast->setAttribute(Qt::WA_TransparentForMouseEvents);
    toast->hide();
    toastTimer = new QTimer(this);
    toastTimer->setSingleShot(true);
    toastTimer->setInterval(2500);
    connect(toastTimer, &QTimer::timeout, toast, &QLabel::hide);
    center->addWidget(boardStack, 1);
    center->addWidget(bottomPlayer);

    // Table de jeu : la barre d'avantage, les joueurs et le plateau posés sur une texture.
    table = new TableView;
    table->setTheme(Theme::boardThemes().first());
    auto* tableLayout = new QHBoxLayout(table);
    tableLayout->setContentsMargins(14, 14, 14, 14);
    tableLayout->setSpacing(12);
    tableLayout->addWidget(evalBar);
    tableLayout->addLayout(center, 1);
    boardStack->setStyleSheet("QStackedWidget { background: transparent; }");
    const QString glass = "QWidget#card { background: rgba(12, 14, 20, 175); border-radius: 10px; }";
    topPlayer->setStyleSheet(glass);
    bottomPlayer->setStyleSheet(glass);

    auto* root = new QHBoxLayout;
    root->setContentsMargins(16, 16, 16, 16);
    root->setSpacing(12);
    root->addWidget(table, 1);
    root->addWidget(buildSidePanel());

    auto* gamePageWidget = new QWidget;
    gamePageWidget->setLayout(root);
    gamePage = gamePageWidget;

    // Accueil posé sur la table « Nuit ».
    auto* homeBackground = new TableView;
    homeBackground->setTheme(Theme::boardThemes().last());
    home = new HomePage(profile);
    auto* homeLayout = new QVBoxLayout(homeBackground);
    homeLayout->setContentsMargins(0, 0, 0, 0);
    homeLayout->addWidget(home);
    homePage = homeBackground;

    pages = new QStackedWidget;
    pages->addWidget(homePage);
    pages->addWidget(gamePage);

    topBar = new TopBar(profile, sounds);
    auto* central = new QWidget;
    auto* centralLayout = new QVBoxLayout(central);
    centralLayout->setContentsMargins(0, 0, 0, 0);
    centralLayout->setSpacing(0);
    centralLayout->addWidget(topBar);
    centralLayout->addWidget(pages, 1);
    setCentralWidget(central);

    connect(topBar, &TopBar::homeRequested, this, &MainWindow::goHome);
    connect(topBar, &TopBar::giftRequested, this, &MainWindow::openGifts);
    connect(topBar, &TopBar::renameRequested, this, &MainWindow::renamePlayer);
    connect(topBar, &TopBar::languageRequested, this, &MainWindow::changeLanguage);
    connect(home, &HomePage::playAI, this, [this]() { newGameWithMode(0); });
    connect(home, &HomePage::playTwoPlayers, this, [this]() { newGameWithMode(1); });
    connect(home, &HomePage::playOnline, this, [this]() { newGameWithMode(2); });
    connect(home, &HomePage::openGifts, this, &MainWindow::openGifts);

    connect(session, &GameSession::statusChanged, status, &QLabel::setText);
    connect(session, &GameSession::gameOver, this, &MainWindow::showGameOver);
    connect(session, &GameSession::hintReady, board, &BoardView::showHint);
    connect(session, &GameSession::hintReady, this, [this](const Move& m) {
        if (board3d) board3d->controller()->showHint(m);
    });
    connect(session, &GameSession::historyChanged, this, &MainWindow::updateButtons);
    connect(session, &GameSession::thinkingChanged, this, &MainWindow::updateButtons);
    connect(session, &GameSession::gameOver, this, &MainWindow::updateButtons);
    connect(session, &GameSession::clockChanged, this, &MainWindow::updateButtons);

    // ----- Jeu en ligne -----
    connect(session, &GameSession::localMovePlayed, online, &OnlineClient::sendMove);
    connect(session, &GameSession::resignRequested, online, &OnlineClient::resign);
    connect(online, &OnlineClient::statusMessage, status, &QLabel::setText);
    connect(online, &OnlineClient::created, this, [this](const QString& code, bool white) {
        onlineCode = code;
        session->waitForOpponent(white ? PieceColor::White : PieceColor::Black, lastSetup.time, onlineName);
        applyOrientation(!white);
        QApplication::clipboard()->setText(code);
        status->setText(T("Code de la partie : %1<br>Code copié — envoyez-le à votre adversaire. En attente…")
                            .arg("<span style='font-size:20px; letter-spacing:3px;'>" + code + "</span>"));
        updateButtons();
    });
    connect(online, &OnlineClient::started, this, &MainWindow::onOnlineStarted);
    connect(online, &OnlineClient::moveReceived, this,
            [this](const QString& uci, int ply, qint64 w, qint64 b) {
                if (!session->applyServerMove(uci, ply, w, b)) online->requestResync();
            });
    connect(online, &OnlineClient::ended, this, [this](const QString& result, const QString& reason) {
        session->finishOnline(result, reason);
        updateButtons();
    });
    connect(online, &OnlineClient::opponentConnection, this, [this](bool connected) {
        status->setText(connected ? T("Votre adversaire est de retour.")
                                  : T("Votre adversaire s'est déconnecté. Il a 60 secondes pour revenir."));
    });
    connect(online, &OnlineClient::drawOffered, this, [this]() {
        sounds->play(SoundManager::Sound::Check);
        auto answer = QMessageBox::question(this, T("Proposition de nulle"),
                                            T("Votre adversaire propose la nulle. Acceptez-vous ?"));
        if (answer == QMessageBox::Yes) online->offerDraw();
        else online->declineDraw();
    });
    connect(online, &OnlineClient::drawDeclined, this, [this]() {
        status->setText(T("Votre adversaire refuse la nulle."));
    });
    connect(online, &OnlineClient::notice, status, &QLabel::setText);

    // ----- Discussion, réactions, revanche -----
    connect(chat, &ChatPanel::messageWritten, online, &OnlineClient::sendChat);
    connect(chat, &ChatPanel::reactionChosen, online, &OnlineClient::sendReaction);
    connect(chat, &ChatPanel::rematchRequested, this, &MainWindow::requestRematch);
    connect(online, &OnlineClient::chatReceived, this, [this](const ChatLine& line) {
        chat->addLine(line);
        if (!line.mine) sounds->play(SoundManager::Sound::Message);
    });
    connect(online, &OnlineClient::reactionReceived, this, [this](bool mine, const QString& key) {
        chat->addReaction(mine, mine ? onlineName : opponentName(), key);
        if (!mine) {
            showToast(opponentName().toHtmlEscaped() + " : " + ChatPanel::reactionText(key));
            sounds->play(SoundManager::Sound::Message);
        }
    });
    connect(online, &OnlineClient::rematchOffered, this, [this]() {
        sounds->play(SoundManager::Sound::Message);
        chat->addInfo(T("%1 propose une revanche.").arg(opponentName()));
        if (rematchBox) return;
        // Fenêtre non bloquante : fermée toute seule si la revanche commence entre-temps.
        rematchBox = new QMessageBox(QMessageBox::Question, T("Revanche"),
                                     T("%1 propose une revanche, avec les couleurs inversées. Acceptez-vous ?")
                                         .arg(opponentName().toHtmlEscaped()),
                                     QMessageBox::Yes | QMessageBox::No, this);
        rematchBox->setAttribute(Qt::WA_DeleteOnClose);
        connect(rematchBox, &QMessageBox::finished, this, [this](int answer) {
            if (answer == QMessageBox::Yes) requestRematch();
            else if (session->isFinished()) online->declineRematch();
        });
        rematchBox->open();
    });
    connect(online, &OnlineClient::rematchDeclined, this, [this](bool opponentLeft) {
        QString text = opponentLeft ? T("Votre adversaire a quitté la partie : pas de revanche.")
                                    : T("Votre adversaire refuse la revanche.");
        chat->addInfo(text);
        status->setText(text);
        updateButtons();
    });
    connect(online, &OnlineClient::failed, this, [this](const QString& message) {
        bool wasPlaying = session->isOnline() && !session->isFinished();
        QMessageBox::warning(this, T("Partie en ligne"), message);
        if (wasPlaying || session->isWaitingForOpponent()) {
            // Retour à une partie normale pour ne pas laisser un plateau bloqué.
            lastSetup.mode = GameMode::VersusAI;
            session->start(lastSetup);
            applyOrientation(lastSetup.humanColor == PieceColor::Black);
        }
        updateButtons();
    });

    // Raccourcis clavier
    auto shortcut = [this](const QKeySequence& keys, auto slot) {
        connect(new QShortcut(keys, this), &QShortcut::activated, this, slot);
    };
    shortcut(Qt::Key_Left, [this]() { session->goPrevious(); });
    shortcut(Qt::Key_Right, [this]() { session->goNext(); });
    shortcut(Qt::Key_Home, [this]() { session->goFirst(); });
    shortcut(Qt::Key_End, [this]() { session->goLast(); });
    shortcut(QKeySequence::Undo, [this]() { onUndoOrDraw(); });
    shortcut(QKeySequence::New, [this]() { newGame(); });
    shortcut(Qt::Key_F, [this]() { flipBoard(); });
    shortcut(Qt::Key_H, [this]() {
        if (!session->canHumanMove()) return;
        usedHelp = true;
        session->requestHint();
    });
    shortcut(Qt::Key_3, [this]() { toggle3D(); });

    // Réglages gardés d'une fois sur l'autre.
    int savedTheme = QSettings().value("board/theme", 0).toInt();
    if (savedTheme > 0 && savedTheme < Theme::boardThemes().size()) applyTheme(savedTheme);

    lastSetup = GameSetup();
    session->start(lastSetup);
    applyOrientation(false);

    showPage(homePage);
    if (profile->canClaimDaily()) QTimer::singleShot(700, this, &MainWindow::openGifts);
}

// =====================================================
// PAGES, PROFIL, JETONS
// =====================================================

void MainWindow::showPage(QWidget* page) {
    pages->setCurrentWidget(page);
    topBar->setBackVisible(page != homePage);
    if (page == homePage) home->refresh();
}

void MainWindow::goHome() {
    if (session->isOnline() && !confirmLeaveOnline()) return;
    if (session->isOnline()) {
        leaveOnline();
        lastSetup.mode = GameMode::VersusAI;
        session->start(lastSetup);
        updateButtons();
    }
    showPage(homePage);
}

void MainWindow::openGifts() {
    DailyRewardDialog dialog(profile, sounds, this);
    dialog.exec();
    home->refresh();
}

void MainWindow::changeLanguage(const QString& code) {
    QSettings settings;
    if (settings.value("ui/lang", "fr").toString() == code) return;
    if (session->isOnline() && !confirmLeaveOnline()) return;
    settings.setValue("ui/lang", code);
    settings.sync();
    // Le jeu redémarre tout seul dans la nouvelle langue.
    leaveOnline();
    QProcess::startDetached(QCoreApplication::applicationFilePath(), {});
    QCoreApplication::quit();
}

void MainWindow::renamePlayer() {
    bool ok = false;
    QString name = QInputDialog::getText(this, T("Pseudo"), T("Votre pseudo (20 caractères au plus) :"),
                                         QLineEdit::Normal, profile->name(), &ok);
    if (ok) profile->setName(name);
}

void MainWindow::applyTheme(int index) {
    const auto themes = Theme::boardThemes();
    if (index < 0 || index >= themes.size()) return;
    themeIndex = index;
    board->setColors(themes.at(index));
    table->setTheme(themes.at(index));
    if (board3d) board3d->controller()->setColors(themes.at(index));
    themeActions->actions().at(index)->setChecked(true);
    QSettings().setValue("board/theme", index);
}

void MainWindow::newGameWithMode(int mode) {
    QSettings settings;
    settings.setValue("newgame/mode", mode);
    if (settings.value("online/name").toString().isEmpty()) settings.setValue("online/name", profile->name());
    newGame();
}

// Jetons gagnés à la fin d'une partie (une seule fois par partie).
int MainWindow::rewardForFinishedGame() {
    if (rewardGiven || !session->isFinished()) return 0;
    const QString result = session->result();
    bool draw = result == "1/2-1/2";
    bool whiteWon = result == "1-0";
    bool blackWon = result == "0-1";
    if (!draw && !whiteWon && !blackWon) return 0;
    PieceColor me = session->setup().humanColor;
    bool won = (me == PieceColor::White && whiteWon) || (me == PieceColor::Black && blackWon);
    int reward = 0;
    if (session->setup().mode == GameMode::VersusAI) {
        reward = Profile::aiReward(session->setup().aiLevel, won, draw);
        if (usedHelp) reward /= 2;   // conseil ou annulation utilisés : moitié des jetons
    } else if (session->isOnline()) {
        reward = Profile::onlineReward(won, draw);
    }
    rewardGiven = true;
    profile->addCoins(reward);
    return reward;
}

QWidget* MainWindow::buildSidePanel() {
    auto* panel = new QWidget;
    panel->setFixedWidth(340);
    auto* layout = new QVBoxLayout(panel);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->setSpacing(10);

    auto* newButton = new QPushButton(T("Nouvelle partie"));
    newButton->setObjectName("primary");
    connect(newButton, &QPushButton::clicked, this, &MainWindow::newGame);

    status = new QLabel;
    status->setWordWrap(true);
    status->setObjectName("card");
    status->setAttribute(Qt::WA_StyledBackground, true);
    status->setStyleSheet("padding: 12px; font-weight: 600;");
    status->setMinimumHeight(48);

    // Navigation dans la partie
    auto* nav = new QHBoxLayout;
    nav->setSpacing(6);
    const struct { int icon; const char* tip; void (GameSession::*slot)(); } navButtons[] = {
        {0, QT_TRANSLATE_NOOP("ChessGame", "Début (Origine)"), &GameSession::goFirst},
        {1, QT_TRANSLATE_NOOP("ChessGame", "Coup précédent (←)"), &GameSession::goPrevious},
        {2, QT_TRANSLATE_NOOP("ChessGame", "Coup suivant (→)"), &GameSession::goNext},
        {3, QT_TRANSLATE_NOOP("ChessGame", "Position actuelle (Fin)"), &GameSession::goLast},
    };
    for (const auto& b : navButtons) {
        auto* button = new QPushButton(navigationIcon(b.icon), QString());
        button->setIconSize(QSize(20, 20));
        button->setObjectName("nav");
        button->setToolTip(T(b.tip));
        connect(button, &QPushButton::clicked, session, b.slot);
        nav->addWidget(button);
    }

    // Actions de jeu
    undoButton = new QPushButton(T("↶  Annuler"));
    undoButton->setToolTip(T("Annuler le dernier coup (Ctrl+Z)"));
    hintButton = new QPushButton(T("✦  Conseil"));
    hintButton->setToolTip(T("L'IA vous montre un bon coup (H)"));
    auto* flipButton = new QPushButton(T("⇅  Retourner"));
    flipButton->setToolTip(T("Retourner l'échiquier (F)"));
    resignButton = new QPushButton(T("⚑  Abandonner"));
    connect(undoButton, &QPushButton::clicked, this, &MainWindow::onUndoOrDraw);
    connect(hintButton, &QPushButton::clicked, this, [this]() {
        usedHelp = true;
        session->requestHint();
    });
    connect(flipButton, &QPushButton::clicked, this, &MainWindow::flipBoard);
    connect(resignButton, &QPushButton::clicked, this, [this]() {
        if (QMessageBox::question(this, T("Abandonner"), T("Voulez-vous vraiment abandonner la partie ?")) ==
            QMessageBox::Yes)
            session->resign();
    });
    auto* actions = new QGridLayout;
    actions->setSpacing(6);
    actions->addWidget(undoButton, 0, 0);
    actions->addWidget(hintButton, 0, 1);
    actions->addWidget(flipButton, 1, 0);
    actions->addWidget(resignButton, 1, 1);

    // Vue 3D et menu « Plus » (fichiers PGN, couleur du plateau)
    view3dButton = new QPushButton(T("🧊  Vue 3D"));
    view3dButton->setCheckable(true);
    view3dButton->setToolTip(T("Passer l'échiquier en 3D (touche 3)"));
    view3dButton->setStyleSheet("QPushButton:checked { background: #4A5A3F; border: 1px solid #6CB34E; }");
    connect(view3dButton, &QPushButton::clicked, this, &MainWindow::toggle3D);

    auto* moreMenu = new QMenu(this);
    moreMenu->addAction(T("📂  Ouvrir une partie (PGN)…"), this, &MainWindow::openPgn);
    moreMenu->addAction(T("💾  Enregistrer la partie (PGN)…"), this, &MainWindow::savePgn);
    moreMenu->addAction(T("📋  Copier le PGN"), this, &MainWindow::copyPgn);
    moreMenu->addSeparator();
    QMenu* themeMenu = moreMenu->addMenu(T("🎨  Plateau"));
    themeActions = new QActionGroup(this);
    const auto themes = Theme::boardThemes();
    for (int i = 0; i < themes.size(); i++) {
        QAction* action = themeMenu->addAction(T(themes[i].name.toUtf8().constData()));
        action->setCheckable(true);
        action->setChecked(i == 0);
        themeActions->addAction(action);
        connect(action, &QAction::triggered, this, [this, i]() { applyTheme(i); });
    }
    auto* moreButton = new QPushButton(T("⋯  Plus"));
    moreButton->setMenu(moreMenu);

    auto* tools = new QHBoxLayout;
    tools->setSpacing(6);
    tools->addWidget(view3dButton, 1);
    tools->addWidget(moreButton, 1);

    chat = new ChatPanel;
    chat->hide();

    layout->addWidget(newButton);
    layout->addWidget(status);
    layout->addWidget(moveList, 1);
    layout->addWidget(chat, 1);
    layout->addLayout(nav);
    layout->addLayout(actions);
    layout->addLayout(tools);
    return panel;
}

void MainWindow::toggle3D() {
    if (!board3d) {
        board3d = new Board3DView(session);
        board3d->controller()->setColors(Theme::boardThemes().at(themeIndex));
        board3d->controller()->setFlipped(board->isFlipped());
        boardStack->addWidget(board3d);
    }
    bool to3d = boardStack->currentWidget() != board3d;
    boardStack->setCurrentWidget(to3d ? static_cast<QWidget*>(board3d) : board);
    view3dButton->setChecked(to3d);
    view3dButton->setText(to3d ? T("🧊  Vue 2D") : T("🧊  Vue 3D"));
}

void MainWindow::applyOrientation(bool flipped) {
    board->setFlipped(flipped);
    if (board3d) board3d->controller()->setFlipped(flipped);
    evalBar->setFlipped(flipped);
    bottomPlayer->setColor(flipped ? PieceColor::Black : PieceColor::White);
    topPlayer->setColor(flipped ? PieceColor::White : PieceColor::Black);
}

void MainWindow::flipBoard() {
    applyOrientation(!board->isFlipped());
}

void MainWindow::newGame() {
    if (!confirmLeaveOnline()) return;
    NewGameDialog dialog(lastSetup, this);
    if (dialog.exec() != QDialog::Accepted) return;
    leaveOnline();
    lastSetup = dialog.setup();
    if (dialog.isOnline()) {
        startOnline(dialog.onlineRequest());
        showPage(gamePage);
        return;
    }
    // Contre l'IA avec les noirs : vos pièces en bas.
    applyOrientation(lastSetup.mode == GameMode::VersusAI && lastSetup.humanColor == PieceColor::Black);
    session->start(lastSetup);
    usedHelp = false;
    rewardGiven = false;
    showPage(gamePage);
}

void MainWindow::updateButtons() {
    bool online = session->isOnline();
    evalBar->setVisible(!online);   // pas d'analyse de l'IA contre une vraie personne
    bool playing = !session->isFinished() && !session->isWaitingForOpponent();
    if (online) {
        undoButton->setText(T("½  Nulle"));
        undoButton->setToolTip(T("Proposer la nulle à votre adversaire"));
        undoButton->setEnabled(playing && !session->moves().empty());
        hintButton->setEnabled(false);
        hintButton->setToolTip(T("Pas de conseil de l'IA en ligne"));
    } else {
        undoButton->setText(T("↶  Annuler"));
        undoButton->setToolTip(T("Annuler le dernier coup (Ctrl+Z)"));
        undoButton->setEnabled(!session->moves().empty());
        hintButton->setEnabled(session->canHumanMove());
        hintButton->setToolTip(T("L'IA vous montre un bon coup (H)"));
    }
    resignButton->setEnabled(playing);

    bool talking = online && !session->isWaitingForOpponent();
    chat->setVisible(talking);
    if (talking) chat->setPlaying(true, session->isFinished());
}

void MainWindow::onUndoOrDraw() {
    if (!session->isOnline()) {
        if (!session->isFinished()) usedHelp = true;
        session->undo();
        return;
    }
    online->offerDraw();
    status->setText(T("Nulle proposée. En attente de la réponse…"));
}

void MainWindow::startOnline(const OnlineRequest& request) {
    onlineCode.clear();
    onlineName = request.name;
    session->waitForOpponent(PieceColor::White, lastSetup.time, onlineName);
    applyOrientation(false);
    updateButtons();
    QUrl server(request.server);
    if (request.create) {
        online->createGame(server, request.name, request.color, lastSetup.time.baseSeconds,
                           lastSetup.time.incrementSeconds);
    } else {
        online->joinGame(server, request.name, request.code);
    }
}

void MainWindow::onOnlineStarted(const OnlineState& state) {
    TimeControl time;
    time.baseSeconds = state.baseSeconds;
    time.incrementSeconds = state.incrementSeconds;
    PieceColor local = state.white ? PieceColor::White : PieceColor::Black;
    // Une revanche arrive avec un nouveau code : c'est une nouvelle partie.
    bool newGame = state.code != onlineCode;
    bool rematch = newGame && session->isOnline() && session->isFinished();
    bool firstTime = !session->isOnline() || session->isWaitingForOpponent() || newGame;
    onlineCode = state.code;
    if (newGame) rewardGiven = false;
    session->startOnline(local, state.whiteName, state.blackName, time, state.moves, state.whiteMs,
                         state.blackMs);
    if (firstTime) applyOrientation(!state.white);
    chat->setHistory(state.chat);
    if (newGame && rematchBox) rematchBox->close();
    if (rematch) {
        sounds->play(SoundManager::Sound::Start);
        chat->addInfo(T("Revanche ! Vous jouez les %1.").arg(state.white ? T("Blancs") : T("Noirs")));
    }
    if (!state.result.isEmpty()) {
        session->finishOnline(state.result, state.reason);
    } else if (!state.opponentConnected) {
        status->setText(T("Votre adversaire s'est déconnecté. Il a 60 secondes pour revenir."));
    } else if (firstTime) {
        QString opponent = state.white ? state.blackName : state.whiteName;
        status->setText(T("Partie contre %1 — vous jouez les %2.")
                            .arg(opponent.toHtmlEscaped(), state.white ? T("Blancs") : T("Noirs")));
    }
    updateButtons();
}

bool MainWindow::confirmLeaveOnline() {
    if (!session->isOnline() || session->isFinished()) return true;
    if (session->isWaitingForOpponent()) return true;
    return QMessageBox::question(this, T("Partie en ligne"),
                                 T("Quitter la partie en ligne ? Elle sera perdue si vous ne revenez pas.")) ==
           QMessageBox::Yes;
}

void MainWindow::leaveOnline() {
    if (session->isOnline() && !session->isFinished() && !session->isWaitingForOpponent()) online->resign();
    online->leave();
    onlineCode.clear();
}

void MainWindow::showGameOver(const QString& title, const QString& message) {
    QMessageBox box(this);
    box.setWindowTitle(T("Fin de la partie"));
    box.setText("<h2>" + title + "</h2>");
    int reward = rewardForFinishedGame();
    QString text = message;
    if (reward > 0) {
        text += "<br><br><b style='color:#F5C542; font-size:16px'>" + T("+%1 🪙 jetons gagnés").arg(reward) + "</b>";
        if (usedHelp && session->setup().mode == GameMode::VersusAI)
            text += "<br><span style='color:#9A9EA8'>" + T("(moitié des jetons : conseil ou annulation utilisés)") + "</span>";
    }
    box.setInformativeText(text);
    QPushButton* rematch = nullptr;
    if (session->isOnline()) rematch = box.addButton(T("Revanche"), QMessageBox::YesRole);
    QPushButton* again = box.addButton(T("Nouvelle partie"), QMessageBox::AcceptRole);
    box.addButton(T("Revoir la partie"), QMessageBox::RejectRole);
    box.exec();
    if (rematch && box.clickedButton() == rematch) requestRematch();
    else if (box.clickedButton() == again) newGame();
}

void MainWindow::requestRematch() {
    if (!session->isOnline() || !session->isFinished()) return;
    online->offerRematch();
    chat->setRematchPending();
    chat->addInfo(T("Revanche proposée. En attente de la réponse…"));
    status->setText(T("Revanche proposée. En attente de la réponse…"));
}

QString MainWindow::opponentName() const {
    PieceColor local = session->setup().humanColor;
    return session->playerName(local == PieceColor::White ? PieceColor::Black : PieceColor::White);
}

void MainWindow::showToast(const QString& text) {
    toast->setText(text);
    toast->adjustSize();
    toast->move((boardStack->width() - toast->width()) / 2, 24);
    toast->show();
    toast->raise();
    toastTimer->start();
}

void MainWindow::openPgn() {
    if (!confirmLeaveOnline()) return;
    QString fileName = QFileDialog::getOpenFileName(this, T("Ouvrir une partie"), QString(),
                                                    T("Parties PGN (*.pgn);;Tous les fichiers (*)"));
    if (fileName.isEmpty()) return;
    QFile file(fileName);
    if (!file.open(QIODevice::ReadOnly | QIODevice::Text)) {
        QMessageBox::warning(this, T("Erreur"), T("Impossible de lire ce fichier."));
        return;
    }
    leaveOnline();
    QString error;
    if (!session->loadPgn(QTextStream(&file).readAll(), error)) {
        QMessageBox::warning(this, T("Partie illisible"), error);
    }
}

void MainWindow::savePgn() {
    QString fileName = QFileDialog::getSaveFileName(this, T("Enregistrer la partie"), T("partie.pgn"),
                                                    T("Parties PGN (*.pgn)"));
    if (fileName.isEmpty()) return;
    QFile file(fileName);
    if (!file.open(QIODevice::WriteOnly | QIODevice::Text)) {
        QMessageBox::warning(this, T("Erreur"), T("Impossible d'écrire ce fichier."));
        return;
    }
    QTextStream(&file) << session->pgn();
    status->setText(T("Partie enregistrée : %1").arg(QFileInfo(fileName).fileName()));
}

void MainWindow::copyPgn() {
    QApplication::clipboard()->setText(session->pgn());
    status->setText(T("PGN copié : collez-le sur lichess.org/paste pour analyser la partie."));
}
