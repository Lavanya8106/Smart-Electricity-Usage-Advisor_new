// ==========================================
// SMART ELECTRICITY USAGE ADVISOR
// Front end - talks to the Flask backend
// ==========================================


// 1. Helper: send a request to the backend
async function api(url, method = "GET", body = null) {

    const options = {
        method: method,
        headers: { "Content-Type": "application/json" }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong");
    }

    return data;
}


// 2. Helper: create a table cell
function makeCell(text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    return cell;
}


// 3. Helper: create a status badge
function makeBadge(text, cssClass) {
    const badge = document.createElement("span");
    badge.className = "status " + cssClass;
    badge.textContent = text;
    return badge;
}


// 4. Display current date
function displayDate() {
    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}


// 5. Load everything from the backend and redraw the page
async function loadDashboard() {

    try {
        const data = await api("/api/summary");

        showCards(data);
        showChart(data.rooms);
        showMessages("alertList", data.alerts, "alert", "No alerts. Everything looks fine!");
        showMessages("recommendationList", data.recommendations, "recommendation");
        showRooms(data.rooms);
        showAppliances(data.appliances);
        fillRoomDropdown(data.rooms);

    } catch (error) {
        alert("Could not load data. Is the Flask server running?");
        console.error(error);
    }
}


// 6. Summary cards
function showCards(data) {

    document.getElementById("totalEnergy").textContent =
        data.total_energy.toFixed(2) + " kWh";

    document.getElementById("totalBill").textContent =
        "₹ " + data.daily_bill.toFixed(2);

    document.getElementById("monthlyBill").textContent =
        "₹ " + data.monthly_bill.toFixed(0);

    document.getElementById("activeAppliances").textContent =
        data.active_appliances;

    document.getElementById("totalAppliances").textContent =
        data.total_appliances;
}


// 7. Bar chart (room-wise consumption)
function showChart(rooms) {

    const chart = document.getElementById("barChart");
    chart.innerHTML = "";

    const maxEnergy = Math.max(...rooms.map(r => r.energy), 0.1);

    rooms.forEach(room => {

        const item = document.createElement("div");
        item.className = "bar-item";

        const value = document.createElement("span");
        value.textContent = room.energy.toFixed(2);

        const bar = document.createElement("div");
        bar.className = "bar";
        bar.style.height = Math.max((room.energy / maxEnergy) * 130, 4) + "px";

        const label = document.createElement("span");
        label.textContent = room.name;

        item.appendChild(value);
        item.appendChild(bar);
        item.appendChild(label);
        chart.appendChild(item);
    });
}


// 8. Alerts and recommendations
function showMessages(containerId, messages, cssClass, emptyText) {

    const container = document.getElementById(containerId);
    container.innerHTML = "";

    if (messages.length === 0 && emptyText) {
        messages = [emptyText];
        cssClass = "recommendation";
    }

    messages.forEach(text => {
        const box = document.createElement("div");
        box.className = cssClass;
        box.textContent = text;
        container.appendChild(box);
    });
}


// 9. Room table
function showRooms(rooms) {

    const table = document.getElementById("roomTableBody");
    table.innerHTML = "";

    rooms.forEach(room => {

        const row = document.createElement("tr");

        row.appendChild(makeCell(room.name));
        row.appendChild(makeCell(room.type));
        row.appendChild(makeCell(room.energy.toFixed(2) + " kWh"));

        const statusCell = document.createElement("td");
        statusCell.appendChild(
            makeBadge(room.status, room.status === "High Usage" ? "high" : "normal")
        );
        row.appendChild(statusCell);

        table.appendChild(row);
    });
}


// 10. Appliance table
function showAppliances(appliances) {

    const table = document.getElementById("applianceTableBody");
    table.innerHTML = "";

    appliances.forEach(appliance => {

        const row = document.createElement("tr");

        row.appendChild(makeCell(appliance.name));
        row.appendChild(makeCell(appliance.room));
        row.appendChild(makeCell(appliance.power + " W"));
        row.appendChild(makeCell(appliance.hours));
        row.appendChild(makeCell(appliance.energy.toFixed(2) + " kWh"));

        const statusCell = document.createElement("td");
        statusCell.appendChild(
            makeBadge(appliance.status, appliance.status === "ON" ? "normal" : "off")
        );
        row.appendChild(statusCell);

        // Action buttons
        const actionCell = document.createElement("td");

        const toggleBtn = document.createElement("button");
        toggleBtn.className = "btn-small";
        toggleBtn.textContent = appliance.status === "ON" ? "Turn OFF" : "Turn ON";
        toggleBtn.addEventListener("click", () => toggleAppliance(appliance.id));

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "btn-small btn-danger";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => deleteAppliance(appliance.id));

        actionCell.appendChild(toggleBtn);
        actionCell.appendChild(deleteBtn);
        row.appendChild(actionCell);

        table.appendChild(row);
    });
}


