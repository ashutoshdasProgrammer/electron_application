// webrtc/datachannel.js
// Simple data channel helpers for JSON messaging

/**
 * Create a reliable ordered data channel and attach handlers.
 * @param {RTCPeerConnection} pc
 * @param {string} label
 * @param {(msg:any)=>void} onMessage
 * @param {()=>void} onOpen
 * @param {()=>void} onClose
 * @returns {RTCDataChannel}
 */
function createDataChannel(pc, label = "webrtc-data", onMessage = () => {}, onOpen = () => {}, onClose = () => {}) {
    const dc = pc.createDataChannel(label, { ordered: true });

    dc.onopen = () => {
        try { onOpen(); } catch (e) { console.error("[webrtc/datachannel] onOpen handler error", e); }
    };

    dc.onclose = () => {
        try { onClose(); } catch (e) { console.error("[webrtc/datachannel] onClose handler error", e); }
    };

    dc.onerror = (err) => {
        console.error("[webrtc/datachannel] error:", err);
    };

    dc.onmessage = (evt) => {
        let payload = evt.data;
        try {
            const parsed = JSON.parse(payload);
            onMessage(parsed);
        } catch {
            onMessage(payload);
        }
    };

    return dc;
}

/**
 * Listen for incoming data channels (remote created).
 * @param {RTCPeerConnection} pc
 * @param {(dc:RTCDataChannel)=>void} onDataChannel
 */
function listenForDataChannel(pc, onDataChannel) {
    pc.ondatachannel = (event) => {
        const dc = event.channel;
        onDataChannel(dc);
    };
}

/**
 * Send JSON or string payload safely over a data channel.
 * @param {RTCDataChannel} dc
 * @param {any} payload
 * @returns {boolean}
 */
function sendData(dc, payload) {
    if (!dc || dc.readyState !== "open") {
        console.warn("[webrtc/datachannel] DataChannel not open, cannot send");
        return false;
    }
    try {
        const out = typeof payload === "string" ? payload : JSON.stringify(payload);
        dc.send(out);
        return true;
    } catch (err) {
        console.error("[webrtc/datachannel] send failed:", err);
        return false;
    }
}

module.exports = {
    createDataChannel,
    listenForDataChannel,
    sendData
};
