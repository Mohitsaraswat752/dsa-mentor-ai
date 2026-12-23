const MAX_QUESTION_LENGTH = 20000;
const TOTAL_STEPS = 6;

const EXAMPLE_PROBLEM = `Given two strings str1 and str2, return the shortest string that has both str1 and str2 as subsequences. If there are multiple valid strings, return any of them.

A string s is a subsequence of string t if deleting some number of characters from t (possibly 0) results in the string s.

Example 1:
Input: str1 = "abac", str2 = "cab"
Output: "cabac"

Constraints:
- 1 <= str1.length, str2.length <= 1000
- str1 and str2 consist of lowercase English letters.`;

const JAVA_KEYWORDS = new Set([
    "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char",
    "class", "const", "continue", "default", "do", "double", "else", "enum",
    "extends", "final", "finally", "float", "for", "goto", "if", "implements",
    "import", "instanceof", "int", "interface", "long", "native", "new", "null",
    "package", "private", "protected", "public", "return", "short", "static",
    "strictfp", "super", "switch", "synchronized", "this", "throw", "throws",
    "transient", "true", "false", "try", "void", "volatile", "while", "var"
]);

const JAVA_TYPES = new Set([
    "String", "StringBuilder", "StringBuffer", "Character", "Integer", "Long",
    "Double", "Float", "Boolean", "Byte", "Short", "Object", "Math", "Arrays",
    "Collections", "List", "ArrayList", "LinkedList", "Map", "HashMap",
    "LinkedHashMap", "TreeMap", "Set", "HashSet", "LinkedHashSet", "TreeSet",
    "Queue", "Deque", "ArrayDeque", "PriorityQueue", "Stack", "Comparable",
    "Comparator", "Optional", "System", "Solution"
]);

const JAVA_TOKEN_REGEX =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[A-Za-z_]\w*|\b0[xX][\da-fA-F_]+\b|\b\d+(?:\.\d+)?[lLfFdD]?\b|\b[A-Za-z_]\w*\b|[{}()\[\].,;:=<>+\-*/%&|^!?~]+)/g;

const analyzeForm = document.getElementById("analyzeForm");
const questionEl = document.getElementById("question");
const charCountEl = document.getElementById("charCount");
const exampleBtn = document.getElementById("exampleBtn");
const clearBtn = document.getElementById("clearBtn");
const shortcutHintEl = document.getElementById("shortcutHint");
const generateBtn = document.getElementById("generateBtn");
const btnLabelEl = generateBtn.querySelector(".btn-label");

const emptyState = document.getElementById("emptyState");
const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const errorMessageEl = document.getElementById("errorMessage");
const retryBtn = document.getElementById("retryBtn");
const outputState = document.getElementById("outputState");

const progressLabelEl = document.getElementById("progressLabel");
const toggleAllBtn = document.getElementById("toggleAllBtn");
const stepCards = Array.from(document.querySelectorAll(".ladder-step"));

const hint1TextEl = document.getElementById("hint1Text");
const hint2TextEl = document.getElementById("hint2Text");
const approachListEl = document.getElementById("approachList");
const lineNumbersEl = document.getElementById("lineNumbers");
const solutionCodeEl = document.getElementById("solutionCode");
const copyCodeBtn = document.getElementById("copyCodeBtn");
const copyBtnLabelEl = document.getElementById("copyBtnLabel");
const explanationListEl = document.getElementById("explanationList");
const timeComplexityEl = document.getElementById("timeComplexity");
const spaceComplexityEl = document.getElementById("spaceComplexity");

let isLoading = false;
let currentCode = "";
let copyResetTimer = null;
let openSteps = new Set([0]);
let seenSteps = new Set([0]);

const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
shortcutHintEl.textContent = isMac ? "⌘ + Enter" : "Ctrl + Enter";

analyzeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    analyzeProblem();
});

questionEl.addEventListener("input", () => {
    autoResizeTextarea();
    updateInputControls();
});

questionEl.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        analyzeProblem();
    }
});

exampleBtn.addEventListener("click", () => {
    questionEl.value = EXAMPLE_PROBLEM;
    autoResizeTextarea();
    updateInputControls();
    questionEl.focus({ preventScroll: true });
    questionEl.setSelectionRange(0, 0);
    questionEl.scrollTop = 0;
});

clearBtn.addEventListener("click", () => {
    questionEl.value = "";
    autoResizeTextarea();
    updateInputControls();
    if (!isLoading) {
        setViewState("empty");
    }
    questionEl.focus();
});

retryBtn.addEventListener("click", () => {
    analyzeProblem();
});

toggleAllBtn.addEventListener("click", () => {
    if (openSteps.size < TOTAL_STEPS) {
        for (let i = 0; i < TOTAL_STEPS; i += 1) {
            openSteps.add(i);
            seenSteps.add(i);
        }
    } else {
        openSteps = new Set([0]);
    }
    syncLadderUI();
});

copyCodeBtn.addEventListener("click", handleCopyCode);

