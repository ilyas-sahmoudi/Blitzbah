#include "SoundManager.h"

#include <QAudioOutput>
#include <QMediaPlayer>
#include <QUrl>

SoundManager::SoundManager(QObject* parent) : QObject(parent) {
    channels[static_cast<int>(Sound::Start)] = createChannel("start.mp3");
    channels[static_cast<int>(Sound::Move)] = createChannel("move.mp3");
    channels[static_cast<int>(Sound::Capture)] = createChannel("capture.mp3");
    channels[static_cast<int>(Sound::Check)] = createChannel("check.mp3");
    channels[static_cast<int>(Sound::GameOver)] = createChannel("gameover.mp3");
    channels[static_cast<int>(Sound::Message)] = createChannel("message.mp3");

    // Musique composée pour le jeu (voir tools/musique.py) : libre de droits.
    music = createChannel("music.mp3");
    music.output->setVolume(0.22f);
    music.player->setLoops(QMediaPlayer::Infinite);
}

void SoundManager::setMusicOn(bool on) {
    musicOn = on;
    if (on) music.player->play();
    else music.player->pause();
}

SoundManager::Channel SoundManager::createChannel(const QString& file) {
    // Chaque son a son propre lecteur et sa propre sortie audio :
    // une sortie audio ne peut pas être partagée entre plusieurs lecteurs.
    Channel channel;
    channel.player = new QMediaPlayer(this);
    channel.output = new QAudioOutput(this);
    channel.output->setVolume(0.6f);
    channel.player->setAudioOutput(channel.output);
    channel.player->setSource(QUrl("qrc:/sounds/" + file));
    return channel;
}

void SoundManager::play(Sound sound) {
    if (mutedFlag) return;
    QMediaPlayer* player = channels[static_cast<int>(sound)].player;
    player->setPosition(0);
    player->play();
}
