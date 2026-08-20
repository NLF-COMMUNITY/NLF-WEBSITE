import { RegistrationPayload, FellowshipRsvps, CalendarEvent } from './types';

// ==========================================
// CONFIGURATION & API
// ==========================================
const CONFIG = {
    API_URL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
    TIMEOUT: 12000
};

const Auth = {
    getToken: () => localStorage.getItem("nlf_token"),
    getUser: () => JSON.parse(localStorage.getItem("nlf_user") || "null"),
    saveSession: (token: string, user: any) => {
        localStorage.setItem("nlf_token", token);
        localStorage.setItem("nlf_user", JSON.stringify(user));
    },
    logout: () => {
        localStorage.removeItem("nlf_token");
        localStorage.removeItem("nlf_user");
        window.location.href = "index.html";
    }
};

const ApiService = {
    _isProcessing: false,

    async get(endpoint: string): Promise<any> {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
        try {
            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, { 
                signal: controller.signal,
                headers: { 'Accept': 'application/json' }
            });
            if (response.status === 401) {
                Auth.logout();
            }
            if (!response.ok) throw new Error("Network response was not ok");
            return await response.json();
        } finally {
            clearTimeout(id);
        }
    },

    async post(endpoint: string, data: any): Promise<any> {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
        try {
            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(data),
                signal: controller.signal
            });
            if (response.status === 401 && !endpoint.startsWith("/auth/login")) {
                Auth.logout();
            }
            const result = await response.json();
            if (!response.ok) throw new Error(result.detail || "Server error occurred");
            return result;
        } finally {
            clearTimeout(id);
        }
    }
};

// ==========================================
// UTILITIES
// ==========================================
function setBtnLoading(btnId: string, isLoading: boolean, originalText: string = "Submit") {
    const btn = document.getElementById(btnId) as HTMLButtonElement;
    if (!btn) return;
    btn.disabled = isLoading;
    btn.innerHTML = isLoading 
        ? `<span class="loader-spinner"></span> Processing...` 
        : originalText;
}

function calculateAge(birthdayStr: string): number {
    if (!birthdayStr) return 0;
    const today = new Date();
    const birthDate = new Date(birthdayStr);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

// Global modal triggers
function showSuccessModal(title: string, message: string) {
    const modal = document.getElementById("successModal");
    const mTitle = document.getElementById("modalTitle");
    const mMsg = document.getElementById("modalMessage");
    if (modal && mTitle && mMsg) {
        mTitle.textContent = title;
        mMsg.textContent = message;
        modal.classList.add("active");
    } else {
        alert(`${title}: ${message}`);
    }
}

// Close Modal
document.getElementById("modalCloseBtn")?.addEventListener("click", () => {
    document.getElementById("successModal")?.classList.remove("active");
});

// ==========================================
// DASHBOARD WIDGETS (INDEX.HTML ONLY)
// ==========================================
async function initDashboardWidgets() {
    const eventsWidget = document.getElementById("upcomingEventsWidget");
    const rsvpHeadcount = document.getElementById("rsvpHeadcount");
    const rsvpBreakdown = document.getElementById("rsvpBreakdownWidget");

    if (eventsWidget) {
        try {
            const events: CalendarEvent[] = await ApiService.get("/events");
            // Filter preaching or event schedules happening from today onwards
            const todayStr = new Date().toISOString().split('T')[0];
            const futureEvents = events
                .filter(e => e.event_date >= todayStr && e.event_type !== 'birthday' && e.event_type !== 'anniversary')
                .sort((a, b) => a.event_date.localeCompare(b.event_date))
                .slice(0, 3);

            if (futureEvents.length === 0) {
                eventsWidget.innerHTML = `<p class="no-data-placeholder">No upcoming services scheduled.</p>`;
            } else {
                eventsWidget.innerHTML = futureEvents.map(e => `
                    <div class="widget-item">
                        <div class="widget-date">${new Date(e.event_date).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</div>
                        <div class="widget-details">
                            <strong>${e.title}</strong>
                            ${e.preacher ? `<span class="widget-sub">🎙 ${e.preacher}</span>` : ''}
                            ${e.worship_leader ? `<span class="widget-sub">🎵 ${e.worship_leader}</span>` : ''}
                        </div>
                    </div>
                `).join('');
            }
        } catch (err) {
            eventsWidget.innerHTML = `<p class="error-placeholder">Failed to load schedule.</p>`;
        }
    }

    if (rsvpHeadcount) {
        try {
            const rsvpData = await ApiService.get("/rsvp");
            rsvpHeadcount.textContent = rsvpData.total_headcount || "0";
            if (rsvpBreakdown) {
                rsvpBreakdown.innerHTML = `
                    <div class="rsvp-breakdown-row">
                        <span>Members: <strong>${rsvpData.breakdown.members}</strong></span>
                        <span>Spouses: <strong>${rsvpData.breakdown.spouses}</strong></span>
                        <span>Children: <strong>${rsvpData.breakdown.children}</strong></span>
                        <span>Guests: <strong>${rsvpData.breakdown.guests}</strong></span>
                    </div>
                `;
            }
        } catch (err) {
            rsvpHeadcount.textContent = "Error";
        }
    }
}

// ==========================================
// PORTAL TABS SWITCHING (HOME.HTML ONLY)
// ==========================================
function switchTab(tabId: string) {
    
    // Conditional Logic: Show Profile if logged in, else show Login
    if (tabId === "profile" && !Auth.getUser()) {
        tabId = "login";
    }
    if (tabId === "login" && Auth.getUser()) {
        tabId = "profile";
    }

    // Update active class in links using modern iteration
    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.remove("active");
    });
    const activeLink = document.getElementById(`tab-link-${tabId}`);
    if (activeLink) activeLink.classList.add("active");

    // Show content, hide others
    document.querySelectorAll(".portal-tab-content").forEach(el => {
        (el as HTMLElement).style.display = "none";
    });
    const activeContent = document.getElementById(`tab-content-${tabId}`);
    if (activeContent) activeContent.style.display = "block";

    // Trigger specific tab initiators
    if (tabId === "calendar") {
        initCalendar();
    }
    
    if (tabId === "register") {
        prefillRegistrationForm();
    }

    // Re-initialize icons for new content if needed
    if ((window as any).lucide) {
        (window as any).lucide.createIcons();
    }
}

