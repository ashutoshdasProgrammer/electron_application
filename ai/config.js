const { openaiClient, geminiClient } = require("./clients");

function getFastGroup() {

    return [
        {
            provider: "google",
            model: "gemini-2.5-pro",
            keys: [
                geminiClient(process.env.geminiFlashKey1),
                geminiClient(process.env.geminiFlashKey2)
            ].filter(Boolean)
        },
        {
            provider: "openai",
            model: "gpt-4o-mini",
            keys: [
                openaiClient(process.env.openaiMiniKey1),
                openaiClient(process.env.openaiMiniKey2)
            ].filter(Boolean)
        }
    ];
}

function getSlowGroup() {

    return [
        {
            provider: "openai",
            model: "gpt-4o",
            keys: [
                openaiClient(process.env.openaiFullKey1)
            ].filter(Boolean)
        },
        {
            provider: "google",
            model: "gemini-3.5-flash",
            keys: [
                geminiClient(process.env.geminiProKey1)
            ].filter(Boolean)
        }
    ];
}

module.exports = {
    getFastGroup,
    getSlowGroup
};