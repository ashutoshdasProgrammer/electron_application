// webrtc/ice.js
// ICE candidate and session description helpers for RTCPeerConnection

/**
 * Attach local ICE handler to forward candidates to signaling server.
 * @param {RTCPeerConnection} pc
 * @param {WebSocket} socket
 * @param {string} roomId
 */
function attachLocalIceHandler(pc, socket, roomId, sendIceCandidateFn) {
    pc.onicecandidate = (event) => {
        if (event.candidate) {
            try {
                sendIceCandidateFn(socket, roomId, event.candidate);
            } catch (err) {
                console.warn("[webrtc/ice] failed to send ICE candidate:", err);
            }
        }
    };
}

/**
 * Safely add a remote ICE candidate to the peer connection.
 * @param {RTCPeerConnection} pc
 * @param {Object} candidateObj
 */
async function applyRemoteIce(pc, candidateObj) {
    if (!candidateObj) return;
    try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateObj));
    } catch (err) {
        console.warn("[webrtc/ice] addIceCandidate failed:", err);
    }
}

/**
 * Handle incoming session description (offer/answer).
 * Returns true if the description was an offer (caller should create answer).
 * @param {RTCPeerConnection} pc
 * @param {Object} sdpObj
 * @returns {Promise<boolean>}
 */
async function handleSessionDescription(pc, sdpObj) {
    if (!sdpObj || !sdpObj.type) return false;
    try {
        const desc = new RTCSessionDescription(sdpObj);
        await pc.setRemoteDescription(desc);
        return sdpObj.type === "offer";
    } catch (err) {
        console.error("[webrtc/ice] handleSessionDescription error:", err);
        return false;
    }
}

module.exports = {
    attachLocalIceHandler,
    applyRemoteIce,
    handleSessionDescription
};
