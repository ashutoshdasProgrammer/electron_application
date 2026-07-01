// ai/stream.js

function createStreamHandler(onChunk) {
    return function handle(chunk) {
        if (!chunk) return;
        if (onChunk) onChunk(chunk);
    };
}

module.exports = {
    createStreamHandler
}