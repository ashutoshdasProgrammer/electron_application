const statusEl     = document.getElementById("status");
const sourceBadge  = document.getElementById("source-badge");
const answerEl     = document.getElementById("answer");

const room = new URLSearchParams(window.location.search).get("room");

if (!room) {
    setStatus("Room ID missing", "error");
    throw new Error("Room ID missing.");
}

const socket = new WebSocket(`ws://${window.location.hostname}:3000`);

// ------------------------------
// CONNECT
// ------------------------------
socket.onopen = () => {
    setStatus("Connecting...", "");

    socket.send(JSON.stringify({
        type: "mobile-join",
        room
    }));
};

// ------------------------------
// MESSAGE HANDLER
// ------------------------------
socket.onmessage = (event) => {

    let message;

    try {
        message = JSON.parse(event.data);
    } catch {
        return;
    }

    switch (message.type) {

        case "join-success":
            setStatus("Connected ✓", "connected");
            break;

        case "room-not-found":
            setStatus("Room Not Found", "error");
            break;

        case "desktop-disconnected":
            setStatus("Desktop Off", "error");
            break;

        // Sent by main.js before a new AI response starts
        case "start":
            // Clear previous answer, show source
            answerEl.innerHTML = "";
            sourceBadge.textContent =
                message.source === "clipboard" ? "📋 Clipboard" : "🎤 Voice";
            setStatus("Streaming...", "streaming");
            break;

        // Each AI chunk arrives here — render the full accumulated text
        case "stream":
            renderAnswer(message.text);
            break;

        default:
            console.log(message);
    }
};

// ------------------------------
// DISCONNECT / ERROR
// ------------------------------
socket.onclose = () => {
    setStatus("Disconnected", "error");
};

socket.onerror = () => {
    setStatus("Connection Error", "error");
};

// ------------------------------
// STATUS HELPER
// ------------------------------
function setStatus(text, cssClass) {
    statusEl.textContent = text;
    statusEl.className = cssClass || "";
}

// ------------------------------
// RENDER ANSWER with:
//   - Green comment lines (// ... or # ...)
//   - Blinking cursor while streaming
// ------------------------------
function renderAnswer(text) {

    if (!text) return;

    setStatus("Streaming...", "streaming");

    const lines = text.split("\n");

    const htmlLines = lines.map((line) => {

        const escaped = escapeHtml(line);
        const trimmed = line.trimStart();

        // Full-line comment: // or #
        if (trimmed.startsWith("//") || trimmed.startsWith("#")) {
            return `<span class="comment">${escaped}</span>`;
        }

        // Inline // comment at end of a code line
        const inlineIdx = line.indexOf("//");
        if (inlineIdx > 0) {
            const codePart   = escapeHtml(line.slice(0, inlineIdx));
            const commentPart = escapeHtml(line.slice(inlineIdx));
            return `${codePart}<span class="comment">${commentPart}</span>`;
        }

        return escaped;
    });

    // Join lines and add blinking cursor at end
    answerEl.innerHTML =
        htmlLines.join("\n") +
        `<span class="cursor"></span>`;

    // Auto-scroll to bottom
    window.scrollTo(0, document.body.scrollHeight);
}

// ------------------------------
// ESCAPE HTML (prevent XSS)
// ------------------------------
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}