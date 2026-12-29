#ifndef ONLINECLIENT_H
#define ONLINECLIENT_H

#include <QJsonObject>
#include <QObject>
#include <QStringList>
#include <QTimer>
#include <QUrl>

class WebSocketClient;

// Une ligne de la discussion.
struct ChatLine {
    bool mine = false;
    QString name;
    QString text;
};

// État d'une partie envoyé par le serveur (au début, ou après une reconnexion).
struct OnlineState {
    QString code;
    bool white = true;          // couleur du joueur local
    QString whiteName;
    QString blackName;
    int baseSeconds = 0;
    int incrementSeconds = 0;
    QStringList moves;          // coups en UCI
    qint64 whiteMs = 0;
    qint64 blackMs = 0;
    bool opponentConnected = true;
    bool drawOfferedByOpponent = false;
    QString result;             // vide si la partie continue
    QString reason;
    QList<ChatLine> chat;       // derniers messages (pour un retour après coupure)
};

// Dialogue avec le serveur de jeu en ligne (messages JSON sur WebSocket).
// Se reconnecte tout seul après une coupure pendant une partie.
class OnlineClient : public QObject {
    Q_OBJECT
public:
    explicit OnlineClient(QObject* parent = nullptr);

    void createGame(const QUrl& server, const QString& name, const QString& color, int base, int increment);
    void joinGame(const QUrl& server, const QString& name, const QString& code);
    void sendMove(const QString& uci, int ply);
    void resign();
    void offerDraw();
    void declineDraw();
    void requestResync();
    void leave();
    void sendChat(const QString& text);
    void sendReaction(const QString& key);
    void offerRematch();
    void declineRematch();

    bool isActive() const { return active; }
    QString code() const { return gameCode; }

signals:
    void statusMessage(const QString& text);
    void created(const QString& code, bool white);
    void started(const OnlineState& state);
    void moveReceived(const QString& uci, int ply, qint64 whiteMs, qint64 blackMs);
    void ended(const QString& result, const QString& reason);
    void opponentConnection(bool connected);
    void drawOffered();
    void drawDeclined();
    void chatReceived(const ChatLine& line);
    void reactionReceived(bool mine, const QString& key);
    void rematchOffered();
    void rematchDeclined(bool opponentLeft);
    void failed(const QString& message);          // impossible de commencer / rejoindre
    void notice(const QString& message);          // erreur passagère (coup refusé…)

private:
    WebSocketClient* socket;
    QTimer keepAlive;
    QTimer reconnectTimer;
    QUrl serverUrl;
    QJsonObject firstMessage;   // create ou join, envoyé dès que la connexion est ouverte
    QString gameCode;
    QString token;
    bool active = false;        // dans une partie (ou en train d'en créer une)
    bool gameOver = false;
    bool localWhite = true;
    int reconnectAttempts = 0;
    int wakeAttempts = 0;       // serveur gratuit endormi : il met ~1 min à démarrer
    QString lastError;

    void connectAndSend(const QUrl& server, const QJsonObject& message);
    void send(const QJsonObject& message);
    void onConnected();
    void onDisconnected();
    void onMessage(const QString& text);
};

#endif
