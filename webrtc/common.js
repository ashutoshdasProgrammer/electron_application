// webrtc/common.js

/**
 * Send ICE candidate to signaling server
 */
function sendIceCandidate(socket, roomId, candidate) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({
        type: "ice-candidate",
        room: roomId,
        candidate
    }));
}

/**
 * Send SDP offer/answer to signaling server
 */
function sendSessionDescription(socket, roomId, description) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({
        type: "session-description",
        room: roomId,
        sdp: description
    }));
}

module.exports = {
    sendIceCandidate,
    sendSessionDescription
};
