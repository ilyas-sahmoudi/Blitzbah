#include "Theme.h"

#include <QCoreApplication>

namespace Theme {

// Noms des plateaux, pour la traduction (voir Theme.h).
[[maybe_unused]] static const char* BOARD_NAMES[] = {
    QT_TRANSLATE_NOOP("ChessGame", "Bois"),    QT_TRANSLATE_NOOP("ChessGame", "Vert"),
    QT_TRANSLATE_NOOP("ChessGame", "Bleu"),    QT_TRANSLATE_NOOP("ChessGame", "Ardoise"),
    QT_TRANSLATE_NOOP("ChessGame", "Nuit"),
};

QString styleSheet() {
    return QStringLiteral(R"(
QWidget {
    background: #1E1F24;
    color: #E8E9EC;
    font-size: 14px;
}
QLabel { background: transparent; }
QLabel#muted { color: #9A9EA8; }
QLabel#title { font-size: 18px; font-weight: 600; }

QFrame#card, QWidget#card {
    background: #2A2C33;
    border-radius: 10px;
}

QPushButton {
    background: #353841;
    border: none;
    border-radius: 8px;
    padding: 9px 14px;
}
QPushButton:hover { background: #41444F; }
QPushButton:pressed { background: #2E3038; }
QPushButton:disabled { color: #6A6E78; background: #2C2E35; }
QPushButton#primary {
    background: #6CB34E;
    color: #FFFFFF;
    font-weight: 600;
    font-size: 15px;
    padding: 12px;
}
QPushButton#primary:hover { background: #7CC45D; }
QPushButton#nav { padding: 8px 0; font-size: 16px; }

QComboBox {
    background: #353841;
    border: none;
    border-radius: 8px;
    padding: 7px 10px;
}
QComboBox QAbstractItemView {
    background: #2A2C33;
    selection-background-color: #6CB34E;
    border: 1px solid #41444F;
}

QTableWidget {
    background: #2A2C33;
    border: none;
    border-radius: 10px;
    gridline-color: transparent;
    selection-background-color: #4A5A3F;
    selection-color: #FFFFFF;
}
QTableWidget::item { padding: 4px; }
QHeaderView::section { background: #2A2C33; border: none; }

QScrollBar:vertical { background: #2A2C33; width: 8px; margin: 0; }
QScrollBar::handle:vertical { background: #4A4D57; border-radius: 4px; min-height: 30px; }
QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height: 0; }

QMenu { background: #2A2C33; border: 1px solid #41444F; padding: 4px; }
QMenu::item { padding: 6px 18px; border-radius: 6px; }
QMenu::item:selected { background: #41444F; }

QDialog { background: #1E1F24; }
QRadioButton { background: transparent; spacing: 8px; }
QTextBrowser#chat {
    background: #2A2C33;
    border: none;
    border-radius: 10px;
    padding: 6px;
}
QLineEdit {
    background: #353841;
    border: 1px solid #41444F;
    border-radius: 8px;
    padding: 7px 10px;
}
QLineEdit:focus { border: 1px solid #6CB34E; }
QPushButton#reaction { padding: 5px 0; font-size: 16px; }
QLabel#toast {
    background: rgba(20, 22, 28, 220);
    border: 1px solid #4FC3F7;
    border-radius: 14px;
    padding: 10px 18px;
    font-size: 22px;
    font-weight: 600;
}
QToolTip { background: #2A2C33; color: #E8E9EC; border: 1px solid #41444F; }
)");
}

}  // namespace Theme
