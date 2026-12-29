import QtQuick
import QtQuick3D

// Pièce réaliste (modèle « A Beautiful Game », ASWF / Ed Mackey, licence CC BY 4.0).
Node {
    id: root
    property int sqRow: -1
    property int sqCol: -1

    PrincipledMaterial {
            id: king_Black_material
            baseColorMap: Texture {
                source: "maps/King_black_base_color.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            opacityChannel: Material.A
            metalnessMap: Texture {
                source: "maps/King_black_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            metalnessChannel: Material.B
            roughnessMap: Texture {
                source: "maps/King_black_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            roughnessChannel: Material.G
            metalness: 1
            roughness: 1
            normalMap: Texture {
                source: "maps/King_black_normal.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionMap: Texture {
                source: "maps/King_black_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionChannel: Material.R
            alphaMode: PrincipledMaterial.Opaque
        }

    // Le modèle est en mètres et tourné vers les noirs : on l'adapte à la scène.
    Node {
        eulerRotation.y: 180
        scale: Qt.vector3d(1600, 1600, 1600)
        Model {
            pickable: true
            property int sqRow: root.sqRow
            property int sqCol: root.sqCol
            y: 0.0174539
            
            source: "meshes/king_B.mesh"
            materials: [king_Black_material]
        }
    }
}
