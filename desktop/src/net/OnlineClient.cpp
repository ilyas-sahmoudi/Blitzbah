#include "OnlineClient.h"
#include "../ui/Tr.h"

#include <QJsonArray>
#include <QJsonDocument>

#include "WebSocketClient.h"

namespace {

const int KEEP_ALIVE_MS = 25'000;       // certains hébergeurs coupent une connexion muette
const int RECONNECT_DELAY_MS = 2'000;
const int MAX_RECONNECT_ATTEMPTS = 25;  // ~50 s, le serveur attend 60 s
const int MAX_WAKE_ATTEMPTS = 45;       // ~90 s pour laisser un serveur endormi se réveiller

// Textes envoyés par le serveur (server/rooms.js, server/connection.js), traduits à l'arrivée.
[[maybe_unused]] const char* SERVER_TEXTS[] = {
    QT_TRANSLATE_NOOP("ChessGame", "La partie est terminée."),
    QT_TRANSLATE_NOOP("ChessGame", "L'adversaire n'est pas encore arrivé."),
    QT_TRANSLATE_NOOP("ChessGame", "Ce n'est pas votre tour."),
    QT_TRANSLATE_NOOP("ChessGame", "Coup désynchronisé."),
    QT_TRANSLATE_NOOP("ChessGame", "Coup illisible."),
    QT_TRANSLATE_NOOP("ChessGame", "Temps écoulé."),
    QT_TRANSLATE_NOOP("ChessGame", "Coup illégal."),
    QT_TRANSLATE_NOOP("ChessGame", "Échec et mat. Les Blancs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Échec et mat. Les Noirs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Pat : match nul."),
    QT_TRANSLATE_NOOP("ChessGame", "Plus assez de pièces pour mater : match nul."),
    QT_TRANSLATE_NOOP("ChessGame", "Même position trois fois : match nul."),
    QT_TRANSLATE_NOOP("ChessGame", "50 coups sans prise ni coup de pion : match nul."),
    QT_TRANSLATE_NOOP("ChessGame", "Temps écoulé pour les Blancs. Les Noirs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Temps écoulé pour les Noirs. Les Blancs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Les Blancs abandonnent. Les Noirs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Les Noirs abandonnent. Les Blancs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Nulle acceptée."),
    QT_TRANSLATE_NOOP("ChessGame", "La discussion commence quand l'adversaire arrive."),
    QT_TRANSLATE_NOOP("ChessGame", "Message vide."),
    QT_TRANSLATE_NOOP("ChessGame", "Doucement : attendez un peu avant le prochain message."),
    QT_TRANSLATE_NOOP("ChessGame", "Réaction inconnue."),
    QT_TRANSLATE_NOOP("ChessGame", "Doucement : attendez un peu."),
    QT_TRANSLATE_NOOP("ChessGame", "La partie n'est pas terminée."),
    QT_TRANSLATE_NOOP("ChessGame", "Votre adversaire a quitté la partie."),
    QT_TRANSLATE_NOOP("ChessGame", "Les Blancs ont quitté la partie. Les Noirs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Les Noirs ont quitté la partie. Les Blancs gagnent."),
    QT_TRANSLATE_NOOP("ChessGame", "Le serveur est plein, réessayez plus tard."),
    QT_TRANSLATE_NOOP("ChessGame", "Cadence non autorisée."),
    QT_TRANSLATE_NOOP("ChessGame", "Aucune partie avec ce code. Vérifiez qu'il est bien écrit."),
    QT_TRANSLATE_NOOP("ChessGame", "Cette partie a déjà deux joueurs."),
    QT_TRANSLATE_NOOP("ChessGame", "Cette partie est introuvable."),
    QT_TRANSLATE_NOOP("ChessGame", "Trop de messages."),
    QT_TRANSLATE_NOOP("ChessGame", "Format invalide."),
    QT_TRANSLATE_NOOP("ChessGame", "Message trop long."),
    QT_TRANSLATE_NOOP("ChessGame", "Message illisible."),
    QT_TRANSLATE_NOOP("ChessGame", "Vous êtes déjà dans une partie."),
    QT_TRANSLATE_NOOP("ChessGame", "Vous n'êtes dans aucune partie."),
    QT_TRANSLATE_NOOP("ChessGame", "Commande inconnue."),
};

}  // namespace