async function prefillRegistrationForm() {
    const user = Auth.getUser();
    if (!user) return;

    try {
        const data = await ApiService.get(`/auth/me?email=${user.email}`);
        if (data) {
            (document.getElementById("name") as HTMLInputElement).value = data.name || "";
            (document.getElementById("email") as HTMLInputElement).value = data.email || "";
            (document.getElementById("contact") as HTMLInputElement).value = data.contact || "";
            (document.getElementById("dob") as HTMLInputElement).value = data.dob || "";
            // Pre-fill more fields as needed...
        }
    } catch (err) {
        console.error("Could not prefill form", err);
    }
}

function initTabs() {
    const tabs = ["register", "calendar", "rsvp", "profile", "login"];
    tabs.forEach(tab => {
        const link = document.getElementById(`tab-link-${tab}`);
        link?.addEventListener("click", (e) => {
            e.preventDefault();
            switchTab(tab);
        });
    });

    // Check URL params
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get("tab");
    if (tabParam && tabs.includes(tabParam)) {
        switchTab(tabParam);
    } else {
        const regEl = document.getElementById("tab-content-register");
        if (regEl) switchTab("register");
    }
}

// ==========================================
// REGISTRATION STEPPER LOGIC
// ==========================================
let currentStep = 1;

function showStep(step: number) {
    currentStep = step;
    
    // Toggle active form step panels
    document.querySelectorAll(".form-step").forEach(el => {
        el.classList.remove("active");
    });
    const activeStepEl = document.querySelector(`.form-step[data-step="${step}"]`);
    if (activeStepEl) activeStepEl.classList.add("active");

    // Toggle indicator highlights
    document.querySelectorAll(".step-indicator").forEach(el => {
        const indicatorStep = parseInt(el.getAttribute("data-step") || "0", 10);
        if (indicatorStep <= step) {
            el.classList.add("active");
        } else {
            el.classList.remove("active");
        }
    });

    // Toggle Navigation Buttons
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const submitBtn = document.getElementById("submitRegBtn");
    
    if (prevBtn) prevBtn.style.display = step === 1 ? "none" : "inline-block";
    if (nextBtn) nextBtn.style.display = step === 6 ? "none" : "inline-block";
    if (submitBtn) submitBtn.style.display = step === 6 ? "inline-block" : "none";
}

function validateStep(step: number): boolean {
    const stepEl = document.querySelector(`.form-step[data-step="${step}"]`);
    if (!stepEl) return true;

    // Trigger native browser validations on active inputs
    const inputs = stepEl.querySelectorAll("input[required], select[required], textarea[required]");
    let valid = true;
    inputs.forEach(input => {
        const inputEl = input as HTMLInputElement | HTMLSelectElement;
        if (!inputEl.reportValidity()) {
            valid = false;
        }
    });

    // Additional validations
    if (step === 1) {
        // DOB check
        const dob = (document.getElementById("dob") as HTMLInputElement).value;
        if (!dob) return false;
    }
    
    return valid;
}

