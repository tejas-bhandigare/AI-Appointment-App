(() => {
  const DB_KEY = "slotcraft_offline_db_v1";

  const FIELD_TYPES = [
    ["short_text", "Short Text"],
    ["long_text", "Long Text"],
    ["email", "Email"],
    ["phone", "Phone Number"],
    ["number", "Number"],
    ["dropdown", "Dropdown"],
    ["multi_select", "Multiple Selection"],
    ["single_select", "Single Selection"],
    ["date", "Date"],
    ["time", "Time"],
    ["datetime", "Date & Time"],
    ["file_upload", "File Upload"],
    ["image_upload", "Image Upload"],
    ["checkbox", "Checkbox"],
    ["address", "Address"],
    ["yes_no", "Yes / No"],
    ["instructions", "Custom Instructions"],
  ];

  const TEMPLATES = {
    Doctor: [
      { id: "f1", type: "instructions", label: "Please bring any recent prescriptions or lab reports.", required: false },
      { id: "f2", type: "short_text", label: "Primary Symptoms / Reason for Visit", required: true, placeholder: "e.g. Fever, knee pain" },
      { id: "f3", type: "yes_no", label: "Do you have any known drug allergies?", required: true },
      { id: "f4", type: "long_text", label: "Current Medications & History", required: false },
    ],
    Salon: [
      { id: "s1", type: "single_select", label: "Hair / Skin Service Preference", required: true, options: ["Haircut & Style", "Coloring", "Facial Spa", "Manicure"] },
      { id: "s2", type: "yes_no", label: "First visit with our salon?", required: true },
      { id: "s3", type: "image_upload", label: "Reference Inspiration Photo (Optional)", required: false },
    ],
    Fitness: [
      { id: "ft1", type: "dropdown", label: "Primary Fitness Goal", required: true, options: ["Fat Loss", "Muscle Gain", "Mobility & Rehab", "Athletic Conditioning"] },
      { id: "ft2", type: "number", label: "Current Weight (kg)", required: true },
      { id: "ft3", type: "single_select", label: "Experience Level", required: true, options: ["Beginner", "Intermediate", "Advanced"] },
      { id: "ft4", type: "yes_no", label: "Any past injuries or medical restrictions?", required: true },
    ],
    Business: [
      { id: "b1", type: "short_text", label: "Company / Organization Name", required: true },
      { id: "b2", type: "dropdown", label: "Consultation Focus", required: true, options: ["Strategy", "Tax & Finance", "Legal Review", "Operations"] },
      { id: "b3", type: "long_text", label: "Key Agenda Items", required: true },
    ],
    Education: [
      { id: "e1", type: "short_text", label: "Student Name & Grade / Level", required: true },
      { id: "e2", type: "multi_select", label: "Subjects Needed", required: true, options: ["Mathematics", "Science", "English", "Coding", "Exam Prep"] },
      { id: "e3", type: "long_text", label: "Learning Goals", required: false },
    ],
    General: [
      { id: "g1", type: "short_text", label: "Topic / Request Title", required: true },
      { id: "g2", type: "long_text", label: "Additional Notes", required: false },
      { id: "g3", type: "checkbox", label: "I agree to the cancellation policy.", required: true },
    ],
  };

  function tomorrowIso(daysOffset = 1) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().slice(0, 10);
  }

  function createSeedDb() {
    return {
      currentUserId: "u_owner",
      users: [
        { id: "u_owner", name: "Maya Patel", email: "owner@peakfit.studio", password: "Owner1234", role: "BUSINESS_OWNER", phone: "+91 98765 00001", isActive: true },
        { id: "u_staff1", name: "Vikram Nair", email: "vikram@peakfit.studio", password: "Staff1234", role: "STAFF", phone: "+91 98765 00002", isActive: true, staffId: "st1" },
        { id: "u_staff2", name: "Kabir Shah", email: "kabir@peakfit.studio", password: "Staff1234", role: "STAFF", phone: "+91 98765 00003", isActive: true, staffId: "st2" },
        { id: "u_cust1", name: "Rohan Mehta", email: "rohan@example.com", password: "Customer1234", role: "CUSTOMER", phone: "+91 98765 11111", isActive: true },
        { id: "u_admin", name: "Alex Rivera (Admin)", email: "admin@slotcraft.ai", password: "Admin1234", role: "PLATFORM_ADMIN", phone: "", isActive: true },
      ],
      business: {
        id: "biz1",
        name: "PeakFit Studio & Wellness",
        slug: "peakfit-studio",
        industry: "Fitness & Wellness",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        brandColor: "#4f46e5",
        tier: "PRO",
        status: "ACTIVE",
        schedule: {
          days: [1, 2, 3, 4, 5, 6],
          startTime: "09:00",
          endTime: "18:00",
          breakStart: "13:00",
          breakEnd: "14:00",
        },
        blockedDates: [
          { id: "blk1", date: tomorrowIso(7), title: "Studio Maintenance Day" },
        ],
      },
      staff: [
        { id: "st1", userId: "u_staff1", name: "Vikram Nair", title: "Lead Performance Coach", inviteStatus: "ACTIVE", canViewAllAppointments: false, canViewCustomerContact: true, canManageAvailability: true, canEditServices: false },
        { id: "st2", userId: "u_staff2", name: "Kabir Shah", title: "Physio Specialist", inviteStatus: "ACTIVE", canViewAllAppointments: true, canViewCustomerContact: false, canManageAvailability: false, canEditServices: false },
      ],
      forms: [
        { id: "frm1", title: "Fitness Consultation Intake", template: "Fitness", isPublished: true, fields: JSON.parse(JSON.stringify(TEMPLATES.Fitness)) },
        { id: "frm2", title: "General Assessment", template: "General", isPublished: true, fields: JSON.parse(JSON.stringify(TEMPLATES.General)) },
      ],
      services: [
        { id: "srv1", name: "1-on-1 Fitness Assessment", durationMin: 45, priceCents: 6000, bufferAfterMin: 10, cancellationPolicyHours: 24, autoConfirm: true, isActive: true, formId: "frm1" },
        { id: "srv2", name: "Injury Rehab Consultation", durationMin: 60, priceCents: 8500, bufferAfterMin: 15, cancellationPolicyHours: 24, autoConfirm: false, isActive: true, formId: "frm1" },
        { id: "srv3", name: "Quick Body Scan & Plan", durationMin: 30, priceCents: 0, bufferAfterMin: 5, cancellationPolicyHours: 12, autoConfirm: true, isActive: true, formId: "frm2" },
      ],
      appointments: [
        {
          id: "apt1",
          code: "APT-8492",
          serviceId: "srv1",
          staffId: "st1",
          customerId: "u_cust1",
          customerName: "Rohan Mehta",
          customerEmail: "rohan@example.com",
          customerPhone: "+91 98765 11111",
          date: tomorrowIso(1),
          time: "10:00",
          status: "CONFIRMED",
          answers: { ft1: "Athletic Conditioning", ft2: "74", ft3: "Intermediate", ft4: "No" },
          internalNotes: "Focus on shoulder mobility warm-up.",
          createdAt: new Date().toISOString(),
        },
        {
          id: "apt2",
          code: "APT-8493",
          serviceId: "srv2",
          staffId: "st2",
          customerId: "u_cust1",
          customerName: "Rohan Mehta",
          customerEmail: "rohan@example.com",
          customerPhone: "+91 98765 11111",
          date: tomorrowIso(2),
          time: "11:00",
          status: "PENDING",
          answers: { ft1: "Mobility & Rehab", ft2: "74", ft3: "Intermediate", ft4: "No" },
          internalNotes: "",
          createdAt: new Date().toISOString(),
        },
      ],
      customerNotes: { "rohan@example.com": "Prefers morning sessions before 12:00 PM." },
      plans: [
        { tier: "FREE", name: "Free Starter", monthlyPrice: 0, maxBookings: 50, maxStaff: 2, maxForms: 3, aiLimit: 20 },
        { tier: "PRO", name: "Professional", monthlyPrice: 29, maxBookings: 500, maxStaff: 10, maxForms: 25, aiLimit: 150 },
        { tier: "BUSINESS", name: "Business SaaS", monthlyPrice: 79, maxBookings: 5000, maxStaff: 50, maxForms: 200, aiLimit: 1000 },
      ],
    };
  }

  function loadDb() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const fresh = createSeedDb();
    saveDb(fresh);
    return fresh;
  }

  function saveDb(data) {
    localStorage.setItem(DB_KEY, JSON.stringify(data));
  }

  let db = loadDb();
  let state = {
    tab: "dashboard",
    authMode: "login",
    apptFilter: "ALL",
    apptSearch: "",
    selectedApptId: null,
    editingFormId: db.forms[0]?.id || null,
    formTab: "edit",
    wizard: { step: 1, serviceId: db.services[0]?.id || "", staffId: "", date: tomorrowIso(1), time: "", answers: {}, customerName: "", customerEmail: "", customerPhone: "", confirmedCode: "" },
    custTab: "UPCOMING",
    aiMode: "form",
    aiResult: null,
    aiAnswer: "",
    toast: "",
    rescheduleId: null,
    rescheduleDate: tomorrowIso(1),
    rescheduleTime: "",
  };

  let toastTimer = null;
  function notify(msg) {
    state.toast = msg;
    render();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { state.toast = ""; render(); }, 2800);
  }

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function currentUser() {
    return db.users.find((u) => u.id === db.currentUserId && u.isActive) || null;
  }

  function staffRecord(user) {
    if (!user || user.role !== "STAFF") return null;
    return db.staff.find((s) => s.userId === user.id || s.id === user.staffId) || null;
  }

  function canAccessTab(user, tab) {
    if (!user) return false;
    if (user.role === "PLATFORM_ADMIN") return tab === "admin";
    if (user.role === "CUSTOMER") return ["book", "my-bookings", "profile"].includes(tab);
    if (user.role === "BUSINESS_OWNER") return ["dashboard", "appointments", "calendar", "services", "forms", "customers", "ai", "more", "book"].includes(tab);
    const st = staffRecord(user);
    if (!st) return false;
    if (tab === "services") return st.canEditServices;
    return ["dashboard", "appointments", "calendar", "customers", "profile"].includes(tab);
  }

  function defaultTab(user) {
    if (!user) return "login";
    if (user.role === "PLATFORM_ADMIN") return "admin";
    if (user.role === "CUSTOMER") return "book";
    return "dashboard";
  }

  function parseMin(hhmm) {
    const [h, m] = String(hhmm || "09:00").split(":").map(Number);
    return h * 60 + m;
  }
  function fmtMin(mins) {
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    return `${h}:${m}`;
  }

  function getAvailableSlots(dateStr, serviceId, staffId, ignoreApptId = null) {
    const srv = db.services.find((s) => s.id === serviceId);
    if (!srv || !dateStr) return [];
    if (db.business.blockedDates.some((b) => b.date === dateStr)) return [];
    const dow = new Date(`${dateStr}T12:00:00`).getDay();
    const sch = db.business.schedule;
    if (!sch.days.includes(dow)) return [];

    const start = parseMin(sch.startTime);
    const end = parseMin(sch.endTime);
    const brStart = sch.breakStart ? parseMin(sch.breakStart) : -1;
    const brEnd = sch.breakEnd ? parseMin(sch.breakEnd) : -1;
    const dur = Number(srv.durationMin) || 30;
    const buf = Number(srv.bufferAfterMin) || 0;

    const activeAppts = db.appointments.filter((a) => {
      if (a.id === ignoreApptId) return false;
      if (a.date !== dateStr) return false;
      if (["CANCELLED", "REJECTED"].includes(a.status)) return false;
      if (staffId && a.staffId && a.staffId !== staffId) return false;
      return true;
    });

    const slots = [];
    for (let t = start; t + dur <= end; t += 30) {
      const slotEnd = t + dur;
      if (brStart >= 0 && t < brEnd && slotEnd > brStart) continue;
      const busy = activeAppts.some((a) => {
        const aSrv = db.services.find((x) => x.id === a.serviceId);
        const aDur = (aSrv?.durationMin || 30) + (aSrv?.bufferAfterMin || 0);
        const aStart = parseMin(a.time);
        const aEnd = aStart + aDur;
        return t < aEnd && (slotEnd + buf) > aStart;
      });
      if (!busy) slots.push(fmtMin(t));
    }
    return slots;
  }

  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function renderFieldInput(f, val, prefix = "wiz") {
    const safeVal = val ?? "";
    const reqMark = f.required ? '<span style="color:#e11d48">*</span>' : "";
    if (f.type === "instructions") {
      return `<div class="card" style="background:#eef2ff;border-color:#c7d2fe;padding:10px"><div style="font-size:12.5px;color:#3730a3;font-weight:600">ℹ️ ${esc(f.label)}</div></div>`;
    }
    let ctrl = "";
    if (f.type === "long_text" || f.type === "address") {
      ctrl = `<textarea rows="2" data-field="${esc(f.id)}" data-prefix="${prefix}" placeholder="${esc(f.placeholder || "")}">${esc(safeVal)}</textarea>`;
    } else if (f.type === "dropdown") {
      const opts = (f.options || ["Option 1", "Option 2"]).map((o) => `<option value="${esc(o)}" ${safeVal === o ? "selected" : ""}>${esc(o)}</option>`).join("");
      ctrl = `<select data-field="${esc(f.id)}" data-prefix="${prefix}"><option value="">Select...</option>${opts}</select>`;
    } else if (f.type === "single_select") {
      ctrl = `<div class="stack" style="gap:4px">` + (f.options || ["Option A", "Option B"]).map((o) =>
        `<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="radio" name="${prefix}_${esc(f.id)}" value="${esc(o)}" data-radio="${esc(f.id)}" ${safeVal === o ? "checked" : ""}/> ${esc(o)}</label>`
      ).join("") + `</div>`;
    } else if (f.type === "multi_select") {
      const arr = Array.isArray(safeVal) ? safeVal : [];
      ctrl = `<div class="stack" style="gap:4px">` + (f.options || ["Item 1", "Item 2"]).map((o) =>
        `<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" value="${esc(o)}" data-multi="${esc(f.id)}" ${arr.includes(o) ? "checked" : ""}/> ${esc(o)}</label>`
      ).join("") + `</div>`;
    } else if (f.type === "yes_no") {
      ctrl = `<div class="grid2"><button type="button" class="slot-btn ${safeVal === "Yes" ? "active" : ""}" data-yn="${esc(f.id)}" data-val="Yes">Yes</button><button type="button" class="slot-btn ${safeVal === "No" ? "active" : ""}" data-yn="${esc(f.id)}" data-val="No">No</button></div>`;
    } else if (f.type === "checkbox") {
      ctrl = `<label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" data-chk="${esc(f.id)}" ${safeVal ? "checked" : ""}/> Confirm</label>`;
    } else if (f.type === "file_upload" || f.type === "image_upload") {
      const accept = f.type === "image_upload" ? "image/*" : "*/*";
      ctrl = `<input type="file" accept="${accept}" data-file="${esc(f.id)}" />` + (safeVal ? `<div class="muted" style="margin-top:4px">Attached: ${esc(safeVal)}</div>` : "");
    } else {
      const tMap = { email: "email", phone: "tel", number: "number", date: "date", time: "time", datetime: "datetime-local" };
      ctrl = `<input type="${tMap[f.type] || "text"}" value="${esc(safeVal)}" data-field="${esc(f.id)}" data-prefix="${prefix}" placeholder="${esc(f.placeholder || "")}"/>`;
    }
    return `<div><label class="field-lbl">${esc(f.label)} ${reqMark}</label>${ctrl}</div>`;
  }

  function renderAuth() {
    const isReg = state.authMode === "register";
    return `
      <div class="auth-wrap">
        <div class="card auth-card stack">
          <div class="row">
            <div class="brand">
              <div class="logo">SC</div>
              <div>
                <div class="brand-title">SlotCraft AI</div>
                <div class="brand-sub">Offline Standalone Mobile App</div>
              </div>
            </div>
            <span class="badge ok">100% Offline Ready</span>
          </div>

          <div class="grid2">
            <button class="chip-btn ${!isReg ? "active" : ""}" data-act="auth-mode" data-mode="login">Sign In</button>
            <button class="chip-btn ${isReg ? "active" : ""}" data-act="auth-mode" data-mode="register">Create Account</button>
          </div>

          ${isReg ? `
            <form id="reg-form" class="stack">
              <div><label class="field-lbl">Account Role</label>
                <select id="reg-role"><option value="CUSTOMER">Customer</option><option value="BUSINESS_OWNER">Business Owner</option></select>
              </div>
              <div><label class="field-lbl">Full Name</label><input id="reg-name" required placeholder="Your Name" /></div>
              <div><label class="field-lbl">Email</label><input id="reg-email" type="email" required placeholder="you@example.com" /></div>
              <div><label class="field-lbl">Password</label><input id="reg-pass" type="password" required placeholder="Min 6 characters" /></div>
              <button class="btn full" type="submit">Create Local Account</button>
            </form>
          ` : `
            <form id="login-form" class="stack">
              <div><label class="field-lbl">Email</label><input id="login-email" type="email" required value="owner@peakfit.studio" /></div>
              <div><label class="field-lbl">Password</label><input id="login-pass" type="password" required value="Owner1234" /></div>
              <button class="btn full" type="submit">Open App</button>
            </form>
            <div class="divider"></div>
            <div class="muted" style="font-weight:700">Quick Switch Demo Roles (No Internet Needed):</div>
            <div class="stack" style="gap:6px">
              ${db.users.map((u) => `
                <button class="btn sec full" style="justify-content:space-between" data-act="quick-login" data-uid="${u.id}">
                  <span>${esc(u.name)}</span>
                  <span class="badge">${esc(u.role.replace("_", " "))}</span>
                </button>
              `).join("")}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderDashboard(user, st) {
    const visibleAppts = (!st || st.canViewAllAppointments) ? db.appointments : db.appointments.filter((a) => a.staffId === st.id);
    const confirmed = visibleAppts.filter((a) => a.status === "CONFIRMED").length;
    const pending = visibleAppts.filter((a) => a.status === "PENDING").length;

    return `
      <div class="row">
        <div>
          <h2 style="margin:0;font-size:19px">${st ? "Staff Workspace" : esc(db.business.name)}</h2>
          <div class="muted">${esc(db.business.industry)} · Local Offline Storage</div>
        </div>
        <span class="badge">${esc(db.business.tier)} Plan</span>
      </div>

      ${st ? `
        <div class="card" style="background:#fffbeb;border-color:#fde68a">
          <div class="card-title" style="font-size:13px">Active Staff Permissions</div>
          <div class="row" style="justify-content:flex-start">
            <span class="badge ${st.canViewAllAppointments ? "ok" : "warn"}">${st.canViewAllAppointments ? "All Bookings" : "Assigned Only"}</span>
            <span class="badge ${st.canViewCustomerContact ? "ok" : "err"}">${st.canViewCustomerContact ? "Contacts Visible" : "Contacts Masked"}</span>
            <span class="badge ${st.canManageAvailability ? "ok" : "neutral"}">${st.canManageAvailability ? "Can Edit Hours" : "Hours Locked"}</span>
          </div>
        </div>
      ` : ""}

      <div class="kpi-grid">
        <div class="kpi"><div class="muted">Visible Bookings</div><div class="kpi-val">${visibleAppts.length}</div></div>
        <div class="kpi"><div class="muted">Confirmed</div><div class="kpi-val" style="color:#059669">${confirmed}</div></div>
        <div class="kpi"><div class="muted">Pending</div><div class="kpi-val" style="color:#d97706">${pending}</div></div>
        <div class="kpi"><div class="muted">Active Services</div><div class="kpi-val">${db.services.filter((s) => s.isActive).length}</div></div>
      </div>

      ${!st ? `
        <div class="card row">
          <div>
            <div class="card-title" style="font-size:14px">Test Customer Booking Storefront</div>
            <div class="muted">Walk through the 5-step customer booking wizard locally</div>
          </div>
          <button class="btn sm" data-act="go-tab" data-tab="book">Open Booking Flow →</button>
        </div>
      ` : ""}

      <div class="card stack">
        <div class="row"><div class="card-title" style="margin:0">Upcoming Appointments</div><button class="btn sec sm" data-act="go-tab" data-tab="appointments">Manage All</button></div>
        ${visibleAppts.length === 0 ? `<div class="muted">No bookings yet.</div>` : visibleAppts.slice(0, 5).map((a) => {
          const srv = db.services.find((s) => s.id === a.serviceId);
          const hideContact = st && !st.canViewCustomerContact;
          return `<div style="border-top:1px solid var(--border);padding-top:8px" class="row">
            <div>
              <div style="font-weight:700">${esc(a.customerName)} · ${esc(srv?.name || "Service")}</div>
              <div class="muted mono">#${esc(a.code)} · ${esc(a.date)} ${esc(a.time)}${hideContact ? " · Contact Masked" : ""}</div>
            </div>
            <span class="badge">${esc(a.status)}</span>
          </div>`;
        }).join("")}
      </div>
    `;
  }

  function renderAppointments(user, st) {
    const hideContact = st && !st.canViewCustomerContact;
    let list = (!st || st.canViewAllAppointments) ? db.appointments : db.appointments.filter((a) => a.staffId === st.id);
    if (state.apptFilter !== "ALL") list = list.filter((a) => a.status === state.apptFilter);
    if (state.apptSearch.trim()) {
      const q = state.apptSearch.trim().toLowerCase();
      list = list.filter((a) => a.customerName.toLowerCase().includes(q) || a.code.toLowerCase().includes(q));
    }

    const selected = list.find((a) => a.id === state.selectedApptId) || db.appointments.find((a) => a.id === state.selectedApptId);

    return `
      <h2 style="margin:0;font-size:19px">Appointments (${list.length})</h2>
      <input id="appt-search" placeholder="Search customer name or #APT code..." value="${esc(state.apptSearch)}" />
      <div class="chip-scroll">
        ${["ALL", "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"].map((f) =>
          `<button class="chip-btn ${state.apptFilter === f ? "active" : ""}" data-act="appt-filter" data-val="${f}">${f}</button>`
        ).join("")}
      </div>

      ${selected ? `
        <div class="card stack" style="border-color:var(--primary)">
          <div class="row">
            <div><b>#${esc(selected.code)} · ${esc(selected.customerName)}</b><div class="muted">${esc(selected.date)} at ${esc(selected.time)}</div></div>
            <button class="btn sec sm" data-act="close-appt">Close</button>
          </div>
          ${hideContact ? `<div class="badge err">Customer contact, form answers &amp; internal notes masked by owner</div>` : `
            <div class="muted">Email: ${esc(selected.customerEmail)} · Phone: ${esc(selected.customerPhone || "-")}</div>
            <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:10px;font-size:12px">
              <b>Form Answers:</b><br/>
              ${Object.entries(selected.answers || {}).map(([k, v]) => `${esc(k)}: <b>${esc(Array.isArray(v) ? v.join(", ") : v)}</b>`).join("<br/>") || "None"}
            </div>
            <div>
              <label class="field-lbl">Internal Staff/Owner Notes</label>
              <textarea id="appt-note" rows="2">${esc(selected.internalNotes || "")}</textarea>
              <button class="btn sm" style="margin-top:6px" data-act="save-note" data-id="${selected.id}">Save Note</button>
            </div>
          `}
        </div>
      ` : ""}

      <div class="stack">
        ${list.length === 0 ? `<div class="card muted" style="text-align:center">No appointments matching filter.</div>` : list.map((a) => {
          const srv = db.services.find((s) => s.id === a.serviceId);
          return `<div class="card stack" style="gap:8px">
            <div class="row">
              <div>
                <div style="font-weight:800">${esc(a.customerName)} <span class="mono muted">#${esc(a.code)}</span></div>
                <div class="muted">${esc(srv?.name || "Service")} · ${esc(a.date)} ${esc(a.time)}</div>
              </div>
              <span class="badge ${a.status === "CONFIRMED" ? "ok" : a.status === "PENDING" ? "warn" : a.status === "CANCELLED" ? "err" : "neutral"}">${esc(a.status)}</span>
            </div>
            <div class="row" style="justify-content:flex-start">
              <button class="btn sec sm" data-act="open-appt" data-id="${a.id}">Details</button>
              ${a.status === "PENDING" ? `<button class="btn ok sm" data-act="set-status" data-id="${a.id}" data-status="CONFIRMED">Accept</button><button class="btn danger sm" data-act="set-status" data-id="${a.id}" data-status="REJECTED">Reject</button>` : ""}
              ${a.status === "CONFIRMED" ? `<button class="btn sm" data-act="set-status" data-id="${a.id}" data-status="COMPLETED">Complete</button><button class="btn sec sm" data-act="set-status" data-id="${a.id}" data-status="NO_SHOW">No-Show</button>` : ""}
              ${!["CANCELLED", "COMPLETED", "REJECTED"].includes(a.status) ? `<button class="btn sec sm" data-act="set-status" data-id="${a.id}" data-status="CANCELLED">Cancel</button>` : ""}
            </div>
          </div>`;
        }).join("")}
      </div>
    `;
  }

  function renderCalendar(user, st) {
    const canEdit = !st || st.canManageAvailability;
    const sch = db.business.schedule;
    return `
      <h2 style="margin:0;font-size:19px">Calendar &amp; Availability</h2>
      <div class="card stack">
        <div class="row"><div class="card-title" style="margin:0">Weekly Working Hours</div>${!canEdit ? `<span class="badge warn">Locked by Owner</span>` : ""}</div>
        <div class="grid2">
          <div><label class="field-lbl">Open Time</label><input id="sch-start" type="time" value="${esc(sch.startTime)}" ${canEdit ? "" : "disabled"} /></div>
          <div><label class="field-lbl">Close Time</label><input id="sch-end" type="time" value="${esc(sch.endTime)}" ${canEdit ? "" : "disabled"} /></div>
          <div><label class="field-lbl">Break Start</label><input id="sch-bstart" type="time" value="${esc(sch.breakStart)}" ${canEdit ? "" : "disabled"} /></div>
          <div><label class="field-lbl">Break End</label><input id="sch-bend" type="time" value="${esc(sch.breakEnd)}" ${canEdit ? "" : "disabled"} /></div>
        </div>
        ${canEdit ? `<button class="btn sm" data-act="save-hours">Save Weekly Hours</button>` : ""}
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Blocked Dates / Holidays</div>
        ${canEdit ? `
          <div class="grid2">
            <input id="blk-date" type="date" value="${tomorrowIso(3)}" />
            <input id="blk-title" placeholder="Holiday / Time Off" />
          </div>
          <button class="btn sec sm" data-act="add-block">+ Block Date</button>
        ` : ""}
        <div class="stack" style="gap:6px">
          ${db.business.blockedDates.map((b) => `
            <div class="row" style="border-top:1px solid var(--border);padding-top:6px">
              <span><b>${esc(b.date)}</b> — ${esc(b.title)}</span>
              ${canEdit ? `<button class="btn danger sm" data-act="del-block" data-id="${b.id}">Remove</button>` : ""}
            </div>
          `).join("") || `<div class="muted">No blocked dates.</div>`}
        </div>
      </div>
    `;
  }

  function renderServices() {
    return `
      <h2 style="margin:0;font-size:19px">Services &amp; Booking Rules</h2>
      <form id="srv-form" class="card stack">
        <div class="card-title" style="margin:0">+ Add Service</div>
        <input id="srv-name" required placeholder="Service name (e.g. Deep Tissue Massage)" />
        <div class="grid2">
          <div><label class="field-lbl">Duration (min)</label><input id="srv-dur" type="number" value="45" min="10" /></div>
          <div><label class="field-lbl">Price ($)</label><input id="srv-price" type="number" value="50" min="0" /></div>
          <div><label class="field-lbl">Buffer After (min)</label><input id="srv-buf" type="number" value="10" min="0" /></div>
          <div><label class="field-lbl">Cancel Cutoff (hrs)</label><input id="srv-cut" type="number" value="24" min="0" /></div>
        </div>
        <div><label class="field-lbl">Linked Custom Form</label>
          <select id="srv-frm">${db.forms.map((f) => `<option value="${f.id}">${esc(f.title)}</option>`).join("")}</select>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px"><input type="checkbox" id="srv-auto" checked /> Auto-confirm bookings immediately</label>
        <button class="btn full" type="submit">Save Service</button>
      </form>

      <div class="stack">
        ${db.services.map((s) => {
          const f = db.forms.find((x) => x.id === s.formId);
          return `<div class="card row">
            <div>
              <div style="font-weight:800">${esc(s.name)}</div>
              <div class="muted">${s.durationMin}m · $${(s.priceCents / 100).toFixed(0)} · Buffer ${s.bufferAfterMin}m · Form: ${esc(f?.title || "None")}</div>
            </div>
            <div class="row">
              <button class="btn sec sm" data-act="toggle-srv" data-id="${s.id}">${s.isActive ? "Active" : "Paused"}</button>
              <button class="btn danger sm" data-act="del-srv" data-id="${s.id}">Delete</button>
            </div>
          </div>`;
        }).join("")}
      </div>
    `;
  }

  function renderForms() {
    const form = db.forms.find((f) => f.id === state.editingFormId) || db.forms[0];
    if (!form) return `<div class="card">No forms created.</div>`;

    return `
      <div class="row">
        <h2 style="margin:0;font-size:19px">Custom Form Builder</h2>
        <button class="btn sm" data-act="new-form">+ Blank Form</button>
      </div>

      <div class="chip-scroll">
        ${db.forms.map((f) => `<button class="chip-btn ${f.id === form.id ? "active" : ""}" data-act="sel-form" data-id="${f.id}">${esc(f.title)}</button>`).join("")}
      </div>

      <div class="card stack">
        <div class="row">
          <div style="font-weight:800">${esc(form.title)} <span class="badge ok">${form.isPublished ? "Published" : "Draft"}</span></div>
          <div class="grid2" style="width:170px">
            <button class="chip-btn ${state.formTab === "edit" ? "active" : ""}" data-act="form-tab" data-val="edit">Build</button>
            <button class="chip-btn ${state.formTab === "preview" ? "active" : ""}" data-act="form-tab" data-val="preview">Preview</button>
          </div>
        </div>

        ${state.formTab === "preview" ? `
          <div class="stack">${form.fields.map((fld) => renderFieldInput(fld, "", "prev")).join("")}</div>
        ` : `
          <div class="muted" style="font-weight:700">Load Industry Template:</div>
          <div class="chip-scroll">
            ${Object.keys(TEMPLATES).map((t) => `<button class="chip-btn" data-act="load-tpl" data-tpl="${t}">${t}</button>`).join("")}
          </div>

          <div class="divider"></div>
          <div class="muted" style="font-weight:700">Add Any of 17 Field Types:</div>
          <div class="row">
            <select id="add-ftype" style="flex:1">${FIELD_TYPES.map(([k, lbl]) => `<option value="${k}">${lbl}</option>`).join("")}</select>
            <button class="btn sm" data-act="add-field">+ Add Field</button>
          </div>

          <div class="stack" style="margin-top:8px">
            ${form.fields.map((fld, idx) => `
              <div style="border:1px solid var(--border);border-radius:10px;padding:10px;background:#f8fafc" class="stack">
                <div class="row">
                  <span class="badge neutral">${esc(fld.type)}</span>
                  <div class="row" style="gap:4px">
                    <button class="btn sec sm" data-act="mv-field" data-idx="${idx}" data-dir="-1">▲</button>
                    <button class="btn sec sm" data-act="mv-field" data-idx="${idx}" data-dir="1">▼</button>
                    <button class="btn sec sm" data-act="dup-field" data-idx="${idx}">Copy</button>
                    <button class="btn danger sm" data-act="del-field" data-idx="${idx}">✕</button>
                  </div>
                </div>
                <input data-edit-lbl="${idx}" value="${esc(fld.label)}" />
                <label style="display:flex;align-items:center;gap:6px;font-size:12px">
                  <input type="checkbox" data-edit-req="${idx}" ${fld.required ? "checked" : ""} /> Required Field
                </label>
              </div>
            `).join("")}
          </div>
        `}
      </div>
    `;
  }

  function renderCustomers(user, st) {
    const hideContact = st && !st.canViewCustomerContact;
    const map = {};
    db.appointments.forEach((a) => {
      if (!map[a.customerEmail]) map[a.customerEmail] = { name: a.customerName, email: a.customerEmail, phone: a.customerPhone, count: 0 };
      map[a.customerEmail].count += 1;
    });
    const customers = Object.values(map);
    return `
      <h2 style="margin:0;font-size:19px">Customer CRM (${customers.length})</h2>
      ${customers.map((c) => `
        <div class="card stack">
          <div class="row">
            <div>
              <div style="font-weight:800">${esc(c.name)} ${c.count >= 2 ? `<span class="badge ok">Repeat (${c.count})</span>` : `<span class="badge neutral">1 Visit</span>`}</div>
              <div class="muted">${hideContact ? "Contact & notes hidden by permission" : `${esc(c.email)} · ${esc(c.phone || "-")}`}</div>
            </div>
          </div>
          ${!hideContact ? `
            <div>
              <label class="field-lbl">CRM Notes</label>
              <div class="row">
                <input data-crm-note="${esc(c.email)}" value="${esc(db.customerNotes[c.email] || "")}" placeholder="Add customer preference note..." style="flex:1" />
                <button class="btn sm" data-act="save-crm" data-email="${esc(c.email)}">Save</button>
              </div>
            </div>
          ` : ""}
        </div>
      `).join("") || `<div class="card muted">No customers yet.</div>`}
    `;
  }

  function renderAiStudio() {
    return `
      <h2 style="margin:0;font-size:19px">Offline AI Assistant</h2>
      <div class="grid2">
        <button class="chip-btn ${state.aiMode === "form" ? "active" : ""}" data-act="ai-mode" data-val="form">AI Form Generator</button>
        <button class="chip-btn ${state.aiMode === "chat" ? "active" : ""}" data-act="ai-mode" data-val="chat">Business Insights Q&amp;A</button>
      </div>
      ${state.aiMode === "form" ? `
        <div class="card stack">
          <div class="muted">Describe the appointment form you want—works 100% locally offline:</div>
          <textarea id="ai-prompt" rows="3" placeholder="e.g. Dental clinic intake asking patient symptoms, allergies, insurance ID and preferred time"></textarea>
          <button class="btn full" data-act="ai-gen">Generate Form Structure</button>
          ${state.aiResult ? `
            <div class="divider"></div>
            <b>Draft Preview: ${esc(state.aiResult.title)} (${state.aiResult.fields.length} fields)</b>
            <div class="muted">${state.aiResult.fields.map((f) => `• ${esc(f.label)} (${esc(f.type)})`).join("<br/>")}</div>
            <button class="btn ok full" data-act="ai-save-form">Open &amp; Save in Form Builder →</button>
          ` : ""}
        </div>
      ` : `
        <div class="card stack">
          <div class="muted">Ask questions grounded in your device's real bookings:</div>
          <div class="chip-scroll">
            <button class="chip-btn" data-act="ai-q" data-q="total">How many bookings?</button>
            <button class="chip-btn" data-act="ai-q" data-q="popular">Most popular service?</button>
            <button class="chip-btn" data-act="ai-q" data-q="pending">Pending approvals?</button>
            <button class="chip-btn" data-act="ai-q" data-q="cancelled">Cancelled count?</button>
          </div>
          ${state.aiAnswer ? `<div class="card" style="background:var(--primary-soft);border-color:#c7d2fe;color:#1e1b4b">${state.aiAnswer}</div>` : ""}
        </div>
      `}
    `;
  }

  function renderMore(user) {
    return `
      <h2 style="margin:0;font-size:19px">Business Settings, Staff &amp; Data</h2>
      <div class="card stack">
        <div class="card-title" style="margin:0">Business Profile</div>
        <div><label class="field-lbl">Business Name</label><input id="biz-name" value="${esc(db.business.name)}" /></div>
        <div><label class="field-lbl">Industry</label><input id="biz-ind" value="${esc(db.business.industry)}" /></div>
        <button class="btn sm" data-act="save-biz">Update Business Info</button>
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Staff Permissions (${db.staff.length})</div>
        ${db.staff.map((s) => `
          <div style="border-top:1px solid var(--border);padding-top:8px" class="stack">
            <b>${esc(s.name)} <span class="muted">(${esc(s.title)})</span></b>
            <div class="grid2" style="font-size:12px">
              ${[
                ["canViewAllAppointments", "View All Bookings"],
                ["canViewCustomerContact", "View Contacts"],
                ["canManageAvailability", "Edit Hours"],
                ["canEditServices", "Edit Services"],
              ].map(([flag, lbl]) => `
                <label style="display:flex;align-items:center;gap:6px">
                  <input type="checkbox" data-staff-flag="${s.id}:${flag}" ${s[flag] ? "checked" : ""} /> ${lbl}
                </label>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Offline Backup &amp; Account</div>
        <div class="grid2">
          <button class="btn sec" data-act="export-json">Export JSON Backup</button>
          <button class="btn sec" data-act="reset-db">Reset Demo Data</button>
        </div>
        <button class="btn danger full" data-act="delete-me">Delete My Account</button>
      </div>
    `;
  }

  function renderCustomerBook(user) {
    const w = state.wizard;
    const srv = db.services.find((s) => s.id === w.serviceId) || db.services[0];
    const form = db.forms.find((f) => f.id === srv?.formId) || db.forms[0];

    if (w.step === 5) {
      return `
        <div class="card stack" style="text-align:center;padding:24px 16px">
          <span class="badge ok" style="margin:0 auto">Booking Confirmed Offline</span>
          <h2 style="margin:4px 0">#${esc(w.confirmedCode)}</h2>
          <div class="muted">${esc(srv?.name)} · ${esc(w.date)} at ${esc(w.time)}</div>
          <div class="grid2" style="margin-top:10px">
            <button class="btn sec" data-act="dl-ics">Add Calendar (.ics)</button>
            <button class="btn" data-act="go-tab" data-tab="my-bookings">My Bookings →</button>
          </div>
          <button class="btn sec full" data-act="wiz-reset">Book Another Appointment</button>
        </div>
      `;
    }

    const slots = getAvailableSlots(w.date, w.serviceId, w.staffId);
    return `
      <div class="row">
        <div><h2 style="margin:0;font-size:19px">${esc(db.business.name)}</h2><div class="muted">Offline Booking Flow · Step ${w.step} of 4</div></div>
      </div>

      <div class="card stack">
        ${w.step === 1 ? `
          <div class="card-title">1. Select Service &amp; Specialist</div>
          <div class="stack">
            ${db.services.filter((s) => s.isActive).map((s) => `
              <button class="card row" style="text-align:left;cursor:pointer;border-color:${w.serviceId === s.id ? "var(--primary)" : "var(--border)"};background:${w.serviceId === s.id ? "var(--primary-soft)" : "#fff"}" data-act="pick-srv" data-id="${s.id}">
                <div><b>${esc(s.name)}</b><div class="muted">${s.durationMin} min · ${s.priceCents ? `$${(s.priceCents / 100).toFixed(0)}` : "Free"}</div></div>
                <span class="badge">${w.serviceId === s.id ? "Selected" : "Select"}</span>
              </button>
            `).join("")}
          </div>
          <div><label class="field-lbl">Preferred Staff (Optional)</label>
            <select id="wiz-staff"><option value="">Any Available Specialist</option>${db.staff.map((st) => `<option value="${st.id}" ${w.staffId === st.id ? "selected" : ""}>${esc(st.name)}</option>`).join("")}</select>
          </div>
          <button class="btn full" data-act="wiz-next">Continue to Form →</button>
        ` : ""}

        ${w.step === 2 ? `
          <div class="card-title">2. Contact &amp; Custom Intake Form</div>
          <div><label class="field-lbl">Your Name *</label><input id="wiz-name" value="${esc(w.customerName || user.name)}" /></div>
          <div><label class="field-lbl">Email *</label><input id="wiz-email" type="email" value="${esc(w.customerEmail || user.email)}" /></div>
          <div><label class="field-lbl">Phone</label><input id="wiz-phone" value="${esc(w.customerPhone || user.phone || "")}" /></div>
          <div class="divider"></div>
          <div class="stack">${(form?.fields || []).map((f) => renderFieldInput(f, w.answers[f.id], "wiz")).join("")}</div>
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn" data-act="wiz-next">Pick Date &amp; Time →</button></div>
        ` : ""}

        ${w.step === 3 ? `
          <div class="card-title">3. Pick Date &amp; Time Slot</div>
          <div><label class="field-lbl">Appointment Date</label><input id="wiz-date" type="date" value="${esc(w.date)}" /></div>
          ${slots.length === 0 ? `<div class="badge warn">No open slots on this date (blocked/closed/booked). Pick another date.</div>` : `
            <div class="slot-grid">
              ${slots.map((t) => `<button class="slot-btn ${w.time === t ? "active" : ""}" data-act="pick-time" data-t="${t}">${t}</button>`).join("")}
            </div>
          `}
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn" data-act="wiz-next">Review &amp; Confirm →</button></div>
        ` : ""}

        ${w.step === 4 ? `
          <div class="card-title">4. Review &amp; Confirm Appointment</div>
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:12px" class="stack">
            <div><b>Service:</b> ${esc(srv?.name)} (${srv?.durationMin}m)</div>
            <div><b>Date &amp; Time:</b> ${esc(w.date)} at ${esc(w.time)}</div>
            <div><b>Customer:</b> ${esc(w.customerName || user.name)}</div>
            <div class="muted">Cancellation Policy: At least ${srv?.cancellationPolicyHours || 24} hours notice required.</div>
          </div>
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn ok" data-act="wiz-confirm">Confirm Booking ✓</button></div>
        ` : ""}
      </div>
    `;
  }

  function renderCustomerBookings(user) {
    const mine = db.appointments.filter((a) => a.customerId === user.id || a.customerEmail === user.email);
    const filtered = mine.filter((a) => {
      if (state.custTab === "UPCOMING") return ["PENDING", "CONFIRMED"].includes(a.status);
      if (state.custTab === "PAST") return ["COMPLETED", "NO_SHOW"].includes(a.status);
      return ["CANCELLED", "REJECTED"].includes(a.status);
    });

    return `
      <h2 style="margin:0;font-size:19px">My Appointments</h2>
      <div class="grid2" style="grid-template-columns:repeat(3,1fr)">
        ${["UPCOMING", "PAST", "CANCELLED"].map((t) => `<button class="chip-btn ${state.custTab === t ? "active" : ""}" data-act="cust-tab" data-val="${t}">${t}</button>`).join("")}
      </div>

      ${state.rescheduleId ? `
        <div class="card stack" style="border-color:var(--primary)">
          <div class="row"><b>Reschedule Appointment</b><button class="btn sec sm" data-act="close-resch">Cancel</button></div>
          <input id="resch-date" type="date" value="${esc(state.rescheduleDate)}" />
          <div class="slot-grid">
            ${getAvailableSlots(state.rescheduleDate, db.appointments.find((x) => x.id === state.rescheduleId)?.serviceId, "", state.rescheduleId).map((t) =>
              `<button class="slot-btn ${state.rescheduleTime === t ? "active" : ""}" data-act="resch-time" data-t="${t}">${t}</button>`
            ).join("") || `<div class="muted">No slots on this date</div>`}
          </div>
          <button class="btn full" data-act="save-resch">Save New Time</button>
        </div>
      ` : ""}

      <div class="stack">
        ${filtered.map((a) => {
          const srv = db.services.find((s) => s.id === a.serviceId);
          return `<div class="card stack">
            <div class="row">
              <div><b>${esc(srv?.name || "Service")}</b><div class="muted mono">#${esc(a.code)} · ${esc(a.date)} ${esc(a.time)}</div></div>
              <span class="badge">${esc(a.status)}</span>
            </div>
            ${["PENDING", "CONFIRMED"].includes(a.status) ? `
              <div class="row" style="justify-content:flex-start">
                <button class="btn sec sm" data-act="open-resch" data-id="${a.id}">Reschedule</button>
                <button class="btn danger sm" data-act="set-status" data-id="${a.id}" data-status="CANCELLED">Cancel Booking</button>
              </div>
            ` : ""}
          </div>`;
        }).join("") || `<div class="card muted" style="text-align:center">No appointments in this tab.</div>`}
      </div>
    `;
  }

  function renderProfile(user) {
    return `
      <h2 style="margin:0;font-size:19px">My Profile</h2>
      <div class="card stack">
        <div><label class="field-lbl">Full Name</label><input id="prof-name" value="${esc(user.name)}" /></div>
        <div><label class="field-lbl">Phone</label><input id="prof-phone" value="${esc(user.phone || "")}" /></div>
        <button class="btn sm" data-act="save-prof">Save Profile</button>
      </div>
      ${user.role !== "PLATFORM_ADMIN" ? `
        <div class="card stack" style="border-color:#fecdd3">
          <div class="card-title" style="color:#9f1239;margin:0">Account Removal</div>
          <div class="muted">Deletes your account and personal profile stored on this device.</div>
          <button class="btn danger sm" data-act="delete-me">Delete My Account</button>
        </div>
      ` : ""}
    `;
  }

  function renderAdmin() {
    return `
      <h2 style="margin:0;font-size:19px">Platform Admin Console</h2>
      <div class="kpi-grid">
        <div class="kpi"><div class="muted">Businesses</div><div class="kpi-val">1</div></div>
        <div class="kpi"><div class="muted">Users</div><div class="kpi-val">${db.users.length}</div></div>
        <div class="kpi"><div class="muted">Bookings</div><div class="kpi-val">${db.appointments.length}</div></div>
        <div class="kpi"><div class="muted">Mode</div><div class="kpi-val" style="font-size:15px">Offline DB</div></div>
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">SaaS Plans Config</div>
        ${db.plans.map((p) => `
          <div class="row" style="border-top:1px solid var(--border);padding-top:6px">
            <div><b>${esc(p.name)} ($${p.monthlyPrice}/mo)</b><div class="muted">${p.maxBookings} bookings · ${p.maxStaff} staff · ${p.aiLimit} AI calls</div></div>
            <span class="badge">${esc(p.tier)}</span>
          </div>
        `).join("")}
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">User Accounts (${db.users.length})</div>
        ${db.users.map((u) => `
          <div class="row" style="border-top:1px solid var(--border);padding-top:6px">
            <div><b>${esc(u.name)}</b><div class="muted">${esc(u.email)} · ${esc(u.role)}</div></div>
            ${u.role !== "PLATFORM_ADMIN" ? `<button class="btn sec sm" data-act="toggle-user" data-uid="${u.id}">${u.isActive ? "Active" : "Disabled"}</button>` : `<span class="badge">ADMIN</span>`}
          </div>
        `).join("")}
      </div>
    `;
  }

  function getNavTabs(user, st) {
    if (user.role === "PLATFORM_ADMIN") return [["admin", "🛡️", "Admin"]];
    if (user.role === "CUSTOMER") return [["book", "📅", "Book"], ["my-bookings", "🗂️", "Bookings"], ["profile", "👤", "Profile"]];
    if (user.role === "STAFF") {
      const items = [["dashboard", "🏠", "Home"], ["appointments", "📋", "Bookings"], ["calendar", "🗓️", "Calendar"], ["customers", "👥", "CRM"]];
      if (st?.canEditServices) items.push(["services", "💼", "Services"]);
      items.push(["profile", "👤", "Profile"]);
      return items;
    }
    return [["dashboard", "🏠", "Home"], ["appointments", "📋", "Bookings"], ["forms", "📝", "Forms"], ["services", "💼", "Services"], ["ai", "🤖", "AI"], ["more", "⚙️", "More"]];
  }

  function render() {
    const root = document.getElementById("app");
    const user = currentUser();
    if (!user) {
      root.innerHTML = (state.toast ? `<div class="toast">${esc(state.toast)}</div>` : "") + renderAuth();
      bindEvents();
      return;
    }

    const st = staffRecord(user);
    if (!canAccessTab(user, state.tab)) state.tab = defaultTab(user);

    let body = "";
    if (state.tab === "dashboard") body = renderDashboard(user, st);
    else if (state.tab === "appointments") body = renderAppointments(user, st);
    else if (state.tab === "calendar") body = renderCalendar(user, st);
    else if (state.tab === "services") body = renderServices();
    else if (state.tab === "forms") body = renderForms();
    else if (state.tab === "customers") body = renderCustomers(user, st);
    else if (state.tab === "ai") body = renderAiStudio();
    else if (state.tab === "more") body = renderMore(user);
    else if (state.tab === "book") body = renderCustomerBook(user);
    else if (state.tab === "my-bookings") body = renderCustomerBookings(user);
    else if (state.tab === "profile") body = renderProfile(user);
    else if (state.tab === "admin") body = renderAdmin();

    const tabs = getNavTabs(user, st);
    root.innerHTML = `
      ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ""}
      <div class="app-shell">
        <header class="topbar">
          <div class="brand">
            <div class="logo">SC</div>
            <div>
              <div class="brand-title">${esc(db.business.name)}</div>
              <div class="brand-sub">${esc(user.name)} · ${esc(user.role.replace("_", " "))} · Offline</div>
            </div>
          </div>
          <div class="topbar-actions">
            ${user.role === "BUSINESS_OWNER" ? `<button class="btn sec sm" data-act="go-tab" data-tab="calendar">Cal</button><button class="btn sec sm" data-act="go-tab" data-tab="customers">CRM</button>` : ""}
            <button class="btn sec sm" data-act="logout">Switch / Exit</button>
          </div>
        </header>
        <main class="main">${body}</main>
        <nav class="bottom-nav">
          ${tabs.map(([id, ico, lbl]) => `
            <button class="nav-btn ${state.tab === id ? "active" : ""}" data-act="go-tab" data-tab="${id}">
              <span class="nav-ico">${ico}</span><span>${lbl}</span>
            </button>
          `).join("")}
        </nav>
      </div>
    `;
    bindEvents();
  }

  function bindEvents() {
    document.querySelectorAll("[data-act]").forEach((el) => {
      el.addEventListener("click", () => {
        const act = el.getAttribute("data-act");
        const u = currentUser();

        if (act === "auth-mode") { state.authMode = el.getAttribute("data-mode"); render(); }
        else if (act === "quick-login") {
          db.currentUserId = el.getAttribute("data-uid");
          saveDb(db);
          state.tab = defaultTab(currentUser());
          notify(`Signed in as ${currentUser().name}`);
        }
        else if (act === "logout") { db.currentUserId = null; saveDb(db); render(); }
        else if (act === "go-tab") { state.tab = el.getAttribute("data-tab"); render(); }
        else if (act === "appt-filter") { state.apptFilter = el.getAttribute("data-val"); render(); }
        else if (act === "open-appt") { state.selectedApptId = el.getAttribute("data-id"); render(); }
        else if (act === "close-appt") { state.selectedApptId = null; render(); }
        else if (act === "set-status") {
          const a = db.appointments.find((x) => x.id === el.getAttribute("data-id"));
          if (a) { a.status = el.getAttribute("data-status"); saveDb(db); notify(`Updated to ${a.status}`); }
        }
        else if (act === "save-note") {
          const a = db.appointments.find((x) => x.id === el.getAttribute("data-id"));
          const val = document.getElementById("appt-note")?.value || "";
          if (a) { a.internalNotes = val; saveDb(db); notify("Internal note saved"); }
        }
        else if (act === "save-hours") {
          db.business.schedule.startTime = document.getElementById("sch-start").value;
          db.business.schedule.endTime = document.getElementById("sch-end").value;
          db.business.schedule.breakStart = document.getElementById("sch-bstart").value;
          db.business.schedule.breakEnd = document.getElementById("sch-bend").value;
          saveDb(db); notify("Weekly hours saved");
        }
        else if (act === "add-block") {
          const d = document.getElementById("blk-date").value;
          const t = document.getElementById("blk-title").value.trim() || "Blocked Day";
          if (d) { db.business.blockedDates.push({ id: "blk_" + Date.now(), date: d, title: t }); saveDb(db); notify("Blocked date added"); }
        }
        else if (act === "del-block") {
          const id = el.getAttribute("data-id");
          db.business.blockedDates = db.business.blockedDates.filter((b) => b.id !== id);
          saveDb(db); notify("Blocked date removed");
        }
        else if (act === "toggle-srv") {
          const s = db.services.find((x) => x.id === el.getAttribute("data-id"));
          if (s) { s.isActive = !s.isActive; saveDb(db); notify("Service visibility updated"); }
        }
        else if (act === "del-srv") {
          const id = el.getAttribute("data-id");
          db.services = db.services.filter((x) => x.id !== id);
          saveDb(db); notify("Service deleted");
        }
        else if (act === "new-form") {
          const f = { id: "frm_" + Date.now(), title: `Custom Form ${db.forms.length + 1}`, template: "Custom", isPublished: true, fields: JSON.parse(JSON.stringify(TEMPLATES.General)) };
          db.forms.push(f); state.editingFormId = f.id; saveDb(db); notify("Blank form created");
        }
        else if (act === "sel-form") { state.editingFormId = el.getAttribute("data-id"); render(); }
        else if (act === "form-tab") { state.formTab = el.getAttribute("data-val"); render(); }
        else if (act === "load-tpl") {
          const tpl = el.getAttribute("data-tpl");
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          if (frm && TEMPLATES[tpl]) { frm.fields = JSON.parse(JSON.stringify(TEMPLATES[tpl])); saveDb(db); notify(`Loaded ${tpl} template`); }
        }
        else if (act === "add-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const type = document.getElementById("add-ftype").value;
          const label = FIELD_TYPES.find((x) => x[0] === type)?.[1] || "Custom Field";
          if (frm) {
            frm.fields.push({ id: "cf_" + Date.now(), type, label, required: false, options: ["Option 1", "Option 2"] });
            saveDb(db); notify(`Added ${label}`);
          }
        }
        else if (act === "mv-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const idx = Number(el.getAttribute("data-idx"));
          const dir = Number(el.getAttribute("data-dir"));
          const tgt = idx + dir;
          if (frm && tgt >= 0 && tgt < frm.fields.length) {
            [frm.fields[idx], frm.fields[tgt]] = [frm.fields[tgt], frm.fields[idx]];
            saveDb(db); render();
          }
        }
        else if (act === "dup-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const idx = Number(el.getAttribute("data-idx"));
          if (frm && frm.fields[idx]) {
            const copy = JSON.parse(JSON.stringify(frm.fields[idx]));
            copy.id = "cf_" + Date.now();
            copy.label += " (Copy)";
            frm.fields.splice(idx + 1, 0, copy);
            saveDb(db); notify("Field duplicated");
          }
        }
        else if (act === "del-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const idx = Number(el.getAttribute("data-idx"));
          if (frm) { frm.fields.splice(idx, 1); saveDb(db); notify("Field deleted"); }
        }
        else if (act === "save-crm") {
          const email = el.getAttribute("data-email");
          const inp = document.querySelector(`[data-crm-note="${email}"]`);
          db.customerNotes[email] = inp?.value || "";
          saveDb(db); notify("CRM note saved");
        }
        else if (act === "ai-mode") { state.aiMode = el.getAttribute("data-val"); render(); }
        else if (act === "ai-gen") {
          const txt = (document.getElementById("ai-prompt")?.value || "").toLowerCase();
          const base = txt.includes("dental") || txt.includes("clinic") || txt.includes("doctor") ? TEMPLATES.Doctor
            : txt.includes("salon") || txt.includes("hair") ? TEMPLATES.Salon
            : txt.includes("tutor") || txt.includes("school") ? TEMPLATES.Education
            : txt.includes("consult") || txt.includes("tax") ? TEMPLATES.Business
            : TEMPLATES.Fitness;
          state.aiResult = { title: "AI Generated Intake Form", fields: JSON.parse(JSON.stringify(base)) };
          render();
        }
        else if (act === "ai-save-form" && state.aiResult) {
          const nf = { id: "frm_" + Date.now(), title: state.aiResult.title, template: "AI", isPublished: true, fields: state.aiResult.fields };
          db.forms.push(nf); state.editingFormId = nf.id; state.aiResult = null; state.tab = "forms"; saveDb(db); notify("Draft opened in Form Builder");
        }
        else if (act === "ai-q") {
          const q = el.getAttribute("data-q");
          const total = db.appointments.length;
          const pending = db.appointments.filter((a) => a.status === "PENDING").length;
          const cancelled = db.appointments.filter((a) => a.status === "CANCELLED").length;
          const counts = {};
          db.appointments.forEach((a) => { counts[a.serviceId] = (counts[a.serviceId] || 0) + 1; });
          const topId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
          const topSrv = db.services.find((s) => s.id === topId)?.name || "N/A";
          if (q === "total") state.aiAnswer = `You have <b>${total}</b> total appointments recorded locally.`;
          else if (q === "popular") state.aiAnswer = `Your most booked service is <b>${esc(topSrv)}</b>.`;
          else if (q === "pending") state.aiAnswer = `There are <b>${pending}</b> pending appointments awaiting approval.`;
          else state.aiAnswer = `There are <b>${cancelled}</b> cancelled appointments.`;
          render();
        }
        else if (act === "save-biz") {
          db.business.name = document.getElementById("biz-name").value.trim() || db.business.name;
          db.business.industry = document.getElementById("biz-ind").value.trim() || db.business.industry;
          saveDb(db); notify("Business profile updated");
        }
        else if (act === "export-json") {
          downloadText(`slotcraft-backup-${tomorrowIso(0)}.json`, JSON.stringify(db, null, 2), "application/json");
          notify("JSON backup exported");
        }
        else if (act === "reset-db") {
          db = createSeedDb(); saveDb(db); state.tab = "dashboard"; notify("Offline demo database reset");
        }
        else if (act === "pick-srv") { state.wizard.serviceId = el.getAttribute("data-id"); render(); }
        else if (act === "pick-time") { state.wizard.time = el.getAttribute("data-t"); render(); }
        else if (act === "wiz-prev") { state.wizard.step = Math.max(1, state.wizard.step - 1); render(); }
        else if (act === "wiz-next") {
          if (state.wizard.step === 1) {
            state.wizard.staffId = document.getElementById("wiz-staff")?.value || "";
            if (!state.wizard.serviceId) return notify("Please select a service");
          }
          if (state.wizard.step === 2) {
            state.wizard.customerName = document.getElementById("wiz-name")?.value.trim() || u.name;
            state.wizard.customerEmail = document.getElementById("wiz-email")?.value.trim() || u.email;
            state.wizard.customerPhone = document.getElementById("wiz-phone")?.value.trim() || "";
            const srv = db.services.find((s) => s.id === state.wizard.serviceId);
            const frm = db.forms.find((f) => f.id === srv?.formId);
            for (const f of (frm?.fields || [])) {
              if (f.required && !state.wizard.answers[f.id]) return notify(`Please fill required field: ${f.label}`);
            }
          }
          if (state.wizard.step === 3 && !state.wizard.time) return notify("Please choose a time slot");
          state.wizard.step += 1;
          render();
        }
        else if (act === "wiz-confirm") {
          const srv = db.services.find((s) => s.id === state.wizard.serviceId);
          const code = "APT-" + Math.floor(1000 + Math.random() * 9000);
          db.appointments.unshift({
            id: "apt_" + Date.now(),
            code,
            serviceId: state.wizard.serviceId,
            staffId: state.wizard.staffId || "st1",
            customerId: u.id,
            customerName: state.wizard.customerName || u.name,
            customerEmail: state.wizard.customerEmail || u.email,
            customerPhone: state.wizard.customerPhone || "",
            date: state.wizard.date,
            time: state.wizard.time,
            status: srv?.autoConfirm ? "CONFIRMED" : "PENDING",
            answers: { ...state.wizard.answers },
            internalNotes: "",
            createdAt: new Date().toISOString(),
          });
          state.wizard.confirmedCode = code;
          state.wizard.step = 5;
          saveDb(db);
          notify(`Booked #${code}!`);
        }
        else if (act === "wiz-reset") {
          state.wizard = { step: 1, serviceId: db.services[0]?.id || "", staffId: "", date: tomorrowIso(1), time: "", answers: {}, customerName: "", customerEmail: "", customerPhone: "", confirmedCode: "" };
          render();
        }
        else if (act === "dl-ics") {
          const dt = state.wizard.date.replace(/-/g, "");
          const tm = state.wizard.time.replace(":", "") + "00";
          const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:SlotCraft AI Appointment #${state.wizard.confirmedCode}\nDTSTART:${dt}T${tm}\nDURATION:PT45M\nEND:VEVENT\nEND:VCALENDAR`;
          downloadText(`${state.wizard.confirmedCode}.ics`, ics, "text/calendar");
        }
        else if (act === "cust-tab") { state.custTab = el.getAttribute("data-val"); render(); }
        else if (act === "open-resch") {
          const a = db.appointments.find((x) => x.id === el.getAttribute("data-id"));
          if (a) { state.rescheduleId = a.id; state.rescheduleDate = a.date; state.rescheduleTime = ""; render(); }
        }
        else if (act === "close-resch") { state.rescheduleId = null; render(); }
        else if (act === "resch-time") { state.rescheduleTime = el.getAttribute("data-t"); render(); }
        else if (act === "save-resch") {
          const a = db.appointments.find((x) => x.id === state.rescheduleId);
          if (!state.rescheduleTime) return notify("Pick a new time slot");
          if (a) { a.date = state.rescheduleDate; a.time = state.rescheduleTime; saveDb(db); state.rescheduleId = null; notify("Appointment rescheduled"); }
        }
        else if (act === "save-prof") {
          u.name = document.getElementById("prof-name").value.trim() || u.name;
          u.phone = document.getElementById("prof-phone").value.trim();
          saveDb(db); notify("Profile updated");
        }
        else if (act === "delete-me") {
          if (u.role === "PLATFORM_ADMIN") return;
          db.users = db.users.filter((x) => x.id !== u.id);
          db.currentUserId = null;
          saveDb(db);
          notify("Account removed from device");
        }
        else if (act === "toggle-user") {
          const tgt = db.users.find((x) => x.id === el.getAttribute("data-uid"));
          if (tgt) { tgt.isActive = !tgt.isActive; saveDb(db); notify(`User ${tgt.isActive ? "enabled" : "disabled"}`); }
        }
      });
    });

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const em = document.getElementById("login-email").value.trim().toLowerCase();
        const pw = document.getElementById("login-pass").value;
        const found = db.users.find((u) => u.email.toLowerCase() === em && u.password === pw);
        if (!found) return notify("Invalid email or password");
        if (!found.isActive) return notify("Account is disabled");
        db.currentUserId = found.id;
        saveDb(db);
        state.tab = defaultTab(found);
        notify(`Welcome, ${found.name}`);
      });
    }

    const regForm = document.getElementById("reg-form");
    if (regForm) {
      regForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = document.getElementById("reg-email").value.trim().toLowerCase();
        if (db.users.some((u) => u.email.toLowerCase() === email)) return notify("Email already exists");
        const newUser = {
          id: "u_" + Date.now(),
          name: document.getElementById("reg-name").value.trim(),
          email,
          password: document.getElementById("reg-pass").value,
          role: document.getElementById("reg-role").value,
          phone: "",
          isActive: true,
        };
        db.users.push(newUser);
        db.currentUserId = newUser.id;
        saveDb(db);
        state.tab = defaultTab(newUser);
        notify("Account created locally!");
      });
    }

    const srvForm = document.getElementById("srv-form");
    if (srvForm) {
      srvForm.addEventListener("submit", (e) => {
        e.preventDefault();
        db.services.push({
          id: "srv_" + Date.now(),
          name: document.getElementById("srv-name").value.trim(),
          durationMin: Number(document.getElementById("srv-dur").value) || 30,
          priceCents: (Number(document.getElementById("srv-price").value) || 0) * 100,
          bufferAfterMin: Number(document.getElementById("srv-buf").value) || 0,
          cancellationPolicyHours: Number(document.getElementById("srv-cut").value) || 24,
          formId: document.getElementById("srv-frm").value,
          autoConfirm: document.getElementById("srv-auto").checked,
          isActive: true,
        });
        saveDb(db); notify("Service added");
      });
    }

    const apptSearch = document.getElementById("appt-search");
    if (apptSearch) {
      apptSearch.addEventListener("input", () => {
        const pos = apptSearch.selectionStart || apptSearch.value.length;
        state.apptSearch = apptSearch.value;
        render();
        const nextInp = document.getElementById("appt-search");
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(pos, pos);
        }
      });
    }

    const wizDate = document.getElementById("wiz-date");
    if (wizDate) wizDate.addEventListener("change", () => { state.wizard.date = wizDate.value; state.wizard.time = ""; render(); });

    const reschDate = document.getElementById("resch-date");
    if (reschDate) reschDate.addEventListener("change", () => { state.rescheduleDate = reschDate.value; state.rescheduleTime = ""; render(); });

    document.querySelectorAll("[data-field]").forEach((inp) => {
      inp.addEventListener("input", () => {
        if (inp.getAttribute("data-prefix") === "wiz") state.wizard.answers[inp.getAttribute("data-field")] = inp.value;
      });
    });
    document.querySelectorAll("[data-radio]").forEach((inp) => {
      inp.addEventListener("change", () => { state.wizard.answers[inp.getAttribute("data-radio")] = inp.value; });
    });
    document.querySelectorAll("[data-multi]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const fid = inp.getAttribute("data-multi");
        const arr = Array.isArray(state.wizard.answers[fid]) ? state.wizard.answers[fid] : [];
        if (inp.checked && !arr.includes(inp.value)) arr.push(inp.value);
        else if (!inp.checked) state.wizard.answers[fid] = arr.filter((x) => x !== inp.value);
        else state.wizard.answers[fid] = arr;
      });
    });
    document.querySelectorAll("[data-chk]").forEach((inp) => {
      inp.addEventListener("change", () => { state.wizard.answers[inp.getAttribute("data-chk")] = inp.checked; });
    });
    document.querySelectorAll("[data-yn]").forEach((btn) => {
      btn.addEventListener("click", () => { state.wizard.answers[btn.getAttribute("data-yn")] = btn.getAttribute("data-val"); render(); });
    });
    document.querySelectorAll("[data-file]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const name = inp.files?.[0]?.name || "";
        state.wizard.answers[inp.getAttribute("data-file")] = name;
        render();
      });
    });

    document.querySelectorAll("[data-edit-lbl]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const frm = db.forms.find((f) => f.id === state.editingFormId);
        const idx = Number(inp.getAttribute("data-edit-lbl"));
        if (frm?.fields[idx]) { frm.fields[idx].label = inp.value; saveDb(db); }
      });
    });
    document.querySelectorAll("[data-edit-req]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const frm = db.forms.find((f) => f.id === state.editingFormId);
        const idx = Number(inp.getAttribute("data-edit-req"));
        if (frm?.fields[idx]) { frm.fields[idx].required = inp.checked; saveDb(db); }
      });
    });
    document.querySelectorAll("[data-staff-flag]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const [sid, flag] = inp.getAttribute("data-staff-flag").split(":");
        const st = db.staff.find((x) => x.id === sid);
        if (st) { st[flag] = inp.checked; saveDb(db); notify("Staff permission updated"); }
      });
    });
  }

  render();
})();
