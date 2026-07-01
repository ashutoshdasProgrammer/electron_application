const { state, resetAll } = require("./state.js");
const { createStreamHandler } = require("./stream.js");
const { callModel } = require("./modelCaller.js");

async function sendToAI(text, onChunk) {

    console.log("\nINPUT:\n", text);

    let res = await processGroup(state.fast, "FAST", text, onChunk);
    if (res) return res;

    res = await processGroup(state.slow, "SLOW", text, onChunk);
    if (res) return res;

    console.log("\nAll models exhausted → resetting system...\n");

    resetAll();

    return null;
}

async function processGroup(group, label, text, onChunk) {

    const startIndex =
        label === "FAST" ? state.fastIndex : state.slowIndex;

    for (let i = 0; i < group.length; i++) {

        const idx = (startIndex + i) % group.length;
        const provider = group[idx];

        if (provider.exhausted) continue;

        const key = provider.keys.find(k => !k.exhausted);
        if (!key) {
            provider.exhausted = true;
            continue;
        }

        const result = await trySingleKey(provider, key, text, onChunk);

        if (result) {

            if (label === "FAST") state.fastIndex = idx + 1;
            else state.slowIndex = idx + 1;

            return result;
        }
    }

    return null;
}

async function trySingleKey(provider, key, text, onChunk) {

    try {

        const stream = await callModel(key.ref, provider.model, text);

        let final = "";
        const handleChunk = createStreamHandler(onChunk);

        for await (const chunk of stream) {
            const part = chunk.text || "";
            final += part;
            handleChunk(part);
        }

        return final;

    } catch (err) {

        const msg = (err.message || "").toLowerCase();

        console.log("\nFAST PATH ERROR");
        console.log("PROVIDER:", provider.provider);
        console.log("MODEL:", provider.model);
        console.log("ERROR:", err.message);

        const isQuota =
            msg.includes("quota") ||
            msg.includes("limit") ||
            msg.includes("429") ||
            msg.includes("rate");

        if (isQuota) {
            key.exhausted = true;
        }

        return null;
    }
}

module.exports = {
    sendToAI,
    processGroup,
    trySingleKey
};