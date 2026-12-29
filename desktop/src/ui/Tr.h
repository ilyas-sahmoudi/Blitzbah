#ifndef TR_H
#define TR_H

#include <QCoreApplication>
#include <QString>

// Traduction d'un texte de l'interface. Le texte source est en français ; les autres
// langues sont dans translations/*.ts (compilés en .qm et intégrés à l'exécutable).
inline QString T(const char* text) {
    return QCoreApplication::translate("ChessGame", text);
}

#endif
