import { MemberRecord, RsvpRecord, PrayerRequest, AdminStats, CalendarEvent, PaginatedResponse } from './types';

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const PAGE_SIZE = 25;

const getAdminToken = (): string | null => localStorage.getItem("nlf_admin_token");

let currentTab: "members" | "rsvps" | "prayers" | "events" = "members";
let currentSearchQuery = "";
let searchDebounceTimer: number | undefined;
let cachedMembers: MemberRecord[] = [];
let cachedRsvps: RsvpRecord[] = [];
let cachedPrayers: PrayerRequest[] = [];
let cachedEvents: CalendarEvent[] = [];

// ==========================================
// SECURITY / XSS SANITIZATION
// ==========================================
function escapeHtml(input: any): string {
    if (input === null || input === undefined) return "";
    return String(input)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ==========================================
// AUTHENTICATION
// ==========================================
async function adminLogin(e: Event) {
    e.preventDefault();
    const emailInput = document.getElementById("adminEmail") as HTMLInputElement;
    const passwordInput = document.getElementById("adminPassword") as HTMLInputElement;
    const errDiv = document.getElementById("loginErrMsg");
    
    if (!emailInput || !passwordInput) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (errDiv) {
        errDiv.style.display = "none";
        errDiv.textContent = "";
    }

    try {
        const res = await fetch(`${API_URL}/auth/admin/login`, {
            method: "POST",
            headers: { 
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Authentication failed");
        
        localStorage.setItem("nlf_admin_token", data.access_token);
        initDashboard();
    } catch (err: any) {
        if (errDiv) {
            errDiv.style.display = "block";
            errDiv.textContent = err.message || "Invalid credentials.";
        } else {
            alert("Login failed: " + err.message);
        }
    }
}

async function fetchAdminData<T>(endpoint: string): Promise<T> {
    const token = getAdminToken();
    const res = await fetch(`${API_URL}${endpoint}`, {
        headers: {
            "Authorization": `Bearer ${token}`,
            "Accept": "application/json"
        }
    });
    if (res.status === 401) {
        localStorage.removeItem("nlf_admin_token");
        window.location.reload();
    }
    if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || "Failed to fetch data");
    }
    return await res.json();
}

async function postAdminData<T>(endpoint: string, body: any): Promise<T> {
    const token = getAdminToken();
    const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify(body)
    });
    if (res.status === 401) {
        localStorage.removeItem("nlf_admin_token");
        window.location.reload();
    }
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.detail || "Failed to save data");
    return result;
}

// ==========================================
// DASHBOARD STATS
// ==========================================
async function loadStats() {
    try {
        const stats = await fetchAdminData<AdminStats>("/admin/stats");
        
        const statMembers = document.getElementById("stat-members");
        const statRsvps = document.getElementById("stat-rsvps");
        const statEvents = document.getElementById("stat-events");
        const statCelebrations = document.getElementById("stat-celebrations");
        
        if (statMembers) statMembers.textContent = String(stats.total_members ?? 0);
        if (statRsvps) statRsvps.textContent = String(stats.total_rsvps ?? 0);
        if (statEvents) statEvents.textContent = String(stats.upcoming_events ?? 0);
        
        const celebrations = stats.todays_celebrations || [];
        if (statCelebrations) statCelebrations.textContent = String(celebrations.length);

        const banner = document.getElementById("celebrationsBanner");
        const list = document.getElementById("celebrationsList");
        if (banner && list) {
            if (celebrations.length > 0) {
                banner.style.display = "block";
                list.innerHTML = celebrations.map(c => `
                    <span class="celebration-pill" style="display:inline-block;background:rgba(217,119,6,0.15);padding:4px 10px;border-radius:20px;font-size:12.5px;margin-right:6px;">
                        ${c.type === "birthday" ? "🎂" : "💍"} <strong>${escapeHtml(c.name)}</strong> (${escapeHtml(c.type)})
                    </span>
                `).join("");
            } else {
                banner.style.display = "none";
            }
        }
    } catch (err) {
        console.error("Could not load stats", err);
    }
}

// ==========================================
// AGE CALCULATION
// ==========================================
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

