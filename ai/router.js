const { state, resetAll } = require("./state.js");
const { callModel } = require("./modelCaller.js");
const { askOllama } = require("./ollama.js");

async function sendToAI(text, onChunk) {

    console.log("\nINPUT:\n", text);

    let res = await processGroup(state.fast, "FAST", text, onChunk);
    if (res) return res;

    res = await processGroup(state.slow, "SLOW", text, onChunk);
    if (res) return res;

    // All cloud models exhausted → fall back to local Ollama
    console.log("\nAll cloud models exhausted → trying Ollama fallback...\n");

    try {
        const ollamaResult = await askOllama(text, onChunk);
        if (ollamaResult) return ollamaResult;
    } catch (err) {
        console.log("deepseek-coder error");
    }

    console.log("\nAll models exhausted → resetting system...\n");
    resetAll();

    return null;
}

async function processGroup(group, label, text, onChunk) {

    // safety guard
    if (!Array.isArray(group)) {
        console.error("Invalid group passed:", group);
        return null;
    }

    const indexKey = label === "FAST"
        ? "fastIndex"
        : "slowIndex";

    const startIndex = state[indexKey] || 0;

    for (let i = 0; i < group.length; i++) {

        const idx = (startIndex + i) % group.length;
        const provider = group[idx];

        if (!provider) continue;

        // provider.keys is array of { client: {type, client}, exhausted }
        const providerKeys = provider.keys;

        if (!Array.isArray(providerKeys) || providerKeys.length === 0) {
            continue;
        }

        // try each key inside provider
        for (const keyWrapper of providerKeys) {

            if (!keyWrapper || keyWrapper.exhausted) continue;

            // keyWrapper.client is already { type, client } from clients.js
            const clientWrapper = keyWrapper.client;

            if (!clientWrapper || !clientWrapper.type) continue;

            try {

                const stream = await callModel(
                    clientWrapper,
                    provider.model,
                    text
                );

                let final = "";

                for await (const chunk of stream) {

                    const part = chunk?.text || "";
                    if (!part) continue;

                    final += part;

                    if (onChunk) {
                        onChunk(part);
                    }
                }

                state[indexKey] = idx + 1;

                return final;

            } catch (err) {

                // Show model name + "error" only, not full error
                console.log(`${provider.model} error`);

                keyWrapper.exhausted = true;

                continue;
            }
        }
    }

    return null;
}

module.exports = {
    sendToAI,
    processGroup
};