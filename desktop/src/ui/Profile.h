#ifndef PROFILE_H
#define PROFILE_H

#include <QDate>
#include <QObject>
#include <QString>

// Profil du joueur, gardé sur l'ordinateur : pseudo, jetons et cadeaux quotidiens.
// Les jetons se gagnent en jouant ; ils servent dans la boutique (plateaux, pièces…).
// Note : tout est stocké en local. Un achat avec de l'argent réel demanderait des comptes
// et un serveur qui garde les achats (voir le README).
class Profile : public QObject {
    Q_OBJECT
public:
    explicit Profile(QObject* parent = nullptr);

    QString name() const { return playerName; }
    void setName(const QString& name);

    int coins() const { return coinCount; }
    void addCoins(int amount);
    bool spendCoins(int amount);

    // ----- Cadeaux quotidiens : 7 jours de suite, le 7e est le plus gros. -----
    static int dailyReward(int day);          // day : 1 à 7
    int dailyDay() const;                     // jour proposé aujourd'hui (1 à 7)
    bool canClaimDaily() const;               // pas encore récupéré aujourd'hui
    int claimDaily();                         // renvoie les jetons gagnés (0 si déjà pris)

    // Jetons gagnés à la fin d'une partie contre l'IA ou en ligne.
    static int aiReward(int level, bool won, bool draw);
    static int onlineReward(bool won, bool draw);

signals:
    void coinsChanged(int coins, int delta);
    void nameChanged(const QString& name);
    void dailyChanged();

private:
    QString playerName;
    int coinCount = 0;
    QDate lastClaim;
    int streak = 0;   // nombre de jours de suite déjà récupérés (0 à 7)

    void save() const;
};

#endif
