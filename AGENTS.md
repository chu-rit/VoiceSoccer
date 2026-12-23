# VoiceSoccer 작업 규칙

## 그래픽 작업 규칙

- 비주얼 콘텐츠(스프라이트, 효과, 배경 그림)를 코드로 손수 그리지 않는다.
- ComfyUI(로컬, http://127.0.0.1:8188)로 생성하고 가공해서 쓴다. ZERONA19 프로젝트와 같은 파이프라인.
- 파이프라인 예시: `gen_slide.py`(txt2img, flux-2-klein, 마젠타 배경) → `proc_slide.py`(플러드필 크로마키·침식·팔레트 변환, ComfyUI python_embeded 사용)
- 시스템 python은 WindowsApps 스텁이라 동작 안 함 — 반드시 `C:/Work/ComfyUI_windows_portable/python_embeded/python.exe` 사용
- 생성물은 index.html에 base64 data URI로 임베드 (단일 파일 게임 유지)

## 도트 후처리 (Gemini/pixelbanana 결과)

- Gemini는 캔버스 격자를 확률적으로만 지킴 (이 계정 1024 출력: 측면은 통과, 정면은 3~6px 불규칙 블록으로 그림). 재생성 그라인딩에 기대지 말 것.
- 결정론적 경로: `snapgrid.py <image> <spec.json> <palette_dir> <out_dir> --H 96` — 원본 픽셀을 팔레트에 먼저 스냅(중간색 제거) → 셀별 가중 최빈값 → 눈 등 작은 어두운 특징은 연결요소로 따로 배치 → 고립 픽셀 정리 + 1px 외곽선. 어떤 피치의 결과든 같은 품질로 처리됨.
- 게임 스프라이트는 96셀 규격(2배 밀도) — 게임은 `scaleFix=32/nh`로 자동 정규화, 슬라이드만 별도 계수. 스트립은 `strips96/`.
- 평균 기반 `repixel.py`는 뭉개짐(중간색·격자 간섭) 원인 — 새 작업엔 쓰지 말 것.
- 프레임→방향 매핑: idle S/SE=turn, E/NE=turnB, N=turnC / walk S·SE·E=walkA f01-04·f06-09·f11-14, NE·N=walkB f01-04·f06-09 / 킥=soccact f03, 점프=f05, 런=f06-09, 드로인=socthrow f02, 슬라이드=soccslide f02 원본 크롭 35° 회전 후 스냅.
- 비교 페이지: `preview_snap.html` (strips/ vs strips_snap/), 액션 검증: `preview_actions.html`

## 기타

- 게임 서버: localhost:8917 / 음성 테스트는 크롬·엣지에서 (Devin 내장 브라우저는 마이크 차단)

## Pixel Art Generation Rules

### Image Generation
- Use the existing local ComfyUI instance.
- Base model: `flux-2-klein-4b-Q4_K_M.gguf`
- LoRA: `pixel_4walk.safetensors`
- Never replace, download, or switch models without explicit approval.
- Reuse existing ComfyUI workflows whenever possible.
- Do not use external image generation APIs or paid services.

### Pixel Art Requirements
- Preserve consistent character proportions across all directions.
- Maintain strict pixel-grid alignment.
- Avoid blurry edges, anti-aliasing, and inconsistent pixel sizes.
- Maintain consistent palette and outline thickness.
- Keep transparent backgrounds.
- Ensure limbs are properly crossed and positioned in alternating animation frames.

### Animation Validation
- Verify frame dimensions and alignment.
- Check looping continuity.
- Check limb positions and silhouettes frame by frame.
- Detect duplicated, malformed, or inconsistent frames.
- Do not declare an animation complete until the output has been visually inspected.

### Output
- Export transparent PNG spritesheets.
- Export individual animation frames when requested.
- Preserve source images and never overwrite originals without approval.
