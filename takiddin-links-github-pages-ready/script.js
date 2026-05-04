const CONFIG_PLACEHOLDER_API_URL = "PASTE_APPS_SCRIPT_WEB_APP_URL_HERE";
const CONFIG = typeof window !== "undefined" && window.APP_CONFIG
  ? window.APP_CONFIG
  : (typeof APP_CONFIG === "object" && APP_CONFIG ? APP_CONFIG : {});
const API_URL = getConfigValue("API_URL", "");
const ADMIN_PIN = getConfigValue("ADMIN_PIN", "");
const APP_NAME = getConfigValue("APP_NAME", "Takiddin Links");
const DEFAULT_SLUG = getConfigValue("DEFAULT_SLUG", "takiddin");
const DEMO_MODE_ENABLED = getConfigValue("DEMO_MODE_ENABLED", true) !== false;
const BASE_PATH = normalizeBasePath(getConfigValue("BASE_PATH", "/"));
const DEFAULT_THEME = "#99F6E4";
const ADMIN_SESSION_KEY = "takiddin-links-admin-ok";
const LOCAL_DATA_KEY = "takiddin-links-local-data-v1";
const FETCH_TIMEOUT_MS = 10000;
const DEFAULT_ADMIN_PIN_PLACEHOLDER = "GANTI_PIN_PRIBADI_TAKIDDIN";

const PASTEL_COLORS = [
  { label: "Pastel Teal", value: "#99F6E4" },
  { label: "Pastel Green", value: "#BBF7D0" },
  { label: "Pastel Blue", value: "#BFDBFE" },
  { label: "Pastel Purple", value: "#DDD6FE" },
  { label: "Pastel Pink", value: "#FBCFE8" },
  { label: "Pastel Orange", value: "#FED7AA" },
  { label: "Pastel Yellow", value: "#FEF3C7" },
  { label: "Pastel Slate", value: "#CBD5E1" },
  { label: "Pastel Cream", value: "#FDECC8" },
  { label: "Pastel Lavender", value: "#E9D5FF" }
];

const DEMO_DATA = createDemoData();
const LOCAL_DATA = loadLocalData();

const app = document.getElementById("app");

const state = {
  projects: [],
  links: [],
  demoProjects: LOCAL_DATA.projects,
  demoLinks: LOCAL_DATA.links,
  forceDemo: false,
  selectedProjectId: "",
  currentView: "home",
  editingProjectId: "",
  editingLinkId: "",
  message: null
};

window.addEventListener("error", (event) => {
  renderFatalFallback(event.message || "Aplikasi belum bisa dimuat.");
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason && event.reason.message ? event.reason.message : "Aplikasi belum bisa dimuat.";
  renderFatalFallback(reason);
});

document.addEventListener("DOMContentLoaded", () => {
  try {
    restoreGitHubPagesPath();
    init();
  } catch (error) {
    renderFatalFallback(error.message || "Aplikasi belum bisa dimuat.");
  }
});

function init() {
  const route = getRouteInfo();

  if (route.admin) {
    showAdminLogin();
    return;
  }

  loadPublicPage(route.slug);
}

function isAdminRoute() {
  return getRouteInfo().admin;
}

function restoreGitHubPagesPath() {
  const storedPath = sessionStorage.getItem("takiddin-links-github-pages-path");
  if (!storedPath) return;

  sessionStorage.removeItem("takiddin-links-github-pages-path");
  const currentPath = window.location.pathname + window.location.search + window.location.hash;

  if (storedPath !== currentPath) {
    history.replaceState(null, "", storedPath);
  }
}

function getRouteInfo() {
  const params = new URLSearchParams(window.location.search);
  const admin = params.get("admin") === "true";
  const page = normalizeSlug(params.get("page") || "");

  return {
    admin,
    slug: getSlugFromRoute(params, page)
  };
}

function getSlugFromRoute(params, page) {
  if (page) return page;

  const slugFromPath = getSlugFromPath();
  if (slugFromPath) return slugFromPath;

  return normalizeSlug(DEFAULT_SLUG) || "takiddin";
}

function getSlugFromPath() {
  const basePath = normalizeBasePath(BASE_PATH);
  let pathname = decodeURIComponent(window.location.pathname || "/");

  if (basePath !== "/" && pathname.indexOf(basePath) === 0) {
    pathname = pathname.slice(basePath.length);
  } else {
    pathname = pathname.replace(/^\/+/, "");
  }

  pathname = pathname.replace(/\/+$/, "");

  if (!pathname || pathname === "index.html") {
    return normalizeSlug(DEFAULT_SLUG) || "takiddin";
  }

  const parts = pathname.split("/").filter(Boolean);
  const lastPart = parts.length ? parts[parts.length - 1] : "";
  const clean = lastPart.replace(/\.html$/i, "").trim();

  if (!clean || clean === "index") {
    return normalizeSlug(DEFAULT_SLUG) || "takiddin";
  }

  return normalizeSlug(clean) || normalizeSlug(DEFAULT_SLUG) || "takiddin";
}

async function loadPublicPage(slug) {
  if (!isValidSlug(slug)) {
    showNotFound();
    return;
  }

  if (shouldUseDemoData()) {
    renderLocalDemo(slug);
    return;
  }

  try {
    const project = await fetchProjectBySlug(slug);

    if (!project) {
      showNotFound();
      return;
    }

    if (!toBoolean(project.active)) {
      showInactiveProject();
      return;
    }

    const links = await fetchLinks(project.id);
    renderPublicPage(project, links);
  } catch (error) {
    state.forceDemo = true;
    renderLocalDemo(slug, error.message || "Gagal mengambil data. Periksa API_URL.");
  }
}

async function fetchProjectBySlug(slug) {
  if (shouldUseDemoData()) {
    return getDemoProjectBySlug(slug);
  }

  const response = await apiGet({ action: "getProjectBySlug", slug });
  return response.data || null;
}

function renderLocalDemo(slug, reason = "") {
  const project = getDemoProjectBySlug(slug);

  if (!project) {
    showPublicNotice(
      "Halaman tidak ditemukan.",
      "Mode Demo Lokal aktif. Coba buka ?page=takiddin."
    );
    return;
  }

  renderPublicPage(project, getDemoLinks(project.id), {
    demo: true,
    notice: reason || "Mode Demo Lokal — API_URL belum diisi atau belum terhubung."
  });
}

async function fetchProjects() {
  if (shouldUseDemoData()) {
    return cloneData(state.demoProjects);
  }

  try {
    const response = await apiGet({ action: "listProjects", pin: ADMIN_PIN });
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    state.forceDemo = true;
    state.message = {
      type: "error",
      text: "Gagal mengambil data online. Admin masuk ke Mode Demo Lokal."
    };
    return cloneData(state.demoProjects);
  }
}

