const qrcode = require("qrcode");
const { ipcRenderer } = require("electron");
const { connectToSignalingServer, relayToMobile } = require("./renderer/websocket");
const { getRoomId } = require("./renderer/session");
const os = require("os");

function getLocalIP() {
    const interfaces = os.networkInterfaces();
    
    // Prioritize physical adapters by skipping virtual and loopback interfaces
    for (const name of Object.keys(interfaces)) {
        const lowerName = name.toLowerCase();
        if (
            lowerName.includes("virtual") || 
            lowerName.includes("wsl") || 
            lowerName.includes("vethernet") || 
            lowerName.includes("loopback") ||
            lowerName.includes("pseudo")
        ) {
            continue;
        }
        
        for (const net of interfaces[name]) {
            if (net.family === "IPv4" && !net.internal) {
                return net.address;
            }
        }
    }
    
    // Fallback to any non-internal IPv4
    for (const name of Object.keys(interfaces)) {
        for (const net of interfaces[name]) {
            if (net.family === "IPv4" && !net.internal) {
                return net.address;
            }
        }
    }
    
    return "127.0.0.1";
}

document.addEventListener("DOMContentLoaded", async () => {
    const roomId = getRoomId();

    // Connect desktop to signaling server using THIS renderer's roomId
    connectToSignalingServer();

    // Relay AI stream chunks to mobile
    ipcRenderer.on("send-to-mobile", (event, data) => {
        relayToMobile(data);
    });

    ipcRenderer.on("session-ready", () => {
        console.log("SESSION:", roomId);
    });

    // Use same port as signaling/server.js (default 3000)
    const port = process.env.PORT || 3000;

    // Use env variable if specified and not a virtual WSL adapter, otherwise detect local IP dynamically
    let ip = process.env.ipaddress;
    if (!ip || ip === "undefined" || ip === "localhost" || ip === "127.0.0.1" || ip === "172.22.48.1") {
        ip = getLocalIP();
    }

    console.log(`Generated connection URL using IP: ${ip}`);

    const secureMobileEndpoint =
        `http://${ip}:${port}/mobile-client/index.html?room=${roomId}`;

    const canvas = document.getElementById("qr-canvas");
    const ctx = canvas.getContext("2d");

    try {
        const qrDataUrl = await qrcode.toDataURL(secureMobileEndpoint, {
            width: 220,
            margin: 1
        });

        const img = new Image();
        img.src = qrDataUrl;

        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
        };
    } catch (err) {
        console.error("QR generation failed:", err);
    }
});

