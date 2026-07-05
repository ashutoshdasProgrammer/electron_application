require("dotenv").config();

const {
    app,
    BrowserWindow,
    globalShortcut,
    Tray,
    Menu,
    ipcMain,
    clipboard
} = require("electron");

const { spawn } = require("child_process");
const path = require("path");

// Boot the signaling server in-process (HTTP + WebSocket on port 3000)
require("./signaling/server");

const { sendToAI } = require("./ai/router");

let win;
let trayIcon;

let stdoutBuffer = "";
let currentSentence = "";
let silenceTimer = null;
let pythonProcess = null;

let isProcessingAI = false;

const silenceDelay = 3000;

// ------------------------------
// CONVERSATION HISTORY (keeps context across questions)
// ------------------------------
let conversationHistory = [];

// ------------------------------
// RELAY TO MOBILE (via renderer IPC)
// ------------------------------
// The renderer process owns the WebSocket connection with the correct roomId.
// We send chunks to it via IPC and it relays them to the mobile client.
function sendToMobile(data) {

    if (win && !win.isDestroyed()) {
        win.webContents.send("send-to-mobile", data);
    }
}

// ------------------------------
// WINDOW
// ------------------------------
const createWindow = () => {

    win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    win.webContents.on("did-finish-load", () => {

        win.webContents.send("session-ready", {});

    });

    win.loadFile("./index.html");
};

// ------------------------------
// TRAY MENU
// ------------------------------
const createTrayMenu = () => {

    trayIcon = new Tray(path.join(__dirname, "./public/icon.png"));

    const trayContext = Menu.buildFromTemplate([
        {
            label: "Show Control Panel",
            click: () => win?.show()
        },
        {
            label: "Hide Control Panel",
            click: () => win?.hide()
        },
        { type: "separator" },
        {
            label: "Quit",
            click: () => {
                app.isQuitting = true;
                app.quit();
            }
        }
    ]);

    trayIcon.setContextMenu(trayContext);

    trayIcon.on("double-click", () => {
        if (win) {
            win.isVisible() ? win.hide() : win.show();
        }
    });
};

// ------------------------------
// ACTIVE REQUEST STATE (for cancellation)
// ------------------------------
let activeAbortController = null;
let activeQuestion = "";
let activeBuffer = "";

// ------------------------------
// CLIPBOARD AI TRIGGER (Ctrl+Shift+Z)
// Adds instruction: "give the correct answer and the explanation of it"
// ------------------------------
async function sendClipBoardToAI() {

    const copiedText = clipboard.readText().trim();

    if (!copiedText) {
        console.log("[Clipboard] Nothing in clipboard.");
        return;
    }

    // Cancel any active AI request before starting a new one
    if (activeAbortController) {
        activeAbortController.abort();
        if (activeQuestion && activeBuffer) {
            conversationHistory.push({
                question: activeQuestion,
                answer: activeBuffer + " [interrupted]"
            });
        }
    }

    activeAbortController = new AbortController();
    activeQuestion = copiedText;
    activeBuffer = "";
    isProcessingAI = true;

    // Append instruction so AI always gives answer + explanation
    const prompt =
        `${copiedText}\n\nGive the correct answer and a clear explanation of it.`;

    console.log("\n[Clipboard] Sending to AI:\n", prompt);

    // Signal mobile: new answer card is starting (append, don't replace)
    sendToMobile({ type: "new-answer", source: "clipboard" });

    try {

        const result = await sendToAI(prompt, (chunk) => {

            process.stdout.write(chunk);

            activeBuffer += chunk;

            sendToMobile({
                type: "stream",
                text: activeBuffer
            });

        }, conversationHistory, activeAbortController.signal);

        // Store in conversation history for context
        if (result && activeAbortController && !activeAbortController.signal.aborted) {
            conversationHistory.push({
                question: copiedText,
                answer: result
            });
        }

    } catch (err) {
        if (err.message === "Aborted" || activeAbortController?.signal.aborted) {
            console.log("[Clipboard] AI request aborted.");
        } else {
            console.error("[Clipboard] AI ERROR:", err);
        }
    } finally {
        activeAbortController = null;
        activeQuestion = "";
        activeBuffer = "";
        isProcessingAI = false;
    }
}

