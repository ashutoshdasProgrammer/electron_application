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
// CLIPBOARD AI TRIGGER (Ctrl+Shift+Z)
// Adds instruction: "give the correct answer and the explanation of it"
// ------------------------------
async function sendClipBoardToAI() {

    const copiedText = clipboard.readText().trim();

    if (!copiedText) {
        console.log("[Clipboard] Nothing in clipboard.");
        return;
    }

    // Append instruction so AI always gives answer + explanation
    const prompt =
        `${copiedText}\n\nGive the correct answer and a clear explanation of it.`;

    console.log("\n[Clipboard] Sending to AI:\n", prompt);

    // Signal mobile: new response starting
    sendToMobile({ type: "start", source: "clipboard" });

    let buffer = "";

    try {

        await sendToAI(prompt, (chunk) => {

            process.stdout.write(chunk);

            buffer += chunk;

            sendToMobile({
                type: "stream",
                text: buffer
            });

        });

    } catch (err) {
        console.error("[Clipboard] AI ERROR:", err);
    }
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

            currentSentence += " " + clean;

            if (silenceTimer) clearTimeout(silenceTimer);

            silenceTimer = setTimeout(async () => {

                if (isProcessingAI) return;

                const textToSend = currentSentence.trim();
                if (!textToSend) return;

                isProcessingAI = true;
                currentSentence = "";

                console.log("\n[Voice → AI]:", textToSend);

                // Signal mobile: new response starting
                sendToMobile({ type: "start", source: "voice" });

                try {

                    let buffer = "";

                    await sendToAI(textToSend, (chunk) => {

                        process.stdout.write(chunk);

                        buffer += chunk;

                        sendToMobile({
                            type: "stream",
                            text: buffer
                        });

                    });

                } catch (err) {
                    console.error("[Voice] AI ERROR:", err);
                }

                isProcessingAI = false;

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