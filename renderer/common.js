let socket = null;

function setSocket(ws) {
    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.close();
    }
    socket = ws;
}

function getSocket() {
    if (!socket) {
        console.warn("No socket set yet.");
    }
    return socket;
}

module.exports = {
    setSocket,
    getSocket
};
