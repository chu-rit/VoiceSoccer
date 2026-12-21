# -*- coding: utf-8 -*-
# 워크시트 v2 — 프레임 간 포즈 차이 강제
import json, time, urllib.request, uuid, os
from PIL import Image

def build(prompt, imgname, seed, w, h, steps, cfg, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "11": {"class_type": "LoadImage", "inputs": {"image": imgname}},
        "12": {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "13": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["4", 0], "latent": ["12", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "identical poses, duplicated frames, copy paste, same leg position, blurry, photo, 3d, text, overlapping", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {
            "seed": seed, "steps": steps, "cfg": cfg, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0,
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

# 3프레임으로 단순화 — 콘택트(왼발앞) / 패싱(다리 모음) / 콘택트(오른발앞) — 차이가 극명한 구성
PROMPT = ("animation frame sequence, 3 poses of the same character side by side in one horizontal row, side view walking facing right: "
          "pose 1 with left leg stretched far forward and right leg stretched far back in a wide stride, "
          "pose 2 with both legs together straight under the body passing pose, "
          "pose 3 mirrored opposite wide stride with right leg stretched far forward and left leg stretched far back, "
          "each pose clearly distinct leg positions, same character proportions in all three, plain white background, full body")

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
for seed in (555, 556):
    prefix = "wk2_%d" % seed
    before = set(os.listdir(outdir))
    pid = queue(build(PROMPT, "idle1_src.png", seed, 1024, 512, 8, 1.0, prefix))
    if wait_done(pid):
        for f in set(os.listdir(outdir)) - before:
            if f.startswith(prefix):
                src = os.path.join(outdir, f)
                dst = r"C:\Work\VoiceSoccer\assets\wk2_seed%d.png" % seed
                Image.open(src).save(dst)
                print("saved", dst)
                os.remove(src)
    else:
        print("timeout", seed)
