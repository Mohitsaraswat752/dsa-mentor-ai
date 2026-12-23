const GEMINI_ENDPOINT =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const MAX_QUESTION_LENGTH = 20000;

const RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
        hint1: {
            type: "STRING",
            description:
                "A gentle directional nudge (1 to 2 short sentences) that helps the student start thinking without naming the exact algorithm or data structure."
        },
        hint2: {
            type: "STRING",
            description:
                "A stronger clue (1 to 2 short sentences) pointing toward the optimal pattern, data structure, or state transition."
        },
        approach: {
            type: "ARRAY",
            description: "3 to 5 short, actionable bullet points describing the optimal approach.",
            items: { type: "STRING" }
        },
        javaSolution: {
            type: "STRING",
            description:
                "Clean, compilable Java Solution class formatted across multiple lines with \\n line breaks and 4-space indentation. No markdown backticks and no explanatory prose."
        },
        explanation: {
            type: "ARRAY",
            description: "3 to 5 short lines explaining why the solution works.",
            items: { type: "STRING" }
        },
        timeComplexity: {
            type: "STRING",
            description: "Only Big-O time complexity, e.g. O(n) or O(m * n)."
        },
        spaceComplexity: {
            type: "STRING",
            description: "Only Big-O space complexity, e.g. O(1) or O(n)."
        }
    },
    required: [
        "hint1",
        "hint2",
        "approach",
        "javaSolution",
        "explanation",
        "timeComplexity",
        "spaceComplexity"
    ]
};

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
    return `You are an expert DSA Mentor helping a student solve a LeetCode problem step by step without spoiling the answer immediately.

Analyze this LeetCode problem:

${question}

Rules:
- hint1: 1-2 short sentences giving a gentle nudge without naming the exact algorithm or data structure.
- hint2: 1-2 short sentences giving a stronger clue pointing to the key pattern, data structure, or transition.
- approach: 3-5 short, plain-text steps (no leading bullet symbols).
- javaSolution: Only valid Java code formatted across multiple lines using newline (\\n) breaks and 4-space indentation (never minified on one line; no markdown code fences, no prose).
- explanation: 3-5 short, plain-text lines (no leading bullet symbols) explaining why it works.
- timeComplexity: ONLY the Big-O expression (e.g., O(n), O(n log n), O(m * n)).
- spaceComplexity: ONLY the Big-O expression (e.g., O(1), O(n), O(m * n)).

Return valid JSON matching the requested schema.`;
}

function stripCodeFences(code) {
    const trimmed = String(code || "").trim();
    const fenceMatch = trimmed.match(/^```(?:java)?\s*\n([\s\S]*?)\n?```$/i);
    return (fenceMatch ? fenceMatch[1] : trimmed).trim();
}

function cleanBullet(item) {
    return String(item || "")
        .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
        .trim();
}

function normalizeList(value) {
    if (Array.isArray(value)) {
        return value.map(cleanBullet).filter(Boolean);
    }
    if (typeof value === "string") {
        return value
            .split(/\r?\n/)
            .map(cleanBullet)
            .filter(Boolean);
    }
    return [];
}

function cleanComplexity(value) {
    const text = String(value || "").trim();
    const match = text.match(/O\([^)]+\)/i);
    return match ? match[0] : text || "Not available";
}