// ==========================================
// MEMBER PROFILE SUMMARY MODAL
// ==========================================
function renderMemberProfileContent(m: MemberRecord): string {
    const memberAge = m.dob ? calculateAge(m.dob) : null;
    const formattedDob = m.dob ? new Date(m.dob).toLocaleDateString("en-IN", { month: "long", day: "numeric", year: "numeric" }) : "—";
    const isMarried = Boolean(m.is_married);
    const spouse = m.spouse || null;
    const children = m.children || [];
    const spiritual: any = (m as any).spiritual_details || {};
    const ministry: any = (m as any).ministry_interests || {};
    const rawId = m.id || m._id;
    const memberCode = rawId ? `NLF-2026-${String(rawId).padStart(4, '0').slice(-4).toUpperCase()}` : "NLF-2026-CH01";

    const activeMinistries: string[] = [];
    if (ministry.worship_team) activeMinistries.push("Worship & Music");
    if (ministry.youth_ministry) activeMinistries.push("Youth Ministry");
    if (ministry.childrens_ministry) activeMinistries.push("Children's Ministry");
    if (ministry.outreach_programs) activeMinistries.push("Outreach & Missions");
    if (ministry.hospitality_service) activeMinistries.push("Hospitality & Care");
    if (ministry.preaching_teaching) activeMinistries.push("Teaching & Discipleship");

    return `
        <div class="member-id-card-wrap" style="margin-bottom:24px;">
            <div class="member-id-card-header">
                <div style="display:flex;align-items:center;gap:12px;">
                    <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#6366f1,#4338ca);color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;border:2px solid rgba(255,255,255,0.3);">
                        ${escapeHtml((m.name || "M").charAt(0).toUpperCase())}
                    </div>
                    <div>
                        <div style="font-family:var(--font-heading);font-weight:800;font-size:18px;">${escapeHtml(m.name) || "Member Name"}</div>
                        <div style="font-size:12px;opacity:0.8;">ID: <strong>${memberCode}</strong></div>
                    </div>
                </div>
                <div style="background:rgba(245,158,11,0.25);border:1px solid rgba(245,158,11,0.5);color:#fef3c7;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;">
                    ✓ Verified
                </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.14);padding-top:14px;font-size:12.5px;color:rgba(255,255,255,0.85);flex-wrap:wrap;gap:10px;">
                <div>📅 Member Since: <strong>${m.created_at ? new Date(m.created_at).toLocaleDateString("en-IN", {month:"short", year:"numeric"}) : "2026"}</strong></div>
                <div>📍 Area: <strong>${escapeHtml(m.address_area_1) || "Chennai"}</strong></div>
            </div>
        </div>

        <div class="profile-kpi-grid">
            <div class="profile-kpi-card">
                <div class="profile-kpi-lbl">Water Baptism</div>
                <div class="profile-kpi-val" style="font-size:18px;">${spiritual.baptized ? "💧 Baptized" : "⏳ Pending"}</div>
            </div>
            <div class="profile-kpi-card">
                <div class="profile-kpi-lbl">Marital / Family</div>
                <div class="profile-kpi-val" style="font-size:18px;">${isMarried ? `💍 Married (${children.length} kids)` : "🧍 Single"}</div>
            </div>
        </div>

        <div class="card-box mb-4" style="max-width:100%;">
            <div style="margin-bottom:14px;border-bottom:1px solid var(--border-light);padding-bottom:10px;">
                <h3 style="font-size:16px;font-weight:800;color:var(--primary);margin:0;">Personal & Contact Profile</h3>
            </div>
            <div class="profile-details-grid">
                <div class="profile-detail-card"><label>Full Name</label><p>${escapeHtml(m.name) || "—"}</p></div>
                <div class="profile-detail-card"><label>Preferred Name</label><p>${escapeHtml(m.preferred_name) || "—"}</p></div>
                <div class="profile-detail-card"><label>Date of Birth / Age</label><p>${formattedDob} ${memberAge ? `(${memberAge} yrs old)` : ""}</p></div>
                <div class="profile-detail-card"><label>Gender</label><p>${escapeHtml(m.gender) || "—"}</p></div>
                <div class="profile-detail-card"><label>Primary Mobile</label><p>${escapeHtml(m.contact) || "—"}</p></div>
                <div class="profile-detail-card"><label>WhatsApp Contact</label><p>${escapeHtml(m.whatsapp) || escapeHtml(m.contact) || "—"}</p></div>
                <div class="profile-detail-card"><label>Email Address</label><p>${escapeHtml(m.email) || "—"}</p></div>
                <div class="profile-detail-card"><label>Profession / Occupation</label><p>${escapeHtml(m.occupation) || "—"}</p></div>
                <div class="profile-detail-card"><label>Emergency Contact</label><p>${m.emergency_name ? `${escapeHtml(m.emergency_name)} (${escapeHtml(m.emergency_phone) || "—"})` : "—"}</p></div>
                <div class="profile-detail-card" style="grid-column: 1 / -1;"><label>Consolidated Residential Address</label><p style="white-space:pre-line;font-size:13.5px;">${escapeHtml(m.address) || "—"}</p></div>
            </div>
        </div>

        <div class="card-box mb-4" style="max-width:100%;">
            <div style="margin-bottom:14px;border-bottom:1px solid var(--border-light);padding-bottom:10px;">
                <h3 style="font-size:16px;font-weight:800;color:var(--primary);margin:0;">Spiritual Journey & Faith</h3>
            </div>
            <div class="profile-details-grid">
                <div class="profile-detail-card"><label>Accepted Jesus Christ as Savior</label><p>${spiritual.accepted_jesus ? "✓ Confirmed Believer" : "No"}</p></div>
                <div class="profile-detail-card"><label>Year & Place of Salvation</label><p>${escapeHtml(spiritual.salvation_year) || "—"} ${spiritual.salvation_place ? `• ${escapeHtml(spiritual.salvation_place)}` : ""}</p></div>
                <div class="profile-detail-card"><label>Believer's Water Baptism</label><p>${spiritual.baptized ? "✓ Immersion Baptism Taken" : "Not Yet Baptized"}</p></div>
                <div class="profile-detail-card"><label>Baptism Date, Church & Pastor</label><p>${spiritual.baptism_date ? new Date(spiritual.baptism_date).toLocaleDateString("en-IN", {month: "short", day: "numeric", year: "numeric"}) : "—"} ${spiritual.baptism_church ? `• ${escapeHtml(spiritual.baptism_church)}` : ""} ${spiritual.baptism_pastor ? `(${escapeHtml(spiritual.baptism_pastor)})` : ""}</p></div>
                ${spiritual.faith_journey ? `<div class="profile-detail-card" style="grid-column:1 / -1;"><label>Testimony / Faith Journey</label><p style="font-size:13.5px;line-height:1.6;">${escapeHtml(spiritual.faith_journey)}</p></div>` : ""}
            </div>
        </div>

        ${isMarried || children.length > 0 ? `
            <div class="card-box mb-4" style="max-width:100%;">
                <div style="margin-bottom:14px;border-bottom:1px solid var(--border-light);padding-bottom:10px;">
                    <h3 style="font-size:16px;font-weight:800;color:var(--primary);margin:0;">Family & Household Directory</h3>
                </div>
                ${isMarried && spouse ? `
                    <div class="spiritual-box mb-3">
                        <h4 style="color:var(--primary);font-size:14px;margin-bottom:10px;">💍 Spouse Details</h4>
                        <div class="profile-details-grid" style="margin-bottom:0;">
                            <div class="profile-detail-card"><label>Spouse Name</label><p>${escapeHtml(spouse.name) || "—"}</p></div>
                            <div class="profile-detail-card"><label>Spouse Birthday</label><p>${spouse.dob ? new Date(spouse.dob).toLocaleDateString("en-IN", {month:"short", day:"numeric"}) : "—"}</p></div>
                            <div class="profile-detail-card"><label>Wedding Anniversary</label><p>${spouse.anniversary ? new Date(spouse.anniversary).toLocaleDateString("en-IN", {month:"short", day:"numeric", year:"numeric"}) : "—"}</p></div>
                            <div class="profile-detail-card"><label>Spouse Profession</label><p>${escapeHtml(spouse.profession) || escapeHtml(spouse.profession_other) || "—"}</p></div>
                        </div>
                    </div>
                ` : ""}
                ${children.length > 0 ? `
                    <div class="spiritual-box">
                        <h4 style="color:var(--primary);font-size:14px;margin-bottom:10px;">👶 Children (${children.length})</h4>
                        <div class="profile-details-grid" style="margin-bottom:0;">
                            ${children.map((c: any, idx: number) => `
                                <div class="profile-detail-card">
                                    <label>Child ${idx + 1}</label>
                                    <p><strong>${escapeHtml(c.name)}</strong> (${escapeHtml(c.gender) || "Child"}${c.dob ? `, Age ${calculateAge(c.dob)}` : ""}) ${c.status ? `• <small style="color:var(--text-muted);">${escapeHtml(c.status)}</small>` : ""}</p>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                ` : ""}
            </div>
        ` : ""}

        <div class="card-box" style="max-width:100%;">
            <div style="margin-bottom:12px;border-bottom:1px solid var(--border-light);padding-bottom:10px;">
                <h3 style="font-size:16px;font-weight:800;color:var(--primary);margin:0;">Ministry Gifts & Serving Teams</h3>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                ${activeMinistries.length > 0
                    ? activeMinistries.map(mi => `
                        <span style="background:var(--primary-light);color:var(--primary);border:1px solid rgba(79,70,229,0.25);padding:7px 14px;border-radius:var(--radius-full);font-size:13px;font-weight:700;">
                            ✓ ${mi}
                        </span>
                    `).join("")
                    : "<p style='color:var(--text-muted);font-size:14px;'>No specific ministry team enrolled yet.</p>"
                }
            </div>
        </div>
    `;
}

function openMemberProfileModal(memberId: string) {
    const member = cachedMembers.find(m => (m.id || m._id) === memberId);
    const modal = document.getElementById("memberProfileModal");
    const content = document.getElementById("memberProfileModalContent");
    if (!member || !modal || !content) return;

    content.innerHTML = renderMemberProfileContent(member);
    modal.classList.add("active");
    if ((window as any).lucide) (window as any).lucide.createIcons();
}

// ==========================================
// PAGINATION CONTROLS
// ==========================================
function renderPaginationControls(page: number, totalPages: number, onChange: (page: number) => void) {
    const container = document.getElementById("paginationControls");
    if (!container) return;

    if (totalPages <= 1) {
        container.innerHTML = "";
        return;
    }

    container.innerHTML = `
        <button type="button" class="back-btn" id="paginationPrevBtn" style="padding:6px 14px;" ${page <= 1 ? "disabled" : ""}>← Prev</button>
        <span style="font-size:13px;color:var(--text-muted);">Page ${page} of ${totalPages}</span>
        <button type="button" class="back-btn" id="paginationNextBtn" style="padding:6px 14px;" ${page >= totalPages ? "disabled" : ""}>Next →</button>
    `;
    document.getElementById("paginationPrevBtn")?.addEventListener("click", () => onChange(page - 1));
    document.getElementById("paginationNextBtn")?.addEventListener("click", () => onChange(page + 1));
}

// ==========================================
// MEMBERS TAB
// ==========================================
function renderMembersTable(members: MemberRecord[]) {
    const head = document.getElementById("table-head");
    const body = document.getElementById("table-body");
    const rowCount = document.getElementById("rowCount");
    if (!head || !body) return;

    head.innerHTML = `
        <th>Name</th>
        <th>Email</th>
        <th>Contact</th>
        <th>Occupation</th>
        <th>Married</th>
        <th>Children</th>
        <th>Registered On</th>
        <th>Profile</th>
    `;

    if (members.length === 0) {
        body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--text-muted);'>No matching members found.</td></tr>";
        if (rowCount) rowCount.textContent = "Showing 0 members";
        return;
    }

    body.innerHTML = members.map(m => {
        const marriedBadge = m.is_married 
            ? `<span style="background:rgba(16,185,129,0.15);color:var(--success);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;">Married</span>` 
            : `<span style="color:var(--text-muted);font-size:12px;">Single</span>`;
        
        const childrenCount = (m.children && Array.isArray(m.children)) ? m.children.length : 0;
        const contactInfo = m.whatsapp && m.whatsapp !== m.contact 
            ? `${escapeHtml(m.contact)} <br><small style="color:var(--text-muted);">WA: ${escapeHtml(m.whatsapp)}</small>` 
            : (escapeHtml(m.contact) || "—");

        const registeredDate = m.created_at 
            ? new Date(m.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) 
            : "—";

        return `
            <tr>
                <td><strong>${escapeHtml(m.name)}</strong> ${m.preferred_name ? `<br><small style="color:var(--text-muted);">(${escapeHtml(m.preferred_name)})</small>` : ""}</td>
                <td>${escapeHtml(m.email) || "—"}</td>
                <td>${contactInfo}</td>
                <td>${escapeHtml(m.occupation) || "<span style='color:var(--text-subtle);'>—</span>"}</td>
                <td>${marriedBadge}</td>
                <td>${childrenCount > 0 ? `<span style="font-weight:600;">${childrenCount}</span>` : "0"}</td>
                <td>${registeredDate}</td>
                <td>
                    <button type="button" class="admin-view-btn" data-member-id="${escapeHtml(m.id || m._id)}">
                        <i data-lucide="eye" style="width:13px;height:13px;"></i>
                        <span>View</span>
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    if (rowCount) rowCount.textContent = `Showing ${members.length} member${members.length === 1 ? "" : "s"}`;
    if ((window as any).lucide) (window as any).lucide.createIcons();
}

