#!/usr/bin/env python3
"""Full-page screenshots over the local clean-URL server (Playwright + /usr/bin/google-chrome).

    python3 tools/shoot.py components 1280,390 /home/claude/work/redesign/shots
    python3 tools/shoot.py careers,business 390 /tmp/shots --reduced   # emulate prefers-reduced-motion
    python3 tools/shoot.py components 390 /tmp/shots --nojs           # JavaScript disabled

Writes <out>/<page>-<width>.png and prints console errors. Scrolls the page first so scroll reveals finish.
"""
import socket
import sys
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from serve import ROOT, Handler  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402


def main():
    pages = sys.argv[1].split(",") if len(sys.argv) > 1 else ["components"]
    widths = [int(w) for w in (sys.argv[2] if len(sys.argv) > 2 else "1280,390").split(",")]
    out = Path(sys.argv[3] if len(sys.argv) > 3 else "/tmp/shots")
    out.mkdir(parents=True, exist_ok=True)
    reduced, nojs = "--reduced" in sys.argv, "--nojs" in sys.argv
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w in widths:
            ctx = b.new_context(viewport={"width": w, "height": 900}, device_scale_factor=1,
                                reduced_motion="reduce" if reduced else "no-preference", java_script_enabled=not nojs)
            ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            ctx.route("**/fonts.gstatic.com/**", lambda r: r.abort())
            for name in pages:
                pg = ctx.new_page()
                errs = []
                pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: errs.append(str(e)))
                pg.goto(f"http://127.0.0.1:{port}/" + ("" if name == "index" else name), wait_until="load")
                if nojs:  # evaluate() can't run without JavaScript: capture as-is
                    f = out / f"{name.replace('/', '-')}-{w}-nojs.png"
                    pg.screenshot(path=str(f), full_page=True)
                    print(f, "errors=", errs or "none"); pg.close(); continue
                h = pg.evaluate("document.documentElement.scrollHeight")
                for y in range(0, h + 900, 450):
                    pg.evaluate(f"window.scrollTo(0,{y})"); pg.wait_for_timeout(60)
                pg.wait_for_timeout(1600)
                # full-page capture: show the end state of scroll-driven reveals (they key off the live viewport)
                pg.add_style_tag(content="html.sd [data-reveal]{animation:none!important;opacity:1!important;translate:none!important}")
                pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(400)
                sw = pg.evaluate("document.documentElement.scrollWidth")
                f = out / f"{name.replace('/', '-')}-{w}{'-reduced' if reduced else ''}{'-nojs' if nojs else ''}.png"
                pg.screenshot(path=str(f), full_page=True)
                errs = [e for e in errs if "fonts.g" not in e and "ERR_FAILED" not in e]
                print(f"{f}  height={h}  scrollWidth={sw}{' OVERFLOW' if sw > w else ''}  errors={errs or 'none'}")
                pg.close()
            ctx.close()
        b.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
