const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

const getAdminToken = () => localStorage.getItem("nlf_admin_token");

let currentTab: "members" | "rsvps" | "prayers" = "members";
let cachedMembers: any[] = [];
let cachedRsvps: any[] = [];
let cachedPrayers: any[] = [];

async function adminLogin(e: Event) {
    e.preventDefault();
    const email = (document.getElementById("adminEmail") as HTMLInputElement).value;
    const password = (document.getElementById("adminPassword") as HTMLInputElement).value;
    const errDiv = document.getElementById("loginErrMsg");
    
    if (errDiv) {
        errDiv.style.display = "none";
        errDiv.textContent = "";
    }

    try {
        const res = await fetch(`${API_URL}/auth/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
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

async function fetchAdminData(endpoint: string) {
    const res = await fetch(`${API_URL}${endpoint}`, {
        headers: { "Authorization": `Bearer ${getAdminToken()}` }
    });
    if (res.status === 401) {
        localStorage.removeItem("nlf_admin_token");
        window.location.reload();
    }
    if (!res.ok) throw new Error("Failed to fetch data");
    return await res.json();
}

async function loadStats() {
    try {
        const stats = await fetchAdminData("/admin/stats");
        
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
                list.innerHTML = celebrations.map((c: any) => `
                    <span class="celebration-pill" style="display:inline-block;background:rgba(217,119,6,0.15);padding:4px 10px;border-radius:20px;font-size:12.5px;margin-right:6px;">
                        ${c.type === "birthday" ? "🎂" : "💍"} <strong>${c.name}</strong> (${c.type})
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

function renderMembersTable(members: any[]) {
    const head = document.getElementById("table-head")!;
    const body = document.getElementById("table-body")!;
    const rowCount = document.getElementById("rowCount");
    
    head.innerHTML = `
        <th>Name</th>
        <th>Email</th>
        <th>Contact</th>
        <th>Occupation</th>
        <th>Married</th>
        <th>Children</th>
        <th>Registered On</th>
    `;

    if (members.length === 0) {
        body.innerHTML = "<tr><td colspan='7' style='text-align:center;padding:32px;color:var(--text-muted);'>No matching members found.</td></tr>";
        if (rowCount) rowCount.textContent = "Showing 0 members";
        return;
    }

    body.innerHTML = members.map((m: any) => {
        const marriedBadge = m.is_married 
            ? `<span style="background:rgba(16,185,129,0.15);color:var(--success);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;">Married</span>` 
            : `<span style="color:var(--text-muted);font-size:12px;">Single</span>`;
        
        const childrenCount = (m.children && Array.isArray(m.children)) ? m.children.length : 0;
        const contactInfo = m.whatsapp && m.whatsapp !== m.contact 
            ? `${m.contact} <br><small style="color:var(--text-muted);">WA: ${m.whatsapp}</small>` 
            : (m.contact || "—");

        return `
            <tr>
                <td><strong>${m.name}</strong> ${m.preferred_name ? `<br><small style="color:var(--text-muted);">(${m.preferred_name})</small>` : ""}</td>
                <td>${m.email || "—"}</td>
                <td>${contactInfo}</td>
                <td>${m.occupation || "<span style='color:var(--text-subtle);'>—</span>"}</td>
                <td>${marriedBadge}</td>
                <td>${childrenCount > 0 ? `<span style="font-weight:600;">${childrenCount}</span>` : "0"}</td>
                <td>${m.created_at ? new Date(m.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
            </tr>
        `;
    }).join("");

    if (rowCount) rowCount.textContent = `Showing ${members.length} member${members.length === 1 ? "" : "s"}`;
}

async function loadMembers() {
    currentTab = "members";
    document.getElementById("page-title")!.textContent = "Registered Members";
    const body = document.getElementById("table-body")!;
    body.innerHTML = "<tr><td colspan='7' style='text-align:center;padding:32px;'>Loading members...</td></tr>";
    
    try {
        cachedMembers = await fetchAdminData("/admin/members");
        renderMembersTable(cachedMembers);
    } catch (err) {
        body.innerHTML = "<tr><td colspan='7' style='text-align:center;padding:32px;color:var(--danger);'>Error loading members</td></tr>";
    }
}

function renderRsvpsTable(rsvps: any[]) {
    const head = document.getElementById("table-head")!;
    const body = document.getElementById("table-body")!;
    const rowCount = document.getElementById("rowCount");
    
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

    body.innerHTML = rsvps.map((r: any) => {
        const guestCount = (r.guest_1 ? 1 : 0) + (r.guest_2 ? 1 : 0) + (r.guest_3 ? 1 : 0) + (r.guest_4 ? 1 : 0);
        const childCount = (r.child_1 ? 1 : 0) + (r.child_2 ? 1 : 0) + (r.child_3 ? 1 : 0);

        return `
            <tr>
                <td><strong>${r.member_name}</strong></td>
                <td>${r.contact || "—"}</td>
                <td>${r.person ? "✓" : "—"}</td>
                <td>${r.spouse ? "✓" : "—"}</td>
                <td>${childCount > 0 ? childCount : "—"}</td>
                <td>${guestCount > 0 ? guestCount : "—"}</td>
                <td><strong>${r.guest_family_count || 0}</strong></td>
                <td>${r.rsvp_date ? new Date(r.rsvp_date).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
            </tr>
        `;
    }).join("");

    if (rowCount) rowCount.textContent = `Showing ${rsvps.length} RSVP submission${rsvps.length === 1 ? "" : "s"}`;
}

async function loadRsvps() {
    currentTab = "rsvps";
    document.getElementById("page-title")!.textContent = "Fellowship Lunch RSVPs";
    const body = document.getElementById("table-body")!;
    body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;'>Loading RSVPs...</td></tr>";
    
    try {
        cachedRsvps = await fetchAdminData("/admin/rsvps");
        renderRsvpsTable(cachedRsvps);
    } catch (err) {
        body.innerHTML = "<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--danger);'>Error loading RSVPs</td></tr>";
    }
}

function renderPrayersTable(prayers: any[]) {
    const head = document.getElementById("table-head")!;
    const body = document.getElementById("table-body")!;
    const rowCount = document.getElementById("rowCount");
    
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

    body.innerHTML = prayers.map((p: any) => `
        <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.contact || p.email || "—"}</td>
            <td><span style="background:var(--primary-light);color:var(--primary);padding:3px 8px;border-radius:4px;font-size:12px;font-weight:700;text-transform:capitalize;">${p.category || "General"}</span></td>
            <td style="max-width:340px;font-size:13px;line-height:1.5;">${p.request_text}</td>
            <td>${p.submitted_at ? new Date(p.submitted_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
        </tr>
    `).join("");

    if (rowCount) rowCount.textContent = `Showing ${prayers.length} prayer request${prayers.length === 1 ? "" : "s"}`;
}

async function loadPrayers() {
    currentTab = "prayers";
    document.getElementById("page-title")!.textContent = "Prayer Requests";
    const body = document.getElementById("table-body")!;
    body.innerHTML = "<tr><td colspan='5' style='text-align:center;padding:32px;'>Loading prayer requests...</td></tr>";
    
    try {
        cachedPrayers = await fetchAdminData("/admin/prayer-requests");
        renderPrayersTable(cachedPrayers);
    } catch (err) {
        body.innerHTML = "<tr><td colspan='5' style='text-align:center;padding:32px;color:var(--danger);'>Error loading prayer requests</td></tr>";
    }
}

function handleSearch(query: string) {
    const q = query.trim().toLowerCase();
    if (currentTab === "members") {
        if (!q) {
            renderMembersTable(cachedMembers);
            return;
        }
        const filtered = cachedMembers.filter(m => 
            (m.name && m.name.toLowerCase().includes(q)) ||
            (m.email && m.email.toLowerCase().includes(q)) ||
            (m.contact && m.contact.includes(q)) ||
            (m.occupation && m.occupation.toLowerCase().includes(q))
        );
        renderMembersTable(filtered);
    } else if (currentTab === "rsvps") {
        if (!q) {
            renderRsvpsTable(cachedRsvps);
            return;
        }
        const filtered = cachedRsvps.filter(r => 
            (r.member_name && r.member_name.toLowerCase().includes(q)) ||
            (r.contact && r.contact.includes(q))
        );
        renderRsvpsTable(filtered);
    } else {
        if (!q) {
            renderPrayersTable(cachedPrayers);
            return;
        }
        const filtered = cachedPrayers.filter(p => 
            (p.name && p.name.toLowerCase().includes(q)) ||
            (p.request_text && p.request_text.toLowerCase().includes(q)) ||
            (p.category && p.category.toLowerCase().includes(q))
        );
        renderPrayersTable(filtered);
    }
}

function exportToCsv() {
    if (currentTab === "members") {
        if (cachedMembers.length === 0) {
            alert("No member data to export.");
            return;
        }
        const headers = ["ID", "Name", "Preferred Name", "Email", "Contact", "WhatsApp", "DOB", "Gender", "Occupation", "Married", "Registered At"];
        const rows = cachedMembers.map(m => [
            `"${m.id || m._id || ""}"`,
            `"${m.name || ""}"`,
            `"${m.preferred_name || ""}"`,
            `"${m.email || ""}"`,
            `"${m.contact || ""}"`,
            `"${m.whatsapp || ""}"`,
            `"${m.dob ? new Date(m.dob).toISOString().split('T')[0] : ""}"`,
            `"${m.gender || ""}"`,
            `"${m.occupation || ""}"`,
            `"${m.is_married ? "Yes" : "No"}"`,
            `"${m.created_at ? new Date(m.created_at).toISOString() : ""}"`
        ]);
        downloadCsv("nlf_members.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
    } else if (currentTab === "rsvps") {
        if (cachedRsvps.length === 0) {
            alert("No RSVP data to export.");
            return;
        }
        const headers = ["Member Name", "Contact", "Self", "Spouse", "Child 1", "Child 2", "Child 3", "Guest 1", "Guest 2", "Guest 3", "Guest 4", "Family Count", "RSVP Date"];
        const rows = cachedRsvps.map(r => [
            `"${r.member_name || ""}"`,
            `"${r.contact || ""}"`,
            r.person ? "1" : "0",
            r.spouse ? "1" : "0",
            r.child_1 ? "1" : "0",
            r.child_2 ? "1" : "0",
            r.child_3 ? "1" : "0",
            r.guest_1 ? "1" : "0",
            r.guest_2 ? "1" : "0",
            r.guest_3 ? "1" : "0",
            r.guest_4 ? "1" : "0",
            r.guest_family_count || "0",
            `"${r.rsvp_date ? new Date(r.rsvp_date).toISOString() : ""}"`
        ]);
        downloadCsv("nlf_fellowship_rsvps.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
    } else {
        if (cachedPrayers.length === 0) {
            alert("No prayer request data to export.");
            return;
        }
        const headers = ["Name", "Contact", "Category", "Prayer Request", "Date"];
        const rows = cachedPrayers.map(p => [
            `"${p.name || ""}"`,
            `"${p.contact || p.email || ""}"`,
            `"${p.category || ""}"`,
            `"${(p.request_text || "").replace(/"/g, '""')}"`,
            `"${p.submitted_at || ""}"`
        ]);
        downloadCsv("nlf_prayer_requests.csv", [headers.join(","), ...rows.map(r => r.join(","))].join("\n"));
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
}

function initDashboard() {
    if (!getAdminToken()) {
        document.getElementById("login-view")!.style.display = "flex";
        document.getElementById("dashboard-view")!.style.display = "none";
        return;
    }
    
    document.getElementById("login-view")!.style.display = "none";
    document.getElementById("dashboard-view")!.style.display = "flex";
    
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

    // Search bar
    const searchInput = document.getElementById("adminSearchInput") as HTMLInputElement;
    searchInput?.addEventListener("input", () => {
        handleSearch(searchInput.value);
    });

    // CSV Export button
    document.getElementById("exportCsvBtn")?.addEventListener("click", exportToCsv);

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
