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

        // A new AI response is starting — create a new card (keep old ones)
        case "new-answer":
            hideEmptyState();
            activeCard = createAnswerCard(message.source);
            setStatus("Streaming…", "streaming");
            break;

        // Each AI chunk — update ONLY the active (latest) card
        case "stream":
            if (activeCard) {
                renderInCard(activeCard, message.text);
            }
            break;

        // Ctrl+Shift+X was pressed — wipe everything
        case "clear":
            clearAllAnswers();
            setStatus("Listening…", "listening");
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
// HIDE EMPTY STATE
// ------------------------------
function hideEmptyState() {
    if (emptyState) {
        emptyState.style.display = "none";
    }
}

// ------------------------------
// SHOW EMPTY STATE
// ------------------------------
function showEmptyState() {
    if (emptyState) {
        emptyState.style.display = "flex";
    }
}

// ------------------------------
// CREATE A NEW ANSWER CARD (appended, old ones stay)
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

    // Scroll to the new card
    card.scrollIntoView({ behavior: "smooth", block: "end" });

    return card;
}

// ------------------------------
// RENDER TEXT INTO A SPECIFIC CARD
// Strips markdown, keeps it clean and compact
// ------------------------------
function renderInCard(card, text) {

    if (!text) return;

    const textEl = card.querySelector(".answer-text");
    if (!textEl) return;

    // Clean up the text — strip markdown formatting for clean display
    const cleaned = stripMarkdown(text);

    // Set text with blinking cursor at end
    textEl.innerHTML =
        escapeHtml(cleaned) +
        `<span class="cursor"></span>`;

    // Auto-scroll to bottom
    card.scrollIntoView({ behavior: "smooth", block: "end" });
}

// ------------------------------
// CLEAR ALL ANSWERS (Ctrl+Shift+X)
// ------------------------------
function clearAllAnswers() {

    // Remove all answer cards
    const cards = container.querySelectorAll(".answer-card");
    cards.forEach((card) => card.remove());

    activeCard = null;

    // Show empty state again
    showEmptyState();
}

// ------------------------------
// STRIP MARKDOWN (keep text clean & compact)
// ------------------------------
function stripMarkdown(text) {
    return text
        // Remove bold/italic markers
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/\*(.+?)\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/_(.+?)_/g, "$1")
        // Remove headers (## etc.)
        .replace(/^#{1,6}\s+/gm, "")
        // Remove bullet points
        .replace(/^\s*[-*+]\s+/gm, "• ")
        // Remove numbered lists prefix
        .replace(/^\s*\d+\.\s+/gm, "")
        // Remove inline code backticks
        .replace(/`([^`]+)`/g, "$1")
        // Remove code blocks
        .replace(/```[\s\S]*?```/g, "")
        // Collapse multiple newlines into one
        .replace(/\n{3,}/g, "\n\n")
        .trim();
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
        .replace(/'/g, "&#039;")
        // Preserve newlines as <br> for display
        .replace(/\n/g, "<br>");
}