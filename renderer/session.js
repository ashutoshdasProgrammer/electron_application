let roomId =
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15);

function getRoomId() {
    return roomId;
}

module.exports = {
    getRoomId
};