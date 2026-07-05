require("dotenv").config();

const path = require("path");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const {
    createRoom,
    roomExists,
    getRoom,
    removeRoom,
    sendToMobile,
    sendToDesktop
} = require("./common");

const app = express();

/*
|--------------------------------------------------------------------------
| STATIC FILES
|--------------------------------------------------------------------------
*/

app.use(
    "/mobile-client",
    express.static(path.join(__dirname, "../mobile-client"))
);

/*
|--------------------------------------------------------------------------
| HTTP SERVER
|--------------------------------------------------------------------------
*/

const httpServer = http.createServer(app);

/*
|--------------------------------------------------------------------------
| WEBSOCKET SERVER
|--------------------------------------------------------------------------
*/

const wss = new WebSocket.Server({
    server: httpServer
});

/*
|--------------------------------------------------------------------------
| START SERVER
|--------------------------------------------------------------------------
*/

const port = process.env.PORT || 4011;
httpServer.listen(port, () => {

    console.log(`HTTP + WebSocket Server Started on port ${port}`);

});

/*
|--------------------------------------------------------------------------
| CONNECTION
|--------------------------------------------------------------------------
*/

wss.on("connection", (socket) => {

    console.log("Client Connected");

    socket.on("message", (raw) => {

        let message;

        try {

            message = JSON.parse(raw.toString());

        }
        catch {

            return;

        }

        /*
        --------------------------------------------------
        Desktop Register
        --------------------------------------------------
        */

        if (message.type === "desktop-register") {

            createRoom(message.room, socket);

            socket.room = message.room;
            socket.role = "desktop";

            console.log("Desktop Registered:", message.room);

            return;

        }

        /*
        --------------------------------------------------
        Mobile Join
        --------------------------------------------------
        */

        if (message.type === "mobile-join") {

            if (!roomExists(message.room)) {

                socket.send(JSON.stringify({

                    type: "room-not-found"

                }));

                return;

            }

            const room = getRoom(message.room);

            room.mobile = socket;

            socket.room = message.room;
            socket.role = "mobile";

            console.log("Mobile Joined:", message.room);

            room.desktop.send(JSON.stringify({

                type: "mobile-connected"

            }));

            socket.send(JSON.stringify({

                type: "join-success"

            }));

            return;

        }

        /*
        --------------------------------------------------
        Desktop -----> Mobile
        --------------------------------------------------
        */

        if (message.type === "relay-mobile") {

            sendToMobile(socket.room, message.payload);

            return;

        }

        /*
        --------------------------------------------------
        Mobile -----> Desktop
        --------------------------------------------------
        */

        if (message.type === "relay-desktop") {

            sendToDesktop(socket.room, message.payload);

            return;

        }

    });

    /*
    --------------------------------------------------
    CLOSE
    --------------------------------------------------
    */

    socket.on("close", () => {

        if (!socket.room)
            return;

        if (!roomExists(socket.room))
            return;

        const room = getRoom(socket.room);

        if (socket.role === "desktop") {

            if (room.mobile) {

                room.mobile.send(JSON.stringify({

                    type: "desktop-disconnected"

                }));

            }

            removeRoom(socket.room);

            console.log("Desktop Left");

        }
        else {

            room.mobile = null;

            if (room.desktop) {

                room.desktop.send(JSON.stringify({

                    type: "mobile-disconnected"

                }));

            }

            console.log("Mobile Left");

        }

    });

});