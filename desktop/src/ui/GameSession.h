#ifndef GAMESESSION_H
#define GAMESESSION_H

#include <QElapsedTimer>
#include <QFutureWatcher>
#include <QObject>
#include <QStringList>
#include <QTimer>
#include <memory>
#include <vector>

#include "Board.h"
#include "ChessEngine.h"

class SoundManager;

enum class GameMode { VersusAI, TwoPlayers, Online };

struct TimeControl {
    int baseSeconds = 300;      // 0 = sans limite
    int incrementSeconds = 3;   // temps ajouté après chaque coup
    QString label() const;
};

struct GameSetup {
    GameMode mode = GameMode::VersusAI;
    PieceColor humanColor = PieceColor::White;
    int aiLevel = 1;            // 0 Facile, 1 Moyen, 2 Difficile, 3 Expert
    TimeControl time;
    // En ligne : noms des joueurs (humanColor = couleur du joueur local).
    QString whiteName;
    QString blackName;
};

// Déroulement d'une partie : coups, pendule, IA, annulation, relecture et PGN.
// L'interface (plateau, pendules, liste des coups) affiche ce que contient cet objet.
class GameSession : public QObject {
    Q_OBJECT
public:
    explicit GameSession(SoundManager* sounds, QObject* parent = nullptr);

    void start(const GameSetup& setup);

    // ----- Jeu en ligne : le serveur est l'arbitre, la session affiche. -----
    // Partie créée, en attente de l'adversaire : plateau vide, rien à jouer.
    void waitForOpponent(PieceColor localColor, const TimeControl& time, const QString& localName);
    // Début de partie ou retour après une coupure : rejoue les coups reçus.
    void startOnline(PieceColor localColor, const QString& whiteName, const QString& blackName,
                     const TimeControl& time, const QStringList& uciMoves, qint64 whiteMs, qint64 blackMs);
    // Coup reçu du serveur. Renvoie faux si la partie locale est désynchronisée.
    bool applyServerMove(const QString& uci, int ply, qint64 whiteMs, qint64 blackMs);
    void finishOnline(const QString& result, const QString& reason);
    bool isOnline() const { return config.mode == GameMode::Online; }
    bool isWaitingForOpponent() const { return waitingForOpponent; }
    const GameSetup& setup() const { return config; }

    const Board& currentBoard() const { return positions.back(); }
    const Board& displayedBoard() const { return positions[viewIndex]; }
    int displayedIndex() const { return viewIndex; }
    int lastIndex() const { return static_cast<int>(positions.size()) - 1; }
    bool isReviewing() const { return viewIndex != lastIndex(); }

    const QStringList& sanMoves() const { return sans; }
    const std::vector<Move>& moves() const { return moveList; }

    bool isFinished() const { return finished; }
    QString result() const { return resultTag; }   // "1-0", "0-1", "1/2-1/2" ou "*"
    bool isAIThinking() const { return aiThinking; }
    bool isHumanTurn() const;
    bool canHumanMove() const;
    bool isAIColor(PieceColor color) const;

    qint64 remainingMs(PieceColor color) const;
    bool hasClock() const { return config.time.baseSeconds > 0; }
    bool isClockRunningFor(PieceColor color) const;

    bool hasEvaluation() const { return evaluationKnown; }
    int evaluation() const { return evalScore; }      // centipions, + = avantage blanc
    int mateIn() const { return evalMateIn; }         // 0 si pas de mat en vue

    QString playerName(PieceColor color) const;
    QString pgn() const;
    bool loadPgn(const QString& text, QString& error);

public slots:
    bool playHumanMove(const Move& move);
    void undo();
    void resign();
    void requestHint();
    void goToIndex(int index);
    void goFirst() { goToIndex(0); }
    void goPrevious() { goToIndex(viewIndex - 1); }
    void goNext() { goToIndex(viewIndex + 1); }
    void goLast() { goToIndex(lastIndex()); }

signals:
    // Le plateau affiché a changé. Si animate est vrai, le plateau peut animer ce coup.
    void displayChanged(const Move& move, bool animate);
    void historyChanged();
    void clockChanged();
    void statusChanged(const QString& text);
    void gameOver(const QString& title, const QString& message);
    void evaluationChanged();
    void thinkingChanged(bool thinking);
    void hintReady(const Move& move);
    // En ligne : le joueur local vient de jouer, il faut l'envoyer au serveur.
    void localMovePlayed(const QString& uci, int ply);
    void resignRequested();

private slots:
    void onAIFinished();
    void onAnalysisFinished();
    void onHintFinished();
    void onTick();

private:
    GameSetup config;
    SoundManager* sounds;

    std::vector<Board> positions;    // positions[i] = position après i coups
    std::vector<Move> moveList;
    QStringList sans;
    int viewIndex = 0;

    bool finished = false;
    bool loading = false;
    bool waitingForOpponent = false;      // pendant le chargement d'un PGN : pas de fenêtre de fin de partie
    QString resultTag = "*";

    // Pendule
    qint64 whiteMs = 0;
    qint64 blackMs = 0;
    QElapsedTimer turnTimer;
    QTimer tick;

    // IA, analyse et conseil : chacun tourne en arrière-plan.
    bool aiThinking = false;
    int generation = 0;   // change à chaque nouvelle partie / annulation : ignore les vieux calculs
    QFutureWatcher<SearchResult> aiWatcher;
    QFutureWatcher<SearchResult> analysisWatcher;
    QFutureWatcher<SearchResult> hintWatcher;
    std::shared_ptr<ChessEngine> runningEngine;

    bool evaluationKnown = false;
    int evalScore = 0;
    int evalMateIn = 0;

    void applyMove(const Move& move, bool animate);
    void afterMove();
    void startAIIfNeeded();
    void startAnalysis();
    void stopEngines();
    void finish(const QString& title, const QString& message, const QString& result);
    void checkGameEnd();
    void chargeClockForMove(PieceColor mover);
    void updateStatus();
    void setEvaluation(const SearchResult& result);
    void resetPositions();
    void setServerClocks(qint64 whiteMs, qint64 blackMs);
};

#endif
