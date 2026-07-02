const API_KEY = "AQ.Ab8RN6LQZ5bizST24F8ftHh0KL5CSMT0";

const generateBtn = document.getElementById("generateBtn");

generateBtn.addEventListener("click", generateAnswer);

async function generateAnswer() {

    const question = document.getElementById("question").value.trim();

    if (!question) {
        alert("Please paste a LeetCode problem.");
        return;
    }

    document.getElementById("loading").classList.remove("hidden");
    document.getElementById("output").classList.add("hidden");

    const prompt = `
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

    try {

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                {
                                    text: prompt
                                }
                            ]
                        }
                    ],
                    generationConfig: {
                        temperature: 0.2,
                        maxOutputTokens: 1500
                    }
                })
            }
        );

        const data = await response.json();

        document.getElementById("loading").classList.add("hidden");

        if (!response.ok) {
            alert(data.error?.message || "Gemini API Error");
            return;
        }

        const text =
            data.candidates?.[0]?.content?.parts?.[0]?.text || "";

        console.log(text);

        fillOutput(text);

        document.getElementById("output").classList.remove("hidden");

    }

    catch (err) {

        document.getElementById("loading").classList.add("hidden");

        console.error(err);

        alert(err.message);

    }

}

function fillOutput(text) {

    document.getElementById("hint").innerHTML =
        getSection(text, "Hint:", "Approach:");

    document.getElementById("approach").innerHTML =
        getSection(text, "Approach:", "Java Solution:");

    document.getElementById("solution").textContent =
        getSection(text, "Java Solution:", "Explanation:");

    document.getElementById("explanation").innerHTML =
        getSection(text, "Explanation:", "Time Complexity:");

    document.getElementById("timeComplexity").textContent =
        cleanComplexity(
            getSection(text, "Time Complexity:", "Space Complexity:")
        );

    document.getElementById("spaceComplexity").textContent =
        cleanComplexity(
            getSection(text, "Space Complexity:", null)
        );
}

function getSection(text, start, end) {

    const startIndex = text.indexOf(start);

    if (startIndex === -1)
        return "Not Available";

    let result = text.substring(startIndex + start.length);

    if (end) {

        const endIndex = result.indexOf(end);

        if (endIndex !== -1) {

            result = result.substring(0, endIndex);

        }

    }

    return result.trim();

}

function cleanComplexity(text){

    const match = text.match(/O\([^)]+\)/i);

    if(match){

        return match[0];

    }

    return text.trim();

}