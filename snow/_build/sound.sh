#!/bin/sh
# Makes ../snow.aac, the six seconds of sound in the MP4 cards: winter wind, and slow steps in snow. It loops without a seam.
#   sh sound.sh WIND.mp3 STEPS_DIR
# Both are CC0 (public domain, no credit needed):
#   WIND       wind-1.mp3, an OpenGameArt recording, from npm game-sound-effects (public/sounds/opengameart)
#   STEPS_DIR  footstep_snow_000 to 004.ogg, Kenney "Impact Sounds", kenney.nl/assets/impact-sounds
set -e
cd "$(dirname "$0")"; W=$1; S=$2
ffmpeg -v error -y -i "$W" -i "$S/footstep_snow_000.ogg" -i "$S/footstep_snow_001.ogg" -i "$S/footstep_snow_002.ogg" -i "$S/footstep_snow_003.ogg" -i "$S/footstep_snow_004.ogg" -filter_complex "
[0]aresample=44100,aformat=channel_layouts=stereo,highpass=f=220,highpass=f=220,lowpass=f=6500,acompressor=threshold=-32dB:ratio=5:attack=60:release=500:makeup=4,asplit[wa][wb];
[wa]atrim=0:6,asetpts=PTS-STARTPTS[w1];[wb]atrim=6:6.15,asetpts=PTS-STARTPTS,afade=t=out:d=0.15[w2];[w1]afade=t=in:d=0.15[w3];[w3][w2]amix=inputs=2:normalize=0:duration=first,volume=-7dB[wind];
[1]volume=-3dB,lowpass=f=7000,adelay=520:all=1[a];[2]volume=-5dB,lowpass=f=6500,adelay=1530:all=1[b];[3]volume=-3dB,lowpass=f=7000,adelay=2500:all=1[c];
[4]volume=-5dB,lowpass=f=6500,adelay=3520:all=1[d];[5]volume=-3dB,lowpass=f=7000,adelay=4490:all=1[e];
[wind][a][b][c][d][e]amix=inputs=6:normalize=0:duration=first,alimiter=limit=0.7:level=0[out]" -map "[out]" -t 6 -ar 44100 -ac 2 -c:a pcm_s16le /tmp/snow-loop.wav
ffmpeg -v error -y -i /tmp/snow-loop.wav -c:a aac -b:a 96k -f adts ../snow.aac
