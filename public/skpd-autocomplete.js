(() => {
  const SKPD_REFERENCES = Object.freeze([
    "Sekretariat DPRD Kab. HST",
    "Inspektorat Daerah Kab HST",
    "RSUD H. Damanhuri Barabai",
    "Dinas Pendidikan",
    "Dinas Kesehatan",
    "Dinas Pekerjaan Umum dan Penataan Ruang",
    "Dinas Perumahan Rakyat, Kawasan Permukiman dan Pertanahan",
    "Satuan Polisi Pamong Praja",
    "Dinas Sosial, Pengendalian Penduduk dan Keluarga Berencana, Pemberdayaan Perempuan dan Perlindungan Anak",
    "Dinas Ketahanan Pangan dan Perikanan",
    "Dinas Lingkungan Hidup",
    "Dinas Perhubungan",
    "Dinas Kependudukan dan Pencatatan Sipil",
    "Dinas Pemberdayaan Masyarakat dan Desa",
    "Dinas Perpustakaan",
    "Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu",
    "Dinas Perindustrian, Tenaga Kerja, Koperasi dan Usaha Mikro Kecil dan Menengah",
    "Dinas Pemuda Olahraga, Kebudayaan, Pariwisata dan Ekonomi Kreatif",
    "Dinas Perpustakaan dan Kearsipan",
    "Dinas Pertanian",
    "Dinas Perdagangan",
    "Dinas Komunikasi, Informatika, Statistik dan Persandian",
    "Badan Perencanaan Pembangunan, Riset dan Inovasi Daerah",
    "Badan Pengelola Keuangan dan Aset Daerah",
    "Badan Pengelolaan Keuangan dan Pendapatan Daerah",
    "Badan Pengelola Pajak dan Retribusi Daerah",
    "Badan Kepegawaian dan Pengembangan Sumber Daya Manusia Daerah",
    "Badan Penanggulangan Bencana Daerah dan Pemadam Kebakaran",
    "Badan Kesatuan Bangsa dan Politik",
    "Kecamatan Barabai",
    "Kecamatan Batu Benawa",
    "Kecamatan Hantakan",
    "Kecamatan Haruyan",
    "Kecamatan Labuan Amas Selatan",
    "Kecamatan Labuan Amas Utara",
    "Kecamatan Pandawan",
    "Kecamatan Batang Alai Selatan",
    "Kecamatan Batang Alai Utara",
    "Kecamatan Batang Alai Timur",
    "Kecamatan Limpasu",
    "Bagian Pemerintahan Setda Kab. HST",
    "Bagian Hukum Setda Kab. HST",
    "Bagian Kesejahteraan Rakyat Setda Kab. HST",
    "Bagian Perekonomian dan Sumber Daya Alam Setda Kab. HST",
    "Bagian Administrasi Pembangunan Setda Kab. HST",
    "Bagian Perekonomian dan Pembangunan Setda Kab. HST",
    "Bagian Pengadaan Barang dan Jasa Setda Kab. HST",
    "Bagian Organisasi Setda Kab. HST",
    "Bagian Protokol dan Komunikasi Pimpinan Setda Kab. HST",
    "Bagian Umum Setda Kab. HST",
    "Bagian Perencanaan dan Keuangan Setda Kab. HST"
  ]);

  function filterSkpdReferences(query = "") {
    const normalized = String(query || "").trim().toLocaleLowerCase("id-ID");
    if (!normalized) return [...SKPD_REFERENCES];
    return SKPD_REFERENCES.filter(name =>
      name.toLocaleLowerCase("id-ID").includes(normalized)
    );
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SKPD_REFERENCES, filterSkpdReferences };
  }

  if (typeof document === "undefined") return;

  function bindSkpdAutocomplete(inputId, menuId) {
    const input = document.getElementById(inputId);
    const menu = document.getElementById(menuId);
    const wrapper = input && input.closest(".skpd-autocomplete-wrap");
    if (!input || !menu || !wrapper) return;

    let activeIndex = -1;
    let visibleOptions = [];

    function closeMenu() {
      menu.hidden = true;
      menu.replaceChildren();
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      activeIndex = -1;
      visibleOptions = [];
    }

    function selectOption(name) {
      input.value = name;
      closeMenu();
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function setActive(index) {
      const options = Array.from(menu.querySelectorAll(".skpd-autocomplete-option"));
      if (!options.length) return;
      activeIndex = Math.max(0, Math.min(options.length - 1, index));
      options.forEach((option, optionIndex) => {
        const active = optionIndex === activeIndex;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", active ? "true" : "false");
      });
      input.setAttribute("aria-activedescendant", options[activeIndex].id);
      options[activeIndex].scrollIntoView?.({ block: "nearest" });
    }

    function renderOptions(query = "") {
      visibleOptions = filterSkpdReferences(query);
      menu.replaceChildren();
      activeIndex = -1;
      input.removeAttribute("aria-activedescendant");

      if (!visibleOptions.length) {
        closeMenu();
        return;
      }

      visibleOptions.forEach((name, index) => {
        const option = document.createElement("button");
        option.type = "button";
        option.id = `${menuId}Option-${index}`;
        option.className = "skpd-autocomplete-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.textContent = name;
        option.addEventListener("mousedown", event => event.preventDefault());
        option.addEventListener("click", () => selectOption(name));
        menu.appendChild(option);
      });

      menu.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }

    input.setAttribute("autocomplete", "off");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", menuId);
    input.setAttribute("aria-expanded", "false");

    input.addEventListener("focus", () => renderOptions(input.value));
    input.addEventListener("click", () => renderOptions(input.value));
    input.addEventListener("input", () => renderOptions(input.value));

    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (menu.hidden) renderOptions(input.value);
        if (!menu.hidden) setActive(activeIndex + 1);
      } else if (event.key === "ArrowUp") {
        if (!menu.hidden) {
          event.preventDefault();
          setActive(activeIndex < 0 ? 0 : activeIndex - 1);
        }
      } else if (event.key === "Enter" && !menu.hidden && activeIndex >= 0) {
        event.preventDefault();
        selectOption(visibleOptions[activeIndex]);
      } else if (event.key === "Escape" && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
      }
    });

    document.addEventListener("click", event => {
      if (!wrapper.contains(event.target)) closeMenu();
    });

    if (input.form) {
      input.form.addEventListener("reset", () => {
        setTimeout(closeMenu, 0);
      });
    }
  }

  bindSkpdAutocomplete("asalDinas", "asalDinasOptions");
  bindSkpdAutocomplete("bookingDinas", "bookingDinasOptions");
})();
