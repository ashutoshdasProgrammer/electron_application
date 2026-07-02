class StreamBuffer {

    constructor(onUpdate) {

        this.buffer = "";
        this.lastSent = "";
        this.onUpdate = onUpdate;

    }

    push(chunk) {

        if (!chunk) return;

        this.buffer += chunk;

        const cleaned = this.clean(this.buffer);

        if (cleaned === this.lastSent) return;

        this.lastSent = cleaned;

        this.onUpdate(cleaned);

    }

    clean(text) {

        return text
            .replace(/\s+/g, " ")
            .replace(/^\s+/, "")
            .replace(/\s+$/, "");

    }

    reset() {

        this.buffer = "";
        this.lastSent = "";

    }
}

function createStreamHandler(onUpdate) {
    const stream = new StreamBuffer(onUpdate);

    return (chunk) => {
        stream.push(chunk);
    };
}

module.exports = {
    createStreamHandler
};