async function fetchLinks(projectId) {
  if (shouldUseDemoData()) {
    return cloneData(getDemoLinks(projectId));
  }

  try {
    const response = await apiGet({ action: "listLinks", project_id: projectId });
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    state.forceDemo = true;
    state.message = {
      type: "error",
      text: "Gagal mengambil data online. Admin masuk ke Mode Demo Lokal."
    };
    return cloneData(getDemoLinks(projectId));
  }
}

function renderPublicPage(project, links, options = {}) {
  const themeColor = isValidHexColor(project.theme_color) ? project.theme_color : DEFAULT_THEME;
  document.body.style.setProperty("--theme-color", themeColor);
  document.title = project.title || APP_NAME;

  const activeLinks = links
    .filter((link) => toBoolean(link.active))
    .sort(sortByOrderThenTitle);

  app.onclick = handlePublicClick;
  app.onsubmit = null;
  app.onchange = null;

  app.innerHTML = `
    <section class="public-page">
      <header class="soft-card public-header">
        <div class="avatar-wrap">
          ${renderAvatar(project)}
        </div>
        <h1 class="public-title">${escapeHtml(project.title)}</h1>
        <p class="public-description">${escapeHtml(project.description || "")}</p>
      </header>
      ${options.demo ? renderDemoBanner(options.notice) : ""}
      <div class="link-stack">
        ${renderAccordionLinks(activeLinks)}
      </div>
    </section>
  `;
}

function renderDemoBanner(notice) {
  return `
    <div class="setup-banner" role="status">
      <strong>Mode Demo Lokal.</strong>
      <span>${escapeHtml(notice)}</span>
    </div>
  `;
}

function renderAvatar(project) {
  if (project.logo_url && isValidUrl(project.logo_url)) {
    return `<span class="avatar"><img src="${escapeAttr(project.logo_url)}" alt="" loading="lazy"></span>`;
  }

  return `<span class="avatar">${escapeHtml(getInitials(project.title))}</span>`;
}

function renderAccordionLinks(links) {
  const mainLinks = links.filter((link) => !link.parent_id).sort(sortByOrderThenTitle);
  const subLinksByParent = links
    .filter((link) => link.parent_id)
    .sort(sortByOrderThenTitle)
    .reduce((groups, link) => {
      groups[link.parent_id] = groups[link.parent_id] || [];
      groups[link.parent_id].push(link);
      return groups;
    }, {});

  if (!mainLinks.length) {
    return `<div class="soft-card empty-state">Belum ada link aktif.</div>`;
  }

  return mainLinks.map((link, index) => {
    const subLinks = subLinksByParent[link.id] || [];
    const panelId = `link-panel-${index}`;

    if (subLinks.length) {
      return `
        <article class="accordion-item">
          <button class="accordion-trigger" type="button" data-accordion="${escapeAttr(panelId)}" aria-expanded="false" aria-controls="${escapeAttr(panelId)}">
            ${renderLinkIcon(link)}
            <span class="link-title">${escapeHtml(link.title)}</span>
            <span class="link-arrow" aria-hidden="true">+</span>
          </button>
          <div class="accordion-panel" id="${escapeAttr(panelId)}">
            ${subLinks.map(renderSubLink).join("")}
          </div>
        </article>
      `;
    }

    if (!isValidUrl(link.url)) {
      return `
        <div class="link-row" aria-disabled="true">
          ${renderLinkIcon(link)}
          <span class="link-title">${escapeHtml(link.title)}</span>
        </div>
      `;
    }

    return `
      <a class="link-row" href="${escapeAttr(link.url)}" target="_blank" rel="noopener noreferrer">
        ${renderLinkIcon(link)}
        <span class="link-title">${escapeHtml(link.title)}</span>
        <span class="link-arrow" aria-hidden="true">›</span>
      </a>
    `;
  }).join("");
}

function renderSubLink(link) {
  if (!isValidUrl(link.url)) {
    return `
      <div class="sub-link-row" aria-disabled="true">
        ${renderLinkIcon(link)}
        <span class="link-title">${escapeHtml(link.title)}</span>
      </div>
    `;
  }

  return `
    <a class="sub-link-row" href="${escapeAttr(link.url)}" target="_blank" rel="noopener noreferrer">
      ${renderLinkIcon(link)}
      <span class="link-title">${escapeHtml(link.title)}</span>
      <span class="link-arrow" aria-hidden="true">›</span>
    </a>
  `;
}

function renderLinkIcon(link) {
  if (link.icon_url && isValidUrl(link.icon_url)) {
    return `<img class="link-icon" src="${escapeAttr(link.icon_url)}" alt="" loading="lazy">`;
  }

  return `<span class="fallback-icon" aria-hidden="true">${escapeHtml(getInitials(link.title))}</span>`;
}

function handlePublicClick(event) {
  const trigger = event.target.closest("[data-accordion]");
  if (!trigger) return;

  const panel = document.getElementById(trigger.dataset.accordion);
  if (!panel) return;

  const isOpen = trigger.getAttribute("aria-expanded") === "true";
  trigger.setAttribute("aria-expanded", String(!isOpen));
  trigger.querySelector(".link-arrow").textContent = isOpen ? "+" : "−";
  panel.classList.toggle("is-open", !isOpen);
}

function showNotFound() {
  showPublicNotice("Halaman tidak ditemukan.", "Periksa kembali alamat halaman yang dibuka.");
}

function showInactiveProject() {
  showPublicNotice("Halaman sedang tidak aktif.", "Silakan buka kembali setelah halaman diaktifkan.");
}

function showPublicNotice(title, text) {
  document.body.style.setProperty("--theme-color", DEFAULT_THEME);
  document.title = title;
  app.onclick = null;
  app.onsubmit = null;
  app.onchange = null;
  app.innerHTML = `
    <section class="public-page">
      <div class="soft-card centered-card">
        <div>
          <h1 class="notice-title">${escapeHtml(title)}</h1>
          <p class="notice-text">${escapeHtml(text)}</p>
        </div>
      </div>
    </section>
  `;
}

function showAdminLogin(message = "") {
  document.body.style.setProperty("--theme-color", DEFAULT_THEME);
  document.title = `Admin ${APP_NAME}`;

  if (sessionStorage.getItem(ADMIN_SESSION_KEY) === "true") {
    renderAdminDashboard();
    return;
  }

  app.onclick = null;
  app.onchange = null;
  app.onsubmit = (event) => {
    const form = event.target.closest("[data-login-form]");
    if (!form) return;

    event.preventDefault();
    const pin = form.elements.pin.value.trim();

    if (pin === getAdminPin()) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
      renderAdminDashboard();
      return;
    }

    showAdminLogin("PIN salah.");
  };

  app.innerHTML = `
    <section class="login-page">
      <form class="soft-card login-card" data-login-form>
        <h1>Admin ${escapeHtml(APP_NAME)}</h1>
        <p>Masukkan PIN pribadi untuk mengelola halaman dan link.</p>
        ${message ? `<div class="message error">${escapeHtml(message)}</div>` : ""}
        ${isDefaultPin() ? `<div class="message error">PIN masih default. Ganti di config.js sebelum dipakai resmi.</div>` : ""}
        <div class="form-field">
          <label for="pin">PIN Admin</label>
          <input id="pin" name="pin" type="password" autocomplete="current-password" required autofocus>
        </div>
        <div class="form-actions">
          <button class="admin-button" type="submit">Masuk Admin</button>
        </div>
      </form>
    </section>
  `;
}

