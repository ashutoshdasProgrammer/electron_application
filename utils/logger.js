// utils/logger.js

function logInfo(...args) {
    console.log("[INFO]", ...args);
}

function logError(...args) {
    console.error("[ERROR]", ...args);
}

function logWarn(...args) {
    console.warn("[WARN]", ...args);
}

module.exports = {
    logInfo,
    logError,
    logWarn
};
