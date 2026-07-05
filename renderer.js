const qrcode = require("qrcode");
const { ipcRenderer } = require("electron");
const { connectToSignalingServer, relayToMobile } = require("./renderer/websocket");
const { getRoomId } = require("./renderer/session");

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

    // Fallback to localhost if ipaddress not set
    const ip = process.env.ipaddress;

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
