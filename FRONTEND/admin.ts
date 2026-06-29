const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

const getAdminToken = () => localStorage.getItem("nlf_admin_token");

async function adminLogin(e: Event) {
    e.preventDefault();
    const email = (document.getElementById("adminEmail") as HTMLInputElement).value;
    const password = (document.getElementById("adminPassword") as HTMLInputElement).value;
    
    try {
        const res = await fetch(`${API_URL}/auth/admin/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail);
        
        localStorage.setItem("nlf_admin_token", data.access_token);
        initDashboard();
    } catch (err: any) {
        alert("Login failed: " + err.message);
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

async function loadMembers() {
    document.getElementById("page-title")!.textContent = "Registered Members";
    const head = document.getElementById("table-head")!;
    const body = document.getElementById("table-body")!;
    head.innerHTML = "<th>ID</th><th>Name</th><th>Email</th><th>Contact</th><th>Married</th><th>Registered On</th>";
    body.innerHTML = "<tr><td colspan='6'>Loading...</td></tr>";
    
    try {
        const members = await fetchAdminData("/admin/members");
        if (members.length === 0) {
            body.innerHTML = "<tr><td colspan='6'>No members registered yet.</td></tr>";
            return;
        }
        body.innerHTML = members.map((m: any) => `
            <tr>
                <td>${m.id}</td>
                <td><strong>${m.name}</strong></td>
                <td>${m.email}</td>
                <td>${m.contact}</td>
                <td>${m.is_married ? "<span style='color: var(--success); font-weight: 600;'>Yes</span>" : "No"}</td>
                <td>${new Date(m.created_at).toLocaleDateString()}</td>
            </tr>
        `).join("");
    } catch (err) {
        body.innerHTML = "<tr><td colspan='6'>Error loading members</td></tr>";
    }
}

async function loadRsvps() {
    document.getElementById("page-title")!.textContent = "RSVP Tracker";
    const head = document.getElementById("table-head")!;
    const body = document.getElementById("table-body")!;
    head.innerHTML = "<th>Member Name</th><th>Contact</th><th>Guests</th><th>Family Count</th><th>RSVP Date</th>";
    body.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";
    
    try {
        const rsvps = await fetchAdminData("/admin/rsvps");
        if (rsvps.length === 0) {
            body.innerHTML = "<tr><td colspan='5'>No RSVPs found.</td></tr>";
            return;
        }
        body.innerHTML = rsvps.map((r: any) => `
            <tr>
                <td><strong>${r.member_name}</strong></td>
                <td>${r.contact}</td>
                <td>${(r.guest_1 ? 1 : 0) + (r.guest_2 ? 1 : 0) + (r.guest_3 ? 1 : 0) + (r.guest_4 ? 1 : 0)}</td>
                <td>${r.guest_family_count}</td>
                <td>${new Date(r.rsvp_date).toLocaleDateString()}</td>
            </tr>
        `).join("");
    } catch (err) {
        body.innerHTML = "<tr><td colspan='5'>Error loading RSVPs</td></tr>";
    }
}

function updateNav(activeId: string) {
    document.querySelectorAll(".admin-nav a").forEach(el => el.classList.remove("active"));
    document.getElementById(activeId)?.classList.add("active");
}

function initDashboard() {
    if (!getAdminToken()) {
        document.getElementById("login-view")!.style.display = "flex";
        document.getElementById("dashboard-view")!.style.display = "none";
        return;
    }
    
    document.getElementById("login-view")!.style.display = "none";
    document.getElementById("dashboard-view")!.style.display = "flex";
    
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
