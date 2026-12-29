#ifndef LANGUAGES_H
#define LANGUAGES_H

#include <QList>
#include <QString>

// Langues de l'interface. Le code sert au nom du fichier translations/chessgame_<code>.ts.
struct Language {
    QString code;
    QString name;   // nom dans la langue elle-même
};

inline QList<Language> languages() {
    return {
        {"fr", "Français"}, {"en", "English"},   {"ar", "العربية"},  {"ary", "Darija"},
        {"es", "Español"},  {"de", "Deutsch"},   {"nl", "Nederlands"}, {"ru", "Русский"},
        {"zh", "中文"},      {"ja", "日本語"},     {"ko", "한국어"},
    };
}

#endif
