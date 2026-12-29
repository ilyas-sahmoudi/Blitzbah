import QtQuick
import QtQuick3D

// Une forme de la scène qu'on peut cliquer : elle sait à quelle case elle appartient.
Model {
    property int sqRow: -1
    property int sqCol: -1
    pickable: true
}