async function loadMembers(page: number = 1) {
    currentTab = "members";
    const pageTitle = document.getElementById("page-title");
    const body = document.getElementById("table-body");
    if (pageTitle) pageTitle.textContent = "Registered Members";
    if (body) body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;'>Loading members...</td></tr>";

    try {
        const res = await fetchAdminData<PaginatedResponse<MemberRecord>>(
            `/admin/members?page=${page}&page_size=${PAGE_SIZE}&q=${encodeURIComponent(currentSearchQuery)}`
        );
        cachedMembers = res.items;
        renderMembersTable(cachedMembers);
        renderPaginationControls(res.page, res.total_pages, loadMembers);
    } catch (err) {
        if (body) body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--danger);'>Error loading members</td></tr>";
    }
}

// ==========================================
// RSVPS TAB
// ==========================================
function renderRsvpsTable(rsvps: RsvpRecord[]) {
    const head = document.getElementById("table-head");
    const body = document.getElementById("table-body");
    const rowCount = document.getElementById("rowCount");
    if (!head || !body) return;
    
    head.innerHTML = `
        <th>Member Name</th>
        <th>Contact</th>
        <th>Self</th>
        <th>Spouse</th>
        <th>Children</th>
        <th>Guests</th>
        <th>Family Headcount</th>
        <th>RSVP Date</th>
    `;

    if (rsvps.length === 0) {
        body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--text-muted);'>No matching RSVPs found.</td></tr>";
        if (rowCount) rowCount.textContent = "Showing 0 RSVPs";
        return;
    }

    body.innerHTML = rsvps.map(r => {
        const guestCount = (r.guest_1 ? 1 : 0) + (r.guest_2 ? 1 : 0) + (r.guest_3 ? 1 : 0) + (r.guest_4 ? 1 : 0);
        const childCount = (r.child_1 ? 1 : 0) + (r.child_2 ? 1 : 0) + (r.child_3 ? 1 : 0);
        const rsvpDate = r.rsvp_date 
            ? new Date(r.rsvp_date).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) 
            : "—";

        return `
            <tr>
                <td><strong>${escapeHtml(r.member_name)}</strong></td>
                <td>${escapeHtml(r.contact) || "—"}</td>
                <td>${r.person ? "✓" : "—"}</td>
                <td>${r.spouse ? "✓" : "—"}</td>
                <td>${childCount > 0 ? childCount : "—"}</td>
                <td>${guestCount > 0 ? guestCount : "—"}</td>
                <td><strong>${r.guest_family_count || 0}</strong></td>
                <td>${rsvpDate}</td>
            </tr>
        `;
    }).join("");

    if (rowCount) rowCount.textContent = `Showing ${rsvps.length} RSVP submission${rsvps.length === 1 ? "" : "s"}`;
}