stepCards.forEach((card, index) => {
    const trigger = card.querySelector(".step-trigger");
    trigger.addEventListener("click", () => {
        if (openSteps.has(index)) {
            openSteps.delete(index);
        } else {
            openSteps.add(index);
            seenSteps.add(index);
        }
        syncLadderUI();
    });

    const nextBtn = card.querySelector("[data-reveal-next]");
    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            const nextIndex = Number(nextBtn.dataset.revealNext);
            openSteps.add(nextIndex);
            seenSteps.add(nextIndex);
            syncLadderUI();
            const nextCard = stepCards[nextIndex];
            if (nextCard) {
                const nextTrigger = nextCard.querySelector(".step-trigger");
                nextTrigger.focus({ preventScroll: true });
                const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                nextCard.scrollIntoView({
                    behavior: reduced ? "auto" : "smooth",
                    block: "nearest"
                });
            }
        });
    }
});

function autoResizeTextarea() {
    questionEl.style.height = "auto";
    const isNarrow = window.innerWidth <= 959;
    const minHeight = isNarrow ? 168 : 184;
    const maxHeight = isNarrow
        ? 320
        : Math.max(minHeight, Math.min(400, window.innerHeight - 480));
    const nextHeight = Math.max(minHeight, Math.min(questionEl.scrollHeight + 2, maxHeight));
    questionEl.style.height = `${nextHeight}px`;
}

function updateInputControls() {
    const rawLength = questionEl.value.length;
    const hasText = questionEl.value.trim().length > 0;

    charCountEl.textContent = `${rawLength.toLocaleString("en-US")} / ${MAX_QUESTION_LENGTH.toLocaleString("en-US")}`;
    charCountEl.classList.toggle("is-near-limit", rawLength >= MAX_QUESTION_LENGTH * 0.9);

    clearBtn.disabled = rawLength === 0 || isLoading;
    generateBtn.disabled = !hasText || isLoading;
    btnLabelEl.textContent = isLoading ? "Analyzing..." : "Analyze problem";
}

function setViewState(state) {
    emptyState.classList.toggle("hidden", state !== "empty");
    loadingState.classList.toggle("hidden", state !== "loading");
    errorState.classList.toggle("hidden", state !== "error");
    outputState.classList.toggle("hidden", state !== "results");
}

function syncLadderUI() {
    stepCards.forEach((card, index) => {
        const isOpen = openSteps.has(index);
        const isSeen = seenSteps.has(index);
        const trigger = card.querySelector(".step-trigger");
        const collapse = card.querySelector(".step-collapse");
        const status = card.querySelector("[data-status]");
        const nextWrap = card.querySelector("[data-next-wrap]");

        card.classList.toggle("is-open", isOpen);
        card.classList.toggle("is-seen", isSeen);
        trigger.setAttribute("aria-expanded", String(isOpen));
        collapse.classList.toggle("is-open", isOpen);
        collapse.setAttribute("aria-hidden", String(!isOpen));

        if (isOpen) {
            status.textContent = "Open";
        } else if (isSeen) {
            status.textContent = "Viewed";
        } else {
            status.textContent = "Reveal";
        }

        if (nextWrap) {
            const nextAlreadyOpen = openSteps.has(index + 1);
            nextWrap.classList.toggle("hidden", nextAlreadyOpen);
        }
    });

    const revealedCount = seenSteps.size;
    progressLabelEl.textContent = `${revealedCount} of ${TOTAL_STEPS} revealed`;
    toggleAllBtn.textContent = openSteps.size < TOTAL_STEPS ? "Show everything" : "Collapse to Hint 1";
}

async function analyzeProblem() {
    const question = questionEl.value.trim();
    if (!question || isLoading) {
        return;
    }

    isLoading = true;
    updateInputControls();
    setViewState("loading");

    try {
        const response = await fetch("/.netlify/functions/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question })
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(
                data?.error?.message || `Request failed with status ${response.status}.`
            );
        }

        const sections = data?.sections || parsePlainTextFallback(data?.text || "");
        renderSections(sections);

        openSteps = new Set([0]);
        seenSteps = new Set([0]);
        syncLadderUI();
        setViewState("results");
    } catch (err) {
        console.error("Analysis failed:", err);
        errorMessageEl.textContent =
            err?.message || "Something went wrong while analyzing this problem. Please try again.";
        setViewState("error");
    } finally {
        isLoading = false;
        updateInputControls();
    }
}

function renderList(container, items, fallbackText) {
    container.textContent = "";
    const list = Array.isArray(items) && items.length > 0 ? items : [fallbackText];
    list.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        container.appendChild(li);
    });
}

function renderSections(sections) {
    hint1TextEl.textContent = sections.hint1 || "Not available";
    hint2TextEl.textContent = sections.hint2 || "Not available";
    renderList(approachListEl, sections.approach, "Not available");

    const cleanCode = formatJavaIfMinified(
        stripCodeFences(sections.javaSolution || "// Not available")
    );
    currentCode = cleanCode;
    renderJavaCode(cleanCode);
    resetCopyButton();

    renderList(explanationListEl, sections.explanation, "Not available");
    timeComplexityEl.textContent = cleanComplexity(sections.timeComplexity);
    spaceComplexityEl.textContent = cleanComplexity(sections.spaceComplexity);
}

