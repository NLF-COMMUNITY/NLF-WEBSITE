const C={API_URL:"https://nlf-website-backend.vercel.app/api",TIMEOUT:12e3},h={getToken:()=>localStorage.getItem("nlf_token"),getUser:()=>{try{return JSON.parse(localStorage.getItem("nlf_user")||"null")}catch{return null}},saveSession:(a,e)=>{localStorage.setItem("nlf_token",a),localStorage.setItem("nlf_user",JSON.stringify(e))},logout:()=>{localStorage.removeItem("nlf_token"),localStorage.removeItem("nlf_user"),window.location.reload()}},_={async get(a){const e=new AbortController,t=setTimeout(()=>e.abort(),C.TIMEOUT);try{const s=await fetch(`${C.API_URL}${a}`,{signal:e.signal,headers:{Accept:"application/json",...h.getToken()?{Authorization:`Bearer ${h.getToken()}`}:{}}});if(s.status===401&&!a.includes("/events")&&!a.includes("/rsvp")&&h.logout(),!s.ok){const n=await s.json().catch(()=>({}));throw new Error(n.detail||"Network response was not ok")}return await s.json()}finally{clearTimeout(t)}},async post(a,e){const t=new AbortController,s=setTimeout(()=>t.abort(),C.TIMEOUT);try{const n=await fetch(`${C.API_URL}${a}`,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...h.getToken()?{Authorization:`Bearer ${h.getToken()}`}:{}},body:JSON.stringify(e),signal:t.signal});n.status===401&&!a.startsWith("/auth/login")&&h.logout();const i=await n.json();if(!n.ok)throw new Error(i.detail||"Server error occurred");return i}finally{clearTimeout(s)}}};function k(a,e,t="Submit"){const s=document.getElementById(a);s&&(s.disabled=e,s.innerHTML=e?'<span class="loader-spinner"></span> Processing...':t)}function T(a){if(!a)return 0;const e=new Date,t=new Date(a);let s=e.getFullYear()-t.getFullYear();const n=e.getMonth()-t.getMonth();return(n<0||n===0&&e.getDate()<t.getDate())&&s--,s>=0?s:0}function D(a,e){const t=document.getElementById("successModal"),s=document.getElementById("modalTitle"),n=document.getElementById("modalMessage");t&&s&&n?(s.textContent=a,n.textContent=e,t.classList.add("active")):alert(`${a}: ${e}`)}var J;(J=document.getElementById("modalCloseBtn"))==null||J.addEventListener("click",()=>{var a;(a=document.getElementById("successModal"))==null||a.classList.remove("active")});function M(a,e,t=1500){let s=0;const n=e/(t/16),i=setInterval(()=>{s+=n,s>=e?(a.textContent=`${e}+`,clearInterval(i)):a.textContent=`${Math.floor(s)}+`},16)}async function oe(){const a=document.getElementById("upcomingEventsWidget"),e=document.getElementById("rsvpHeadcount"),t=document.getElementById("rsvpBreakdownWidget"),s=document.getElementById("counterMembers"),n=document.getElementById("counterServices"),i=document.getElementById("counterFellowship");if(s&&M(s,250),n&&M(n,3),i&&M(i,100),a)try{const l=await _.get("/events"),p=new Date().toISOString().split("T")[0],r=l.filter(o=>o.event_date>=p&&o.event_type!=="birthday"&&o.event_type!=="anniversary").sort((o,c)=>o.event_date.localeCompare(c.event_date)).slice(0,3);r.length===0?a.innerHTML='<p class="text-center" style="color:var(--text-muted);padding:20px;">No upcoming services scheduled for this month.</p>':a.innerHTML=r.map(o=>`
                    <div class="feature-card" style="display:flex;align-items:center;gap:18px;padding:18px 24px;margin-bottom:14px;">
                        <div style="background:var(--primary-light);color:var(--primary);font-weight:800;font-size:14px;padding:8px 14px;border-radius:var(--radius-sm);text-align:center;min-width:68px;">${new Date(o.event_date).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</div>
                        <div style="flex:1;">
                            <strong style="font-size:16px;color:var(--text-main);display:block;margin-bottom:2px;">${o.title}</strong>
                            ${o.preacher?`<span style="font-size:13px;color:var(--text-muted);margin-right:12px;">🎙 Preacher: <strong>${o.preacher}</strong></span>`:""}
                            ${o.worship_leader?`<span style="font-size:13px;color:var(--text-muted);">🎵 Worship: <strong>${o.worship_leader}</strong></span>`:""}
                        </div>
                    </div>
                `).join("")}catch{a.innerHTML='<p style="color:var(--danger);text-align:center;">Failed to load schedule.</p>'}if(e)try{const l=await _.get("/rsvp");e.textContent=l.total_headcount||"0",t&&(t.innerHTML=`
                    <div class="rsvp-breakdown-row">
                        <span>Members: <strong>${l.breakdown.members}</strong></span>
                        <span>Spouses: <strong>${l.breakdown.spouses}</strong></span>
                        <span>Children: <strong>${l.breakdown.children}</strong></span>
                        <span>Guests: <strong>${l.breakdown.guests}</strong></span>
                    </div>
                `)}catch{e.textContent="0"}document.querySelectorAll(".faq-question").forEach(l=>{l.addEventListener("click",()=>{const p=l.parentElement,r=p==null?void 0:p.classList.contains("active");document.querySelectorAll(".faq-item").forEach(o=>o.classList.remove("active")),!r&&p&&p.classList.add("active")})})}async function de(){var t,s;const a=h.getUser(),e=document.getElementById("profileDetailsContainer");if(e){if(!a){e.innerHTML=`
            <div class="card-box" style="max-width:520px;margin:30px auto;text-align:center;padding:44px 32px;">
                <div style="width:68px;height:68px;border-radius:50%;background:var(--primary-light);color:var(--primary);display:flex;align-items:center;justify-content:center;margin:0 auto 18px;font-size:28px;">
                    <i data-lucide="shield-lock" style="width:32px;height:32px;"></i>
                </div>
                <h2 style="font-size:24px;font-weight:800;margin-bottom:8px;">Member Profile Access</h2>
                <p style="font-size:14px;color:var(--text-muted);margin-bottom:28px;line-height:1.6;">
                    Please sign in using your registered 10-digit mobile number and password to view your digital member ID card, family records, and fellowship attendance.
                </p>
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
        `,window.lucide&&window.lucide.createIcons();return}e.innerHTML=`
        <div style="text-align:center;padding:50px;">
            <div class="loader-spinner" style="margin:0 auto 16px;"></div>
            <p style="font-weight:600;color:var(--text-muted);">Loading member profile & credentials...</p>
        </div>
    `;try{const n=await _.get(`/auth/me?email=${encodeURIComponent(a.email)}`),i=n.dob?T(n.dob):null,l=n.dob?new Date(n.dob).toLocaleDateString("en-IN",{month:"long",day:"numeric",year:"numeric"}):"—",p=!!n.is_married,r=n.spouse||null,o=n.children||[],c=n.spiritual_details||{},y=n.ministry_interests||{},w=n._id?`NLF-2026-${String(n._id).slice(-4).toUpperCase()}`:"NLF-2026-CH01",u=[];y.worship_team&&u.push("Worship & Music"),y.youth_ministry&&u.push("Youth Ministry"),y.childrens_ministry&&u.push("Children's Ministry"),y.outreach_programs&&u.push("Outreach & Missions"),y.hospitality_service&&u.push("Hospitality & Care"),y.preaching_teaching&&u.push("Teaching & Discipleship"),e.innerHTML=`
            <!-- Top Controls Bar -->
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;flex-wrap:wrap;gap:14px;">
                <div>
                    <h2 style="font-size:26px;font-weight:800;letter-spacing:-0.02em;">Member Dashboard</h2>
                    <p style="font-size:14px;color:var(--text-muted);">Official New Life Fellowship Chennai Membership Profile</p>
                </div>
                <div style="display:flex;gap:10px;align-items:center;">
                    <button type="button" id="printMemberCardBtn" class="secondary-btn">
                        <i data-lucide="printer" style="width:15px;height:15px;"></i>
                        <span>Print / Save ID Card</span>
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
                            ${(n.name||"M").charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h3 style="font-size:24px;font-weight:800;color:#ffffff;line-height:1.2;">${n.name||"Member Name"}</h3>
                            ${n.preferred_name?`<div style="font-size:14px;color:rgba(255,255,255,0.8);font-weight:600;">"${n.preferred_name}"</div>`:""}
                            <div style="font-size:13px;color:rgba(255,255,255,0.75);margin-top:4px;">ID: <strong>${w}</strong></div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div class="member-id-barcode"></div>
                        <div style="font-size:10.5px;letter-spacing:0.1em;opacity:0.75;margin-top:6px;font-family:monospace;">${w}</div>
                    </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.14);padding-top:16px;font-size:12.5px;color:rgba(255,255,255,0.85);flex-wrap:wrap;gap:10px;">
                    <div>📅 Member Since: <strong>${n.created_at?new Date(n.created_at).toLocaleDateString("en-IN",{month:"short",year:"numeric"}):"2026"}</strong></div>
                    <div>⛪ Status: <strong>Communicant Family</strong></div>
                    <div>📍 Area: <strong>${n.address_area_1||"Chennai"}</strong></div>
                </div>
            </div>

            <!-- 4-KPI Stats Overview -->
            <div class="profile-kpi-grid">
                <div class="profile-kpi-card">
                    <div class="profile-kpi-lbl">Membership Status</div>
                    <div class="profile-kpi-val" style="color:var(--success);">Active</div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-lbl">Water Baptism</div>
                    <div class="profile-kpi-val" style="font-size:18px;">${c.baptized?"💧 Baptized":"⏳ Pending"}</div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-lbl">Marital / Family</div>
                    <div class="profile-kpi-val" style="font-size:18px;">${p?`💍 Married (${o.length} kids)`:"🧍 Single"}</div>
                </div>
                <div class="profile-kpi-card">
                    <div class="profile-kpi-lbl">Fellowship Lunch RSVP</div>
                    <div class="profile-kpi-val" style="font-size:18px;color:var(--accent);">
                        <a href="#" onclick="switchTab('rsvp')" style="color:inherit;text-decoration:none;font-size:16px;">Manage →</a>
                    </div>
                </div>
            </div>

            <!-- Personal & Contact Information Card -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;border-bottom:1px solid var(--border-light);padding-bottom:12px;">
                    <h3 style="font-size:18px;font-weight:800;color:var(--primary);margin:0;">Personal & Contact Profile</h3>
                    <span style="font-size:12px;font-weight:700;color:var(--text-subtle);">CONFIDENTIAL & SECURE</span>
                </div>
                <div class="profile-details-grid">
                    <div class="profile-detail-card"><label>Full Name</label><p>${n.name||"—"}</p></div>
                    <div class="profile-detail-card"><label>Preferred Name</label><p>${n.preferred_name||"—"}</p></div>
                    <div class="profile-detail-card"><label>Date of Birth / Age</label><p>${l} ${i?`(${i} yrs old)`:""}</p></div>
                    <div class="profile-detail-card"><label>Gender</label><p>${n.gender||"—"}</p></div>
                    <div class="profile-detail-card"><label>Primary Mobile</label><p>${n.contact||"—"}</p></div>
                    <div class="profile-detail-card"><label>WhatsApp Contact</label><p>${n.whatsapp||n.contact||"—"}</p></div>
                    <div class="profile-detail-card"><label>Email Address</label><p>${n.email||"—"}</p></div>
                    <div class="profile-detail-card"><label>Profession / Occupation</label><p>${n.occupation||"—"}</p></div>
                    <div class="profile-detail-card"><label>Emergency Contact</label><p>${n.emergency_name?`${n.emergency_name} (${n.emergency_phone||"—"})`:"—"}</p></div>
                    <div class="profile-detail-card" style="grid-column: 1 / -1;"><label>Consolidated Residential Address</label><p style="white-space:pre-line;font-size:13.5px;">${n.address||"—"}</p></div>
                </div>
            </div>

            <!-- Spiritual Background & Testimony Card -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div style="margin-bottom:18px;border-bottom:1px solid var(--border-light);padding-bottom:12px;">
                    <h3 style="font-size:18px;font-weight:800;color:var(--primary);margin:0;">Spiritual Journey & Faith</h3>
                </div>
                <div class="profile-details-grid">
                    <div class="profile-detail-card"><label>Accepted Jesus Christ as Savior</label><p>${c.accepted_jesus?"✓ Confirmed Believer":"No"}</p></div>
                    <div class="profile-detail-card"><label>Year & Place of Salvation</label><p>${c.salvation_year||"—"} ${c.salvation_place?`• ${c.salvation_place}`:""}</p></div>
                    <div class="profile-detail-card"><label>Believer's Water Baptism</label><p>${c.baptized?"✓ Immersion Baptism Taken":"Not Yet Baptized"}</p></div>
                    <div class="profile-detail-card"><label>Baptism Date, Church & Pastor</label><p>${c.baptism_date?new Date(c.baptism_date).toLocaleDateString("en-IN",{month:"short",day:"numeric",year:"numeric"}):"—"} ${c.baptism_church?`• ${c.baptism_church}`:""} ${c.baptism_pastor?`(${c.baptism_pastor})`:""}</p></div>
                    ${c.faith_journey?`<div class="profile-detail-card" style="grid-column:1 / -1;"><label>Testimony / Faith Journey</label><p style="font-size:13.5px;line-height:1.6;">${c.faith_journey}</p></div>`:""}
                </div>
            </div>

            <!-- Family & Household Card -->
            ${p||o.length>0?`
                <div class="card-box mb-4" style="max-width:100%;">
                    <div style="margin-bottom:18px;border-bottom:1px solid var(--border-light);padding-bottom:12px;">
                        <h3 style="font-size:18px;font-weight:800;color:var(--primary);margin:0;">Family & Household Directory</h3>
                    </div>
                    ${p&&r?`
                        <div class="spiritual-box mb-3">
                            <h4 style="color:var(--primary);font-size:14.5px;margin-bottom:10px;">💍 Spouse Details</h4>
                            <div class="profile-details-grid" style="margin-bottom:0;">
                                <div class="profile-detail-card"><label>Spouse Name</label><p>${r.name||"—"}</p></div>
                                <div class="profile-detail-card"><label>Spouse Birthday</label><p>${r.dob?new Date(r.dob).toLocaleDateString("en-IN",{month:"short",day:"numeric"}):"—"}</p></div>
                                <div class="profile-detail-card"><label>Wedding Anniversary</label><p>${r.anniversary?new Date(r.anniversary).toLocaleDateString("en-IN",{month:"short",day:"numeric",year:"numeric"}):"—"}</p></div>
                                <div class="profile-detail-card"><label>Spouse Profession</label><p>${r.profession||r.profession_other||"—"}</p></div>
                            </div>
                        </div>
                    `:""}

                    ${o.length>0?`
                        <div class="spiritual-box">
                            <h4 style="color:var(--primary);font-size:14.5px;margin-bottom:10px;">👶 Children (${o.length})</h4>
                            <div class="profile-details-grid" style="margin-bottom:0;">
                                ${o.map((d,m)=>`
                                    <div class="profile-detail-card">
                                        <label>Child ${m+1}</label>
                                        <p><strong>${d.name}</strong> (${d.gender||"Child"}${d.dob?`, Age ${T(d.dob)}`:""}) ${d.status?`• <small style="color:var(--text-muted);">${d.status}</small>`:""}</p>
                                    </div>
                                `).join("")}
                            </div>
                        </div>
                    `:""}
                </div>
            `:""}

            <!-- Enrolled Ministry Teams -->
            <div class="card-box mb-4" style="max-width:100%;">
                <div style="margin-bottom:14px;border-bottom:1px solid var(--border-light);padding-bottom:12px;">
                    <h3 style="font-size:18px;font-weight:800;color:var(--primary);margin:0;">Ministry Gifts & Serving Teams</h3>
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                    ${u.length>0?u.map(d=>`
                            <span style="background:var(--primary-light);color:var(--primary);border:1px solid rgba(79,70,229,0.25);padding:8px 16px;border-radius:var(--radius-full);font-size:13.5px;font-weight:700;">
                                ✓ ${d}
                            </span>
                        `).join(""):"<p style='color:var(--text-muted);font-size:14px;'>No specific ministry team enrolled yet.</p>"}
                </div>
            </div>
        `,(t=document.getElementById("profileSignOutBtn"))==null||t.addEventListener("click",()=>{confirm("Are you sure you want to sign out?")&&h.logout()}),(s=document.getElementById("printMemberCardBtn"))==null||s.addEventListener("click",()=>{window.print()}),window.lucide&&window.lucide.createIcons()}catch{e.innerHTML=`
            <div class="card-box text-center" style="max-width:480px;margin:40px auto;padding:36px;">
                <p style="color:var(--danger);font-size:15px;margin-bottom:16px;">Failed to load member profile.</p>
            </div>
        `}}}function I(a){a==="profile"&&!h.getUser()&&(a="login"),a==="login"&&h.getUser()&&(a="profile"),document.querySelectorAll(".nav-link").forEach(s=>{s.classList.remove("active")});const e=document.getElementById(`tab-link-${a}`);e&&e.classList.add("active"),document.querySelectorAll(".portal-tab-content").forEach(s=>{s.style.display="none"});const t=document.getElementById(`tab-content-${a}`);t&&(t.style.display="block"),a==="calendar"&&ie(),a==="register"&&ce(),a==="profile"&&de(),window.lucide&&window.lucide.createIcons()}async function ce(){const a=h.getUser();if(a)try{const e=await _.get(`/auth/me?email=${encodeURIComponent(a.email)}`);if(e){const t=document.getElementById("name"),s=document.getElementById("email"),n=document.getElementById("contact"),i=document.getElementById("dob");t&&!t.value&&(t.value=e.name||""),s&&!s.value&&(s.value=e.email||""),n&&!n.value&&(n.value=e.contact||""),i&&!i.value&&e.dob&&(i.value=new Date(e.dob).toISOString().split("T")[0])}}catch(e){console.error("Could not prefill form",e)}}function pe(){var s;const a=["register","calendar","rsvp","profile","login"];a.forEach(n=>{const i=document.getElementById(`tab-link-${n}`);i==null||i.addEventListener("click",l=>{l.preventDefault(),I(n)})}),(s=document.getElementById("goToRegisterLink"))==null||s.addEventListener("click",n=>{n.preventDefault(),I("register")});const t=new URLSearchParams(window.location.search).get("tab");t&&a.includes(t)?I(t):h.getUser()?I("profile"):I("register")}let x=1;function L(a){x=a,document.querySelectorAll(".form-step").forEach(i=>{i.classList.remove("active")});const e=document.querySelector(`.form-step[data-step="${a}"]`);e&&e.classList.add("active"),document.querySelectorAll(".step-indicator").forEach(i=>{parseInt(i.getAttribute("data-step")||"0",10)<=a?i.classList.add("active"):i.classList.remove("active")});const t=document.getElementById("prevBtn"),s=document.getElementById("nextBtn"),n=document.getElementById("submitRegBtn");t&&(t.style.display=a===1?"none":"inline-flex"),s&&(s.style.display=a===6?"none":"inline-flex"),n&&(n.style.display=a===6?"inline-flex":"none"),window.scrollTo({top:120,behavior:"smooth"})}function me(a){const e=document.querySelector(`.form-step[data-step="${a}"]`);if(!e)return!0;const t=e.querySelectorAll("input[required], select[required], textarea[required]");let s=!0;return t.forEach(n=>{n.reportValidity()||(s=!1)}),s}function ue(){const a=document.getElementById("nextBtn"),e=document.getElementById("prevBtn");a==null||a.addEventListener("click",()=>{var d,m;if(me(x)){const g=(d=document.getElementById("mar_yes"))==null?void 0:d.checked;let v=x+1;x===1&&!g&&(v=3);const f=(m=document.getElementById("kids_yes"))==null?void 0:m.checked;x===2&&!f&&(v=4),x===1&&!g&&!f&&(v=4),L(v)}}),e==null||e.addEventListener("click",()=>{var v,f;const d=(v=document.getElementById("mar_yes"))==null?void 0:v.checked,m=(f=document.getElementById("kids_yes"))==null?void 0:f.checked;let g=x-1;x===4?m?g=3:d?g=2:g=1:x===3&&!d&&(g=1),L(g)});const t=["address_door_no","address_house_no","address_flat_name","address_street_1","address_street_2","address_area_1","address_area_2","address_pin"],s=()=>{var N,R,q,O,j,U,H,W;const d=((N=document.getElementById("address_door_no"))==null?void 0:N.value)||"",m=((R=document.getElementById("address_house_no"))==null?void 0:R.value)||"",g=((q=document.getElementById("address_flat_name"))==null?void 0:q.value)||"",v=((O=document.getElementById("address_street_1"))==null?void 0:O.value)||"",f=((j=document.getElementById("address_street_2"))==null?void 0:j.value)||"",E=((U=document.getElementById("address_area_1"))==null?void 0:U.value)||"",A=((H=document.getElementById("address_area_2"))==null?void 0:H.value)||"",le=((W=document.getElementById("address_pin"))==null?void 0:W.value)||"";let B=`Door No. ${d}; House No. ${m}`;g&&(B+=`, ${g}`),B+=`,
${v}`,f&&(B+=`, ${f}`),B+=`,
${E}`,A&&(B+=`, ${A}`),B+=`,
Chennai ${le}, Tamil Nadu.`;const F=document.getElementById("address");F&&(F.value=B)};t.forEach(d=>{var m;(m=document.getElementById(d))==null||m.addEventListener("input",s)});const n=()=>{var v;const d=(v=document.getElementById("mar_yes"))==null?void 0:v.checked,m=document.getElementById("spouseSection"),g=document.getElementById("reg_rsvp_spouse_lbl");m&&(m.style.display=d?"block":"none"),g&&(g.style.display=d?"block":"none")};document.querySelectorAll("input[name='married']").forEach(d=>{d.addEventListener("change",n)});const i=document.getElementById("wifeProfession");i==null||i.addEventListener("change",()=>{const d=document.getElementById("wifeProfessionOtherContainer");d&&(d.style.display=i.value==="other"?"block":"none")});const l=(d,m)=>{document.querySelectorAll(`input[name='${d}']`).forEach(g=>{g.addEventListener("change",v=>{const f=v.target.value,E=document.getElementById(m);E&&(E.style.display=f==="yes"?"grid":"none")})})};l("wifeAcceptedJesus","wifeSalvationContainer"),l("wifeBaptized","wifeBaptismContainer"),l("personalAccepted","personalSalvationContainer"),l("personalBaptized","personalBaptismContainer");const p=()=>{var g;const d=(g=document.getElementById("kids_yes"))==null?void 0:g.checked,m=document.getElementById("childrenSection");m&&(m.style.display=d?"block":"none")};document.querySelectorAll("input[name='kids']").forEach(d=>{d.addEventListener("change",p)});const r=document.getElementById("contact"),o=document.getElementById("phone_2"),c=document.getElementById("whatsapp"),y=document.getElementById("sameAsContact"),w=document.getElementById("emergency_phone"),u=d=>{const m=d.target;m.value=m.value.replace(/\D/g,"")};[r,o,c,w].forEach(d=>{d==null||d.addEventListener("input",u)}),y==null||y.addEventListener("change",()=>{y.checked&&r&&c?(c.value=r.value,c.readOnly=!0):c&&(c.value="",c.readOnly=!1)}),r==null||r.addEventListener("input",()=>{y!=null&&y.checked&&c&&(c.value=r.value)})}function ge(a,e){var n;const t=a.querySelector(".childBirthday"),s=a.querySelector(".childAgeDisplay");t==null||t.addEventListener("input",()=>{if(t.value){const i=T(t.value);s.textContent=` (Age: ${i} years)`}else s.textContent=""}),(n=a.querySelector(".removeChild"))==null||n.addEventListener("click",()=>{a.remove(),ae()})}function ae(){const a=document.querySelectorAll(".child-card").length;for(let e=1;e<=3;e++){const t=document.getElementById(`reg_rsvp_child${e}_lbl`);t&&(t.style.display=e<=a?"block":"none")}}var Y;(Y=document.getElementById("addChild"))==null||Y.addEventListener("click",()=>{const a=document.getElementById("childrenContainer");if(!a)return;const e=document.createElement("div");e.className="child-card spiritual-box mt-4",e.innerHTML=`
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
    `,a.appendChild(e),ge(e),ae()});var V;(V=document.getElementById("registrationForm"))==null||V.addEventListener("submit",async a=>{var l;a.preventDefault();const e=p=>{var r;return((r=document.getElementById(p))==null?void 0:r.value)||""},t=p=>{var r;return((r=document.getElementById(p))==null?void 0:r.checked)||!1},s=p=>{const r=document.querySelector(`input[name="${p}"]:checked`);return r?r.value:""},n=s("married")==="yes",i={name:e("name"),preferred_name:e("preferred_name")||null,email:e("email"),password:e("reg_password"),contact:e("contact"),phone_2:e("phone_2")||null,whatsapp:e("whatsapp")||null,dob:e("dob"),gender:e("gender"),occupation:e("occupation")||null,address:e("address"),address_door_no:e("address_door_no")||null,address_house_no:e("address_house_no")||null,address_flat_name:e("address_flat_name")||null,address_street_1:e("address_street_1")||null,address_street_2:e("address_street_2")||null,address_area_1:e("address_area_1")||null,address_area_2:e("address_area_2")||null,address_pin:e("address_pin")||null,emergency_name:e("emergency_name")||null,emergency_phone:e("emergency_phone")||null,family_worship_willing:e("family_worship_willing")||null,is_married:n,spouse:null,children:[],spiritual:{accepted_jesus:s("personalAccepted")==="yes",salvation_year:parseInt(e("personalSalvationYear"),10)||null,salvation_place:e("personalSalvationPlace")||null,testimony:e("personalTestimony")||null,baptized:s("personalBaptized")==="yes",baptism_date:e("personalBaptismDate")||null,baptism_church:e("personalBaptismChurch")||null,baptism_pastor:e("personalBaptismPastor")||null,previous_church:e("previous_church")||null,faith_journey:e("faith_journey")||null},ministry:{gifts_talents:e("gifts_talents")||null,worship_team:t("min_worship"),youth_ministry:t("min_youth"),outreach_programs:t("min_outreach"),hospitality_service:t("min_hospitality"),childrens_ministry:t("min_children"),preaching_teaching:t("min_preaching"),leadership_contact:t("min_contact_leaders")},communication:{receive_announcements:t("pref_announcements"),contact_sms:t("pref_sms"),event_reminders:t("pref_reminders"),preferred_channel:e("pref_channel")||null},commitment:{agree_guidelines:t("commit_guidelines"),reviewed_values:t("commit_values"),code_conduct:t("commit_conduct"),speak_leaders:t("commit_speak_leaders"),ready_active:t("commit_ready_active")},rsvp:null};n&&(i.spouse={name:e("wifeName"),dob:e("wifeBirthday"),anniversary:e("anniversary"),wedding_date:e("spouseWeddingDate")||null,profession:e("wifeProfession"),profession_other:e("wifeProfessionOther")||null,accepted_jesus:s("wifeAcceptedJesus")==="yes",salvation_year:parseInt(e("wifeSalvationYear"),10)||null,salvation_place:e("wifeSalvationPlace")||null,testimony:e("wifeTestimony")||null,baptized:s("wifeBaptized")==="yes",baptism_date:e("wifeBaptismDate")||null,baptism_church:e("wifeBaptismChurch")||null,baptism_pastor:e("wifeBaptismPastor")||null}),s("kids")==="yes"&&document.querySelectorAll(".child-card").forEach(p=>{const r=o=>{var c;return((c=p.querySelector(`.${o}`))==null?void 0:c.value)||""};i.children.push({name:r("childName"),dob:r("childBirthday"),gender:r("childGender"),status:r("childStatus")||null,school_name:null,school_class:null,college_name:null,college_course:null,college_year:null,company_name:null,accepted_jesus:!1,salvation_year:null,salvation_place:null,testimony:null,baptized:!1,baptism_date:null,baptism_church:null,baptism_pastor:null})}),t("reg_rsvp_person")&&(i.rsvp={person:t("reg_rsvp_person"),spouse:t("reg_rsvp_spouse"),child_1:t("reg_rsvp_child1"),child_2:t("reg_rsvp_child2"),child_3:t("reg_rsvp_child3"),guest_1:t("reg_rsvp_g1"),guest_2:t("reg_rsvp_g2"),guest_3:t("reg_rsvp_g3"),guest_4:t("reg_rsvp_g4"),guest_family_count:parseInt(e("reg_rsvp_gfamily"),10)||0}),k("submitRegBtn",!0,"Submit Registration");try{await _.post("/register",i),D("Welcome to NLF!","Your church member registration has been successfully recorded."),(l=document.getElementById("registrationForm"))==null||l.reset();const p=document.getElementById("childrenContainer");p&&(p.innerHTML=""),L(1)}catch(p){alert("Registration Error: "+p.message)}finally{k("submitRegBtn",!1,"Submit Registration")}});let S=new Date().getFullYear(),b=new Date().getMonth(),se=[];async function ve(){try{se=await _.get("/events")}catch(a){console.error("Failed loading events",a)}}function z(){const a=document.getElementById("calendarDaysGrid"),e=document.getElementById("calendarMonthTitle");if(!a||!e)return;a.innerHTML="";const t=["January","February","March","April","May","June","July","August","September","October","November","December"];e.textContent=`${t[b]} ${S}`;const s=new Date(S,b,1).getDay(),n=new Date(S,b+1,0).getDate();for(let i=0;i<s;i++){const l=document.createElement("div");l.className="calendar-cell empty",a.appendChild(l)}for(let i=1;i<=n;i++){const l=document.createElement("div");l.className="calendar-cell",l.innerHTML=`<span class="cell-day-num">${i}</span>`;const p=`${S}-${String(b+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`,r=se.filter(o=>{if(o.event_type==="birthday"||o.event_type==="anniversary"){const c=o.event_date.split("-");return parseInt(c[1],10)===b+1&&parseInt(c[2],10)===i}return o.event_date===p});if(r.length>0){const o=document.createElement("div");o.className="cell-events-dots",r.forEach(c=>{const y=document.createElement("span");y.className=`event-dot ${c.event_type}`,o.appendChild(y)}),l.appendChild(o)}l.addEventListener("click",()=>{document.querySelectorAll(".calendar-cell").forEach(o=>o.classList.remove("selected")),l.classList.add("selected"),ye(p,r)}),a.appendChild(l)}}function ye(a,e){const t=document.getElementById("eventDetailsPanel"),s=document.getElementById("selectedEventDate"),n=document.getElementById("selectedEventsList");!t||!s||!n||(t.style.display="block",s.textContent=new Date(a).toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"}),e.length===0?n.innerHTML='<p style="color:var(--text-muted);font-size:14px;">No services or milestones scheduled for this day.</p>':n.innerHTML=e.map(i=>{let l="";return i.event_type==="preaching_schedule"&&(l=`
                    <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--text-muted);margin-top:6px;">
                        ${i.preacher?`<span>🎙 Preacher: <strong>${i.preacher}</strong></span>`:""}
                        ${i.worship_leader?`<span>🎵 Worship Leader: <strong>${i.worship_leader}</strong></span>`:""}
                    </div>
                `),`
                <div class="event-detail-item ${i.event_type}">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:var(--primary);text-transform:uppercase;">${i.event_type.replace("_"," ")}</div>
                    <h4 style="font-size:16px;font-weight:800;color:var(--text-main);margin-top:2px;">${i.title}</h4>
                    ${i.description?`<p style="font-size:13.5px;color:var(--text-muted);margin-top:4px;">${i.description}</p>`:""}
                    ${l}
                </div>
            `}).join(""))}async function ie(){await ve(),z()}var G;(G=document.getElementById("calPrevMonth"))==null||G.addEventListener("click",()=>{b--,b<0&&(b=11,S--),z()});var K;(K=document.getElementById("calNextMonth"))==null||K.addEventListener("click",()=>{b++,b>11&&(b=0,S++),z()});const $=document.getElementById("addEventModal");var Q;(Q=document.getElementById("openAddEventBtn"))==null||Q.addEventListener("click",()=>{$&&$.classList.add("active")});var X;(X=document.getElementById("closeAddEventBtn"))==null||X.addEventListener("click",()=>{$&&$.classList.remove("active")});var Z;(Z=document.getElementById("addEventForm"))==null||Z.addEventListener("submit",async a=>{var r;a.preventDefault();const e=document.getElementById("eventTitle").value,t=document.getElementById("eventType").value,s=document.getElementById("eventDate").value,n=document.getElementById("eventPreacher").value,i=document.getElementById("eventWorshipLeader").value,l=document.getElementById("eventDescription").value,p={title:e,description:l||null,event_type:t,event_date:s,worship_leader:i||null,preacher:n||null,communion:!1};try{await _.post("/events",p),$&&$.classList.remove("active"),D("Event Scheduled!","The event schedule has been posted to the church calendar."),(r=document.getElementById("addEventForm"))==null||r.reset(),await ie()}catch(o){alert("Failed to create event: "+o.message)}});let P="";var ee;(ee=document.getElementById("loadRsvpBtn"))==null||ee.addEventListener("click",async()=>{var i,l,p,r,o,c,y,w;const a=document.getElementById("rsvpSearchEmail"),e=document.getElementById("rsvpSearchStatus"),t=document.getElementById("rsvpForm"),s=document.getElementById("rsvpFormTitle");if(!a||!e||!t)return;e.style.color="var(--primary)",e.textContent="Searching for registration record...",t.style.display="none";const n=a.value.trim();if(!n){e.style.color="var(--danger)",e.textContent="Please specify a valid email address.";return}try{const u=await _.get(`/rsvp/${encodeURIComponent(n)}`);P=n,e.style.color="var(--success)",e.textContent=`Record loaded for ${u.name}.`,s&&(s.textContent=`RSVP Settings for ${u.name}`),t.style.display="block";const d=document.getElementById("rsvp_spouse_lbl"),m=document.getElementById("rsvp_spouse");d&&m&&(u.has_spouse?(d.style.display="flex",m.checked=((i=u.rsvp)==null?void 0:i.spouse)||!1):(d.style.display="none",m.checked=!1));const g=u.children_count||0;for(let v=1;v<=3;v++){const f=document.getElementById(`rsvp_child${v}_lbl`),E=document.getElementById(`rsvp_child${v}`);f&&E&&(v<=g?(f.style.display="flex",E.checked=((l=u.rsvp)==null?void 0:l[`child_${v}`])||!1):(f.style.display="none",E.checked=!1))}document.getElementById("rsvp_person").checked=((p=u.rsvp)==null?void 0:p.person)||!1,document.getElementById("rsvp_g1").checked=((r=u.rsvp)==null?void 0:r.guest_1)||!1,document.getElementById("rsvp_g2").checked=((o=u.rsvp)==null?void 0:o.guest_2)||!1,document.getElementById("rsvp_g3").checked=((c=u.rsvp)==null?void 0:c.guest_3)||!1,document.getElementById("rsvp_g4").checked=((y=u.rsvp)==null?void 0:y.guest_4)||!1,document.getElementById("rsvp_gfamily").value=((w=u.rsvp)==null?void 0:w.guest_family_count)||"0"}catch(u){e.style.color="var(--danger)",e.textContent=u.message||"Member not found. Please register first."}});var te;(te=document.getElementById("rsvpForm"))==null||te.addEventListener("submit",async a=>{if(a.preventDefault(),!P)return;const e=n=>{var i;return((i=document.getElementById(n))==null?void 0:i.checked)||!1},t=parseInt(document.getElementById("rsvp_gfamily").value,10)||0,s={person:e("rsvp_person"),spouse:e("rsvp_spouse"),child_1:e("rsvp_child1"),child_2:e("rsvp_child2"),child_3:e("rsvp_child3"),guest_1:e("rsvp_g1"),guest_2:e("rsvp_g2"),guest_3:e("rsvp_g3"),guest_4:e("rsvp_g4"),guest_family_count:t};k("submitRsvpBtn",!0,"Submit Fellowship RSVP");try{await _.post(`/rsvp?email=${encodeURIComponent(P)}`,s),D("RSVP Updated!","Your fellowship lunch RSVP headcount has been confirmed.")}catch(n){alert("Failed to submit RSVP: "+n.message)}finally{k("submitRsvpBtn",!1,"Submit Fellowship RSVP")}});var ne;(ne=document.getElementById("loginForm"))==null||ne.addEventListener("submit",async a=>{a.preventDefault();const e=document.getElementById("loginContact").value,t=document.getElementById("loginPass").value,s=document.getElementById("loginError");s&&(s.style.display="none",s.textContent="");try{const n=await _.post("/auth/login",{contact:e,password:t});h.saveSession(n.access_token,n.user),D("Welcome Back!",`Hello ${n.user.name}, you are now signed in.`),re(),I("profile")}catch(n){s?(s.style.display="block",s.textContent=n.message||"Invalid mobile number or password."):alert("Login failed: "+n.message)}});function re(){const a=h.getUser(),e=document.getElementById("tab-link-login"),t=document.getElementById("tab-link-profile");a?(e&&(e.style.display="none"),t&&(t.style.display="inline-flex",t.textContent=a.name?a.name.split(" ")[0]:"My Profile")):(e&&(e.style.display="inline-flex"),t&&(t.style.display="none"))}document.addEventListener("DOMContentLoaded",()=>{var t;re(),oe(),(document.querySelector(".stepper-progress")||document.querySelector(".portal-wrapper"))&&(pe(),ue(),L(1));const e=document.getElementById("theme-toggle");e&&e.addEventListener("click",()=>{const s=document.documentElement.classList.toggle("dark");localStorage.setItem("nlf_theme",s?"dark":"light")}),(t=document.getElementById("publicPrayerForm"))==null||t.addEventListener("submit",async s=>{var o;s.preventDefault();const n=document.getElementById("prayerName").value,i=document.getElementById("prayerContact").value,l=document.getElementById("prayerCategory").value,p=document.getElementById("prayerText").value,r=document.getElementById("prayerFeedback");k("submitPrayerBtn",!0,"Submit Prayer Request");try{await _.post("/prayer-requests",{name:n,contact:i||null,category:l,request_text:p,is_confidential:!0}),r&&(r.style.display="block",r.style.color="var(--success)",r.textContent="🙏 Thank you! Your prayer request has been received by our pastoral team."),(o=document.getElementById("publicPrayerForm"))==null||o.reset()}catch(c){r&&(r.style.display="block",r.style.color="var(--danger)",r.textContent="Error: "+c.message)}finally{k("submitPrayerBtn",!1,"Submit Prayer Request")}})});
