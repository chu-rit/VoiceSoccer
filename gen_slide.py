# -*- coding: utf-8 -*-
# 슬라이딩 태클 스프라이트 생성 — ComfyUI flux-2-klein txt2img, 마젠타 배경 크로마키 제거
import json, time, urllib.request, uuid, sys, os
from PIL import Image

def build(prompt, seed, w, h, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "photo, 3d render, realistic, text, watermark, blurry, anti-aliased, gradient background, grass, multiple players, front view", "clip": ["2", 0]}},
        "7": {"class_type": "KSampler", "inputs": {
            "seed": seed, "steps": 6, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0,
            "model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0]}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": prefix}},
    }

def queue(wf):
    req = urllib.request.Request("http://127.0.0.1:8188/prompt",
        data=json.dumps({"prompt": wf, "client_id": str(uuid.uuid4())}).encode(),
        headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())["prompt_id"]

def wait_done(pid, timeout=300):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            h = json.loads(urllib.request.urlopen("http://127.0.0.1:8188/history/%s" % pid).read())
            if pid in h: return True
        except Exception: pass
        time.sleep(2)
    return False

PROMPT = ("pixel art sprite, 16-bit retro video game style, soccer player in blue uniform performing a sliding tackle, "
          "side view facing right, body reclined leaning far back almost lying on the ground, hips touching the ground sliding on grass, one leg extended straight forward high for the tackle, "
          "other leg bent tucked under the body, torso leaning back supported by one arm behind, head up looking forward, single solid magenta background, flat colors, crisp chunky pixels, no shading gradients")

n = int(sys.argv[1]) if len(sys.argv) > 1 else 4
seed0 = int(sys.argv[2]) if len(sys.argv) > 2 else 1000
outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for i in range(n):
    seed = seed0 + i
    prefix = "slidegen"
    before = set(os.listdir(outdir))
    pid = queue(build(PROMPT, seed, 512, 288, prefix))
    if not wait_done(pid):
        print("timeout seed", seed); continue
    news = [f for f in set(os.listdir(outdir)) - before if f.startswith(prefix)]
    for f in news:
        src = os.path.join(outdir, f)
        dst = r"C:\Work\VoiceSoccer\assets\slide_raw_seed%d.png" % seed
        Image.open(src).save(dst)
        print("saved", dst)
        os.remove(src)
