import QtQuick
import QtQuick3D

// Pièce réaliste (modèle « A Beautiful Game », ASWF / Ed Mackey, licence CC BY 4.0).
Node {
    id: root
    property int sqRow: -1
    property int sqCol: -1

    PrincipledMaterial {
            id: pawn_Body_White_material
            baseColorMap: Texture {
                source: "maps/Pawn_white_base_color.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            opacityChannel: Material.A
            metalnessMap: Texture {
                source: "maps/Pawn_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            metalnessChannel: Material.B
            roughnessMap: Texture {
                source: "maps/Pawn_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            roughnessChannel: Material.G
            metalness: 1
            roughness: 1
            normalMap: Texture {
                source: "maps/Pawn_normal.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionMap: Texture {
                source: "maps/Pawn_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            occlusionChannel: Material.R
            alphaMode: PrincipledMaterial.Opaque
        }
    PrincipledMaterial {
            id: pawn_Top_White_material
            baseColor: "#ffffffd3"
            metalnessMap: Texture {
                source: "maps/Pawn_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            metalnessChannel: Material.B
            roughnessMap: Texture {
                source: "maps/Pawn_ORM.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            roughnessChannel: Material.G
            metalness: 1
            roughness: 1
            normalMap: Texture {
                source: "maps/Pawn_normal.jpg"
                generateMipmaps: true
                mipFilter: Texture.Linear
            }
            alphaMode: PrincipledMaterial.Opaque
            transmissionFactor: 1
            thicknessFactor: 0.22
            attenuationColor: "#ffcccccc"
        }

    // Le modèle est en mètres et tourné vers les noirs : on l'adapte à la scène.
    Node {
        eulerRotation.y: 180
        scale: Qt.vector3d(1600, 1600, 1600)
        Model {
            pickable: true
            property int sqRow: root.sqRow
            property int sqCol: root.sqCol
            y: 0.014927
            
            source: "meshes/pawn_Body_W1.mesh"
            materials: [pawn_Body_White_material]
            Model {
                pickable: true
                property int sqRow: root.sqRow
                property int sqCol: root.sqCol
                x: -0.03125
                y: -0.014927
                z: 0.03125
                source: "meshes/pawn_Top_W1.mesh"
                materials: [pawn_Top_White_material]
            }
        }
    }
}
