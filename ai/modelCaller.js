function createStream(text) {

    return {
        async *[Symbol.asyncIterator]() {

            // simple simulated streaming (token-like chunks)
            const words = text.split(" ");

            for (const word of words) {
                yield { text: word + " " };
            }
        }
    };
}

async function callModel(clientWrapper, model, text) {

    if (!clientWrapper || !clientWrapper.type) {
        throw new Error("Invalid client wrapper passed to callModel");
    }

    const { type, client } = clientWrapper;

    // ----------------------------
    // OPENAI
    // ----------------------------
    if (type === "openai") {

        const response = await client.chat.completions.create({
            model,
            messages: [
                { role: "user", content: text }
            ]
        });

        const output =
            response.choices?.[0]?.message?.content || "";

        return createStream(output);
    }

    // ----------------------------
    // GEMINI
    // ----------------------------
    if (type === "gemini") {

        const genModel = client.getGenerativeModel({ model });

        const result = await genModel.generateContent(text);

        const output = result.response.text();

        return createStream(output);
    }

    // ----------------------------
    // UNKNOWN PROVIDER (SAFE FAIL)
    // ----------------------------
    throw new Error("Unsupported provider: " + type);
}

module.exports = {
    callModel,
    createStream
};