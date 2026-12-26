const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

const ADMIN_SESSION_COOKIE = "__Host-phd_admin_session";
const ADMIN_SESSION_SECONDS = 8 * 60 * 60;
const ADMIN_PIN_PATTERN = /^\d{4}$/;
const PENELITI_SESSION_COOKIE = "__Host-phd_peneliti_session";
const PENELITI_ALLOWED_INFO = new Set([
  "DALAM PROSES KOREKSI",
  "PERLU PERBAIKAN",
  "SELESAI DITELITI",
  "NAIK KE ASISTEN I",
  "NAIK KE ASISTEN II",
  "NAIK KE ASISTEN III",
  "BATAL"
]);

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  const headers = new Headers(JSON_HEADERS);
  for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value);
  return new Response(JSON.stringify(payload), { status, headers });
}

function errorResponse(message, status = 400, extraHeaders = {}) {
  return jsonResponse({ success: false, message }, status, extraHeaders);
}

async function callAdminBackend(env, action, data = {}) {
  const adminUrl = String(env.ADMIN_WEB_APP_URL || "").trim();
  const apiKey = String(env.ADMIN_API_KEY || "").trim();

  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(adminUrl)) {
    throw new Error("ADMIN_WEB_APP_URL belum diatur dengan URL Web App backend ADMIN yang benar.");
  }
  if (!apiKey) {
    throw new Error("ADMIN_API_KEY belum diatur pada Cloudflare Worker.");
  }

  const response = await fetch(adminUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, apiKey, data: data || {} }),
    redirect: "follow",
    // Reset membuat salinan penuh spreadsheet sebelum menghapus data,
    // sehingga diberi batas waktu lebih panjang daripada aksi rutin.
    signal: AbortSignal.timeout(action === "resetDataOperasional" ? 120000 : 30000)
  });

  const responseText = await response.text();
  let result;
  try {
    result = JSON.parse(responseText);
  } catch (_) {
    throw new Error("Backend ADMIN memberikan respons yang tidak dapat dibaca. Periksa URL deployment dan akses Web App ADMIN.");
  }

  if (!response.ok || !result || result.success !== true) {
    throw new Error(result && result.message ? result.message : "Permintaan ke backend ADMIN gagal.");
  }
  return result;
}

// Aksi ADMIN yang tersedia pada Code.gs; dua aksi reset memerlukan patch Apps Script yang disertakan.
const ADMIN_ACTIONS = new Set([
  "simpanPermohonan",
  "ambilDataRegister",
  "editDataRegister",
  "simpanBooking",
  "editBooking",
  "ubahStatusBooking",
  "infoPenomoranSK",
  "simpanSKSelesai",
  "ubahTandaTanganSK",
  "ubahTanggalPenetapanSK",
  "ubahJudulProdukHukumSK",
  "pratinjauResetDataOperasional",
  "resetDataOperasional"
]);

function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  const prefix = name + "=";
  for (const part of header.split(";")) {
    const item = part.trim();
    if (item.startsWith(prefix)) return item.slice(prefix.length);
  }
  return "";
}

function sameOriginPost(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch (_) {
    return false;
  }
}

