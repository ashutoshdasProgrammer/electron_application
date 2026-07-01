const OpenAI = require("openai");
const { GoogleGenerativeAI } = require("@google/generative-ai");

function openaiClient(apiKey) {
    return {
        type: "openai",
        client: new OpenAI({ apiKey })
    };
}

function geminiClient(apiKey) {
    return {
        type: "gemini",
        client: new GoogleGenerativeAI(apiKey)
    };
}

module.exports = {
    openaiClient,
    geminiClient
};