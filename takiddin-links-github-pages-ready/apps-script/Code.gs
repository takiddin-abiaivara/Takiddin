const ADMIN_PIN = "GANTI_PIN_PRIBADI_TAKIDDIN";
const PROJECTS_SHEET = "Projects";
const LINKS_SHEET = "Links";
const SEEDED_PROPERTY = "TAKIDDIN_LINKS_INITIAL_SEEDED";

const PROJECT_HEADERS = [
  "id",
  "slug",
  "title",
  "description",
  "logo_url",
  "theme_color",
  "active",
  "created_at",
  "updated_at"
];

const LINK_HEADERS = [
  "id",
  "project_id",
  "title",
  "url",
  "parent_id",
  "icon_url",
  "order",
  "active",
  "created_at",
  "updated_at"
];

function doGet(e) {
  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    lock.waitLock(10000);
    locked = true;
    setupSheets();
    lock.releaseLock();
    locked = false;

    const action = getParameter(e, "action");

    if (action === "health") {
      return jsonResponse({
        success: true,
        data: { status: "ok" }
      });
    }

    if (action === "getProjectBySlug") {
      const slug = normalizeSlug(getParameter(e, "slug"));
      if (!slug) throw new Error("Alamat halaman wajib diisi.");
      return jsonResponse({
        success: true,
        data: getProjectBySlug(slug)
      });
    }

    if (action === "listProjects") {
      return jsonResponse({
        success: true,
        data: getProjects()
      });
    }

    if (action === "listLinks") {
      const projectId = String(getParameter(e, "project_id") || "").trim();
      if (!projectId) throw new Error("Halaman wajib dipilih.");
      return jsonResponse({
        success: true,
        data: getLinksByProjectId(projectId)
      });
    }

    return jsonResponse({
      success: false,
      message: "Aksi tidak dikenal."
    });
  } catch (error) {
    return jsonResponse({
      success: false,
      message: error.message || "Terjadi kesalahan."
    });
  } finally {
    if (locked) {
      try {
        lock.releaseLock();
      } catch (error) {
        // Lock may already have been released after initialization.
      }
    }
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);
    setupSheets();

    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("Data tidak ditemukan.");
    }

    const payload = JSON.parse(e.postData.contents);
    const action = String(payload.action || "").trim();
    const data = payload.data || {};

    requireAdminPin(payload.pin);

    if (action === "createProject") {
      return jsonResponse({
        success: true,
        data: createProject(data)
      });
    }

    if (action === "updateProject") {
      return jsonResponse({
        success: true,
        data: updateProject(data)
      });
    }

    if (action === "deleteProject") {
      return jsonResponse({
        success: true,
        data: deleteProject(data.id)
      });
    }

    if (action === "toggleProject") {
      return jsonResponse({
        success: true,
        data: toggleProject(data.id)
      });
    }

    if (action === "createLink") {
      return jsonResponse({
        success: true,
        data: createLink(data)
      });
    }

    if (action === "updateLink") {
      return jsonResponse({
        success: true,
        data: updateLink(data)
      });
    }

    if (action === "deleteLink") {
      return jsonResponse({
        success: true,
        data: deleteLink(data.id)
      });
    }

    if (action === "toggleLink") {
      return jsonResponse({
        success: true,
        data: toggleLink(data.id)
      });
    }

    return jsonResponse({
      success: false,
      message: "Aksi tidak dikenal."
    });
  } catch (error) {
    return jsonResponse({
      success: false,
      message: error.message || "Gagal menyimpan. Periksa kembali isian Anda."
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (error) {
      // Lock may not have been acquired if waitLock failed.
    }
  }
}

function setupSheets() {
  const spreadsheet = getSpreadsheet();
  ensureSheet(spreadsheet, PROJECTS_SHEET, PROJECT_HEADERS);
  ensureSheet(spreadsheet, LINKS_SHEET, LINK_HEADERS);
  seedInitialData();
}

function seedInitialData() {
  const spreadsheet = getSpreadsheet();
  const projectsSheet = ensureSheet(spreadsheet, PROJECTS_SHEET, PROJECT_HEADERS);
  const linksSheet = ensureSheet(spreadsheet, LINKS_SHEET, LINK_HEADERS);
  const properties = PropertiesService.getScriptProperties();

  if (properties.getProperty(SEEDED_PROPERTY) === "true") {
    return;
  }

  if (projectsSheet.getLastRow() > 1) {
    properties.setProperty(SEEDED_PROPERTY, "true");
    return;
  }

  clearDataRows(linksSheet);

  const now = nowIso();
  const seeds = getSeedData();
  const projectRows = [];
  const linkRows = [];

  seeds.forEach(function(seed) {
    const projectId = generateId("prj");
    projectRows.push([
      projectId,
      seed.slug,
      seed.title,
      seed.description,
      "",
      seed.theme_color,
      true,
      now,
      now
    ]);

    seed.links.forEach(function(link, index) {
      const linkId = generateId("lnk");
      linkRows.push([
        linkId,
        projectId,
        link.title,
        link.url || "https://example.com",
        "",
        link.icon_url || "",
        index + 1,
        true,
        now,
        now
      ]);

      if (Array.isArray(link.children)) {
        link.children.forEach(function(child, childIndex) {
          linkRows.push([
            generateId("lnk"),
            projectId,
            child.title,
            child.url || "https://example.com",
            linkId,
            child.icon_url || "",
            childIndex + 1,
            true,
            now,
            now
          ]);
        });
      }
    });
  });

  if (projectRows.length) {
    projectsSheet.getRange(2, 1, projectRows.length, PROJECT_HEADERS.length).setValues(projectRows);
  }

  if (linkRows.length) {
    linksSheet.getRange(2, 1, linkRows.length, LINK_HEADERS.length).setValues(linkRows);
  }

  properties.setProperty(SEEDED_PROPERTY, "true");
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function generateId(prefix) {
  const random = Math.floor(Math.random() * 1000000000).toString(36);
  return prefix + "_" + Date.now().toString(36) + "_" + random;
}

function getProjects() {
  return getSheetObjects(PROJECTS_SHEET, PROJECT_HEADERS).map(normalizeProjectRecord);
}

function getProjectBySlug(slug) {
  const normalizedSlug = normalizeSlug(slug);
  const projects = getProjects();

  for (let i = 0; i < projects.length; i += 1) {
    if (projects[i].slug === normalizedSlug) {
      return projects[i];
    }
  }

  return null;
}

function getLinksByProjectId(projectId) {
  return getSheetObjects(LINKS_SHEET, LINK_HEADERS)
    .map(normalizeLinkRecord)
    .filter(function(link) {
      return link.project_id === projectId;
    })
    .sort(sortLinks);
}

function createProject(data) {
  const now = nowIso();
  const project = normalizeProjectInput(data);
  project.id = generateId("prj");
  project.created_at = now;
  project.updated_at = now;

  validateProject(project, "");
  appendObject(PROJECTS_SHEET, PROJECT_HEADERS, project);
  return project;
}

function updateProject(data) {
  const id = String(data.id || "").trim();
  if (!id) throw new Error("Data halaman tidak ditemukan.");

  const found = findObjectRowById(PROJECTS_SHEET, PROJECT_HEADERS, id);
  if (!found) throw new Error("Data halaman tidak ditemukan.");

  const current = normalizeProjectRecord(found.object);
  const project = normalizeProjectInput(data, current);
  project.id = current.id;
  project.created_at = current.created_at;
  project.updated_at = nowIso();

  validateProject(project, id);
  writeObjectToRow(found.sheet, found.rowNumber, PROJECT_HEADERS, project);
  return project;
}

function deleteProject(id) {
  const projectId = String(id || "").trim();
  if (!projectId) throw new Error("Data halaman tidak ditemukan.");

  const found = findObjectRowById(PROJECTS_SHEET, PROJECT_HEADERS, projectId);
  if (!found) throw new Error("Data halaman tidak ditemukan.");

  found.sheet.deleteRow(found.rowNumber);
  deleteRowsWhere(LINKS_SHEET, LINK_HEADERS, function(link) {
    return link.project_id === projectId;
  });

  return { id: projectId };
}

function toggleProject(id) {
  const projectId = String(id || "").trim();
  if (!projectId) throw new Error("Data halaman tidak ditemukan.");

  const found = findObjectRowById(PROJECTS_SHEET, PROJECT_HEADERS, projectId);
  if (!found) throw new Error("Data halaman tidak ditemukan.");

  const project = normalizeProjectRecord(found.object);
  project.active = !project.active;
  project.updated_at = nowIso();
  writeObjectToRow(found.sheet, found.rowNumber, PROJECT_HEADERS, project);
  return project;
}

function createLink(data) {
  const now = nowIso();
  const link = normalizeLinkInput(data);
  link.id = generateId("lnk");
  link.created_at = now;
  link.updated_at = now;

  validateLink(link, "");
  appendObject(LINKS_SHEET, LINK_HEADERS, link);
  return link;
}

function updateLink(data) {
  const id = String(data.id || "").trim();
  if (!id) throw new Error("Data link tidak ditemukan.");

  const found = findObjectRowById(LINKS_SHEET, LINK_HEADERS, id);
  if (!found) throw new Error("Data link tidak ditemukan.");

  const current = normalizeLinkRecord(found.object);
  const link = normalizeLinkInput(data, current);
  link.id = current.id;
  link.created_at = current.created_at;
  link.updated_at = nowIso();

  validateLink(link, id);
  writeObjectToRow(found.sheet, found.rowNumber, LINK_HEADERS, link);
  return link;
}

function deleteLink(id) {
  const linkId = String(id || "").trim();
  if (!linkId) throw new Error("Data link tidak ditemukan.");

  const found = findObjectRowById(LINKS_SHEET, LINK_HEADERS, linkId);
  if (!found) throw new Error("Data link tidak ditemukan.");

  deleteRowsWhere(LINKS_SHEET, LINK_HEADERS, function(link) {
    return link.id === linkId || link.parent_id === linkId;
  });

  return { id: linkId };
}

function toggleLink(id) {
  const linkId = String(id || "").trim();
  if (!linkId) throw new Error("Data link tidak ditemukan.");

  const found = findObjectRowById(LINKS_SHEET, LINK_HEADERS, linkId);
  if (!found) throw new Error("Data link tidak ditemukan.");

  const link = normalizeLinkRecord(found.object);
  link.active = !link.active;
  link.updated_at = nowIso();
  writeObjectToRow(found.sheet, found.rowNumber, LINK_HEADERS, link);
  return link;
}

function validateProject(project, currentId) {
  if (!project.title || project.title.length < 3) {
    throw new Error("Judul tidak boleh kosong.");
  }

  if (!isValidSlug(project.slug)) {
    throw new Error("Alamat pendek hanya boleh huruf kecil, angka, dan tanda strip.");
  }

  if (project.logo_url && !isValidUrl(project.logo_url)) {
    throw new Error("URL Foto/Logo belum valid.");
  }

  if (!isValidHexColor(project.theme_color)) {
    throw new Error("Warna tema harus valid.");
  }

  if (typeof project.active !== "boolean") {
    throw new Error("Status halaman belum valid.");
  }

  const projects = getProjects();
  const duplicate = projects.some(function(item) {
    return item.slug === project.slug && item.id !== currentId;
  });

  if (duplicate) {
    throw new Error("Alamat Pendek sudah dipakai halaman lain.");
  }
}

function validateLink(link, currentId) {
  if (!link.title || link.title.length < 3) {
    throw new Error("Judul tidak boleh kosong.");
  }

  const project = getProjects().find(function(item) {
    return item.id === link.project_id;
  });

  if (!project) {
    throw new Error("Halaman wajib dipilih.");
  }

  const linksInProject = getLinksByProjectId(link.project_id);
  const hasChildren = currentId && linksInProject.some(function(item) {
    return item.parent_id === currentId;
  });

  if (link.parent_id) {
    if (link.parent_id === currentId) {
      throw new Error("Sub-Link belum valid.");
    }

    const parent = linksInProject.find(function(item) {
      return item.id === link.parent_id;
    });

    if (!parent || parent.parent_id) {
      throw new Error("Sub-Link harus berada di bawah Link Utama pada halaman yang sama.");
    }

    if (hasChildren) {
      throw new Error("Link Utama yang memiliki Sub-Link tidak bisa dijadikan Sub-Link.");
    }
  }

  if (!link.url && !hasChildren) {
    throw new Error("URL tujuan wajib diisi.");
  }

  if (link.url && !isValidUrl(link.url)) {
    throw new Error("URL tujuan belum valid.");
  }

  if (link.icon_url && !isValidUrl(link.icon_url)) {
    throw new Error("URL Icon belum valid.");
  }

  if (!Number.isFinite(Number(link.order))) {
    throw new Error("Urutan link harus berupa angka.");
  }

  if (typeof link.active !== "boolean") {
    throw new Error("Status link belum valid.");
  }
}

function normalizeProjectInput(data, fallback) {
  const base = fallback || {};
  return {
    id: base.id || "",
    slug: normalizeSlug(valueOrDefault(data.slug, base.slug)),
    title: String(valueOrDefault(data.title, base.title) || "").trim(),
    description: String(valueOrDefault(data.description, base.description) || "").trim(),
    logo_url: String(valueOrDefault(data.logo_url, base.logo_url) || "").trim(),
    theme_color: String(valueOrDefault(data.theme_color, base.theme_color || "#99F6E4") || "").trim().toUpperCase(),
    active: parseBoolean(valueOrDefault(data.active, valueOrDefault(base.active, true))),
    created_at: base.created_at || "",
    updated_at: base.updated_at || ""
  };
}

function normalizeLinkInput(data, fallback) {
  const base = fallback || {};
  const orderValue = valueOrDefault(data.order, base.order || 1);

  return {
    id: base.id || "",
    project_id: String(valueOrDefault(data.project_id, base.project_id) || "").trim(),
    title: String(valueOrDefault(data.title, base.title) || "").trim(),
    url: String(valueOrDefault(data.url, base.url) || "").trim(),
    parent_id: String(valueOrDefault(data.parent_id, base.parent_id) || "").trim(),
    icon_url: String(valueOrDefault(data.icon_url, base.icon_url) || "").trim(),
    order: Number(orderValue) || 1,
    active: parseBoolean(valueOrDefault(data.active, valueOrDefault(base.active, true))),
    created_at: base.created_at || "",
    updated_at: base.updated_at || ""
  };
}

function normalizeProjectRecord(project) {
  return {
    id: String(project.id || "").trim(),
    slug: normalizeSlug(project.slug),
    title: String(project.title || "").trim(),
    description: String(project.description || "").trim(),
    logo_url: String(project.logo_url || "").trim(),
    theme_color: String(project.theme_color || "#99F6E4").trim().toUpperCase(),
    active: parseBoolean(project.active),
    created_at: stringifyCell(project.created_at),
    updated_at: stringifyCell(project.updated_at)
  };
}

function normalizeLinkRecord(link) {
  return {
    id: String(link.id || "").trim(),
    project_id: String(link.project_id || "").trim(),
    title: String(link.title || "").trim(),
    url: String(link.url || "").trim(),
    parent_id: String(link.parent_id || "").trim(),
    icon_url: String(link.icon_url || "").trim(),
    order: Number(link.order) || 1,
    active: parseBoolean(link.active),
    created_at: stringifyCell(link.created_at),
    updated_at: stringifyCell(link.updated_at)
  };
}

function getSeedData() {
  return [
    {
      slug: "takiddin",
      title: "Dr. Takiddin, M.Pd.",
      description: "Dosen, peneliti, dan penulis bidang Pendidikan Dasar, IPS MI/SD, serta kajian sosial anak usia sekolah dasar.",
      theme_color: "#99F6E4",
      links: [
        { title: "Profil Akademik", url: "https://example.com" },
        { title: "Google Scholar", url: "https://example.com" },
        {
          title: "Publikasi dan Buku",
          url: "https://example.com",
          children: [
            { title: "Publikasi Ilmiah", url: "https://example.com" },
            { title: "Buku dan Naskah", url: "https://example.com" }
          ]
        }
      ]
    },
    {
      slug: "profil",
      title: "Profil Akademik",
      description: "Informasi singkat profil akademik, bidang keahlian, dan aktivitas ilmiah Dr. Takiddin, M.Pd.",
      theme_color: "#BFDBFE",
      links: [
        { title: "Biodata Akademik", url: "https://example.com" },
        { title: "Bidang Keahlian", url: "https://example.com" },
        { title: "Aktivitas Ilmiah", url: "https://example.com" }
      ]
    },
    {
      slug: "publikasi",
      title: "Publikasi Ilmiah",
      description: "Kumpulan tautan artikel jurnal, buku, book chapter, dan karya akademik.",
      theme_color: "#DDD6FE",
      links: [
        { title: "Google Scholar", url: "https://example.com" },
        { title: "SINTA", url: "https://example.com" },
        { title: "ORCID", url: "https://example.com" }
      ]
    },
    {
      slug: "riset",
      title: "Riset dan Proyek Akademik",
      description: "Portal tautan penelitian, instrumen, data, dan proyek akademik yang sedang dikembangkan.",
      theme_color: "#BBF7D0",
      links: [
        {
          title: "Proyek Jurnal Scopus",
          url: "https://example.com",
          children: [
            { title: "Instrumen Penelitian", url: "https://example.com" },
            { title: "Data Riset", url: "https://example.com" }
          ]
        },
        { title: "Peta Riset", url: "https://example.com" },
        { title: "Kolaborasi Akademik", url: "https://example.com" }
      ]
    },
    {
      slug: "buku",
      title: "Buku dan Naskah Akademik",
      description: "Kumpulan tautan buku referensi, naskah akademik, draft buku, dan dokumen penulisan.",
      theme_color: "#FED7AA",
      links: [
        { title: "Buku Referensi", url: "https://example.com" },
        { title: "Draft Buku", url: "https://example.com" },
        { title: "Book Chapter", url: "https://example.com" }
      ]
    },
    {
      slug: "perkuliahan",
      title: "Perkuliahan",
      description: "Tautan materi kuliah, kontrak perkuliahan, referensi, dan informasi akademik untuk mahasiswa.",
      theme_color: "#FBCFE8",
      links: [
        {
          title: "Mata Kuliah IPS MI/SD",
          url: "https://example.com",
          children: [
            { title: "Materi Kuliah", url: "https://example.com" },
            { title: "Informasi Tugas", url: "https://example.com" }
          ]
        },
        { title: "Kontrak Perkuliahan", url: "https://example.com" },
        { title: "Referensi Mahasiswa", url: "https://example.com" }
      ]
    },
    {
      slug: "bimbingan",
      title: "Bimbingan Mahasiswa",
      description: "Tautan untuk bimbingan skripsi, artikel, tugas akhir, dan konsultasi akademik.",
      theme_color: "#FEF3C7",
      links: [
        { title: "Form Bimbingan", url: "https://example.com" },
        { title: "Jadwal Bimbingan", url: "https://example.com" },
        { title: "Template Artikel", url: "https://example.com" }
      ]
    },
    {
      slug: "youtube",
      title: "YouTube dan Media Edukasi",
      description: "Tautan kanal, konten edukatif, cerita bergambar, dan media pembelajaran digital.",
      theme_color: "#CBD5E1",
      links: [
        { title: "Kanal YouTube", url: "https://example.com" },
        { title: "Cerita Bergambar", url: "https://example.com" },
        { title: "Media Pembelajaran", url: "https://example.com" }
      ]
    },
    {
      slug: "materi-kuliah",
      title: "Materi Kuliah",
      description: "Kumpulan bahan kuliah, slide, handout, referensi, dan dokumen pendukung pembelajaran.",
      theme_color: "#BFDBFE",
      links: [
        { title: "Slide Kuliah", url: "https://example.com" },
        { title: "Handout Mahasiswa", url: "https://example.com" },
        { title: "Referensi Pendukung", url: "https://example.com" }
      ]
    },
    {
      slug: "jurnal-scopus",
      title: "Jurnal Scopus",
      description: "Portal kerja akademik untuk naskah, referensi, instrumen, dan target publikasi Scopus.",
      theme_color: "#E9D5FF",
      links: [
        { title: "Target Jurnal", url: "https://example.com" },
        { title: "Manajemen Referensi", url: "https://example.com" },
        { title: "Draft Naskah", url: "https://example.com" }
      ]
    }
  ];
}

function getSpreadsheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error("Buka Apps Script dari Google Sheet khusus takiddin-links.");
  }
  return spreadsheet;
}

