#include "Pages.h"
#include "Tr.h"

#include <QGraphicsDropShadowEffect>
#include <QGridLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QMenu>
#include <QSettings>
#include <QTimer>
#include <QVBoxLayout>

#include "Languages.h"
#include "Profile.h"
#include "SoundManager.h"

namespace {

QLabel* label(const QString& text, const QString& style, QWidget* parent = nullptr) {
    auto* l = new QLabel(text, parent);
    l->setStyleSheet("background: transparent; " + style);
    l->setAttribute(Qt::WA_TransparentForMouseEvents);
    return l;
}

}  // namespace

// =====================================================
// BARRE DU HAUT
// =====================================================

TopBar::TopBar(Profile* playerProfile, SoundManager* sounds, QWidget* parent)
    : QWidget(parent), profile(playerProfile) {
    setObjectName("topbar");
    setAttribute(Qt::WA_StyledBackground, true);
    setFixedHeight(58);
    setStyleSheet(R"(
        QWidget#topbar { background: #16171B; border-bottom: 1px solid #2A2C33; }
        QPushButton#topButton { background: #2A2C33; border-radius: 17px; padding: 7px 14px; font-weight: 600; }
        QPushButton#topButton:hover { background: #353841; }
        QPushButton#toggle { background: #2A2C33; border-radius: 17px; padding: 6px 0; font-size: 15px; }
        QPushButton#toggle:checked { background: #2F3B2A; border: 1px solid #6CB34E; }
    )");

    auto* logo = new QLabel;
    logo->setPixmap(QPixmap(":/icons/app.png").scaled(34, 34, Qt::KeepAspectRatio, Qt::SmoothTransformation));
    logo->setStyleSheet("background: transparent;");
    auto* title = label("ChessGame", "font-size: 18px; font-weight: 700; letter-spacing: 0.5px;");

    backButton = new QPushButton(T("←  Accueil"));
    backButton->setObjectName("topButton");
    backButton->setCursor(Qt::PointingHandCursor);
    connect(backButton, &QPushButton::clicked, this, &TopBar::homeRequested);

    auto toggle = [this](const QString& icon, const QString& tip) {
        auto* b = new QPushButton(icon);
        b->setObjectName("toggle");
        b->setCheckable(true);
        b->setFixedWidth(44);
        b->setToolTip(tip);
        b->setCursor(Qt::PointingHandCursor);
        return b;
    };
    auto* soundButton = toggle(sounds->isMuted() ? "🔇" : "🔊", T("Bruitages : activer / couper"));
    soundButton->setChecked(!sounds->isMuted());
    connect(soundButton, &QPushButton::toggled, this, [sounds, soundButton](bool on) {
        sounds->setMuted(!on);
        soundButton->setText(on ? "🔊" : "🔇");
        QSettings().setValue("audio/muted", !on);
    });
    auto* musicButton = toggle("🎵", T("Musique d'ambiance : activer / couper"));
    musicButton->setChecked(sounds->isMusicOn());
    connect(musicButton, &QPushButton::toggled, this, [sounds](bool on) {
        sounds->setMusicOn(on);
        QSettings().setValue("audio/music", on);
    });

    giftButton = new QPushButton;
    giftButton->setObjectName("topButton");
    giftButton->setCursor(Qt::PointingHandCursor);
    giftButton->setToolTip(T("Cadeaux quotidiens"));
    connect(giftButton, &QPushButton::clicked, this, &TopBar::giftRequested);

    coinsLabel = new QLabel;
    coinsLabel->setStyleSheet("background: #2A2C33; border-radius: 17px; padding: 5px 16px; "
                              "font-size: 15px; font-weight: 700; color: #F5C542;");
    coinsLabel->setToolTip(T("Vos jetons : gagnez-en en jouant et avec les cadeaux"));

    // Choix de la langue
    auto* langButton = new QPushButton;
    langButton->setObjectName("topButton");
    langButton->setCursor(Qt::PointingHandCursor);
    langButton->setToolTip(T("Langue"));
    auto* langMenu = new QMenu(langButton);
    QString current = QSettings().value("ui/lang", "fr").toString();
    for (const Language& language : languages()) {
        QAction* action = langMenu->addAction(language.name);
        action->setCheckable(true);
        action->setChecked(language.code == current);
        if (language.code == current) langButton->setText("🌐  " + language.name);
        const QString code = language.code;
        connect(action, &QAction::triggered, this, [this, code]() { emit languageRequested(code); });
    }
    langButton->setMenu(langMenu);

    playerButton = new QPushButton;
    playerButton->setObjectName("topButton");
    playerButton->setCursor(Qt::PointingHandCursor);
    playerButton->setToolTip(T("Changer de pseudo"));
    connect(playerButton, &QPushButton::clicked, this, &TopBar::renameRequested);

    auto* layout = new QHBoxLayout(this);
    layout->setContentsMargins(16, 0, 16, 0);
    layout->setSpacing(10);
    layout->addWidget(logo);
    layout->addWidget(title);
    layout->addSpacing(14);
    layout->addWidget(backButton);
    layout->addStretch(1);
    layout->addWidget(soundButton);
    layout->addWidget(musicButton);
    layout->addSpacing(6);
    layout->addWidget(langButton);
    layout->addWidget(giftButton);
    layout->addWidget(coinsLabel);
    layout->addWidget(playerButton);

    showCoins(profile->coins(), 0);
    playerButton->setText("👤  " + profile->name());
    refreshGift();
    connect(profile, &Profile::coinsChanged, this, &TopBar::showCoins);
    connect(profile, &Profile::nameChanged, this, [this](const QString& name) {
        playerButton->setText("👤  " + name);
    });
    connect(profile, &Profile::dailyChanged, this, &TopBar::refreshGift);
}

