#ifndef THEME_H
#define THEME_H

#include <QColor>
#include <QString>
#include <QStringList>

// Couleurs de l'application (thème sombre) et des plateaux.
namespace Theme {

const QColor Background(0x1E, 0x1F, 0x24);
const QColor Panel(0x2A, 0x2C, 0x33);
const QColor PanelLight(0x35, 0x38, 0x41);
const QColor Text(0xE8, 0xE9, 0xEC);
const QColor TextMuted(0x9A, 0x9E, 0xA8);
const QColor Accent(0x6C, 0xB3, 0x4E);       // vert : bouton principal, pendule active
const QColor Danger(0xE0, 0x56, 0x4B);       // rouge : peu de temps, échec

struct BoardColors {
    QString name;
    QColor light;
    QColor dark;
    QString table;   // texture de la table autour du plateau (resources/tables)
    QColor frame;    // cadre du plateau
};

// Plateaux proposés dans les réglages.
inline QList<BoardColors> boardThemes() {
    return {
        {"Bois", QColor(240, 217, 181), QColor(181, 136, 99), "bois", QColor(96, 58, 32)},
        {"Vert", QColor(235, 236, 208), QColor(119, 149, 86), "feutre", QColor(78, 52, 30)},
        {"Bleu", QColor(222, 227, 230), QColor(140, 162, 173), "ardoise", QColor(62, 74, 90)},
        {"Ardoise", QColor(200, 204, 214), QColor(98, 108, 128), "ardoise", QColor(46, 50, 60)},
        {"Nuit", QColor(196, 214, 228), QColor(52, 86, 122), "nuit", QColor(22, 40, 66)},
    };
}

// Feuille de style Qt (équivalent du CSS) pour toute l'application.
QString styleSheet();

}  // namespace Theme

#endif
