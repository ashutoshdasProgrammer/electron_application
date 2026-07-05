// webrtc/receiver.js
// Helper to start receiver: wait for remote offer via signaling, set remote desc, create answer, and handle ICE

const { createPeerConnection, createAnswer, handleSignalingMessage } = require("./peer");
const state = require("./state");

/**
 * Start receiver: create peer connection and wire socket message handling.
 * The socket.onmessage handler should call this module's `attachSocketHandler`
 * or you can pass the socket and this will attach a temporary handler.
 *
 * @param {WebSocket} socket
 * @param {string} roomId
 * @param {(stream:MediaStream)=>void} onTrack
 * @param {Object} [pcConfig]
 * @returns {RTCPeerConnection}
 */
function startReceiver(socket, roomId, onTrack = () => {}, pcConfig = {}) {
    const pc = createPeerConnection(socket, roomId, onTrack, pcConfig);
    state.setPeerConnection(roomId, pc);

    // Attach a socket message handler that delegates to peer.handleSignalingMessage
    // Note: If you already have a global socket.onmessage, call peer.handleSignalingMessage from there instead.
    const handler = async (event) => {
        let msg;
        try {
            msg = JSON.parse(event.data);
        } catch (err) {
            console.warn("[webrtc/receiver] invalid JSON:", event.data);
            return;
        }

        // Only handle messages for this room
        if (msg.room && msg.room !== roomId) return;

        // Delegate to peer handler (handles sdp and ice)
        await handleSignalingMessage(pc, socket, msg);
    };

    // If socket already has an onmessage, we don't overwrite it; instead attach a listener if possible.
    // WebSocket in browser supports only one onmessage; to be safe, we add an event listener if available.
    if (socket.addEventListener) {
        socket.addEventListener("message", handler);
    } else {
        // fallback: overwrite (only if you control socket usage)
        socket.onmessage = handler;
    }

    return pc;
}

module.exports = {
    startReceiver
};
