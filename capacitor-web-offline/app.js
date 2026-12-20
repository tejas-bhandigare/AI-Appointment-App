(() => {
  const DB_KEY = "slotcraft_offline_clean_v2";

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
      { id: "f1", type: "instructions", label: "Bring any recent prescriptions or reports.", required: false },
      { id: "f2", type: "short_text", label: "Reason for Visit", required: true, placeholder: "e.g. Routine checkup" },
      { id: "f3", type: "yes_no", label: "Any allergies?", required: true },
    ],
    Salon: [
      { id: "s1", type: "single_select", label: "Service Style", required: true, options: ["Haircut & Style", "Coloring", "Facial Spa"] },
      { id: "s2", type: "image_upload", label: "Reference Photo (Optional)", required: false },
    ],
    Fitness: [
      { id: "ft1", type: "dropdown", label: "Fitness Goal", required: true, options: ["Fat Loss", "Muscle Gain", "Mobility & Rehab"] },
      { id: "ft2", type: "single_select", label: "Experience Level", required: true, options: ["Beginner", "Intermediate", "Advanced"] },
    ],
    Business: [
      { id: "b1", type: "short_text", label: "Company Name", required: true },
      { id: "b2", type: "long_text", label: "Topics to Discuss", required: true },
    ],
    Education: [
      { id: "e1", type: "short_text", label: "Student Name", required: true },
      { id: "e2", type: "multi_select", label: "Subjects", required: true, options: ["Math", "Science", "English", "Coding"] },
    ],
    General: [
      { id: "g1", type: "short_text", label: "Appointment Topic", required: true },
      { id: "g2", type: "long_text", label: "Notes (Optional)", required: false },
    ],
  };

  function datePlus(days = 1) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function createCleanDb(withSample = false) {
    const base = {
      currentUserId: "u_owner",
      users: [
        { id: "u_owner", name: "Business Owner", email: "owner@business.local", password: "Owner1234", role: "BUSINESS_OWNER", phone: "", isActive: true },
        { id: "u_staff1", name: "Team Member", email: "staff@business.local", password: "Staff1234", role: "STAFF", phone: "", isActive: true, staffId: "st1" },
        { id: "u_cust1", name: "Customer", email: "customer@example.com", password: "Customer1234", role: "CUSTOMER", phone: "", isActive: true },
        { id: "u_admin", name: "Platform Admin", email: "admin@slotcraft.ai", password: "Admin1234", role: "PLATFORM_ADMIN", phone: "", isActive: true },
      ],
      business: {
        name: "My Business",
        industry: "General Services",
        schedule: { days: [1, 2, 3, 4, 5, 6], startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
        blockedDates: [],
      },
      staff: [
        { id: "st1", userId: "u_staff1", name: "Team Member", title: "Specialist", canViewAllAppointments: true, canViewCustomerContact: true, canManageAvailability: true, canEditServices: false },
      ],
      forms: [
        { id: "frm1", title: "Standard Booking Form", fields: JSON.parse(JSON.stringify(TEMPLATES.General)) },
      ],
      services: [
        { id: "srv1", name: "Consultation", durationMin: 30, priceCents: 0, bufferAfterMin: 10, cancellationPolicyHours: 24, autoConfirm: true, isActive: true, formId: "frm1" },
      ],
      appointments: [],
      customerNotes: {},
      plans: [
        { tier: "FREE", name: "Free", maxBookings: 50, maxStaff: 2 },
        { tier: "PRO", name: "Pro", maxBookings: 500, maxStaff: 10 },
        { tier: "BUSINESS", name: "Business", maxBookings: 5000, maxStaff: 50 },
      ],
    };

    if (withSample) {
      base.business.name = "PeakFit Studio";
      base.business.industry = "Fitness & Wellness";
      base.services = [
        { id: "srv1", name: "Fitness Assessment", durationMin: 45, priceCents: 6000, bufferAfterMin: 10, cancellationPolicyHours: 24, autoConfirm: true, isActive: true, formId: "frm1" },
        { id: "srv2", name: "Rehab Consultation", durationMin: 60, priceCents: 8500, bufferAfterMin: 15, cancellationPolicyHours: 24, autoConfirm: false, isActive: true, formId: "frm1" },
      ];
      base.appointments = [
        { id: "apt1", code: "APT-1024", serviceId: "srv1", staffId: "st1", customerId: "u_cust1", customerName: "Rohan Mehta", customerEmail: "customer@example.com", customerPhone: "+91 98765 11111", date: datePlus(1), time: "10:00", status: "CONFIRMED", answers: {}, internalNotes: "" },
      ];
    }
    return base;
  }

  function loadDb() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const fresh = createCleanDb(false);
    saveDb(fresh);
    return fresh;
  }

  function saveDb(data) {
    localStorage.setItem(DB_KEY, JSON.stringify(data));
  }

  let db = loadDb();
  let state = {
    tab: "home",
    bookingsSub: "list",
    setupSub: "services",
    authMode: "login",
    showDemoLogin: false,
    showAddService: false,
    showAddBlock: false,
    showAddForm: false,
    apptFilter: "ALL",
    selectedApptId: null,
    editingFormId: db.forms[0]?.id || null,
    formTab: "edit",
    wizard: { step: 1, serviceId: db.services[0]?.id || "", staffId: "", date: datePlus(1), time: "", answers: {}, customerName: "", customerEmail: "", customerPhone: "", confirmedCode: "" },
    custTab: "UPCOMING",
    aiPrompt: "",
    aiResult: null,
    aiAnswer: "",
    rescheduleId: null,
    rescheduleDate: datePlus(1),
    rescheduleTime: "",
    toast: "",
  };

  let toastTimer = null;
  function notify(msg) {
    state.toast = msg;
    render();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { state.toast = ""; render(); }, 2600);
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

  function defaultTab(user) {
    if (!user) return "login";
    if (user.role === "PLATFORM_ADMIN") return "admin";
    if (user.role === "CUSTOMER") return "book";
    return "home";
  }

  function parseMin(hhmm) {
    const [h, m] = String(hhmm || "09:00").split(":").map(Number);
    return h * 60 + m;
  }
  function fmtMin(mins) {
    return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }

  function getAvailableSlots(dateStr, serviceId, staffId, ignoreId = null) {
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

    const busyList = db.appointments.filter((a) => {
      if (a.id === ignoreId || a.date !== dateStr) return false;
      if (["CANCELLED", "REJECTED"].includes(a.status)) return false;
      if (staffId && a.staffId && a.staffId !== staffId) return false;
      return true;
    });

    const slots = [];
    for (let t = start; t + dur <= end; t += 30) {
      const slotEnd = t + dur;
      if (brStart >= 0 && t < brEnd && slotEnd > brStart) continue;
      const busy = busyList.some((a) => {
        const aSrv = db.services.find((x) => x.id === a.serviceId);
        const aDur = (aSrv?.durationMin || 30) + (aSrv?.bufferAfterMin || 0);
        const aStart = parseMin(a.time);
        return t < aStart + aDur && slotEnd + buf > aStart;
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
    setTimeout(() => URL.revokeObjectURL(url), 400);
  }

  function renderFieldInput(f, val, prefix = "wiz") {
    const safeVal = val ?? "";
    const reqMark = f.required ? '<span style="color:#e11d48">*</span>' : "";
    if (f.type === "instructions") {
      return `<div class="card" style="background:#eef2ff;border-color:#c7d2fe;padding:10px;font-size:12.5px;color:#3730a3">${esc(f.label)}</div>`;
    }
    let ctrl = "";
    if (f.type === "long_text" || f.type === "address") {
      ctrl = `<textarea rows="2" data-field="${esc(f.id)}" data-prefix="${prefix}" placeholder="${esc(f.placeholder || "")}">${esc(safeVal)}</textarea>`;
    } else if (f.type === "dropdown") {
      const opts = (f.options || ["Option 1", "Option 2"]).map((o) => `<option value="${esc(o)}" ${safeVal === o ? "selected" : ""}>${esc(o)}</option>`).join("");
      ctrl = `<select data-field="${esc(f.id)}" data-prefix="${prefix}"><option value="">Select...</option>${opts}</select>`;
    } else if (f.type === "single_select") {
      ctrl = `<div class="stack" style="gap:6px">` + (f.options || ["Option A", "Option B"]).map((o) =>
        `<label style="display:flex;align-items:center;gap:8px"><input type="radio" name="${prefix}_${esc(f.id)}" value="${esc(o)}" data-radio="${esc(f.id)}" ${safeVal === o ? "checked" : ""}/> ${esc(o)}</label>`
      ).join("") + `</div>`;
    } else if (f.type === "multi_select") {
      const arr = Array.isArray(safeVal) ? safeVal : [];
      ctrl = `<div class="stack" style="gap:6px">` + (f.options || ["Item 1", "Item 2"]).map((o) =>
        `<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" value="${esc(o)}" data-multi="${esc(f.id)}" ${arr.includes(o) ? "checked" : ""}/> ${esc(o)}</label>`
      ).join("") + `</div>`;
    } else if (f.type === "yes_no") {
      ctrl = `<div class="grid2"><button type="button" class="slot-btn ${safeVal === "Yes" ? "active" : ""}" data-yn="${esc(f.id)}" data-val="Yes">Yes</button><button type="button" class="slot-btn ${safeVal === "No" ? "active" : ""}" data-yn="${esc(f.id)}" data-val="No">No</button></div>`;
    } else if (f.type === "checkbox") {
      ctrl = `<label style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-chk="${esc(f.id)}" ${safeVal ? "checked" : ""}/> Confirm</label>`;
    } else if (f.type === "file_upload" || f.type === "image_upload") {
      ctrl = `<input type="file" accept="${f.type === "image_upload" ? "image/*" : "*/*"}" data-file="${esc(f.id)}" />` + (safeVal ? `<div class="muted" style="margin-top:4px">Selected: ${esc(safeVal)}</div>` : "");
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
          <div class="brand">
            <div class="logo">SC</div>
            <div>
              <div class="brand-title">SlotCraft AI</div>
              <div class="brand-sub">Simple Appointment Scheduling</div>
            </div>
          </div>

          <div class="seg-tabs">
            <button class="seg-btn ${!isReg ? "active" : ""}" data-act="auth-mode" data-mode="login">Sign In</button>
            <button class="seg-btn ${isReg ? "active" : ""}" data-act="auth-mode" data-mode="register">Create Account</button>
          </div>

          ${isReg ? `
            <form id="reg-form" class="stack">
              <div><label class="field-lbl">I want to</label>
                <select id="reg-role"><option value="CUSTOMER">Book Appointments (Customer)</option><option value="BUSINESS_OWNER">Manage Bookings (Business Owner)</option></select>
              </div>
              <div><label class="field-lbl">Full Name</label><input id="reg-name" required placeholder="Your Name" /></div>
              <div><label class="field-lbl">Email</label><input id="reg-email" type="email" required placeholder="you@example.com" /></div>
              <div><label class="field-lbl">Password</label><input id="reg-pass" type="password" required placeholder="Password" /></div>
              <button class="btn full" type="submit">Continue</button>
            </form>
          ` : `
            <form id="login-form" class="stack">
              <div><label class="field-lbl">Email</label><input id="login-email" type="email" required placeholder="owner@business.local" /></div>
              <div><label class="field-lbl">Password</label><input id="login-pass" type="password" required placeholder="Password" /></div>
              <button class="btn full" type="submit">Sign In</button>
            </form>
            <button class="btn sec full sm" data-act="toggle-demo">${state.showDemoLogin ? "Hide Role Switcher" : "Switch Role Quickly"}</button>
            ${state.showDemoLogin ? `
              <div class="stack" style="gap:6px">
                ${db.users.map((u) => `
                  <button class="btn sec full sm" style="justify-content:space-between" data-act="quick-login" data-uid="${u.id}">
                    <span>${esc(u.name)}</span>
                    <span class="badge neutral">${esc(u.role.replace("_", " "))}</span>
                  </button>
                `).join("")}
              </div>
            ` : ""}
          `}
        </div>
      </div>
    `;
  }

  function renderHome(user, st) {
    const visible = (!st || st.canViewAllAppointments) ? db.appointments : db.appointments.filter((a) => a.staffId === st.id);
    const todayStr = datePlus(0);
    const todayCount = visible.filter((a) => a.date === todayStr && a.status !== "CANCELLED").length;
    const pendingCount = visible.filter((a) => a.status === "PENDING").length;
    const activeAppts = visible.filter((a) => ["PENDING", "CONFIRMED"].includes(a.status)).slice(0, 4);

    return `
      <div class="row">
        <div>
          <h1 class="page-title">${st ? "Today's Schedule" : "Overview"}</h1>
          <div class="muted">${st ? "Assigned appointments" : esc(db.business.name)}</div>
        </div>
        ${!st ? `<button class="btn sm" data-act="go-tab" data-tab="book">+ Book</button>` : ""}
      </div>

      <div class="kpi-grid">
        <div class="kpi"><div class="muted">Today's Bookings</div><div class="kpi-val">${todayCount}</div></div>
        <div class="kpi"><div class="muted">Needs Approval</div><div class="kpi-val" style="color:${pendingCount ? "#d97706" : "#059669"}">${pendingCount}</div></div>
      </div>

      ${activeAppts.length === 0 ? `
        <div class="card empty">
          <div style="font-weight:700;color:var(--text);margin-bottom:4px">No appointments yet</div>
          <div>Tap <b>+ Book</b> above to schedule your first appointment or use <b>Setup</b> to add services.</div>
        </div>
      ` : `
        <div class="stack">
          ${activeAppts.map((a) => {
            const srv = db.services.find((s) => s.id === a.serviceId);
            return `
              <div class="card row" style="cursor:pointer" data-act="open-appt-from-home" data-id="${a.id}">
                <div>
                  <div style="font-weight:700">${esc(a.customerName)}</div>
                  <div class="muted">${esc(srv?.name || "Service")} · ${esc(a.date)} at ${esc(a.time)}</div>
                </div>
                <span class="badge ${a.status === "CONFIRMED" ? "ok" : "warn"}">${esc(a.status)}</span>
              </div>
            `;
          }).join("")}
        </div>
      `}
    `;
  }

  function renderBookingsWorkspace(user, st) {
    const canEditHours = !st || st.canManageAvailability;
    const hideContact = st && !st.canViewCustomerContact;
    const visible = (!st || st.canViewAllAppointments) ? db.appointments : db.appointments.filter((a) => a.staffId === st.id);
    const list = state.apptFilter === "ALL" ? visible : visible.filter((a) => a.status === state.apptFilter);
    const selected = visible.find((a) => a.id === state.selectedApptId);
    const sch = db.business.schedule;

    return `
      <div class="row">
        <h1 class="page-title">Bookings</h1>
        ${!st ? `<button class="btn sm" data-act="go-tab" data-tab="book">+ New</button>` : ""}
      </div>

      <div class="seg-tabs">
        <button class="seg-btn ${state.bookingsSub === "list" ? "active" : ""}" data-act="bk-sub" data-val="list">Appointments</button>
        <button class="seg-btn ${state.bookingsSub === "hours" ? "active" : ""}" data-act="bk-sub" data-val="hours">Hours &amp; Holidays</button>
      </div>

      ${state.bookingsSub === "list" ? `
        <div class="chip-scroll">
          ${["ALL", "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((f) =>
            `<button class="chip-btn ${state.apptFilter === f ? "active" : ""}" data-act="appt-filter" data-val="${f}">${f}</button>`
          ).join("")}
        </div>

        ${selected ? `
          <div class="card stack" style="border-color:var(--primary)">
            <div class="row">
              <div>
                <div style="font-weight:800;font-size:16px">${esc(selected.customerName)}</div>
                <div class="muted">${esc(selected.date)} at ${esc(selected.time)} · #${esc(selected.code)}</div>
              </div>
              <button class="btn sec sm" data-act="close-appt">Close</button>
            </div>
            ${hideContact ? `<div class="muted">Customer contact details are hidden.</div>` : `
              <div class="muted">${esc(selected.customerEmail)} ${selected.customerPhone ? "· " + esc(selected.customerPhone) : ""}</div>
              ${Object.keys(selected.answers || {}).length ? `
                <div style="background:#f8fafc;border-radius:10px;padding:10px;font-size:12.5px">
                  ${Object.entries(selected.answers).map(([k, v]) => `<div>• ${esc(Array.isArray(v) ? v.join(", ") : v)}</div>`).join("")}
                </div>
              ` : ""}
              <div>
                <label class="field-lbl">Note</label>
                <div class="row">
                  <input id="appt-note" value="${esc(selected.internalNotes || "")}" placeholder="Optional private note" style="flex:1" />
                  <button class="btn sm" data-act="save-note" data-id="${selected.id}">Save</button>
                </div>
              </div>
            `}
            <div class="row" style="justify-content:flex-start">
              ${selected.status === "PENDING" ? `<button class="btn ok sm" data-act="set-status" data-id="${selected.id}" data-status="CONFIRMED">Accept</button>` : ""}
              ${selected.status === "CONFIRMED" ? `<button class="btn sm" data-act="set-status" data-id="${selected.id}" data-status="COMPLETED">Complete</button>` : ""}
              ${!["CANCELLED", "COMPLETED"].includes(selected.status) ? `<button class="btn danger sm" data-act="set-status" data-id="${selected.id}" data-status="CANCELLED">Cancel</button>` : ""}
            </div>
          </div>
        ` : ""}

        ${list.length === 0 ? `<div class="card empty">No appointments found.</div>` : `
          <div class="stack">
            ${list.map((a) => {
              const srv = db.services.find((s) => s.id === a.serviceId);
              return `
                <div class="card row" style="cursor:pointer" data-act="open-appt" data-id="${a.id}">
                  <div>
                    <div style="font-weight:700">${esc(a.customerName)}</div>
                    <div class="muted">${esc(srv?.name || "Service")} · ${esc(a.date)} ${esc(a.time)}</div>
                  </div>
                  <span class="badge ${a.status === "CONFIRMED" ? "ok" : a.status === "PENDING" ? "warn" : a.status === "CANCELLED" ? "err" : "neutral"}">${esc(a.status)}</span>
                </div>
              `;
            }).join("")}
          </div>
        `}
      ` : `
        <div class="card stack">
          <div class="card-title" style="margin:0">Open Hours</div>
          <div class="grid2">
            <div><label class="field-lbl">Open</label><input id="sch-start" type="time" value="${esc(sch.startTime)}" ${canEditHours ? "" : "disabled"} /></div>
            <div><label class="field-lbl">Close</label><input id="sch-end" type="time" value="${esc(sch.endTime)}" ${canEditHours ? "" : "disabled"} /></div>
            <div><label class="field-lbl">Break Start</label><input id="sch-bstart" type="time" value="${esc(sch.breakStart)}" ${canEditHours ? "" : "disabled"} /></div>
            <div><label class="field-lbl">Break End</label><input id="sch-bend" type="time" value="${esc(sch.breakEnd)}" ${canEditHours ? "" : "disabled"} /></div>
          </div>
          ${canEditHours ? `<button class="btn full" data-act="save-hours">Save Hours</button>` : `<div class="muted">Editing hours is locked by business owner.</div>`}
        </div>

        <div class="card stack">
          <div class="row">
            <div class="card-title" style="margin:0">Holidays &amp; Off Days</div>
            ${canEditHours ? `<button class="btn sec sm" data-act="toggle-block">${state.showAddBlock ? "Close" : "+ Add Off Day"}</button>` : ""}
          </div>
          ${state.showAddBlock && canEditHours ? `
            <div class="grid2">
              <input id="blk-date" type="date" value="${datePlus(3)}" />
              <input id="blk-title" placeholder="Reason" />
            </div>
            <button class="btn sm" data-act="add-block">Save Off Day</button>
          ` : ""}
          ${db.business.blockedDates.length === 0 ? `<div class="muted">No holidays or blocked dates added.</div>` : db.business.blockedDates.map((b) => `
            <div class="row" style="border-top:1px solid var(--border);padding-top:8px">
              <span><b>${esc(b.date)}</b> — ${esc(b.title)}</span>
              ${canEditHours ? `<button class="btn danger sm" data-act="del-block" data-id="${b.id}">Remove</button>` : ""}
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  function renderSetupWorkspace(user, st) {
    const sub = st ? (state.setupSub === "services" && !st.canEditServices ? "customers" : state.setupSub) : state.setupSub;
    const hideContact = st && !st.canViewCustomerContact;
    const form = db.forms.find((f) => f.id === state.editingFormId) || db.forms[0];

    const custMap = {};
    db.appointments.forEach((a) => {
      if (!custMap[a.customerEmail]) custMap[a.customerEmail] = { name: a.customerName, email: a.customerEmail, count: 0 };
      custMap[a.customerEmail].count += 1;
    });
    const customers = Object.values(custMap);

    return `
      <h1 class="page-title">Setup &amp; People</h1>

      <div class="seg-tabs">
        ${(!st || st.canEditServices) ? `<button class="seg-btn ${sub === "services" ? "active" : ""}" data-act="set-sub" data-val="services">Services</button>` : ""}
        ${!st ? `<button class="seg-btn ${sub === "forms" ? "active" : ""}" data-act="set-sub" data-val="forms">Forms</button>` : ""}
        <button class="seg-btn ${sub === "customers" ? "active" : ""}" data-act="set-sub" data-val="customers">Customers</button>
        ${!st ? `<button class="seg-btn ${sub === "staff" ? "active" : ""}" data-act="set-sub" data-val="staff">Staff</button>` : ""}
      </div>

      ${sub === "services" ? `
        <div class="row">
          <div class="muted">${db.services.length} service(s)</div>
          <button class="btn sm" data-act="toggle-srv-add">${state.showAddService ? "Cancel" : "+ Add Service"}</button>
        </div>

        ${state.showAddService ? `
          <form id="srv-form" class="card stack">
            <input id="srv-name" required placeholder="Service Name" />
            <div class="grid2">
              <div><label class="field-lbl">Duration (min)</label><input id="srv-dur" type="number" value="45" min="10" /></div>
              <div><label class="field-lbl">Price ($)</label><input id="srv-price" type="number" value="0" min="0" /></div>
            </div>
            <div><label class="field-lbl">Intake Form</label>
              <select id="srv-frm">${db.forms.map((f) => `<option value="${f.id}">${esc(f.title)}</option>`).join("")}</select>
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px"><input type="checkbox" id="srv-auto" checked /> Confirm bookings automatically</label>
            <button class="btn full" type="submit">Save Service</button>
          </form>
        ` : ""}

        <div class="stack">
          ${db.services.map((s) => `
            <div class="card row">
              <div>
                <div style="font-weight:700">${esc(s.name)}</div>
                <div class="muted">${s.durationMin} min · ${s.priceCents ? "$" + (s.priceCents / 100).toFixed(0) : "Free"}</div>
              </div>
              <div class="row">
                <button class="btn sec sm" data-act="toggle-srv" data-id="${s.id}">${s.isActive ? "Active" : "Paused"}</button>
                <button class="btn danger sm" data-act="del-srv" data-id="${s.id}">Delete</button>
              </div>
            </div>
          `).join("")}
        </div>
      ` : ""}

      ${sub === "forms" && form ? `
        <div class="row">
          <div class="chip-scroll" style="flex:1">
            ${db.forms.map((f) => `<button class="chip-btn ${f.id === form.id ? "active" : ""}" data-act="sel-form" data-id="${f.id}">${esc(f.title)}</button>`).join("")}
          </div>
          <button class="btn sm" data-act="new-form">+ New</button>
        </div>

        <div class="card stack">
          <div class="row">
            <div style="font-weight:700">${esc(form.title)}</div>
            <div class="grid2" style="width:150px">
              <button class="chip-btn ${state.formTab === "edit" ? "active" : ""}" data-act="form-tab" data-val="edit">Edit</button>
              <button class="chip-btn ${state.formTab === "preview" ? "active" : ""}" data-act="form-tab" data-val="preview">Preview</button>
            </div>
          </div>

          ${state.formTab === "preview" ? `
            <div class="stack">${form.fields.map((fld) => renderFieldInput(fld, "", "prev")).join("")}</div>
          ` : `
            <div class="chip-scroll">
              ${Object.keys(TEMPLATES).map((t) => `<button class="chip-btn" data-act="load-tpl" data-tpl="${t}">${t}</button>`).join("")}
            </div>

            <div class="row">
              <select id="add-ftype" style="flex:1">${FIELD_TYPES.map(([k, lbl]) => `<option value="${k}">${lbl}</option>`).join("")}</select>
              <button class="btn sm" data-act="add-field">+ Add Field</button>
            </div>

            <div class="stack">
              ${form.fields.map((fld, idx) => `
                <div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:#f8fafc" class="stack">
                  <div class="row">
                    <span class="badge neutral">${esc(fld.type)}</span>
                    <div class="row" style="gap:4px">
                      <button class="btn sec sm" data-act="mv-field" data-idx="${idx}" data-dir="-1">▲</button>
                      <button class="btn sec sm" data-act="mv-field" data-idx="${idx}" data-dir="1">▼</button>
                      <button class="btn danger sm" data-act="del-field" data-idx="${idx}">✕</button>
                    </div>
                  </div>
                  <input data-edit-lbl="${idx}" value="${esc(fld.label)}" />
                  <label style="display:flex;align-items:center;gap:6px;font-size:12.5px">
                    <input type="checkbox" data-edit-req="${idx}" ${fld.required ? "checked" : ""} /> Required
                  </label>
                </div>
              `).join("")}
            </div>
          `}
        </div>
      ` : ""}

      ${sub === "customers" ? `
        ${customers.length === 0 ? `<div class="card empty">Customers will appear here after your first booking.</div>` : `
          <div class="stack">
            ${customers.map((c) => `
              <div class="card stack">
                <div class="row">
                  <div>
                    <div style="font-weight:700">${esc(c.name)}</div>
                    <div class="muted">${hideContact ? "Contact hidden" : esc(c.email)}</div>
                  </div>
                  <span class="badge ${c.count >= 2 ? "ok" : "neutral"}">${c.count} Visit${c.count > 1 ? "s" : ""}</span>
                </div>
                ${!hideContact ? `
                  <div class="row">
                    <input data-crm-note="${esc(c.email)}" value="${esc(db.customerNotes[c.email] || "")}" placeholder="Customer note..." style="flex:1" />
                    <button class="btn sm" data-act="save-crm" data-email="${esc(c.email)}">Save</button>
                  </div>
                ` : ""}
              </div>
            `).join("")}
          </div>
        `}
      ` : ""}

      ${sub === "staff" ? `
        <div class="stack">
          ${db.staff.map((s) => `
            <div class="card stack">
              <div style="font-weight:700">${esc(s.name)} <span class="muted">(${esc(s.title)})</span></div>
              <div class="grid2" style="font-size:12.5px">
                ${[
                  ["canViewAllAppointments", "All Bookings"],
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
      ` : ""}
    `;
  }

  function renderMoreWorkspace() {
    return `
      <h1 class="page-title">More &amp; AI Helper</h1>

      <div class="card stack">
        <div class="card-title" style="margin:0">AI Form Builder Assistant</div>
        <textarea id="ai-prompt" rows="2" placeholder="Describe your business (e.g. Dental clinic patient intake)..."></textarea>
        <button class="btn full" data-act="ai-gen">Generate Form</button>
        ${state.aiResult ? `
          <div style="background:var(--primary-soft);border-radius:10px;padding:10px;font-size:12.5px">
            <b>${esc(state.aiResult.title)}</b> (${state.aiResult.fields.length} fields)
          </div>
          <button class="btn ok full" data-act="ai-save-form">Open in Form Builder →</button>
        ` : ""}
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Business Details</div>
        <div><label class="field-lbl">Business Name</label><input id="biz-name" value="${esc(db.business.name)}" /></div>
        <div><label class="field-lbl">Industry</label><input id="biz-ind" value="${esc(db.business.industry)}" /></div>
        <button class="btn sm" data-act="save-biz">Save Details</button>
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Data &amp; Demo Controls</div>
        <div class="grid2">
          <button class="btn sec" data-act="export-json">Export JSON</button>
          <button class="btn sec" data-act="load-sample">Load Sample Data</button>
        </div>
        <button class="btn sec full" data-act="reset-clean">Clear All &amp; Start Fresh</button>
      </div>
    `;
  }

  function renderCustomerBook(user) {
    const w = state.wizard;
    const srv = db.services.find((s) => s.id === w.serviceId) || db.services[0];
    const form = db.forms.find((f) => f.id === srv?.formId) || db.forms[0];

    if (w.step === 5) {
      return `
        <div class="card stack" style="text-align:center;padding:26px 18px">
          <span class="badge ok" style="margin:0 auto">Confirmed</span>
          <h2 style="margin:4px 0">#${esc(w.confirmedCode)}</h2>
          <div class="muted">${esc(srv?.name)} · ${esc(w.date)} at ${esc(w.time)}</div>
          <div class="grid2" style="margin-top:8px">
            <button class="btn sec" data-act="dl-ics">Save Calendar (.ics)</button>
            <button class="btn" data-act="go-tab" data-tab="${user.role === "CUSTOMER" ? "my-bookings" : "bookings"}">View Bookings</button>
          </div>
          <button class="btn sec full" data-act="wiz-reset">Book Another</button>
        </div>
      `;
    }

    const slots = getAvailableSlots(w.date, w.serviceId, w.staffId);
    return `
      <div class="row">
        <div>
          <h1 class="page-title">Book Appointment</h1>
          <div class="muted">Step ${w.step} of 4 · ${esc(db.business.name)}</div>
        </div>
      </div>

      <div class="card stack">
        ${w.step === 1 ? `
          <div class="card-title">1. Choose Service</div>
          <div class="stack">
            ${db.services.filter((s) => s.isActive).map((s) => `
              <button class="card row" style="text-align:left;cursor:pointer;border-color:${w.serviceId === s.id ? "var(--primary)" : "var(--border)"};background:${w.serviceId === s.id ? "var(--primary-soft)" : "#fff"}" data-act="pick-srv" data-id="${s.id}">
                <div><b>${esc(s.name)}</b><div class="muted">${s.durationMin} min · ${s.priceCents ? `$${(s.priceCents / 100).toFixed(0)}` : "Free"}</div></div>
                <span class="badge">${w.serviceId === s.id ? "Selected" : "Choose"}</span>
              </button>
            `).join("")}
          </div>
          <button class="btn full" data-act="wiz-next">Next: Your Details →</button>
        ` : ""}

        ${w.step === 2 ? `
          <div class="card-title">2. Your Details</div>
          <div><label class="field-lbl">Name *</label><input id="wiz-name" value="${esc(w.customerName || (user.role === "CUSTOMER" ? user.name : ""))}" placeholder="Customer Name" /></div>
          <div><label class="field-lbl">Email *</label><input id="wiz-email" type="email" value="${esc(w.customerEmail || (user.role === "CUSTOMER" ? user.email : ""))}" placeholder="email@example.com" /></div>
          <div><label class="field-lbl">Phone</label><input id="wiz-phone" value="${esc(w.customerPhone || "")}" placeholder="Optional phone" /></div>
          <div class="divider"></div>
          <div class="stack">${(form?.fields || []).map((f) => renderFieldInput(f, w.answers[f.id], "wiz")).join("")}</div>
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn" data-act="wiz-next">Next: Time →</button></div>
        ` : ""}

        ${w.step === 3 ? `
          <div class="card-title">3. Pick Date &amp; Time</div>
          <input id="wiz-date" type="date" value="${esc(w.date)}" />
          ${slots.length === 0 ? `<div class="muted">No available slots on this date.</div>` : `
            <div class="slot-grid">
              ${slots.map((t) => `<button class="slot-btn ${w.time === t ? "active" : ""}" data-act="pick-time" data-t="${t}">${t}</button>`).join("")}
            </div>
          `}
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn" data-act="wiz-next">Review →</button></div>
        ` : ""}

        ${w.step === 4 ? `
          <div class="card-title">4. Confirm Booking</div>
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:12px;padding:12px" class="stack">
            <div><b>Service:</b> ${esc(srv?.name)} (${srv?.durationMin}m)</div>
            <div><b>When:</b> ${esc(w.date)} at ${esc(w.time)}</div>
            <div><b>Name:</b> ${esc(w.customerName)}</div>
          </div>
          <div class="grid2"><button class="btn sec" data-act="wiz-prev">← Back</button><button class="btn ok" data-act="wiz-confirm">Confirm ✓</button></div>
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
      <h1 class="page-title">My Appointments</h1>
      <div class="seg-tabs">
        ${["UPCOMING", "PAST", "CANCELLED"].map((t) => `<button class="seg-btn ${state.custTab === t ? "active" : ""}" data-act="cust-tab" data-val="${t}">${t}</button>`).join("")}
      </div>

      ${state.rescheduleId ? `
        <div class="card stack" style="border-color:var(--primary)">
          <div class="row"><b>Pick New Time</b><button class="btn sec sm" data-act="close-resch">Close</button></div>
          <input id="resch-date" type="date" value="${esc(state.rescheduleDate)}" />
          <div class="slot-grid">
            ${getAvailableSlots(state.rescheduleDate, db.appointments.find((x) => x.id === state.rescheduleId)?.serviceId, "", state.rescheduleId).map((t) =>
              `<button class="slot-btn ${state.rescheduleTime === t ? "active" : ""}" data-act="resch-time" data-t="${t}">${t}</button>`
            ).join("") || `<div class="muted">No open slots</div>`}
          </div>
          <button class="btn full" data-act="save-resch">Update Appointment</button>
        </div>
      ` : ""}

      ${filtered.length === 0 ? `<div class="card empty">No appointments here yet.</div>` : `
        <div class="stack">
          ${filtered.map((a) => {
            const srv = db.services.find((s) => s.id === a.serviceId);
            return `<div class="card stack">
              <div class="row">
                <div><b>${esc(srv?.name || "Service")}</b><div class="muted">${esc(a.date)} at ${esc(a.time)} · #${esc(a.code)}</div></div>
                <span class="badge">${esc(a.status)}</span>
              </div>
              ${["PENDING", "CONFIRMED"].includes(a.status) ? `
                <div class="row" style="justify-content:flex-start">
                  <button class="btn sec sm" data-act="open-resch" data-id="${a.id}">Reschedule</button>
                  <button class="btn danger sm" data-act="set-status" data-id="${a.id}" data-status="CANCELLED">Cancel</button>
                </div>
              ` : ""}
            </div>`;
          }).join("")}
        </div>
      `}
    `;
  }

  function renderProfile(user) {
    return `
      <h1 class="page-title">My Profile</h1>
      <div class="card stack">
        <div><label class="field-lbl">Full Name</label><input id="prof-name" value="${esc(user.name)}" /></div>
        <div><label class="field-lbl">Phone</label><input id="prof-phone" value="${esc(user.phone || "")}" /></div>
        <button class="btn sm" data-act="save-prof">Save Profile</button>
      </div>
      ${user.role !== "PLATFORM_ADMIN" ? `
        <div class="card stack" style="border-color:#fecdd3">
          <div class="card-title" style="color:#9f1239;margin:0">Delete Account</div>
          <div class="muted">Permanently deletes your profile stored on this phone.</div>
          <button class="btn danger sm" data-act="delete-me">Delete My Account</button>
        </div>
      ` : ""}
    `;
  }

  function renderAdmin() {
    return `
      <h1 class="page-title">Platform Admin</h1>
      <div class="kpi-grid">
        <div class="kpi"><div class="muted">Users</div><div class="kpi-val">${db.users.length}</div></div>
        <div class="kpi"><div class="muted">Bookings</div><div class="kpi-val">${db.appointments.length}</div></div>
      </div>

      <div class="card stack">
        <div class="card-title" style="margin:0">Users</div>
        ${db.users.map((u) => `
          <div class="row" style="border-top:1px solid var(--border);padding-top:8px">
            <div><b>${esc(u.name)}</b><div class="muted">${esc(u.role)}</div></div>
            ${u.role !== "PLATFORM_ADMIN" ? `<button class="btn sec sm" data-act="toggle-user" data-uid="${u.id}">${u.isActive ? "Active" : "Disabled"}</button>` : `<span class="badge">Admin</span>`}
          </div>
        `).join("")}
      </div>
    `;
  }

  function getNavTabs(user) {
    if (user.role === "PLATFORM_ADMIN") return [["admin", "🛡️", "Admin"]];
    if (user.role === "CUSTOMER") return [["book", "📅", "Book"], ["my-bookings", "🗂️", "Bookings"], ["profile", "👤", "Profile"]];
    if (user.role === "STAFF") return [["home", "🏠", "Home"], ["bookings", "📅", "Bookings"], ["setup", "👥", "People"], ["profile", "👤", "Profile"]];
    return [["home", "🏠", "Home"], ["bookings", "📅", "Bookings"], ["setup", "🛠️", "Setup"], ["more", "⚙️", "More"]];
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
    const tabs = getNavTabs(user);
    const valid = tabs.map((t) => t[0]).concat(["book"]);
    if (!valid.includes(state.tab)) state.tab = defaultTab(user);

    let body = "";
    if (state.tab === "home") body = renderHome(user, st);
    else if (state.tab === "bookings") body = renderBookingsWorkspace(user, st);
    else if (state.tab === "setup") body = renderSetupWorkspace(user, st);
    else if (state.tab === "more") body = renderMoreWorkspace();
    else if (state.tab === "book") body = renderCustomerBook(user);
    else if (state.tab === "my-bookings") body = renderCustomerBookings(user);
    else if (state.tab === "profile") body = renderProfile(user);
    else if (state.tab === "admin") body = renderAdmin();

    root.innerHTML = `
      ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ""}
      <div class="app-shell">
        <header class="topbar">
          <div class="brand">
            <div class="logo">SC</div>
            <div>
              <div class="brand-title">SlotCraft AI</div>
              <div class="brand-sub">${esc(user.name)}</div>
            </div>
          </div>
          <button class="btn sec sm" data-act="logout">Switch Account</button>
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
        else if (act === "toggle-demo") { state.showDemoLogin = !state.showDemoLogin; render(); }
        else if (act === "quick-login") {
          db.currentUserId = el.getAttribute("data-uid");
          saveDb(db);
          state.tab = defaultTab(currentUser());
          notify(`Signed in as ${currentUser().name}`);
        }
        else if (act === "logout") { db.currentUserId = null; saveDb(db); render(); }
        else if (act === "go-tab") { state.tab = el.getAttribute("data-tab"); render(); }
        else if (act === "bk-sub") { state.bookingsSub = el.getAttribute("data-val"); render(); }
        else if (act === "set-sub") { state.setupSub = el.getAttribute("data-val"); render(); }
        else if (act === "appt-filter") { state.apptFilter = el.getAttribute("data-val"); render(); }
        else if (act === "open-appt") { state.selectedApptId = el.getAttribute("data-id"); render(); }
        else if (act === "open-appt-from-home") { state.selectedApptId = el.getAttribute("data-id"); state.tab = "bookings"; state.bookingsSub = "list"; render(); }
        else if (act === "close-appt") { state.selectedApptId = null; render(); }
        else if (act === "set-status") {
          const a = db.appointments.find((x) => x.id === el.getAttribute("data-id"));
          if (a) { a.status = el.getAttribute("data-status"); saveDb(db); notify(`Marked ${a.status}`); }
        }
        else if (act === "save-note") {
          const a = db.appointments.find((x) => x.id === el.getAttribute("data-id"));
          if (a) { a.internalNotes = document.getElementById("appt-note")?.value || ""; saveDb(db); notify("Note saved"); }
        }
        else if (act === "save-hours") {
          db.business.schedule.startTime = document.getElementById("sch-start").value;
          db.business.schedule.endTime = document.getElementById("sch-end").value;
          db.business.schedule.breakStart = document.getElementById("sch-bstart").value;
          db.business.schedule.breakEnd = document.getElementById("sch-bend").value;
          saveDb(db); notify("Hours saved");
        }
        else if (act === "toggle-block") { state.showAddBlock = !state.showAddBlock; render(); }
        else if (act === "add-block") {
          const d = document.getElementById("blk-date").value;
          const t = document.getElementById("blk-title").value.trim() || "Closed";
          if (d) { db.business.blockedDates.push({ id: "blk_" + Date.now(), date: d, title: t }); state.showAddBlock = false; saveDb(db); notify("Off day added"); }
        }
        else if (act === "del-block") {
          const id = el.getAttribute("data-id");
          db.business.blockedDates = db.business.blockedDates.filter((b) => b.id !== id);
          saveDb(db); notify("Removed");
        }
        else if (act === "toggle-srv-add") { state.showAddService = !state.showAddService; render(); }
        else if (act === "toggle-srv") {
          const s = db.services.find((x) => x.id === el.getAttribute("data-id"));
          if (s) { s.isActive = !s.isActive; saveDb(db); notify("Updated"); }
        }
        else if (act === "del-srv") {
          const id = el.getAttribute("data-id");
          db.services = db.services.filter((x) => x.id !== id);
          saveDb(db); notify("Service deleted");
        }
        else if (act === "new-form") {
          const f = { id: "frm_" + Date.now(), title: `Form ${db.forms.length + 1}`, fields: JSON.parse(JSON.stringify(TEMPLATES.General)) };
          db.forms.push(f); state.editingFormId = f.id; saveDb(db); notify("Form created");
        }
        else if (act === "sel-form") { state.editingFormId = el.getAttribute("data-id"); render(); }
        else if (act === "form-tab") { state.formTab = el.getAttribute("data-val"); render(); }
        else if (act === "load-tpl") {
          const tpl = el.getAttribute("data-tpl");
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          if (frm && TEMPLATES[tpl]) { frm.fields = JSON.parse(JSON.stringify(TEMPLATES[tpl])); saveDb(db); notify(`Loaded ${tpl}`); }
        }
        else if (act === "add-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const type = document.getElementById("add-ftype").value;
          const label = FIELD_TYPES.find((x) => x[0] === type)?.[1] || "Field";
          if (frm) { frm.fields.push({ id: "cf_" + Date.now(), type, label, required: false, options: ["Option 1", "Option 2"] }); saveDb(db); notify("Field added"); }
        }
        else if (act === "mv-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          const idx = Number(el.getAttribute("data-idx"));
          const tgt = idx + Number(el.getAttribute("data-dir"));
          if (frm && tgt >= 0 && tgt < frm.fields.length) { [frm.fields[idx], frm.fields[tgt]] = [frm.fields[tgt], frm.fields[idx]]; saveDb(db); render(); }
        }
        else if (act === "del-field") {
          const frm = db.forms.find((f) => f.id === state.editingFormId);
          if (frm) { frm.fields.splice(Number(el.getAttribute("data-idx")), 1); saveDb(db); notify("Field removed"); }
        }
        else if (act === "save-crm") {
          const email = el.getAttribute("data-email");
          const inp = document.querySelector(`[data-crm-note="${email}"]`);
          db.customerNotes[email] = inp?.value || "";
          saveDb(db); notify("Note saved");
        }
        else if (act === "ai-gen") {
          const txt = (document.getElementById("ai-prompt")?.value || "").toLowerCase();
          const base = txt.includes("dental") || txt.includes("clinic") || txt.includes("doctor") ? TEMPLATES.Doctor
            : txt.includes("salon") || txt.includes("hair") ? TEMPLATES.Salon
            : txt.includes("tutor") || txt.includes("school") ? TEMPLATES.Education
            : txt.includes("consult") || txt.includes("tax") ? TEMPLATES.Business
            : TEMPLATES.Fitness;
          state.aiResult = { title: "AI Generated Form", fields: JSON.parse(JSON.stringify(base)) };
          render();
        }
        else if (act === "ai-save-form" && state.aiResult) {
          const nf = { id: "frm_" + Date.now(), title: state.aiResult.title, fields: state.aiResult.fields };
          db.forms.push(nf); state.editingFormId = nf.id; state.aiResult = null; state.tab = "setup"; state.setupSub = "forms"; saveDb(db); notify("Opened in Forms");
        }
        else if (act === "save-biz") {
          db.business.name = document.getElementById("biz-name").value.trim() || db.business.name;
          db.business.industry = document.getElementById("biz-ind").value.trim() || db.business.industry;
          saveDb(db); notify("Business updated");
        }
        else if (act === "export-json") {
          downloadText(`slotcraft-backup-${datePlus(0)}.json`, JSON.stringify(db, null, 2), "application/json");
          notify("Backup exported");
        }
        else if (act === "load-sample") {
          db = createCleanDb(true); saveDb(db); state.tab = "home"; notify("Sample booking loaded");
        }
        else if (act === "reset-clean") {
          db = createCleanDb(false); saveDb(db); state.tab = "home"; notify("Workspace cleared");
        }
        else if (act === "pick-srv") { state.wizard.serviceId = el.getAttribute("data-id"); render(); }
        else if (act === "pick-time") { state.wizard.time = el.getAttribute("data-t"); render(); }
        else if (act === "wiz-prev") { state.wizard.step = Math.max(1, state.wizard.step - 1); render(); }
        else if (act === "wiz-next") {
          if (state.wizard.step === 1 && !state.wizard.serviceId) return notify("Select a service");
          if (state.wizard.step === 2) {
            state.wizard.customerName = document.getElementById("wiz-name")?.value.trim() || "";
            state.wizard.customerEmail = document.getElementById("wiz-email")?.value.trim() || "";
            state.wizard.customerPhone = document.getElementById("wiz-phone")?.value.trim() || "";
            if (!state.wizard.customerName || !state.wizard.customerEmail) return notify("Enter your name and email");
            const srv = db.services.find((s) => s.id === state.wizard.serviceId);
            const frm = db.forms.find((f) => f.id === srv?.formId);
            for (const f of (frm?.fields || [])) {
              if (f.required && !state.wizard.answers[f.id]) return notify(`Please fill: ${f.label}`);
            }
          }
          if (state.wizard.step === 3 && !state.wizard.time) return notify("Select a time slot");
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
            staffId: "st1",
            customerId: u.id,
            customerName: state.wizard.customerName,
            customerEmail: state.wizard.customerEmail,
            customerPhone: state.wizard.customerPhone,
            date: state.wizard.date,
            time: state.wizard.time,
            status: srv?.autoConfirm ? "CONFIRMED" : "PENDING",
            answers: { ...state.wizard.answers },
            internalNotes: "",
          });
          state.wizard.confirmedCode = code;
          state.wizard.step = 5;
          saveDb(db);
          notify(`Booked #${code}`);
        }
        else if (act === "wiz-reset") {
          state.wizard = { step: 1, serviceId: db.services[0]?.id || "", staffId: "", date: datePlus(1), time: "", answers: {}, customerName: "", customerEmail: "", customerPhone: "", confirmedCode: "" };
          render();
        }
        else if (act === "dl-ics") {
          const dt = state.wizard.date.replace(/-/g, "");
          const tm = state.wizard.time.replace(":", "") + "00";
          downloadText(`${state.wizard.confirmedCode}.ics`, `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:Appointment #${state.wizard.confirmedCode}\nDTSTART:${dt}T${tm}\nDURATION:PT30M\nEND:VEVENT\nEND:VCALENDAR`, "text/calendar");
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
          if (!state.rescheduleTime) return notify("Pick a new time");
          if (a) { a.date = state.rescheduleDate; a.time = state.rescheduleTime; saveDb(db); state.rescheduleId = null; notify("Rescheduled"); }
        }
        else if (act === "save-prof") {
          u.name = document.getElementById("prof-name").value.trim() || u.name;
          u.phone = document.getElementById("prof-phone").value.trim();
          saveDb(db); notify("Saved");
        }
        else if (act === "delete-me") {
          if (u.role === "PLATFORM_ADMIN") return;
          db.users = db.users.filter((x) => x.id !== u.id);
          db.currentUserId = null; saveDb(db); notify("Account deleted");
        }
        else if (act === "toggle-user") {
          const tgt = db.users.find((x) => x.id === el.getAttribute("data-uid"));
          if (tgt) { tgt.isActive = !tgt.isActive; saveDb(db); notify("Updated"); }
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
        if (!found.isActive) return notify("Account disabled");
        db.currentUserId = found.id; saveDb(db); state.tab = defaultTab(found); notify(`Welcome, ${found.name}`);
      });
    }

    const regForm = document.getElementById("reg-form");
    if (regForm) {
      regForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = document.getElementById("reg-email").value.trim().toLowerCase();
        if (db.users.some((u) => u.email.toLowerCase() === email)) return notify("Email already exists");
        const u = { id: "u_" + Date.now(), name: document.getElementById("reg-name").value.trim(), email, password: document.getElementById("reg-pass").value, role: document.getElementById("reg-role").value, phone: "", isActive: true };
        db.users.push(u); db.currentUserId = u.id; saveDb(db); state.tab = defaultTab(u); notify("Account created");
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
          bufferAfterMin: 10,
          cancellationPolicyHours: 24,
          formId: document.getElementById("srv-frm").value,
          autoConfirm: document.getElementById("srv-auto").checked,
          isActive: true,
        });
        state.showAddService = false;
        saveDb(db); notify("Service added");
      });
    }

    const wizDate = document.getElementById("wiz-date");
    if (wizDate) wizDate.addEventListener("change", () => { state.wizard.date = wizDate.value; state.wizard.time = ""; render(); });

    const reschDate = document.getElementById("resch-date");
    if (reschDate) reschDate.addEventListener("change", () => { state.rescheduleDate = reschDate.value; state.rescheduleTime = ""; render(); });

    document.querySelectorAll("[data-field]").forEach((inp) => {
      inp.addEventListener("input", () => { if (inp.getAttribute("data-prefix") === "wiz") state.wizard.answers[inp.getAttribute("data-field")] = inp.value; });
    });
    document.querySelectorAll("[data-radio]").forEach((inp) => {
      inp.addEventListener("change", () => { state.wizard.answers[inp.getAttribute("data-radio")] = inp.value; });
    });
    document.querySelectorAll("[data-multi]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const fid = inp.getAttribute("data-multi");
        const arr = Array.isArray(state.wizard.answers[fid]) ? state.wizard.answers[fid] : [];
        if (inp.checked && !arr.includes(inp.value)) arr.push(inp.value);
        else if (!inp.checked) arr.splice(arr.indexOf(inp.value), 1);
        state.wizard.answers[fid] = arr;
      });
    });
    document.querySelectorAll("[data-chk]").forEach((inp) => {
      inp.addEventListener("change", () => { state.wizard.answers[inp.getAttribute("data-chk")] = inp.checked; });
    });
    document.querySelectorAll("[data-yn]").forEach((btn) => {
      btn.addEventListener("click", () => { state.wizard.answers[btn.getAttribute("data-yn")] = btn.getAttribute("data-val"); render(); });
    });
    document.querySelectorAll("[data-file]").forEach((inp) => {
      inp.addEventListener("change", () => { state.wizard.answers[inp.getAttribute("data-file")] = inp.files?.[0]?.name || ""; render(); });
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
        const s = db.staff.find((x) => x.id === sid);
        if (s) { s[flag] = inp.checked; saveDb(db); notify("Updated"); }
      });
    });
  }

  render();
})();
