#include "GameSession.h"
#include "Tr.h"

#include <QDate>
#include <QtConcurrent/QtConcurrentRun>
#include <algorithm>

#include "../core/Pgn.h"
#include "SoundManager.h"

namespace {

QString colorName(PieceColor color) {
    return color == PieceColor::White ? T("Blancs") : T("Noirs");
}

const char* LEVEL_NAMES[] = {QT_TRANSLATE_NOOP("ChessGame", "Facile"), QT_TRANSLATE_NOOP("ChessGame", "Moyen"),
                             QT_TRANSLATE_NOOP("ChessGame", "Difficile"), QT_TRANSLATE_NOOP("ChessGame", "Expert")};

}  // namespace

QString TimeControl::label() const {
    if (baseSeconds == 0) return T("Sans limite");
    QString text = T("%1 min").arg(baseSeconds / 60);
    if (incrementSeconds > 0) text += T(" + %1 s").arg(incrementSeconds);
    return text;
}

GameSession::GameSession(SoundManager* soundManager, QObject* parent)
    : QObject(parent), sounds(soundManager) {
    positions.push_back(Board());
    tick.setInterval(100);
    connect(&tick, &QTimer::timeout, this, &GameSession::onTick);
    connect(&aiWatcher, &QFutureWatcher<SearchResult>::finished, this, &GameSession::onAIFinished);
    connect(&analysisWatcher, &QFutureWatcher<SearchResult>::finished, this,
            &GameSession::onAnalysisFinished);
    connect(&hintWatcher, &QFutureWatcher<SearchResult>::finished, this,
            &GameSession::onHintFinished);
}

// =====================================================
// NOUVELLE PARTIE
// =====================================================

void GameSession::start(const GameSetup& setup) {
    stopEngines();
    config = setup;
    waitingForOpponent = false;
    resetPositions();
    finished = false;
    resultTag = "*";
    evaluationKnown = true;
    evalScore = 0;
    evalMateIn = 0;

    whiteMs = blackMs = static_cast<qint64>(config.time.baseSeconds) * 1000;
    turnTimer.restart();
    if (hasClock()) tick.start();
    else tick.stop();

    sounds->play(SoundManager::Sound::Start);
    emit displayChanged(Move(), false);
    emit historyChanged();
    emit clockChanged();
    emit evaluationChanged();
    updateStatus();
    startAIIfNeeded();
}

void GameSession::resetPositions() {
    positions.assign(1, Board());
    moveList.clear();
    sans.clear();
    viewIndex = 0;
}

QString GameSession::playerName(PieceColor color) const {
    if (config.mode == GameMode::Online) {
        QString name = color == PieceColor::White ? config.whiteName : config.blackName;
        if (name.isEmpty()) name = waitingForOpponent && color != config.humanColor ? T("En attente…") : T("Adversaire");
        return color == config.humanColor ? T("%1 (vous)").arg(name) : name;
    }
    if (config.mode == GameMode::TwoPlayers) {
        return color == PieceColor::White ? T("Joueur blanc") : T("Joueur noir");
    }
    if (color == config.humanColor) return T("Vous");
    return T("IA · %1").arg(T(LEVEL_NAMES[std::clamp(config.aiLevel, 0, 3)]));
}

bool GameSession::isAIColor(PieceColor color) const {
    return config.mode == GameMode::VersusAI && color != config.humanColor;
}

bool GameSession::isHumanTurn() const {
    if (config.mode == GameMode::Online) return currentBoard().sideToMove() == config.humanColor;
    return !isAIColor(currentBoard().sideToMove());
}

bool GameSession::canHumanMove() const {
    return !finished && !waitingForOpponent && !isReviewing() && !aiThinking && isHumanTurn();
}

// =====================================================
// COUPS
// =====================================================

bool GameSession::playHumanMove(const Move& move) {
    if (!canHumanMove()) return false;
    for (const Move& legal : currentBoard().legalMoves()) {
        if (legal == move) {
            applyMove(move, false);   // le joueur a déjà déplacé la pièce : pas d'animation
            if (config.mode == GameMode::Online)
                emit localMovePlayed(QString::fromStdString(Board::toUCI(move)), lastIndex() - 1);
            return true;
        }
    }
    return false;
}

