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

    try {

        const response = await fetch("/.netlify/functions/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question })
        });

        const data = await response.json().catch(() => null);

        document.getElementById("loading").classList.add("hidden");

        if (!response.ok) {
            alert(data?.error?.message || `Server Error (${response.status})`);
            return;
        }

        const text = data?.text || "";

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