const { state, resetAll } = require("./state.js");
const { callModel } = require("./modelCaller.js");
const { askOllama } = require("./ollama.js");

// Build a context-aware prompt from conversation history
function buildContextPrompt(text, history) {

    const systemInstruction =
        "You are answering interview questions. " +
        "Give the correct answer in 1-2 concise sentences. " +
        "Be direct, precise, and brief — like a real candidate answering an interviewer. " +
        "No filler, no bullet points, no markdown formatting.";

    let contextBlock = "";

    if (Array.isArray(history) && history.length > 0) {

        // Keep last 5 Q&A pairs for context
        const recent = history.slice(-5);

        const pairs = recent.map(
            (h) => `Q: ${h.question}\nA: ${h.answer}`
        ).join("\n\n");

        contextBlock = `\nPrevious conversation:\n${pairs}\n\n`;
    }

    return `${systemInstruction}${contextBlock}\nQuestion: ${text}`;
}

async function sendToAI(text, onChunk, history, signal) {

    const prompt = buildContextPrompt(text, history);

    console.log("\nINPUT:\n", prompt);

    let res = await processGroup(state.fast, "FAST", prompt, onChunk, signal);
    if (res) return res;

    res = await processGroup(state.slow, "SLOW", prompt, onChunk, signal);
    if (res) return res;

    // All cloud models exhausted → fall back to local Ollama
    console.log("\nAll cloud models exhausted → trying Ollama fallback...\n");

    try {
        const ollamaResult = await askOllama(prompt, onChunk, signal);
        if (ollamaResult) return ollamaResult;
    } catch (err) {
        if (err.message === "Aborted" || signal?.aborted) {
            throw err;
        }
        console.log("deepseek-coder error");
    }

    console.log("\nAll models exhausted → resetting system...\n");
    resetAll();

    return null;
}

async function processGroup(group, label, text, onChunk, signal) {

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
                    text,
                    signal
                );

                let final = "";

                for await (const chunk of stream) {
                    if (signal?.aborted) {
                        throw new Error("Aborted");
                    }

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
                if (err.message === "Aborted" || signal?.aborted) {
                    throw err; // bubble up abort
                }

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