// 11. Room dropdown inside the appliance form
function fillRoomDropdown(rooms) {

    const dropdown = document.getElementById("applianceRoom");
    const selected = dropdown.value;

    dropdown.innerHTML = "";

    rooms.forEach(room => {
        const option = document.createElement("option");
        option.value = room.name;
        option.textContent = room.name;
        dropdown.appendChild(option);
    });

    if (selected) {
        dropdown.value = selected;
    }
}


// 12. Show / hide forms
function showRoomForm()       { document.getElementById("roomForm").style.display = "block"; }
function hideRoomForm()       { document.getElementById("roomForm").style.display = "none"; }
function showApplianceForm()  { document.getElementById("applianceForm").style.display = "block"; }
function hideApplianceForm()  { document.getElementById("applianceForm").style.display = "none"; }


// 13. Add a room
async function addRoom() {

    const name = document.getElementById("roomName").value.trim();
    const type = document.getElementById("roomType").value;

    try {
        await api("/api/rooms", "POST", { name: name, type: type });

        document.getElementById("roomName").value = "";
        hideRoomForm();
        loadDashboard();

    } catch (error) {
        alert(error.message);
    }
}


// 14. Add an appliance
async function addAppliance() {

    const body = {
        name:   document.getElementById("applianceName").value.trim(),
        room:   document.getElementById("applianceRoom").value,
        power:  document.getElementById("appliancePower").value,
        hours:  document.getElementById("applianceHours").value,
        status: document.getElementById("applianceStatus").value
    };

    try {
        await api("/api/appliances", "POST", body);

        document.getElementById("applianceName").value = "";
        document.getElementById("appliancePower").value = "";
        document.getElementById("applianceHours").value = "";
        hideApplianceForm();
        loadDashboard();

    } catch (error) {
        alert(error.message);
    }
}


// 15. Turn an appliance ON / OFF
async function toggleAppliance(id) {
    try {
        await api("/api/appliances/" + id + "/toggle", "PATCH");
        loadDashboard();
    } catch (error) {
        alert(error.message);
    }
}


// 16. Delete an appliance
async function deleteAppliance(id) {

    if (!confirm("Delete this appliance?")) {
        return;
    }

    try {
        await api("/api/appliances/" + id, "DELETE");
        loadDashboard();
    } catch (error) {
        alert(error.message);
    }
}


// 16. Voice and typed questions about dashboard estimates
function setupVoiceAssistant() {
    const voiceButton = document.getElementById("voiceButton");
    const voiceForm = document.getElementById("voiceForm");
    const questionInput = document.getElementById("voiceQuestion");
    const status = document.getElementById("voiceStatus");
    const answer = document.getElementById("voiceAnswer");

    function speak(text) {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-IN";
        window.speechSynthesis.speak(utterance);
    }

    async function answerQuestion(question, speakAnswer = false) {
        const query = question.trim().toLowerCase();
        if (!query) {
            status.textContent = "Ask or type a question first.";
            return;
        }

        status.textContent = "Checking the latest dashboard estimates...";
        try {
            const data = await api("/api/summary");
            const room = data.rooms.find(item => query.includes(item.name.toLowerCase()));
            let response;

            if (room) {
                response = `${room.name} is estimated to use ${room.energy.toFixed(2)} kilowatt-hours per day. Its status is ${room.status}.`;
            } else if (["bill", "cost", "rupee", "rupees"].some(word => query.includes(word))) {
                response = `The estimated bill is ${data.daily_bill.toFixed(2)} rupees per day, or about ${data.monthly_bill.toFixed(0)} rupees for 30 days.`;
            } else if (["alert", "problem", "high usage", "warning"].some(word => query.includes(word))) {
                response = data.alerts.length ? data.alerts.join(" ") : "There are no high-usage alerts in the current estimate.";
            } else if (["tip", "advice", "save", "recommend", "suggestion"].some(word => query.includes(word))) {
                response = data.recommendations[0] || "There are no recommendations right now.";
            } else if (["which room", "highest room", "most energy", "biggest user", "uses the most"].some(word => query.includes(word))) {
                const highestRoom = [...data.rooms].sort((a, b) => b.energy - a.energy)[0];
                response = highestRoom
                    ? `${highestRoom.name} has the highest estimated daily usage at ${highestRoom.energy.toFixed(2)} kilowatt-hours.`
                    : "There are no rooms in the dashboard yet.";
            } else if (["usage", "energy", "electricity", "consumption", "kilowatt", "kwh"].some(word => query.includes(word))) {
                response = `The estimated total usage is ${data.total_energy.toFixed(2)} kilowatt-hours per day across the listed appliances.`;
            } else {
                response = "Try asking: How much energy do we use? Which room uses the most? What is the estimated bill? Are there any alerts? Give me a saving tip.";
            }

            answer.textContent = response;
            status.textContent = "Answer ready.";
            if (speakAnswer) speak(response);
        } catch (error) {
            status.textContent = "I couldn't load the dashboard data. Check that the Flask app is running.";
            answer.textContent = error.message;
        }
    }

    voiceForm.addEventListener("submit", event => {
        event.preventDefault();
        answerQuestion(questionInput.value, true);
    });

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        voiceButton.disabled = true;
        voiceButton.title = "Voice input is not supported in this browser. You can type a question instead.";
        status.textContent = "Voice input is not supported in this browser. Type a question below instead.";
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    voiceButton.addEventListener("click", () => {
        status.textContent = "Listening... Ask one question.";
        try {
            recognition.start();
        } catch (error) {
            status.textContent = "Voice input is already starting. Please wait a moment and try again.";
        }
    });

    recognition.onresult = event => {
        const question = event.results[0][0].transcript;
        questionInput.value = question;
        status.textContent = `I heard: “${question}”`;
        answerQuestion(question, true);
    };

    recognition.onerror = event => {
        status.textContent = event.error === "not-allowed"
            ? "Microphone permission was blocked. Allow microphone access or type your question."
            : `Voice input error: ${event.error}. You can type your question instead.`;
    };

    recognition.onend = () => {
        if (status.textContent === "Listening... Ask one question.") {
            status.textContent = "No speech was detected. Try again or type your question.";
        }
    };
}