async function loadRsvps(page: number = 1) {
    currentTab = "rsvps";
    const pageTitle = document.getElementById("page-title");
    const body = document.getElementById("table-body");
    if (pageTitle) pageTitle.textContent = "Fellowship Lunch RSVPs";
    if (body) body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;'>Loading RSVPs...</td></tr>";

    try {
        const res = await fetchAdminData<PaginatedResponse<RsvpRecord>>(
            `/admin/rsvps?page=${page}&page_size=${PAGE_SIZE}&q=${encodeURIComponent(currentSearchQuery)}`
        );
        cachedRsvps = res.items;
        renderRsvpsTable(cachedRsvps);
        renderPaginationControls(res.page, res.total_pages, loadRsvps);
    } catch (err) {
        if (body) body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--danger);'>Error loading RSVPs</td></tr>";
    }
}

// ==========================================
// PRAYER REQUESTS TAB
// ==========================================
function renderPrayersTable(prayers: PrayerRequest[]) {
    const head = document.getElementById("table-head");
    const body = document.getElementById("table-body");
    const rowCount = document.getElementById("rowCount");
    if (!head || !body) return;
    
    head.innerHTML = `
        <th>Name</th>
        <th>Contact</th>
        <th>Category</th>
        <th>Prayer Request</th>
        <th>Submitted Date</th>
    `;

    if (prayers.length === 0) {
        body.innerHTML = "<tr><td colspan='5' style='text-align:center;padding:32px;color:var(--text-muted);'>No prayer requests submitted.</td></tr>";
        if (rowCount) rowCount.textContent = "Showing 0 prayer requests";
        return;
    }

    body.innerHTML = prayers.map(p => {
        const submittedDate = p.submitted_at 
            ? new Date(p.submitted_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) 
            : "—";

        return `
            <tr>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.contact || p.email) || "—"}</td>
                <td><span style="background:var(--primary-light);color:var(--primary);padding:3px 8px;border-radius:4px;font-size:12px;font-weight:700;text-transform:capitalize;">${escapeHtml(p.category || "General")}</span></td>
                <td style="max-width:340px;font-size:13px;line-height:1.5;">${escapeHtml(p.request_text)}</td>
                <td>${submittedDate}</td>
            </tr>
        `;
    }).join("");

    if (rowCount) rowCount.textContent = `Showing ${prayers.length} prayer request${prayers.length === 1 ? "" : "s"}`;
}