function renderJavaCode(source) {
    const normalized = String(source || "").replace(/\r\n/g, "\n");
    const lines = normalized.split("\n");
    lineNumbersEl.textContent = lines.map((_, i) => String(i + 1)).join("\n");

    solutionCodeEl.textContent = "";
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;

    JAVA_TOKEN_REGEX.lastIndex = 0;
    let match = JAVA_TOKEN_REGEX.exec(normalized);

    while (match !== null) {
        if (match.index > lastIndex) {
            fragment.appendChild(
                document.createTextNode(normalized.slice(lastIndex, match.index))
            );
        }

        const token = match[0];
        let cls = "";

        if (token.startsWith("//") || token.startsWith("/*")) {
            cls = "tok-comment";
        } else if (token.startsWith('"') || token.startsWith("'")) {
            cls = "tok-string";
        } else if (token.startsWith("@")) {
            cls = "tok-annotation";
        } else if (/^\d/.test(token)) {
            cls = "tok-number";
        } else if (JAVA_KEYWORDS.has(token)) {
            cls = "tok-keyword";
        } else if (JAVA_TYPES.has(token) || /^[A-Z][A-Za-z0-9_]*$/.test(token)) {
            cls = "tok-type";
        } else if (/^[{}()\[\].,;:=<>+\-*/%&|^!?~]+$/.test(token)) {
            cls = "tok-punct";
        }

        if (cls) {
            const span = document.createElement("span");
            span.className = cls;
            span.textContent = token;
            fragment.appendChild(span);
        } else {
            fragment.appendChild(document.createTextNode(token));
        }

        lastIndex = JAVA_TOKEN_REGEX.lastIndex;
        match = JAVA_TOKEN_REGEX.exec(normalized);
    }

    if (lastIndex < normalized.length) {
        fragment.appendChild(document.createTextNode(normalized.slice(lastIndex)));
    }

    solutionCodeEl.appendChild(fragment);
}

async function handleCopyCode() {
    if (!currentCode) return;

    let copied = false;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(currentCode);
            copied = true;
        }
    } catch {
        copied = false;
    }

    if (!copied) {
        const temp = document.createElement("textarea");
        temp.value = currentCode;
        temp.setAttribute("readonly", "");
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        copied = document.execCommand("copy");
        document.body.removeChild(temp);
    }

    if (copied) {
        copyCodeBtn.classList.add("is-copied");
        copyBtnLabelEl.textContent = "Copied";
        window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(resetCopyButton, 2000);
    }
}

function resetCopyButton() {
    window.clearTimeout(copyResetTimer);
    copyCodeBtn.classList.remove("is-copied");
    copyBtnLabelEl.textContent = "Copy";
}

function stripCodeFences(code) {
    const trimmed = String(code || "").trim();
    const match = trimmed.match(/^```(?:java)?\s*\n([\s\S]*?)\n?```$/i);
    return (match ? match[1] : trimmed).trim();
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

function cleanComplexity(text) {
    const trimmed = String(text || "").trim();
    const match = trimmed.match(/O\([^)]+\)/i);
    return match ? match[0] : trimmed || "-";
}

function parsePlainTextFallback(text) {
    function getSection(start, ends) {
        const match = text.match(new RegExp(start, "i"));
        if (!match || match.index === undefined) return "";
        const rest = text.slice(match.index + match[0].length);
        let earliest = rest.length;
        for (const end of ends) {
            const endMatch = rest.match(new RegExp(end, "i"));
            if (endMatch && endMatch.index !== undefined && endMatch.index < earliest) {
                earliest = endMatch.index;
            }
        }
        return rest.slice(0, earliest).trim();
    }

    function toList(raw) {
        return raw
            .split(/\r?\n/)
            .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
            .filter(Boolean);
    }

    const hint1 = getSection("Hint\\s*1\\s*:", ["Hint\\s*2\\s*:", "Approach\\s*:"]);
    const hint2 = getSection("Hint\\s*2\\s*:", ["Approach\\s*:"]);
    const combined = !hint1 ? getSection("Hint\\s*:", ["Approach\\s*:"]) : "";
    const combinedLines = combined ? toList(combined) : [];

    return {
        hint1: hint1 || combinedLines[0] || "Not available",
        hint2: hint2 || combinedLines.slice(1).join(" ") || "Not available",
        approach: toList(getSection("Approach\\s*:", ["Java Solution\\s*:", "Explanation\\s*:"])),
        javaSolution: stripCodeFences(
            getSection("Java Solution\\s*:", ["Explanation\\s*:", "Time Complexity\\s*:"])
        ),
        explanation: toList(getSection("Explanation\\s*:", ["Time Complexity\\s*:"])),
        timeComplexity: cleanComplexity(
            getSection("Time Complexity\\s*:", ["Space Complexity\\s*:"])
        ),
        spaceComplexity: cleanComplexity(
            getSection("Space Complexity\\s*:", [])
        )
    };
}

// Initialize controls on first load
autoResizeTextarea();
updateInputControls();
setViewState("empty");
