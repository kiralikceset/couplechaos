#!/usr/bin/env bash
set -eu
mkdir -p out
ffmpeg -y -loglevel error -framerate 24 -i frames/%04d.jpg -i story.wav -vf "scale=780:1688:out_color_matrix=bt709:out_range=tv,setsar=1,format=yuv420p" -c:v libx264 -threads 4 -preset fast -crf 16 -profile:v main -level 4.0 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -g 48 -movflags +faststart -c:a aac -b:a 160k -ar 48000 -shortest -metadata title='Couple Chaos' out/CoupleChaos-Akis.mp4
ffprobe -loglevel error -show_entries stream=codec_name,width,height,pix_fmt,duration -of compact out/CoupleChaos-Akis.mp4
ffmpeg -v error -i out/CoupleChaos-Akis.mp4 -f null -
