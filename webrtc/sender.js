// webrtc/sender.js
// Helper to start sending local media (microphone/camera) to remote peer

const { createPeerConnection, createOffer } = require("./peer");
const { createDataChannel } = require("./datachannel");
const state = require("./state");

/**
 * Start sender: attach local stream tracks, create data channel (optional), and create offer.
 * @param {WebSocket} socket
 * @param {string} roomId
 * @param {MediaStream} localStream
 * @param {(stream:MediaStream)=>void} onTrack - remote track handler
 * @param {Object} [pcConfig] - optional RTCConfiguration
 * @returns {RTCPeerConnection}
 */
async function startSender(socket, roomId, localStream, onTrack = () => {}, pcConfig = {}) {
    const pc = createPeerConnection(socket, roomId, onTrack, pcConfig);

    // Add local tracks
    if (localStream && localStream.getTracks) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
        state.setLocalStream(roomId, localStream);
    }

    // Create a data channel for control/messages
    const dc = createDataChannel(pc, "webrtc-data", (msg) => {
        // default onMessage - you can override by reading state.getDataChannel(roomId)
        console.log("[webrtc/sender] datachannel message:", msg);
    }, () => {
        console.log("[webrtc/sender] datachannel open");
    }, () => {
        console.log("[webrtc/sender] datachannel close");
    });

    state.setDataChannel(roomId, dc);

    // Create and send offer
    await createOffer(pc, socket, roomId);

    return pc;
}

module.exports = {
    startSender
};
