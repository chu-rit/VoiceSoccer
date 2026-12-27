# helper: verify an uploaded file landed and is a valid PNG
import sys, os
d = r"C:\Work\VoiceSoccer\pbshare"
files = sorted((os.path.join(d, f) for f in os.listdir(d) if f.startswith('up')), key=os.path.getmtime)
if files:
    f = files[-1]
    print(os.path.basename(f), os.path.getsize(f), 'bytes')
    with open(f, 'rb') as h:
        print('png' if h.read(8) == b'\x89PNG\r\n\x1a\n' else 'not png')
else:
    print('no uploads yet')
