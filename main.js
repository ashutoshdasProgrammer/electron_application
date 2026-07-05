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
let conversationHistory = [];

// ------------------------------
// RELAY TO MOBILE
// ------------------------------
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
    trayIcon = new Tray(path.join(__dirname, "public", "icon.png"));

    const trayContext = Menu.buildFromTemplate([
        { label: "Show Control Panel", click: () => win?.show() },
        { label: "Hide Control Panel", click: () => win?.hide() },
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
// ACTIVE REQUEST STATE
// ------------------------------
let activeAbortController = null;
let activeQuestion = "";
let activeBuffer = "";

// ------------------------------
// CLIPBOARD AI TRIGGER
// ------------------------------
async function sendClipBoardToAI() {
    const copiedText = clipboard.readText().trim();
    if (!copiedText) {
        console.log("[Clipboard] Nothing in clipboard.");
        return;
    }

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

    const prompt = `${copiedText}\n\nGive the correct answer and a clear explanation of it.`;
    console.log("\n[Clipboard] Sending to AI:\n", prompt);

    sendToMobile({ type: "new-answer", source: "clipboard" });

    try {
        const result = await sendToAI(prompt, (chunk) => {
            process.stdout.write(chunk);
            activeBuffer += chunk;
            sendToMobile({ type: "stream", text: activeBuffer });
        }, conversationHistory, activeAbortController.signal);

        if (result && activeAbortController && !activeAbortController.signal.aborted) {
            conversationHistory.push({ question: copiedText, answer: result });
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
// RESET EVERYTHING
// ------------------------------
function resetEverything() {
    console.log("\n[Reset] Ctrl+Shift+X pressed — clearing everything...\n");

    if (activeAbortController) {
        activeAbortController.abort();
        activeAbortController = null;
    }

    sendToMobile({ type: "clear" });
    conversationHistory = [];
    stdoutBuffer = "";
    currentSentence = "";
    if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
    }
    activeQuestion = "";
    activeBuffer = "";
    isProcessingAI = false;

    stopPythonProcess();
    startPythonProcesses();

    console.log("[Reset] Everything cleared, listening restarted.\n");
}

// ------------------------------
// PYTHON / WHISPER PIPELINE
// ------------------------------
function startPythonProcesses() {
    const pythonFile = path.join(__dirname, "python_files", "audio_capture.py");
    pythonProcess = spawn(process.platform === "win32" ? "python" : "python3", [pythonFile]);

    pythonProcess.stdout.on("data", (data) => {
        stdoutBuffer += data.toString();
        const lines = stdoutBuffer.split("\n");
        stdoutBuffer = lines.pop();

        for (const line of lines) {
            const clean = line.trim();
            if (!clean) continue;

            console.log("[Whisper]:", clean);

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
                sendToMobile({ type: "new-answer", source: "voice" });

                try {
                    const result = await sendToAI(textToSend, (chunk) => {
                        process.stdout.write(chunk);
                        activeBuffer += chunk;
                        sendToMobile({ type: "stream", text: activeBuffer });
                    }, conversationHistory, activeAbortController.signal);

                    if (result && activeAbortController && !activeAbortController.signal.aborted) {
                        conversationHistory.push({ question: textToSend, answer: result });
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
}

// STOP PYTHON PROCESS
function stopPythonProcess(){
    if(pythonProcess){
        pythonProcess.kill("SIGTERM");
        pythonProcess = null;
    }
}

app.whenReady().then(() => {
    createWindow();
    createTrayMenu();

    globalShortcut.register("Control+Shift+H", () => {
        if (win) {
            win.isVisible() ? win.hide() : win.show();
        }
    });

    globalShortcut.register("Control+Shift+Z", () => {
        sendClipBoardToAI();
    });

    globalShortcut.register("Control+Shift+X", () => {
        resetEverything();
    });

    startPythonProcesses();
});

app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    stopPythonProcess();
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