async function loadPrayers(page: number = 1) {
    currentTab = "prayers";
    const pageTitle = document.getElementById("page-title");
    const body = document.getElementById("table-body");
    if (pageTitle) pageTitle.textContent = "Prayer Requests";
    if (body) body.innerHTML = "<tr><td colspan='5' style='text-align:center;padding:32px;'>Loading prayer requests...</td></tr>";

    try {
        const res = await fetchAdminData<PaginatedResponse<PrayerRequest>>(
            `/admin/prayer-requests?page=${page}&page_size=${PAGE_SIZE}&q=${encodeURIComponent(currentSearchQuery)}`
        );
        cachedPrayers = res.items;
        renderPrayersTable(cachedPrayers);
        renderPaginationControls(res.page, res.total_pages, loadPrayers);
    } catch (err) {
        if (body) body.innerHTML = "<tr><td colspan='5' style='text-align:center;padding:32px;color:var(--danger);'>Error loading prayer requests</td></tr>";
    }
}

// ==========================================
// CALENDAR & EVENTS TAB
// ==========================================
function renderEventsTable(events: CalendarEvent[]) {
    const head = document.getElementById("table-head");
    const body = document.getElementById("table-body");
    const rowCount = document.getElementById("rowCount");
    if (!head || !body) return;

    head.innerHTML = `
        <th>Date</th>
        <th>Title</th>
        <th>Type</th>
        <th>Preacher</th>
        <th>Worship Leader</th>
        <th>Communion</th>
    `;

    const schedulable = events.filter(e => e.event_type === "preaching_schedule" || e.event_type === "event_schedule");

    if (schedulable.length === 0) {
        body.innerHTML = "<tr><td colspan='6' style='text-align:center;padding:32px;color:var(--text-muted);'>No scheduled events yet.</td></tr>";
        if (rowCount) rowCount.textContent = "Showing 0 events";
        return;
    }

    body.innerHTML = schedulable
        .slice()
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .map(e => {
            const typeBadge = e.event_type === "preaching_schedule"
                ? `<span style="background:var(--primary-light);color:var(--primary);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;">Preaching</span>`
                : `<span style="background:var(--success-light);color:var(--success);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;">Event</span>`;
            const eventDate = e.event_date
                ? new Date(e.event_date).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })
                : "—";

            return `
                <tr>
                    <td>${eventDate}</td>
                    <td><strong>${escapeHtml(e.title)}</strong>${e.description ? `<br><small style="color:var(--text-muted);">${escapeHtml(e.description)}</small>` : ""}</td>
                    <td>${typeBadge}</td>
                    <td>${escapeHtml(e.preacher) || "—"}</td>
                    <td>${escapeHtml(e.worship_leader) || "—"}</td>
                    <td>${e.communion ? "🍞 Yes" : "—"}</td>
                </tr>
            `;
        }).join("");

    if (rowCount) rowCount.textContent = `Showing ${schedulable.length} scheduled event${schedulable.length === 1 ? "" : "s"}`;
}

