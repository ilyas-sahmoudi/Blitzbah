#ifndef SOUNDMANAGER_H
#define SOUNDMANAGER_H

#include <QObject>
#include <QString>

class QMediaPlayer;
class QAudioOutput;

// Joue les sons du jeu. Les fichiers sont intégrés dans l'exécutable (resources.qrc),
// donc ils marchent quel que soit le dossier d'où on lance le jeu.
class SoundManager : public QObject {
    Q_OBJECT
public:
    enum class Sound { Start, Move, Capture, Check, GameOver, Message };

    explicit SoundManager(QObject* parent = nullptr);

    void play(Sound sound);
    void setMuted(bool muted) { mutedFlag = muted; }
    bool isMuted() const { return mutedFlag; }

    // Musique d'ambiance pendant la partie (en boucle, volume bas).
    void setMusicOn(bool on);
    bool isMusicOn() const { return musicOn; }

private:
    struct Channel {
        QMediaPlayer* player = nullptr;
        QAudioOutput* output = nullptr;
    };

    Channel channels[6];
    Channel music;
    bool mutedFlag = false;
    bool musicOn = false;

    Channel createChannel(const QString& file);
};

#endif