async function sessionSigningKey(passwordSecret) {
  const material = new TextEncoder().encode(passwordSecret + "\u0000PHD_ADMIN_SESSION_V1");
  return crypto.subtle.importKey(
    "raw",
    material,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createSessionToken(passwordSecret) {
  const now = Math.floor(Date.now() / 1000);
  const nonce = new Uint8Array(16);
  crypto.getRandomValues(nonce);
  const payload = {
    sub: "admin",
    iat: now,
    exp: now + ADMIN_SESSION_SECONDS,
    nonce: base64UrlEncode(nonce)
  };
  const body = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await sessionSigningKey(passwordSecret);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return body + "." + base64UrlEncode(signature);
}

async function verifyAdminSession(request, env) {
  const passwordSecret = String(env.ADMIN_PASSWORD || "");
  if (!ADMIN_PIN_PATTERN.test(passwordSecret)) return false;

  const token = getCookie(request, ADMIN_SESSION_COOKIE);
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  try {
    const bodyBytes = base64UrlDecode(parts[0]);
    const payload = JSON.parse(new TextDecoder().decode(bodyBytes));
    const now = Math.floor(Date.now() / 1000);
    if (payload.sub !== "admin" || !Number.isFinite(payload.exp) || !Number.isFinite(payload.iat)) return false;
    if (payload.exp <= now || payload.iat > now + 60) return false;
    if (payload.exp - payload.iat > ADMIN_SESSION_SECONDS + 5) return false;

    const key = await sessionSigningKey(passwordSecret);
    return await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(parts[1]),
      new TextEncoder().encode(parts[0])
    );
  } catch (_) {
    return false;
  }
}

async function passwordMatches(candidate, configured) {
  const encoder = new TextEncoder();
  const [candidateHash, configuredHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(candidate)),
    crypto.subtle.digest("SHA-256", encoder.encode(configured))
  ]);
  const a = new Uint8Array(candidateHash);
  const b = new Uint8Array(configuredHash);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

async function handleAdminAuthRequest(request, env, url) {
  if (url.pathname === "/api/admin/session" && request.method === "GET") {
    const authenticated = await verifyAdminSession(request, env);
    return authenticated
      ? jsonResponse({ success: true, authenticated: true })
      : errorResponse("Sesi ADMIN tidak aktif. Silakan masuk kembali.", 401);
  }

  if (url.pathname === "/api/admin/login" && request.method === "POST") {
    if (!sameOriginPost(request)) return errorResponse("Permintaan login tidak diizinkan.", 403);

    // Fail closed: login tidak diaktifkan jika rate limiter belum terpasang.
    if (!env.ADMIN_LOGIN_LIMITER || typeof env.ADMIN_LOGIN_LIMITER.limit !== "function") {
      return errorResponse("Perlindungan percobaan PIN belum aktif. Periksa binding ADMIN_LOGIN_LIMITER di Cloudflare.", 503);
    }

    // Batas 5 percobaan per 60 detik per kombinasi IP dan browser.
    // Cloudflare Rate Limiting API bersifat approximate dan dihitung per lokasi Cloudflare.
    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown-ip";
    const userAgent = request.headers.get("User-Agent") || "unknown-agent";
    const rateKeyBytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(clientIp + "\u0000" + userAgent)
    );
    const rateKey = Array.from(new Uint8Array(rateKeyBytes), byte => byte.toString(16).padStart(2, "0")).join("");

    let rateResult;
    try {
      rateResult = await env.ADMIN_LOGIN_LIMITER.limit({ key: rateKey });
    } catch (_) {
      return errorResponse("Layanan pembatasan percobaan PIN sedang tidak tersedia. Coba kembali nanti.", 503);
    }
    if (!rateResult || rateResult.success !== true) {
      return errorResponse("Terlalu banyak percobaan PIN. Silakan tunggu sekitar 1 menit sebelum mencoba kembali.", 429, { "Retry-After": "60" });
    }

    const configuredPassword = String(env.ADMIN_PASSWORD || "");
    if (!ADMIN_PIN_PATTERN.test(configuredPassword)) {
      return errorResponse("PIN ADMIN belum dikonfigurasi dengan benar. Atur Secret ADMIN_PASSWORD tepat 4 digit angka.", 503);
    }

    let payload;
    try {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > 4096) return errorResponse("Permintaan login terlalu besar.", 413);
      payload = await request.json();
    } catch (_) {
      return errorResponse("Format permintaan PIN tidak valid.", 400);
    }

    const pin = String(payload && payload.password || "").trim();
    const valid = ADMIN_PIN_PATTERN.test(pin) && await passwordMatches(pin, configuredPassword);
    if (!valid) {
      await new Promise(resolve => setTimeout(resolve, 350));
      return errorResponse("PIN ADMIN tidak sesuai. Silakan coba kembali.", 401);
    }

    const token = await createSessionToken(configuredPassword);
    const cookie = `${ADMIN_SESSION_COOKIE}=${token}; Max-Age=${ADMIN_SESSION_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Strict`;
    return jsonResponse(
      { success: true, message: "Autentikasi ADMIN berhasil." },
      200,
      { "Set-Cookie": cookie }
    );
  }

  if (url.pathname === "/api/admin/logout" && request.method === "POST") {
    if (!sameOriginPost(request)) return errorResponse("Permintaan logout tidak diizinkan.", 403);
    const cookie = `${ADMIN_SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict`;
    return jsonResponse({ success: true, message: "Anda telah keluar dari ADMIN." }, 200, { "Set-Cookie": cookie });
  }

  return errorResponse("Endpoint autentikasi ADMIN tidak ditemukan.", 404);
}

