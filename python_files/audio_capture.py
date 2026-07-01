import sounddevice as sd
import numpy as np
import queue
import threading
from faster_whisper import WhisperModel

model_size = "tiny.en"

sample_rate = 16000
block_duration = 0.5
chunk_duration = 2
channels = 1

frames_per_block = int(sample_rate * block_duration)
frames_per_chunk = int(sample_rate * chunk_duration)

audio_queue = queue.Queue()
audio_buffer = []

model = WhisperModel(model_size, device="cpu", compute_type="int8")

# --- STEREO MIX UTILITY ---
def get_stereo_mix_device():
    """Scans all audio host APIs to locate the 'Stereo Mix' index."""
    devices = sd.query_devices()
    for idx, d in enumerate(devices):
        # Look for 'stereo mix' or hardware equivalents like 'what u hear' / 'waveout mix'
        name = d['name'].lower()
        if ('stereo mix' in name or 'what u hear' in name or 'waveout mix' in name):
            # Ensure it is treated as an input/capture stream
            if d['max_input_channels'] > 0:
                return idx
                
    # If not found automatically, print devices to help you troubleshoot
    # print("'Stereo Mix' not detected automatically. Available devices:")
    print(sd.query_devices())
    # raise RuntimeError("Stereo Mix device not found. See list above to find the correct index.")

try:
    SYSTEM_AUDIO_DEVICE = get_stereo_mix_device()
    # print(f"Target acquired! Using Stereo Mix device index: {SYSTEM_AUDIO_DEVICE}")
except RuntimeError as e:
    print(e)
    # You can force a hardcoded index if you see it in the printed list
    # SYSTEM_AUDIO_DEVICE = 1 
    exit()
# ---------------------------

def audio_callback(indata, frames, time, status):
    if status:
        print(f"Status error: {status}")
    audio_queue.put(indata.copy())

def recorder():
    # MODIFIED: Input stream now explicitly targets the Stereo Mix device index
    with sd.InputStream(
        samplerate=sample_rate, 
        channels=channels, 
        blocksize=frames_per_block, 
        device=SYSTEM_AUDIO_DEVICE, 
        callback=audio_callback
    ):
        while True:
            sd.sleep(100)

def transcriber():
    global audio_buffer
    while True:
        block = audio_queue.get()
        audio_buffer.append(block)

        total_frames = sum(len(b) for b in audio_buffer)
        if total_frames >= frames_per_chunk:
            audio_data = np.concatenate(audio_buffer, axis=0)
            audio_buffer = []

            segments, info = model.transcribe(
                audio_data.flatten(),
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=500),
                language='en',
                beam_size=1
            )

            for segment in segments:
                print(segment.text, flush=True)

# start thread
threading.Thread(target=recorder, daemon=True).start()
transcriber()
