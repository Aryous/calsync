"""Exercise the public site entirely from static files, without the sync service."""

from pathlib import Path
from urllib.parse import unquote, urlsplit

import pytest
from playwright.sync_api import Browser, Page, Route, expect

from tests.browser.conftest import DESKTOP, PHONE, VIEWPORT_IDS

pytestmark = pytest.mark.browser

SITE = Path(__file__).resolve().parents[2] / "site"
HOME = "https://site.test/"


def _serve(route: Route) -> None:
    url = route.request.url
    if not url.startswith(HOME):
        route.abort()
        return
    path = unquote(urlsplit(url).path)
    if path.endswith("/"):
        path += "index.html"
    file = (SITE / path.lstrip("/")).resolve()
    if file.is_relative_to(SITE) and file.is_file():
        route.fulfill(path=file)
    else:
        route.fulfill(status=404, body="Missing asset")


def _check_layout(page: Page) -> None:
    page.wait_for_load_state("load")
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


@pytest.mark.parametrize("viewport", [DESKTOP, PHONE], ids=VIEWPORT_IDS)
def test_public_site(browser: Browser, viewport: dict[str, int]) -> None:
    errors: list[str] = []
    with browser.new_context(
        viewport=viewport,
        reduced_motion="reduce" if viewport == PHONE else "no-preference",
        service_workers="block",
    ) as context:
        context.route("**/*", _serve)
        context.on("requestfailed", lambda request: errors.append(f"failed: {request.url}"))
        context.on("response", lambda response: None if response.ok else errors.append(response.url))
        page = context.new_page()
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

        page.goto(HOME)
        assert not errors
        expect(page.locator("h1")).to_be_visible()
        for section in ("flow", "setup", "faq"):
            expect(page.locator(f"#{section}")).to_be_attached()
        _check_layout(page)

        page.locator('.actions a[href="#flow"]').click()
        expect(page).to_have_url(HOME + "#flow")
        change = page.locator("#reschedule")
        expect(change).to_be_in_viewport()
        change.click()
        expect(page.locator(".target time")).to_have_text("15:30 – 16:30")
        expect(page.locator(".demo-control [role=status]")).to_contain_text("15:15")
        change.click()
        expect(page.locator(".target time")).to_have_text("15:00 – 16:00")

        page.locator('[data-view="calendar"]').click()
        expect(page.locator(".screen img")).to_have_attribute("src", "assets/calendar-zh.webp")
        page.locator(".screen").click()
        expect(page.locator("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("dialog")).to_be_hidden()

        page.locator("footer a[href='privacy/']").click()
        expect(page).to_have_url(HOME + "privacy/")
        expect(page.locator("h1")).to_contain_text("隐私")
        page.locator(".lang").click()
        expect(page.locator("h1")).to_have_text("Privacy policy")
        page.locator(".brand").first.click()
        expect(page.locator("html")).to_have_attribute("lang", "en")
        expect(page.locator(".screen img")).to_have_attribute("src", "assets/map-en.webp")
        _check_layout(page)
        assert not errors


def test_scroll_logo_and_motion_preference(browser: Browser) -> None:
    with browser.new_context(viewport=DESKTOP, reduced_motion="no-preference") as context:
        context.route("**/*", _serve)
        page = context.new_page()
        page.goto(HOME + "#flow")
        logo = page.locator(".sculpture")
        expect(page.locator(".demo-control")).to_be_visible()
        expect(logo).to_be_in_viewport(ratio=0.95)
        page.reload()
        expect(page.locator(".demo-control")).to_be_visible()

        page.locator("nav a[href='#product']").click()
        expect(logo).not_to_be_in_viewport()
        page.locator(".mast .brand").click()
        expect(page.locator(".hero-copy")).to_be_visible()
        expect(logo).to_be_in_viewport(ratio=0.95)

        page.emulate_media(reduced_motion="reduce")
        expect(page.locator(".bridge img")).to_be_visible()
        expect(page.locator(".art")).to_have_css("position", "absolute")
        page.emulate_media(reduced_motion="no-preference")
        expect(page.locator(".art")).to_have_css("position", "sticky")
