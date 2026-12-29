#include "Profile.h"

#include <QSettings>

namespace {

const int DAILY_REWARDS[7] = {20, 30, 40, 50, 75, 100, 200};
const int START_COINS = 100;   // de quoi découvrir la boutique dès le début

}  // namespace

Profile::Profile(QObject* parent) : QObject(parent) {
    QSettings settings;
    playerName = settings.value("profile/name", "Joueur").toString();
    coinCount = settings.value("profile/coins", START_COINS).toInt();
    lastClaim = settings.value("profile/lastClaim").toDate();
    streak = settings.value("profile/streak", 0).toInt();
}

void Profile::save() const {
    QSettings settings;
    settings.setValue("profile/name", playerName);
    settings.setValue("profile/coins", coinCount);
    settings.setValue("profile/lastClaim", lastClaim);
    settings.setValue("profile/streak", streak);
}

void Profile::setName(const QString& name) {
    QString clean = name.simplified().left(20);
    if (clean.isEmpty() || clean == playerName) return;
    playerName = clean;
    save();
    emit nameChanged(playerName);
}

void Profile::addCoins(int amount) {
    if (amount <= 0) return;
    coinCount += amount;
    save();
    emit coinsChanged(coinCount, amount);
}

bool Profile::spendCoins(int amount) {
    if (amount <= 0 || amount > coinCount) return false;
    coinCount -= amount;
    save();
    emit coinsChanged(coinCount, -amount);
    return true;
}

int Profile::dailyReward(int day) {
    return DAILY_REWARDS[qBound(1, day, 7) - 1];
}

int Profile::dailyDay() const {
    QDate today = QDate::currentDate();
    if (lastClaim.isValid() && lastClaim == today) return qMax(1, streak);   // déjà pris aujourd'hui
    // La série continue seulement si le dernier cadeau date d'hier.
    bool continues = lastClaim.isValid() && lastClaim.daysTo(today) == 1;
    if (!continues || streak >= 7) return 1;
    return streak + 1;
}

bool Profile::canClaimDaily() const {
    return !(lastClaim.isValid() && lastClaim == QDate::currentDate());
}

int Profile::claimDaily() {
    if (!canClaimDaily()) return 0;
    int day = dailyDay();
    int reward = dailyReward(day);
    streak = day;
    lastClaim = QDate::currentDate();
    coinCount += reward;
    save();
    emit coinsChanged(coinCount, reward);
    emit dailyChanged();
    return reward;
}

int Profile::aiReward(int level, bool won, bool draw) {
    static const int WIN[4] = {10, 25, 50, 100};   // Facile, Moyen, Difficile, Expert
    int full = WIN[qBound(0, level, 3)];
    if (won) return full;
    if (draw) return full / 3;
    return 0;
}

int Profile::onlineReward(bool won, bool draw) {
    if (won) return 30;
    if (draw) return 10;
    return 5;   // on gagne quelque chose même en perdant : merci d'avoir joué
}
