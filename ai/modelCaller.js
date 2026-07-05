function createStream(text) {
    return {
        async *[Symbol.asyncIterator]() {
            const words = text.split(" ");
            for (const word of words) {
                yield { text: word + " " };
            }
        }
    };
}

async function callModel(clientWrapper, model, text, signal) {
    if (!clientWrapper || !clientWrapper.type) {
        throw new Error("Invalid client wrapper passed to callModel");
    }

    const { type, client } = clientWrapper;

    // ----------------------------
    // OPENAI
    // ----------------------------
    if (type === "openai") {
        const responseStream = await client.chat.completions.create({
            model,
            messages: [{ role: "user", content: text }],
            stream: true,
            signal
        });

        return {
            async *[Symbol.asyncIterator]() {
                for await (const chunk of responseStream) {
                    if (signal?.aborted) break;
                    const content = chunk.choices?.[0]?.delta?.content || "";
                    if (content) yield { text: content };
                }
            }
        };
    }

    // ----------------------------
    // GEMINI
    // ----------------------------
    if (type === "gemini") {
        const genModel = client.getGenerativeModel({ model });

        const result = await genModel.generateContentStream({
            contents: [{ role: "user", parts: [{ text }] }]
        });

        return {
            async *[Symbol.asyncIterator]() {
                for await (const chunk of result.stream) {
                    if (signal?.aborted) break;
                    const content = chunk.text
                        ? chunk.text()
                        : chunk.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (content) yield { text: content };
                }
            }
        };
    }

    // ----------------------------
    // UNKNOWN PROVIDER
    // ----------------------------
    throw new Error("Unsupported provider: " + type);
}

module.exports = {
    callModel,
    createStream
};