// ------------------------------
// RESET EVERYTHING (Ctrl+Shift+X)
// Clear mobile, clear context, restart audio listener
// ------------------------------
function resetEverything() {

    console.log("\n[Reset] Ctrl+Shift+X pressed — clearing everything...\n");

    // 1. Abort any active AI request
    if (activeAbortController) {
        activeAbortController.abort();
        activeAbortController = null;
    }

    // 2. Tell mobile to clear all answer cards
    sendToMobile({ type: "clear" });

    // 3. Clear conversation history (AI context)
    conversationHistory = [];

    // 4. Clear audio buffers
    stdoutBuffer = "";
    currentSentence = "";
    if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
    }
    activeQuestion = "";
    activeBuffer = "";
    isProcessingAI = false;

    // 5. Kill and restart Python audio capture
    stopPythonProcess();
    startPythonProcesses();

    console.log("[Reset] Everything cleared, listening restarted.\n");
}

// ------------------------------
// PYTHON / WHISPER PIPELINE
// Captures system audio → Whisper transcribes → sends to AI
// ------------------------------
function startPythonProcesses() {

    const pythonFile = path.join(__dirname, "python_files", "audio_capture.py");

    pythonProcess = spawn("python", [pythonFile]);

    pythonProcess.stdout.on("data", (data) => {

        stdoutBuffer += data.toString();

        const lines = stdoutBuffer.split("\n");
        stdoutBuffer = lines.pop();

        for (const line of lines) {

            const clean = line.trim();
            if (!clean) continue;

            console.log("[Whisper]:", clean);

            // New sound has arrived! Let's abort active AI if processing
            if (isProcessingAI && activeAbortController) {
                console.log("[Voice] New sound detected during streaming. Aborting active AI...");
                activeAbortController.abort();
                if (activeQuestion && activeBuffer) {
                    conversationHistory.push({
                        question: activeQuestion,
                        answer: activeBuffer + " [interrupted]"
                    });
                }
                activeAbortController = null;
                activeQuestion = "";
                activeBuffer = "";
                isProcessingAI = false;
            }

            currentSentence += " " + clean;

            if (silenceTimer) clearTimeout(silenceTimer);

            silenceTimer = setTimeout(async () => {

                if (isProcessingAI) return;

                const textToSend = currentSentence.trim();
                if (!textToSend) return;

                activeAbortController = new AbortController();
                activeQuestion = textToSend;
                activeBuffer = "";
                isProcessingAI = true;
                currentSentence = "";

                console.log("\n[Voice → AI]:", textToSend);

                // Signal mobile: new answer card is starting (append, don't replace)
                sendToMobile({ type: "new-answer", source: "voice" });

                try {

                    const result = await sendToAI(textToSend, (chunk) => {

                        process.stdout.write(chunk);

                        activeBuffer += chunk;

                        sendToMobile({
                            type: "stream",
                            text: activeBuffer
                        });

                    }, conversationHistory, activeAbortController.signal);

                    // Store in conversation history for context
                    if (result && activeAbortController && !activeAbortController.signal.aborted) {
                        conversationHistory.push({
                            question: textToSend,
                            answer: result
                        });
                    }

                } catch (err) {
                    if (err.message === "Aborted" || activeAbortController?.signal.aborted) {
                        console.log("[Voice] AI request aborted by new sound.");
                    } else {
                        console.error("[Voice] AI ERROR:", err);
                    }
                } finally {
                    activeAbortController = null;
                    activeQuestion = "";
                    activeBuffer = "";
                    isProcessingAI = false;
                }

            }, silenceDelay);
        }
    });

    pythonProcess.stderr.on("data", (data) => {
        const msg = data.toString().trim();
        if (msg) console.error("[Python]:", msg);
    });

    pythonProcess.on("close", () => {
        console.log("[Python] Process exited.");
        pythonProcess = null;
    });

    pythonProcess.on("error", (err) => {
        console.error("[Python] Spawn error:", err);
    });
}

// ------------------------------
// STOP PYTHON
// ------------------------------
function stopPythonProcess() {

    if (pythonProcess) {
        pythonProcess.kill();
        pythonProcess = null;
    }
}

// ------------------------------
// APP LIFECYCLE
// ------------------------------
app.whenReady().then(() => {

    createWindow();
    createTrayMenu();

    globalShortcut.register("Control+Shift+H", () => {
        if (win) {
            win.isVisible() ? win.hide() : win.show();
        }
    });

    // Ctrl+Shift+Z → read clipboard, ask AI, show on mobile
    globalShortcut.register("Control+Shift+Z", () => {
        sendClipBoardToAI();
    });

    // Ctrl+Shift+X → clear everything, restart listening
    globalShortcut.register("Control+Shift+X", () => {
        resetEverything();
    });

    startPythonProcesses();
});

app.on("before-quit", () => {
    stopPythonProcess();
});

app.on("window-all-closed", () => {
    if (process.platform !== "win32") {
        app.quit();
    }
});