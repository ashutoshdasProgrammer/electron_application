// webrtc/sender.js
const { createPeerConnection, createOffer } = require("./peer");

async function startSender(socket, roomId, localStream, onTrack) {
    const pc = createPeerConnection(socket, roomId, onTrack);

    // Add local tracks
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    // Create and send offer
    await createOffer(pc, socket, roomId);

    return pc;
}

module.exports = {
    startSender
};