function noStoreAsset(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store, private");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "same-origin");
  headers.set("X-Frame-Options", "DENY");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function handleAdminApiRequest(request, env, url) {
  if (!(await verifyAdminSession(request, env))) {
    return errorResponse("Sesi ADMIN tidak aktif. Silakan masuk kembali melalui tombol ADMIN pada halaman utama.", 401);
  }
  if (request.method !== "POST") return errorResponse("Metode permintaan tidak diizinkan.", 405);
  if (!sameOriginPost(request)) return errorResponse("Permintaan ADMIN tidak diizinkan.", 403);

  const action = url.pathname.slice("/admin/api/".length).trim();
  if (!ADMIN_ACTIONS.has(action)) return errorResponse("Aksi ADMIN tidak dikenal atau tidak diizinkan.", 404);

  let payload;
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 50000) return errorResponse("Ukuran data ADMIN terlalu besar.", 413);
    payload = await request.json();
  } catch (_) {
    return errorResponse("Format data ADMIN tidak valid.", 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return errorResponse("Data ADMIN tidak valid.", 400);
  }
  const data = payload.data == null ? {} : payload.data;
  if (typeof data !== "object" || Array.isArray(data)) return errorResponse("Isi data ADMIN tidak valid.", 400);

  try {
    return jsonResponse(await callAdminBackend(env, action, data));
  } catch (error) {
    return errorResponse(error && error.message ? error.message : "Permintaan ADMIN gagal.", 502);
  }
}

async function handleAdminRequest(request, env, url) {
  if (url.pathname.startsWith("/admin/api/")) {
    return handleAdminApiRequest(request, env, url);
  }

  // The public Monitoring page reuses this static renderer. Serve only this
  // non-sensitive JavaScript asset without an ADMIN session; keep the rest
  // of /admin/* behind the normal session check.
  if (url.pathname === "/admin/admin-print.js") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return errorResponse("Metode permintaan tidak diizinkan.", 405);
    }
    return noStoreAsset(await env.ASSETS.fetch(request));
  }

  if (!(await verifyAdminSession(request, env))) {
    return Response.redirect(new URL("/?admin=required", request.url), 302);
  }

  if (url.pathname === "/admin") {
    return Response.redirect(new URL("/admin/", request.url), 302);
  }
  if (url.pathname === "/admin/") {
    const assetUrl = new URL(request.url);
    assetUrl.pathname = "/admin/index.html";
    const assetRequest = new Request(assetUrl.toString(), { method: "GET", headers: request.headers });
    return noStoreAsset(await env.ASSETS.fetch(assetRequest));
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return errorResponse("Metode permintaan tidak diizinkan.", 405);
  }
  return noStoreAsset(await env.ASSETS.fetch(request));
}