function setupVoiceAssistant() {
    const micButton = document.getElementById("voiceButton");
    const form = document.getElementById("voiceForm");
    const input = document.getElementById("voiceQuestion");
    const status = document.getElementById("voiceStatus");
    const answer = document.getElementById("voiceAnswer");

    function speak(text) {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const message = new SpeechSynthesisUtterance(text);
        message.lang = "en-IN";
        window.speechSynthesis.speak(message);
    }

    async function answerQuestion(question, readAloud = true) {
        const q = question.trim().toLowerCase();
        if (!q) {
            status.textContent = "Ask or type a question first.";
            return;
        }

        status.textContent = "Checking the dashboard...";
        try {
            const data = await api("/api/summary");
            const room = data.rooms.find(r => q.includes(r.name.toLowerCase()));
            let reply;

            if (room) {
                reply = `${room.name} is estimated to use ${room.energy.toFixed(2)} kilowatt-hours per day. Status: ${room.status}.`;
            } else if (q.includes("bill") || q.includes("cost")) {
                reply = `The estimated bill is ${data.daily_bill.toFixed(2)} rupees per day and about ${data.monthly_bill.toFixed(0)} rupees for 30 days.`;
            } else if (q.includes("alert") || q.includes("problem")) {
                reply = data.alerts.length
                    ? data.alerts.join(" ")
                    : "There are no high-usage alerts in the current estimate.";
            } else if (q.includes("tip") || q.includes("advice") || q.includes("save")) {
                reply = data.recommendations[0] || "There are no recommendations right now.";
            } else if (q.includes("which room") || q.includes("most energy")) {
                const topRoom = [...data.rooms].sort((a, b) => b.energy - a.energy)[0];
                reply = topRoom
                    ? `${topRoom.name} has the highest estimated use at ${topRoom.energy.toFixed(2)} kilowatt-hours per day.`
                    : "There are no rooms yet.";
            } else {
                reply = `The estimated total use is ${data.total_energy.toFixed(2)} kilowatt-hours per day.`;
            }

            answer.textContent = reply;
            status.textContent = "Answer ready.";
            if (readAloud) speak(reply);
        } catch (error) {
            status.textContent = "Could not load dashboard data. Is Flask running?";
            answer.textContent = error.message;
        }
    }

    form.addEventListener("submit", event => {
        event.preventDefault();
        answerQuestion(input.value);
    });

    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        micButton.disabled = true;
        status.textContent =
            "Voice input is unavailable in this browser. Type a question instead.";
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    micButton.addEventListener("click", () => {
        status.textContent = "Listening... Ask one question.";
        try {
            recognition.start();
        } catch {
            status.textContent = "Voice input is starting. Please try again in a moment.";
        }
    });

    recognition.onresult = event => {
        const question = event.results[0][0].transcript;
        input.value = question;
        answerQuestion(question, true);
    };

    recognition.onerror = event => {
        status.textContent =
            event.error === "not-allowed"
                ? "Allow microphone access, or type your question."
                : `Voice input error: ${event.error}. You can type instead.`;
    };
}
// 17. Start when page opens
document.addEventListener("DOMContentLoaded", function () {
    displayDate();
    setupVoiceAssistant();
    loadDashboard();
});