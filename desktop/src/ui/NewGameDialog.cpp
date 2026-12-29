#include "NewGameDialog.h"
#include "Tr.h"

#include <QButtonGroup>
#include <QComboBox>
#include <QFormLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QLineEdit>
#include <QMessageBox>
#include <QRegularExpressionValidator>
#include <QSettings>
#include <QPushButton>
#include <QRandomGenerator>
#include <QVBoxLayout>
#include <algorithm>

#include "PieceSet.h"

namespace {

QPushButton* toggleButton(const QString& text, const QIcon& icon = QIcon()) {
    auto* button = new QPushButton(icon, text);
    button->setCheckable(true);
    button->setIconSize(QSize(28, 28));
    button->setStyleSheet(
        "QPushButton { padding: 10px; } "
        "QPushButton:checked { background: #4A5A3F; border: 2px solid #6CB34E; }");
    return button;
}

struct TimeOption {
    const char* label;
    int base;
    int increment;
};

const TimeOption TIME_OPTIONS[] = {
    {QT_TRANSLATE_NOOP("ChessGame", "Bullet — 1 min"), 60, 0},          {QT_TRANSLATE_NOOP("ChessGame", "Blitz — 3 min + 2 s"), 180, 2},
    {QT_TRANSLATE_NOOP("ChessGame", "Blitz — 5 min + 3 s"), 300, 3},    {QT_TRANSLATE_NOOP("ChessGame", "Rapide — 10 min"), 600, 0},
    {QT_TRANSLATE_NOOP("ChessGame", "Rapide — 15 min + 10 s"), 900, 10}, {QT_TRANSLATE_NOOP("ChessGame", "Classique — 30 min"), 1800, 0},
    {QT_TRANSLATE_NOOP("ChessGame", "Sans limite de temps"), 0, 0},
};

QLabel* mutedLabel(const QString& text) {
    auto* label = new QLabel(text);
    label->setObjectName("muted");
    return label;
}

}  // namespace

// Serveur officiel du jeu (Cloudflare Workers, voir server/worker.js).
// Pour un serveur local : ws://localhost:8080 (npm start dans server/).
QString NewGameDialog::defaultServer() {
    return "wss://chessgame-server.ilyas-sahmoudi.workers.dev";
}