function initRegistrationStepper() {
    const nextBtn = document.getElementById("nextBtn");
    const prevBtn = document.getElementById("prevBtn");

    nextBtn?.addEventListener("click", () => {
        if (validateStep(currentStep)) {
            // If going to Step 2 but not married, skip spouse details
            const isMarried = (document.getElementById("mar_yes") as HTMLInputElement)?.checked;
            let targetStep = currentStep + 1;
            
            if (currentStep === 1 && !isMarried) {
                targetStep = 3; // Skip Step 2 (Spouse details)
            }
            
            // If going to Step 3 but has no kids, skip children list
            const hasKids = (document.getElementById("kids_yes") as HTMLInputElement)?.checked;
            if (currentStep === 2 && !hasKids) {
                targetStep = 4; // Skip Step 3 (Children details)
            }
            if (currentStep === 1 && !isMarried && !hasKids) {
                targetStep = 4; // Skip both Spouse & Children
            }

            showStep(targetStep);
        }
    });

    prevBtn?.addEventListener("click", () => {
        const isMarried = (document.getElementById("mar_yes") as HTMLInputElement)?.checked;
        const hasKids = (document.getElementById("kids_yes") as HTMLInputElement)?.checked;
        let targetStep = currentStep - 1;

        if (currentStep === 4) {
            if (hasKids) {
                targetStep = 3;
            } else if (isMarried) {
                targetStep = 2;
            } else {
                targetStep = 1;
            }
        } else if (currentStep === 3 && !isMarried) {
            targetStep = 1;
        }

        showStep(targetStep);
    });

    // Handle Address Combination
    const addressFields = [
        "address_door_no", "address_house_no", "address_flat_name",
        "address_street_1", "address_street_2", "address_area_1",
        "address_area_2", "address_pin"
    ];
    
    const updateAddressBox = () => {
        const door = (document.getElementById("address_door_no") as HTMLInputElement)?.value || "";
        const house = (document.getElementById("address_house_no") as HTMLInputElement)?.value || "";
        const flat = (document.getElementById("address_flat_name") as HTMLInputElement)?.value || "";
        const street1 = (document.getElementById("address_street_1") as HTMLInputElement)?.value || "";
        const street2 = (document.getElementById("address_street_2") as HTMLInputElement)?.value || "";
        const area1 = (document.getElementById("address_area_1") as HTMLInputElement)?.value || "";
        const area2 = (document.getElementById("address_area_2") as HTMLInputElement)?.value || "";
        const pin = (document.getElementById("address_pin") as HTMLInputElement)?.value || "";

        let conc = `Door No. ${door}; House No. ${house}`;
        if (flat) conc += `, ${flat}`;
        conc += `,\n${street1}`;
        if (street2) conc += `, ${street2}`;
        conc += `,\n${area1}`;
        if (area2) conc += `, ${area2}`;
        conc += `,\nChennai ${pin}, Tamil Nadu.`;

        const addressText = document.getElementById("address") as HTMLTextAreaElement;
        if (addressText) addressText.value = conc;
    };

    addressFields.forEach(id => {
        document.getElementById(id)?.addEventListener("input", updateAddressBox);
    });

    // Marital Status Toggle
    const handleMaritalToggle = () => {
        const isMarried = (document.getElementById("mar_yes") as HTMLInputElement)?.checked;
        const spouseSection = document.getElementById("spouseSection");
        const rsvpSpouse = document.getElementById("reg_rsvp_spouse_lbl");
        
        if (spouseSection) spouseSection.style.display = isMarried ? "block" : "none";
        if (rsvpSpouse) rsvpSpouse.style.display = isMarried ? "block" : "none";
    };

    document.querySelectorAll("input[name='married']").forEach(radio => {
        radio.addEventListener("change", handleMaritalToggle);
    });

    // Wife Profession toggle
    const wifeProf = document.getElementById("wifeProfession") as HTMLSelectElement;
    wifeProf?.addEventListener("change", () => {
        const spec = document.getElementById("wifeProfessionOtherContainer");
        if (spec) spec.style.display = wifeProf.value === "other" ? "block" : "none";
    });

    // Radio toggles for Spousal Spiritual Backgrounds
    const handleSalvationToggle = (radioName: string, containerId: string) => {
        document.querySelectorAll(`input[name='${radioName}']`).forEach(radio => {
            radio.addEventListener("change", (e) => {
                const val = (e.target as HTMLInputElement).value;
                const container = document.getElementById(containerId);
                if (container) container.style.display = val === "yes" ? "grid" : "none";
            });
        });
    };
    
    handleSalvationToggle("wifeAcceptedJesus", "wifeSalvationContainer");
    handleSalvationToggle("wifeBaptized", "wifeBaptismContainer");
    handleSalvationToggle("personalAccepted", "personalSalvationContainer");
    handleSalvationToggle("personalBaptized", "personalBaptismContainer");

    // Children Toggle
    const handleChildrenToggle = () => {
        const hasKids = (document.getElementById("kids_yes") as HTMLInputElement)?.checked;
        const childSect = document.getElementById("childrenSection");
        if (childSect) childSect.style.display = hasKids ? "block" : "none";
    };
    
    document.querySelectorAll("input[name='kids']").forEach(radio => {
        radio.addEventListener("change", handleChildrenToggle);
    });

    // Contact Logic
    const contactInput = document.getElementById("contact") as HTMLInputElement;
    const phone2Input = document.getElementById("phone_2") as HTMLInputElement;
    const whatsappInput = document.getElementById("whatsapp") as HTMLInputElement;
    const sameAsCheck = document.getElementById("sameAsContact") as HTMLInputElement;
    const emergencyPhone = document.getElementById("emergency_phone") as HTMLInputElement;

    const enforceNum = (e: Event) => {
        const t = e.target as HTMLInputElement;
        t.value = t.value.replace(/\D/g, "");
    };

    [contactInput, phone2Input, whatsappInput, emergencyPhone].forEach(el => {
        el?.addEventListener("input", enforceNum);
    });

    sameAsCheck?.addEventListener("change", () => {
        if (sameAsCheck.checked && contactInput && whatsappInput) {
            whatsappInput.value = contactInput.value;
            whatsappInput.readOnly = true;
            if (whatsappInput.parentElement) whatsappInput.parentElement.style.backgroundColor = "#E2E8F0";
        } else if (whatsappInput) {
            whatsappInput.value = "";
            whatsappInput.readOnly = false;
            if (whatsappInput.parentElement) whatsappInput.parentElement.style.backgroundColor = "#FAFAFA";
        }
    });

    contactInput?.addEventListener("input", () => {
        if (sameAsCheck?.checked && whatsappInput) {
            whatsappInput.value = contactInput.value;
        }
    });
}

// ==========================================
// ADDING CHILD & REAL-TIME AGE CALCULATION
// ==========================================
let childIndex = 0;