async function renderAdminDashboard(view = state.currentView) {
  state.currentView = view;
  document.body.style.setProperty("--theme-color", DEFAULT_THEME);
  document.title = `Admin ${APP_NAME}`;

  app.onclick = handleAdminClick;
  app.onsubmit = handleAdminSubmit;
  app.onchange = handleAdminChange;

  app.innerHTML = `
    <section class="admin-shell">
      <div class="admin-top">
        <header class="soft-card admin-title-block">
          <h1>Admin ${escapeHtml(APP_NAME)}</h1>
          <p>Kelola microsite pribadi-akademik Dr. Takiddin, M.Pd. secara mandiri.</p>
        </header>
        <nav class="admin-nav" aria-label="Menu admin">
          ${renderAdminNavButton("home", "Beranda Admin")}
          ${renderAdminNavButton("pages", "Kelola Halaman")}
          ${renderAdminNavButton("newProject", "Tambah Halaman Baru")}
          ${renderAdminNavButton("links", "Kelola Link")}
          ${renderAdminNavButton("guide", "Panduan Singkat")}
          <button class="ghost-button" type="button" data-action="logout">Keluar</button>
        </nav>
        ${renderAdminMessage()}
      </div>
      <div id="admin-content" class="admin-section">
        <div class="admin-card centered-card">
          <div class="loader" aria-hidden="true"></div>
          <p>Memuat admin...</p>
        </div>
      </div>
    </section>
  `;

  const content = document.getElementById("admin-content");

  try {
    if (view === "home") {
      await loadProjects();
      content.innerHTML = renderAdminHome();
      return;
    }

    if (view === "pages") {
      await loadProjects();
      content.innerHTML = renderManagePages();
      return;
    }

    if (view === "newProject") {
      content.innerHTML = renderNewProjectView();
      return;
    }

    if (view === "links") {
      await loadProjects();
      if (!state.selectedProjectId && state.projects.length) {
        state.selectedProjectId = state.projects[0].id;
      }
      if (state.selectedProjectId) {
        await loadLinks(state.selectedProjectId);
      }
      content.innerHTML = renderManageLinks();
      return;
    }

    content.innerHTML = renderGuide();
  } catch (error) {
    state.forceDemo = true;
    content.innerHTML = `
      <section class="admin-card">
        <h2>Belum bisa memuat data</h2>
        <p class="section-help">${escapeHtml(error.message || "Gagal mengambil data. Periksa API_URL.")}</p>
        <button class="admin-button" type="button" data-view="home">Buka Mode Demo Lokal</button>
      </section>
    `;
  }
}

function renderAdminNavButton(view, label) {
  const active = state.currentView === view ? " is-active" : "";
  return `<button class="admin-button${active}" type="button" data-view="${escapeAttr(view)}">${escapeHtml(label)}</button>`;
}

function renderAdminMessage() {
  if (!state.message) return "";
  const message = state.message;
  state.message = null;
  return `<div class="message ${escapeAttr(message.type)}">${escapeHtml(message.text)}</div>`;
}

function renderSetupPanel() {
  return `
    <section class="admin-card">
      <h2>Konfigurasi Belum Lengkap</h2>
      <p class="section-help">Penyimpanan online belum dihubungkan. Aplikasi tetap bisa dipakai dalam Mode Demo Lokal.</p>
      <div class="inline-panel">
        <p class="small-muted">Pastikan Sheet, Apps Script, dan PIN admin dibuat khusus untuk takiddin-links, bukan memakai milik Lab FITK.</p>
      </div>
    </section>
  `;
}

function renderAdminHome() {
  return `
    <section class="admin-card admin-section">
      <h2>Ringkasan Status</h2>
      <div class="status-grid">
        <div><strong>Status Mode</strong><span>${shouldUseDemoData() ? "Lokal Browser" : "Terhubung Apps Script"}</span></div>
        <div><strong>Status Penyimpanan Online</strong><span>${isApiConfigured() ? "Sudah terhubung" : "Belum dihubungkan"}</span></div>
        <div><strong>Jumlah Halaman</strong><span>${escapeHtml(String(state.projects.length || 0))}</span></div>
      </div>
      ${shouldUseDemoData() ? `<div class="message success">Mode lokal aktif. Perubahan tersimpan di browser ini dan aplikasi langsung bisa dipakai.</div>` : ""}
      ${isDefaultPin() ? `<div class="message error">PIN masih default. Ganti di config.js sebelum dipakai resmi.</div>` : ""}
    </section>
    <section class="admin-card admin-section">
      <h2>Beranda Admin</h2>
      <p class="section-help">Pilih menu besar di bawah ini untuk mulai mengelola halaman pribadi.</p>
      <div class="quick-actions">
        <button class="admin-button quick-action" type="button" data-view="pages">Kelola Halaman</button>
        <button class="admin-button quick-action" type="button" data-view="newProject">Tambah Halaman Baru</button>
        <button class="admin-button quick-action" type="button" data-view="links">Kelola Link</button>
        <button class="admin-button quick-action" type="button" data-view="guide">Panduan Singkat</button>
      </div>
    </section>
    <section class="admin-card admin-section">
      <h2>Panduan Singkat</h2>
      <div class="help-grid">
        <div><strong>Halaman</strong><span>rumah link untuk satu kebutuhan.</span></div>
        <div><strong>Alamat Pendek</strong><span>alamat URL yang dibuka pengunjung.</span></div>
        <div><strong>Link Utama</strong><span>tombol utama pada halaman.</span></div>
        <div><strong>Sub-Link</strong><span>link di dalam tombol utama.</span></div>
        <div><strong>Warna</strong><span>warna tema halaman.</span></div>
      </div>
    </section>
  `;
}

function renderManagePages() {
  const cards = state.projects.length
    ? state.projects.map(renderProjectCard).join("")
    : `<div class="inline-panel empty-state">Belum ada halaman. Gunakan tombol Tambah Halaman Baru.</div>`;

  return `
    <section class="admin-card admin-section">
      <h2>Kelola Halaman</h2>
      <p class="section-help">Edit judul, alamat pendek, deskripsi, foto, warna, dan status setiap halaman.</p>
      ${renderDemoAdminNotice()}
      <div class="project-list">${cards}</div>
    </section>
  `;
}

