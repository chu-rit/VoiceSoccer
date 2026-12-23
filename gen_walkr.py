# -*- coding: utf-8 -*-
# 오른쪽 보고 걷는 모션 전용 생성 — 방향 명시 프롬프트, 시드 3개
import json, time, urllib.request, uuid, os
from PIL import Image

def build(prompt, imgname, seed, w, h, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "11": {"class_type": "LoadImage", "inputs": {"image": imgname}},
        "12": {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "13": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["4", 0], "latent": ["12", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "facing left, facing viewer, back view, identical poses, duplicated frames, blurry, photo, 3d, text, overlapping, soccer ball", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {
            "seed": seed, "steps": 8, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0,
            "model": ["1", 0], "positive": ["13", 0], "negative": ["5", 0], "latent_image": ["6", 0]}},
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

PROMPT = ("animation frame sequence, 3 poses of the same character side by side in one horizontal row, "
    "strict side profile view, every character facing right toward the right edge of the image, nose pointing right, walking to the right, "
    "pose 1: left leg forward right leg trailing back, RIGHT arm swinging forward and LEFT arm swinging back, "
    "pose 2: legs together passing, both arms relaxed hanging down at the sides, "
    "pose 3: right leg forward left leg trailing back, LEFT arm swinging forward and RIGHT arm swinging back, "
    "arms must alternate opposite to the legs, natural walking arm swing, "
    "all three faces in right profile, each pose clearly distinct, same character proportions and size, plain white background, full body")

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for seed in (44, 55, 66):
    prefix = "wr2_%d" % seed
    before = set(os.listdir(outdir))
    pid = queue(build(PROMPT, "idle1_src.png", seed, 1024, 512, prefix))
    if not wait_done(pid):
        print("timeout", seed, flush=True); continue
    for f in set(os.listdir(outdir)) - before:
        if f.startswith(prefix):
            Image.open(os.path.join(outdir, f)).save(r"C:\Work\VoiceSoccer\assets\raw_wr2_%d.png" % seed)
            print("saved", seed, flush=True)
print("ALL DONE", flush=True)
