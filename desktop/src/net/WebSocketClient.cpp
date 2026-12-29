#include "WebSocketClient.h"
#include "../ui/Tr.h"

#include <QCryptographicHash>
#include <QRandomGenerator>
#include <QSslSocket>
#include <QtEndian>

namespace {

const QByteArray WEBSOCKET_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const int MAX_HANDSHAKE_BYTES = 16 * 1024;
const qint64 MAX_MESSAGE_BYTES = 1024 * 1024;   // le serveur n'envoie que des petits JSON

enum Opcode : quint8 { Continuation = 0x0, Text = 0x1, Binary = 0x2, Close = 0x8, Ping = 0x9, Pong = 0xA };

QByteArray randomBytes(int count) {
    QByteArray bytes(count, Qt::Uninitialized);
    for (int i = 0; i < count; ++i) bytes[i] = static_cast<char>(QRandomGenerator::system()->bounded(256));
    return bytes;
}

}  // namespace

WebSocketClient::WebSocketClient(QObject* parent) : QObject(parent), socket(new QSslSocket(this)) {
    connect(socket, &QSslSocket::connected, this, [this]() {
        if (url.scheme() == "ws") onTransportReady();
    });
    connect(socket, &QSslSocket::encrypted, this, &WebSocketClient::onTransportReady);
    connect(socket, &QSslSocket::readyRead, this, &WebSocketClient::onReadyRead);
    connect(socket, &QSslSocket::disconnected, this, &WebSocketClient::onSocketDisconnected);
    connect(socket, &QSslSocket::errorOccurred, this, [this](QAbstractSocket::SocketError error) {
        if (error == QAbstractSocket::RemoteHostClosedError && state == State::Open) return;
        fail(socket->errorString());
    });
    connect(socket, &QSslSocket::sslErrors, this, [this](const QList<QSslError>& errors) {
        // Jamais d'exception : un certificat invalide coupe la connexion.
        fail(T("Certificat du serveur refusé : ") + (errors.isEmpty() ? QString() : errors.first().errorString()));
    });
}

WebSocketClient::~WebSocketClient() {
    socket->abort();
}

void WebSocketClient::open(const QUrl& target) {
    if (state != State::Closed) socket->abort();
    url = target;
    buffer.clear();
    fragments.clear();
    reportedError = false;
    if (url.scheme() != "ws" && url.scheme() != "wss") {
        fail(T("Adresse de serveur invalide (elle doit commencer par ws:// ou wss://)."));
        return;
    }
    state = State::Connecting;
    if (url.scheme() == "wss") {
        socket->connectToHostEncrypted(url.host(), static_cast<quint16>(url.port(443)));
    } else {
        socket->connectToHost(url.host(), static_cast<quint16>(url.port(80)));
    }
}

void WebSocketClient::close() {
    if (state == State::Open) {
        state = State::Closing;
        QByteArray code(2, Qt::Uninitialized);
        qToBigEndian<quint16>(1000, code.data());   // fermeture normale
        sendFrame(Close, code);
        socket->flush();
    }
    socket->disconnectFromHost();
}

void WebSocketClient::onTransportReady() {
    state = State::Handshake;
    key = randomBytes(16).toBase64();
    QString host = url.host();
    bool defaultPort = url.port() == -1 || (url.scheme() == "ws" && url.port() == 80) ||
                       (url.scheme() == "wss" && url.port() == 443);
    if (!defaultPort) host += ":" + QString::number(url.port());
    QByteArray path = url.path(QUrl::FullyEncoded).toUtf8();
    if (path.isEmpty()) path = "/";
    if (url.hasQuery()) path += "?" + url.query(QUrl::FullyEncoded).toUtf8();

    QByteArray request = "GET " + path + " HTTP/1.1\r\n"
                         "Host: " + host.toUtf8() + "\r\n"
                         "Upgrade: websocket\r\n"
                         "Connection: Upgrade\r\n"
                         "Sec-WebSocket-Key: " + key + "\r\n"
                         "Sec-WebSocket-Version: 13\r\n"
                         "User-Agent: ChessGame\r\n\r\n";
    socket->write(request);
}

void WebSocketClient::onReadyRead() {
    buffer += socket->readAll();
    if (state == State::Handshake && !readHandshake()) return;
    if (state == State::Open || state == State::Closing) readFrames();
}

