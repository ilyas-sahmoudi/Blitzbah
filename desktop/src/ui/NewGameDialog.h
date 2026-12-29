#ifndef NEWGAMEDIALOG_H
#define NEWGAMEDIALOG_H

#include <QDialog>

#include "GameSession.h"

class QButtonGroup;
class QComboBox;
class QLabel;
class QLineEdit;
class QPushButton;

// Demande de partie en ligne : créer (avec couleur et cadence) ou rejoindre un code.
struct OnlineRequest {
    bool create = true;
    QString name;
    QString code;
    QString server;
    QString color;   // "w", "b" ou "random"
};

// Fenêtre « Nouvelle partie » : mode, couleur, niveau de l'IA et cadence.
class NewGameDialog : public QDialog {
    Q_OBJECT
public:
    explicit NewGameDialog(const GameSetup& current, QWidget* parent = nullptr);
    GameSetup setup() const;
    bool isOnline() const;
    OnlineRequest onlineRequest() const;

    static QString defaultServer();

private:
    QButtonGroup* modeGroup;
    QButtonGroup* colorGroup;
    QComboBox* levelBox;
    QComboBox* timeBox;
    QWidget* aiOptions;
    QWidget* colorOptions;
    QWidget* onlineOptions;
    QWidget* timeOptions;
    QButtonGroup* onlineActionGroup;
    QLineEdit* nameEdit;
    QLineEdit* codeEdit;
    QLineEdit* serverEdit;
    QWidget* codeRow;
    QPushButton* startButton;

    void updateVisibility();
    void accept() override;
};

#endif
