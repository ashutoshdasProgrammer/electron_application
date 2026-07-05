const { randomUUID } = require("crypto");

let roomId = randomUUID();

function getRoomId() {
    return roomId;
}

module.exports = {
    getRoomId
};