function renderNewProjectView() {
  return `
    <section class="admin-card admin-section">
      <h2>Tambah Halaman Baru</h2>
      <p class="section-help">Buat halaman baru untuk kebutuhan pribadi-akademik yang berbeda.</p>
      ${renderDemoAdminNotice()}
      ${renderProjectForm()}
    </section>
  `;
}

function renderProjectCard(project) {
  if (state.editingProjectId === project.id) {
    return `
      <article class="data-card">
        <h3>Edit Halaman</h3>
        ${renderProjectForm(project)}
      </article>
    `;
  }

  const active = toBoolean(project.active);
  const color = isValidHexColor(project.theme_color) ? project.theme_color : DEFAULT_THEME;

  return `
    <article class="data-card">
      <div class="data-card-header">
        <div>
          <h3 class="data-card-title">${escapeHtml(project.title)}</h3>
          <p class="data-card-description">${escapeHtml(project.description || "")}</p>
        </div>
        <span class="status-pill ${active ? "" : "is-off"}">${active ? "Aktif" : "Nonaktif"}</span>
      </div>
      <div class="card-meta">
        <span class="pill">Alamat Pendek: ${escapeHtml(project.slug)}</span>
        <span class="pill"><span class="color-swatch" style="--swatch:${escapeAttr(color)}"></span> ${escapeHtml(color)}</span>
      </div>
      <div class="card-actions">
        <button class="text-button" type="button" data-action="edit-project" data-id="${escapeAttr(project.id)}">Edit</button>
        <button class="text-button" type="button" data-action="toggle-project" data-id="${escapeAttr(project.id)}">${active ? "Nonaktifkan" : "Aktifkan"}</button>
        <button class="danger-button" type="button" data-action="delete-project" data-id="${escapeAttr(project.id)}">Hapus</button>
      </div>
    </article>
  `;
}

function renderProjectForm(project = {}) {
  const isEdit = Boolean(project.id);
  const title = project.title || "";
  const slug = project.slug || "";
  const description = project.description || "";
  const logoUrl = project.logo_url || "";
  const themeColor = isValidHexColor(project.theme_color) ? project.theme_color : DEFAULT_THEME;
  const active = project.active === undefined ? true : toBoolean(project.active);

  return `
    <form class="form-grid" data-project-form data-id="${escapeAttr(project.id || "")}">
      <div class="form-field">
        <label>Judul Halaman</label>
        <input name="title" type="text" value="${escapeAttr(title)}" minlength="3" required>
      </div>
      <div class="form-field">
        <label>Alamat Pendek</label>
        <input name="slug" type="text" value="${escapeAttr(slug)}" pattern="[a-z0-9-]+" required>
        <p class="field-help">Contoh: takiddin, publikasi, riset, buku, perkuliahan</p>
      </div>
      <div class="form-field full">
        <label>Deskripsi</label>
        <textarea name="description">${escapeHtml(description)}</textarea>
      </div>
      <div class="form-field">
        <label>URL Foto/Logo</label>
        <input name="logo_url" type="url" value="${escapeAttr(logoUrl)}" placeholder="https://example.com/foto.jpg">
      </div>
      <div class="form-field">
        <label>Warna Tema</label>
        <input name="theme_color" type="color" value="${escapeAttr(themeColor)}">
        <select name="theme_preset" data-color-preset>
          ${renderPastelOptions(themeColor)}
        </select>
      </div>
      <div class="form-field">
        <label>Status Halaman</label>
        <label class="switch-row">
          <input name="active" type="checkbox" ${active ? "checked" : ""}>
          <span>Tampilkan halaman ini</span>
        </label>
      </div>
      <div class="form-field full">
        <div class="form-actions">
          <button class="admin-button" type="submit">Simpan</button>
          ${isEdit ? `<button class="ghost-button" type="button" data-action="cancel-project">Batal</button>` : `<button class="ghost-button" type="button" data-view="pages">Batal</button>`}
        </div>
      </div>
    </form>
  `;
}

function renderPastelOptions(currentColor) {
  const normalized = (currentColor || "").toUpperCase();
  return PASTEL_COLORS.map((color) => {
    const selected = color.value.toUpperCase() === normalized ? "selected" : "";
    return `<option value="${escapeAttr(color.value)}" ${selected}>${escapeHtml(color.label)}</option>`;
  }).join("");
}

function renderManageLinks() {
  if (!state.projects.length) {
    return `
      <section class="admin-card admin-section">
        <h2>Kelola Link</h2>
        <p class="section-help">Buat halaman terlebih dahulu sebelum menambah link.</p>
        <button class="admin-button" type="button" data-view="newProject">Tambah Halaman Baru</button>
      </section>
    `;
  }

  const selectedProject = state.projects.find((project) => project.id === state.selectedProjectId) || state.projects[0];
  state.selectedProjectId = selectedProject.id;

  return `
    <section class="admin-card admin-section">
      <h2>Kelola Link</h2>
      <p class="section-help">Pilih halaman, lalu tambah atau edit Link Utama dan Sub-Link di halaman tersebut.</p>
      ${renderDemoAdminNotice()}
      <div class="form-field">
        <label>Pilih Halaman</label>
        <select name="project_picker" data-project-picker>
          ${state.projects.map((project) => `
            <option value="${escapeAttr(project.id)}" ${project.id === selectedProject.id ? "selected" : ""}>
              ${escapeHtml(project.title)}
            </option>
          `).join("")}
        </select>
      </div>
      <div class="inline-panel admin-section">
        <h3>Tambah Link</h3>
        <p class="section-help">Gunakan pilihan Sub-Link jika link ini ingin diletakkan di bawah Link Utama.</p>
        ${renderLinkForm()}
      </div>
      <div class="link-list">
        ${renderLinkCards()}
      </div>
    </section>
  `;
}

function renderDemoAdminNotice() {
  if (!shouldUseDemoData()) return "";
  return `<div class="message success">Mode lokal aktif. Perubahan tersimpan di browser ini.</div>`;
}

function renderLinkCards() {
  const sortedLinks = state.links.slice().sort(sortByOrderThenTitle);
  const mainLinks = sortedLinks.filter((link) => !link.parent_id);
  const childLinks = sortedLinks.filter((link) => link.parent_id);

  if (!sortedLinks.length) {
    return `<div class="inline-panel empty-state">Belum ada link pada halaman ini.</div>`;
  }

  const childrenByParent = childLinks.reduce((groups, link) => {
    groups[link.parent_id] = groups[link.parent_id] || [];
    groups[link.parent_id].push(link);
    return groups;
  }, {});

  return mainLinks.map((link) => {
    const children = childrenByParent[link.id] || [];
    return `
      ${renderLinkCard(link, false)}
      ${children.map((child) => renderLinkCard(child, true)).join("")}
    `;
  }).join("");
}