void GameSession::applyMove(const Move& move, bool animate) {
    const Board& before = currentBoard();
    PieceColor mover = before.sideToMove();
    bool capture = before.isCapture(move);
    sans.append(QString::fromStdString(before.toSAN(move)));

    Board after = before;
    after.applyMove(move, true);
    positions.push_back(after);
    moveList.push_back(move);
    viewIndex = lastIndex();

    chargeClockForMove(mover);

    if (after.isInCheck(after.sideToMove())) sounds->play(SoundManager::Sound::Check);
    else if (capture) sounds->play(SoundManager::Sound::Capture);
    else sounds->play(SoundManager::Sound::Move);

    emit displayChanged(move, animate);
    emit historyChanged();
    afterMove();
}

void GameSession::afterMove() {
    checkGameEnd();
    emit clockChanged();
    if (finished) return;
    updateStatus();
    if (config.mode == GameMode::TwoPlayers) startAnalysis();
    startAIIfNeeded();
}

void GameSession::checkGameEnd() {
    const Board& board = currentBoard();
    switch (board.status()) {
    case GameStatus::Checkmate: {
        PieceColor winner = opposite(board.sideToMove());
        finish(T("Échec et mat"), T("Les %1 gagnent la partie.").arg(colorName(winner)),
               winner == PieceColor::White ? "1-0" : "0-1");
        break;
    }
    case GameStatus::Stalemate:
        finish(T("Pat"), T("Le joueur au trait ne peut plus bouger sans être en échec : match nul."), "1/2-1/2");
        break;
    case GameStatus::FiftyMoveRule:
        finish(T("Match nul"), T("50 coups sans prise ni coup de pion."), "1/2-1/2");
        break;
    case GameStatus::ThreefoldRepetition:
        finish(T("Match nul"), T("La même position est revenue trois fois."), "1/2-1/2");
        break;
    case GameStatus::InsufficientMaterial:
        finish(T("Match nul"), T("Il ne reste pas assez de pièces pour mater."), "1/2-1/2");
        break;
    case GameStatus::Ongoing:
        break;
    }
}

void GameSession::finish(const QString& title, const QString& message, const QString& result) {
    finished = true;
    resultTag = result;
    tick.stop();
    stopEngines();
    emit statusChanged(title + " — " + message);
    emit clockChanged();
    if (loading) return;
    sounds->play(SoundManager::Sound::GameOver);
    emit gameOver(title, message);
}

void GameSession::resign() {
    if (finished) return;
    if (config.mode == GameMode::Online) {
        emit resignRequested();   // le serveur annonce la fin de partie aux deux joueurs
        return;
    }
    PieceColor loser = currentBoard().sideToMove();
    if (config.mode == GameMode::VersusAI) loser = config.humanColor;
    PieceColor winner = opposite(loser);
    finish(T("Abandon"), T("Les %1 abandonnent. Les %2 gagnent.")
                          .arg(colorName(loser), colorName(winner)),
           winner == PieceColor::White ? "1-0" : "0-1");
}

void GameSession::undo() {
    if (moveList.empty() || config.mode == GameMode::Online) return;
    stopEngines();

    // Contre l'IA : on revient au dernier moment où c'était à vous de jouer.
    do {
        positions.pop_back();
        moveList.pop_back();
        sans.removeLast();
    } while (!moveList.empty() && config.mode == GameMode::VersusAI &&
             currentBoard().sideToMove() != config.humanColor);

    viewIndex = lastIndex();
    finished = false;
    resultTag = "*";
    turnTimer.restart();
    if (hasClock()) tick.start();

    emit displayChanged(Move(), false);
    emit historyChanged();
    emit clockChanged();
    updateStatus();
    startAnalysis();
    startAIIfNeeded();
}

void GameSession::goToIndex(int index) {
    index = std::clamp(index, 0, lastIndex());
    if (index == viewIndex) return;
    bool oneStepForward = index == viewIndex + 1;
    viewIndex = index;
    Move move = index > 0 ? moveList[index - 1] : Move();
    emit displayChanged(move, oneStepForward);
    emit historyChanged();
    updateStatus();
}

// =====================================================
// PENDULE
// =====================================================

