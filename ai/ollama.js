// ai/ollama.js
// Fallback: uses locally running Ollama with deepseek-coder model
// Start Ollama before running the app: ollama run deepseek-coder

const http = require("http");

/**
 * Detect whether the input text looks like code.
 * Checks for common programming keywords, operators and structure.
 */
function looksLikeCode(text) {

    // Fenced code block (``` or ~~~)
    if (/```|~~~/.test(text)) return true;

    // Lines that start with typical code constructs
    const codePatterns = [
        /^\s*(function|def|class|const|let|var|import|export|return|if\s*\(|for\s*\(|while\s*\(|switch\s*\()/m,
        /[{}\[\]();].*[{}\[\]();]/,   // multiple brackets/semicolons on same text
        /=>|\+=|-=|\*=|\/=|===|!==|==|!=|&&|\|\|/,  // operators
        /#include|#define|using namespace|public static/,  // C/C++/Java
        /print\s*\(|console\.log\s*\(|System\.out\.print/,  // print statements
        /\b(int|float|double|string|bool|void|char)\b.*[=;]/   // typed declarations
    ];

    return codePatterns.some(re => re.test(text));
}

/**
 * Build the prompt to send to Ollama.
 * If the input contains code, ask Ollama to:
 *   1. Describe what the code does
 *   2. Then give the answer / explanation
 */
function buildPrompt(text) {

    if (looksLikeCode(text)) {
        return [
            "You are a helpful coding assistant.",
            "",
            "The following input contains code. Please respond in this exact order:",
            "1. **What this code does** — give a brief, clear bullet point wise answer with its purpose and behaviour.",
            "",
            "Input:",
            text
        ].join("\n");
    } else {
        return ["give the answer in 7 bullet points",
            "where it is used",
            "why do we need it",
            "what work it does",
            "how it is better than any other thing",
            "if possible a short example",
            "advantages of using it",
            "", text
        ].join('\n')
    }

    // Plain text / voice input — no special structure needed
    return text;
}

/**
 * Send text to locally running Ollama and stream the response.
 * @param {string} text - The transcribed prompt to send
 * @param {function} onChunk - Called with each streamed text chunk
 * @returns {Promise<string>} - Full response text
 */
async function askOllama(text, onChunk, signal) {

    const MODEL = "deepseek-coder";

    console.log(`\nOllama fallback → using ${MODEL}...\n`);

    const prompt = buildPrompt(text);

    const requestBody = JSON.stringify({
        model: MODEL,
        prompt,
        stream: true
    });

    return new Promise((resolve, reject) => {

        if (signal?.aborted) {
            reject(new Error("Aborted"));
            return;
        }

        const options = {
            hostname: "127.0.0.1",
            port: 11434,
            path: "/api/generate",
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(requestBody)
            },
            signal
        };

        const req = http.request(options, (res) => {

            if (res.statusCode !== 200) {
                reject(new Error(`Ollama HTTP ${res.statusCode}`));
                return;
            }

            let fullText = "";
            let rawBuffer = "";

            res.on("data", (chunk) => {

                if (signal?.aborted) {
                    req.destroy();
                    reject(new Error("Aborted"));
                    return;
                }

                rawBuffer += chunk.toString();

                // Ollama streams newline-delimited JSON objects
                const lines = rawBuffer.split("\n");
                rawBuffer = lines.pop(); // keep incomplete line in buffer

                for (const line of lines) {

                    const trimmed = line.trim();
                    if (!trimmed) continue;

                    try {

                        const parsed = JSON.parse(trimmed);
                        const token = parsed.response || "";

                        if (token) {
                            fullText += token;
                            if (onChunk) onChunk(token);
                        }

                        // done flag
                        if (parsed.done) {
                            resolve(fullText);
                        }

                    } catch (e) {
                        // skip malformed lines
                    }
                }
            });

            res.on("end", () => {
                // resolve in case done flag was missed
                resolve(fullText);
            });

            res.on("error", (err) => {
                reject(err);
            });
        });

        if (signal) {
            signal.addEventListener("abort", () => {
                req.destroy();
                reject(new Error("Aborted"));
            });
        }

        req.on("error", (err) => {
            reject(err);
        });

        req.write(requestBody);
        req.end();
    });
}

module.exports = {
    askOllama
};