const { getRoomId } = require("./session");
const { setSocket, getSocket } = require("./common");

function connectToSignalingServer() {
    // Match signaling/server.js (default 3000)
    const port = process.env.PORT || 3000;

    // Connect to localhost since signaling server runs on same machine
    const socket = new WebSocket(`ws://localhost:${port}`);

    socket.onopen = () => {
        console.log("Connected to signaling server.");
        setSocket(socket);

        socket.send(JSON.stringify({
            type: "desktop-register",
            room: getRoomId()
        }));
    };

    socket.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);
            console.log("SERVER:", message);
        } catch (err) {
            console.error("Invalid message from server:", event.data);
        }
    };

    socket.onerror = (err) => {
        console.error("WebSocket Error:", err.message || err);
    };

    socket.onclose = () => {
        console.log("Disconnected from signaling server. Reconnecting in 3s...");
        setTimeout(connectToSignalingServer, 3000);
    };
}

/**
 * Send a payload to the mobile client via the signaling relay.
 * Called from renderer.js via ipcRenderer "send-to-mobile".
 */
function relayToMobile(data) {
    const socket = getSocket();

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        console.warn("Socket not ready, dropping relay.");
        return;
    }

    socket.send(JSON.stringify({
        type: "relay-mobile",
        payload: data
    }));
}

module.exports = {
    connectToSignalingServer,
    relayToMobile
};
