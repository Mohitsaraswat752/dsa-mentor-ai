const GEMINI_ENDPOINT =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const MAX_QUESTION_LENGTH = 20000;

function jsonResponse(statusCode, payload) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    };
}

function buildPrompt(question) {
    return `
You are an expert DSA Mentor.

Analyze this LeetCode problem.

${question}

IMPORTANT RULES

1. Hint:
- Maximum 3 lines.

2. Approach:
- Maximum 5 short bullet points.

3. Java Solution:
- Only Java code.
- No explanation inside the code.

4. Explanation:
- Maximum 5 short lines.

5. Time Complexity:
- Write ONLY the complexity.
Example:
O(n)
O(n log n)

6. Space Complexity:
- Write ONLY the complexity.
Example:
O(1)

Reply ONLY in this exact format.

Hint:
...

Approach:
...

Java Solution:
...

Explanation:
...

Time Complexity:
...

Space Complexity:
...
`;
}

exports.handler = async (event) => {
    if (event.httpMethod !== "POST") {
        return jsonResponse(405, {
            error: { message: "Method not allowed. Use POST." }
        });
    }

    const apiKey = (process.env.GEMINI_API_KEY || "").trim();

    if (!apiKey) {
        return jsonResponse(500, {
            error: {
                message:
                    "Server API key is not configured. Set GEMINI_API_KEY in Netlify environment variables and redeploy."
            }
        });
    }

    let body;
    try {
        const rawBody = event.isBase64Encoded
            ? Buffer.from(event.body || "", "base64").toString("utf8")
            : event.body || "";
        body = JSON.parse(rawBody);
    } catch {
        return jsonResponse(400, {
            error: { message: "Invalid JSON request body." }
        });
    }

    const question =
        typeof body?.question === "string" ? body.question.trim() : "";

    if (!question) {
        return jsonResponse(400, {
            error: { message: "Please paste a LeetCode problem." }
        });
    }

    if (question.length > MAX_QUESTION_LENGTH) {
        return jsonResponse(400, {
            error: {
                message: `Problem text is too long (max ${MAX_QUESTION_LENGTH} characters).`
            }
        });
    }

    try {
        const response = await fetch(GEMINI_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey
            },
            body: JSON.stringify({
                contents: [
                    {
                        role: "user",
                        parts: [
                            {
                                text: buildPrompt(question)
                            }
                        ]
                    }
                ],
                generationConfig: {
                    maxOutputTokens: 1500
                }
            })
        });

        const rawText = await response.text();
        let data = null;
        try {
            data = JSON.parse(rawText);
        } catch {
            data = null;
        }

        if (!response.ok) {
            return jsonResponse(response.status, {
                error: {
                    message:
                        data?.error?.message ||
                        `Gemini API Error (${response.status})`
                }
            });
        }

        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text = parts
            .filter((part) => !part.thought && typeof part.text === "string")
            .map((part) => part.text)
            .join("");

        return jsonResponse(200, { text });
    } catch (err) {
        console.error("Gemini proxy error:", err);
        return jsonResponse(500, {
            error: {
                message: "Failed to contact Gemini API."
            }
        });
    }
};