NewGameDialog::NewGameDialog(const GameSetup& current, QWidget* parent) : QDialog(parent) {
    setWindowTitle(T("Nouvelle partie"));
    setMinimumWidth(420);

    auto* title = new QLabel(T("Nouvelle partie"));
    title->setObjectName("title");

    // Mode
    modeGroup = new QButtonGroup(this);
    auto* versusAI = toggleButton(T("Contre l'IA"));
    auto* twoPlayers = toggleButton(T("2 joueurs"));
    auto* online = toggleButton(T("En ligne"));
    modeGroup->addButton(versusAI, 0);
    modeGroup->addButton(twoPlayers, 1);
    modeGroup->addButton(online, 2);
    QSettings settings;
    int lastMode = settings.value("newgame/mode", current.mode == GameMode::VersusAI ? 0 : 1).toInt();
    modeGroup->button(std::clamp(lastMode, 0, 2))->setChecked(true);
    auto* modeRow = new QHBoxLayout;
    modeRow->addWidget(versusAI);
    modeRow->addWidget(twoPlayers);
    modeRow->addWidget(online);

    // Couleur
    colorGroup = new QButtonGroup(this);
    auto* white = toggleButton(T("Blancs"), QIcon(PieceSet::pixmap(Piece(PieceType::King, PieceColor::White), 56)));
    auto* random = toggleButton(T("Au hasard"));
    auto* black = toggleButton(T("Noirs"), QIcon(PieceSet::pixmap(Piece(PieceType::King, PieceColor::Black), 56)));
    colorGroup->addButton(white, 0);
    colorGroup->addButton(random, 1);
    colorGroup->addButton(black, 2);
    (current.humanColor == PieceColor::White ? white : black)->setChecked(true);
    auto* colorRow = new QHBoxLayout;
    colorRow->addWidget(white);
    colorRow->addWidget(random);
    colorRow->addWidget(black);

    levelBox = new QComboBox;
    levelBox->addItems({T("Facile"), T("Moyen"), T("Difficile"), T("Expert")});
    levelBox->setCurrentIndex(current.aiLevel);

    colorOptions = new QWidget;
    auto* colorLayout = new QVBoxLayout(colorOptions);
    colorLayout->setContentsMargins(0, 0, 0, 0);
    colorLayout->addWidget(mutedLabel(T("Votre couleur")));
    colorLayout->addLayout(colorRow);

    aiOptions = new QWidget;
    auto* aiLayout = new QVBoxLayout(aiOptions);
    aiLayout->setContentsMargins(0, 0, 0, 0);
    aiLayout->addWidget(mutedLabel(T("Niveau de l'IA")));
    aiLayout->addWidget(levelBox);

    // En ligne : créer une partie ou rejoindre celle d'un ami avec son code.
    onlineActionGroup = new QButtonGroup(this);
    auto* createButton = toggleButton(T("Créer une partie"));
    auto* joinButton = toggleButton(T("Rejoindre avec un code"));
    onlineActionGroup->addButton(createButton, 0);
    onlineActionGroup->addButton(joinButton, 1);
    createButton->setChecked(true);
    auto* actionRow = new QHBoxLayout;
    actionRow->addWidget(createButton);
    actionRow->addWidget(joinButton);

    nameEdit = new QLineEdit(settings.value("online/name").toString());
    nameEdit->setPlaceholderText(T("Votre pseudo"));
    nameEdit->setMaxLength(20);
    codeEdit = new QLineEdit;
    codeEdit->setPlaceholderText(T("Code à 6 caractères, ex. K7MP2X"));
    codeEdit->setMaxLength(6);
    codeEdit->setValidator(new QRegularExpressionValidator(QRegularExpression("[A-Za-z0-9]{0,6}"), codeEdit));
    connect(codeEdit, &QLineEdit::textEdited, codeEdit, [this](const QString& t) {
        int pos = codeEdit->cursorPosition();
        codeEdit->setText(t.toUpper());
        codeEdit->setCursorPosition(pos);
    });
    QString savedServer = settings.value("online/server").toString();
    if (savedServer.isEmpty() || savedServer == "ws://localhost:8080") savedServer = defaultServer();
    serverEdit = new QLineEdit(savedServer);
    serverEdit->setPlaceholderText("wss://…");

    codeRow = new QWidget;
    auto* codeLayout = new QVBoxLayout(codeRow);
    codeLayout->setContentsMargins(0, 0, 0, 0);
    codeLayout->addWidget(mutedLabel(T("Code de la partie")));
    codeLayout->addWidget(codeEdit);

    onlineOptions = new QWidget;
    auto* onlineLayout = new QVBoxLayout(onlineOptions);
    onlineLayout->setContentsMargins(0, 0, 0, 0);
    onlineLayout->addLayout(actionRow);
    onlineLayout->addSpacing(6);
    onlineLayout->addWidget(mutedLabel(T("Pseudo")));
    onlineLayout->addWidget(nameEdit);
    onlineLayout->addWidget(codeRow);
    onlineLayout->addWidget(mutedLabel(T("Serveur")));
    onlineLayout->addWidget(serverEdit);
    connect(onlineActionGroup, &QButtonGroup::idClicked, this, [this]() { updateVisibility(); });

    // Cadence
    timeBox = new QComboBox;
    for (const TimeOption& option : TIME_OPTIONS) {
        timeBox->addItem(T(option.label), QList<QVariant>{option.base, option.increment});
        if (option.base == current.time.baseSeconds && option.increment == current.time.incrementSeconds)
            timeBox->setCurrentIndex(timeBox->count() - 1);
    }

    auto* start = new QPushButton(T("Jouer"));
    startButton = start;
    start->setObjectName("primary");
    start->setDefault(true);
    auto* cancel = new QPushButton(T("Annuler"));
    connect(start, &QPushButton::clicked, this, &QDialog::accept);
    connect(cancel, &QPushButton::clicked, this, &QDialog::reject);
    auto* buttons = new QHBoxLayout;
    buttons->addWidget(cancel);
    buttons->addWidget(start, 2);

    auto* modeLabel = mutedLabel(T("Mode de jeu"));
    timeOptions = new QWidget;
    auto* timeLayout = new QVBoxLayout(timeOptions);
    timeLayout->setContentsMargins(0, 0, 0, 0);
    timeLayout->addWidget(mutedLabel(T("Cadence")));
    timeLayout->addWidget(timeBox);

    auto* layout = new QVBoxLayout(this);
    layout->setContentsMargins(24, 20, 24, 20);
    layout->setSpacing(8);
    layout->addWidget(title);
    layout->addSpacing(8);
    layout->addWidget(modeLabel);
    layout->addLayout(modeRow);
    layout->addSpacing(6);
    layout->addWidget(onlineOptions);
    layout->addWidget(colorOptions);
    layout->addWidget(aiOptions);
    layout->addSpacing(6);
    layout->addWidget(timeOptions);
    layout->addSpacing(14);
    layout->addLayout(buttons);

    connect(modeGroup, &QButtonGroup::idClicked, this, [this]() { updateVisibility(); });
    updateVisibility();
}