function renderLinkCard(link, isChild) {
  if (state.editingLinkId === link.id) {
    return `
      <article class="data-card ${isChild ? "nested-link-card" : ""}">
        <h3>Edit ${isChild ? "Sub-Link" : "Link Utama"}</h3>
        ${renderLinkForm(link)}
      </article>
    `;
  }

  const active = toBoolean(link.active);
  const typeLabel = isChild ? "Sub-Link" : "Link Utama";

  return `
    <article class="data-card ${isChild ? "nested-link-card" : ""}">
      <div class="data-card-header">
        <div>
          <h3 class="data-card-title">${escapeHtml(link.title)}</h3>
          <p class="data-card-description">${escapeHtml(link.url || "Belum ada URL tujuan.")}</p>
        </div>
        <span class="status-pill ${active ? "" : "is-off"}">${active ? "Aktif" : "Nonaktif"}</span>
      </div>
      <div class="card-meta">
        <span class="pill">${escapeHtml(typeLabel)}</span>
        <span class="pill">Urutan: ${escapeHtml(String(link.order || 0))}</span>
      </div>
      <div class="card-actions">
        <button class="text-button" type="button" data-action="edit-link" data-id="${escapeAttr(link.id)}">Edit</button>
        <button class="text-button" type="button" data-action="toggle-link" data-id="${escapeAttr(link.id)}">${active ? "Nonaktifkan" : "Aktifkan"}</button>
        <button class="danger-button" type="button" data-action="delete-link" data-id="${escapeAttr(link.id)}">Hapus</button>
      </div>
    </article>
  `;
}

function renderLinkForm(link = {}) {
  const isEdit = Boolean(link.id);
  const title = link.title || "";
  const url = link.url || "";
  const iconUrl = link.icon_url || "";
  const order = link.order || getNextOrder();
  const active = link.active === undefined ? true : toBoolean(link.active);
  const hasChildren = isEdit && state.links.some((item) => item.parent_id === link.id);
  const parentValue = hasChildren ? "" : (link.parent_id || "");

  return `
    <form class="form-grid" data-link-form data-id="${escapeAttr(link.id || "")}">
      <div class="form-field">
        <label>Judul Link</label>
        <input name="title" type="text" value="${escapeAttr(title)}" minlength="3" required>
      </div>
      <div class="form-field">
        <label>URL Tujuan</label>
        <input name="url" type="url" value="${escapeAttr(url)}" placeholder="https://example.com">
      </div>
      <div class="form-field">
        <label>URL Icon</label>
        <input name="icon_url" type="url" value="${escapeAttr(iconUrl)}" placeholder="https://example.com/icon.png">
      </div>
      <div class="form-field">
        <label>Urutan Tampil</label>
        <input name="order" type="number" value="${escapeAttr(String(order))}" min="1" step="1">
      </div>
      <div class="form-field">
        <label>Masukkan sebagai Sub-Link dari</label>
        <select name="parent_id" ${hasChildren ? "disabled" : ""}>
          <option value="">Tidak, jadikan Link Utama</option>
          ${renderParentOptions(parentValue, link.id)}
        </select>
        ${hasChildren ? `<p class="field-help">Link Utama yang sudah memiliki Sub-Link tetap berada sebagai Link Utama.</p>` : ""}
      </div>
      <div class="form-field">
        <label>Status Link</label>
        <label class="switch-row">
          <input name="active" type="checkbox" ${active ? "checked" : ""}>
          <span>Tampilkan link ini</span>
        </label>
      </div>
      <div class="form-field full">
        <div class="form-actions">
          <button class="admin-button" type="submit">Simpan</button>
          ${isEdit ? `<button class="ghost-button" type="button" data-action="cancel-link">Batal</button>` : ""}
        </div>
      </div>
    </form>
  `;
}

function renderParentOptions(parentValue, currentLinkId = "") {
  return state.links
    .filter((link) => !link.parent_id && link.id !== currentLinkId)
    .sort(sortByOrderThenTitle)
    .map((link) => `
      <option value="${escapeAttr(link.id)}" ${link.id === parentValue ? "selected" : ""}>
        ${escapeHtml(link.title)}
      </option>
    `).join("");
}

function renderGuide() {
  return `
    <section class="admin-card admin-section">
      <h2>Panduan Singkat</h2>
      <p class="section-help">Panduan ini dibuat untuk penggunaan pribadi tanpa perlu membaca kode.</p>
      <ul class="guide-list">
        <li><strong>Membuat halaman baru</strong> Buka Tambah Halaman Baru, isi judul, alamat pendek, deskripsi, warna, lalu tekan Simpan.</li>
        <li><strong>Menambah link</strong> Buka Kelola Link, pilih halaman, isi judul link dan URL tujuan, lalu tekan Simpan.</li>
        <li><strong>Membuat Sub-Link</strong> Saat menambah link, pilih Link Utama pada bagian Masukkan sebagai Sub-Link dari.</li>
        <li><strong>Mengganti warna</strong> Edit halaman, lalu pilih warna tema pastel yang paling sesuai.</li>
        <li><strong>Mengganti foto/logo</strong> Edit halaman dan isi URL Foto/Logo. Untuk icon link, isi URL Icon.</li>
        <li><strong>Menonaktifkan halaman atau link</strong> Tekan Nonaktifkan pada data yang ingin disembunyikan sementara.</li>
        <li><strong>Menghapus data</strong> Tekan Hapus. Sistem akan meminta konfirmasi sebelum data dihapus.</li>
      </ul>
      <div class="inline-panel">
        <p class="small-muted">Gunakan Google Sheet, Apps Script, alamat Web App, dan PIN admin khusus proyek ini agar data pribadi Dr. Takiddin tidak tercampur dengan Lab FITK.</p>
      </div>
    </section>
  `;
}