function setupChildCardListeners(card: HTMLElement, index: number) {
    // 1. Real-time Age Calculation on DOB change
    const dobInput = card.querySelector(".childBirthday") as HTMLInputElement;
    const ageDisplay = card.querySelector(".childAgeDisplay") as HTMLElement;

    dobInput?.addEventListener("input", () => {
        if (dobInput.value) {
            const age = calculateAge(dobInput.value);
            ageDisplay.textContent = ` (Age: ${age} years)`;
        } else {
            ageDisplay.textContent = "";
        }
    });

    // 2. Status Toggles (School, College, Work)
    const statusSelect = card.querySelector(".childStatus") as HTMLSelectElement;
    const schoolSec = card.querySelector(".schoolSection") as HTMLElement;
    const collegeSec = card.querySelector(".collegeSection") as HTMLElement;
    const workSec = card.querySelector(".workingSection") as HTMLElement;

    statusSelect?.addEventListener("change", () => {
        if (schoolSec) schoolSec.style.display = "none";
        if (collegeSec) collegeSec.style.display = "none";
        if (workSec) workSec.style.display = "none";

        if (statusSelect.value === "school" && schoolSec) schoolSec.style.display = "grid";
        if (statusSelect.value === "college" && collegeSec) collegeSec.style.display = "grid";
        if (statusSelect.value === "working" && workSec) workSec.style.display = "grid";
    });

    // 3. Child spiritual sub-toggles
    const acceptedRadios = card.querySelectorAll(`.childAcceptedRadio_${index}`);
    const baptismRadios = card.querySelectorAll(`.childBaptizedRadio_${index}`);
    const salvationCont = card.querySelector(".childSalvationContainer") as HTMLElement;
    const baptismCont = card.querySelector(".childBaptismContainer") as HTMLElement;

    acceptedRadios.forEach(radio => {
        radio.addEventListener("change", (e) => {
            const val = (e.target as HTMLInputElement).value;
            if (salvationCont) salvationCont.style.display = val === "yes" ? "grid" : "none";
        });
    });

    baptismRadios.forEach(radio => {
        radio.addEventListener("change", (e) => {
            const val = (e.target as HTMLInputElement).value;
            if (baptismCont) baptismCont.style.display = val === "grid" || val === "yes" ? "grid" : "none";
        });
    });

    // Remove child Card
    card.querySelector(".removeChild")?.addEventListener("click", () => {
        card.remove();
        // Update RSVP checkbox limits
        updateChildrenRsvpLabels();
    });
}

function updateChildrenRsvpLabels() {
    const childrenCount = document.querySelectorAll(".child-card").length;
    for (let i = 1; i <= 3; i++) {
        const regCheck = document.getElementById(`reg_rsvp_child${i}_lbl`);
        if (regCheck) regCheck.style.display = i <= childrenCount ? "block" : "none";
    }
}

