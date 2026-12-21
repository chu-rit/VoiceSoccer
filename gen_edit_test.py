# -*- coding: utf-8 -*-
# Klein 이미지 편집 테스트 — 레퍼런스 캐릭터 유지하며 포즈 변형
import json, time, urllib.request, uuid, os, base64
from PIL import Image

# 입력 이미지를 서버에 업로드
def upload(path):
    boundary = "----pyup"
    fname = os.path.basename(path)
    data = open(path, "rb").read()
    body = (("--%s\r\nContent-Disposition: form-data; name=\"image\"; filename=\"%s\"\r\nContent-Type: image/png\r\n\r\n" % (boundary, fname)).encode() + data +
            ("\r\n--%s--\r\n" % boundary).encode())
    req = urllib.request.Request("http://127.0.0.1:8188/upload/image", data=body,
        headers={"Content-Type": "multipart/form-data; boundary=%s" % boundary})
    return json.loads(urllib.request.urlopen(req).read())["name"]

def build(prompt, imgname, seed, steps, cfg, prefix):
    return {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": "flux-2-klein-4b-Q4_K_M.gguf"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "11": {"class_type": "LoadImage", "inputs": {"image": imgname}},
        "12": {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "13": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["4", 0], "latent": ["12", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "blurry, different character, photo, 3d, text, watermark", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": 512, "height": 640, "batch_size": 1}},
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

imgname = upload(r"C:\Work\VoiceSoccer\assets\idle1_src.png")
print("uploaded as", imgname)

poses = [
    ("walk1", "the same character walking, side view facing right, one leg forward mid-stride, arms swinging naturally, plain white background, full body"),
    ("walk2", "the same character walking, side view facing right, opposite leg forward mid-stride, arms swinging naturally, plain white background, full body"),
    ("run",   "the same character running fast, side view facing right, dynamic running pose leaning forward, plain white background, full body"),
]
outdir = r"C:\Work\ComfyUI_windows_portable\ComfyUI\output"
i = 0
for tag, pose in poses:
    i += 1
    prefix = "edt" + tag
    before = set(os.listdir(outdir))
    pid = queue(build(pose, imgname, 100 + i, 8, 1.0, prefix))
    if not wait_done(pid):
        print("timeout", tag); continue
    for f in set(os.listdir(outdir)) - before:
        if f.startswith(prefix):
            src = os.path.join(outdir, f)
            dst = r"C:\Work\VoiceSoccer\assets\edt_%s.png" % tag
            Image.open(src).save(dst)
            print("saved", dst)
            os.remove(src)
