import { RegistrationPayload, FellowshipRsvps, CalendarEvent } from './types';

// ==========================================
// CONFIGURATION & API
// ==========================================
const rawApiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const CONFIG = {
    API_URL: rawApiUrl.replace(/\/+$/, ""),
    TIMEOUT: 15000
};

export function escapeHtml(input: any): string {
    if (input === null || input === undefined) return "";
    return String(input)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

const Auth = {
    getToken: () => localStorage.getItem("nlf_token"),
    getUser: () => {
        try {
            return JSON.parse(localStorage.getItem("nlf_user") || "null");
        } catch {
            return null;
        }
    },
    saveSession: (token: string, user: any) => {
        localStorage.setItem("nlf_token", token);
        localStorage.setItem("nlf_user", JSON.stringify(user));
    },
    logout: () => {
        localStorage.removeItem("nlf_token");
        localStorage.removeItem("nlf_user");
        window.location.reload();
    }
};

const ApiService = {
    async get(endpoint: string): Promise<any> {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
        try {
            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, { 
                signal: controller.signal,
                headers: { 
                    'Accept': 'application/json',
                    ...(Auth.getToken() ? { 'Authorization': `Bearer ${Auth.getToken()}` } : {})
                }
            });
            if (response.status === 401 && !endpoint.includes("/events")) {
                Auth.logout();
            }
            if (!response.ok) {
                const errJson = await response.json().catch(() => ({}));
                throw new Error(errJson.detail || "Network response was not ok");
            }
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
                    "Accept": "application/json",
                    ...(Auth.getToken() ? { 'Authorization': `Bearer ${Auth.getToken()}` } : {})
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
    },

    async patch(endpoint: string, data: any): Promise<any> {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
        try {
            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    ...(Auth.getToken() ? { 'Authorization': `Bearer ${Auth.getToken()}` } : {})
                },
                body: JSON.stringify(data),
                signal: controller.signal
            });
            if (response.status === 401) {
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
    return age >= 0 ? age : 0;
}

// Rendered as real SVG rects (not a CSS repeating-linear-gradient background)
// because html2canvas — used for the ID card JPG/PDF export — doesn't
// reliably rasterize that gradient pattern; plain SVG shapes it handles fine.
function renderBarcodeSvg(): string {
    const widths = [2, 1, 3, 1, 2, 2, 1, 3, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 2, 2, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 2];
    const gap = 2;
    let x = 0;
    const bars = widths.map(w => {
        const rect = `<rect x="${x}" y="0" width="${w}" height="32" fill="#ffffff"/>`;
        x += w + gap;
        return rect;
    }).join("");
    return `<svg viewBox="0 0 ${x} 32" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">${bars}</svg>`;
}

function showSuccessModal(title: string, message: string, showWhatsappCta: boolean = false) {
    const modal = document.getElementById("successModal");
    const mTitle = document.getElementById("modalTitle");
    const mMsg = document.getElementById("modalMessage");
    const whatsappBtn = document.getElementById("modalWhatsappBtn");
    if (modal && mTitle && mMsg) {
        mTitle.textContent = title;
        mMsg.textContent = message;
        if (whatsappBtn) whatsappBtn.style.display = showWhatsappCta ? "flex" : "none";
        modal.classList.add("active");
    } else {
        alert(`${title}: ${message}`);
    }
}

document.getElementById("modalCloseBtn")?.addEventListener("click", () => {
    document.getElementById("successModal")?.classList.remove("active");
});

function animateCounter(element: HTMLElement, target: number, duration: number = 1500) {
    let start = 0;
    const increment = target / (duration / 16);
    const timer = setInterval(() => {
        start += increment;
        if (start >= target) {
            element.textContent = `${target}+`;
            clearInterval(timer);
        } else {
            element.textContent = `${Math.floor(start)}+`;
        }
    }, 16);
}

// ==========================================
// DASHBOARD & LANDING WIDGETS
// ==========================================
async function initDashboardWidgets() {
    const eventsWidget = document.getElementById("upcomingEventsWidget");
    const rsvpHeadcount = document.getElementById("rsvpHeadcount");
    const rsvpBreakdown = document.getElementById("rsvpBreakdownWidget");

    const cMembers = document.getElementById("counterMembers");
    const cServices = document.getElementById("counterServices");
    const cFellowship = document.getElementById("counterFellowship");
    if (cMembers) animateCounter(cMembers, 250);
    if (cServices) animateCounter(cServices, 3);
    if (cFellowship) animateCounter(cFellowship, 100);

    if (eventsWidget) {
        try {
            const events: CalendarEvent[] = await ApiService.get("/events");
            const todayStr = new Date().toISOString().split('T')[0];
            const futureEvents = events
                .filter(e => e.event_date >= todayStr && e.event_type !== 'birthday' && e.event_type !== 'anniversary')
                .sort((a, b) => a.event_date.localeCompare(b.event_date))
                .slice(0, 3);

            if (futureEvents.length === 0) {
                eventsWidget.innerHTML = `<p class="text-center" style="color:var(--text-muted);padding:20px;">No upcoming services scheduled for this month.</p>`;
            } else {
                eventsWidget.innerHTML = futureEvents.map(e => `
                    <div class="feature-card" style="display:flex;align-items:center;gap:18px;padding:18px 24px;margin-bottom:14px;">
                        <div style="background:var(--primary-light);color:var(--primary);font-weight:800;font-size:14px;padding:8px 14px;border-radius:var(--radius-sm);text-align:center;min-width:68px;">${new Date(e.event_date).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</div>
                        <div style="flex:1;">
                            <strong style="font-size:16px;color:var(--text-main);display:block;margin-bottom:2px;">${escapeHtml(e.title)}</strong>
                            ${e.preacher ? `<span style="font-size:13px;color:var(--text-muted);margin-right:12px;">🎙 Preacher: <strong>${escapeHtml(e.preacher)}</strong></span>` : ''}
                            ${e.worship_leader ? `<span style="font-size:13px;color:var(--text-muted);">🎵 Worship: <strong>${escapeHtml(e.worship_leader)}</strong></span>` : ''}
                        </div>
                    </div>
                `).join('');
            }
        } catch (err) {
            eventsWidget.innerHTML = `<p style="color:var(--danger);text-align:center;">Failed to load schedule.</p>`;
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
            rsvpHeadcount.textContent = "0";
        }
    }

    // FAQ Accordion Listeners
    document.querySelectorAll(".faq-question").forEach(button => {
        button.addEventListener("click", () => {
            const item = button.parentElement;
            const isOpen = item?.classList.contains("active");
            document.querySelectorAll(".faq-item").forEach(el => el.classList.remove("active"));
            if (!isOpen && item) {
                item.classList.add("active");
            }
        });
    });
}

// ==========================================
// SHARED "SIGN IN REQUIRED" CARD
// ==========================================
function renderSignInRequiredCard(title: string, message: string, iconName: string = "shield-lock"): string {
    return `
        <div class="centered-card-wrapper">
            <div class="card-box" style="max-width:520px;text-align:center;padding:44px 32px;">
                <div style="width:68px;height:68px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;margin:0 auto 18px;font-size:28px;">
                    <i data-lucide="${iconName}" style="width:32px;height:32px;"></i>
                </div>
                <h2 style="font-size:24px;font-weight:800;margin-bottom:8px;">${title}</h2>
                <p style="font-size:14px;color:var(--text-muted);margin-bottom:28px;line-height:1.6;">${message}</p>
                <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
                    <button type="button" onclick="switchTab('login')" class="primary-btn" style="padding:11px 26px;">
                        <i data-lucide="log-in" style="width:16px;height:16px;"></i>
                        <span>Sign In Now</span>
                    </button>
                    <button type="button" onclick="switchTab('register')" class="secondary-btn" style="padding:11px 24px;">
                        <i data-lucide="user-plus" style="width:16px;height:16px;"></i>
                        <span>New Registration</span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

// ==========================================
// PERSONAL & CONTACT PROFILE CARD (view + edit)
// ==========================================
function renderPersonalInfoCard(data: any, formattedDob: string, memberAge: number | null, editMode: boolean): string {
    if (!editMode) {
        return `
            <div class="profile-details-grid">
                <div class="profile-detail-card"><label>Full Name</label><p>${escapeHtml(data.name) || "—"}</p></div>
                <div class="profile-detail-card"><label>Preferred Name</label><p>${escapeHtml(data.preferred_name) || "—"}</p></div>
                <div class="profile-detail-card"><label>Date of Birth / Age</label><p>${formattedDob} ${memberAge ? `(${memberAge} yrs old)` : ""}</p></div>
                <div class="profile-detail-card"><label>Gender</label><p>${escapeHtml(data.gender) || "—"}</p></div>
                <div class="profile-detail-card"><label>Primary Mobile</label><p>${escapeHtml(data.contact) || "—"}</p></div>
                <div class="profile-detail-card"><label>Secondary Phone</label><p>${escapeHtml(data.phone_2) || "—"}</p></div>
                <div class="profile-detail-card"><label>WhatsApp Contact</label><p>${escapeHtml(data.whatsapp) || escapeHtml(data.contact) || "—"}</p></div>
                <div class="profile-detail-card"><label>Email Address</label><p>${escapeHtml(data.email) || "—"}</p></div>
                <div class="profile-detail-card"><label>Profession / Occupation</label><p>${escapeHtml(data.occupation) || "—"}</p></div>
                <div class="profile-detail-card"><label>Emergency Contact</label><p>${data.emergency_name ? `${escapeHtml(data.emergency_name)} (${escapeHtml(data.emergency_phone) || "—"})` : "—"}</p></div>
                <div class="profile-detail-card" style="grid-column: 1 / -1;"><label>Consolidated Residential Address</label><p style="white-space:pre-line;font-size:13.5px;">${escapeHtml(data.address) || "—"}</p></div>
            </div>
        `;
    }

    return `
        <form id="editProfileForm">
            <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:16px;">Name, email, mobile/WhatsApp numbers, date of birth, gender, and address are mandatory membership details — contact the church office to change those. Only the fields below are self-editable.</p>
            <div class="form-grid">
                <div class="form-group">
                    <label for="edit_preferred_name">Preferred Name</label>
                    <input type="text" id="edit_preferred_name" value="${escapeHtml(data.preferred_name) || ""}" placeholder="How you like to be called">
                </div>
                <div class="form-group">
                    <label for="edit_occupation">Profession / Occupation</label>
                    <input type="text" id="edit_occupation" value="${escapeHtml(data.occupation) || ""}" placeholder="e.g. Software Engineer, Teacher">
                </div>
                <div class="form-group full-width">
                    <label for="edit_emergency_name">Emergency Contact Name</label>
                    <input type="text" id="edit_emergency_name" value="${escapeHtml(data.emergency_name) || ""}" placeholder="Relative or close friend">
                </div>
            </div>
            <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap;">
                <button type="submit" id="saveProfileBtn" class="primary-btn">
                    <i data-lucide="check" style="width:15px;height:15px;"></i>
                    <span>Save Changes</span>
                </button>
                <button type="button" id="cancelEditProfileBtn" class="secondary-btn">Cancel</button>
            </div>
            <p id="editProfileStatus" class="mt-2" style="font-size:13px;font-weight:600;display:none;"></p>
        </form>
    `;
}

function attachPersonalCardHandlers(fullData: any, formattedDob: string, memberAge: number | null) {
    const editBtn = document.getElementById("editProfileBtn");
    const cardBody = document.getElementById("personalInfoCardBody");
    if (!editBtn || !cardBody) return;

    const enterEditMode = () => {
        cardBody.innerHTML = renderPersonalInfoCard(fullData, formattedDob, memberAge, true);
        editBtn.style.display = "none";
        if ((window as any).lucide) (window as any).lucide.createIcons();

        document.getElementById("cancelEditProfileBtn")?.addEventListener("click", () => {
            cardBody.innerHTML = renderPersonalInfoCard(fullData, formattedDob, memberAge, false);
            editBtn.style.display = "inline-flex";
        });

        document.getElementById("editProfileForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const statusMsg = document.getElementById("editProfileStatus");
            const getVal = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement)?.value.trim() || "";

            const payload = {
                preferred_name: getVal("edit_preferred_name"),
                occupation: getVal("edit_occupation"),
                emergency_name: getVal("edit_emergency_name")
            };

            setBtnLoading("saveProfileBtn", true, "Save Changes");
            try {
                await ApiService.patch("/auth/me", payload);
                await loadUserProfile();
            } catch (err: any) {
                setBtnLoading("saveProfileBtn", false, "Save Changes");
                if (statusMsg) {
                    statusMsg.style.color = "var(--danger)";
                    statusMsg.textContent = err.message || "Failed to update profile.";
                    statusMsg.style.display = "block";
                }
            }
        });
    };

    editBtn.addEventListener("click", enterEditMode);
}

// ==========================================
// MEMBER PROFILE TAB DATA LOADER
// ==========================================
async function loadUserProfile() {
    const user = Auth.getUser();
    const container = document.getElementById("profileDetailsContainer");
    if (!container) return;

    if (!user) {
        container.innerHTML = renderSignInRequiredCard(
            "Member Profile Access",
            "Please sign in using your registered 10-digit mobile number and password to view your digital member ID card, family records, and fellowship attendance."
        );
        if ((window as any).lucide) (window as any).lucide.createIcons();
        return;
    }

    container.innerHTML = `
        <div style="text-align:center;padding:50px;">
            <div class="loader-spinner" style="margin:0 auto 16px;"></div>
            <p style="font-weight:600;color:var(--text-muted);">Loading member profile & credentials...</p>
        </div>
    `;

    try {
        const fullData = await ApiService.get("/auth/me");

        const memberAge = fullData.dob ? calculateAge(fullData.dob) : null;
        const formattedDob = fullData.dob ? new Date(fullData.dob).toLocaleDateString("en-IN", { month: "long", day: "numeric", year: "numeric" }) : "—";
        const isMarried = Boolean(fullData.is_married);
        const spouse = fullData.spouse || null;
        const children = fullData.children || [];
        const spiritual = fullData.spiritual_details || {};
        const ministry = fullData.ministry_interests || {};
        const rawId = fullData.id || fullData._id;
        const memberCode = rawId ? `NLF-2026-${String(rawId).padStart(4, '0').slice(-4).toUpperCase()}` : "NLF-2026-CH01";

        const activeMinistries: string[] = [];
        if (ministry.worship_team) activeMinistries.push("Worship & Music");
        if (ministry.youth_ministry) activeMinistries.push("Youth Ministry");
        if (ministry.childrens_ministry) activeMinistries.push("Children's Ministry");
        if (ministry.outreach_programs) activeMinistries.push("Outreach & Missions");
        if (ministry.hospitality_service) activeMinistries.push("Hospitality & Care");
        if (ministry.preaching_teaching) activeMinistries.push("Teaching & Discipleship");

        container.innerHTML = `
            <!-- Top Controls Bar -->
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;flex-wrap:wrap;gap:14px;">
                <div>
                    <h2 style="font-size:26px;font-weight:800;letter-spacing:-0.02em;">Member Dashboard</h2>
                    <p style="font-size:14px;color:var(--text-muted);">Official New Life Fellowship Chennai Membership Profile</p>
                </div>
                <div style="display:flex;gap:10px;align-items:center;">
                    <button type="button" id="printMemberCardBtn" class="secondary-btn">
                        <i data-lucide="download" style="width:15px;height:15px;"></i>
                        <span>Save ID Card</span>
                    </button>
                    <button type="button" id="profileSignOutBtn" class="back-btn" style="color:var(--danger);border-color:var(--danger);">
                        <i data-lucide="log-out" style="width:15px;height:15px;"></i>
                        <span>Sign Out</span>
                    </button>
                </div>
            </div>

            <!-- Digital Member ID Card (Official Holographic Pass) -->
            <div class="member-id-card-wrap">
                <div class="member-id-card-header">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <img src="assets/images.png" alt="NLF Flame" style="height:36px;width:auto;border-radius:4px;background:rgba(255,255,255,0.1);padding:3px;">
                        <div>
                            <div style="font-family:var(--font-heading);font-weight:800;font-size:16px;letter-spacing:0.02em;">NEW LIFE FELLOWSHIP</div>
                            <div style="font-size:11px;opacity:0.8;letter-spacing:0.08em;text-transform:uppercase;">Chennai, Tamil Nadu • Communicant Member</div>
                        </div>
                    </div>
                    <div style="background:rgba(245,158,11,0.25);border:1px solid rgba(245,158,11,0.5);color:#fef3c7;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;">
                        ✓ Verified
                    </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;margin:20px 0;">
                    <div style="display:flex;align-items:center;gap:18px;">
                        <div style="width:72px;height:72px;border-radius:18px;background:linear-gradient(135deg,#6366f1,#4338ca);color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;border:2px solid rgba(255,255,255,0.3);box-shadow:0 8px 18px rgba(0,0,0,0.3);">
                            ${(fullData.name || "M").charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h3 style="font-size:24px;font-weight:800;color:#ffffff;line-height:1.2;">${fullData.name || "Member Name"}</h3>
                            ${fullData.preferred_name ? `<div style="font-size:14px;color:rgba(255,255,255,0.8);font-weight:600;">"${fullData.preferred_name}"</div>` : ""}
                            <div style="font-size:13px;color:rgba(255,255,255,0.75);margin-top:4px;">ID: <strong>${memberCode}</strong></div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div class="member-id-barcode">${renderBarcodeSvg()}</div>
                        <div style="font-size:10.5px;letter-spacing:0.1em;opacity:0.75;margin-top:6px;font-family:monospace;">${memberCode}</div>
                    </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.14);padding-top:16px;font-size:12.5px;color:rgba(255,255,255,0.85);flex-wrap:wrap;gap:10px;">
                    <div>📅 Member Since: <strong>${fullData.created_at ? new Date(fullData.created_at).toLocaleDateString("en-IN", {month:"short", year:"numeric"}) : "2026"}</strong></div>
                    <div>⛪ Status: <strong>Communicant Family</strong></div>
                    <div>📍 Area: <strong>${fullData.address_area_1 || "Chennai"}</strong></div>
                </div>
            </div>

            <!-- 4-KPI Stats Overview -->
            <div class="profile-kpi-grid">
                <div class="profile-kpi-card">
                    <div class="profile-kpi-icon" style="background:var(--success-light);color:var(--success);"><i data-lucide="badge-check"></i></div>
                    <div>
                        <div class="profile-kpi-lbl">Membership Status</div>
                        <div class="profile-kpi-val" style="color:var(--success);">Active</div>
                    </div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-icon" style="background:var(--accent-light);color:var(--accent);"><i data-lucide="droplet"></i></div>
                    <div>
                        <div class="profile-kpi-lbl">Water Baptism</div>
                        <div class="profile-kpi-val">${spiritual.baptized ? "Baptized" : "Pending"}</div>
                    </div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-icon" style="background:var(--gold-light);color:var(--gold);"><i data-lucide="${isMarried ? "heart" : "user"}"></i></div>
                    <div>
                        <div class="profile-kpi-lbl">Marital / Family</div>
                        <div class="profile-kpi-val">${isMarried ? `Married (${children.length} kids)` : "Single"}</div>
                    </div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-icon" style="background:var(--primary-light);color:var(--primary);"><i data-lucide="utensils"></i></div>
                    <div>
                        <div class="profile-kpi-lbl">Fellowship Lunch RSVP</div>
                        <div class="profile-kpi-val">
                            <a href="#" onclick="switchTab('rsvp')" style="color:var(--primary);text-decoration:none;">Manage →</a>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Personal & Contact Information Card -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div class="profile-section-header" style="justify-content:space-between;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <div class="profile-section-icon"><i data-lucide="user-circle"></i></div>
                        <h3 style="font-size:18px;font-weight:800;color:var(--text-main);margin:0;">Personal & Contact Profile</h3>
                    </div>
                    <div style="display:flex;align-items:center;gap:14px;">
                        <span style="font-size:12px;font-weight:700;color:var(--text-subtle);">CONFIDENTIAL & SECURE</span>
                        <button type="button" id="editProfileBtn" class="secondary-btn" style="padding:7px 16px;">
                            <i data-lucide="pencil" style="width:13px;height:13px;"></i>
                            <span>Edit Details</span>
                        </button>
                    </div>
                </div>
                <div id="personalInfoCardBody">${renderPersonalInfoCard(fullData, formattedDob, memberAge, false)}</div>
            </div>

            <!-- Spiritual Background & Testimony Card -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div class="profile-section-header">
                    <div class="profile-section-icon" style="background:var(--accent-light);color:var(--accent);"><i data-lucide="heart-handshake"></i></div>
                    <h3 style="font-size:18px;font-weight:800;color:var(--text-main);margin:0;">Spiritual Journey & Faith</h3>
                </div>
                <div class="profile-details-grid">
                    <div class="profile-detail-card"><label>Accepted Jesus Christ as Savior</label><p>${spiritual.accepted_jesus ? "✓ Confirmed Believer" : "No"}</p></div>
                    <div class="profile-detail-card"><label>Year & Place of Salvation</label><p>${spiritual.salvation_year || "—"} ${spiritual.salvation_place ? `• ${spiritual.salvation_place}` : ""}</p></div>
                    <div class="profile-detail-card"><label>Believer's Water Baptism</label><p>${spiritual.baptized ? "✓ Immersion Baptism Taken" : "Not Yet Baptized"}</p></div>
                    <div class="profile-detail-card"><label>Baptism Date, Church & Pastor</label><p>${spiritual.baptism_date ? new Date(spiritual.baptism_date).toLocaleDateString("en-IN", {month: "short", day: "numeric", year: "numeric"}) : "—"} ${spiritual.baptism_church ? `• ${spiritual.baptism_church}` : ""} ${spiritual.baptism_pastor ? `(${spiritual.baptism_pastor})` : ""}</p></div>
                    ${spiritual.faith_journey ? `<div class="profile-detail-card" style="grid-column:1 / -1;"><label>Testimony / Faith Journey</label><p style="font-size:13.5px;line-height:1.6;">${spiritual.faith_journey}</p></div>` : ""}
                </div>
            </div>

            <!-- Family & Household Card -->
            ${isMarried || children.length > 0 ? `
                <div class="card-box mb-4" style="max-width:100%;">
                    <div class="profile-section-header">
                        <div class="profile-section-icon" style="background:var(--gold-light);color:var(--gold);"><i data-lucide="home"></i></div>
                        <h3 style="font-size:18px;font-weight:800;color:var(--text-main);margin:0;">Family & Household Directory</h3>
                    </div>
                    ${isMarried && spouse ? `
                        <div class="spiritual-box mb-3">
                            <h4 style="color:var(--primary);font-size:14.5px;margin-bottom:10px;">💍 Spouse Details</h4>
                            <div class="profile-details-grid" style="margin-bottom:0;">
                                <div class="profile-detail-card"><label>Spouse Name</label><p>${spouse.name || "—"}</p></div>
                                <div class="profile-detail-card"><label>Spouse Birthday</label><p>${spouse.dob ? new Date(spouse.dob).toLocaleDateString("en-IN", {month:"short", day:"numeric"}) : "—"}</p></div>
                                <div class="profile-detail-card"><label>Wedding Anniversary</label><p>${spouse.anniversary ? new Date(spouse.anniversary).toLocaleDateString("en-IN", {month:"short", day:"numeric", year:"numeric"}) : "—"}</p></div>
                                <div class="profile-detail-card"><label>Spouse Profession</label><p>${spouse.profession || spouse.profession_other || "—"}</p></div>
                            </div>
                        </div>
                    ` : ""}

                    ${children.length > 0 ? `
                        <div class="spiritual-box">
                            <h4 style="color:var(--primary);font-size:14.5px;margin-bottom:10px;">👶 Children (${children.length})</h4>
                            <div class="profile-details-grid" style="margin-bottom:0;">
                                ${children.map((c: any, idx: number) => `
                                    <div class="profile-detail-card">
                                        <label>Child ${idx + 1}</label>
                                        <p><strong>${c.name}</strong> (${c.gender || "Child"}${c.dob ? `, Age ${calculateAge(c.dob)}` : ""}) ${c.status ? `• <small style="color:var(--text-muted);">${c.status}</small>` : ""}</p>
                                    </div>
                                `).join("")}
                            </div>
                        </div>
                    ` : ""}
                </div>
            ` : ""}

            <!-- Enrolled Ministry Teams -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div class="profile-section-header" style="margin-bottom:16px;">
                    <div class="profile-section-icon" style="background:rgba(139,92,246,0.15);color:#8b5cf6;"><i data-lucide="sparkles"></i></div>
                    <h3 style="font-size:18px;font-weight:800;color:var(--text-main);margin:0;">Ministry Gifts & Serving Teams</h3>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                    ${activeMinistries.length > 0 
                        ? activeMinistries.map(m => `
                            <span style="background:var(--primary-light);color:var(--primary);border:1px solid rgba(79,70,229,0.25);padding:8px 16px;border-radius:var(--radius-full);font-size:13.5px;font-weight:700;">
                                ✓ ${m}
                            </span>
                        `).join("")
                        : "<p style='color:var(--text-muted);font-size:14px;'>No specific ministry team enrolled yet.</p>"
                    }
                </div>
            </div>
        `;

        document.getElementById("profileSignOutBtn")?.addEventListener("click", () => {
            if (confirm("Are you sure you want to sign out?")) {
                Auth.logout();
            }
        });

        document.getElementById("printMemberCardBtn")?.addEventListener("click", () => {
            const statusMsg = document.getElementById("exportFormatStatus");
            if (statusMsg) statusMsg.style.display = "none";
            document.getElementById("exportFormatModal")?.classList.add("active");
        });

        attachPersonalCardHandlers(fullData, formattedDob, memberAge);

        if ((window as any).lucide) {
            (window as any).lucide.createIcons();
        }

    } catch (err) {
        container.innerHTML = `
            <div class="card-box text-center" style="max-width:480px;margin:40px auto;padding:36px;">
                <p style="color:var(--danger);font-size:15px;margin-bottom:16px;">Failed to load member profile.</p>
            </div>
        `;
    }
}

// ==========================================
// PORTAL TABS SWITCHING
// ==========================================
function switchTab(tabId: string) {
    if (tabId === "profile" && !Auth.getUser()) {
        tabId = "login";
    }
    if (tabId === "register" && Auth.getUser()) {
        tabId = "profile";
    }
    if (tabId === "login" && Auth.getUser()) {
        tabId = "profile";
    }

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.remove("active");
    });
    const activeLink = document.getElementById(`tab-link-${tabId}`);
    if (activeLink) activeLink.classList.add("active");

    document.querySelectorAll(".portal-tab-content").forEach(el => {
        (el as HTMLElement).style.display = "none";
    });
    const activeContent = document.getElementById(`tab-content-${tabId}`);
    if (activeContent) activeContent.style.display = "block";

    if (tabId === "calendar") {
        initCalendar();
    }
    if (tabId === "register") {
        prefillRegistrationForm();
    }
    if (tabId === "profile") {
        loadUserProfile();
    }
    if (tabId === "rsvp") {
        loadRsvpTab();
    }

    if ((window as any).lucide) {
        (window as any).lucide.createIcons();
    }
}

// main.ts is loaded as an ES module, so top-level functions are module-scoped,
// not global — dynamically injected HTML using onclick="switchTab(...)" needs
// it exposed on window explicitly, or those handlers fail silently.
(window as any).switchTab = switchTab;

async function prefillRegistrationForm() {
    const user = Auth.getUser();
    if (!user) return;

    try {
        const data = await ApiService.get("/auth/me");
        if (data) {
            const nameEl = document.getElementById("name") as HTMLInputElement;
            const emailEl = document.getElementById("email") as HTMLInputElement;
            const contactEl = document.getElementById("contact") as HTMLInputElement;
            const dobEl = document.getElementById("dob") as HTMLInputElement;
            if (nameEl && !nameEl.value) nameEl.value = data.name || "";
            if (emailEl && !emailEl.value) emailEl.value = data.email || "";
            if (contactEl && !contactEl.value) contactEl.value = data.contact || "";
            if (dobEl && !dobEl.value && data.dob) dobEl.value = new Date(data.dob).toISOString().split('T')[0];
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

    document.getElementById("goToRegisterLink")?.addEventListener("click", (e) => {
        e.preventDefault();
        switchTab("register");
    });

    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get("tab");
    if (tabParam && tabs.includes(tabParam)) {
        switchTab(tabParam);
    } else {
        if (Auth.getUser()) {
            switchTab("profile");
        } else {
            switchTab("register");
        }
    }
}

// ==========================================
// REGISTRATION STEPPER LOGIC
// ==========================================
let currentStep = 1;

function showStep(step: number, scroll: boolean = true) {
    currentStep = step;

    document.querySelectorAll(".form-step").forEach(el => {
        el.classList.remove("active");
    });
    const activeStepEl = document.querySelector(`.form-step[data-step="${step}"]`);
    if (activeStepEl) activeStepEl.classList.add("active");

    document.querySelectorAll(".step-indicator").forEach(el => {
        const indicatorStep = parseInt(el.getAttribute("data-step") || "0", 10);
        if (indicatorStep <= step) {
            el.classList.add("active");
        } else {
            el.classList.remove("active");
        }
    });

    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const submitBtn = document.getElementById("submitRegBtn");

    if (prevBtn) prevBtn.style.display = step === 1 ? "none" : "inline-flex";
    if (nextBtn) nextBtn.style.display = step === 6 ? "none" : "inline-flex";
    if (submitBtn) submitBtn.style.display = step === 6 ? "inline-flex" : "none";

    if (scroll) {
        window.scrollTo({ top: 120, behavior: 'smooth' });
    }
}

function validateStep(step: number): boolean {
    const stepEl = document.querySelector(`.form-step[data-step="${step}"]`);
    if (!stepEl) return true;

    const inputs = stepEl.querySelectorAll("input[required], select[required], textarea[required]");
    let valid = true;
    inputs.forEach(input => {
        const inputEl = input as HTMLInputElement | HTMLSelectElement;
        if (!inputEl.reportValidity()) {
            valid = false;
        }
    });

    if (step === 1 && valid && !isEmailVerified) {
        alert("Please verify your email address before continuing to the next step.");
        document.getElementById("emailOtpSection")?.scrollIntoView({ behavior: "smooth", block: "center" });
        valid = false;
    }

    return valid;
}

function initRegistrationStepper() {
    const nextBtn = document.getElementById("nextBtn");
    const prevBtn = document.getElementById("prevBtn");

    nextBtn?.addEventListener("click", () => {
        if (validateStep(currentStep)) {
            const isMarried = (document.getElementById("mar_yes") as HTMLInputElement)?.checked;
            let targetStep = currentStep + 1;
            
            if (currentStep === 1 && !isMarried) {
                targetStep = 3;
            }
            
            const hasKids = (document.getElementById("kids_yes") as HTMLInputElement)?.checked;
            if (currentStep === 2 && !hasKids) {
                targetStep = 4;
            }
            if (currentStep === 1 && !isMarried && !hasKids) {
                targetStep = 4;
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

    const wifeProf = document.getElementById("wifeProfession") as HTMLSelectElement;
    wifeProf?.addEventListener("change", () => {
        const spec = document.getElementById("wifeProfessionOtherContainer");
        if (spec) spec.style.display = wifeProf.value === "other" ? "block" : "none";
    });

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

    const handleChildrenToggle = () => {
        const hasKids = (document.getElementById("kids_yes") as HTMLInputElement)?.checked;
        const childSect = document.getElementById("childrenSection");
        if (childSect) childSect.style.display = hasKids ? "block" : "none";
    };
    
    document.querySelectorAll("input[name='kids']").forEach(radio => {
        radio.addEventListener("change", handleChildrenToggle);
    });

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
        } else if (whatsappInput) {
            whatsappInput.value = "";
            whatsappInput.readOnly = false;
        }
    });

    contactInput?.addEventListener("input", () => {
        if (sameAsCheck?.checked && whatsappInput) {
            whatsappInput.value = contactInput.value;
        }
    });
}

// ==========================================
// ADDING CHILD & AGE CALCULATION
// ==========================================
let childIndex = 0;

function setupChildCardListeners(card: HTMLElement, _index?: number) {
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

    card.querySelector(".removeChild")?.addEventListener("click", () => {
        card.remove();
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
                <label>Status</label>
                <input type="text" class="childStatus" placeholder="School, College, or Work">
            </div>
        </div>
    `;

    container.appendChild(card);
    setupChildCardListeners(card, childIndex);
    updateChildrenRsvpLabels();
});

