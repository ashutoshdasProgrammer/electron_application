const { app, BrowserWindow, globalShortcut, Tray, Menu } = require('electron');
// const { PythonShell } = require('python-shell');
const { spawn } = require('child_process');
const path = require('path');
const { stdout } = require('process');

let win;
let trayIcon;

let captureProcess;
let transcribeProcess;

// const pyshell = new PythonShell("audio_detection.py");
const createWindow = () => {
    win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true, // webpage can access node
            contextIsolation: false // two worlds can modify each other
        }
    });
    win.loadFile('./index.html')
};

const createTrayMenu = () => {
    console.log(__dirname)
    trayIcon = new Tray(path.join(__dirname, './public/icon.png'));
    const trayContext = Menu.buildFromTemplate([
        {
            label: "Show Control Panel",
            click: () => {
                if (win) win.show();
            }
        },

        {
            label: "Hide Control Panel",
            click: () => {
                if (win) win.hide();
            }
        },

        { type: "separator" },

        {
            label: "Terminate app completely",
            click: () => {
                app.isQuitting = true,
                    app.quit();
            }
        }
    ]);

    trayIcon.setContextMenu(trayContext);

    trayIcon.on('double-click', () => {
        if (win && win.isVisible()) {
            win.hide();
        } else {
            win.show();
        }
    })
}

/**
 * - copy the text from the clipboard
 * - ask ai about the answer
 * - return the answer
 */
function sendClipBoardToGemini() {
    const copiedText = clipboard.readText();
    console.log('will work on it later');
}

function startPythonProcesses() {
    let stdoutBuffer = "";
    const pythonFile = path.join(
        __dirname,
        "python_files",
        "audio_capture.py"
    );
    pythonProcess = spawn('python', [ pythonFile ]);

    pythonProcess.stdout.on("data", (data)=>{
        stdoutBuffer += data.toString();
        let lines = stdoutBuffer.split("\n");
        stdoutBuffer = lines.pop(); // Keep the last incomplete line in the buffer

        lines.forEach((line) =>{
            line = line.trim();
            if(!line) return;
            // send to ai here
            console.log("ashutosh it is working", line)
        });
    })

    // any python error comes here
    pythonProcess.stderr.on("data", (data) => {
        console.error("Python error:");
        console.error(data.toString());
    })

    // detect if python exist
    pythonProcess.on("close", (code)=> {
        pythonProcess = null;
    });

    // detect spawn errors
    pythonProcess.on("error", (err) => {
        console.error(err);
    })

}

function stopPythonProcess(){
    if(!pythonProcess)
        return;

    pythonProcess.kill();
    pythonProcess = null;
}


app.whenReady().then(() => {
    createWindow();
    createTrayMenu();
    startPythonProcesses();

    // activation of stealth mode
    const gscut_stealth = globalShortcut.register('Control+Shift+H', () => {
        if (win.isVisible())
            win.hide();
        else
            win.show();
    });

    // activation of clipboard
    const gscut_clipboard = globalShortcut.register('Control+Shift+Z', () => {
        sendClipBoardToGemini();
    });


});

// before quitting do these
app.on("before-quit", () => {
    stopPythonProcess()
})

app.on("window-all-closed", () => {

    if (pyshell) {
        pyshell.terminate();
    }

    if (process.platform !== "win32") {
        app.quit();
    }

});