async function handleApiRequest(request, env, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    return jsonResponse({ success: true, message: "Portal UMUM PHD Cloudflare aktif." });
  }

  if (request.method === "GET" && url.pathname === "/api/suggestions") {
    try {
      return jsonResponse(await callAdminBackend(env, "publicAmbilRekomendasi", {}));
    } catch (error) {
      return errorResponse(error.message || "Gagal mengambil rekomendasi permohonan.", 502);
    }
  }

  if (request.method === "GET" && url.pathname === "/api/qr") {
    const token = String(url.searchParams.get("token") || "").trim();
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(token)) {
      return errorResponse("Token QR tidak valid.", 400);
    }
    try {
      const regData = await callAdminBackend(env, "ambilDataRegister", {});
      const rows = Array.isArray(regData && regData.permohonan) ? regData.permohonan : [];
      const row = rows.find(r => Array.isArray(r) && String(r[13] ?? "").trim() === token);
      if (!row) {
        return errorResponse("Data permohonan untuk QR ini tidak ditemukan.", 404);
      }
      const nomorRegister = String(row[0] ?? "").trim();
      let info = String(row[10] ?? "").trim();
      const selesaiRows = Array.isArray(regData && regData.skSelesai) ? regData.skSelesai : [];
      for (const s of selesaiRows) {
        if (!Array.isArray(s) || String(s[0] ?? "").trim() !== nomorRegister) continue;
        const ttd = String(s[4] ?? "").trim();
        if (/^(true|ya|sudah|1|✓|✔|ditandatangani)$/i.test(ttd)) {
          info = "SK SUDAH SELESAI";
          break;
        }
      }
      return jsonResponse({
        success: true,
        item: {
          nomorRegister,
          tanggalInput: String(row[1] ?? "").trim(),
          tanggalRegistrasi: String(row[1] ?? "").trim(),
          asalDinas: String(row[2] ?? "").trim(),
          tanggalSurat: String(row[3] ?? "").trim(),
          nomorSurat: String(row[4] ?? "").trim(),
          jenisPHD: String(row[5] ?? "").trim(),
          judulProdukHukum: String(row[6] ?? "").trim(),
          info,
          status: info,
          peneliti: String(row[11] ?? "").trim(),
          tanggalBerkasNaik: String(row[12] ?? "").trim(),
          kontakPeneliti: String(row[14] ?? "").trim()
        }
      });
    } catch (error) {
      return errorResponse(error && error.message ? error.message : "Gagal memuat data QR.", 502);
    }
  }

  if (request.method === "GET" && url.pathname === "/api/search") {
    const query = String(url.searchParams.get("q") || "").trim().slice(0, 100);
    try {
      return jsonResponse(await callAdminBackend(env, "publicCariPermohonan", { query }));
    } catch (error) {
      return errorResponse(error.message || "Pencarian permohonan gagal.", 502);
    }
  }

  if (request.method === "POST" && url.pathname === "/api/public/print-map") {
    if (!sameOriginPost(request)) return errorResponse("Asal permintaan tidak diizinkan.", 403);
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 2000) return errorResponse("Permintaan cetak terlalu besar.", 413);
    let payload;
    try {
      payload = await request.json();
    } catch (_) {
      return errorResponse("Format permintaan cetak tidak valid.", 400);
    }
    const nomorRegister = String(payload && payload.nomorRegister || "").trim();
    if (!nomorRegister || nomorRegister.length > 40 || /[\x00-\x1F]/.test(nomorRegister)) {
      return errorResponse("Nomor register tidak valid.", 400);
    }
    try {
      return jsonResponse(
        await callAdminBackend(env, "publicAmbilDataCetakMap", { nomorRegister }),
        200,
        { "Cache-Control": "no-store, private", "Pragma": "no-cache" }
      );
    } catch (error) {
      return errorResponse(error.message || "Data lembar depan map tidak tersedia.", 502, { "Cache-Control": "no-store, private" });
    }
  }

  if (request.method === "POST" && url.pathname === "/api/submit") {
    let data;
    try {
      const contentLength = Number(request.headers.get("content-length") || 0);
      if (contentLength > 20000) return errorResponse("Ukuran data permohonan terlalu besar.", 413);
      data = await request.json();
    } catch (_) {
      return errorResponse("Format data permohonan tidak valid.", 400);
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) return errorResponse("Data permohonan tidak valid.", 400);
    if (String(data.website || "").trim()) return errorResponse("Permohonan tidak dapat diproses.", 400);

    const payload = {
      asalDinas: String(data.asalDinas || "").trim().slice(0, 180),
      tanggalSurat: String(data.tanggalSurat || "").trim().slice(0, 30),
      nomorSurat: String(data.nomorSurat || "").trim().slice(0, 120),
      jenisPHD: String(data.jenisPHD || "").trim().slice(0, 120),
      judulProdukHukum: String(data.judulProdukHukum || "").trim().slice(0, 2000),
      pemohon: String(data.pemohon || "").trim().slice(0, 180),
      nomorHP: String(data.nomorHP || "").trim().slice(0, 30)
    };

    if (!payload.asalDinas || !payload.tanggalSurat || !payload.nomorSurat || !payload.jenisPHD || !payload.judulProdukHukum) {
      return errorResponse("Lengkapi seluruh kolom wajib sebelum mengirim permohonan.", 400);
    }

    try {
      return jsonResponse(await callAdminBackend(env, "publicSimpanPermohonan", payload));
    } catch (error) {
      return errorResponse(error.message || "Terjadi kesalahan saat menyimpan permohonan.", 502);
    }
  }

  return errorResponse("Endpoint tidak ditemukan.", 404);
}


