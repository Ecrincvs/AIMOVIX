#!/usr/bin/env bash
# Göstermelik sahnelerden kısa örnek klipler üretir (yavaş kamera hareketi + ortam sesi). Gerekenler: ffmpeg
cd "$(dirname "$0")/.." && mkdir -p public/clips
one() {
  s=$(basename "$1" -genis.webp); n=$(( $(printf %s "$s" | cksum | cut -d' ' -f1) % 5 )); f=$(( 55 + n * 8 ))
  ffmpeg -y -v error -i "$1" -filter_complex "
    [0:v]scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160:(iw-3840)*0.45:0,zoompan=z='1+0.16*on/576':x='(iw-iw/zoom)*0.7':y='(ih-ih/zoom)*0.55':d=576:s=1280x720:fps=24,fade=in:0:24,fade=out:552:24,format=yuv420p[v];
    sine=f=$f:d=24[a];sine=f=$((f*3/2)):d=24[b];anoisesrc=c=brown:d=24:a=.5[c];
    [a][b][c]amix=3:weights='1 .6 1.4',lowpass=420,tremolo=f=.12:d=.4,afade=in:d=3,afade=out:st=20:d=4,volume=1.6[o]" \
    -map "[v]" -map "[o]" -c:v libx264 -threads 3 -preset veryfast -crf 27 -c:a aac -b:a 64k -movflags +faststart "public/clips/$s.mp4" && echo "$s"
}
export -f one
printf '%s\0' public/art/*-genis.webp | xargs -0 -P 3 -I{} bash -c 'one "{}"'