document.getElementById("addChild")?.addEventListener("click", () => {
    childIndex++;
    const container = document.getElementById("childrenContainer");
    if (!container) return;

    const card = document.createElement("div");
    card.className = "child-card spiritual-box mt-4";
    card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 15px;">
            <h4 style="color: var(--primary); margin:0;">Child Details <span class="childAgeDisplay" style="color:var(--text-muted); font-weight:normal;"></span></h4>
            <button type="button" class="removeChild" style="color:#DC2626; border:none; background:none; font-weight:600; cursor:pointer;">🗑 Remove</button>
        </div>
        
        <div class="form-grid">
            <div class="form-group"><label>Name *</label><input type="text" class="childName" required placeholder="First Name, Middle, Last"></div>
            <div class="form-group"><label>Birthday *</label><input type="date" class="childBirthday" required></div>
            <div class="form-group">
                <label>Gender *</label>
                <select class="childGender" required>
                    <option value="">Select</option>
                    <option>Male</option>
                    <option>Female</option>
                </select>
            </div>
            <div class="form-group">
                <label>Current Status *</label>
                <select class="childStatus" required>
                    <option value="">Select Status</option>
                    <option value="school">School</option>
                    <option value="college">College</option>
                    <option value="working">Working</option>
                </select>
            </div>
        </div>

        <div class="schoolSection form-grid mt-3" style="display:none;">
            <div class="form-group"><label>School Name *</label><input type="text" class="schoolName"></div>
            <div class="form-group"><label>Class *</label><input type="text" class="schoolClass" placeholder="e.g. 5th Grade"></div>
        </div>

        <div class="collegeSection form-grid mt-3" style="display:none;">
            <div class="form-group"><label>College Name *</label><input type="text" class="collegeName"></div>
            <div class="form-group"><label>Course *</label><input type="text" class="collegeCourse" placeholder="e.g. B.Tech Computer Science"></div>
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
                <input type="radio" name="childAccepted_${childIndex}" id="c_acc_no_${childIndex}" value="no" class="childAcceptedRadio_${childIndex}" checked>
                <label for="c_acc_no_${childIndex}">No</label>
                <input type="radio" name="childAccepted_${childIndex}" id="c_acc_yes_${childIndex}" value="yes" class="childAcceptedRadio_${childIndex}">
                <label for="c_acc_yes_${childIndex}">Yes</label>
            </div>
        </div>
        
        <div class="childSalvationContainer form-grid nested-grid mt-3" style="display:none;">
            <div class="form-group"><label>Year of Salvation</label><input type="number" class="childSalvationYear"></div>
            <div class="form-group"><label>Church / Place</label><input type="text" class="childSalvationPlace"></div>
            <div class="form-group full-width"><label>Salvation Testimony</label><textarea class="childTestimony" rows="2"></textarea></div>
        </div>

        <div class="form-group toggle-group mt-3">
            <label>Baptized?</label>
            <div class="toggle-pills">
                <input type="radio" name="childBaptized_${childIndex}" id="c_bap_no_${childIndex}" value="no" class="childBaptizedRadio_${childIndex}" checked>
                <label for="c_bap_no_${childIndex}">No</label>
                <input type="radio" name="childBaptized_${childIndex}" id="c_bap_yes_${childIndex}" value="yes" class="childBaptizedRadio_${childIndex}">
                <label for="c_bap_yes_${childIndex}">Yes</label>
            </div>
        </div>
        
        <div class="childBaptismContainer form-grid nested-grid mt-3" style="display:none;">
            <div class="form-group"><label>Baptism Date</label><input type="date" class="childBaptismDate"></div>
            <div class="form-group"><label>Church Name</label><input type="text" class="childBaptismChurch"></div>
            <div class="form-group"><label>Pastor Name</label><input type="text" class="childBaptismPastor"></div>
        </div>
    `;

    container.appendChild(card);
    setupChildCardListeners(card, childIndex);
    updateChildrenRsvpLabels();
});

// ==========================================
// REGISTRATION SUBMIT
// ==========================================
document.getElementById("registrationForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const getVal = (id: string): string => (document.getElementById(id) as HTMLInputElement)?.value || "";
    const getChecked = (id: string): boolean => (document.getElementById(id) as HTMLInputElement)?.checked || false;
    const getRadio = (name: string): string => {
        const checked = document.querySelector(`input[name="${name}"]:checked`) as HTMLInputElement | null;
        return checked ? checked.value : "";
    };

    const isMarried = getRadio("married") === "yes";

    // Setup payload
    const payload: RegistrationPayload = {
        name: getVal("name"),
        preferred_name: getVal("preferred_name") || null,
        email: getVal("email"),
        password: getVal("reg_password"),
        contact: getVal("contact"),
        phone_2: getVal("phone_2") || null,
        whatsapp: getVal("whatsapp") || null,
        dob: getVal("dob"),
        gender: getVal("gender"),
        occupation: getVal("occupation") || null,
        address: getVal("address"),
        address_door_no: getVal("address_door_no") || null,
        address_house_no: getVal("address_house_no") || null,
        address_flat_name: getVal("address_flat_name") || null,
        address_street_1: getVal("address_street_1") || null,
        address_street_2: getVal("address_street_2") || null,
        address_area_1: getVal("address_area_1") || null,
        address_area_2: getVal("address_area_2") || null,
        address_pin: getVal("address_pin") || null,
        emergency_name: getVal("emergency_name") || null,
        emergency_phone: getVal("emergency_phone") || null,
        family_worship_willing: getVal("family_worship_willing") || null,
        is_married: isMarried,
        spouse: null,
        children: [],
        spiritual: {
            accepted_jesus: getRadio("personalAccepted") === "yes",
            salvation_year: parseInt(getVal("personalSalvationYear"), 10) || null,
            salvation_place: getVal("personalSalvationPlace") || null,
            testimony: getVal("personalTestimony") || null,
            baptized: getRadio("personalBaptized") === "yes",
            baptism_date: getVal("personalBaptismDate") || null,
            baptism_church: getVal("personalBaptismChurch") || null,
            baptism_pastor: getVal("personalBaptismPastor") || null,
            previous_church: getVal("previous_church") || null,
            faith_journey: getVal("faith_journey") || null
        },
        ministry: {
            gifts_talents: getVal("gifts_talents") || null,
            worship_team: getChecked("min_worship"),
            youth_ministry: getChecked("min_youth"),
            outreach_programs: getChecked("min_outreach"),
            hospitality_service: getChecked("min_hospitality"),
            childrens_ministry: getChecked("min_children"),
            preaching_teaching: getChecked("min_preaching"),
            leadership_contact: getChecked("min_contact_leaders")
        },
        communication: {
            receive_announcements: getChecked("pref_announcements"),
            contact_sms: getChecked("pref_sms"),
            event_reminders: getChecked("pref_reminders"),
            preferred_channel: getVal("pref_channel") || null
        },
        commitment: {
            agree_guidelines: getChecked("commit_guidelines"),
            reviewed_values: getChecked("commit_values"),
            code_conduct: getChecked("commit_conduct"),
            speak_leaders: getChecked("commit_speak_leaders"),
            ready_active: getChecked("commit_ready_active")
        },
        rsvp: null
    };

    // Spouse extraction
    if (isMarried) {
        payload.spouse = {
            name: getVal("wifeName"),
            dob: getVal("wifeBirthday"),
            anniversary: getVal("anniversary"),
            wedding_date: getVal("spouseWeddingDate") || null,
            profession: getVal("wifeProfession"),
            profession_other: getVal("wifeProfessionOther") || null,
            accepted_jesus: getRadio("wifeAcceptedJesus") === "yes",
            salvation_year: parseInt(getVal("wifeSalvationYear"), 10) || null,
            salvation_place: getVal("wifeSalvationPlace") || null,
            testimony: getVal("wifeTestimony") || null,
            baptized: getRadio("wifeBaptized") === "yes",
            baptism_date: getVal("wifeBaptismDate") || null,
            baptism_church: getVal("wifeBaptismChurch") || null,
            baptism_pastor: getVal("wifeBaptismPastor") || null
        };
    }

    // Children extraction
    if (getRadio("kids") === "yes") {
        document.querySelectorAll(".child-card").forEach((card, idx) => {
            const getChildVal = (cls: string): string => (card.querySelector(`.${cls}`) as HTMLInputElement)?.value || "";
            const getChildRadioVal = (name: string): string => {
                const checked = card.querySelector(`input[name="${name}"]:checked`) as HTMLInputElement | null;
                return checked ? checked.value : "no";
            };

            payload.children.push({
                name: getChildVal("childName"),
                dob: getChildVal("childBirthday"),
                gender: getChildVal("childGender"),
                status: getChildVal("childStatus") || null,
                school_name: getChildVal("schoolName") || null,
                school_class: getChildVal("schoolClass") || null,
                college_name: getChildVal("collegeName") || null,
                college_course: getChildVal("collegeCourse") || null,
                college_year: getChildVal("collegeYear") || null,
                company_name: getChildVal("companyName") || null,
                accepted_jesus: getChildRadioVal(`childAccepted_${idx + 1}`) === "yes",
                salvation_year: parseInt(getChildVal("childSalvationYear"), 10) || null,
                salvation_place: getChildVal("childSalvationPlace") || null,
                testimony: getChildVal("childTestimony") || null,
                baptized: getChildRadioVal(`childBaptized_${idx + 1}`) === "yes",
                baptism_date: getChildVal("childBaptismDate") || null,
                baptism_church: getChildVal("childBaptismChurch") || null,
                baptism_pastor: getChildVal("childBaptismPastor") || null
            });
        });
    }

    // Checkbox quick RSVP step 6
    if (getChecked("reg_rsvp_person")) {
        payload.rsvp = {
            person: getChecked("reg_rsvp_person"),
            spouse: getChecked("reg_rsvp_spouse"),
            child_1: getChecked("reg_rsvp_child1"),
            child_2: getChecked("reg_rsvp_child2"),
            child_3: getChecked("reg_rsvp_child3"),
            guest_1: getChecked("reg_rsvp_g1"),
            guest_2: getChecked("reg_rsvp_g2"),
            guest_3: getChecked("reg_rsvp_g3"),
            guest_4: getChecked("reg_rsvp_g4"),
            guest_family_count: parseInt(getVal("reg_rsvp_gfamily"), 10) || 0
        };
    }

    setBtnLoading("submitRegBtn", true, "Submit Registration");

    try {
        await ApiService.post("/register", payload);
        showSuccessModal("Hallelujah!", "Your member registration has been successfully processed.");
        (document.getElementById("registrationForm") as HTMLFormElement | null)?.reset();
        const childCont = document.getElementById("childrenContainer");
        if (childCont) childCont.innerHTML = "";
        showStep(1);
    } catch (err: any) {
        alert("❌ Registration Error: " + err.message);
    } finally {
        setBtnLoading("submitRegBtn", false, "Submit Registration");
    }
});

// ==========================================
// CHURCH CALENDAR LOGIC
// ==========================================
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth();
let calendarEventsList: CalendarEvent[] = [];

async function loadCalendarEvents() {
    try {
        calendarEventsList = await ApiService.get("/events");
    } catch (err) {
        console.error("Failed loading events", err);
    }
}

function renderDaysGrid() {
    const grid = document.getElementById("calendarDaysGrid");
    const title = document.getElementById("calendarMonthTitle");
    if (!grid || !title) return;

    grid.innerHTML = "";
    
    // Set Header Title
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    title.textContent = `${monthNames[currentMonth]} ${currentYear}`;

    // Get dates
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const lastDayDate = new Date(currentYear, currentMonth + 1, 0).getDate();

    // Fill blank cells for previous month padding
    for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.className = "calendar-cell empty";
        grid.appendChild(emptyCell);
    }

    // Fill days
    for (let day = 1; day <= lastDayDate; day++) {
        const cell = document.createElement("div");
        cell.className = "calendar-cell";
        cell.innerHTML = `<span class="cell-day-num">${day}</span>`;

        // Format dates to compare
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        // Find matching milestones / events on this date (ignoring year for birthdays & anniversaries)
        const dayEvents = calendarEventsList.filter(e => {
            if (e.event_type === 'birthday' || e.event_type === 'anniversary') {
                // Compare MM-DD only
                const eParts = e.event_date.split('-');
                return parseInt(eParts[1], 10) === currentMonth + 1 && parseInt(eParts[2], 10) === day;
            }
            return e.event_date === dateStr;
        });

        if (dayEvents.length > 0) {
            const dotsCont = document.createElement("div");
            dotsCont.className = "cell-events-dots";
            dayEvents.forEach(de => {
                const dot = document.createElement("span");
                dot.className = `event-dot ${de.event_type}`;
                dotsCont.appendChild(dot);
            });
            cell.appendChild(dotsCont);
        }

        // Click handler to load event details
        cell.addEventListener("click", () => {
            document.querySelectorAll(".calendar-cell").forEach(c => c.classList.remove("selected"));
            cell.classList.add("selected");
            showDateEvents(dateStr, dayEvents);
        });

        grid.appendChild(cell);
    }
}

function showDateEvents(dateStr: string, events: CalendarEvent[]) {
    const panel = document.getElementById("eventDetailsPanel");
    const dateTitle = document.getElementById("selectedEventDate");
    const list = document.getElementById("selectedEventsList");
    if (!panel || !dateTitle || !list) return;

    panel.style.display = "block";
    dateTitle.textContent = new Date(dateStr).toLocaleDateString('en-US', {weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'});

    if (events.length === 0) {
        list.innerHTML = `<p class="no-data-placeholder">No services or milestones scheduled for this day.</p>`;
    } else {
        list.innerHTML = events.map(e => {
            let details = "";
            if (e.event_type === 'preaching_schedule') {
                details = `
                    <div class="event-meta-row">
                        ${e.preacher ? `<span>🎙 Preacher: <strong>${e.preacher}</strong></span>` : ""}
                        ${e.worship_leader ? `<span>🎵 Worship Leader: <strong>${e.worship_leader}</strong></span>` : ""}
                    </div>
                    <div class="event-meta-row">
                        ${e.guest_preacher ? `<span>✨ Guest Preacher: <strong>${e.guest_preacher}</strong></span>` : ""}
                        ${e.guest_testimony ? `<span>💬 Testimony: <strong>${e.guest_testimony}</strong></span>` : ""}
                    </div>
                    ${e.communion ? `<div class="communion-badge">🍷 Communion Sunday</div>` : ""}
                `;
            }
            return `
                <div class="event-detail-item ${e.event_type}">
                    <div class="event-detail-type">${e.event_type.replace('_', ' ').toUpperCase()}</div>
                    <h4 class="event-detail-title">${e.title}</h4>
                    ${e.description ? `<p class="event-detail-desc">${e.description}</p>` : ""}
                    ${details}
                </div>
            `;
        }).join('');
    }
}

async function initCalendar() {
    await loadCalendarEvents();
    renderDaysGrid();
}

// Nav months
document.getElementById("calPrevMonth")?.addEventListener("click", () => {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderDaysGrid();
});

document.getElementById("calNextMonth")?.addEventListener("click", () => {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderDaysGrid();
});

// Event Scheduling Modal
const eventModal = document.getElementById("addEventModal");
document.getElementById("openAddEventBtn")?.addEventListener("click", () => {
    if (eventModal) eventModal.classList.add("active");
});

document.getElementById("closeAddEventBtn")?.addEventListener("click", () => {
    if (eventModal) eventModal.classList.remove("active");
});

document.getElementById("addEventForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = (document.getElementById("eventTitle") as HTMLInputElement).value;
    const type = (document.getElementById("eventType") as HTMLSelectElement).value;
    const date = (document.getElementById("eventDate") as HTMLInputElement).value;
    const preacher = (document.getElementById("eventPreacher") as HTMLInputElement).value;
    const leader = (document.getElementById("eventWorshipLeader") as HTMLInputElement).value;
    const guestPreach = (document.getElementById("eventGuestPreacher") as HTMLInputElement).value;
    const guestTest = (document.getElementById("eventGuestTestimony") as HTMLInputElement).value;
    const communion = (document.getElementById("eventCommunion") as HTMLInputElement).checked;
    const desc = (document.getElementById("eventDescription") as HTMLTextAreaElement).value;

    const payload = {
        title,
        description: desc || null,
        event_type: type,
        event_date: date,
        worship_leader: leader || null,
        preacher: preacher || null,
        guest_preacher: guestPreach || null,
        guest_testimony: guestTest || null,
        communion
    };

    try {
        await ApiService.post("/events", payload);
        if (eventModal) eventModal.classList.remove("active");
        showSuccessModal("Scheduled!", "The event schedule has been posted to the calendar feed.");
        (document.getElementById("addEventForm") as HTMLFormElement | null)?.reset();
        await initCalendar();
    } catch (err: any) {
        alert("Failed to create event: " + err.message);
    }
});

// ==========================================
// FELLOWSHIP RSVP TAB LOGIC
// ==========================================
let activeRsvpMemberEmail = "";

document.getElementById("loadRsvpBtn")?.addEventListener("click", async () => {
    const emailInput = document.getElementById("rsvpSearchEmail") as HTMLInputElement;
    const statusDiv = document.getElementById("rsvpSearchStatus");
    const rsvpForm = document.getElementById("rsvpForm");
    const formTitle = document.getElementById("rsvpFormTitle");
    if (!emailInput || !statusDiv || !rsvpForm) return;

    statusDiv.className = "rsvp-search-status";
    statusDiv.textContent = "Searching for registration record...";
    rsvpForm.style.display = "none";

    const email = emailInput.value.trim();
    if (!email) {
        statusDiv.className = "rsvp-search-status error";
        statusDiv.textContent = "Please specify a valid email address.";
        return;
    }

    try {
        // Fetch database event list, which contains member information via checking the RSVP or member search endpoint.
        // Wait, backend router does not have a direct member GET endpoint, but we can call POST to `/rsvp` to check,
        // or wait, let's look at `submit_or_update_rsvp` route in `routers.py`:
        // It returns a 404 error if member is not found.
        // So we can send a GET request or we can make a tiny mock fetch request. Wait!
        // The `/rsvp` route only accepts POST. Oh wait! Let's check if we can add a GET route in `routers.py` to get member details by email,
        // or does `/rsvp` have a GET route?
        // Let's check `routers.py` code we just wrote:
        // `@router.get("/rsvp") def get_fellowship_rsvp_report()` -> returns aggregated report.
        // Oh! We don't have a GET route for loading single member rsvp. But wait, we can fetch all events, or we can look up if the member exists.
        // Actually, we can add a GET route to `routers.py` to get RSVP info by email! Let's see: we should do that, it's very clean.
        // Wait, let's see how `submit_or_update_rsvp` checks it:
        // `cursor.execute("SELECT id FROM members WHERE email = %s", (email,))`
        // Let's look up if we can add a GET route `@router.get("/rsvp/{email}")` to `routers.py` that returns the member's spouse, children details and current RSVP checkbox states!
        // This is a great idea! It makes the RSVP page dynamic and fully functional. Let's add that API route.
        // Let's do that right after checking if we need to. Yes, because when the user clicks "Load Family RSVP", we need to know:
        // 1. If the member exists.
        // 2. How many children they have, and if they have a spouse (to show/hide the checkboxes dynamically!).
        // Let's replace the `routers.py` with an added GET endpoint `/api/rsvp/{email}`!
        
        // Let's call the GET `/rsvp/{email}` API
        const rsvpDetails = await ApiService.get(`/rsvp/${email}`);
        
        // Show form and populate checkboxes
        activeRsvpMemberEmail = email;
        statusDiv.className = "rsvp-search-status success";
        statusDiv.textContent = `Record loaded for ${rsvpDetails.name}.`;
        
        if (formTitle) formTitle.textContent = `RSVP Settings for ${rsvpDetails.name}`;
        rsvpForm.style.display = "block";

        // Show/hide spouse checkbox
        const spouseLbl = document.getElementById("rsvp_spouse_lbl");
        const spouseCheck = document.getElementById("rsvp_spouse") as HTMLInputElement;
        if (spouseLbl && spouseCheck) {
            if (rsvpDetails.has_spouse) {
                spouseLbl.style.display = "block";
                spouseCheck.checked = rsvpDetails.rsvp?.spouse || false;
            } else {
                spouseLbl.style.display = "none";
                spouseCheck.checked = false;
            }
        }

        // Show/hide children checkboxes
        const kidsCount = rsvpDetails.children_count || 0;
        for (let i = 1; i <= 3; i++) {
            const childLbl = document.getElementById(`rsvp_child${i}_lbl`);
            const childCheck = document.getElementById(`rsvp_child${i}`) as HTMLInputElement;
            if (childLbl && childCheck) {
                if (i <= kidsCount) {
                    childLbl.style.display = "block";
                    childCheck.checked = rsvpDetails.rsvp?.[`child_${i}`] || false;
                } else {
                    childLbl.style.display = "none";
                    childCheck.checked = false;
                }
            }
        }

        // Populate other checkboxes
        (document.getElementById("rsvp_person") as HTMLInputElement).checked = rsvpDetails.rsvp?.person || false;
        (document.getElementById("rsvp_g1") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_1 || false;
        (document.getElementById("rsvp_g2") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_2 || false;
        (document.getElementById("rsvp_g3") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_3 || false;
        (document.getElementById("rsvp_g4") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_4 || false;
        (document.getElementById("rsvp_gfamily") as HTMLInputElement).value = rsvpDetails.rsvp?.guest_family_count || "0";

    } catch (err: any) {
        statusDiv.className = "rsvp-search-status error";
        statusDiv.textContent = err.message || "Error: Member email not found.";
    }
});

document.getElementById("rsvpForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeRsvpMemberEmail) return;

    const getChecked = (id: string): boolean => (document.getElementById(id) as HTMLInputElement)?.checked || false;
    const guestFamily = parseInt((document.getElementById("rsvp_gfamily") as HTMLInputElement).value, 10) || 0;

    const payload: FellowshipRsvps = {
        person: getChecked("rsvp_person"),
        spouse: getChecked("rsvp_spouse"),
        child_1: getChecked("rsvp_child1"),
        child_2: getChecked("rsvp_child2"),
        child_3: getChecked("rsvp_child3"),
        guest_1: getChecked("rsvp_g1"),
        guest_2: getChecked("rsvp_g2"),
        guest_3: getChecked("rsvp_g3"),
        guest_4: getChecked("rsvp_g4"),
        guest_family_count: guestFamily
    };

    setBtnLoading("submitRsvpBtn", true, "Submit Fellowship RSVP");

    try {
        await ApiService.post(`/rsvp?email=${encodeURIComponent(activeRsvpMemberEmail)}`, payload);
        showSuccessModal("RSVP Updated!", "Your fellowship lunch RSVP headcount has been saved.");
    } catch (err: any) {
        alert("Failed to submit RSVP: " + err.message);
    } finally {
        setBtnLoading("submitRsvpBtn", false, "Submit Fellowship RSVP");
    }
});

// ==========================================
// LOGIN LOGIC
// ==========================================
document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const contact = (document.getElementById("loginContact") as HTMLInputElement).value;
    const password = (document.getElementById("loginPass") as HTMLInputElement).value;

    try {
        const res = await ApiService.post("/auth/login", { contact, password });
        Auth.saveSession(res.access_token, res.user);
        showSuccessModal("Welcome Back!", `Hello ${res.user.name}, you are now logged in.`);
        updateAuthUI();
        switchTab("profile");
    } catch (err: any) {
        alert("Login failed: " + err.message);
    }
});

function updateAuthUI() {
    const user = Auth.getUser();
    const loginLink = document.getElementById("tab-link-login");
    const profileLink = document.getElementById("tab-link-profile");
    const nameDisplay = document.getElementById("profileNameDisplay");

    if (user) {
        if (loginLink) loginLink.style.display = "none";
        if (profileLink) profileLink.style.display = "block";
        if (nameDisplay) nameDisplay.textContent = user.name;
    } else {
        if (loginLink) loginLink.style.display = "block";
        if (profileLink) profileLink.style.display = "none";
    }
}

// ==========================================
// PORTAL ROUTING / INITS
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    // 1. Dashboard widgets (if on index.html)
    initDashboardWidgets();

    // 2. Stepper & Tabs (if on home.html)
    const isHub = document.querySelector(".portal-container");
    if (isHub) {
        initTabs();
        initRegistrationStepper();
        updateAuthUI();
        showStep(1);
    }

    // 3. Theme Toggle Setup
    const themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            const isDark = document.documentElement.classList.toggle("dark");
            localStorage.setItem("nlf_theme", isDark ? "dark" : "light");
        });
    }

    // 4. Mobile Nav Menu Toggle
    const navToggle = document.getElementById("navMenuToggle");
    const navLinks = document.getElementById("navLinks");
    if (navToggle && navLinks) {
        const closeMenu = () => {
            navLinks.classList.remove("mobile-open");
            navToggle.classList.remove("active");
            navToggle.setAttribute("aria-expanded", "false");
        };
        navToggle.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("mobile-open");
            navToggle.classList.toggle("active", isOpen);
            navToggle.setAttribute("aria-expanded", String(isOpen));
        });
        navLinks.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", closeMenu);
        });
    }
});