function handleAdminClick(event) {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    event.preventDefault();
    state.editingProjectId = "";
    state.editingLinkId = "";
    renderAdminDashboard(viewButton.dataset.view);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;

  event.preventDefault();
  const action = actionButton.dataset.action;
  const id = actionButton.dataset.id || "";

  if (action === "logout") {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    showAdminLogin();
    return;
  }

  if (action === "edit-project") {
    state.editingProjectId = id;
    renderAdminDashboard("pages");
    return;
  }

  if (action === "cancel-project") {
    state.editingProjectId = "";
    renderAdminDashboard("pages");
    return;
  }

  if (action === "delete-project") {
    if (!confirm("Yakin ingin menghapus data ini?")) return;
    runAdminAction(async () => {
      await deleteProject(id);
      state.selectedProjectId = state.selectedProjectId === id ? "" : state.selectedProjectId;
      state.editingProjectId = "";
      state.message = { type: "success", text: "Berhasil disimpan." };
      await renderAdminDashboard("pages");
    });
    return;
  }

  if (action === "toggle-project") {
    runAdminAction(async () => {
      await toggleProject(id);
      state.message = { type: "success", text: "Berhasil disimpan." };
      await renderAdminDashboard("pages");
    });
    return;
  }

  if (action === "edit-link") {
    state.editingLinkId = id;
    renderAdminDashboard("links");
    return;
  }

  if (action === "cancel-link") {
    state.editingLinkId = "";
    renderAdminDashboard("links");
    return;
  }

  if (action === "delete-link") {
    if (!confirm("Yakin ingin menghapus data ini?")) return;
    runAdminAction(async () => {
      await deleteLink(id);
      state.editingLinkId = "";
      state.message = { type: "success", text: "Berhasil disimpan." };
      await renderAdminDashboard("links");
    });
    return;
  }

  if (action === "toggle-link") {
    runAdminAction(async () => {
      await toggleLink(id);
      state.message = { type: "success", text: "Berhasil disimpan." };
      await renderAdminDashboard("links");
    });
  }
}

function handleAdminSubmit(event) {
  const projectForm = event.target.closest("[data-project-form]");
  if (projectForm) {
    event.preventDefault();
    submitProjectForm(projectForm);
    return;
  }

  const linkForm = event.target.closest("[data-link-form]");
  if (linkForm) {
    event.preventDefault();
    submitLinkForm(linkForm);
  }
}

function handleAdminChange(event) {
  const colorPreset = event.target.closest("[data-color-preset]");
  if (colorPreset) {
    const form = colorPreset.closest("form");
    if (form && form.elements.theme_color) {
      form.elements.theme_color.value = colorPreset.value;
    }
    return;
  }

  const projectPicker = event.target.closest("[data-project-picker]");
  if (projectPicker) {
    state.selectedProjectId = projectPicker.value;
    state.editingLinkId = "";
    renderAdminDashboard("links");
  }
}

function submitProjectForm(form) {
  runAdminAction(async () => {
    const data = readProjectForm(form);
    const validation = validateProjectData(data, form.dataset.id || "");

    if (!validation.valid) {
      state.message = { type: "error", text: validation.message };
      await renderAdminDashboard(form.dataset.id ? "pages" : "newProject");
      return;
    }

    if (form.dataset.id) {
      await updateProject({ ...data, id: form.dataset.id });
    } else {
      await createProject(data);
    }

    state.editingProjectId = "";
    state.message = { type: "success", text: "Berhasil disimpan." };
    await renderAdminDashboard("pages");
  });
}

function submitLinkForm(form) {
  runAdminAction(async () => {
    const data = readLinkForm(form);
    const validation = validateLinkData(data, form.dataset.id);

    if (!validation.valid) {
      state.message = { type: "error", text: validation.message };
      await renderAdminDashboard("links");
      return;
    }

    if (form.dataset.id) {
      await updateLink({ ...data, id: form.dataset.id });
    } else {
      await createLink(data);
    }

    state.editingLinkId = "";
    state.message = { type: "success", text: "Berhasil disimpan." };
    await renderAdminDashboard("links");
  });
}

async function runAdminAction(task) {
  try {
    await task();
  } catch (error) {
    state.message = {
      type: "error",
      text: error.message || "Gagal menyimpan. Periksa kembali isian Anda."
    };
    await renderAdminDashboard(state.currentView);
  }
}

async function loadProjects() {
  const projects = await fetchProjects();
  state.projects = projects.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "id"));

  if (state.selectedProjectId && !state.projects.some((project) => project.id === state.selectedProjectId)) {
    state.selectedProjectId = "";
  }

  return state.projects;
}

async function createProject(data) {
  return apiPost("createProject", data);
}

async function updateProject(data) {
  return apiPost("updateProject", data);
}

async function deleteProject(id) {
  return apiPost("deleteProject", { id });
}

async function toggleProject(id) {
  return apiPost("toggleProject", { id });
}

async function loadLinks(projectId) {
  const links = await fetchLinks(projectId);
  state.links = links.sort(sortByOrderThenTitle);
  return state.links;
}

async function createLink(data) {
  return apiPost("createLink", data);
}

async function updateLink(data) {
  return apiPost("updateLink", data);
}

async function deleteLink(id) {
  return apiPost("deleteLink", { id });
}

async function toggleLink(id) {
  return apiPost("toggleLink", { id });
}

function readProjectForm(form) {
  return {
    title: form.elements.title.value.trim(),
    slug: normalizeSlug(form.elements.slug.value),
    description: form.elements.description.value.trim(),
    logo_url: form.elements.logo_url.value.trim(),
    theme_color: form.elements.theme_color.value.trim(),
    active: form.elements.active.checked
  };
}

function readLinkForm(form) {
  const orderValue = Number(form.elements.order.value || 1);
  return {
    project_id: state.selectedProjectId,
    title: form.elements.title.value.trim(),
    url: form.elements.url.value.trim(),
    parent_id: form.elements.parent_id ? form.elements.parent_id.value : "",
    icon_url: form.elements.icon_url.value.trim(),
    order: Number.isFinite(orderValue) ? orderValue : 1,
    active: form.elements.active.checked
  };
}

function validateProjectData(data, currentId = "") {
  if (!data.title || data.title.length < 3) {
    return { valid: false, message: "Judul tidak boleh kosong." };
  }

  if (!isValidSlug(data.slug)) {
    return { valid: false, message: "Alamat pendek hanya boleh huruf kecil, angka, dan tanda strip." };
  }

  if (!isValidHexColor(data.theme_color)) {
    return { valid: false, message: "Warna tema harus memakai format hex, misalnya #99F6E4." };
  }

  if (data.logo_url && !isValidUrl(data.logo_url)) {
    return { valid: false, message: "URL Foto/Logo belum valid." };
  }

  const duplicate = state.projects.some((project) => project.slug === data.slug && project.id !== currentId);
  if (duplicate) {
    return { valid: false, message: "Alamat Pendek sudah dipakai halaman lain." };
  }

  return { valid: true };
}

function validateLinkData(data, existingId = "") {
  if (!data.title || data.title.length < 3) {
    return { valid: false, message: "Judul tidak boleh kosong." };
  }

  if (!data.project_id || !state.projects.some((project) => project.id === data.project_id)) {
    return { valid: false, message: "Pilih halaman terlebih dahulu." };
  }

  if (data.parent_id) {
    const parent = state.links.find((link) => link.id === data.parent_id);
    if (!parent || parent.parent_id) {
      return { valid: false, message: "Pilihan Sub-Link belum valid." };
    }
  }

  if (existingId && data.parent_id && state.links.some((link) => link.parent_id === existingId)) {
    return { valid: false, message: "Link Utama yang memiliki Sub-Link tidak bisa dijadikan Sub-Link." };
  }

  const hasChildren = existingId && state.links.some((link) => link.parent_id === existingId);
  if (!hasChildren && !isValidUrl(data.url)) {
    return { valid: false, message: "URL tujuan wajib valid, misalnya https://example.com." };
  }

  if (data.icon_url && !isValidUrl(data.icon_url)) {
    return { valid: false, message: "URL Icon belum valid." };
  }

  if (!Number.isFinite(Number(data.order))) {
    return { valid: false, message: "Urutan tampil harus berupa angka." };
  }

  return { valid: true };
}

