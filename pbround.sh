#!/bin/bash
# usage: pbround.sh <canvasname>  — reads clipboard image, saves, runs eight.py read
set -e
cd "C:/Work/VoiceSoccer"
powershell -sta -ExecutionPolicy Bypass -File getclip.ps1 2>&1 | grep -v formats
if [ -f player_turn_clip.png ]; then
  cp player_turn_clip.png "pbgen_$1.png"
  cd "C:/Users/churi/AppData/Roaming/devin/skills/pixelbanana-anim/lab"
  C:/Work/ComfyUI_windows_portable/python_embeded/python.exe tools/eight.py read player "$1" --image "C:/Work/VoiceSoccer/pbgen_$1.png" 2>&1 | tail -12
fi