function ensureSheet(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  } else {
    const currentHeaders = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    const hasHeaders = currentHeaders.some(function(value) {
      return String(value || "").trim() !== "";
    });

    if (!hasHeaders) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
  }

  return sheet;
}

function getSheetObjects(sheetName, headers) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();

  return values
    .filter(function(row) {
      return row.some(function(cell) {
        return String(cell || "").trim() !== "";
      });
    })
    .map(function(row) {
      const object = {};
      headers.forEach(function(header, index) {
        object[header] = row[index];
      });
      return object;
    });
}

function appendObject(sheetName, headers, object) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  sheet.appendRow(headers.map(function(header) {
    return object[header];
  }));
}

function writeObjectToRow(sheet, rowNumber, headers, object) {
  sheet.getRange(rowNumber, 1, 1, headers.length).setValues([
    headers.map(function(header) {
      return object[header];
    })
  ]);
}

function findObjectRowById(sheetName, headers, id) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return null;

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();

  for (let index = 0; index < values.length; index += 1) {
    if (String(values[index][0] || "").trim() === id) {
      const object = {};
      headers.forEach(function(header, columnIndex) {
        object[header] = values[index][columnIndex];
      });

      return {
        sheet: sheet,
        rowNumber: index + 2,
        object: object
      };
    }
  }

  return null;
}