async function apiGet(params) {
  if (shouldUseDemoData()) {
    return demoApiGet(params);
  }

  ensureApiConfigured();
  const url = new URL(API_URL);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });

  const response = await fetchWithTimeout(url.toString(), { method: "GET" });
  return parseApiResponse(response);
}

async function apiPost(action, data = {}) {
  if (shouldUseDemoData()) {
    return demoApiPost(action, data);
  }

  ensureApiConfigured();
  const response = await fetchWithTimeout(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify({
      action,
      pin: getAdminPin(),
      data
    })
  });

  return parseApiResponse(response);
}

async function parseApiResponse(response) {
  if (!response.ok) {
    throw new Error("Gagal mengambil data. Periksa API_URL.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw new Error("Gagal mengambil data. Periksa API_URL.");
  }

  if (!payload.success) {
    throw new Error(payload.message || "Gagal menyimpan. Periksa kembali isian Anda.");
  }

  return payload;
}

function ensureApiConfigured() {
  if (!isApiConfigured()) {
    throw new Error("API_URL belum diisi. Buka config.js dan masukkan URL Web App dari Apps Script.");
  }
}

function isApiConfigured() {
  return /^https?:\/\//i.test(API_URL) && !API_URL.includes(CONFIG_PLACEHOLDER_API_URL);
}

function shouldUseDemoData() {
  return DEMO_MODE_ENABLED && (state.forceDemo || !isApiConfigured());
}

function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  return fetch(url, {
    ...options,
    signal: controller.signal
  }).finally(() => {
    clearTimeout(timeoutId);
  });
}

function getAdminPin() {
  return ADMIN_PIN || DEFAULT_ADMIN_PIN_PLACEHOLDER;
}

function isDefaultPin() {
  return getAdminPin() === DEFAULT_ADMIN_PIN_PLACEHOLDER;
}

function demoApiGet(params) {
  const action = params.action;

  if (action === "getProjectBySlug") {
    return Promise.resolve({
      success: true,
      data: getDemoProjectBySlug(params.slug)
    });
  }

  if (action === "listProjects") {
    return Promise.resolve({
      success: true,
      data: cloneData(state.demoProjects)
    });
  }

  if (action === "listLinks") {
    return Promise.resolve({
      success: true,
      data: cloneData(getDemoLinks(params.project_id))
    });
  }

  if (action === "health") {
    return Promise.resolve({
      success: true,
      data: { status: "ok", mode: "local" }
    });
  }

  return Promise.resolve({
    success: false,
    message: "Aksi tidak dikenal."
  });
}

function demoApiPost(action, data = {}) {
  const now = new Date().toISOString();

  if (action === "createProject") {
    const project = {
      id: generateClientId("demo_prj"),
      slug: normalizeSlug(data.slug),
      title: String(data.title || "").trim(),
      description: String(data.description || "").trim(),
      logo_url: String(data.logo_url || "").trim(),
      theme_color: String(data.theme_color || DEFAULT_THEME).trim().toUpperCase(),
      active: Boolean(data.active),
      created_at: now,
      updated_at: now
    };
    state.demoProjects.push(project);
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(project) });
  }

  if (action === "updateProject") {
    const index = state.demoProjects.findIndex((project) => project.id === data.id);
    if (index < 0) throw new Error("Gagal menyimpan. Periksa kembali isian Anda.");
    state.demoProjects[index] = {
      ...state.demoProjects[index],
      slug: normalizeSlug(data.slug),
      title: String(data.title || "").trim(),
      description: String(data.description || "").trim(),
      logo_url: String(data.logo_url || "").trim(),
      theme_color: String(data.theme_color || DEFAULT_THEME).trim().toUpperCase(),
      active: Boolean(data.active),
      updated_at: now
    };
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(state.demoProjects[index]) });
  }

  if (action === "deleteProject") {
    state.demoProjects = state.demoProjects.filter((project) => project.id !== data.id);
    state.demoLinks = state.demoLinks.filter((link) => link.project_id !== data.id);
    saveLocalData();
    return Promise.resolve({ success: true, data: { id: data.id } });
  }

  if (action === "toggleProject") {
    const project = state.demoProjects.find((item) => item.id === data.id);
    if (!project) throw new Error("Gagal menyimpan. Periksa kembali isian Anda.");
    project.active = !toBoolean(project.active);
    project.updated_at = now;
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(project) });
  }

  if (action === "createLink") {
    const link = {
      id: generateClientId("demo_lnk"),
      project_id: String(data.project_id || "").trim(),
      title: String(data.title || "").trim(),
      url: String(data.url || "").trim(),
      parent_id: String(data.parent_id || "").trim(),
      icon_url: String(data.icon_url || "").trim(),
      order: Number(data.order) || 1,
      active: Boolean(data.active),
      created_at: now,
      updated_at: now
    };
    state.demoLinks.push(link);
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(link) });
  }

  if (action === "updateLink") {
    const index = state.demoLinks.findIndex((link) => link.id === data.id);
    if (index < 0) throw new Error("Gagal menyimpan. Periksa kembali isian Anda.");
    state.demoLinks[index] = {
      ...state.demoLinks[index],
      project_id: String(data.project_id || state.demoLinks[index].project_id).trim(),
      title: String(data.title || "").trim(),
      url: String(data.url || "").trim(),
      parent_id: String(data.parent_id || "").trim(),
      icon_url: String(data.icon_url || "").trim(),
      order: Number(data.order) || 1,
      active: Boolean(data.active),
      updated_at: now
    };
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(state.demoLinks[index]) });
  }

  if (action === "deleteLink") {
    state.demoLinks = state.demoLinks.filter((link) => link.id !== data.id && link.parent_id !== data.id);
    saveLocalData();
    return Promise.resolve({ success: true, data: { id: data.id } });
  }

  if (action === "toggleLink") {
    const link = state.demoLinks.find((item) => item.id === data.id);
    if (!link) throw new Error("Gagal menyimpan. Periksa kembali isian Anda.");
    link.active = !toBoolean(link.active);
    link.updated_at = now;
    saveLocalData();
    return Promise.resolve({ success: true, data: cloneData(link) });
  }

  throw new Error("Gagal menyimpan. Periksa kembali isian Anda.");
}

