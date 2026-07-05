// webrtc/peer.js
// Create and configure RTCPeerConnection, integrate ICE and datachannel helpers

const { sendIceCandidate, sendSessionDescription } = require("./common");
const { attachLocalIceHandler, applyRemoteIce, handleSessionDescription } = require("./ice");
const { createDataChannel, listenForDataChannel } = require("./datachannel");
const state = require("./state");

/**
 * Create a configured RTCPeerConnection.
 * @param {WebSocket} socket - signaling socket
 * @param {string} roomId
 * @param {(stream:MediaStream)=>void} onTrack
 * @param {Object} [config] - optional RTCConfiguration
 * @returns {RTCPeerConnection}
 */
function createPeerConnection(socket, roomId, onTrack = () => {}, config = {}) {
    const pc = new RTCPeerConnection(config);

    // Forward local ICE candidates to signaling server
    attachLocalIceHandler(pc, socket, roomId, sendIceCandidate);

    // When remote track arrives
    pc.ontrack = (event) => {
        if (onTrack) {
            // prefer event.streams[0] if available
            const stream = (event.streams && event.streams[0]) || new MediaStream(event.track ? [event.track] : []);
            onTrack(stream);
        }
    };

    // When remote creates a data channel
    listenForDataChannel(pc, (dc) => {
        state.setDataChannel(roomId, dc);
    });

    // Save pc in state for later access
    state.setPeerConnection(roomId, pc);

    return pc;
}

/**
 * Create an offer, set local description, and send via signaling.
 * @param {RTCPeerConnection} pc
 * @param {WebSocket} socket
 * @param {string} roomId
 */
async function createOffer(pc, socket, roomId) {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSessionDescription(socket, roomId, offer);
}

/**
 * Create an answer, set local description, and send via signaling.
 * @param {RTCPeerConnection} pc
 * @param {WebSocket} socket
 * @param {string} roomId
 */
async function createAnswer(pc, socket, roomId) {
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendSessionDescription(socket, roomId, answer);
}

/**
 * Handle incoming signaling messages (sdp/ice) for this peer.
 * Use this in your socket.onmessage handler.
 * @param {RTCPeerConnection} pc
 * @param {WebSocket} socket
 * @param {Object} message
 */
async function handleSignalingMessage(pc, socket, message) {
    if (!message || !message.type) return;

    if (message.type === "session-description" && message.sdp) {
        const needsAnswer = await handleSessionDescription(pc, message.sdp);
        if (needsAnswer) {
            // remote was an offer; create and send answer
            await createAnswer(pc, socket, message.room);
        }
    } else if (message.type === "ice-candidate" && message.candidate) {
        await applyRemoteIce(pc, message.candidate);
    }
}

module.exports = {
    createPeerConnection,
    createOffer,
    createAnswer,
    handleSignalingMessage
};
