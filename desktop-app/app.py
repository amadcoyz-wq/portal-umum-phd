import sys
import webview

PORTAL_URL = "https://portal-umum-phd.amadcoyz.workers.dev/"
APP_TITLE = "Portal Pelayanan PHD — Bagian Hukum Setda Kab. HST"


def main():
    url = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith("http") else PORTAL_URL

    webview.settings["ALLOW_DOWNLOADS"] = True
    webview.settings["OPEN_DEVTOOLS_IN_DEBUG"] = False

    webview.create_window(
        title=APP_TITLE,
        url=url,
        width=1280,
        height=800,
        min_size=(960, 640),
        resizable=True,
        confirm_close=False,
        text_select=True,
    )

    # Edge WebView2 (bawaan Windows 10/11) agar tampilan ringan, cepat,
    # dan fitur cetak (window.print / pop-up cetak Map & Nota Dinas) berjalan normal.
    webview.start(
        gui="edgechromium",
        private_mode=False,
        debug=False,
    )


if __name__ == "__main__":
    main()