async function penelitiSessionSigningKey(passwordSecret) {
  const material = new TextEncoder().encode(passwordSecret + "\u0000PHD_PENELITI_SESSION_V1");
  return crypto.subtle.importKey(
    "raw",
    material,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createPenelitiSessionToken(passwordSecret) {
  const now = Math.floor(Date.now() / 1000);
  const nonce = new Uint8Array(16);
  crypto.getRandomValues(nonce);
  const payload = {
    sub: "peneliti",
    iat: now,
    exp: now + ADMIN_SESSION_SECONDS,
    nonce: base64UrlEncode(nonce)
  };
  const body = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await penelitiSessionSigningKey(passwordSecret);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return body + "." + base64UrlEncode(signature);
}

async function verifyPenelitiSession(request, env) {
  const passwordSecret = String(env.PENELITI_PIN || "").trim();
  if (!ADMIN_PIN_PATTERN.test(passwordSecret)) return false;

  const token = getCookie(request, PENELITI_SESSION_COOKIE);
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  try {
    const bodyBytes = base64UrlDecode(parts[0]);
    const payload = JSON.parse(new TextDecoder().decode(bodyBytes));
    const now = Math.floor(Date.now() / 1000);
    if (payload.sub !== "peneliti" || !Number.isFinite(payload.exp) || !Number.isFinite(payload.iat)) return false;
    if (payload.exp <= now || payload.iat > now + 60) return false;
    if (payload.exp - payload.iat > ADMIN_SESSION_SECONDS + 5) return false;

    const key = await penelitiSessionSigningKey(passwordSecret);
    return await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(parts[1]),
      new TextEncoder().encode(parts[0])
    );
  } catch (_) {
    return false;
  }
}


function formatNomorWaIndonesia(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return (digits.length >= 9 && digits.length <= 15) ? digits : "";
}

function formatTanggalIndonesia(isoDate) {
  const m = String(isoDate || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(isoDate || "").trim();
}

function buatPesanWaStatus({ pemohon, asalDinas, nomorRegister, judulProdukHukum, infoBaru, tanggalBaru, peneliti }) {
  const sapaan = pemohon ? `Yth. Bapak/Ibu ${pemohon}` : "Yth. Bapak/Ibu";
  const instansi = asalDinas ? ` (${asalDinas})` : "";
  const barisTanggal = tanggalBaru ? `\n- Tanggal: ${formatTanggalIndonesia(tanggalBaru)}` : "";
  const barisPeneliti = peneliti ? `\n- Peneliti: ${peneliti}` : "";

  const catatanPerbaikan = String(infoBaru || "").trim().toUpperCase() === "PERLU PERBAIKAN"
    ? "\n\nMohon menindaklanjuti perbaikan berkas sesuai hasil koreksi peneliti."
    : "";

  return (
    `${sapaan}${instansi},\n\n` +
    `Pemberitahuan perkembangan permohonan Produk Hukum Daerah:\n` +
    `- Nomor Register: ${nomorRegister}\n` +
    `- Judul: ${judulProdukHukum || "-"}\n` +
    `- Status Terbaru: *${String(infoBaru || '').trim()}*` +
    barisTanggal +
    barisPeneliti +
    catatanPerbaikan +
    `\n\nCek detail status: https://portal-umum-phd.amadcoyz.workers.dev/\nTerima kasih.`
  );
}

async function kirimWaFonnte(env, nomorHP, pesan) {
  const token = String(env && env.FONNTE_TOKEN || "").trim();
  if (!token) {
    return { sent: false, reason: "FONNTE_TOKEN belum diatur di Cloudflare Worker." };
  }
  const wa = formatNomorWaIndonesia(nomorHP);
  if (!wa) {
    return { sent: false, reason: "Nomor HP pemohon belum tersedia atau tidak valid." };
  }
  try {
    const form = new URLSearchParams();
    form.set("target", wa);
    form.set("message", pesan);
    form.set("countryCode", "62");
    const res = await fetch("https://api.fonnte.com/send", {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: form.toString()
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch (_) {}
    const ok = res.ok && !(parsed && parsed.status === false);
    return ok
      ? { sent: true, reason: "" }
      : { sent: false, reason: (parsed && parsed.reason) || `Fonnte menolak permintaan (HTTP ${res.status}).` };
  } catch (err) {
    return { sent: false, reason: err && err.message ? err.message : "Gagal menghubungi API Fonnte." };
  }
}

function buatWhatsappUrlStatus(opts) {
  const wa = formatNomorWaIndonesia(opts && opts.nomorHP);
  if (!wa) return "";
  return `https://wa.me/${wa}?text=${encodeURIComponent(buatPesanWaStatus(opts))}`;
}

async function handlePenelitiRequest(request, env, url) {
  if (url.pathname === "/api/peneliti/riwayat" && request.method === "GET") {
    const nomorRegister = String(url.searchParams.get("register") || "").trim();
    if (!/^[1-9]\d*(?:\/\d{4})?$/.test(nomorRegister)) {
      return errorResponse("Nomor register tidak valid.", 400);
    }
    try {
      return jsonResponse(await callAdminBackend(env, "ambilRiwayatBerkas", { nomorRegister }));
    } catch (error) {
      return errorResponse(error && error.message ? error.message : "Gagal memuat riwayat berkas.", 502);
    }
  }

  if (url.pathname === "/api/peneliti/list" && request.method === "GET") {
    const nama = String(url.searchParams.get("nama") || "").trim();
    const norm = v => String(v || "").toUpperCase().replace(/[^A-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const targetNorm = norm(nama);
    if (!targetNorm) return errorResponse("Nama peneliti wajib dipilih.", 400);

    try {
      const hasil = await callAdminBackend(env, "ambilDataRegister", {});
      const rows = Array.isArray(hasil && hasil.permohonan) ? hasil.permohonan : [];
      const selesaiRows = Array.isArray(hasil && hasil.skSelesai) ? hasil.skSelesai : [];
      const registerSelesai = new Set();
      for (const s of selesaiRows) {
        if (!Array.isArray(s)) continue;
        const reg = String(s[0] ?? "").trim();
        const ttd = s[4] === true || /^(true|ya|sudah|1|✓|✔|ditandatangani)$/i.test(String(s[4] ?? "").trim());
        if (reg && ttd) registerSelesai.add(reg);
      }
      const mapped = rows
        .filter(r => Array.isArray(r) && String(r[0] ?? "").trim() !== "" && norm(r[11]).includes(targetNorm))
        .map(r => {
          const nomorRegister = String(r[0] ?? "").trim();
          const status = registerSelesai.has(nomorRegister)
            ? "SK SUDAH SELESAI"
            : String(r[10] ?? "").trim();
          return {
            nomorRegister,
            tanggalRegistrasi: String(r[1] ?? "").trim(),
            asalDinas: String(r[2] ?? "").trim(),
            jenisPHD: String(r[5] ?? "").trim(),
            judulProdukHukum: String(r[6] ?? "").trim(),
            pemohon: String(r[7] ?? "").trim(),
            nomorHP: String(r[8] ?? "").trim(),
            status,
            peneliti: String(r[11] ?? "").trim(),
            tanggalBerkasNaik: String(r[12] ?? "").trim()
          };
        });
      return jsonResponse({ success: true, data: mapped, total: mapped.length });
    } catch (error) {
      return errorResponse(error && error.message ? error.message : "Gagal mengambil daftar berkas peneliti.", 502);
    }
  }

  if (url.pathname === "/api/peneliti/session" && request.method === "GET") {
    const authenticated = (await verifyPenelitiSession(request, env)) || (await verifyAdminSession(request, env));
    return jsonResponse({ success: true, authenticated });
  }

  if (url.pathname === "/api/peneliti/login" && request.method === "POST") {
    if (!sameOriginPost(request)) return errorResponse("Permintaan login tidak diizinkan.", 403);
    if (!env.ADMIN_LOGIN_LIMITER || typeof env.ADMIN_LOGIN_LIMITER.limit !== "function") {
      return errorResponse("Perlindungan percobaan PIN belum aktif. Periksa binding ADMIN_LOGIN_LIMITER di Cloudflare.", 503);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown-ip";
    const userAgent = request.headers.get("User-Agent") || "unknown-agent";
    const rateKeyBytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode("peneliti\u0000" + clientIp + "\u0000" + userAgent)
    );
    const rateKey = Array.from(new Uint8Array(rateKeyBytes), byte => byte.toString(16).padStart(2, "0")).join("");
    let rateResult;
    try {
      rateResult = await env.ADMIN_LOGIN_LIMITER.limit({ key: rateKey });
    } catch (_) {
      return errorResponse("Layanan pembatasan percobaan PIN sedang tidak tersedia.", 503);
    }
    if (!rateResult || rateResult.success !== true) {
      return errorResponse("Terlalu banyak percobaan PIN. Silakan tunggu sekitar 1 menit.", 429, { "Retry-After": "60" });
    }

    const configuredPin = String(env.PENELITI_PIN || "").trim();
    if (!ADMIN_PIN_PATTERN.test(configuredPin)) {
      return errorResponse("PENELITI_PIN belum diatur di Cloudflare Worker (4 digit angka).", 503);
    }

    let payload;
    try {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > 4096) return errorResponse("Permintaan login terlalu besar.", 413);
      payload = await request.json();
    } catch (_) {
      return errorResponse("Format permintaan PIN tidak valid.", 400);
    }

    const pin = String(payload && payload.password || "").trim();
    const valid = ADMIN_PIN_PATTERN.test(pin) && await passwordMatches(pin, configuredPin);
    if (!valid) {
      await new Promise(resolve => setTimeout(resolve, 350));
      return errorResponse("PIN Peneliti tidak sesuai. Silakan coba kembali.", 401);
    }

    const token = await createPenelitiSessionToken(configuredPin);
    const cookie = `${PENELITI_SESSION_COOKIE}=${token}; Max-Age=${ADMIN_SESSION_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Strict`;
    return jsonResponse(
      { success: true, message: "Autentikasi Peneliti berhasil." },
      200,
      { "Set-Cookie": cookie }
    );
  }

  if (url.pathname === "/api/peneliti/logout" && request.method === "POST") {
    if (!sameOriginPost(request)) return errorResponse("Permintaan logout tidak diizinkan.", 403);
    const cookie = `${PENELITI_SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict`;
    return jsonResponse({ success: true, message: "Sesi Peneliti berakhir." }, 200, { "Set-Cookie": cookie });
  }

  if (url.pathname === "/api/peneliti/update-status" && request.method === "POST") {
    if (!((await verifyPenelitiSession(request, env)) || (await verifyAdminSession(request, env)))) {
      return errorResponse("Silakan masukkan PIN Peneliti terlebih dahulu untuk mengubah status.", 401);
    }
    if (!sameOriginPost(request)) return errorResponse("Permintaan tidak diizinkan.", 403);

    let payload;
    try {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > 8192) return errorResponse("Ukuran data terlalu besar.", 413);
      payload = await request.json();
    } catch (_) {
      return errorResponse("Format data tidak valid.", 400);
    }

    const nomorRegister = String(payload && payload.nomorRegister || "").trim();
    const infoBaru = String(payload && payload.info || "").trim().toUpperCase();
    const tanggalBaru = String(payload && payload.tanggalBerkasNaik || "").trim();

    if (!/^[1-9]\d*(?:\/\d{4})?$/.test(nomorRegister)) {
      return errorResponse("Nomor register tidak valid.", 400);
    }
    if (!PENELITI_ALLOWED_INFO.has(infoBaru)) {
      return errorResponse("Status berkas tidak diizinkan.", 400);
    }
    if (tanggalBaru && !/^\d{4}-\d{2}-\d{2}$/.test(tanggalBaru)) {
      return errorResponse("Format tanggal harus YYYY-MM-DD.", 400);
    }

    try {
      const regData = await callAdminBackend(env, "ambilDataRegister", {});
      const rows = Array.isArray(regData && regData.permohonan) ? regData.permohonan : [];
      const row = rows.find(r => Array.isArray(r) && String(r[0] ?? "").trim() === nomorRegister);
      if (!row) {
        return errorResponse("Nomor register tidak ditemukan di spreadsheet.", 404);
      }

      const asalDinas = String(row[2] ?? "").trim();
      const judulProdukHukum = String(row[6] ?? "");
      const pemohon = String(row[7] ?? "").trim();
      const nomorHP = String(row[8] ?? "").trim();
      const infoLama = String(row[10] ?? "");
      const peneliti = String(row[11] ?? "");
      const tanggalLama = String(row[12] ?? "");
      const kontakPeneliti = String(row[14] ?? "");

      const dataUpdate = {
        nomorRegister,
        judulProdukHukum,
        peneliti,
        kontakPeneliti,
        info: infoBaru,
        tanggalBerkasNaik: tanggalBaru,
        sebelumnya: {
          judulProdukHukum,
          info: infoLama,
          peneliti,
          tanggal: tanggalLama,
          kontakPeneliti
        }
      };

      const hasil = await callAdminBackend(env, "editDataRegister", dataUpdate);
      const waPayload = {
        nomorHP,
        pemohon,
        asalDinas,
        nomorRegister,
        judulProdukHukum: judulProdukHukum.trim(),
        infoBaru,
        tanggalBaru,
        peneliti: peneliti.trim()
      };
      const whatsappUrl = buatWhatsappUrlStatus(waPayload);

      return jsonResponse({
        success: true,
        message: hasil.message || "Status berkas berhasil diperbarui.",
        pemohon,
        nomorHP,
        whatsappUrl
      });
    } catch (error) {
      return errorResponse(error && error.message ? error.message : "Gagal memperbarui status berkas.", 502);
    }
  }

  return errorResponse("Endpoint Peneliti tidak ditemukan.", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/admin/")) {
      return handleAdminAuthRequest(request, env, url);
    }
    if (url.pathname.startsWith("/api/peneliti/")) {
      return handlePenelitiRequest(request, env, url);
    }
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return handleAdminRequest(request, env, url);
    }
    if (url.pathname.startsWith("/api/")) {
      return handleApiRequest(request, env, url);
    }
    return env.ASSETS.fetch(request);
  }
};