OnlineClient::OnlineClient(QObject* parent) : QObject(parent), socket(new WebSocketClient(this)) {
    connect(socket, &WebSocketClient::connected, this, &OnlineClient::onConnected);
    connect(socket, &WebSocketClient::disconnected, this, &OnlineClient::onDisconnected);
    // File d'attente : un message peut ouvrir une fenêtre (fin de partie, revanche…). Traité
    // directement dans la lecture du socket, il bloquerait la lecture des messages suivants.
    connect(socket, &WebSocketClient::textMessageReceived, this, &OnlineClient::onMessage, Qt::QueuedConnection);
    connect(socket, &WebSocketClient::errorOccurred, this, [this](const QString& message) {
        lastError = message;
    });

    keepAlive.setInterval(KEEP_ALIVE_MS);
    connect(&keepAlive, &QTimer::timeout, this, [this]() { send({{"t", "ping"}}); });

    reconnectTimer.setSingleShot(true);
    reconnectTimer.setInterval(RECONNECT_DELAY_MS);
    connect(&reconnectTimer, &QTimer::timeout, this, [this]() {
        socket->open(serverUrl);
    });
}

void OnlineClient::createGame(const QUrl& server, const QString& name, const QString& color, int base,
                              int increment) {
    connectAndSend(server, {{"t", "create"}, {"name", name}, {"color", color},
                            {"base", base}, {"inc", increment}});
}

void OnlineClient::joinGame(const QUrl& server, const QString& name, const QString& code) {
    connectAndSend(server, {{"t", "join"}, {"name", name}, {"code", code.trimmed().toUpper()}});
}

void OnlineClient::connectAndSend(const QUrl& server, const QJsonObject& message) {
    leave();
    serverUrl = server;
    firstMessage = message;
    active = true;
    gameOver = false;
    reconnectAttempts = 0;
    wakeAttempts = 0;
    lastError.clear();
    emit statusMessage(T("Connexion au serveur…"));
    socket->open(serverUrl);
}

void OnlineClient::sendMove(const QString& uci, int ply) {
    send({{"t", "move"}, {"uci", uci}, {"ply", ply}});
}

void OnlineClient::resign() { send({{"t", "resign"}}); }
void OnlineClient::offerDraw() { send({{"t", "draw"}}); }
void OnlineClient::declineDraw() { send({{"t", "draw_decline"}}); }

void OnlineClient::sendChat(const QString& text) {
    QString clean = text.simplified().left(200);
    if (!clean.isEmpty()) send({{"t", "chat"}, {"text", clean}});
}

void OnlineClient::sendReaction(const QString& key) { send({{"t", "react"}, {"key", key}}); }
void OnlineClient::offerRematch() { send({{"t", "rematch"}}); }
void OnlineClient::declineRematch() { send({{"t", "rematch_decline"}}); }

void OnlineClient::requestResync() {
    if (!token.isEmpty()) send({{"t", "rejoin"}, {"code", gameCode}, {"token", token}});
}

void OnlineClient::leave() {
    active = false;
    gameCode.clear();
    token.clear();
    firstMessage = {};
    keepAlive.stop();
    reconnectTimer.stop();
    socket->close();
}

void OnlineClient::send(const QJsonObject& message) {
    socket->sendText(QString::fromUtf8(QJsonDocument(message).toJson(QJsonDocument::Compact)));
}

void OnlineClient::onConnected() {
    keepAlive.start();
    reconnectAttempts = 0;
    if (!token.isEmpty()) {
        // Retour après une coupure : le serveur renvoie l'état complet de la partie.
        send({{"t", "rejoin"}, {"code", gameCode}, {"token", token}});
    } else if (!firstMessage.isEmpty()) {
        send(firstMessage);
    }
}