void TopBar::setBackVisible(bool visible) {
    backButton->setVisible(visible);
}

void TopBar::refreshGift() {
    bool ready = profile->canClaimDaily();
    giftButton->setText(ready ? T("🎁  Cadeau !") : "🎁");
    giftButton->setStyleSheet(ready ? "QPushButton { background: #6B4F12; border: 1px solid #F5C542; }" : "");
}

void TopBar::showCoins(int coins, int delta) {
    coinsLabel->setText(QString("🪙  %1").arg(coins));
    if (delta > 0) {
        // Petit éclat doré quand on gagne des jetons.
        coinsLabel->setStyleSheet(coinsLabel->styleSheet().replace("background: #2A2C33", "background: #5A4A16"));
        QTimer::singleShot(900, coinsLabel, [this]() {
            coinsLabel->setStyleSheet(coinsLabel->styleSheet().replace("background: #5A4A16", "background: #2A2C33"));
        });
    }
}

// =====================================================
// CARTES ET PAGE D'ACCUEIL
// =====================================================

HomeCard::HomeCard(const QString& icon, const QString& title, const QString& subtitle, const QString& gradient,
                   QWidget* parent)
    : QPushButton(parent) {
    setObjectName("homeCard");
    setCursor(Qt::PointingHandCursor);
    setMinimumSize(250, 170);
    setSizePolicy(QSizePolicy::Expanding, QSizePolicy::Expanding);
    setStyleSheet(QString(R"(
        QPushButton#homeCard { background: %1; border-radius: 18px; border: 1px solid rgba(255,255,255,30); }
        QPushButton#homeCard:hover { border: 2px solid rgba(255,255,255,140); }
        QPushButton#homeCard:disabled { background: #2A2C33; }
    )").arg(gradient));
    auto* shadow = new QGraphicsDropShadowEffect(this);
    shadow->setBlurRadius(28);
    shadow->setOffset(0, 8);
    shadow->setColor(QColor(0, 0, 0, 150));
    setGraphicsEffect(shadow);

    auto* layout = new QVBoxLayout(this);
    layout->setContentsMargins(22, 18, 22, 18);
    layout->setSpacing(4);
    badge = label("", "background: #E0564B; color: white; border-radius: 10px; padding: 3px 10px; "
                      "font-size: 12px; font-weight: 700;");
    badge->hide();
    auto* top = new QHBoxLayout;
    top->addWidget(label(icon, "font-size: 46px;"));
    top->addStretch(1);
    top->addWidget(badge, 0, Qt::AlignTop);
    layout->addLayout(top);
    layout->addStretch(1);
    layout->addWidget(label(title, "font-size: 22px; font-weight: 700; color: white;"));
    subtitleLabel = label(subtitle, "font-size: 14px; color: rgba(255,255,255,200);");
    subtitleLabel->setWordWrap(true);
    layout->addWidget(subtitleLabel);
}

void HomeCard::setSubtitle(const QString& text) {
    subtitleLabel->setText(text);
}

void HomeCard::setBadge(const QString& text) {
    badge->setText(text);
    badge->setVisible(!text.isEmpty());
}

HomePage::HomePage(Profile* playerProfile, QWidget* parent) : QWidget(parent), profile(playerProfile) {
    hello = label("", "font-size: 30px; font-weight: 700;");
    auto* sub = label(T("Choisissez un mode de jeu. Chaque victoire rapporte des jetons 🪙"),
                      "font-size: 15px; color: #9A9EA8;");

    auto* ai = new HomeCard("🤖", T("Contre l'IA"), T("4 niveaux, de Facile à Expert · jusqu'à 100 🪙 par victoire"),
                            "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #3E8E41, stop:1 #1F5130)");
    auto* onlineCard = new HomeCard("🌐", T("En ligne"), T("Défiez un ami avec un code · discussion et revanche"),
                                    "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #1E88C8, stop:1 #123E6B)");
    auto* two = new HomeCard("👥", T("À deux"), T("Sur le même ordinateur, chacun son tour"),
                             "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #8E5BD0, stop:1 #46286F)");
    auto* puzzles = new HomeCard("🧩", T("Puzzles"), T("Trouvez le meilleur coup"),
                                 "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #D9822B, stop:1 #7A3E12)");
    auto* shop = new HomeCard("🛒", T("Boutique"), T("Plateaux, pièces, tables et avatars"),
                              "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #C2417B, stop:1 #5E1D3E)");
    giftCard = new HomeCard("🎁", T("Cadeaux"), "",
                            "qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #C9A227, stop:1 #6B5310)");
    puzzles->setBadge(T("Bientôt"));
    shop->setBadge(T("Bientôt"));

    connect(ai, &QPushButton::clicked, this, &HomePage::playAI);
    connect(onlineCard, &QPushButton::clicked, this, &HomePage::playOnline);
    connect(two, &QPushButton::clicked, this, &HomePage::playTwoPlayers);
    connect(giftCard, &QPushButton::clicked, this, &HomePage::openGifts);

    auto* grid = new QGridLayout;
    grid->setSpacing(22);
    grid->addWidget(ai, 0, 0);
    grid->addWidget(onlineCard, 0, 1);
    grid->addWidget(two, 0, 2);
    grid->addWidget(puzzles, 1, 0);
    grid->addWidget(shop, 1, 1);
    grid->addWidget(giftCard, 1, 2);

    auto* column = new QVBoxLayout;
    column->addStretch(1);
    column->addWidget(hello);
    column->addWidget(sub);
    column->addSpacing(22);
    column->addLayout(grid, 6);
    column->addStretch(1);

    auto* layout = new QHBoxLayout(this);
    layout->setContentsMargins(40, 20, 40, 30);
    layout->addStretch(1);
    layout->addLayout(column, 10);
    layout->addStretch(1);

    refresh();
    connect(profile, &Profile::nameChanged, this, &HomePage::refresh);
    connect(profile, &Profile::dailyChanged, this, &HomePage::refresh);
}

void HomePage::refresh() {
    hello->setText(T("Bonjour, %1 👋").arg(profile->name().toHtmlEscaped()));
    int day = profile->dailyDay();
    if (profile->canClaimDaily()) {
        giftCard->setSubtitle(T("Jour %1 sur 7 : %2 🪙 vous attendent").arg(day).arg(Profile::dailyReward(day)));
        giftCard->setBadge(T("À récupérer"));
    } else {
        giftCard->setSubtitle(T("Jour %1 sur 7 récupéré. Revenez demain !").arg(day));
        giftCard->setBadge("");
    }
}

// =====================================================
// CADEAUX QUOTIDIENS
// =====================================================

DailyRewardDialog::DailyRewardDialog(Profile* playerProfile, SoundManager* soundManager, QWidget* parent)
    : QDialog(parent), profile(playerProfile), sounds(soundManager) {
    setWindowTitle(T("Cadeaux quotidiens"));
    setMinimumWidth(760);

    auto* title = label(T("🎁  Cadeaux quotidiens"), "font-size: 24px; font-weight: 700;");
    auto* text = label(T("Ouvrez le jeu chaque jour pour avancer dans la semaine. Le 7e jour donne le plus gros cadeau. "
                         "Si vous sautez un jour, on recommence au jour 1."),
                       "color: #9A9EA8;");
    text->setWordWrap(true);

    auto* row = new QHBoxLayout;
    row->setSpacing(10);
    for (int day = 1; day <= 7; day++) {
        auto* tile = new QWidget;
        tile->setObjectName("tile");
        tile->setAttribute(Qt::WA_StyledBackground, true);
        tile->setMinimumSize(92, 120);
        auto* v = new QVBoxLayout(tile);
        v->setSpacing(2);
        auto* dayLabel = label(T("Jour %1").arg(day), "font-weight: 600; color: #9A9EA8;");
        dayLabel->setObjectName("day");
        auto* icon = label(day == 7 ? "💰" : "🪙", day == 7 ? "font-size: 34px;" : "font-size: 28px;");
        icon->setObjectName("icon");
        auto* amount = label(QString::number(Profile::dailyReward(day)), "font-size: 18px; font-weight: 700;");
        for (QLabel* l : {dayLabel, icon, amount}) {
            l->setAlignment(Qt::AlignCenter);
            v->addWidget(l);
        }
        row->addWidget(tile);
        tiles << tile;
    }

    claimButton = new QPushButton;
    claimButton->setObjectName("primary");
    claimButton->setCursor(Qt::PointingHandCursor);
    connect(claimButton, &QPushButton::clicked, this, [this]() {
        int won = profile->claimDaily();
        if (won > 0) {
            sounds->play(SoundManager::Sound::Message);
            claimButton->setText(T("+%1 🪙  récupérés !").arg(won));
            claimButton->setEnabled(false);
            refresh();
            claimButton->setText(T("+%1 🪙  récupérés !").arg(won));
        }
    });
    auto* close = new QPushButton(T("Fermer"));
    connect(close, &QPushButton::clicked, this, &QDialog::accept);
    auto* buttons = new QHBoxLayout;
    buttons->addStretch(1);
    buttons->addWidget(close);
    buttons->addWidget(claimButton);

    auto* layout = new QVBoxLayout(this);
    layout->setContentsMargins(24, 20, 24, 20);
    layout->setSpacing(12);
    layout->addWidget(title);
    layout->addWidget(text);
    layout->addSpacing(6);
    layout->addLayout(row);
    layout->addSpacing(6);
    layout->addLayout(buttons);
    refresh();
}

void DailyRewardDialog::refresh() {
    int today = profile->dailyDay();
    bool ready = profile->canClaimDaily();
    for (int i = 0; i < tiles.size(); i++) {
        int day = i + 1;
        bool taken = day < today || (day == today && !ready);
        bool current = day == today && ready;
        QString style;
        if (current) style = "background: #5A4A16; border: 2px solid #F5C542; border-radius: 12px;";
        else if (taken) style = "background: #23352A; border: 1px solid #6CB34E; border-radius: 12px;";
        else style = "background: #2A2C33; border-radius: 12px;";
        tiles[i]->setStyleSheet("QWidget#tile {" + style + "}");
        tiles[i]->findChild<QLabel*>("day")->setText(taken ? T("Jour %1 ✓").arg(day)
                                                           : T("Jour %1").arg(day));
    }
    claimButton->setEnabled(ready);
    claimButton->setText(ready ? T("Récupérer %1 🪙").arg(Profile::dailyReward(today))
                               : T("Déjà récupéré aujourd'hui"));
}