// ==========================================
// REGISTRATION SUBMISSION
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

    if (getRadio("kids") === "yes") {
        document.querySelectorAll(".child-card").forEach((card) => {
            const getChildVal = (cls: string): string => (card.querySelector(`.${cls}`) as HTMLInputElement)?.value || "";
            payload.children.push({
                name: getChildVal("childName"),
                dob: getChildVal("childBirthday"),
                gender: getChildVal("childGender"),
                status: getChildVal("childStatus") || null,
                school_name: null, school_class: null, college_name: null, college_course: null, college_year: null, company_name: null,
                accepted_jesus: false, salvation_year: null, salvation_place: null, testimony: null, baptized: false, baptism_date: null, baptism_church: null, baptism_pastor: null
            });
        });
    }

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
        showSuccessModal("Welcome to NLF!", "Your church member registration has been successfully recorded. Please sign in below to access your profile.", true);
        const registeredContact = payload.contact;
        (document.getElementById("registrationForm") as HTMLFormElement | null)?.reset();
        const childCont = document.getElementById("childrenContainer");
        if (childCont) childCont.innerHTML = "";
        isEmailVerified = false;
        (document.getElementById("email") as HTMLInputElement | null)?.removeAttribute("readonly");
        document.getElementById("otpInputGroup")?.style.setProperty("display", "none");
        document.getElementById("verifyOtpBtn")?.style.setProperty("display", "none");
        document.getElementById("otpStatusMsg")?.style.setProperty("display", "none");
        const resendBtn = document.getElementById("sendOtpBtn") as HTMLButtonElement | null;
        if (resendBtn) {
            resendBtn.style.display = "inline-flex";
            resendBtn.innerHTML = `<i data-lucide="send" style="width:14px;height:14px;"></i><span>Send Verification Code</span>`;
            if ((window as any).lucide) (window as any).lucide.createIcons();
        }
        showStep(1);
        switchTab("login");
        const loginContactInput = document.getElementById("loginContact") as HTMLInputElement | null;
        if (loginContactInput) loginContactInput.value = registeredContact;
    } catch (err: any) {
        alert("Registration Error: " + err.message);
    } finally {
        setBtnLoading("submitRegBtn", false, "Submit Registration");
    }
});