function getDemoProjectBySlug(slug) {
  const normalizedSlug = normalizeSlug(slug || DEFAULT_SLUG);
  return cloneData(state.demoProjects.find((project) => project.slug === normalizedSlug) || null);
}

function getDemoLinks(projectId) {
  return state.demoLinks
    .filter((link) => link.project_id === projectId)
    .sort(sortByOrderThenTitle);
}

function createDemoData() {
  const pages = [
    ["takiddin", "Dr. Takiddin, M.Pd.", "Dosen, peneliti, dan penulis bidang Pendidikan Dasar, IPS MI/SD, serta kajian sosial anak usia sekolah dasar.", "#99F6E4", ["Profil Akademik", "Google Scholar", "Publikasi dan Buku"]],
    ["profil", "Profil Akademik", "Informasi singkat profil akademik, bidang keahlian, dan aktivitas ilmiah Dr. Takiddin, M.Pd.", "#BFDBFE", ["Biodata Akademik", "Bidang Keahlian", "Aktivitas Ilmiah"]],
    ["publikasi", "Publikasi Ilmiah", "Kumpulan tautan artikel jurnal, buku, book chapter, dan karya akademik.", "#DDD6FE", ["Google Scholar", "SINTA", "ORCID"]],
    ["riset", "Riset dan Proyek Akademik", "Portal tautan penelitian, instrumen, data, dan proyek akademik yang sedang dikembangkan.", "#BBF7D0", ["Proyek Jurnal Scopus", "Instrumen Penelitian", "Data Riset"]],
    ["buku", "Buku dan Naskah Akademik", "Kumpulan tautan buku referensi, naskah akademik, draft buku, dan dokumen penulisan.", "#FED7AA", ["Buku Referensi", "Draft Buku", "Book Chapter"]],
    ["perkuliahan", "Perkuliahan", "Tautan materi kuliah, kontrak perkuliahan, referensi, dan informasi akademik untuk mahasiswa.", "#FBCFE8", ["Mata Kuliah IPS MI/SD", "Materi Kuliah", "Informasi Tugas"]],
    ["bimbingan", "Bimbingan Mahasiswa", "Tautan untuk bimbingan skripsi, artikel, tugas akhir, dan konsultasi akademik.", "#FEF3C7", ["Form Bimbingan", "Jadwal Bimbingan", "Template Artikel"]],
    ["youtube", "YouTube dan Media Edukasi", "Tautan kanal, konten edukatif, cerita bergambar, dan media pembelajaran digital.", "#CBD5E1", ["Kanal YouTube", "Cerita Bergambar", "Media Pembelajaran"]],
    ["materi-kuliah", "Materi Kuliah", "Kumpulan bahan kuliah, slide, handout, referensi, dan dokumen pendukung pembelajaran.", "#BFDBFE", ["Slide Kuliah", "Handout Mahasiswa", "Referensi Pendukung"]],
    ["jurnal-scopus", "Jurnal Scopus", "Portal kerja akademik untuk naskah, referensi, instrumen, dan target publikasi Scopus.", "#E9D5FF", ["Target Jurnal", "Manajemen Referensi", "Draft Naskah"]]
  ];

  const projects = [];
  const links = [];
  const now = new Date().toISOString();

  pages.forEach((page, pageIndex) => {
    const projectId = `demo_prj_${page[0]}`;
    projects.push({
      id: projectId,
      slug: page[0],
      title: page[1],
      description: page[2],
      logo_url: "",
      theme_color: page[3],
      active: true,
      created_at: now,
      updated_at: now
    });

    page[4].forEach((title, linkIndex) => {
      const linkId = `demo_lnk_${pageIndex + 1}_${linkIndex + 1}`;
      links.push({
        id: linkId,
        project_id: projectId,
        title,
        url: "https://example.com",
        parent_id: "",
        icon_url: "",
        order: linkIndex + 1,
        active: true,
        created_at: now,
        updated_at: now
      });

      if (pageIndex === 0 && linkIndex === 2) {
        ["Publikasi Ilmiah", "Buku dan Naskah"].forEach((childTitle, childIndex) => {
          links.push({
            id: `demo_sub_${childIndex + 1}`,
            project_id: projectId,
            title: childTitle,
            url: "https://example.com",
            parent_id: linkId,
            icon_url: "",
            order: childIndex + 1,
            active: true,
            created_at: now,
            updated_at: now
          });
        });
      }
    });
  });

  return { projects, links };
}

function loadLocalData() {
  try {
    const saved = localStorage.getItem(LOCAL_DATA_KEY);
    if (!saved) return cloneData(DEMO_DATA);

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.links)) {
      return cloneData(DEMO_DATA);
    }

    return {
      projects: parsed.projects,
      links: parsed.links
    };
  } catch (error) {
    return cloneData(DEMO_DATA);
  }
}

function saveLocalData() {
  try {
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify({
      projects: state.demoProjects,
      links: state.demoLinks
    }));
  } catch (error) {
    state.message = {
      type: "error",
      text: "Data lokal belum bisa disimpan di browser ini."
    };
  }
}

function renderFatalFallback(message) {
  if (!app) return;
  state.forceDemo = true;
  showPublicNotice(
    "Aplikasi masuk Mode Demo Lokal.",
    `${message} Jika halaman live hanya menampilkan Memuat halaman..., pastikan config.js ikut terdeploy dan dipanggil sebelum script.js.`
  );
}

function cloneData(value) {
  return value === null || value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function generateClientId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getConfigValue(key, fallback) {
  const value = CONFIG[key];
  return value === undefined || value === null || value === "" ? fallback : value;
}

function isValidSlug(slug) {
  return /^[a-z0-9-]+$/.test(String(slug || ""));
}

function isValidUrl(url) {
  try {
    const parsed = new URL(String(url || ""));
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (error) {
    return false;
  }
}

function isValidHexColor(color) {
  return /^#[0-9A-Fa-f]{6}$/.test(String(color || ""));
}

function normalizeSlug(slug) {
  return String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeBasePath(path) {
  const value = String(path || "/").trim();
  if (!value || value === "/") return "/";
  return `/${value.replace(/^\/+|\/+$/g, "")}/`;
}

function getNextOrder() {
  if (!state.links.length) return 1;
  return Math.max(...state.links.map((link) => Number(link.order) || 0)) + 1;
}

function sortByOrderThenTitle(a, b) {
  const orderA = Number(a.order) || 0;
  const orderB = Number(b.order) || 0;
  if (orderA !== orderB) return orderA - orderB;
  return String(a.title || "").localeCompare(String(b.title || ""), "id");
}

function toBoolean(value) {
  if (typeof value === "boolean") return value;
  return String(value).toLowerCase() === "true" || String(value) === "1";
}

function getInitials(value) {
  const words = String(value || "T")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .split(" ")
    .filter(Boolean);

  if (!words.length) return "T";
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}
