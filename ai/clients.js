const OpenAI = require("openai");
const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * OPENAI CLIENT WRAPPER
 */
function openaiClient(apiKey) {
    if (!apiKey) {
        console.warn("OpenAI API key missing");
        return null;
    }
    const client = new OpenAI({ apiKey });
    return { type: "openai", client };
}

/**
 * GEMINI CLIENT WRAPPER
 */
function geminiClient(apiKey) {
    if (!apiKey) {
        console.warn("Gemini API key missing");
        return null;
    }
    const client = new GoogleGenerativeAI(apiKey);
    return { type: "gemini", client };
}

module.exports = {
    openaiClient,
    geminiClient
};
