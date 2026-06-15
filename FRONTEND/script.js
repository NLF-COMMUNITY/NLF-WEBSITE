// ==========================================
// DOM ELEMENTS
// ==========================================
const spouseSection = document.getElementById("spouseSection");
const childrenSection = document.getElementById("childrenSection");

const wifeProfession = document.getElementById("wifeProfession");
const wifeProfessionOtherContainer = document.getElementById("wifeProfessionOtherContainer");
const childrenContainer = document.getElementById("childrenContainer");
const addChildButton = document.getElementById("addChild");

// Spiritual Containers
const wifeSalvationContainer = document.getElementById("wifeSalvationContainer");
const wifeBaptismContainer = document.getElementById("wifeBaptismContainer");
const personalSalvationContainer = document.getElementById("personalSalvationContainer");
const personalBaptismContainer = document.getElementById("personalBaptismContainer");

// ==========================================
// INITIAL STATE
// ==========================================
spouseSection.style.display = "none";
childrenSection.style.display = "none";
wifeProfessionOtherContainer.style.display = "none";
wifeSalvationContainer.style.display = "none";
wifeBaptismContainer.style.display = "none";
personalSalvationContainer.style.display = "none";
personalBaptismContainer.style.display = "none";

// ==========================================
// FORM TOGGLES
// ==========================================

// Helper function to handle radio toggles
// ==========================================
// PHONE NUMBER LOGIC
// ==========================================
const contactInput = document.getElementById("contact");
const whatsappInput = document.getElementById("whatsapp");
const sameAsContactCheck = document.getElementById("sameAsContact");

// 1. Force strict numeric input only
function enforceNumeric(e) {
    e.target.value = e.target.value.replace(/\D/g, ''); // Removes any non-digit character instantly
}
contactInput.addEventListener("input", enforceNumeric);
whatsappInput.addEventListener("input", enforceNumeric);

// 2. Handle Checkbox Toggle
sameAsContactCheck.addEventListener("change", function () {
    if (this.checked) {
        whatsappInput.value = contactInput.value;
        whatsappInput.readOnly = true;
        // Visually gray it out so the user knows it's locked
        whatsappInput.parentElement.style.backgroundColor = "#E2E8F0"; 
    } else {
        whatsappInput.readOnly = false;
        whatsappInput.parentElement.style.backgroundColor = "#FAFAFA";
        whatsappInput.value = ""; // Clear it if they uncheck
    }
});

// 3. Live update WhatsApp if they change Contact while checked
contactInput.addEventListener("input", function () {
    if (sameAsContactCheck.checked) {
        whatsappInput.value = this.value;
    }
});


function handleRadioToggle(radioName, targetContainer) {
    document.querySelectorAll(`input[name='${radioName}']`).forEach((radio) => {
        radio.addEventListener("change", () => {
            targetContainer.style.display = (radio.value === "yes" && radio.checked) ? "block" : "none";
        });
    });
}

// Attach toggles
handleRadioToggle("wifeAcceptedJesus", wifeSalvationContainer);
handleRadioToggle("wifeBaptized", wifeBaptismContainer);
handleRadioToggle("personalAccepted", personalSalvationContainer);
handleRadioToggle("personalBaptized", personalBaptismContainer);

// Married Toggle
document.querySelectorAll("input[name='married']").forEach((radio) => {
    radio.addEventListener("change", () => {
        if (radio.value === "yes" && radio.checked) {
            spouseSection.style.display = "block";
        } else {
            spouseSection.style.display = "none";
            childrenSection.style.display = "none"; // Hide kids if not married
        }
    });
});

// Have Kids Toggle
document.querySelectorAll("input[name='kids']").forEach((radio) => {
    radio.addEventListener("change", () => {
        childrenSection.style.display = (radio.value === "yes" && radio.checked) ? "block" : "none";
    });
});

// Wife Profession Toggle
wifeProfession.addEventListener("change", function () {
    wifeProfessionOtherContainer.style.display = this.value === "other" ? "block" : "none";
});

// ==========================================
// ADD / MANAGE CHILDREN
// ==========================================
// ==========================================
// ADD CHILD
// ==========================================
let childCount = 0;

