# Example look-script for tools/dev/run.py. `pg` is the Playwright page, already past the intro and character creator.
# Run from the repo root:  python3 tools/dev/run.py . tools/dev/example.py      (PHONE=1 for a phone, W=1900 for a wide screen)
pg.evaluate("UI_DEBUG.openBridge()"); pg.wait_for_selector('.groom canvas', timeout=8000); pg.wait_for_timeout(1500)
pg.evaluate("GROOM.current().place(0, 1.4)"); pg.wait_for_timeout(400)
print('nearest thing to use:', pg.evaluate("GROOM.current().debug().near"))
pg.screenshot(path='/tmp/bridge.png')
