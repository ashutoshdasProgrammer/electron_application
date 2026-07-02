const { openaiClient, geminiClient } = require("./clients");

function getFastGroup() {
    return [
        {
            provider: "gemini",
            model: "gemini-2.5-pro",
            keys: [
                {
                    type: "gemini",
                    client: geminiClient(process.env.geminiFlashKey1)
                },
                {
                    type: "gemini",
                    client: geminiClient(process.env.geminiFlashKey2)
                }
            ].filter(Boolean)
        },
        {
            provider: "openai",
            model: "gpt-4o-mini",
            keys: [
                {
                    type: "openai",
                    client: openaiClient(process.env.openaiMiniKey1)
                },
                {
                    type: "openai",
                    client: openaiClient(process.env.openaiMiniKey2)
                }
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
                {
                    type: "openai",
                    client: openaiClient(process.env.openaiFullKey1)
                }
            ].filter(Boolean)
        },
        {
            provider: "gemini",
            model: "gemini-3.5-flash",
            keys: [
                {
                    type: "gemini",
                    client: geminiClient(process.env.geminiProKey1)
                }
            ].filter(Boolean)
        }
    ];
}

module.exports = {
    getFastGroup,
    getSlowGroup
};