function deleteRowsWhere(sheetName, headers, predicate) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();

  for (let index = values.length - 1; index >= 0; index -= 1) {
    const object = {};
    headers.forEach(function(header, columnIndex) {
      object[header] = values[index][columnIndex];
    });

    if (predicate(normalizeObjectForSheet(sheetName, object))) {
      sheet.deleteRow(index + 2);
    }
  }
}

function clearDataRows(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
  }
}

function normalizeObjectForSheet(sheetName, object) {
  if (sheetName === PROJECTS_SHEET) {
    return normalizeProjectRecord(object);
  }

  return normalizeLinkRecord(object);
}

function getParameter(e, key) {
  if (!e || !e.parameter) return "";
  return e.parameter[key] || "";
}

function requireAdminPin(pin) {
  if (String(pin || "") !== ADMIN_PIN) {
    throw new Error("PIN admin tidak sesuai.");
  }
}

function valueOrDefault(value, fallback) {
  return value === undefined || value === null ? fallback : value;
}

function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  const text = String(value || "").toLowerCase().trim();
  return text === "true" || text === "1" || text === "yes" || text === "aktif";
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

function isValidSlug(slug) {
  return /^[a-z0-9-]+$/.test(String(slug || ""));
}

function isValidUrl(url) {
  return /^https?:\/\/[^\s]+$/i.test(String(url || "").trim());
}

function isValidHexColor(color) {
  return /^#[0-9A-Fa-f]{6}$/.test(String(color || "").trim());
}

function sortLinks(a, b) {
  const orderA = Number(a.order) || 0;
  const orderB = Number(b.order) || 0;

  if (orderA !== orderB) {
    return orderA - orderB;
  }

  return String(a.title || "").localeCompare(String(b.title || ""));
}

function stringifyCell(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'");
  }

  return String(value || "");
}

function nowIso() {
  return new Date().toISOString();
}
