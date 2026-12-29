#ifndef MAINWINDOW_H
#define MAINWINDOW_H

#include <QMainWindow>
#include <QPointer>

#include "GameSession.h"

class BoardView;
class Board3DView;
class QStackedWidget;
class EvalBar;
class MoveList;
class PlayerPanel;
class TableView;
class TopBar;
class HomePage;
class Profile;
class QActionGroup;
class SoundManager;
class QLabel;
class QPushButton;
class QComboBox;
class OnlineClient;
class ChatPanel;
class QTimer;
class QMessageBox;
struct OnlineState;
struct OnlineRequest;

// Fenêtre principale : barre d'avantage, plateau entre les deux joueurs,
// et à droite la liste des coups et les commandes.
class MainWindow : public QMainWindow {
    Q_OBJECT
public:
    explicit MainWindow(QWidget* parent = nullptr);

private slots:
    void newGame();
    void flipBoard();
    void openPgn();
    void savePgn();
    void copyPgn();
    void showGameOver(const QString& title, const QString& message);
    void updateButtons();
    void toggle3D();
    void onUndoOrDraw();

private:
    SoundManager* sounds;
    GameSession* session;
    BoardView* board;
    Board3DView* board3d = nullptr;   // créé au premier passage en 3D
    QStackedWidget* boardStack;
    TableView* table;
    QPushButton* view3dButton;
    QActionGroup* themeActions;
    Profile* profile;
    TopBar* topBar;
    HomePage* home;
    QStackedWidget* pages;
    QWidget* homePage;
    QWidget* gamePage;
    bool usedHelp = false;      // conseil ou annulation utilisés contre l'IA
    bool rewardGiven = false;
    int themeIndex = 0;
    EvalBar* evalBar;
    PlayerPanel* topPlayer;
    PlayerPanel* bottomPlayer;
    MoveList* moveList;
    QLabel* status;
    QPushButton* undoButton;
    QPushButton* hintButton;
    QPushButton* resignButton;
    ChatPanel* chat;
    QLabel* toast;
    QTimer* toastTimer;
    QPointer<QMessageBox> rematchBox;   // proposition de revanche reçue, en attente
    GameSetup lastSetup;
    OnlineClient* online;
    QString onlineCode;
    QString onlineName;

    void startOnline(const OnlineRequest& request);
    void onOnlineStarted(const OnlineState& state);
    bool confirmLeaveOnline();
    void leaveOnline();
    void requestRematch();
    void showToast(const QString& text);
    QString opponentName() const;
    void showPage(QWidget* page);
    void goHome();
    void openGifts();
    void renamePlayer();
    void changeLanguage(const QString& code);
    void applyTheme(int index);
    void newGameWithMode(int mode);
    int rewardForFinishedGame();

    void applyOrientation(bool flipped);
    QWidget* buildSidePanel();
};

#endif
