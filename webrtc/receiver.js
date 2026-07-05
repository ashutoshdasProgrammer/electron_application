// webrtc/receiver.js
const { createPeerConnection, createAnswer } = require("./peer");

async function startReceiver(socket, roomId, onTrack) {
    const pc = createPeerConnection(socket, roomId, onTrack);

    // Wait for remote offer, then respond
    socket.onmessage = async (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === "session-description" && msg.sdp.type === "offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await createAnswer(pc, socket, roomId);
        } else if (msg.type === "ice-candidate") {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch (err) {
                console.error("Error adding ICE candidate:", err);
            }
        }
    };

    return pc;
}

module.exports = {
    startReceiver
};
