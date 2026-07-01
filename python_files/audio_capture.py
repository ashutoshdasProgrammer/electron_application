import sounddevice as sd
import numpy as np
import queue
import threading
from faster_whisper import WhisperModel

model_size = "tiny.en"

sample_rate = 44100
block_duration = 0.5
chunk_duration = 3   # FIX: slightly larger window improves stability
channels = 1

frames_per_block = int(sample_rate * block_duration)
frames_per_chunk = int(sample_rate * chunk_duration)

audio_queue = queue.Queue()
audio_buffer = []

model = WhisperModel(model_size, device="cpu", compute_type="int8")

last_text = ""   # FIX: deduplication

# ---------------------------
def get_stereo_mix_device():
    devices = sd.query_devices()
    for idx, d in enumerate(devices):
        name = d['name'].lower()
        if ('stereo mix' in name or 'what u hear' in name or 'waveout mix' in name):
            if d['max_input_channels'] > 0:
                return idx
    return None

SYSTEM_AUDIO_DEVICE = get_stereo_mix_device()
if SYSTEM_AUDIO_DEVICE is None:
    print("Stereo Mix not found")
    exit()

# ---------------------------
def audio_callback(indata, frames, time, status):
    if status:
        print(status)
    audio_queue.put(indata.copy())

# ---------------------------
def recorder():
    with sd.InputStream(
        samplerate=sample_rate,
        channels=channels,
        blocksize=frames_per_block,
        device=SYSTEM_AUDIO_DEVICE,
        callback=audio_callback
    ):
        while True:
            sd.sleep(100)

# ---------------------------
def transcriber():
    global audio_buffer, last_text

    while True:
        block = audio_queue.get()
        audio_buffer.append(block)

        total_frames = sum(len(b) for b in audio_buffer)

        if total_frames >= frames_per_chunk:

            audio_data = np.concatenate(audio_buffer, axis=0)
            audio_buffer = []

            # FIX: DO NOT flatten blindly
            audio_data = audio_data.reshape(-1)

            segments, info = model.transcribe(
                audio_data,
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=800),  # FIX: more stable
                language='en',
                beam_size=1
            )

            for segment in segments:

                text = segment.text.strip()

                # FIX: remove duplicates
                if not text or text == last_text:
                    continue

                last_text = text

                print(text, flush=True)

# ---------------------------
threading.Thread(target=recorder, daemon=True).start()
transcriber()