addChildButton.addEventListener("click", () => {
    childCount++;
    const childCard = document.createElement("div");
    childCard.className = "child-card spiritual-box mt-4"; // Updated wrapper classes
    
    childCard.innerHTML = `
        <h4 style="margin-bottom: 15px; color: var(--primary);">Child ${childCount}</h4>
        
        <div class="form-grid">
            <div class="form-group"><label>Name *</label><input type="text" class="childName" required></div>
            <div class="form-group"><label>Birthday *</label><input type="date" class="childBirthday" required></div>
            <div class="form-group">
                <label>Current Status *</label>
                <select class="childStatus" required>
                    <option value="">Select</option>
                    <option value="school">School</option>
                    <option value="college">College</option>
                    <option value="working">Working</option>
                </select>
            </div>
        </div>

        <div class="schoolSection form-grid mt-3" style="display:none;">
            <div class="form-group"><label>School Name *</label><input type="text" class="schoolName"></div>
            <div class="form-group"><label>Class *</label><input type="text" class="schoolClass"></div>
        </div>

        <div class="collegeSection form-grid mt-3" style="display:none;">
            <div class="form-group"><label>College Name *</label><input type="text" class="collegeName"></div>
            <div class="form-group"><label>Course *</label><input type="text" class="collegeCourse"></div>
            <div class="form-group">
                <label>Year *</label>
                <select class="collegeYear">
                    <option value="">Select</option>
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                    <option>5th Year</option>
                </select>
            </div>
        </div>

        <div class="workingSection form-grid mt-3" style="display:none;">
            <div class="form-group full-width"><label>Company Name *</label><input type="text" class="companyName"></div>
        </div>

        <div class="form-group toggle-group mt-4">
            <label>Accepted Jesus?</label>
            <div class="toggle-pills">
                <input type="radio" name="childAccepted_${childCount}" id="c_acc_yes_${childCount}" value="yes" class="childAcceptedRadio">
                <label for="c_acc_yes_${childCount}">Yes</label>
                
                <input type="radio" name="childAccepted_${childCount}" id="c_acc_no_${childCount}" value="no" class="childAcceptedRadio" checked>
                <label for="c_acc_no_${childCount}">No</label>
            </div>
        </div>
        
        <div class="childSalvationContainer form-grid nested-grid mt-3" style="display:none;">
            <div class="form-group"><label>Year of Salvation</label><input type="number" class="childSalvationYear"></div>
            <div class="form-group"><label>Church / Place</label><input type="text" class="childSalvationPlace"></div>
            <div class="form-group full-width"><label>Testimony (Optional)</label><textarea class="childTestimony" rows="2"></textarea></div>
        </div>

        <div class="form-group toggle-group mt-3">
            <label>Baptized?</label>
            <div class="toggle-pills">
                <input type="radio" name="childBaptized_${childCount}" id="c_bap_yes_${childCount}" value="yes" class="childBaptizedRadio">
                <label for="c_bap_yes_${childCount}">Yes</label>
                
                <input type="radio" name="childBaptized_${childCount}" id="c_bap_no_${childCount}" value="no" class="childBaptizedRadio" checked>
                <label for="c_bap_no_${childCount}">No</label>
            </div>
        </div>
        
        <div class="childBaptismContainer form-grid nested-grid mt-3" style="display:none;">
            <div class="form-group"><label>Baptism Date</label><input type="date" class="childBaptismDate"></div>
            <div class="form-group"><label>Church Name</label><input type="text" class="childBaptismChurch"></div>
            <div class="form-group"><label>Pastor Name (Optional)</label><input type="text" class="childBaptismPastor"></div>
        </div>

        <button type="button" class="removeChild back-btn" style="color: #DC2626; margin-top: 20px; font-weight: 600;">🗑 Remove Child</button>
    `;

    childrenContainer.appendChild(childCard);
});
// Event Delegation for Child Dynamic Elements (Status, Salvation, Baptism, Remove)
childrenContainer.addEventListener("change", function (event) {
    const card = event.target.closest(".child-card");

    // Status Toggle
    if (event.target.classList.contains("childStatus")) {
        const schoolSection = card.querySelector(".schoolSection");
        const collegeSection = card.querySelector(".collegeSection");
        const workingSection = card.querySelector(".workingSection");

        schoolSection.style.display = "none";
        collegeSection.style.display = "none";
        workingSection.style.display = "none";

        if (event.target.value === "school") schoolSection.style.display = "block";
        if (event.target.value === "college") collegeSection.style.display = "block";
        if (event.target.value === "working") workingSection.style.display = "block";
    }

    // Child Salvation Toggle
    if (event.target.classList.contains("childAcceptedRadio")) {
        const container = card.querySelector(".childSalvationContainer");
        container.style.display = event.target.value === "yes" ? "block" : "none";
    }

    // Child Baptism Toggle
    if (event.target.classList.contains("childBaptizedRadio")) {
        const container = card.querySelector(".childBaptismContainer");
        container.style.display = event.target.value === "yes" ? "block" : "none";
    }
});

// Handle Child Removal
childrenContainer.addEventListener("click", function (event) {
    if (event.target.classList.contains("removeChild")) {
        event.target.closest(".child-card").remove();
        updateChildNumbers();
    }
});

function updateChildNumbers() {
    const cards = document.querySelectorAll(".child-card");
    childCount = cards.length;
    cards.forEach((card, index) => {
        card.querySelector("h3").textContent = `Child ${index + 1}`;
    });
}

// ==========================================
// FORM SUBMISSION & DATA GATHERING
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbxGmg31JVaqY3GwTJ9_OHwVymD0XLBmZRvMi7k5217-Ti-HbTpGBRjTK6fk7gOfsb2E/exec"; // <-- Paste URL here

