#ifndef PAGES_H
#define PAGES_H

#include <QDialog>
#include <QPushButton>
#include <QWidget>

class Profile;
class QLabel;
class SoundManager;

// Barre du haut, visible sur toutes les pages : retour à l'accueil, cadeaux, jetons, joueur.
class TopBar : public QWidget {
    Q_OBJECT
public:
    TopBar(Profile* profile, SoundManager* sounds, QWidget* parent = nullptr);
    void setBackVisible(bool visible);
    void refreshGift();

signals:
    void homeRequested();
    void giftRequested();
    void renameRequested();
    void languageRequested(const QString& code);

private:
    Profile* profile;
    QPushButton* backButton;
    QPushButton* giftButton;
    QLabel* coinsLabel;
    QPushButton* playerButton;
    void showCoins(int coins, int delta);
};

// Grande carte cliquable de l'accueil : icône, titre et petite description.
class HomeCard : public QPushButton {
    Q_OBJECT
public:
    HomeCard(const QString& icon, const QString& title, const QString& subtitle, const QString& gradient,
             QWidget* parent = nullptr);
    void setSubtitle(const QString& text);
    void setBadge(const QString& text);   // vide = pas de badge

private:
    QLabel* subtitleLabel;
    QLabel* badge;
};

// Page d'accueil : un mode de jeu par carte.
class HomePage : public QWidget {
    Q_OBJECT
public:
    explicit HomePage(Profile* profile, QWidget* parent = nullptr);
    void refresh();

signals:
    void playAI();
    void playOnline();
    void playTwoPlayers();
    void openGifts();

private:
    Profile* profile;
    QLabel* hello;
    HomeCard* giftCard;
};

// Fenêtre des cadeaux quotidiens : 7 jours, le jour du jour se récupère d'un clic.
class DailyRewardDialog : public QDialog {
    Q_OBJECT
public:
    DailyRewardDialog(Profile* profile, SoundManager* sounds, QWidget* parent = nullptr);

private:
    Profile* profile;
    SoundManager* sounds;
    QPushButton* claimButton;
    QList<QWidget*> tiles;
    void refresh();
};

#endif