void GameSession::chargeClockForMove(PieceColor mover) {
    if (!hasClock()) return;
    if (moveList.size() == 1) {
        // Comme sur les sites d'échecs : la pendule démarre après le premier coup.
        turnTimer.restart();
        return;
    }
    qint64& clock = (mover == PieceColor::White) ? whiteMs : blackMs;
    clock -= turnTimer.elapsed();
    clock += static_cast<qint64>(config.time.incrementSeconds) * 1000;
    turnTimer.restart();
}

qint64 GameSession::remainingMs(PieceColor color) const {
    qint64 stored = (color == PieceColor::White) ? whiteMs : blackMs;
    if (isClockRunningFor(color)) stored -= turnTimer.elapsed();
    return std::max<qint64>(0, stored);
}

bool GameSession::isClockRunningFor(PieceColor color) const {
    return hasClock() && !finished && !moveList.empty() && currentBoard().sideToMove() == color;
}

void GameSession::onTick() {
    if (finished) return;
    PieceColor side = currentBoard().sideToMove();
    if (remainingMs(side) <= 0 && config.mode != GameMode::Online) {   // en ligne, le serveur décide
        if (side == PieceColor::White) whiteMs = 0;
        else blackMs = 0;
        PieceColor winner = opposite(side);
        finish(T("Temps écoulé"), T("Les %1 n'ont plus de temps. Les %2 gagnent.")
                                   .arg(colorName(side), colorName(winner)),
               winner == PieceColor::White ? "1-0" : "0-1");
        return;
    }
    emit clockChanged();
}

// =====================================================
// INTELLIGENCE ARTIFICIELLE
// =====================================================

void GameSession::stopEngines() {
    generation++;
    if (runningEngine) runningEngine->stop();
    runningEngine.reset();
    if (aiThinking) {
        aiThinking = false;
        emit thinkingChanged(false);
    }
}

void GameSession::startAIIfNeeded() {
    if (finished || aiThinking || !isAIColor(currentBoard().sideToMove())) return;

    // L'appli PC garde 4 niveaux : Facile, Moyen, Difficile, Expert → niveaux 2, 4, 5, 6 du moteur.
    static const int ENGINE_LEVEL[4] = {2, 4, 5, 6};
    EngineSettings settings = EngineSettings::forLevel(ENGINE_LEVEL[std::clamp(config.aiLevel, 0, 3)]);
    if (hasClock()) {
        // Avec une pendule, l'IA garde du temps pour la suite de la partie.
        qint64 budget = remainingMs(currentBoard().sideToMove()) / 30 +
                        config.time.incrementSeconds * 800;
        settings.timeLimitMs = static_cast<int>(std::clamp<qint64>(budget, 100, settings.timeLimitMs));
    }

    aiThinking = true;
    emit thinkingChanged(true);
    updateStatus();

    auto engine = std::make_shared<ChessEngine>(settings);
    runningEngine = engine;
    Board position = currentBoard();
    aiWatcher.setProperty("generation", generation);
    aiWatcher.setFuture(QtConcurrent::run([engine, position]() { return engine->search(position); }));
}

void GameSession::onAIFinished() {
    if (aiWatcher.property("generation").toInt() != generation) return;
    aiThinking = false;
    runningEngine.reset();
    emit thinkingChanged(false);

    SearchResult result = aiWatcher.result();
    setEvaluation(result);
    if (!finished && result.bestMove.isValid()) applyMove(result.bestMove, true);
}

void GameSession::startAnalysis() {
    // Analyse rapide de la position, pour la barre d'avantage (mode 2 joueurs).
    if (finished) return;
    EngineSettings settings = EngineSettings::forLevel(4);
    settings.timeLimitMs = 400;
    settings.randomMargin = 0;
    settings.useOpeningBook = false;
    Board position = currentBoard();
    analysisWatcher.setProperty("generation", generation);
    analysisWatcher.setFuture(QtConcurrent::run([settings, position]() {
        ChessEngine engine(settings);
        return engine.search(position);
    }));
}

void GameSession::onAnalysisFinished() {
    if (analysisWatcher.property("generation").toInt() != generation) return;
    setEvaluation(analysisWatcher.result());
}

void GameSession::setEvaluation(const SearchResult& result) {
    if (!result.bestMove.isValid()) return;
    evaluationKnown = true;
    evalScore = result.score;
    evalMateIn = result.mateFound ? result.mateIn : 0;
    emit evaluationChanged();
}

