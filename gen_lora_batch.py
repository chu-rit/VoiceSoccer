# -*- coding: utf-8 -*-
import subprocess, sys
seeds = [101, 202, 303]
for s in seeds:
    print('=== seed', s, flush=True)
    subprocess.run([r'C:/Work/ComfyUI_windows_portable/python_embeded/python.exe', 'gen_lorasheet.py', str(s)], cwd=r'C:/Work/VoiceSoccer')
print('ALL DONE', flush=True)