void OnlineClient::onDisconnected() {
    keepAlive.stop();
    if (!active) return;
    if (token.isEmpty()) {
        // Pas encore dans une partie : le serveur est peut-être en train de se réveiller.
        if (wakeAttempts >= MAX_WAKE_ATTEMPTS) {
            active = false;
            emit failed(lastError.isEmpty() ? T("Impossible de joindre le serveur.")
                                             : T("Impossible de joindre le serveur : %1").arg(lastError));
            return;
        }
        wakeAttempts++;
        if (wakeAttempts == 2) emit statusMessage(T("Le serveur démarre, patientez (jusqu'à une minute)…"));
        reconnectTimer.start();
        return;
    }
    if (gameOver) return;
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        active = false;
        emit failed(T("Connexion perdue : impossible de revenir dans la partie."));
        return;
    }
    reconnectAttempts++;
    emit statusMessage(T("Connexion perdue — reconnexion en cours…"));
    reconnectTimer.start();
}

void OnlineClient::onMessage(const QString& text) {
    QJsonObject msg = QJsonDocument::fromJson(text.toUtf8()).object();
    const QString type = msg.value("t").toString();

    if (type == "created") {
        gameCode = msg.value("code").toString();
        token = msg.value("token").toString();
        localWhite = msg.value("color").toString() == "w";
        emit created(gameCode, localWhite);
    } else if (type == "start") {
        OnlineState state;
        state.code = gameCode = msg.value("code").toString();
        token = msg.value("token").toString(token);
        state.white = localWhite = msg.value("color").toString() == "w";
        state.whiteName = msg.value("white").toString();
        state.blackName = msg.value("black").toString();
        state.baseSeconds = msg.value("base").toInt();
        state.incrementSeconds = msg.value("inc").toInt();
        for (const QJsonValue& move : msg.value("moves").toArray()) state.moves << move.toString();
        QJsonObject clocks = msg.value("clocks").toObject();
        state.whiteMs = static_cast<qint64>(clocks.value("w").toDouble());
        state.blackMs = static_cast<qint64>(clocks.value("b").toDouble());
        state.opponentConnected = msg.value("opponentConnected").toBool(true);
        QString offer = msg.value("drawOffer").toString();
        state.drawOfferedByOpponent = !offer.isEmpty() && (offer == "w") != state.white;
        state.result = msg.value("result").toString();
        state.reason = T(msg.value("reason").toString().toUtf8().constData());
        for (const QJsonValue& value : msg.value("chat").toArray()) {
            QJsonObject entry = value.toObject();
            state.chat.append({(entry.value("from").toString() == "w") == localWhite,
                               entry.value("name").toString(), entry.value("text").toString()});
        }
        gameOver = !state.result.isEmpty();
        emit started(state);
    } else if (type == "move") {
        QJsonObject clocks = msg.value("clocks").toObject();
        emit moveReceived(msg.value("uci").toString(), msg.value("ply").toInt(),
                          static_cast<qint64>(clocks.value("w").toDouble()),
                          static_cast<qint64>(clocks.value("b").toDouble()));
    } else if (type == "end") {
        gameOver = true;
        emit ended(msg.value("result").toString(), T(msg.value("reason").toString().toUtf8().constData()));
    } else if (type == "opponent") {
        emit opponentConnection(msg.value("connected").toBool());
    } else if (type == "draw_offer") {
        emit drawOffered();
    } else if (type == "draw_declined") {
        emit drawDeclined();
    } else if (type == "chat") {
        emit chatReceived({(msg.value("from").toString() == "w") == localWhite, msg.value("name").toString(),
                           msg.value("text").toString()});
    } else if (type == "react") {
        emit reactionReceived((msg.value("from").toString() == "w") == localWhite, msg.value("key").toString());
    } else if (type == "rematch_offer") {
        emit rematchOffered();
    } else if (type == "rematch_declined") {
        emit rematchDeclined(msg.value("left").toBool());
    } else if (type == "error") {
        QString message = T(msg.value("message").toString().toUtf8().constData());
        if (msg.value("fatal").toBool() || (token.isEmpty() && gameCode.isEmpty())) {
            active = false;
            token.clear();
            socket->close();
            emit failed(message);
        } else {
            emit notice(message);
        }
    }
}