void GameSession::requestHint() {
    // Pas de conseil de l'IA contre une vraie personne.
    if (!canHumanMove() || hintWatcher.isRunning() || config.mode == GameMode::Online) return;
    EngineSettings settings = EngineSettings::forLevel(5);
    settings.timeLimitMs = 1500;
    settings.useOpeningBook = true;
    Board position = currentBoard();
    emit statusChanged(T("Recherche d'un conseil…"));
    hintWatcher.setProperty("generation", generation);
    hintWatcher.setFuture(QtConcurrent::run([settings, position]() {
        ChessEngine engine(settings);
        return engine.search(position);
    }));
}

void GameSession::onHintFinished() {
    if (hintWatcher.property("generation").toInt() != generation) return;
    SearchResult result = hintWatcher.result();
    updateStatus();
    if (result.bestMove.isValid() && canHumanMove()) emit hintReady(result.bestMove);
}

// =====================================================
// TEXTE D'ÉTAT
// =====================================================

void GameSession::updateStatus() {
    if (finished) return;
    if (isReviewing()) {
        emit statusChanged(T("Relecture : coup %1 sur %2").arg(viewIndex).arg(lastIndex()));
        return;
    }
    const Board& board = currentBoard();
    QString text;
    if (waitingForOpponent) {
        return;   // le texte d'attente (avec le code) est affiché par la fenêtre
    } else if (aiThinking) {
        text = T("L'IA réfléchit…");
    } else if (config.mode == GameMode::Online) {
        text = isHumanTurn() ? T("À vous de jouer") : T("Au tour de l'adversaire…");
    } else if (config.mode == GameMode::TwoPlayers) {
        text = T("Aux %1 de jouer").arg(colorName(board.sideToMove()));
    } else {
        text = T("À vous de jouer");
    }
    if (board.isInCheck(board.sideToMove())) text += T(" — Échec !");
    emit statusChanged(text);
}

// =====================================================
// PGN
// =====================================================

QString GameSession::pgn() const {
    PgnGame game;
    game.tags["Event"] = config.mode == GameMode::VersusAI ? "Partie contre l'IA"
                         : config.mode == GameMode::Online ? "Partie en ligne" : "Partie à deux";
    game.tags["Site"] = "Jeu d'échecs — Ilyas Sahmoudi";
    game.tags["Date"] = QDate::currentDate().toString("yyyy.MM.dd").toStdString();
    game.tags["Round"] = "-";
    auto pgnName = [this](PieceColor c) {
        if (config.mode == GameMode::Online) {
            QString n = c == PieceColor::White ? config.whiteName : config.blackName;
            return n.isEmpty() ? QString("?") : n;
        }
        return playerName(c);
    };
    game.tags["White"] = pgnName(PieceColor::White).toStdString();
    game.tags["Black"] = pgnName(PieceColor::Black).toStdString();
    game.tags["Result"] = resultTag.toStdString();
    if (hasClock()) {
        game.tags["TimeControl"] = QString("%1+%2").arg(config.time.baseSeconds)
                                       .arg(config.time.incrementSeconds).toStdString();
    }
    game.moves = moveList;
    return QString::fromStdString(Pgn::write(game));
}

bool GameSession::loadPgn(const QString& text, QString& error) {
    PgnGame game;
    std::string message;
    if (!Pgn::read(text.toStdString(), game, message)) {
        error = QString::fromStdString(message);
        return false;
    }

    stopEngines();
    if (config.mode == GameMode::Online) config.mode = GameMode::TwoPlayers;
    waitingForOpponent = false;
    Board board;
    if (!game.startFen.empty()) board.loadFEN(game.startFen);
    positions.assign(1, board);
    moveList.clear();
    sans.clear();
    for (const Move& m : game.moves) {
        sans.append(QString::fromStdString(positions.back().toSAN(m)));
        Board next = positions.back();
        next.applyMove(m, true);
        positions.push_back(next);
        moveList.push_back(m);
    }

    // Une partie chargée se joue sans pendule.
    config.time.baseSeconds = 0;
    tick.stop();
    viewIndex = lastIndex();
    finished = false;
    resultTag = "*";
    evaluationKnown = false;

    emit displayChanged(Move(), false);
    emit historyChanged();
    emit clockChanged();
    emit evaluationChanged();

    auto result = game.tags.find("Result");
    if (result != game.tags.end() && result->second != "*" &&
        currentBoard().status() == GameStatus::Ongoing) {
        // Partie terminée (abandon, temps…) : on la garde pour la relecture.
        finished = true;
        resultTag = QString::fromStdString(result->second);
        emit statusChanged(T("Partie chargée (terminée : %1)").arg(resultTag));
        return true;
    }
    loading = true;
    checkGameEnd();
    loading = false;
    if (!finished) {
        updateStatus();
        startAnalysis();
        startAIIfNeeded();
    }
    return true;
}

