# -*- coding: utf-8 -*-
# VoiceSoccer 로컬 음성인식 서버 (UDP 송출판)
# sherpa-onnx 스트리밍 한국어 인식 → UDP localhost:49317 로 "P:<중간>" / "F:<확정>" 송출
import sys, queue, socket
import numpy as np

MODEL_DIR = sys.argv[1] if len(sys.argv) > 1 else "sherpa-onnx-streaming-zipformer-korean-2024-06-16"
UDP_ADDR = ("127.0.0.1", 49317)

import sherpa_onnx
import sounddevice as sd

def main():
    rec = sherpa_onnx.OnlineRecognizer.from_transducer(
        encoder=f"{MODEL_DIR}/encoder-epoch-99-avg-1.int8.onnx",
        decoder=f"{MODEL_DIR}/decoder-epoch-99-avg-1.int8.onnx",
        joiner=f"{MODEL_DIR}/joiner-epoch-99-avg-1.int8.onnx",
        tokens=f"{MODEL_DIR}/tokens.txt",
        num_threads=2,
        sample_rate=16000,
        feature_dim=80,
        decoding_method="greedy_search",
        enable_endpoint_detection=True,
        rule1_min_trailing_silence=1.2,
        rule2_min_trailing_silence=0.8,
        rule3_min_utterance_length=20.0,
    )
    stream = rec.create_stream()
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    q = queue.Queue()

    def cb(indata, frames, time_info, status):
        q.put(indata[:, 0].copy())

    def send(line):
        sock.sendto(line.encode("utf-8"), UDP_ADDR)

    send("READY")
    print("READY", flush=True)
    last_partial = ""
    with sd.InputStream(samplerate=16000, channels=1, dtype="float32", blocksize=1600, callback=cb):
        while True:
            try:
                samples = q.get(timeout=0.5)
            except queue.Empty:
                continue
            stream.accept_waveform(16000, samples)
            while rec.is_ready(stream):
                rec.decode_stream(stream)
            txt = rec.get_result(stream).strip()
            if txt and txt != last_partial:
                last_partial = txt
                send("P:" + txt)
            if rec.is_endpoint(stream):
                if txt:
                    send("F:" + txt)
                rec.reset(stream)
                last_partial = ""

if __name__ == "__main__":
    main()
