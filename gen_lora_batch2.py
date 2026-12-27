# -*- coding: utf-8 -*-
import subprocess
for s in [404, 505, 606, 707]:
    print('=== seed', s, flush=True)
    subprocess.run([r'C:/Work/ComfyUI_windows_portable/python_embeded/python.exe', 'gen_lorasheet.py', str(s)], cwd=r'C:/Work/VoiceSoccer')
print('ALL DONE', flush=True)
