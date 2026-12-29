cmake_minimum_required(VERSION 3.16)
project(ChessGame VERSION 3.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# ---------- Moteur du jeu (C++ pur, sans Qt) ----------
# Le moteur est partagé avec le site : ../engine (compilé aussi en WebAssembly).
set(ENGINE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../engine)
add_library(chess_core STATIC
    ${ENGINE_DIR}/Piece.h
    ${ENGINE_DIR}/Move.h
    ${ENGINE_DIR}/Board.h
    ${ENGINE_DIR}/Board.cpp
    ${ENGINE_DIR}/ChessEngine.h
    ${ENGINE_DIR}/ChessEngine.cpp
    src/core/Pgn.h
    src/core/Pgn.cpp
)
target_include_directories(chess_core PUBLIC ${ENGINE_DIR} src/core)

# ---------- Tests des règles et de l'IA ----------
enable_testing()
add_executable(chess_tests tests/test_rules.cpp)
target_link_libraries(chess_tests PRIVATE chess_core)
add_test(NAME regles COMMAND chess_tests)

# ---------- Application Qt (optionnelle : -DBUILD_GUI=OFF pour ne compiler que le moteur) ----------
option(BUILD_GUI "Compiler l'interface Qt" ON)
if(BUILD_GUI)
    find_package(Qt6 REQUIRED COMPONENTS Core Widgets Svg Multimedia Concurrent Network Quick QuickWidgets)
    set(CMAKE_AUTOMOC ON)
    set(CMAKE_AUTORCC ON)

    set(GUI_SOURCES
        src/main.cpp
        src/ui/Theme.h            src/ui/Theme.cpp
        src/ui/PieceSet.h         src/ui/PieceSet.cpp
        src/ui/SoundManager.h     src/ui/SoundManager.cpp
        src/ui/GameSession.h      src/ui/GameSession.cpp
        src/ui/BoardView.h        src/ui/BoardView.cpp
        src/ui/Widgets.h          src/ui/Widgets.cpp
        src/ui/NewGameDialog.h    src/ui/NewGameDialog.cpp
        src/ui/ChatPanel.h        src/ui/ChatPanel.cpp
        src/ui/Profile.h          src/ui/Profile.cpp
        src/ui/Pages.h            src/ui/Pages.cpp
        src/ui/Tr.h               src/ui/Languages.h
        src/ui/Board3DView.h      src/ui/Board3DView.cpp
        src/ui/MainWindow.h       src/ui/MainWindow.cpp
        src/net/WebSocketClient.h src/net/WebSocketClient.cpp
        src/net/OnlineClient.h    src/net/OnlineClient.cpp
        resources/resources.qrc
    )
    if(WIN32)
        # Icône de l'exécutable. Bibliothèque séparée, sans dossiers d'en-têtes :
        # le compilateur de ressources de MinGW n'accepte pas les chemins avec des espaces.
        add_library(app_icon OBJECT resources/app.rc)
        set_target_properties(app_icon PROPERTIES AUTOMOC OFF AUTORCC OFF AUTOUIC OFF)
        list(APPEND GUI_SOURCES $<TARGET_OBJECTS:app_icon>)
    endif()

    add_executable(ChessGame WIN32 ${GUI_SOURCES})
    # Modèles 3D réalistes : copiés à côté de l'exécutable (dossier assets3d).
    add_custom_command(TARGET ChessGame POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_directory
                ${CMAKE_CURRENT_SOURCE_DIR}/assets3d $<TARGET_FILE_DIR:ChessGame>/assets3d)

    target_link_libraries(ChessGame PRIVATE chess_core
        Qt6::Core Qt6::Widgets Qt6::Svg Qt6::Multimedia Qt6::Concurrent Qt6::Network
        Qt6::Quick Qt6::QuickWidgets)
endif()
