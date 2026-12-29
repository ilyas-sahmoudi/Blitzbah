import QtQuick
import QtQuick3D

// Échiquier réaliste (modèle « A Beautiful Game », ASWF / Ed Mackey, licence CC BY 4.0).
Node {
    PrincipledMaterial {
            id: chessboard_material
            baseColorMap: Texture {
                source: "maps/Chessboard_base_color.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            opacityChannel: Material.A
            metalnessMap: Texture {
                source: "maps/Chessboard_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            metalnessChannel: Material.B
            roughnessMap: Texture {
                source: "maps/Chessboard_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            roughnessChannel: Material.G
            metalness: 1
            roughness: 1
            normalMap: Texture {
                source: "maps/Chessboard_normal.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionMap: Texture {
                source: "maps/Chessboard_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionChannel: Material.R
            alphaMode: PrincipledMaterial.Opaque
        }
    Node {
        eulerRotation.y: 180
        scale: Qt.vector3d(1600, 1600, 1600)
        Model {
            source: "meshes/chessboard.mesh"
            materials: [chessboard_material]
            receivesShadows: true
        }
    }
}
