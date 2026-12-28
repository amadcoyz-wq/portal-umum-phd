import os
import sys
import webview

PORTAL_URL = "https://portal-umum-phd.amadcoyz.workers.dev/"
APP_TITLE = "Portal Pelayanan PHD — Bagian Hukum Setda Kab. HST"

# Intersep tautan target="_blank" (mis. Cetak Nota Dinas & Pengaturan ke public-html-phd)
# dan window.open('', '_blank') / 'about:blank' (mis. Cetak Lembar Depan Map & Rekap SK)
# agar terbuka di jendela aplikasi baru, bukan diblokir oleh WebView2.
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

  var origOpen = window.open ? window.open.bind(window) : null;
  window.open = function (url, name, specs) {
    var u = String(url || '').trim();
    var hasApi = window.pywebview && window.pywebview.api;

    // Jika URL adalah tautan http(s) ke luar / Nota Dinas, buka di jendela aplikasi baru
    if (hasApi && window.pywebview.api.open_url && /^https?:\/\//i.test(u)) {
      var isExternalPhd = u.indexOf('public-html-phd.amadcoyz.workers.dev') !== -1;
      var title = isExternalPhd ? 'Nota Dinas PHD — Bagian Hukum Kab. HST' : 'Dokumen PHD';
      window.pywebview.api.open_url(u, title);
      return { closed: false, focus: function () {}, close: function () {} };
    }

    // Jika popup cetak kosong ('' atau 'about:blank'), tangkap isi HTML-nya
    // dan buka di jendela pratinjau cetak native pywebview.
    if (hasApi && window.pywebview.api.open_html && (u === '' || u === 'about:blank')) {
      var buffer = [];
      var opened = false;
      function _bukaLokasi(targetUrl) {
        var t = String(targetUrl || '').trim();
        if (!t) return;
        try {
          var abs = new URL(t, window.location.href).href;
          if (/^https?:\/\//i.test(abs)) {
            if (window.pywebview && window.pywebview.api && window.pywebview.api.open_url) {
              var title = /\/admin(\/|$)/i.test(abs)
                ? 'ADMIN PHD — Bagian Hukum Kab. HST'
                : (abs.indexOf('public-html-phd.amadcoyz.workers.dev') !== -1
                    ? 'Nota Dinas PHD — Bagian Hukum Kab. HST'
                    : 'Portal PHD — Bagian Hukum Kab. HST');
              window.pywebview.api.open_url(abs, title);
            } else {
              window.location.assign(abs);
            }
          }
        } catch (err) {
          window.location.assign(t);
        }
      }
      var proxy = {
        closed: false,
        opener: null,
        focus: function () {},
        close: function () { proxy.closed = true; },
        print: function () {},
        location: {
          replace: _bukaLokasi,
          assign: _bukaLokasi
        },
        document: {
          title: '',
          body: { innerHTML: '' },
          open: function () {
            buffer = [];
            opened = false;
          },
          write: function () {
            for (var i = 0; i < arguments.length; i++) {
              buffer.push(String(arguments[i]));
            }
          },
          writeln: function () {
            for (var i = 0; i < arguments.length; i++) {
              buffer.push(String(arguments[i]));
            }
            buffer.push('\n');
          },
          close: function () {
            if (opened) return;
            var html = buffer.join('');
            // Abaikan layar sementara "Menyiapkan cetak" agar jendela hanya terbuka sekali saat HTML final siap
            if (!html.trim() || /Menyiapkan lembar depan map/i.test(html)) {
              return;
            }
            opened = true;
            window.pywebview.api.open_html(html, 'Pratinjau Cetak — Bagian Hukum Kab. HST');
          }
        }
      };
      return proxy;
    }

    return origOpen ? origOpen(url, name, specs) : null;
  };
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

    def open_html(self, html, title="Pratinjau Cetak — Bagian Hukum Kab. HST"):
        if not html:
            return False
        win = webview.create_window(
            title=title,
            html=str(html),
            width=980,
            height=820,
            min_size=(720, 520),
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
