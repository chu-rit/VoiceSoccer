# -*- coding: utf-8 -*-
# 1024 생성 테스트 — 더 촘촘한 픽셀 그리드가 나오는지
import json, time, urllib.request, uuid, os
from PIL import Image

def build(prompt, seed, w, h, steps, cfg, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "10": {"class_type": "LoraLoader", "inputs": {"lora_name": "pixel_4walk.safetensors", "strength_model": 1.0, "strength_clip": 1.0, "model": ["1", 0], "clip": ["2", 0]}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["10", 1]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "blurry, anti-aliased, smooth shading, photo, 3d, text, watermark", "clip": ["10", 1]}},
        "7": {"class_type": "KSampler", "inputs": {
            "seed": seed, "steps": steps, "cfg": cfg, "sampler_name": "euler", "scheduler": "simple", "denoise": 1.0,
            "model": ["10", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0]}},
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

PROMPT = ("A pixel art spritesheet of a soccer player in a blue uniform with short black hair. "
          "The spritesheet is a 4 by 4 grid of four rows of frames - first row is 3 walking frames facing down and 1 frame both arms raised, "
          "second row is 3 walking frames facing left and 1 frame jumping left, third row is 3 walking frames facing right and 1 frame jumping right, "
          "fourth row is 3 walking frames back view facing up and 1 frame lying on floor.")

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
prefix = "px1024"
before = set(os.listdir(outdir))
pid = queue(build(PROMPT, 42, 1024, 1024, 24, 4.0, prefix))
if wait_done(pid):
    for f in set(os.listdir(outdir)) - before:
        if f.startswith(prefix):
            src = os.path.join(outdir, f)
            dst = r"C:\Work\VoiceSoccer\assets\pxtest_1024.png"
            Image.open(src).save(dst)
            print("saved", dst)
            os.remove(src)
else:
    print("timeout")
