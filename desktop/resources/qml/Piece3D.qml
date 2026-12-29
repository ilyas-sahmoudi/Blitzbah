import QtQuick
import QtQuick3D

// Une pièce en 3D, construite avec des formes simples (cylindres, sphères, cônes, cubes).
// Elle glisse vers sa nouvelle case quand elle bouge, et disparaît quand elle est prise.
Node {
    id: piece
    property string kind: "P"
    property bool white: true
    property int boardRow: 0
    property int boardCol: 0
    property bool alive: true

    position: Qt.vector3d((boardCol - 3.5) * 100, alive ? 0 : -60, (boardRow - 3.5) * 100)
    scale: alive ? Qt.vector3d(1, 1, 1) : Qt.vector3d(0.01, 0.01, 0.01)
    visible: scale.x > 0.02

    Behavior on position { Vector3dAnimation { duration: 280; easing.type: Easing.OutCubic } }
    Behavior on scale { Vector3dAnimation { duration: 250 } }

    PrincipledMaterial {
        id: mat
        baseColor: piece.white ? "#EFE6D6" : "#2B2421"
        roughness: piece.white ? 0.38 : 0.28
        specularAmount: 0.6
    }

    // Pièce réaliste (si les modèles 3D sont installés)
    Loader3D {
        active: chess.realistic
        source: chess.realistic ? chess.assetsUrl + "/" + kind + (white ? "W" : "B") + ".qml" : ""
        onLoaded: {
            item.sqRow = Qt.binding(function() { return piece.boardRow })
            item.sqCol = Qt.binding(function() { return piece.boardCol })
        }
    }

    // Pièce simple, faite de formes géométriques
    Node {
    visible: !chess.realistic
    // Le cavalier regarde vers l'adversaire.
    eulerRotation.y: white ? 0 : 180

    // Socle commun à toutes les pièces
    Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
           y: 6; scale: Qt.vector3d(0.70, 0.12, 0.70) }
    Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
           y: 15; scale: Qt.vector3d(0.60, 0.06, 0.60) }

    Loader3D {
        active: !chess.realistic
        sourceComponent: kind === "P" ? pawn : kind === "R" ? rook : kind === "N" ? knight
                       : kind === "B" ? bishop : kind === "Q" ? queen : king
    }
    }

    Component {
        id: pawn
        Node {
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 18; scale: Qt.vector3d(0.42, 0.40, 0.42) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 48; scale: Qt.vector3d(0.30, 0.05, 0.30) }
            Part { source: "#Sphere"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 62; scale: Qt.vector3d(0.27, 0.27, 0.27) }
        }
    }

    Component {
        id: rook
        Node {
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 45; scale: Qt.vector3d(0.44, 0.58, 0.44) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 79; scale: Qt.vector3d(0.56, 0.12, 0.56) }
            Repeater3D {
                model: 4
                Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                       y: 91
                       x: Math.cos(index * Math.PI / 2) * 19
                       z: Math.sin(index * Math.PI / 2) * 19
                       eulerRotation.y: -index * 90
                       scale: Qt.vector3d(0.14, 0.14, 0.18) }
            }
        }
    }

    Component {
        id: knight
        Node {
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 30; scale: Qt.vector3d(0.46, 0.30, 0.46) }
            // Cou penché vers l'avant
            Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 62; z: -4; eulerRotation.x: -18
                   scale: Qt.vector3d(0.30, 0.48, 0.30) }
            // Tête allongée
            Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 86; z: -18; eulerRotation.x: 28
                   scale: Qt.vector3d(0.26, 0.22, 0.46) }
            // Crinière
            Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 70; z: 14; eulerRotation.x: -18
                   scale: Qt.vector3d(0.10, 0.44, 0.10) }
            // Oreilles
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 98; x: -7; z: -2; scale: Qt.vector3d(0.08, 0.16, 0.08) }
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 98; x: 7; z: -2; scale: Qt.vector3d(0.08, 0.16, 0.08) }
        }
    }

    Component {
        id: bishop
        Node {
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 18; scale: Qt.vector3d(0.44, 0.55, 0.44) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 64; scale: Qt.vector3d(0.36, 0.05, 0.36) }
            Part { source: "#Sphere"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 84; scale: Qt.vector3d(0.30, 0.40, 0.30) }
            Part { source: "#Sphere"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 107; scale: Qt.vector3d(0.10, 0.10, 0.10) }
        }
    }

    Component {
        id: queen
        Node {
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 18; scale: Qt.vector3d(0.50, 0.75, 0.50) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 86; scale: Qt.vector3d(0.40, 0.06, 0.40) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 98; scale: Qt.vector3d(0.32, 0.18, 0.32) }
            Repeater3D {
                model: 8
                Part { source: "#Sphere"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                       y: 109
                       x: Math.cos(index * Math.PI / 4) * 16
                       z: Math.sin(index * Math.PI / 4) * 16
                       scale: Qt.vector3d(0.08, 0.08, 0.08) }
            }
            Part { source: "#Sphere"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 116; scale: Qt.vector3d(0.13, 0.13, 0.13) }
        }
    }

    Component {
        id: king
        Node {
            Part { source: "#Cone"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 18; scale: Qt.vector3d(0.52, 0.85, 0.52) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 96; scale: Qt.vector3d(0.42, 0.06, 0.42) }
            Part { source: "#Cylinder"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 110; scale: Qt.vector3d(0.34, 0.22, 0.34) }
            // Croix
            Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 138; scale: Qt.vector3d(0.07, 0.30, 0.07) }
            Part { source: "#Cube"; sqRow: boardRow; sqCol: boardCol; materials: [mat]
                   y: 141; scale: Qt.vector3d(0.22, 0.07, 0.07) }
        }
    }
}