void NewGameDialog::updateVisibility() {
    int mode = modeGroup->checkedId();
    bool online = mode == 2;
    bool joining = online && onlineActionGroup->checkedId() == 1;
    aiOptions->setVisible(mode == 0);
    colorOptions->setVisible(mode == 0 || (online && !joining));
    onlineOptions->setVisible(online);
    codeRow->setVisible(joining);
    timeOptions->setVisible(!joining);
    startButton->setText(!online ? T("Jouer") : joining ? T("Rejoindre") : T("Créer la partie"));
    adjustSize();
}

void NewGameDialog::accept() {
    QSettings settings;
    settings.setValue("newgame/mode", modeGroup->checkedId());
    if (isOnline()) {
        OnlineRequest r = onlineRequest();
        if (r.name.isEmpty()) {
            QMessageBox::warning(this, T("En ligne"), T("Choisissez un pseudo."));
            nameEdit->setFocus();
            return;
        }
        if (!r.create && r.code.size() != 6) {
            QMessageBox::warning(this, T("En ligne"), T("Le code de la partie a 6 caractères."));
            codeEdit->setFocus();
            return;
        }
        if (!r.server.startsWith("ws://") && !r.server.startsWith("wss://")) {
            QMessageBox::warning(this, T("En ligne"), T("L'adresse du serveur doit commencer par wss:// ou ws://."));
            serverEdit->setFocus();
            return;
        }
        settings.setValue("online/name", r.name);
        settings.setValue("online/server", r.server);
    }
    QDialog::accept();
}

bool NewGameDialog::isOnline() const {
    return modeGroup->checkedId() == 2;
}

OnlineRequest NewGameDialog::onlineRequest() const {
    OnlineRequest r;
    r.create = onlineActionGroup->checkedId() == 0;
    r.name = nameEdit->text().trimmed();
    r.code = codeEdit->text().trimmed().toUpper();
    r.server = serverEdit->text().trimmed();
    int color = colorGroup->checkedId();
    r.color = color == 0 ? "w" : color == 2 ? "b" : "random";
    return r;
}

GameSetup NewGameDialog::setup() const {
    GameSetup s;
    int mode = modeGroup->checkedId();
    s.mode = mode == 1 ? GameMode::TwoPlayers : mode == 2 ? GameMode::Online : GameMode::VersusAI;
    int color = colorGroup->checkedId();
    if (color == 1) color = QRandomGenerator::global()->bounded(2) == 0 ? 0 : 2;
    s.humanColor = color == 2 ? PieceColor::Black : PieceColor::White;
    s.aiLevel = levelBox->currentIndex();
    QList<QVariant> time = timeBox->currentData().toList();
    s.time.baseSeconds = time.value(0).toInt();
    s.time.incrementSeconds = time.value(1).toInt();
    return s;
}