document.getElementById("registrationForm").addEventListener("submit", function (e) {
    e.preventDefault();

    // Change button text to show progress
    const submitBtn = this.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = "Registering...";
    submitBtn.disabled = true;

    // Helper to get checked radio value
    const getRadio = (name) => {
        const checked = document.querySelector(`input[name="${name}"]:checked`);
        return checked ? checked.value : "";
    };

    // 1. Gather Personal Data
    const formData = {
        personal: {
            name: document.getElementById("name").value,
            email: document.getElementById("email").value,
            contact: document.getElementById("contact").value,
            whatsapp: document.getElementById("whatsapp").value,
            dob: document.getElementById("dob").value,
            gender: document.getElementById("gender").value,
            occupation: document.getElementById("occupation").value,
            address: document.getElementById("address").value,
            married: getRadio("married"),
            acceptedJesus: getRadio("personalAccepted"),
            salvationYear: document.getElementById("personalSalvationYear").value,
            salvationPlace: document.getElementById("personalSalvationPlace").value,
            testimony: document.getElementById("personalTestimony").value,
            baptized: getRadio("personalBaptized"),
            baptismDate: document.getElementById("personalBaptismDate").value,
            baptismChurch: document.getElementById("personalBaptismChurch").value,
            baptismPastor: document.getElementById("personalBaptismPastor").value,
            anniversary: document.getElementById("anniversary") ? document.getElementById("anniversary").value : ""
        },
        spouse: null,
        children: []
    };

    // 2. Gather Spouse Data (if applicable)
    if (formData.personal.married === "yes") {
        let prof = document.getElementById("wifeProfession").value;
        if (prof === "other") prof = document.getElementById("wifeProfessionOther").value;

        formData.spouse = {
            name: document.getElementById("wifeName").value,
            birthday: document.getElementById("wifeBirthday").value,
            profession: prof,
            acceptedJesus: getRadio("wifeAcceptedJesus"),
            salvationYear: document.getElementById("wifeSalvationYear").value,
            salvationPlace: document.getElementById("wifeSalvationPlace").value,
            testimony: document.getElementById("wifeTestimony").value,
            baptized: getRadio("wifeBaptized"),
            baptismDate: document.getElementById("wifeBaptismDate").value,
            baptismChurch: document.getElementById("wifeBaptismChurch").value,
            baptismPastor: document.getElementById("wifeBaptismPastor").value
        };
    }

    // 3. Gather Children Data (if applicable)
    if (getRadio("kids") === "yes") {
        const childCards = document.querySelectorAll(".child-card");
        childCards.forEach((card, index) => {
            // Because radio names are dynamically generated with an index:
            const childNum = index + 1; 
            
            formData.children.push({
                name: card.querySelector(".childName").value,
                birthday: card.querySelector(".childBirthday").value,
                status: card.querySelector(".childStatus").value,
                schoolName: card.querySelector(".schoolName") ? card.querySelector(".schoolName").value : "",
                schoolClass: card.querySelector(".schoolClass") ? card.querySelector(".schoolClass").value : "",
                collegeName: card.querySelector(".collegeName") ? card.querySelector(".collegeName").value : "",
                collegeCourse: card.querySelector(".collegeCourse") ? card.querySelector(".collegeCourse").value : "",
                collegeYear: card.querySelector(".collegeYear") ? card.querySelector(".collegeYear").value : "",
                companyName: card.querySelector(".companyName") ? card.querySelector(".companyName").value : "",
                acceptedJesus: getRadio(`childAccepted_${childNum}`),
                salvationYear: card.querySelector(".childSalvationYear") ? card.querySelector(".childSalvationYear").value : "",
                salvationPlace: card.querySelector(".childSalvationPlace") ? card.querySelector(".childSalvationPlace").value : "",
                testimony: card.querySelector(".childTestimony") ? card.querySelector(".childTestimony").value : "",
                baptized: getRadio(`childBaptized_${childNum}`),
                baptismDate: card.querySelector(".childBaptismDate") ? card.querySelector(".childBaptismDate").value : "",
                baptismChurch: card.querySelector(".childBaptismChurch") ? card.querySelector(".childBaptismChurch").value : "",
                baptismPastor: card.querySelector(".childBaptismPastor") ? card.querySelector(".childBaptismPastor").value : ""
            });
        });
    }

    // 4. SEND TO GOOGLE APPS SCRIPT
    // 4. SEND TO GOOGLE APPS SCRIPT
    fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(formData)
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            // Show custom success modal
            document.getElementById("registrationForm").reset();
            document.getElementById("modalMessage").textContent = data.message;
            document.getElementById("successModal").classList.add("active");
        } else {
            // Keep simple alert for errors
            alert("❌ " + data.message); 
        }
    })
    .catch(error => {
        console.error("Error:", error);
        alert("An error occurred while submitting. Please try again.");
    })
    .finally(() => {
        // Restore button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    });
});

// ==========================================
// MODAL CLOSE ACTION
// ==========================================
document.getElementById("modalCloseBtn").addEventListener("click", () => {
    document.getElementById("successModal").classList.remove("active");
    window.location.href = "home.html"; // Redirects back to the landing page
});
