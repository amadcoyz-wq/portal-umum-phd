import os
import sys
import webview

PORTAL_URL = "https://portal-umum-phd.amadcoyz.workers.dev/"
APP_TITLE = "Portal Pelayanan PHD — Bagian Hukum Setda Kab. HST"

# Intersep tautan target="_blank" (mis. Cetak Nota Dinas & Pengaturan ke public-html-phd)
# agar terbuka di jendela aplikasi baru, bukan diblokir atau hilang di WebView2.
INTERCEPT_BLANK_LINKS_JS = r"""
(function () {
  if (window.__phdBlankInterceptorInstalled) return;
  window.__phdBlankInterceptorInstalled = true;

  document.addEventListener('click', function (ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!link) return;

    var target = (link.getAttribute('target') || '').toLowerCase();
    var href = link.href || '';
    var isExternalPhd = href.indexOf('public-html-phd.amadcoyz.workers.dev') !== -1;

    if ((target === '_blank' || isExternalPhd) && /^https?:\/\//i.test(href)) {
      if (window.pywebview && window.pywebview.api && window.pywebview.api.open_url) {
        ev.preventDefault();
        var title = isExternalPhd ? 'Nota Dinas PHD — Bagian Hukum Kab. HST' : 'Dokumen PHD';
        window.pywebview.api.open_url(href, title);
      }
    }
  }, true);
})();
"""


class DesktopAPI:
    def open_url(self, url, title="Nota Dinas PHD — Bagian Hukum Kab. HST"):
        if not url or not str(url).startswith(("http://", "https://")):
            return False
        win = webview.create_window(
            title=title,
            url=str(url),
            width=1120,
            height=780,
            min_size=(820, 580),
            resizable=True,
            text_select=True,
            js_api=self,
        )
        win.events.loaded += lambda: _inject_handler(win)
        return True


def _inject_handler(win):
    try:
        win.evaluate_js(INTERCEPT_BLANK_LINKS_JS)
    except Exception:
        pass


def _aktifkan_silent_print():
    # Aktifkan cetak langsung ke printer default Windows tanpa dialog pilihan printer/kopi.
    # Untuk menonaktifkan sementara, jalankan EXE dengan argumen: --with-print-dialog
    if "--with-print-dialog" in sys.argv:
        return
    existing = os.environ.get("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "").strip()
    if "--kiosk-printing" not in existing:
        os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = f"{existing} --kiosk-printing".strip()


def main():
    _aktifkan_silent_print()
    args = [a for a in sys.argv[1:] if a != "--with-print-dialog"]
    url = args[0] if args and args[0].startswith("http") else PORTAL_URL

    webview.settings["ALLOW_DOWNLOADS"] = True
    webview.settings["OPEN_DEVTOOLS_IN_DEBUG"] = False

    api = DesktopAPI()
    main_window = webview.create_window(
        title=APP_TITLE,
        url=url,
        width=1280,
        height=800,
        min_size=(960, 640),
        resizable=True,
        confirm_close=False,
        text_select=True,
        js_api=api,
    )
    main_window.events.loaded += lambda: _inject_handler(main_window)

    # Edge WebView2 (bawaan Windows 10/11) agar tampilan ringan, cepat,
    # dan fitur cetak (window.print / pop-up cetak Map & Nota Dinas) berjalan normal.
    webview.start(
        gui="edgechromium",
        private_mode=False,
        debug=False,
    )


if __name__ == "__main__":
    main()
