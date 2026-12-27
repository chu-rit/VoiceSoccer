# -*- coding: utf-8 -*-
# 4-frame walk strip test: one row, 1024x256, LoRA + reference
import json, time, urllib.request, uuid, os, sys
from PIL import Image

PROMPT = ("Create a pixel art sprite strip of the character in the image: a single horizontal row of exactly 4 walking animation frames, "
          "side profile facing right, on a plain white background. "
          "Frame 1: left leg forward right leg back, right arm forward. Frame 2: legs together passing pose. "
          "Frame 3: right leg forward left leg back, left arm forward. Frame 4: legs together passing pose. "
          "Equal spacing, same size sprite in each frame, crisp pixel art, limited palette.")

NEG = "front view, back view, grid, multiple rows, blurry, photo, 3d, text, watermark, merged frames, different character"

def build(prompt, imgname, seed, w, h, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q8_0.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "10": {"class_type": "LoraLoader", "inputs": {"lora_name": "pixel_4walk.safetensors", "strength_model": 1.0, "strength_clip": 1.0, "model": ["1", 0], "clip": ["2", 0]}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "11": {"class_type": "LoadImage", "inputs": {"image": imgname}},
        "12": {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["10", 1]}},
        "13": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["4", 0], "latent": ["12", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["10", 1]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {
            "seed": seed, "steps": 8, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0,
            "model": ["10", 0], "positive": ["13", 0], "negative": ["5", 0], "latent_image": ["6", 0]}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": prefix}},
    }

def queue(wf):
    req = urllib.request.Request("http://127.0.0.1:8188/prompt",
        data=json.dumps({"prompt": wf, "client_id": str(uuid.uuid4())}).encode(),
        headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())["prompt_id"]

def wait_done(pid, timeout=600):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            h = json.loads(urllib.request.urlopen("http://127.0.0.1:8188/history/%s" % pid).read())
            if pid in h: return True
        except Exception: pass
        time.sleep(2)
    return False

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for seed in [601, 602]:
    prefix = "wstrip_%d" % seed
    before = set(os.listdir(outdir))
    pid = queue(build(PROMPT, "idle1_src.png", seed, 1024, 256, prefix))
    print("queued", prefix, flush=True)
    if wait_done(pid):
        for f in set(os.listdir(outdir)) - before:
            if f.startswith(prefix):
                Image.open(os.path.join(outdir, f)).save(r"C:\Work\VoiceSoccer\assets\%s.png" % prefix)
                print("saved", prefix, flush=True)
print("ALL DONE", flush=True)
