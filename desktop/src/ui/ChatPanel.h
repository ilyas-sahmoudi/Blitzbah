#ifndef CHATPANEL_H
#define CHATPANEL_H

#include <QWidget>

struct ChatLine;
class QLineEdit;
class QPushButton;
class QTextBrowser;

// Discussion pendant une partie en ligne : messages, réactions rapides et revanche.
class ChatPanel : public QWidget {
    Q_OBJECT
public:
    explicit ChatPanel(QWidget* parent = nullptr);

    // Réactions proposées : clé envoyée au serveur, emoji et texte affichés.
    static QStringList reactionKeys();
    static QString reactionText(const QString& key);

    void setHistory(const QList<ChatLine>& lines);
    void addLine(const ChatLine& line);
    void addReaction(bool mine, const QString& name, const QString& key);
    void addInfo(const QString& text);
    void setPlaying(bool canTalk, bool gameFinished);
    void setRematchPending();

signals:
    void messageWritten(const QString& text);
    void reactionChosen(const QString& key);
    void rematchRequested();

private:
    QTextBrowser* log;
    QLineEdit* input;
    QPushButton* sendButton;
    QPushButton* rematchButton;
    QList<QPushButton*> reactionButtons;

    void append(const QString& html);
    void submit();
};

#endif
