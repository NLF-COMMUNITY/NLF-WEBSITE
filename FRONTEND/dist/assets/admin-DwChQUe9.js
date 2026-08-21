import"./style-B-dGqMRu.js";const w="https://nlf-website-backend.vercel.app/api",_=()=>localStorage.getItem("nlf_admin_token");let d="members",i=[],c=[],l=[];async function $(n){n.preventDefault();const o=document.getElementById("adminEmail").value,t=document.getElementById("adminPassword").value,a=document.getElementById("loginErrMsg");a&&(a.style.display="none",a.textContent="");try{const e=await fetch(`${w}/auth/admin/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:o,password:t})}),r=await e.json();if(!e.ok)throw new Error(r.detail||"Authentication failed");localStorage.setItem("nlf_admin_token",r.access_token),E()}catch(e){a?(a.style.display="block",a.textContent=e.message||"Invalid credentials."):alert("Login failed: "+e.message)}}async function u(n){const o=await fetch(`${w}${n}`,{headers:{Authorization:`Bearer ${_()}`}});if(o.status===401&&(localStorage.removeItem("nlf_admin_token"),window.location.reload()),!o.ok)throw new Error("Failed to fetch data");return await o.json()}async function I(){try{const n=await u("/admin/stats"),o=document.getElementById("stat-members"),t=document.getElementById("stat-rsvps"),a=document.getElementById("stat-events"),e=document.getElementById("stat-celebrations");o&&(o.textContent=String(n.total_members??0)),t&&(t.textContent=String(n.total_rsvps??0)),a&&(a.textContent=String(n.upcoming_events??0));const r=n.todays_celebrations||[];e&&(e.textContent=String(r.length));const s=document.getElementById("celebrationsBanner"),m=document.getElementById("celebrationsList");s&&m&&(r.length>0?(s.style.display="block",m.innerHTML=r.map(g=>`
                    <span class="celebration-pill" style="display:inline-block;background:rgba(217,119,6,0.15);padding:4px 10px;border-radius:20px;font-size:12.5px;margin-right:6px;">
                        ${g.type==="birthday"?"🎂":"💍"} <strong>${g.name}</strong> (${g.type})
                    </span>
                `).join("")):s.style.display="none")}catch(n){console.error("Could not load stats",n)}}function y(n){const o=document.getElementById("table-head"),t=document.getElementById("table-body"),a=document.getElementById("rowCount");if(o.innerHTML=`
        <th>Name</th>
        <th>Email</th>
        <th>Contact</th>
        <th>Occupation</th>
        <th>Married</th>
        <th>Children</th>
        <th>Registered On</th>
    `,n.length===0){t.innerHTML="<tr><td colspan='7' style='text-align:center;padding:32px;color:var(--text-muted);'>No matching members found.</td></tr>",a&&(a.textContent="Showing 0 members");return}t.innerHTML=n.map(e=>{const r=e.is_married?'<span style="background:rgba(16,185,129,0.15);color:var(--success);padding:3px 8px;border-radius:6px;font-size:12px;font-weight:700;">Married</span>':'<span style="color:var(--text-muted);font-size:12px;">Single</span>',s=e.children&&Array.isArray(e.children)?e.children.length:0,m=e.whatsapp&&e.whatsapp!==e.contact?`${e.contact} <br><small style="color:var(--text-muted);">WA: ${e.whatsapp}</small>`:e.contact||"—";return`
            <tr>
                <td><strong>${e.name}</strong> ${e.preferred_name?`<br><small style="color:var(--text-muted);">(${e.preferred_name})</small>`:""}</td>
                <td>${e.email||"—"}</td>
                <td>${m}</td>
                <td>${e.occupation||"<span style='color:var(--text-subtle);'>—</span>"}</td>
                <td>${r}</td>
                <td>${s>0?`<span style="font-weight:600;">${s}</span>`:"0"}</td>
                <td>${e.created_at?new Date(e.created_at).toLocaleDateString("en-IN",{month:"short",day:"numeric",year:"numeric"}):"—"}</td>
            </tr>
        `}).join(""),a&&(a.textContent=`Showing ${n.length} member${n.length===1?"":"s"}`)}async function v(){d="members",document.getElementById("page-title").textContent="Registered Members";const n=document.getElementById("table-body");n.innerHTML="<tr><td colspan='7' style='text-align:center;padding:32px;'>Loading members...</td></tr>";try{i=await u("/admin/members"),y(i)}catch{n.innerHTML="<tr><td colspan='7' style='text-align:center;padding:32px;color:var(--danger);'>Error loading members</td></tr>"}}function f(n){const o=document.getElementById("table-head"),t=document.getElementById("table-body"),a=document.getElementById("rowCount");if(o.innerHTML=`
        <th>Member Name</th>
        <th>Contact</th>
        <th>Self</th>
        <th>Spouse</th>
        <th>Children</th>
        <th>Guests</th>
        <th>Family Headcount</th>
        <th>RSVP Date</th>
    `,n.length===0){t.innerHTML="<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--text-muted);'>No matching RSVPs found.</td></tr>",a&&(a.textContent="Showing 0 RSVPs");return}t.innerHTML=n.map(e=>{const r=(e.guest_1?1:0)+(e.guest_2?1:0)+(e.guest_3?1:0)+(e.guest_4?1:0),s=(e.child_1?1:0)+(e.child_2?1:0)+(e.child_3?1:0);return`
            <tr>
                <td><strong>${e.member_name}</strong></td>
                <td>${e.contact||"—"}</td>
                <td>${e.person?"✓":"—"}</td>
                <td>${e.spouse?"✓":"—"}</td>
                <td>${s>0?s:"—"}</td>
                <td>${r>0?r:"—"}</td>
                <td><strong>${e.guest_family_count||0}</strong></td>
                <td>${e.rsvp_date?new Date(e.rsvp_date).toLocaleDateString("en-IN",{month:"short",day:"numeric",year:"numeric"}):"—"}</td>
            </tr>
        `}).join(""),a&&(a.textContent=`Showing ${n.length} RSVP submission${n.length===1?"":"s"}`)}async function C(){d="rsvps",document.getElementById("page-title").textContent="Fellowship Lunch RSVPs";const n=document.getElementById("table-body");n.innerHTML="<tr><td colspan='8' style='text-align:center;padding:32px;'>Loading RSVPs...</td></tr>";try{c=await u("/admin/rsvps"),f(c)}catch{n.innerHTML="<tr><td colspan='8' style='text-align:center;padding:32px;color:var(--danger);'>Error loading RSVPs</td></tr>"}}function b(n){const o=document.getElementById("table-head"),t=document.getElementById("table-body"),a=document.getElementById("rowCount");if(o.innerHTML=`
        <th>Name</th>
        <th>Contact</th>
        <th>Category</th>
        <th>Prayer Request</th>
        <th>Submitted Date</th>
    `,n.length===0){t.innerHTML="<tr><td colspan='5' style='text-align:center;padding:32px;color:var(--text-muted);'>No prayer requests submitted.</td></tr>",a&&(a.textContent="Showing 0 prayer requests");return}t.innerHTML=n.map(e=>`
        <tr>
            <td><strong>${e.name}</strong></td>
            <td>${e.contact||e.email||"—"}</td>
            <td><span style="background:var(--primary-light);color:var(--primary);padding:3px 8px;border-radius:4px;font-size:12px;font-weight:700;text-transform:capitalize;">${e.category||"General"}</span></td>
            <td style="max-width:340px;font-size:13px;line-height:1.5;">${e.request_text}</td>
            <td>${e.submitted_at?new Date(e.submitted_at).toLocaleDateString("en-IN",{month:"short",day:"numeric",year:"numeric"}):"—"}</td>
        </tr>
    `).join(""),a&&(a.textContent=`Showing ${n.length} prayer request${n.length===1?"":"s"}`)}async function L(){d="prayers",document.getElementById("page-title").textContent="Prayer Requests";const n=document.getElementById("table-body");n.innerHTML="<tr><td colspan='5' style='text-align:center;padding:32px;'>Loading prayer requests...</td></tr>";try{l=await u("/admin/prayer-requests"),b(l)}catch{n.innerHTML="<tr><td colspan='5' style='text-align:center;padding:32px;color:var(--danger);'>Error loading prayer requests</td></tr>"}}function S(n){const o=n.trim().toLowerCase();if(d==="members"){if(!o){y(i);return}const t=i.filter(a=>a.name&&a.name.toLowerCase().includes(o)||a.email&&a.email.toLowerCase().includes(o)||a.contact&&a.contact.includes(o)||a.occupation&&a.occupation.toLowerCase().includes(o));y(t)}else if(d==="rsvps"){if(!o){f(c);return}const t=c.filter(a=>a.member_name&&a.member_name.toLowerCase().includes(o)||a.contact&&a.contact.includes(o));f(t)}else{if(!o){b(l);return}const t=l.filter(a=>a.name&&a.name.toLowerCase().includes(o)||a.request_text&&a.request_text.toLowerCase().includes(o)||a.category&&a.category.toLowerCase().includes(o));b(t)}}function B(){if(d==="members"){if(i.length===0){alert("No member data to export.");return}const n=["ID","Name","Preferred Name","Email","Contact","WhatsApp","DOB","Gender","Occupation","Married","Registered At"],o=i.map(t=>[`"${t.id||t._id||""}"`,`"${t.name||""}"`,`"${t.preferred_name||""}"`,`"${t.email||""}"`,`"${t.contact||""}"`,`"${t.whatsapp||""}"`,`"${t.dob?new Date(t.dob).toISOString().split("T")[0]:""}"`,`"${t.gender||""}"`,`"${t.occupation||""}"`,`"${t.is_married?"Yes":"No"}"`,`"${t.created_at?new Date(t.created_at).toISOString():""}"`]);h("nlf_members.csv",[n.join(","),...o.map(t=>t.join(","))].join(`
`))}else if(d==="rsvps"){if(c.length===0){alert("No RSVP data to export.");return}const n=["Member Name","Contact","Self","Spouse","Child 1","Child 2","Child 3","Guest 1","Guest 2","Guest 3","Guest 4","Family Count","RSVP Date"],o=c.map(t=>[`"${t.member_name||""}"`,`"${t.contact||""}"`,t.person?"1":"0",t.spouse?"1":"0",t.child_1?"1":"0",t.child_2?"1":"0",t.child_3?"1":"0",t.guest_1?"1":"0",t.guest_2?"1":"0",t.guest_3?"1":"0",t.guest_4?"1":"0",t.guest_family_count||"0",`"${t.rsvp_date?new Date(t.rsvp_date).toISOString():""}"`]);h("nlf_fellowship_rsvps.csv",[n.join(","),...o.map(t=>t.join(","))].join(`
`))}else{if(l.length===0){alert("No prayer request data to export.");return}const n=["Name","Contact","Category","Prayer Request","Date"],o=l.map(t=>[`"${t.name||""}"`,`"${t.contact||t.email||""}"`,`"${t.category||""}"`,`"${(t.request_text||"").replace(/"/g,'""')}"`,`"${t.submitted_at||""}"`]);h("nlf_prayer_requests.csv",[n.join(","),...o.map(t=>t.join(","))].join(`
`))}}function h(n,o){const t=new Blob([o],{type:"text/csv;charset=utf-8;"}),a=URL.createObjectURL(t),e=document.createElement("a");e.setAttribute("href",a),e.setAttribute("download",n),document.body.appendChild(e),e.click(),document.body.removeChild(e)}function p(n){var t;document.querySelectorAll(".admin-nav a").forEach(a=>a.classList.remove("active")),(t=document.getElementById(n))==null||t.classList.add("active");const o=document.getElementById("adminSearchInput");o&&(o.value="")}function E(){var o,t,a,e;if(!_()){document.getElementById("login-view").style.display="flex",document.getElementById("dashboard-view").style.display="none";return}document.getElementById("login-view").style.display="none",document.getElementById("dashboard-view").style.display="flex",I(),v(),(o=document.getElementById("nav-members"))==null||o.addEventListener("click",r=>{r.preventDefault(),p("nav-members"),v()}),(t=document.getElementById("nav-rsvps"))==null||t.addEventListener("click",r=>{r.preventDefault(),p("nav-rsvps"),C()}),(a=document.getElementById("nav-prayers"))==null||a.addEventListener("click",r=>{r.preventDefault(),p("nav-prayers"),L()});const n=document.getElementById("adminSearchInput");n==null||n.addEventListener("input",()=>{S(n.value)}),(e=document.getElementById("exportCsvBtn"))==null||e.addEventListener("click",B),window.lucide&&window.lucide.createIcons()}function M(){const n=document.getElementById("theme-toggle"),o=document.getElementById("theme-toggle-sidebar"),t=()=>{const a=document.documentElement.classList.toggle("dark");localStorage.setItem("nlf_theme",a?"dark":"light")};n==null||n.addEventListener("click",t),o==null||o.addEventListener("click",t)}var x;(x=document.getElementById("adminLoginForm"))==null||x.addEventListener("submit",$);E();M();
