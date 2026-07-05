const { getRoomId } = require("./session");
const { setSocket, getSocket } = require("./common");

function connectToSignalingServer() {

    const port = process.env.PORT || 4011;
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

        const message = JSON.parse(event.data);
        console.log("SERVER:", message);

    };

    socket.onerror = (err) => {
        console.error("WebSocket Error:", err);
    };

    socket.onclose = () => {
        console.log("Disconnected from signaling server. Reconnecting in 3s...");
        // Reconnect on drop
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