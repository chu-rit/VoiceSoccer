# usage: pbsend.sh <img|txt> <path>  — set clipboard
T=$1; P=$2
if [ "$T" = img ]; then powershell -sta -File C:/Work/VoiceSoccer/clipimg.ps1 "$P"; else powershell -sta -File C:/Work/VoiceSoccer/cliptext.ps1 "$P"; fi
