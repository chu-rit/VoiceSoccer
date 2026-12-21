# VoiceSoccer 작업 규칙

## 그래픽 작업 규칙

- 비주얼 콘텐츠(스프라이트, 효과, 배경 그림)를 코드로 손수 그리지 않는다.
- ComfyUI(로컬, http://127.0.0.1:8188)로 생성하고 가공해서 쓴다. ZERONA19 프로젝트와 같은 파이프라인.
- 파이프라인 예시: `gen_slide.py`(txt2img, flux-2-klein, 마젠타 배경) → `proc_slide.py`(플러드필 크로마키·침식·팔레트 변환, ComfyUI python_embeded 사용)
- 시스템 python은 WindowsApps 스텁이라 동작 안 함 — 반드시 `C:/Work/ComfyUI_windows_portable/python_embeded/python.exe` 사용
- 생성물은 index.html에 base64 data URI로 임베드 (단일 파일 게임 유지)

## 기타

- 게임 서버: localhost:8917 / 음성 테스트는 크롬·엣지에서 (Devin 내장 브라우저는 마이크 차단)
