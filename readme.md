                                     Electron App
                                          │
                                          │
                                 app.whenReady()
                                          │
                                          ▼
                           startPythonProcesses()
                                          │
                    ┌─────────────────────┴─────────────────────┐
                    │                                           │
                    ▼                                           ▼
      Spawn capture_interviewer_sound.py          Spawn transcriber.py
                    │                                           │
                    │                                           │
                    ▼                                           ▼
          Python Process #1                          Python Process #2
          (Audio Capture)                             (Transcriber)
                    │                                           ▲
                    │                                           │
                    │ stdin (unused)                            │ stdin
                    │                                           │
                    ▼                                           │
        Open Stereo Mix (Loopback)                              │
                    │                                           │
                    ▼                                           │
        Start soundcard.recorder()                              │
                    │                                           │
                    ▼                                           │
             Infinite while loop                                │
                    │                                           │
                    ▼                                           │
      recorder.record(100ms worth of audio)                     │
                    │                                           │
                    ▼                                           │
         Store chunk in Python buffer                           │
                    │                                           │
                    │                                           │
          50 chunks collected?                                  │
                    │                                           │
          ┌─────────┴─────────┐                                 │
          │                   │                                 │
          │                   │                                 │
         No                  Yes                                │
          ▼                   ▼                                 │
   Continue recording   Concatenate 50 chunks                   │
                                │                               │
                                ▼                               │
                     5 seconds of audio                         │
                                │                               │
                                ▼                               │
                     Convert to float32                         │
                                │                               │
                                ▼                               │
                     Convert to bytes                           │
                                │                               │
                                ▼                               │
                     Calculate byte length                      │
                                │                               │
                                ▼                               │
          Write 4-byte length to stdout                         │
                                │                               │
                                ▼                               │
           Write raw audio bytes to stdout                      │
                                │                               │
                                ▼                               │
                       Flush stdout                             │
                                │                               │
                                ▼                               │
                  Electron receives stdout                      │
                                │                               │
                                ▼                               │
              captureProcess.stdout.on("data")                  │
                                │                               │
                                ▼                               │
              Append incoming bytes to pending Buffer           │
                                │                               │
                                ▼                               │
              Enough bytes for length header?                   │
                                │                               │
                    ┌───────────┴────────────┐                  │
                    │                        │                  │
                   No                       Yes                 │
                    │                        │                  │
                    ▼                        ▼                  │
          Wait for more data         Read 4-byte length         │
                                             │                  │
                                             ▼                  │
                           Complete packet available?           │
                                             │                  │
                                ┌────────────┴──────────┐       │
                                │                       │       │
                               No                      Yes      │
                                │                       │       │
                                ▼                       ▼       │
                      Wait for more bytes        Extract audio  │ 
                                                        │       │
                                                        ▼       │
                                         transcriber.stdin.write(audio)
                                                        │
                                                        ▼
                                   transcriber.py reads stdin
                                                        │
                                                        ▼
                                     Convert bytes → NumPy
                                                        │
                                                        ▼
                                    Stereo → Mono conversion
                                                        │
                                                        ▼
                                  WhisperModel.transcribe(audio)
                                                        │
                                                        ▼
                                      Transcript generated
                                                        │
                                                        ▼
                               print(transcript, flush=True)
                                                        │
                                                        ▼
                              Electron receives transcript
                                                        │
                                                        ▼
                              Send transcript to Renderer
                                                        │
                                                        ▼
                             Renderer displays transcript



problem name: ai request concurrency management
