const statusEl = document.getElementById("status");
const container = document.getElementById("answers-container");
const emptyState = document.getElementById("empty-state");

const room = new URLSearchParams(window.location.search).get("room");

if (!room) {
    setStatus("Room ID missing", "error");
    throw new Error("Room ID missing.");
}

const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const socket = new WebSocket(`${wsProtocol}//${window.location.host}`);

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
    } catch {
        console.error("Invalid JSON:", event.data);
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
    // Optional: auto-reconnect
    setTimeout(() => location.reload(), 3000);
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
// HIDE EMPTY STATE
// ------------------------------
function hideEmptyState() {
    if (emptyState) emptyState.style.display = "none";
}

// ------------------------------
// SHOW EMPTY STATE
// ------------------------------
function showEmptyState() {
    if (emptyState) emptyState.style.display = "flex";
}

// ------------------------------
// CREATE A NEW ANSWER CARD
// ------------------------------
function createAnswerCard(source) {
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

    card.scrollIntoView({ behavior: "smooth", block: "end" });
    return card;
}

// ------------------------------
// RENDER TEXT INTO CARD
// ------------------------------
function renderInCard(card, text) {
    if (!text) return;
    const textEl = card.querySelector(".answer-text");
    if (!textEl) return;

    const cleaned = stripMarkdown(text);
    textEl.innerHTML = escapeHtml(cleaned) + `<span class="cursor"></span>`;
    card.scrollIntoView({ behavior: "smooth", block: "end" });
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
// STRIP MARKDOWN
// ------------------------------
function stripMarkdown(text) {
    return text
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/\*(.+?)\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/_(.+?)_/g, "$1")
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/^\s*[-*+]\s+/gm, "• ")
        .replace(/^\s*\d+\.\s+/gm, "")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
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
        .replace(/'/g, "&#039;")
        .replace(/\n/g, "<br>");
}
