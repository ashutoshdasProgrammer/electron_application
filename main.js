
require("dotenv").config();
const { app, BrowserWindow, globalShortcut, Tray, Menu, clipboard } = require("electron");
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
// CLIPBOARD
// ------------------------------
function sendClipBoardToGemini() {
    const copiedText = clipboard.readText();

    sendToAI(copiedText, (chunk) => {
        process.stdout.write(chunk);
    });
}

// ------------------------------
// PYTHON PIPELINE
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
            console.log(line);

            currentSentence += " " + clean;

            if (silenceTimer) clearTimeout(silenceTimer);

            silenceTimer = setTimeout(async () => {

                if (isProcessingAI) return;

                const textToSend = currentSentence.trim();
                if (!textToSend) return;

                isProcessingAI = true;

                currentSentence = "";

                try {
                    const answer = await sendToAI(textToSend, (chunk) => {
                        process.stdout.write(chunk);
                    });

                    console.log("\nFINAL ANSWER:\n", answer);

                } catch (err) {
                    console.error("AI ERROR:", err);
                }

                isProcessingAI = false;

            }, silenceDelay);
        }
    });

    pythonProcess.stderr.on("data", (data) => {
        console.error(data.toString());
    });

    pythonProcess.on("close", () => {
        pythonProcess = null;
    });

    pythonProcess.on("error", (err) => {
        console.error(err);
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

    globalShortcut.register("Control+Shift+Z", () => {
        sendClipBoardToGemini();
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