// ==========================================
// CHURCH CALENDAR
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
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    title.textContent = `${monthNames[currentMonth]} ${currentYear}`;

    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const lastDayDate = new Date(currentYear, currentMonth + 1, 0).getDate();

    for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.className = "calendar-cell empty";
        grid.appendChild(emptyCell);
    }

    for (let day = 1; day <= lastDayDate; day++) {
        const cell = document.createElement("div");
        cell.className = "calendar-cell";
        cell.innerHTML = `<span class="cell-day-num">${day}</span>`;

        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const dayEvents = calendarEventsList.filter(e => {
            if (e.event_type === 'birthday' || e.event_type === 'anniversary') {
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
        list.innerHTML = `<p style="color:var(--text-muted);font-size:14px;">No services or milestones scheduled for this day.</p>`;
    } else {
        list.innerHTML = events.map(e => {
            let details = "";
            if (e.event_type === 'preaching_schedule') {
                details = `
                    <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--text-muted);margin-top:6px;">
                        ${e.preacher ? `<span>🎙 Preacher: <strong>${e.preacher}</strong></span>` : ""}
                        ${e.worship_leader ? `<span>🎵 Worship Leader: <strong>${e.worship_leader}</strong></span>` : ""}
                    </div>
                `;
            }
            return `
                <div class="event-detail-item ${e.event_type}">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--primary);text-transform:uppercase;">${e.event_type.replace('_', ' ')}</div>
                    <h4 style="font-size:16px;font-weight:800;color:var(--text-main);margin-top:2px;">${e.title}</h4>
                    ${e.description ? `<p style="font-size:13.5px;color:var(--text-muted);margin-top:4px;">${e.description}</p>` : ""}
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

// ==========================================
// FELLOWSHIP RSVP TAB (Authenticated — own record only)
// ==========================================
async function loadRsvpTab() {
    const container = document.getElementById("rsvpTabContainer");
    if (!container) return;
    const user = Auth.getUser();

    if (!user) {
        container.innerHTML = renderSignInRequiredCard(
            "Sign In to RSVP",
            "Please sign in with your registered mobile number and password to manage your fellowship lunch RSVP."
        );
        if ((window as any).lucide) (window as any).lucide.createIcons();
        return;
    }

    container.innerHTML = `
        <div class="card-box">
            <h3 class="step-title">Fellowship Lunch RSVP</h3>
            <p style="margin-bottom:20px;">Manage and update your family's headcount for this Sunday's fellowship lunch.</p>
            <div id="rsvpLoadStatus" style="font-size:13.5px;color:var(--text-muted);">Loading your RSVP record...</div>
            <form id="rsvpForm" style="display:none;" class="mt-4">
                <div class="spiritual-box">
                    <h4 id="rsvpFormTitle">RSVP Attendees</h4>
                    <div class="checkbox-grid mt-3">
                        <label class="checkbox-label"><input type="checkbox" id="rsvp_person"> Self</label>
                        <label class="checkbox-label" id="rsvp_spouse_lbl" style="display:none;"><input type="checkbox" id="rsvp_spouse"> Spouse</label>
                        <label class="checkbox-label" id="rsvp_child1_lbl" style="display:none;"><input type="checkbox" id="rsvp_child1"> Child 1</label>
                        <label class="checkbox-label" id="rsvp_child2_lbl" style="display:none;"><input type="checkbox" id="rsvp_child2"> Child 2</label>
                        <label class="checkbox-label" id="rsvp_child3_lbl" style="display:none;"><input type="checkbox" id="rsvp_child3"> Child 3</label>
                    </div>
                </div>

                <div class="spiritual-box mt-3">
                    <h4>Guests & Additional Family</h4>
                    <div class="checkbox-grid mt-2">
                        <label class="checkbox-label"><input type="checkbox" id="rsvp_g1"> Guest 1</label>
                        <label class="checkbox-label"><input type="checkbox" id="rsvp_g2"> Guest 2</label>
                        <label class="checkbox-label"><input type="checkbox" id="rsvp_g3"> Guest 3</label>
                        <label class="checkbox-label"><input type="checkbox" id="rsvp_g4"> Guest 4</label>
                    </div>
                    <div class="form-group mt-3" style="max-width:280px;">
                        <label for="rsvp_gfamily">Guest Family Size Count</label>
                        <input type="number" id="rsvp_gfamily" min="0" placeholder="e.g. 3">
                    </div>
                </div>

                <button type="submit" id="submitRsvpBtn" class="primary-btn mt-4" style="width:100%;">
                    <i data-lucide="check" style="width:16px;height:16px;"></i>
                    <span>Save Fellowship Lunch RSVP</span>
                </button>
            </form>
        </div>
    `;
    if ((window as any).lucide) (window as any).lucide.createIcons();

    const statusDiv = document.getElementById("rsvpLoadStatus");
    const rsvpForm = document.getElementById("rsvpForm") as HTMLFormElement;
    const formTitle = document.getElementById("rsvpFormTitle");

    try {
        const rsvpDetails = await ApiService.get("/rsvp/me");

        if (statusDiv) statusDiv.style.display = "none";
        if (formTitle) formTitle.textContent = `RSVP Settings for ${rsvpDetails.name}`;
        rsvpForm.style.display = "block";

        const spouseLbl = document.getElementById("rsvp_spouse_lbl");
        const spouseCheck = document.getElementById("rsvp_spouse") as HTMLInputElement;
        if (spouseLbl && spouseCheck && rsvpDetails.has_spouse) {
            spouseLbl.style.display = "flex";
            spouseCheck.checked = rsvpDetails.rsvp?.spouse || false;
        }

        const kidsCount = rsvpDetails.children_count || 0;
        for (let i = 1; i <= 3; i++) {
            const childLbl = document.getElementById(`rsvp_child${i}_lbl`);
            const childCheck = document.getElementById(`rsvp_child${i}`) as HTMLInputElement;
            if (childLbl && childCheck && i <= kidsCount) {
                childLbl.style.display = "flex";
                childCheck.checked = rsvpDetails.rsvp?.[`child_${i}`] || false;
            }
        }

        (document.getElementById("rsvp_person") as HTMLInputElement).checked = rsvpDetails.rsvp?.person || false;
        (document.getElementById("rsvp_g1") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_1 || false;
        (document.getElementById("rsvp_g2") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_2 || false;
        (document.getElementById("rsvp_g3") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_3 || false;
        (document.getElementById("rsvp_g4") as HTMLInputElement).checked = rsvpDetails.rsvp?.guest_4 || false;
        (document.getElementById("rsvp_gfamily") as HTMLInputElement).value = String(rsvpDetails.rsvp?.guest_family_count || 0);
    } catch (err: any) {
        if (statusDiv) {
            statusDiv.style.color = "var(--danger)";
            statusDiv.textContent = err.message || "Failed to load your RSVP record.";
        }
        return;
    }

    rsvpForm.addEventListener("submit", async (e) => {
        e.preventDefault();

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

        setBtnLoading("submitRsvpBtn", true, "Save Fellowship Lunch RSVP");

        try {
            await ApiService.post("/rsvp", payload);
            showSuccessModal("RSVP Updated!", "Your fellowship lunch RSVP headcount has been confirmed.");
        } catch (err: any) {
            alert("Failed to submit RSVP: " + err.message);
        } finally {
            setBtnLoading("submitRsvpBtn", false, "Save Fellowship Lunch RSVP");
        }
    });
}

// ==========================================
// LOGIN & AUTH
// ==========================================
document.getElementById("toggleLoginPass")?.addEventListener("click", (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const passInput = document.getElementById("loginPass") as HTMLInputElement;
    const showing = passInput.type === "text";
    passInput.type = showing ? "password" : "text";
    btn.innerHTML = `<i data-lucide="${showing ? "eye" : "eye-off"}" style="width:16px;height:16px;"></i>`;
    btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    if ((window as any).lucide) (window as any).lucide.createIcons();
});

document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const contact = (document.getElementById("loginContact") as HTMLInputElement).value.trim();
    const password = (document.getElementById("loginPass") as HTMLInputElement).value;
    const loginError = document.getElementById("loginError");
    const submitBtn = (e.target as HTMLFormElement).querySelector('button[type="submit"]') as HTMLButtonElement;

    if (loginError) {
        loginError.style.display = "none";
        loginError.textContent = "";
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="loader-spinner"></span> Signing in...`;
    }

    try {
        const res = await ApiService.post("/auth/login", { contact, password });
        Auth.saveSession(res.access_token, res.user);
        showSuccessModal("Welcome Back!", `Hello ${res.user.name}, you are now signed in.`);
        updateAuthUI();
        switchTab("profile");
    } catch (err: any) {
        if (loginError) {
            loginError.style.display = "block";
            loginError.textContent = err.message || "Invalid mobile number/email or password.";
        } else {
            alert("Login failed: " + err.message);
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<i data-lucide="log-in" style="width:15px;height:15px;"></i> <span>Sign In to Profile</span>`;
            if ((window as any).lucide) (window as any).lucide.createIcons();
        }
    }
});

function updateAuthUI() {
    const user = Auth.getUser();
    const loginLink = document.getElementById("tab-link-login");
    const profileLink = document.getElementById("tab-link-profile");
    const registerLink = document.getElementById("tab-link-register");

    if (user) {
        if (loginLink) loginLink.style.display = "none";
        if (registerLink) registerLink.style.display = "none";
        if (profileLink) {
            profileLink.style.display = "inline-flex";
            profileLink.textContent = user.name ? user.name.split(" ")[0] : "My Profile";
        }
    } else {
        if (loginLink) loginLink.style.display = "inline-flex";
        if (registerLink) registerLink.style.display = "inline-flex";
        if (profileLink) profileLink.style.display = "none";
    }
}

// ==========================================
// MOBILE NAVIGATION (Hamburger Menu)
// ==========================================
function initMobileNav() {
    const toggle = document.getElementById("navMenuToggle");
    const links = document.getElementById("navLinks");
    if (!toggle || !links) return;

    const closeMenu = () => {
        toggle.classList.remove("active");
        links.classList.remove("mobile-open");
    };

    toggle.addEventListener("click", () => {
        toggle.classList.toggle("active");
        links.classList.toggle("mobile-open");
    });

    links.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", (e) => {
        if (!links.classList.contains("mobile-open")) return;
        const target = e.target as Node;
        if (!links.contains(target) && !toggle.contains(target)) {
            closeMenu();
        }
    });
}

// ==========================================
// REGISTRATION PASSWORD HINT TOOLTIP
// ==========================================
function initPasswordHint() {
    const pwInput = document.getElementById("reg_password") as HTMLInputElement | null;
    const hint = document.getElementById("regPasswordHint");
    if (!pwInput || !hint) return;

    const hintText = hint.querySelector("span");
    if (!hintText) return;

    const updateHintState = () => {
        const len = pwInput.value.length;
        if (len >= 8) {
            hint.classList.add("valid");
            hintText.innerHTML = `✓ Great! Your password meets the <strong>8 character</strong> minimum.`;
        } else {
            hint.classList.remove("valid");
            hintText.innerHTML = `Password must be at least <strong>8 characters</strong> long. (${len}/8)`;
        }
    };

    pwInput.addEventListener("focus", () => {
        updateHintState();
        hint.classList.add("visible");
    });
    pwInput.addEventListener("input", updateHintState);
    pwInput.addEventListener("blur", () => {
        hint.classList.remove("visible");
    });
}

// ==========================================
// MEMBER ID CARD EXPORT (JPG / PDF — card only, full color)
// ==========================================
function initIdCardExport() {
    const modal = document.getElementById("exportFormatModal");
    const closeBtn = document.getElementById("closeExportFormatBtn");
    const jpgBtn = document.getElementById("exportAsJpgBtn") as HTMLButtonElement | null;
    const pdfBtn = document.getElementById("exportAsPdfBtn") as HTMLButtonElement | null;
    const statusMsg = document.getElementById("exportFormatStatus");
    if (!modal || !jpgBtn || !pdfBtn) return;

    const closeModal = () => {
        modal.classList.remove("active");
        if (statusMsg) statusMsg.style.display = "none";
    };

    closeBtn?.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
    });

    const setBusy = (busy: boolean, message?: string) => {
        jpgBtn.disabled = busy;
        pdfBtn.disabled = busy;
        if (!statusMsg) return;
        if (message) {
            statusMsg.style.display = "block";
            statusMsg.style.color = "var(--text-muted)";
            statusMsg.textContent = message;
        }
    };

    const showError = (message: string) => {
        if (!statusMsg) return;
        statusMsg.style.display = "block";
        statusMsg.style.color = "var(--danger)";
        statusMsg.textContent = message;
    };

    const captureCard = async (): Promise<HTMLCanvasElement> => {
        const cardEl = document.querySelector(".member-id-card-wrap") as HTMLElement | null;
        const html2canvasFn = (window as any).html2canvas;
        if (!cardEl || !html2canvasFn) {
            throw new Error("Export tool not available. Please refresh and try again.");
        }
        return await html2canvasFn(cardEl, { scale: 2, useCORS: true });
    };

    jpgBtn.addEventListener("click", async () => {
        setBusy(true, "Generating image...");
        try {
            const canvas = await captureCard();
            const link = document.createElement("a");
            link.download = "NLF-Member-ID-Card.jpg";
            link.href = canvas.toDataURL("image/jpeg", 0.95);
            link.click();
            closeModal();
        } catch (err: any) {
            showError(err.message || "Failed to generate image.");
        } finally {
            setBusy(false);
        }
    });

    pdfBtn.addEventListener("click", async () => {
        setBusy(true, "Generating PDF...");
        try {
            const jspdfNs = (window as any).jspdf;
            if (!jspdfNs) throw new Error("Export tool not available. Please refresh and try again.");
            const canvas = await captureCard();
            const imgData = canvas.toDataURL("image/jpeg", 0.95);
            const pdf = new jspdfNs.jsPDF({
                orientation: canvas.width > canvas.height ? "landscape" : "portrait",
                unit: "px",
                format: [canvas.width, canvas.height]
            });
            pdf.addImage(imgData, "JPEG", 0, 0, canvas.width, canvas.height);
            pdf.save("NLF-Member-ID-Card.pdf");
            closeModal();
        } catch (err: any) {
            showError(err.message || "Failed to generate PDF.");
        } finally {
            setBusy(false);
        }
    });
}

// ==========================================
// EMAIL OTP VERIFICATION (Registration Step 1)
// ==========================================
let isEmailVerified = false;

function initEmailOtp() {
    const emailInput = document.getElementById("email") as HTMLInputElement | null;
    const sendBtn = document.getElementById("sendOtpBtn") as HTMLButtonElement | null;
    const verifyBtn = document.getElementById("verifyOtpBtn") as HTMLButtonElement | null;
    const otpInputGroup = document.getElementById("otpInputGroup");
    const otpInput = document.getElementById("emailOtpInput") as HTMLInputElement | null;
    const statusMsg = document.getElementById("otpStatusMsg");
    if (!emailInput || !sendBtn || !verifyBtn || !otpInputGroup || !otpInput || !statusMsg) return;

    const SEND_LABEL = `<i data-lucide="send" style="width:14px;height:14px;"></i><span>Send Verification Code</span>`;
    const RESEND_LABEL = `<i data-lucide="refresh-cw" style="width:14px;height:14px;"></i><span>Resend Code</span>`;

    const showStatus = (msg: string, isError: boolean) => {
        statusMsg.textContent = msg;
        statusMsg.style.color = isError ? "var(--danger)" : "var(--success)";
        statusMsg.style.display = "block";
    };

    const resetOtpState = () => {
        isEmailVerified = false;
        otpInputGroup.style.display = "none";
        verifyBtn.style.display = "none";
        sendBtn.style.display = "inline-flex";
        sendBtn.disabled = false;
        sendBtn.innerHTML = SEND_LABEL;
        if ((window as any).lucide) (window as any).lucide.createIcons();
        statusMsg.style.display = "none";
        otpInput.value = "";
        emailInput.readOnly = false;
    };

    emailInput.addEventListener("input", resetOtpState);

    sendBtn.addEventListener("click", async () => {
        const email = emailInput.value.trim();
        if (!email || !emailInput.checkValidity()) {
            emailInput.reportValidity();
            return;
        }
        sendBtn.disabled = true;
        sendBtn.innerHTML = `<span class="loader-spinner"></span> Sending...`;
        try {
            await ApiService.post("/auth/send-otp", { email });
            showStatus("Verification code sent! Check your inbox (and spam folder).", false);
            otpInputGroup.style.display = "flex";
            verifyBtn.style.display = "inline-flex";
            sendBtn.innerHTML = RESEND_LABEL;
            sendBtn.disabled = false;
            if ((window as any).lucide) (window as any).lucide.createIcons();
            otpInput.focus();
        } catch (err: any) {
            showStatus(err.message || "Failed to send verification code.", true);
            sendBtn.innerHTML = SEND_LABEL;
            sendBtn.disabled = false;
            if ((window as any).lucide) (window as any).lucide.createIcons();
        }
    });

    verifyBtn.addEventListener("click", async () => {
        const email = emailInput.value.trim();
        const otp = otpInput.value.trim();
        if (otp.length !== 6) {
            showStatus("Enter the 6-digit code sent to your email.", true);
            return;
        }
        verifyBtn.disabled = true;
        try {
            await ApiService.post("/auth/verify-otp", { email, otp });
            isEmailVerified = true;
            showStatus("✓ Email verified successfully!", false);
            emailInput.readOnly = true;
            otpInputGroup.style.display = "none";
            verifyBtn.style.display = "none";
            sendBtn.style.display = "none";
        } catch (err: any) {
            showStatus(err.message || "Incorrect or expired code.", true);
        } finally {
            verifyBtn.disabled = false;
        }
    });
}

// ==========================================
// PORTAL INITS
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    updateAuthUI();
    initDashboardWidgets();
    initMobileNav();

    const isPortal = document.querySelector(".stepper-progress") || document.querySelector(".portal-wrapper");
    if (isPortal) {
        initTabs();
        initRegistrationStepper();
        initPasswordHint();
        initEmailOtp();
        initIdCardExport();
        showStep(1, false);
    }

    const themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            const isDark = document.documentElement.classList.toggle("dark");
            localStorage.setItem("nlf_theme", isDark ? "dark" : "light");
        });
    }

    // Prayer Form Submission Handler
    document.getElementById("publicPrayerForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = (document.getElementById("prayerName") as HTMLInputElement).value;
        const contact = (document.getElementById("prayerContact") as HTMLInputElement).value;
        const category = (document.getElementById("prayerCategory") as HTMLSelectElement).value;
        const request_text = (document.getElementById("prayerText") as HTMLTextAreaElement).value;
        const feedback = document.getElementById("prayerFeedback");

        setBtnLoading("submitPrayerBtn", true, "Submit Prayer Request");

        try {
            await ApiService.post("/prayer-requests", {
                name,
                contact: contact || null,
                category,
                request_text,
                is_confidential: true
            });
            if (feedback) {
                feedback.style.display = "block";
                feedback.style.color = "var(--success)";
                feedback.textContent = "🙏 Thank you! Your prayer request has been received by our pastoral team.";
            }
            (document.getElementById("publicPrayerForm") as HTMLFormElement | null)?.reset();
        } catch (err: any) {
            if (feedback) {
                feedback.style.display = "block";
                feedback.style.color = "var(--danger)";
                feedback.textContent = "Error: " + err.message;
            }
        } finally {
            setBtnLoading("submitPrayerBtn", false, "Submit Prayer Request");
        }
    });
});
