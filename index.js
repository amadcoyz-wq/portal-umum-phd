const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: JSON_HEADERS
  });
}

function errorResponse(message, status = 400) {
  return jsonResponse({ success: false, message }, status);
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
    body: JSON.stringify({
      action,
      apiKey,
      data: data || {}
    }),
    redirect: "follow"
  });

  const responseText = await response.text();
  let result;

  try {
    result = JSON.parse(responseText);
  } catch (error) {
    throw new Error("Backend ADMIN memberikan respons yang tidak dapat dibaca. Periksa URL deployment dan akses Web App ADMIN.");
  }

  if (!response.ok || !result || result.success !== true) {
    throw new Error(result && result.message ? result.message : "Permintaan ke backend ADMIN gagal.");
  }

  return result;
}

async function handleApiRequest(request, env, url) {
  if (request.method === "GET" && url.pathname === "/api/health") {
    return jsonResponse({
      success: true,
      message: "Portal UMUM PHD Cloudflare aktif."
    });
  }

  if (request.method === "GET" && url.pathname === "/api/suggestions") {
    try {
      return jsonResponse(await callAdminBackend(env, "publicAmbilRekomendasi", {}));
    } catch (error) {
      return errorResponse(error.message || "Gagal mengambil rekomendasi permohonan.", 502);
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

  if (request.method === "POST" && url.pathname === "/api/submit") {
    let data;
    try {
      const contentLength = Number(request.headers.get("content-length") || 0);
      if (contentLength > 20000) {
        return errorResponse("Ukuran data permohonan terlalu besar.", 413);
      }
      data = await request.json();
    } catch (error) {
      return errorResponse("Format data permohonan tidak valid.", 400);
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return errorResponse("Data permohonan tidak valid.", 400);
    }
    if (String(data.website || "").trim()) {
      return errorResponse("Permohonan tidak dapat diproses.", 400);
    }

    const payload = {
      asalDinas: String(data.asalDinas || "").trim().slice(0, 180),
      tanggalSurat: String(data.tanggalSurat || "").trim().slice(0, 30),
      nomorSurat: String(data.nomorSurat || "").trim().slice(0, 120),
      jenisPHD: String(data.jenisPHD || "").trim().slice(0, 120),
      judulProdukHukum: String(data.judulProdukHukum || "").trim().slice(0, 2000),
      pemohon: String(data.pemohon || "").trim().slice(0, 180),
      nomorHP: String(data.nomorHP || "").trim().slice(0, 30)
    };

    if (!payload.asalDinas || !payload.tanggalSurat || !payload.nomorSurat ||
        !payload.jenisPHD || !payload.judulProdukHukum) {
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return handleApiRequest(request, env, url);
    }

    return env.ASSETS.fetch(request);
  }
};