// =====================================================
// JEU EN LIGNE
// =====================================================

void GameSession::waitForOpponent(PieceColor localColor, const TimeControl& time, const QString& localName) {
    stopEngines();
    config = GameSetup();
    config.mode = GameMode::Online;
    config.humanColor = localColor;
    config.time = time;
    (localColor == PieceColor::White ? config.whiteName : config.blackName) = localName;
    waitingForOpponent = true;
    resetPositions();
    finished = false;
    resultTag = "*";
    evaluationKnown = false;
    whiteMs = blackMs = static_cast<qint64>(time.baseSeconds) * 1000;
    tick.stop();
    emit displayChanged(Move(), false);
    emit historyChanged();
    emit clockChanged();
    emit evaluationChanged();
}

void GameSession::startOnline(PieceColor localColor, const QString& whiteName, const QString& blackName,
                              const TimeControl& time, const QStringList& uciMoves, qint64 white,
                              qint64 black) {
    stopEngines();
    bool firstStart = waitingForOpponent || config.mode != GameMode::Online || moveList.empty();
    config = GameSetup();
    config.mode = GameMode::Online;
    config.humanColor = localColor;
    config.time = time;
    config.whiteName = whiteName;
    config.blackName = blackName;
    waitingForOpponent = false;
    finished = false;
    resultTag = "*";
    evaluationKnown = false;

    resetPositions();
    for (const QString& text : uciMoves) {
        Move move = currentBoard().moveFromUCI(text.toStdString());
        if (!move.isValid()) break;   // ne devrait pas arriver : le serveur a vérifié
        sans.append(QString::fromStdString(currentBoard().toSAN(move)));
        Board next = currentBoard();
        next.applyMove(move, true);
        positions.push_back(next);
        moveList.push_back(move);
    }
    viewIndex = lastIndex();
    setServerClocks(white, black);
    if (hasClock()) tick.start();
    else tick.stop();

    if (firstStart && moveList.empty()) sounds->play(SoundManager::Sound::Start);
    emit displayChanged(moveList.empty() ? Move() : moveList.back(), false);
    emit historyChanged();
    emit clockChanged();
    emit evaluationChanged();
    updateStatus();
}

void GameSession::setServerClocks(qint64 white, qint64 black) {
    whiteMs = white;
    blackMs = black;
    turnTimer.restart();
}

bool GameSession::applyServerMove(const QString& uci, int ply, qint64 white, qint64 black) {
    if (config.mode != GameMode::Online || waitingForOpponent) return false;
    if (ply == lastIndex()) {
        // Notre propre coup, confirmé par le serveur : on prend ses pendules.
        if (Board::toUCI(moveList.back()) != uci.toStdString()) return false;
        setServerClocks(white, black);
        emit clockChanged();
        return true;
    }
    if (ply != lastIndex() + 1) return false;
    Move move = currentBoard().moveFromUCI(uci.toStdString());
    if (!move.isValid()) return false;
    bool followLive = !isReviewing();
    int keptView = viewIndex;
    applyMove(move, true);
    setServerClocks(white, black);
    if (!followLive) goToIndex(keptView);   // on relisait la partie : on reste où on était
    emit clockChanged();
    return true;
}

void GameSession::finishOnline(const QString& result, const QString& reason) {
    if (finished) return;
    QString title = T("Partie terminée");
    if (result == "1/2-1/2") title = T("Match nul");
    else if ((result == "1-0") == (config.humanColor == PieceColor::White)) title = T("Victoire !");
    else title = T("Défaite");
    finish(title, reason, result);
}
