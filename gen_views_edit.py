# -*- coding: utf-8 -*-
# 우측 걷기 시트(레퍼런스) → 정면/후면 시트 편집 생성 — 비율 일관성 실험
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
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "side view, profile, 3/4 view, identical poses, duplicated frames, blurry, photo, 3d, text, overlapping, soccer ball, shadow, different character, different proportions", "clip": ["2", 0]}},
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

CYCLE = ("pose 1: left leg forward right leg trailing back, right arm swinging forward left arm back, "
         "pose 2: legs together passing, right arm starting forward, "
         "pose 3: right leg forward left leg trailing back, left arm swinging forward right arm back, "
         "pose 4: legs together passing, left arm starting forward, "
         "arms alternate opposite to legs, all four poses clearly distinct, ")
BASE = ("animation frame sequence, 4 poses of the same character side by side in one horizontal row, "
        "exact same character as the reference image, exact same proportions and size and art style, ")
JOBS = [
    ("wkfe", BASE + "strict front view, every character facing directly toward the viewer, perfectly symmetrical frontal pose, both eyes visible, walking toward viewer, " + CYCLE + "plain white background, full body, no ground shadow"),
    ("wkbe", BASE + "strict back view, every character facing directly away from the viewer, back of head visible, no face visible, walking away from viewer, " + CYCLE + "plain white background, full body, no ground shadow"),
]
outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for tag, prompt in JOBS:
    for seed in (88, 99):
        prefix = "%s_%d" % (tag, seed)
        before = set(os.listdir(outdir))
        pid = queue(build(prompt, "wkr_ref.png", seed, 1280, 512, prefix))
        if not wait_done(pid):
            print("timeout", tag, seed, flush=True); continue
        for f in set(os.listdir(outdir)) - before:
            if f.startswith(prefix):
                Image.open(os.path.join(outdir, f)).save(r"C:\Work\VoiceSoccer\assets\raw_%s_%d.png" % (tag, seed))
                print("saved", tag, seed, flush=True)
print("ALL DONE", flush=True)
