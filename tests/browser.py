import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


base_url = os.environ.get("CINEMA_TEST_URL", "http://127.0.0.1:3411")
artifact_dir = os.environ.get("CINEMA_TEST_ARTIFACTS")


def screenshot(page, filename):
    if artifact_dir:
        target = Path(artifact_dir) / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(target), full_page=True, animations="disabled")


def open_configurator(context):
    page = context.new_page()
    page.goto(base_url)
    expect(page.get_by_role("heading", name="Домашний кинотеатр")).to_be_visible()
    expect(page.get_by_test_id("quote-total")).not_to_have_text("—")
    cover = page.locator('img[src="/media/cinema-room.webp"]')
    expect(cover).to_have_js_property("complete", True)
    assert cover.evaluate("img => img.naturalWidth") > 0
    return page


def share(page):
    page.get_by_role("button", name="Сохранить сборку", exact=True).click()
    link = page.get_by_role("link", name="Открыть сборку", exact=True)
    expect(link).to_be_visible()
    return base_url + link.get_attribute("href")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    buyer = browser.new_context(viewport={"width": 1440, "height": 1000})
    manager = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = open_configurator(buyer)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    viewport = page.get_by_test_id("room-viewport")
    canvas = viewport.locator("canvas")
    expect(canvas).to_have_count(1)
    expect(viewport).to_have_attribute("data-webgl", "true")
    expect(page.get_by_role("group", name="Вид комнаты")).to_have_count(0)
    expect(canvas).to_have_attribute("data-projection", "ready")
    screenshot(page, "cinema-desktop.png")
    initial_render = canvas.screenshot()
    if artifact_dir:
        (Path(artifact_dir) / "cinema-3d-closeup.png").write_bytes(initial_render)
    bounds = canvas.bounding_box()
    middle_x = bounds["x"] + bounds["width"] * 0.5
    middle_y = bounds["y"] + bounds["height"] * 0.53
    page.mouse.move(middle_x, middle_y)
    page.mouse.down()
    page.mouse.move(middle_x - 96, middle_y + 42, steps=7)
    page.mouse.up()
    assert canvas.screenshot() != initial_render, "Dragging must change the rendered camera view"

    page.get_by_role("button", name="Из кресла", exact=True).click()
    expect(viewport).to_have_attribute("data-camera", "seat")
    seat = canvas.screenshot()
    screenshot(page, "cinema-seat.png")
    page.get_by_role("button", name="Включить свет", exact=True).click()
    expect(page.get_by_role("button", name="Приглушить свет", exact=True)).to_be_visible()
    assert canvas.screenshot() != seat, "Lighting must change pixels in the scene"
    page.get_by_role("button", name="Приглушить свет", exact=True).click()
    page.get_by_role("button", name="Весь зал", exact=True).click()
    expect(viewport).to_have_attribute("data-camera", "overview")
    before_kit = canvas.screenshot()
    page.get_by_role("combobox", name="Акустика", exact=True).select_option("reference")
    expect(page.get_by_text("Arc F3", exact=True)).to_be_visible()
    assert canvas.screenshot() != before_kit, "The speaker kit must change the model"
    page.get_by_role("combobox", name="Акустика", exact=True).select_option("studio")
    details = page.locator(".room-details")
    details.get_by_text("Расположение колонок", exact=True).click()

    page.get_by_role("button", name="7.1", exact=True).click()
    expect(page.get_by_text("Нужно 7 каналов усиления, у ресивера 5.")).to_be_visible()
    expect(page.get_by_role("button", name="Сохранить сборку")).to_be_disabled()
    expect(details.get_by_text("RL", exact=True)).to_be_visible()
    expect(details.get_by_role("listitem")).to_have_count(8)
    page.get_by_role("textbox", name="Ширина", exact=True).fill("6")
    expect(page.get_by_text("6 м × 5,6 м", exact=True)).to_be_visible()
    expect(viewport).to_have_attribute("data-webgl", "true")

    page.get_by_role("combobox", name="Ресивер", exact=True).select_option("atlas-av7")
    expect(page.get_by_text("Компоненты совместимы", exact=True)).to_be_visible()
    baseline = page.get_by_test_id("quote-total").inner_text()
    page.get_by_role("textbox", name="Бюджет", exact=True).fill("100000")
    expect(page.get_by_text("Сверх бюджета", exact=True)).to_be_visible()
    old_url = share(page)
    remote = manager.new_page()
    remote.goto(old_url)
    expect(remote.get_by_role("heading", name="Сохранённая сборка")).to_be_visible()
    expect(remote.get_by_test_id("room-viewport")).to_have_attribute("data-webgl", "true")
    expect(remote.get_by_role("group", name="Вид комнаты")).to_have_count(0)
    expect(remote.get_by_test_id("quote-total")).to_have_text(baseline)
    expect(remote.get_by_text("Atlas AV7", exact=True)).to_be_visible()
    receiver_line = remote.get_by_role("listitem").filter(has_text="Atlas AV7")
    expect(receiver_line).to_contain_text("1 ×")
    screenshot(page, "cinema-71.png")
    print("PASS 3D-only configurator, orbit, light, kit, 7.1 and saved link")

    page.get_by_role("button", name="Панель цен", exact=True).click()
    panel = page.get_by_role("dialog")
    expect(panel).to_be_visible()
    panel.get_by_role("combobox", name="Компонент", exact=True).select_option("atlas-av7")
    panel.get_by_role("textbox", name="Новая цена", exact=True).fill("99900")
    panel.get_by_role("button", name="Сохранить цену", exact=True).click()
    expect(panel.get_by_text("Цена сохранена", exact=True)).to_be_visible()
    screenshot(page, "cinema-prices.png")
    panel.get_by_role("button", name="Закрыть", exact=True).click()
    expect(page.get_by_test_id("quote-total")).not_to_have_text(baseline)
    expect(page.get_by_role("button", name="Сохранить сборку")).to_be_enabled()
    updated = page.get_by_test_id("quote-total").inner_text()
    updated_url = share(page)
    remote.goto(updated_url)
    expect(remote.get_by_test_id("quote-total")).to_have_text(updated)
    remote.goto(old_url)
    expect(remote.get_by_test_id("quote-total")).to_have_text(baseline)

    other = open_configurator(manager)
    other.get_by_role("button", name="7.1", exact=True).click()
    other.get_by_role("combobox", name="Ресивер", exact=True).select_option("atlas-av7")
    expect(other.get_by_test_id("quote-total")).to_have_text(baseline)
    page.reload()
    page.get_by_role("button", name="7.1", exact=True).click()
    page.get_by_role("combobox", name="Ресивер", exact=True).select_option("atlas-av7")
    expect(page.get_by_test_id("quote-total")).to_have_text(updated)
    assert not errors, errors
    print("PASS isolated session, persistence and both immutable links")

    catalog_context = browser.new_context(viewport={"width": 1440, "height": 1000})
    ready = catalog_context.new_page()
    ready.goto(base_url + "/systems")
    expect(ready.get_by_role("heading", name="Готовые системы")).to_be_visible()
    expect(ready.get_by_role("heading", name="Схема звука")).to_have_count(0)
    ready.get_by_role("button", name="Подтвердить размеры").click()
    expect(ready.get_by_role("heading", name="Схема звука")).to_be_visible()
    expect(ready.locator("#systems-budget")).to_have_count(0)
    ready.get_by_role("link", name="7.1", exact=True).click()
    ready.locator("#systems-budget").fill("250000")
    ready.get_by_role("button", name="Показать системы").click()
    expect(ready.get_by_role("heading", name="Vale Surround 7.1", exact=True)).to_be_visible()
    expect(ready.get_by_role("heading", name="Arc Reference 7.1", exact=True)).to_have_count(0)
    screenshot(ready, "cinema-systems-search.png")
    ready.get_by_role("link", name="Открыть в 3D Vale Surround 7.1").click()
    expect(ready.get_by_role("heading", name="Vale Surround 7.1", exact=True)).to_be_visible()
    expect(ready.get_by_test_id("room-viewport")).to_have_attribute("data-webgl", "true")
    seed_link = share(ready)
    remote.goto(seed_link)
    expect(remote.get_by_text("Vale Surround 7.1", exact=True)).to_be_visible()
    print("PASS progressive room, scheme and budget filters with a shareable ready system")

    ready.goto(base_url + "/systems/new")
    expect(ready.get_by_role("heading", name="Новая система")).to_be_visible()
    title = "Демо-зал для проверки"
    ready.locator('[name="name"]').fill(title)
    ready.locator('[name="scheme"]').select_option("7.1")
    ready.locator('[name="front"]').select_option("arc-f3")
    ready.locator('[name="rear"]').select_option("arc-r2")
    expect(ready.locator('[name="front"] option[value="vale-sub8"]')).to_have_count(0)
    expect(ready.locator('[name="sub"] option[value="arc-f3"]')).to_have_count(0)

    no_session = ready.request.post(base_url + "/api/systems", data={
        "scope": "session",
        "system": {
            "name": title, "scheme": "7.1", "minArea": 1600, "maxArea": 3200, "receiverId": "atlas-av7",
            "slots": {"front": "arc-f3", "center": "arc-c2", "surround": "arc-r2", "rear": "arc-r2", "sub": "arc-sub10"},
        },
    })
    assert no_session.status == 409

    price_tab = catalog_context.new_page()
    price_tab.goto(base_url)
    session_requests = []

    def pause_session(route):
        session_requests.append(route)

    ready.route("**/api/demo", pause_session)
    with ready.expect_request("**/api/demo"):
        ready.get_by_role("button", name="Создать систему").click()
    price_tab.get_by_role("button", name="Панель цен", exact=True).click()
    expect(price_tab.get_by_role("button", name="Открываем…")).to_be_disabled()
    session_requests[0].continue_()
    ready.unroute("**/api/demo", pause_session)
    expect(ready.locator(".system-editor").get_by_role("alert")).to_have_text(
        "Ресиверу не хватает каналов или выхода для сабвуфера."
    )
    expect(price_tab.get_by_role("dialog")).to_be_visible()
    price_tab.close()
    ready.locator('[name="receiver"]').select_option("atlas-av7")
    ready.get_by_role("button", name="Создать систему").click()
    expect(ready.get_by_text(f"Система «{title}» создана.", exact=True)).to_be_visible()
    screenshot(ready, "cinema-systems-admin.png")
    catalog_path = "/systems?width=4.2&depth=5.6&scheme=7.1&budget=1000000"
    ready.goto(base_url + catalog_path)
    expect(ready.get_by_role("heading", name=title, exact=True)).to_be_visible()
    remote.goto(base_url + catalog_path)
    expect(remote.get_by_role("heading", name=title, exact=True)).to_have_count(0)
    ready.get_by_role("link", name="Открыть в 3D " + title).click()
    expect(ready.get_by_text("Arc F3", exact=True)).to_be_visible()
    preset_url = ready.url
    remote.goto(preset_url)
    expect(remote.get_by_role("heading", name="Система недоступна")).to_be_visible()
    private_build = share(ready)
    remote.goto(private_build)
    expect(remote.get_by_text(title, exact=True)).to_be_visible()
    expect(remote.get_by_text("Arc F3", exact=True)).to_be_visible()
    catalog_context.close()
    print("PASS admin catalog assembly, invalid receiver, isolated draft and public snapshot")

    touch = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    mobile_room = open_configurator(touch)
    mobile_viewport = mobile_room.get_by_test_id("room-viewport")
    mobile_canvas = mobile_viewport.locator("canvas")
    expect(mobile_canvas).to_have_attribute("data-projection", "ready")
    expect(mobile_viewport).to_have_attribute("data-webgl", "true")
    screenshot(mobile_room, "cinema-mobile-3d.png")
    mobile_room.get_by_role("button", name="Из кресла", exact=True).click()
    expect(mobile_viewport).to_have_attribute("data-camera", "seat")
    assert mobile_canvas.evaluate("node => getComputedStyle(node).touchAction") == "auto"
    assert mobile_canvas.evaluate("""node => {
        const extension = node.getContext("webgl2").getExtension("WEBGL_lose_context");
        if (!extension) return false;
        window.roomContextTest = extension;
        extension.loseContext();
        return true;
    }""")
    expect(mobile_viewport).to_have_attribute("data-webgl", "false")
    expect(mobile_canvas).to_be_hidden()
    expect(mobile_room.locator(".room-details")).to_have_attribute("open", "")
    mobile_room.evaluate("window.roomContextTest.restoreContext()")
    expect(mobile_viewport).to_have_attribute("data-webgl", "true")
    expect(mobile_viewport).to_have_attribute("data-camera", "seat")
    expect(mobile_canvas).to_be_visible()
    print("PASS mobile 3D, scroll in seat mode and WebGL recovery")
    browser.close()

    fallback = playwright.chromium.launch(channel="msedge", args=["--disable-webgl"])
    phone = fallback.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = open_configurator(phone)
    jump = page.get_by_role("link", name="К расчёту", exact=True)
    expect(jump).to_be_visible()
    jump.click()
    expect(page.get_by_role("heading", name="Ваш комплект")).to_be_in_viewport()
    expect(page.get_by_text("3D недоступен в этом браузере.")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    fallback_viewport = page.get_by_test_id("room-viewport")
    expect(fallback_viewport.locator("canvas")).to_have_count(0)
    details = page.locator(".room-details")
    expect(details).to_have_attribute("open", "")
    speakers = details.get_by_role("listitem")
    expect(speakers.filter(has_text="Фронтальная слева")).to_be_visible()
    pending_quotes = []
    def pause_quote(route):
        pending_quotes.append(route)

    page.route("**/api/quote", pause_quote)
    with page.expect_request("**/api/quote"):
        page.get_by_role("combobox", name="Акустика", exact=True).select_option("reference")
    dock = page.locator(".mobile-quote-dock")
    expect(dock.get_by_text("Пересчитываем…", exact=True)).to_be_visible()
    screenshot(page, "cinema-mobile-calculating.png")
    pending_quotes[0].continue_()
    page.unroute("**/api/quote", pause_quote)
    expect(page.get_by_text("Arc F3", exact=True)).to_be_visible()
    expect(dock.get_by_text("Итого", exact=True)).to_be_visible()
    screenshot(page, "cinema-mobile.png")
    page.get_by_role("textbox", name="Ширина", exact=True).fill("2")
    page.get_by_role("textbox", name="Глубина", exact=True).fill("8")
    mobile_url = share(page)
    page.goto(mobile_url)
    expect(page.get_by_role("heading", name="Сохранённая сборка")).to_be_visible()
    print("PASS mobile layout with WebGL disabled, kit change and saved link")
    fallback.close()
