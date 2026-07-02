let socket = null;

function setSocket(ws) {
    socket = ws;
}

function getSocket() {
    return socket;
}

module.exports = {
    setSocket,
    getSocket
};