function formatJavaIfMinified(code) {
    const normalized = String(code || "").replace(/\r\n/g, "\n").trim();
    if (!normalized) return "";

    const lines = normalized.split("\n");
    const maxLine = Math.max(...lines.map((line) => line.length));
    if (lines.length >= 4 && maxLine <= 220) {
        return normalized;
    }

    let out = "";
    let indent = 0;
    let parenDepth = 0;
    let inDouble = false;
    let inSingle = false;
    let inLineComment = false;
    let inBlockComment = false;
    let atLineStart = true;
    const braceKinds = [];

    const writeIndent = () => "    ".repeat(Math.max(0, indent));
    const trimTrailingSpaces = () => {
        out = out.replace(/[ \t]+$/, "");
    };
    const nextNonSpace = (idx) => {
        let j = idx + 1;
        while (j < normalized.length && /\s/.test(normalized[j])) j += 1;
        return normalized.slice(j, j + 8);
    };
    const prevNonSpaceChar = () => {
        for (let j = out.length - 1; j >= 0; j -= 1) {
            if (!/\s/.test(out[j])) return out[j];
        }
        return "";
    };

    for (let i = 0; i < normalized.length; i += 1) {
        const ch = normalized[i];
        const next = normalized[i + 1] || "";

        if (inLineComment) {
            out += ch;
            if (ch === "\n") {
                inLineComment = false;
                atLineStart = true;
            }
            continue;
        }

        if (inBlockComment) {
            out += ch;
            if (ch === "*" && next === "/") {
                out += "/";
                i += 1;
                inBlockComment = false;
            }
            continue;
        }

        if (inDouble) {
            out += ch;
            if (ch === "\\") {
                if (i + 1 < normalized.length) {
                    out += normalized[i + 1];
                    i += 1;
                }
            } else if (ch === '"') {
                inDouble = false;
            }
            continue;
        }

        if (inSingle) {
            out += ch;
            if (ch === "\\") {
                if (i + 1 < normalized.length) {
                    out += normalized[i + 1];
                    i += 1;
                }
            } else if (ch === "'") {
                inSingle = false;
            }
            continue;
        }

        if (ch === "/" && next === "/") {
            if (atLineStart) out += writeIndent();
            out += "//";
            i += 1;
            inLineComment = true;
            atLineStart = false;
            continue;
        }

        if (ch === "/" && next === "*") {
            if (atLineStart) out += writeIndent();
            out += "/*";
            i += 1;
            inBlockComment = true;
            atLineStart = false;
            continue;
        }

        if (ch === "\n" || ch === "\r") {
            if (!atLineStart) {
                trimTrailingSpaces();
                out += "\n";
                atLineStart = true;
            }
            continue;
        }

        if (ch === " " || ch === "\t") {
            if (!atLineStart && !out.endsWith(" ")) {
                out += " ";
            }
            continue;
        }

        if (ch === "(") {
            parenDepth += 1;
            if (atLineStart) {
                out += writeIndent();
                atLineStart = false;
            }
            out += ch;
            continue;
        }

        if (ch === ")") {
            parenDepth = Math.max(0, parenDepth - 1);
            if (atLineStart) {
                out += writeIndent();
                atLineStart = false;
            }
            out += ch;
            continue;
        }

        if (ch === '"') {
            if (atLineStart) {
                out += writeIndent();
                atLineStart = false;
            }
            inDouble = true;
            out += ch;
            continue;
        }

        if (ch === "'") {
            if (atLineStart) {
                out += writeIndent();
                atLineStart = false;
            }
            inSingle = true;
            out += ch;
            continue;
        }

        if (ch === "{") {
            const prev = prevNonSpaceChar();
            const insideArray = braceKinds[braceKinds.length - 1] === "array";
            const isArrayInit =
                insideArray || prev === "=" || prev === "]" || prev === ",";
            braceKinds.push(isArrayInit ? "array" : "block");
            if (isArrayInit) {
                if (atLineStart) {
                    out += writeIndent();
                    atLineStart = false;
                }
                out += "{";
            } else {
                trimTrailingSpaces();
                out += (atLineStart ? writeIndent() : " ") + "{\n";
                indent += 1;
                atLineStart = true;
            }
            continue;
        }

        if (ch === "}") {
            const kind = braceKinds.pop() || "block";
            if (kind === "array") {
                out += "}";
                atLineStart = false;
            } else {
                indent = Math.max(0, indent - 1);
                trimTrailingSpaces();
                if (!atLineStart) {
                    out += "\n";
                }
                out += `${writeIndent()}}`;
                const ahead = nextNonSpace(i);
                if (/^(else|catch|finally|while)\b/.test(ahead)) {
                    out += " ";
                    atLineStart = false;
                } else if (ahead.startsWith(";") || ahead.startsWith(",") || ahead.startsWith(")")) {
                    atLineStart = false;
                } else {
                    out += "\n";
                    atLineStart = true;
                }
            }
            continue;
        }

        if (ch === ";" && parenDepth === 0) {
            trimTrailingSpaces();
            out += ";\n";
            atLineStart = true;
            continue;
        }

        if (atLineStart) {
            out += writeIndent();
            atLineStart = false;
        }
        out += ch;
    }

    return out
        .split("\n")
        .map((line) => line.replace(/[ \t]+$/, ""))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function normalizeSections(raw) {
    return {
        hint1: String(raw?.hint1 || "").trim() || "Not available",
        hint2: String(raw?.hint2 || "").trim() || "Not available",
        approach: normalizeList(raw?.approach),
        javaSolution:
            formatJavaIfMinified(stripCodeFences(raw?.javaSolution)) || "// Not available",
        explanation: normalizeList(raw?.explanation),
        timeComplexity: cleanComplexity(raw?.timeComplexity),
        spaceComplexity: cleanComplexity(raw?.spaceComplexity)
    };
}

function parsePlainTextFallback(text) {
    function getSection(start, ends) {
        const startRegex = new RegExp(start, "i");
        const match = text.match(startRegex);
        if (!match || match.index === undefined) return "";
        let rest = text.slice(match.index + match[0].length);
        let earliest = rest.length;
        for (const end of ends) {
            const endMatch = rest.match(new RegExp(end, "i"));
            if (endMatch && endMatch.index !== undefined && endMatch.index < earliest) {
                earliest = endMatch.index;
            }
        }
        return rest.slice(0, earliest).trim();
    }

    const hint1Raw = getSection("Hint\\s*1\\s*:", ["Hint\\s*2\\s*:", "Approach\\s*:"]);
    const hint2Raw = getSection("Hint\\s*2\\s*:", ["Approach\\s*:"]);
    const combinedHint = !hint1Raw
        ? getSection("Hint\\s*:", ["Approach\\s*:"])
        : "";

    let hint1 = hint1Raw;
    let hint2 = hint2Raw;
    if (!hint1 && combinedHint) {
        const lines = combinedHint
            .split(/\r?\n/)
            .map(cleanBullet)
            .filter(Boolean);
        hint1 = lines[0] || combinedHint;
        hint2 = lines.slice(1).join(" ") || "";
    }

    return normalizeSections({
        hint1,
        hint2,
        approach: getSection("Approach\\s*:", ["Java Solution\\s*:", "Explanation\\s*:"]),
        javaSolution: getSection("Java Solution\\s*:", ["Explanation\\s*:", "Time Complexity\\s*:"]),
        explanation: getSection("Explanation\\s*:", ["Time Complexity\\s*:"]),
        timeComplexity: getSection("Time Complexity\\s*:", ["Space Complexity\\s*:"]),
        spaceComplexity: getSection("Space Complexity\\s*:", [])
    });
}

function formatAsText(sections) {
    const approach = sections.approach.map((step) => `- ${step}`).join("\n");
    const explanation = sections.explanation.map((line) => `- ${line}`).join("\n");
    return [
        `Hint 1:\n${sections.hint1}`,
        `Hint 2:\n${sections.hint2}`,
        `Approach:\n${approach}`,
        `Java Solution:\n${sections.javaSolution}`,
        `Explanation:\n${explanation}`,
        `Time Complexity:\n${sections.timeComplexity}`,
        `Space Complexity:\n${sections.spaceComplexity}`
    ].join("\n\n");
}

function parseSectionsFromModelText(modelText) {
    const trimmed = String(modelText || "").trim();
    const jsonMatch = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n?```$/i);
    const candidate = jsonMatch ? jsonMatch[1].trim() : trimmed;

    try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return normalizeSections(parsed);
        }
    } catch {
        // Fall through to label-based extraction below.
    }

    return parsePlainTextFallback(trimmed);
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
                message: `Problem text is too long (max ${MAX_QUESTION_LENGTH.toLocaleString("en-US")} characters).`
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
                    maxOutputTokens: 2000,
                    responseMimeType: "application/json",
                    responseSchema: RESPONSE_SCHEMA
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
        const modelText = parts
            .filter((part) => !part.thought && typeof part.text === "string")
            .map((part) => part.text)
            .join("");

        const sections = parseSectionsFromModelText(modelText);

        return jsonResponse(200, {
            sections,
            text: formatAsText(sections)
        });
    } catch (err) {
        console.error("Gemini proxy error:", err);
        return jsonResponse(500, {
            error: {
                message: "Failed to contact Gemini API."
            }
        });
    }
};
