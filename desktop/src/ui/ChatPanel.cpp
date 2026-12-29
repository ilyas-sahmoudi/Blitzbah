#include "ChatPanel.h"
#include "Tr.h"

#include <QHBoxLayout>
#include <QLineEdit>
#include <QPushButton>
#include <QScrollBar>
#include <QTextBrowser>
#include <QVBoxLayout>

#include "../net/OnlineClient.h"

namespace {

struct Reaction {
    const char* key;
    const char* emoji;
    const char* text;
};

const Reaction REACTIONS[] = {
    {"salut", "👋", QT_TRANSLATE_NOOP("ChessGame", "Salut !")},
    {"gg", "🤝", QT_TRANSLATE_NOOP("ChessGame", "Bien joué")},
    {"bravo", "👏", QT_TRANSLATE_NOOP("ChessGame", "Bravo !")},
    {"wow", "😮", QT_TRANSLATE_NOOP("ChessGame", "Wow !")},
    {"oups", "😅", QT_TRANSLATE_NOOP("ChessGame", "Oups…")},
    {"merci", "🙏", QT_TRANSLATE_NOOP("ChessGame", "Merci !")},
};

const char* MY_COLOR = "#6CB34E";        // vert : mes messages
const char* THEIR_COLOR = "#4FC3F7";     // bleu : ceux de l'adversaire

}  // namespace

QStringList ChatPanel::reactionKeys() {
    QStringList keys;
    for (const auto& r : REACTIONS) keys << r.key;
    return keys;
}

QString ChatPanel::reactionText(const QString& key) {
    for (const auto& r : REACTIONS)
        if (key == r.key) return QString::fromUtf8(r.emoji) + "  " + T(r.text);
    return key;
}

ChatPanel::ChatPanel(QWidget* parent) : QWidget(parent) {
    auto* layout = new QVBoxLayout(this);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->setSpacing(6);

    log = new QTextBrowser;
    log->setObjectName("chat");
    log->setOpenLinks(false);
    log->setMinimumHeight(110);
    log->setPlaceholderText(T("Discutez avec votre adversaire. Restez courtois 🙂"));

    auto* reactions = new QHBoxLayout;
    reactions->setSpacing(4);
    for (const auto& r : REACTIONS) {
        auto* button = new QPushButton(QString::fromUtf8(r.emoji));
        button->setObjectName("reaction");
        button->setToolTip(T(r.text));
        const QString key = r.key;
        connect(button, &QPushButton::clicked, this, [this, key]() { emit reactionChosen(key); });
        reactions->addWidget(button);
        reactionButtons << button;
    }

    input = new QLineEdit;
    input->setMaxLength(200);
    input->setPlaceholderText(T("Écrire un message…"));
    sendButton = new QPushButton(T("Envoyer"));
    connect(input, &QLineEdit::returnPressed, this, &ChatPanel::submit);
    connect(sendButton, &QPushButton::clicked, this, &ChatPanel::submit);
    auto* row = new QHBoxLayout;
    row->setSpacing(6);
    row->addWidget(input, 1);
    row->addWidget(sendButton);

    rematchButton = new QPushButton(T("↻  Revanche"));
    rematchButton->setObjectName("primary");
    rematchButton->setToolTip(T("Rejouer contre le même adversaire, couleurs inversées"));
    rematchButton->hide();
    connect(rematchButton, &QPushButton::clicked, this, &ChatPanel::rematchRequested);

    layout->addWidget(log, 1);
    layout->addLayout(reactions);
    layout->addLayout(row);
    layout->addWidget(rematchButton);
}

void ChatPanel::submit() {
    QString text = input->text().simplified();
    if (text.isEmpty()) return;
    emit messageWritten(text);
    input->clear();
}

void ChatPanel::append(const QString& html) {
    log->append(html);
    log->verticalScrollBar()->setValue(log->verticalScrollBar()->maximum());
}

void ChatPanel::setHistory(const QList<ChatLine>& lines) {
    log->clear();
    for (const ChatLine& line : lines) addLine(line);
}

void ChatPanel::addLine(const ChatLine& line) {
    // Le texte vient de l'autre joueur : on l'échappe avant de l'afficher.
    append(QString("<b style='color:%1'>%2</b> : %3")
               .arg(line.mine ? MY_COLOR : THEIR_COLOR, line.name.toHtmlEscaped(), line.text.toHtmlEscaped()));
}

void ChatPanel::addReaction(bool mine, const QString& name, const QString& key) {
    append(QString("<b style='color:%1'>%2</b> : <span style='font-size:16px'>%3</span>")
               .arg(mine ? MY_COLOR : THEIR_COLOR, name.toHtmlEscaped(), reactionText(key).toHtmlEscaped()));
}

void ChatPanel::addInfo(const QString& text) {
    append(QString("<i style='color:#9A9EA8'>%1</i>").arg(text.toHtmlEscaped()));
}

void ChatPanel::setPlaying(bool canTalk, bool gameFinished) {
    input->setEnabled(canTalk);
    sendButton->setEnabled(canTalk);
    for (QPushButton* button : reactionButtons) button->setEnabled(canTalk);
    rematchButton->setVisible(gameFinished);
    rematchButton->setEnabled(true);
    rematchButton->setText(T("↻  Revanche"));
}

void ChatPanel::setRematchPending() {
    rematchButton->setEnabled(false);
    rematchButton->setText(T("Revanche proposée…"));
}
