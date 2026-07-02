const rooms = new Map();

function createRoom(roomId, desktop) {

    rooms.set(roomId, {

        desktop,
        mobile: null

    });

}

function roomExists(roomId) {

    return rooms.has(roomId);

}

function getRoom(roomId) {

    return rooms.get(roomId);

}

function removeRoom(roomId) {

    rooms.delete(roomId);

}

function sendToMobile(roomId, data) {

    if (!rooms.has(roomId))
        return;

    const room = rooms.get(roomId);

    if (!room.mobile)
        return;

    if (room.mobile.readyState !== 1)
        return;

    room.mobile.send(JSON.stringify(data));

}

function sendToDesktop(roomId, data) {

    if (!rooms.has(roomId))
        return;

    const room = rooms.get(roomId);

    if (!room.desktop)
        return;

    if (room.desktop.readyState !== 1)
        return;

    room.desktop.send(JSON.stringify(data));

}

module.exports = {

    createRoom,
    roomExists,
    getRoom,
    removeRoom,
    sendToMobile,
    sendToDesktop

};