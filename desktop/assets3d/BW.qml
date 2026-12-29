import QtQuick
import QtQuick3D

// Pièce réaliste (modèle « A Beautiful Game », ASWF / Ed Mackey, licence CC BY 4.0).
Node {
    id: root
    property int sqRow: -1
    property int sqCol: -1

    PrincipledMaterial {
            id: bishop_White_material
            baseColorMap: Texture {
                source: "maps/Bishop_white_base_color.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            opacityChannel: Material.A
            metalnessMap: Texture {
                source: "maps/Bishop_white_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            metalnessChannel: Material.B
            roughnessMap: Texture {
                source: "maps/Bishop_white_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            roughnessChannel: Material.G
            metalness: 1
            roughness: 1
            normalMap: Texture {
                source: "maps/Bishop_white_normal.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionMap: Texture {
                source: "maps/Bishop_white_ORM.jpg"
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
            y: 0.0169798
            
            source: "meshes/bishop_W1.mesh"
            materials: [bishop_White_material]
        }
    }
}
