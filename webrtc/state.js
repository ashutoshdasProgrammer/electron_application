// webrtc/state.js
// Lightweight in-memory state for peer connections and data channels per room

const rooms = {};

/**
 * Ensure a room entry exists and return it.
 * @param {string} roomId
 */
function ensureRoom(roomId) {
    if (!rooms[roomId]) {
        rooms[roomId] = { pc: null, dataChannel: null, localStream: null };
    }
    return rooms[roomId];
}

function setPeerConnection(roomId, pc) {
    const r = ensureRoom(roomId);
    r.pc = pc;
}

function getPeerConnection(roomId) {
    const r = rooms[roomId];
    return r ? r.pc : null;
}

function setDataChannel(roomId, dc) {
    const r = ensureRoom(roomId);
    r.dataChannel = dc;
}

function getDataChannel(roomId) {
    const r = rooms[roomId];
    return r ? r.dataChannel : null;
}

function setLocalStream(roomId, stream) {
    const r = ensureRoom(roomId);
    r.localStream = stream;
}

function getLocalStream(roomId) {
    const r = rooms[roomId];
    return r ? r.localStream : null;
}

function removeRoom(roomId) {
    if (!rooms[roomId]) return;
    try {
        if (rooms[roomId].dataChannel && rooms[roomId].dataChannel.readyState === "open") {
            rooms[roomId].dataChannel.close();
        }
    } catch {}
    try {
        if (rooms[roomId].pc) {
            rooms[roomId].pc.close();
        }
    } catch {}
    delete rooms[roomId];
}

module.exports = {
    ensureRoom,
    setPeerConnection,
    getPeerConnection,
    setDataChannel,
    getDataChannel,
    setLocalStream,
    getLocalStream,
    removeRoom
};