async function loadEvents() {
    currentTab = "events";
    const pageTitle = document.getElementById("page-title");
    const body = document.getElementById("table-body");
    const pagination = document.getElementById("paginationControls");
    if (pagination) pagination.innerHTML = "";
    if (pageTitle) pageTitle.textContent = "Calendar & Events";
    if (body) body.innerHTML = "<tr><td colspan='6' style='text-align:center;padding:32px;'>Loading calendar events...</td></tr>";

    try {
        cachedEvents = await fetchAdminData<CalendarEvent[]>("/events");
        renderEventsTable(cachedEvents);
    } catch (err) {
        if (body) body.innerHTML = "<tr><td colspan='6' style='text-align:center;padding:32px;color:var(--danger);'>Error loading calendar events</td></tr>";
    }
}

// ==========================================
// SEARCH HANDLING
// ==========================================
// Members/RSVPs/Prayers are paginated server-side, so search re-queries the
// backend (debounced) instead of filtering an incomplete local cache. Events
// has no server pagination, so it stays a cheap client-side filter.
function handleSearch(query: string) {
    if (currentTab === "events") {
        const q = query.trim().toLowerCase();
        if (!q) {
            renderEventsTable(cachedEvents);
            return;
        }
        const filtered = cachedEvents.filter(e =>
            (e.title && e.title.toLowerCase().includes(q)) ||
            (e.preacher && e.preacher.toLowerCase().includes(q)) ||
            (e.worship_leader && e.worship_leader.toLowerCase().includes(q))
        );
        renderEventsTable(filtered);
        return;
    }

    currentSearchQuery = query.trim();
    if (searchDebounceTimer) window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = window.setTimeout(() => {
        if (currentTab === "members") loadMembers(1);
        else if (currentTab === "rsvps") loadRsvps(1);
        else if (currentTab === "prayers") loadPrayers(1);
    }, 350);
}

// ==========================================
// CSV EXPORT (RFC 4180 COMPLIANT)
// ==========================================
function escapeCsvCell(val: any): string {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
}

