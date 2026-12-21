# -*- coding: utf-8 -*-
# 모션 세트 일괄 생성 — 달리기/앞면걷기/뒷면걷기 시트 + 킥/점프/슬라이딩 단일 포즈, 시드 2개씩
import json, time, urllib.request, uuid, os, sys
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
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "identical poses, duplicated frames, blurry, photo, 3d, text, overlapping, soccer ball", "clip": ["2", 0]}},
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

NEG_COMMON = "identical poses, duplicated frames, blurry, photo, 3d, text, overlapping, soccer ball"
JOBS = [
    ("run", 1024, 512,
     "animation frame sequence, 3 poses of the same character side by side in one horizontal row, side view running fast facing right, dynamic sprinting: "
     "pose 1 with left leg forward landing and right leg trailing far behind, arms pumping, body leaning forward, "
     "pose 2 mid-flight airborne with both feet off the ground legs gathered under body, "
     "pose 3 with right leg forward landing and left leg trailing far behind, "
     "each pose clearly distinct, same character proportions, plain white background, full body"),
    ("walkfront", 1024, 512,
     "animation frame sequence, 3 poses of the same character side by side in one horizontal row, front view walking toward viewer: "
     "pose 1 with left leg stepping forward, pose 2 with both legs together passing, pose 3 with right leg stepping forward, "
     "each pose clearly distinct, same character proportions, plain white background, full body"),
    ("walkback", 1024, 512,
     "animation frame sequence, 3 poses of the same character side by side in one horizontal row, back view walking away from viewer, back of head visible: "
     "pose 1 with left leg stepping forward, pose 2 with both legs together passing, pose 3 with right leg stepping forward, "
     "each pose clearly distinct, same character proportions, plain white background, full body"),
    ("kick", 512, 512,
     "the same character performing a powerful soccer kick, side view facing right, kicking leg swung fully forward extended high, "
     "other leg planted on the ground, body leaning back, both arms spread for balance, plain white background, full body"),
    ("jump", 512, 512,
     "the same character jumping high in the air, side view facing right, both feet off the ground, knees bent tucked, "
     "head tilted up, arms raised slightly, plain white background, full body"),
    ("slide", 640, 512,
     "the same character performing a sliding tackle, side view facing right, body reclined low almost lying on the ground sliding forward, "
     "one leg extended straight forward along the ground, other leg bent tucked, torso leaning back, plain white background, full body"),
]

outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
done = []
for tag, w, h, prompt in JOBS:
    for si, seed in enumerate((101, 202)):
        prefix = "mo_%s_%d" % (tag, seed)
        before = set(os.listdir(outdir))
        pid = queue(build(prompt, "idle1_src.png", seed + hash(tag) % 1000, w, h, prefix))
        if not wait_done(pid):
            print("timeout", tag, seed, flush=True); continue
        for f in set(os.listdir(outdir)) - before:
            if f.startswith(prefix):
                src = os.path.join(outdir, f)
                dst = r"C:\Work\VoiceSoccer\assets\raw_%s_%d.png" % (tag, seed)
                Image.open(src).save(dst)
                print("saved", dst, flush=True)
                os.remove(src)
                done.append(dst)
print("ALL DONE", len(done), flush=True)
