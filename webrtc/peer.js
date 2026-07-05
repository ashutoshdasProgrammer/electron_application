// webrtc/peer.js
const { sendIceCandidate, sendSessionDescription } = require("./common");

function createPeerConnection(socket, roomId, onTrack) {
    const pc = new RTCPeerConnection();

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            sendIceCandidate(socket, roomId, event.candidate);
        }
    };

    pc.ontrack = (event) => {
        if (onTrack) onTrack(event.streams[0]);
    };

    return pc;
}

async function createOffer(pc, socket, roomId) {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSessionDescription(socket, roomId, offer);
}

async function createAnswer(pc, socket, roomId) {
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendSessionDescription(socket, roomId, answer);
}

module.exports = {
    createPeerConnection,
    createOffer,
    createAnswer
};