async function exportToCsv() {
    const btn = document.getElementById("exportCsvBtn") as HTMLButtonElement | null;
    if (btn) btn.disabled = true;

    try {
        if (currentTab === "members") {
            const res = await fetchAdminData<PaginatedResponse<MemberRecord>>(
                `/admin/members?all=true&q=${encodeURIComponent(currentSearchQuery)}`
            );
            if (res.items.length === 0) {
                alert("No member data to export.");
                return;
            }
            const headers = ["ID", "Name", "Preferred Name", "Email", "Contact", "WhatsApp", "DOB", "Gender", "Occupation", "Married", "Registered At"];
            const rows = res.items.map(m => [
                escapeCsvCell(m.id || m._id || ""),
                escapeCsvCell(m.name || ""),
                escapeCsvCell(m.preferred_name || ""),
                escapeCsvCell(m.email || ""),
                escapeCsvCell(m.contact || ""),
                escapeCsvCell(m.whatsapp || ""),
                escapeCsvCell(m.dob ? new Date(m.dob).toISOString().split('T')[0] : ""),
                escapeCsvCell(m.gender || ""),
                escapeCsvCell(m.occupation || ""),
                escapeCsvCell(m.is_married ? "Yes" : "No"),
                escapeCsvCell(m.created_at ? new Date(m.created_at).toISOString() : "")
            ]);
            downloadCsv("nlf_members.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
        } else if (currentTab === "rsvps") {
            const res = await fetchAdminData<PaginatedResponse<RsvpRecord>>(
                `/admin/rsvps?all=true&q=${encodeURIComponent(currentSearchQuery)}`
            );
            if (res.items.length === 0) {
                alert("No RSVP data to export.");
                return;
            }
            const headers = ["Member Name", "Contact", "Self", "Spouse", "Child 1", "Child 2", "Child 3", "Guest 1", "Guest 2", "Guest 3", "Guest 4", "Family Count", "RSVP Date"];
            const rows = res.items.map(r => [
                escapeCsvCell(r.member_name || ""),
                escapeCsvCell(r.contact || ""),
                r.person ? "1" : "0",
                r.spouse ? "1" : "0",
                r.child_1 ? "1" : "0",
                r.child_2 ? "1" : "0",
                r.child_3 ? "1" : "0",
                r.guest_1 ? "1" : "0",
                r.guest_2 ? "1" : "0",
                r.guest_3 ? "1" : "0",
                r.guest_4 ? "1" : "0",
                escapeCsvCell(r.guest_family_count || "0"),
                escapeCsvCell(r.rsvp_date ? new Date(r.rsvp_date).toISOString() : "")
            ]);
            downloadCsv("nlf_fellowship_rsvps.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
        } else if (currentTab === "events") {
            const schedulable = cachedEvents.filter(e => e.event_type === "preaching_schedule" || e.event_type === "event_schedule");
            if (schedulable.length === 0) {
                alert("No scheduled event data to export.");
                return;
            }
            const headers = ["Title", "Type", "Date", "Preacher", "Worship Leader", "Guest Preacher", "Guest Testimony", "Communion", "Description"];
            const rows = schedulable.map(e => [
                escapeCsvCell(e.title || ""),
                escapeCsvCell(e.event_type || ""),
                escapeCsvCell(e.event_date || ""),
                escapeCsvCell(e.preacher || ""),
                escapeCsvCell(e.worship_leader || ""),
                escapeCsvCell(e.guest_preacher || ""),
                escapeCsvCell(e.guest_testimony || ""),
                e.communion ? "1" : "0",
                escapeCsvCell(e.description || "")
            ]);
            downloadCsv("nlf_calendar_events.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
        } else {
            const res = await fetchAdminData<PaginatedResponse<PrayerRequest>>(
                `/admin/prayer-requests?all=true&q=${encodeURIComponent(currentSearchQuery)}`
            );
            if (res.items.length === 0) {
                alert("No prayer request data to export.");
                return;
            }
            const headers = ["Name", "Contact", "Category", "Prayer Request", "Date"];
            const rows = res.items.map(p => [
                escapeCsvCell(p.name || ""),
                escapeCsvCell(p.contact || p.email || ""),
                escapeCsvCell(p.category || ""),
                escapeCsvCell(p.request_text || ""),
                escapeCsvCell(p.submitted_at || "")
            ]);
            downloadCsv("nlf_prayer_requests.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
        }
    } catch (err: any) {
        alert("Failed to export data: " + (err.message || "Unknown error"));
    } finally {
        if (btn) btn.disabled = false;
    }
}

function downloadCsv(filename: string, csvContent: string) {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function updateNav(activeId: string) {
    document.querySelectorAll(".admin-nav a").forEach(el => el.classList.remove("active"));
    document.getElementById(activeId)?.classList.add("active");
    const searchInput = document.getElementById("adminSearchInput") as HTMLInputElement;
    if (searchInput) searchInput.value = "";
    currentSearchQuery = "";

    const scheduleBtn = document.getElementById("scheduleEventBtn");
    if (scheduleBtn) scheduleBtn.style.display = activeId === "nav-events" ? "inline-flex" : "none";
}

function initDashboard() {
    const loginView = document.getElementById("login-view");
    const dashboardView = document.getElementById("dashboard-view");
    if (!loginView || !dashboardView) return;

    if (!getAdminToken()) {
        loginView.style.display = "flex";
        dashboardView.style.display = "none";
        return;
    }
    
    loginView.style.display = "none";
    dashboardView.style.display = "flex";
    
    loadStats();
    loadMembers();
    
    document.getElementById("nav-members")?.addEventListener("click", (e) => {
        e.preventDefault();
        updateNav("nav-members");
        loadMembers();
    });
    document.getElementById("nav-rsvps")?.addEventListener("click", (e) => {
        e.preventDefault();
        updateNav("nav-rsvps");
        loadRsvps();
    });
    document.getElementById("nav-prayers")?.addEventListener("click", (e) => {
        e.preventDefault();
        updateNav("nav-prayers");
        loadPrayers();
    });
    document.getElementById("nav-events")?.addEventListener("click", (e) => {
        e.preventDefault();
        updateNav("nav-events");
        loadEvents();
    });

    // Search bar
    const searchInput = document.getElementById("adminSearchInput") as HTMLInputElement;
    searchInput?.addEventListener("input", () => {
        handleSearch(searchInput.value);
    });

    // CSV Export button
    document.getElementById("exportCsvBtn")?.addEventListener("click", exportToCsv);

    // Member profile "View" buttons (delegated — rows are re-rendered on search/tab switch)
    document.getElementById("table-body")?.addEventListener("click", (e) => {
        const btn = (e.target as HTMLElement).closest(".admin-view-btn") as HTMLElement | null;
        if (!btn) return;
        const memberId = btn.getAttribute("data-member-id");
        if (memberId) openMemberProfileModal(memberId);
    });

    document.getElementById("closeMemberProfileBtn")?.addEventListener("click", () => {
        document.getElementById("memberProfileModal")?.classList.remove("active");
    });

    document.getElementById("memberProfileModal")?.addEventListener("click", (e) => {
        if (e.target === document.getElementById("memberProfileModal")) {
            document.getElementById("memberProfileModal")?.classList.remove("active");
        }
    });

    // Schedule Event modal
    const eventModal = document.getElementById("addEventModal");
    document.getElementById("scheduleEventBtn")?.addEventListener("click", () => {
        eventModal?.classList.add("active");
    });
    document.getElementById("closeAddEventBtn")?.addEventListener("click", () => {
        eventModal?.classList.remove("active");
    });
    eventModal?.addEventListener("click", (e) => {
        if (e.target === eventModal) eventModal.classList.remove("active");
    });

    document.getElementById("addEventForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = (document.getElementById("eventTitle") as HTMLInputElement).value;
        const type = (document.getElementById("eventType") as HTMLSelectElement).value;
        const date = (document.getElementById("eventDate") as HTMLInputElement).value;
        const preacher = (document.getElementById("eventPreacher") as HTMLInputElement).value;
        const leader = (document.getElementById("eventWorshipLeader") as HTMLInputElement).value;
        const guestPreacher = (document.getElementById("eventGuestPreacher") as HTMLInputElement).value;
        const guestTestimony = (document.getElementById("eventGuestTestimony") as HTMLInputElement).value;
        const communion = (document.getElementById("eventCommunion") as HTMLInputElement).checked;
        const desc = (document.getElementById("eventDescription") as HTMLTextAreaElement).value;

        const payload = {
            title,
            description: desc || null,
            event_type: type,
            event_date: date,
            worship_leader: leader || null,
            preacher: preacher || null,
            guest_preacher: guestPreacher || null,
            guest_testimony: guestTestimony || null,
            communion
        };

        try {
            await postAdminData("/events", payload);
            eventModal?.classList.remove("active");
            (document.getElementById("addEventForm") as HTMLFormElement | null)?.reset();
            await loadEvents();
        } catch (err: any) {
            alert("Failed to create event: " + err.message);
        }
    });

    if ((window as any).lucide) {
        (window as any).lucide.createIcons();
    }
}

function initThemeToggles() {
    const loginToggle = document.getElementById("theme-toggle");
    const sidebarToggle = document.getElementById("theme-toggle-sidebar");
    
    const toggleFunc = () => {
        const isDark = document.documentElement.classList.toggle("dark");
        localStorage.setItem("nlf_theme", isDark ? "dark" : "light");
    };

    loginToggle?.addEventListener("click", toggleFunc);
    sidebarToggle?.addEventListener("click", toggleFunc);
}

document.getElementById("adminLoginForm")?.addEventListener("submit", adminLogin);
initDashboard();
initThemeToggles();
