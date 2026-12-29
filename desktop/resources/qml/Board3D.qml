import QtQuick
import QtQuick3D
import QtQuick3D.Helpers

// Échiquier en 3D. Clic sur une pièce puis sur une case pour jouer ;
// cliquer-glisser pour tourner autour du plateau, molette pour zoomer.
Item {
    id: root

    function squareColor(r, c, revision) {
        var base = (r + c) % 2 === 0 ? chess.lightColor : chess.darkColor
        var h = chess.highlight(r, c)
        if (h === 1) return Qt.tint(base, "#70FFEB3B")
        if (h === 2) return Qt.tint(base, "#A0FFEB3B")
        if (h === 5) return Qt.tint(base, "#D0E53935")
        if (h === 6) return Qt.tint(base, "#A06CB34E")
        return base
    }

    function overlayColor(h) {
        if (h === 5) return "#E53935"
        if (h === 6) return "#6CB34E"
        return "#FFE14D"
    }

    View3D {
        id: view
        anchors.fill: parent

        environment: SceneEnvironment {
            backgroundMode: SceneEnvironment.Color
            clearColor: "#1E1F24"
            antialiasingMode: SceneEnvironment.MSAA
            antialiasingQuality: SceneEnvironment.High
            aoStrength: 60
            aoDistance: 8
            aoSoftness: 40
            tonemapMode: SceneEnvironment.TonemapModeFilmic
            // Éclairage d'ambiance par un ciel calculé : rend les matériaux réalistes.
            lightProbe: Texture {
                textureData: ProceduralSkyTextureData {
                    skyTopColor: "#8FA6C7"
                    skyHorizonColor: "#C9C4BA"
                    groundBottomColor: "#2A2622"
                    groundHorizonColor: "#5A5148"
                    sunLatitude: 35
                }
            }
            probeExposure: 0.9
        }

        Node {
            id: origin
            eulerRotation: Qt.vector3d(-52, 0, 0)
            PerspectiveCamera {
                id: camera
                position: Qt.vector3d(0, 0, chess.realistic ? 1550 : 1180)
                fieldOfView: 38
                clipNear: 10
                clipFar: 20000
            }
        }

        DirectionalLight {
            eulerRotation: Qt.vector3d(-55, -35, 0)
            brightness: 1.1
            ambientColor: Qt.rgba(0.32, 0.32, 0.34, 1)
            castsShadow: true
            shadowMapQuality: Light.ShadowMapQualityHigh
            shadowFactor: 45
            shadowFilter: 6
        }
        DirectionalLight {
            eulerRotation: Qt.vector3d(-25, 150, 0)
            brightness: 0.35
        }

        // Échiquier réaliste
        Loader3D {
            active: chess.realistic
            source: chess.realistic ? chess.assetsUrl + "/Chessboard.qml" : ""
        }

        // Cadre en bois sous les cases (échiquier simple)
        Model {
            visible: !chess.realistic
            source: "#Cube"
            position: Qt.vector3d(0, -26, 0)
            scale: Qt.vector3d(9.0, 0.42, 9.0)
            receivesShadows: true
            materials: PrincipledMaterial { baseColor: "#3A2A1F"; roughness: 0.55 }
        }

        // Les 64 cases. Avec l'échiquier réaliste, ce sont des calques transparents
        // qui servent aux clics et à colorer les cases (dernier coup, échec...).
        Repeater3D {
            model: 64
            delegate: Part {
                property int r: Math.floor(index / 8)
                property int c: index % 8
                property int h: chess.revision >= 0 ? chess.highlight(r, c) : 0
                sqRow: r
                sqCol: c
                source: "#Cube"
                position: Qt.vector3d((c - 3.5) * 100, chess.realistic ? 27.2 : -5, (r - 3.5) * 100)
                scale: chess.realistic ? Qt.vector3d(1, 0.004, 1) : Qt.vector3d(1, 0.1, 1)
                receivesShadows: true
                castsShadows: !chess.realistic
                materials: PrincipledMaterial {
                    baseColor: chess.realistic ? root.overlayColor(h) : root.squareColor(r, c, chess.revision)
                    roughness: 0.5
                    alphaMode: chess.realistic ? PrincipledMaterial.Blend : PrincipledMaterial.Opaque
                    opacity: chess.realistic ? (h === 1 || h === 2 || h === 5 || h === 6 ? 0.6 : 0.0) : 1.0
                }
            }
        }

        // Cases où la pièce choisie peut aller
        Repeater3D {
            model: 64
            delegate: Model {
                property int r: Math.floor(index / 8)
                property int c: index % 8
                property int h: chess.revision >= 0 ? chess.highlight(r, c) : 0
                visible: h === 3 || h === 4
                source: "#Cylinder"
                position: Qt.vector3d((c - 3.5) * 100, chess.realistic ? 28.6 : 1, (r - 3.5) * 100)
                scale: h === 4 ? Qt.vector3d(0.92, 0.02, 0.92) : Qt.vector3d(0.28, 0.02, 0.28)
                materials: PrincipledMaterial {
                    baseColor: "#6CB34E"
                    opacity: h === 4 ? 0.55 : 0.85
                    alphaMode: PrincipledMaterial.Blend
                }
            }
        }

        // Les pièces
        Repeater3D {
            model: chess.pieces
            delegate: Piece3D {
                kind: model.pieceType
                white: model.white
                boardRow: model.boardRow
                boardCol: model.boardCol
                alive: model.alive
            }
        }
    }

    OrbitCameraController {
        anchors.fill: parent
        origin: origin
        camera: camera
        panEnabled: false
    }

    TapHandler {
        onTapped: function(eventPoint) {
            var p = eventPoint.position
            var result = view.pick(p.x, p.y)
            if (result.objectHit && result.objectHit.sqRow !== undefined)
                chess.squareClicked(result.objectHit.sqRow, result.objectHit.sqCol)
        }
    }

    Connections {
        target: chess
        function onFlippedChanged() {
            origin.eulerRotation.y += 180
        }
    }
    Component.onCompleted: if (chess.flipped) origin.eulerRotation.y = 180

    Text {
        anchors.bottom: parent.bottom
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.bottomMargin: 8
        text: qsTranslate("ChessGame", "Cliquer-glisser pour tourner  •  Molette pour zoomer")
        color: "#9A9EA8"
        font.pixelSize: 12
    }
}
