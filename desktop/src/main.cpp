#include <QApplication>
#include <QIcon>
#include <QSettings>
#include <QTranslator>

#include "ui/MainWindow.h"
#include "ui/Theme.h"

int main(int argc, char* argv[]) {
    QApplication app(argc, argv);
    app.setApplicationName("Jeu d'échecs");
    app.setOrganizationName("Ilyas Sahmoudi");
    app.setWindowIcon(QIcon(":/icons/app.png"));
    app.setStyle("Fusion");

    // Langue choisie par le joueur (français par défaut). L'arabe s'écrit de droite à gauche.
    QString lang = QSettings().value("ui/lang", "fr").toString();
    QTranslator translator;
    if (translator.load(":/i18n/chessgame_" + lang + ".qm")) app.installTranslator(&translator);
    if (lang == "ar") app.setLayoutDirection(Qt::RightToLeft);
    app.setStyleSheet(Theme::styleSheet());

    MainWindow window;
    window.show();
    return app.exec();
}
