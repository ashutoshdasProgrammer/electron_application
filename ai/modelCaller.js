async function callModel(client, model, text) {

    if (!client || !client.type) {
        throw new Error("Invalid client object");
    }

    if (client.type === "openai") {

        const res = await client.client.chat.completions.create({
            model,
            messages: [{ role: "user", content: text }]
        });

        const output = res.choices?.[0]?.message?.content || "";

        return createStream(output);
    }

    if (client.type === "gemini") {

        const genModel = client.client.getGenerativeModel({ model });

        const result = await genModel.generateContent(text);

        return createStream(result.response.text());
    }

    throw new Error("Unsupported AI client type: " + client.type);
}

function createStream(text) {
    return {
        async *[Symbol.asyncIterator]() {
            yield { text };
        }
    };
}

module.exports = { callModel };