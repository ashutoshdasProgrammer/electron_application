// ------------------------------
// ELEMENTS
// ------------------------------
const statusEl = document.getElementById("status");
const container = document.getElementById("answers-container");
const emptyState = document.getElementById("empty-state");

// ------------------------------
// ROOM ID CHECK
// ------------------------------
const room = new URLSearchParams(window.location.search).get("room");

if (!room) {
    setStatus("❌ Room ID missing. Please open this page via the QR code from your desktop app.", "error");
    throw new Error("Room ID missing.");
}

// ------------------------------
// SOCKET SETUP
// ------------------------------
const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
let socket = new WebSocket(`${wsProtocol}//${window.location.host}`);

// Track the currently streaming answer card
let activeCard = null;

// ------------------------------
// CONNECT
// ------------------------------
socket.onopen = () => {
    setStatus("Connecting…", "");
    socket.send(JSON.stringify({ type: "mobile-join", room }));
};

// ------------------------------
// MESSAGE HANDLER
// ------------------------------
socket.onmessage = (event) => {
    let message;
    try {
        message = JSON.parse(event.data);
    } catch (err) {
        console.error("Invalid JSON from server:", event.data);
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
        case "new-answer":
            hideEmptyState();
            activeCard = createAnswerCard(message.source);
            setStatus("Streaming…", "streaming");
            break;
        case "stream":
            if (activeCard) renderInCard(activeCard, message.text);
            break;
        case "clear":
            clearAllAnswers();
            setStatus("Listening…", "listening");
            break;
        default:
            console.log("Unknown message:", message);
    }
};

// ------------------------------
// DISCONNECT / ERROR
// ------------------------------
socket.onclose = () => {
    setStatus("Disconnected", "error");
    // Auto-reconnect after 3s
    setTimeout(() => {
        console.log("Reconnecting...");
        socket = new WebSocket(`${wsProtocol}//${window.location.host}`);
    }, 3000);
};

socket.onerror = (err) => {
    console.error("WebSocket Error:", err);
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
// EMPTY STATE HELPERS
// ------------------------------
function hideEmptyState() {
    if (emptyState) emptyState.style.display = "none";
}
function showEmptyState() {
    if (emptyState) emptyState.style.display = "flex";
}

// ------------------------------
// CREATE A NEW ANSWER CARD
// ------------------------------
function createAnswerCard(source) {
    // Keep only the last 4 outputs by removing the oldest one if we already have 4
    const cards = container.querySelectorAll(".answer-card");
    if (cards.length >= 4) {
        cards[0].remove();
    }

    const card = document.createElement("div");
    card.className = "answer-card";

    const sourceTag = document.createElement("div");
    sourceTag.className = "source-tag";
    sourceTag.textContent = source === "clipboard" ? "📋 clipboard" : "🎤 voice";

    const answerText = document.createElement("div");
    answerText.className = "answer-text";

    card.appendChild(sourceTag);
    card.appendChild(answerText);
    container.appendChild(card);
    return card;
}

// ------------------------------
// RENDER TEXT INTO CARD
// ------------------------------
function renderInCard(card, text) {
    if (!text) return;
    const textEl = card.querySelector(".answer-text");
    if (!textEl) return;

    const html = markdownToHtml(text);
    textEl.innerHTML = html + `<span class="cursor"></span>`;
}

// ------------------------------
// CLEAR ALL ANSWERS
// ------------------------------
function clearAllAnswers() {
    const cards = container.querySelectorAll(".answer-card");
    cards.forEach((card) => card.remove());
    activeCard = null;
    showEmptyState();
}

// ------------------------------
// HIGHLIGHT CODE
// ------------------------------
function highlightCode(code) {
    let trimmed = code.trim();
    const lines = trimmed.split("\n");
    if (lines.length > 0 && /^[a-zA-Z0-9_-]+$/.test(lines[0].trim()) && !lines[0].includes(" ") && lines[0].trim() !== "is" && lines[0].trim() !== "in") {
        trimmed = lines.slice(1).join("\n");
    }

    let escaped = escapeHtml(trimmed);

    // Color Comments:
    // 1. Multi-line comments /* ... */
    escaped = escaped.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="code-comment">$1</span>');
    // 2. Single-line comments // (avoiding http:// or https://)
    escaped = escaped.replace(/(?<!:|https|http)(\/\/[^\n]*)/g, '<span class="code-comment">$1</span>');
    // 3. Script comments #
    escaped = escaped.replace(/(#[^\n]*)/g, '<span class="code-comment">$1</span>');

    return escaped;
}

// ------------------------------
// MARKDOWN TO HTML
// ------------------------------
function markdownToHtml(text) {
    const codeBlocks = [];
    let placeholderText = text.replace(/```([\s\S]*?)```/g, (match, code) => {
        const id = `__CODE_BLOCK_${codeBlocks.length}__`;
        codeBlocks.push(code);
        return id;
    });

    let html = escapeHtml(placeholderText).replace(/\n/g, "<br>");

    html = html
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/_(.+?)_/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, "<code>$1</code>");

    html = html.replace(/__CODE_BLOCK_(\d+)__/g, (match, index) => {
        const code = codeBlocks[parseInt(index, 10)];
        const highlighted = highlightCode(code);
        return `<pre><code>${highlighted}</code></pre>`;
    });

    return html;
}

// ------------------------------
// ESCAPE HTML
// ------------------------------
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
