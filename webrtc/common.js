// webrtc/common.js
// Helpers to send signaling messages over a WebSocket

/**
 * Send an ICE candidate to the signaling server.
 * @param {WebSocket} socket - open WebSocket to signaling server
 * @param {string} roomId
 * @param {RTCIceCandidate|Object} candidate
 */
function sendIceCandidate(socket, roomId, candidate) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try {
        socket.send(JSON.stringify({
            type: "ice-candidate",
            room: roomId,
            candidate
        }));
    } catch (err) {
        console.error("[webrtc/common] sendIceCandidate error:", err);
    }
}

/**
 * Send a session description (offer/answer) to the signaling server.
 * @param {WebSocket} socket
 * @param {string} roomId
 * @param {RTCSessionDescriptionInit|Object} description
 */
function sendSessionDescription(socket, roomId, description) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try {
        socket.send(JSON.stringify({
            type: "session-description",
            room: roomId,
            sdp: description
        }));
    } catch (err) {
        console.error("[webrtc/common] sendSessionDescription error:", err);
    }
}

module.exports = {
    sendIceCandidate,
    sendSessionDescription
};
