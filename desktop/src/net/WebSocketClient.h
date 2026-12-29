#ifndef WEBSOCKETCLIENT_H
#define WEBSOCKETCLIENT_H

#include <QByteArray>
#include <QObject>
#include <QUrl>

class QSslSocket;

// Petit client WebSocket (RFC 6455) écrit avec QtNetwork : poignée de main HTTP,
// trames texte masquées, ping/pong et fermeture. Gère ws:// et wss:// (TLS).
// Suffisant pour échanger des messages JSON courts avec le serveur de jeu.
class WebSocketClient : public QObject {
    Q_OBJECT
public:
    explicit WebSocketClient(QObject* parent = nullptr);
    ~WebSocketClient() override;

    void open(const QUrl& url);
    void close();
    bool isOpen() const { return state == State::Open; }
    bool sendText(const QString& text);

signals:
    void connected();
    void disconnected();
    void textMessageReceived(const QString& text);
    void errorOccurred(const QString& message);

private:
    enum class State { Closed, Connecting, Handshake, Open, Closing };

    QSslSocket* socket;
    State state = State::Closed;
    QUrl url;
    QByteArray key;          // Sec-WebSocket-Key envoyée au serveur
    QByteArray buffer;       // octets reçus pas encore traités
    QByteArray fragments;    // message texte en plusieurs trames
    bool reportedError = false;

    void onTransportReady();
    void onReadyRead();
    void onSocketDisconnected();
    bool readHandshake();
    void readFrames();
    void sendFrame(quint8 opcode, const QByteArray& payload);
    void fail(const QString& message);
};

#endif