bool WebSocketClient::readHandshake() {
    int end = buffer.indexOf("\r\n\r\n");
    if (end < 0) {
        if (buffer.size() > MAX_HANDSHAKE_BYTES) fail(T("Réponse du serveur trop longue."));
        return false;
    }
    QList<QByteArray> lines = buffer.left(end).split('\n');
    buffer.remove(0, end + 4);

    QByteArray statusLine = lines.value(0).trimmed();
    if (!statusLine.startsWith("HTTP/1.1 101")) {
        fail(T("Le serveur a refusé la connexion (%1).").arg(QString::fromUtf8(statusLine)));
        return false;
    }
    QByteArray accept;
    bool upgrade = false;
    for (int i = 1; i < lines.size(); ++i) {
        QByteArray line = lines[i].trimmed();
        int colon = line.indexOf(':');
        if (colon < 0) continue;
        QByteArray name = line.left(colon).trimmed().toLower();
        QByteArray value = line.mid(colon + 1).trimmed();
        if (name == "sec-websocket-accept") accept = value;
        if (name == "upgrade" && value.toLower() == "websocket") upgrade = true;
    }
    QByteArray expected = QCryptographicHash::hash(key + WEBSOCKET_GUID, QCryptographicHash::Sha1).toBase64();
    if (!upgrade || accept != expected) {
        fail(T("Réponse WebSocket invalide du serveur."));
        return false;
    }
    state = State::Open;
    emit connected();
    return true;
}

void WebSocketClient::readFrames() {
    while (true) {
        if (buffer.size() < 2) return;
        const auto* data = reinterpret_cast<const uchar*>(buffer.constData());
        bool fin = data[0] & 0x80;
        quint8 opcode = data[0] & 0x0F;
        bool masked = data[1] & 0x80;
        qint64 length = data[1] & 0x7F;
        int header = 2;
        if (data[0] & 0x70) { fail(T("Trame WebSocket invalide.")); return; }
        if (length == 126) {
            if (buffer.size() < 4) return;
            length = qFromBigEndian<quint16>(data + 2);
            header = 4;
        } else if (length == 127) {
            if (buffer.size() < 10) return;
            length = static_cast<qint64>(qFromBigEndian<quint64>(data + 2));
            header = 10;
        }
        if (length < 0 || length > MAX_MESSAGE_BYTES) { fail(T("Message du serveur trop grand.")); return; }
        int maskBytes = masked ? 4 : 0;
        if (buffer.size() < header + maskBytes + length) return;

        QByteArray payload = buffer.mid(header + maskBytes, static_cast<int>(length));
        if (masked) {
            const QByteArray mask = buffer.mid(header, 4);
            for (int i = 0; i < payload.size(); ++i) payload[i] = payload[i] ^ mask[i % 4];
        }
        buffer.remove(0, header + maskBytes + static_cast<int>(length));

        switch (opcode) {
        case Text:
        case Continuation:
            fragments += payload;
            if (fragments.size() > MAX_MESSAGE_BYTES) { fail(T("Message du serveur trop grand.")); return; }
            if (fin) {
                QString text = QString::fromUtf8(fragments);
                fragments.clear();
                emit textMessageReceived(text);
                if (state != State::Open) return;   // un slot a pu fermer la connexion
            }
            break;
        case Ping:
            sendFrame(Pong, payload);
            break;
        case Close:
            if (state == State::Open) {
                state = State::Closing;
                sendFrame(Close, payload.left(2));
            }
            socket->disconnectFromHost();
            return;
        case Pong:
        case Binary:
        default:
            break;
        }
    }
}

bool WebSocketClient::sendText(const QString& text) {
    if (state != State::Open) return false;
    sendFrame(Text, text.toUtf8());
    return true;
}

void WebSocketClient::sendFrame(quint8 opcode, const QByteArray& payload) {
    QByteArray frame;
    frame.append(static_cast<char>(0x80 | opcode));
    const qint64 length = payload.size();
    if (length < 126) {
        frame.append(static_cast<char>(0x80 | length));
    } else if (length <= 0xFFFF) {
        frame.append(static_cast<char>(0x80 | 126));
        char size[2];
        qToBigEndian<quint16>(static_cast<quint16>(length), size);
        frame.append(size, 2);
    } else {
        frame.append(static_cast<char>(0x80 | 127));
        char size[8];
        qToBigEndian<quint64>(static_cast<quint64>(length), size);
        frame.append(size, 8);
    }
    // Un client doit masquer chaque trame avec une clé aléatoire (RFC 6455, 5.3).
    QByteArray mask = randomBytes(4);
    frame.append(mask);
    QByteArray masked = payload;
    for (int i = 0; i < masked.size(); ++i) masked[i] = masked[i] ^ mask[i % 4];
    frame.append(masked);
    socket->write(frame);
}

void WebSocketClient::onSocketDisconnected() {
    bool wasActive = state != State::Closed;
    state = State::Closed;
    buffer.clear();
    fragments.clear();
    if (wasActive) emit disconnected();
}

void WebSocketClient::fail(const QString& message) {
    if (!reportedError) {
        reportedError = true;
        emit errorOccurred(message);
    }
    bool wasActive = state != State::Closed;
    state = State::Closed;
    socket->abort();
    if (wasActive) emit disconnected();
}
