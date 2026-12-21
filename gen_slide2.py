# -*- coding: utf-8 -*-
# 슬라이딩 재생성 — 발부터 나가는 자세 강제
import json, time, urllib.request, uuid, os
from PIL import Image

def build(prompt, imgname, seed, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "11": {"class_type": "LoadImage", "inputs": {"image": imgname}},
        "12": {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "13": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["4", 0], "latent": ["12", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "diving head first, head leading, blurry, photo, 3d, text, soccer ball", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": 640, "height": 448, "batch_size": 1}},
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

PROMPT = ("the same character performing a soccer sliding tackle, side view facing right, sliding feet first along the ground: "
          "one leg extended straight forward leading with the foot pointing right, other leg bent tucked underneath, "
          "hips low almost touching the ground, torso tilted back behind the legs, head trailing behind upright, "
          "plain white background, full body")

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for seed in (301, 302, 303):
    prefix = "sl2_%d" % seed
    before = set(os.listdir(outdir))
    pid = queue(build(PROMPT, "idle1_src.png", seed, prefix))
    if wait_done(pid):
        for f in set(os.listdir(outdir)) - before:
            if f.startswith(prefix):
                src = os.path.join(outdir, f)
                dst = r"C:\Work\VoiceSoccer\assets\raw_slide2_%d.png" % seed
                Image.open(src).save(dst)
                print("saved", dst, flush=True)
                os.remove(src)
print("DONE", flush=True)
