"""Flow navigation retains the context of a detail panel and the chosen appearance."""

import pytest
from playwright.sync_api import Page, Route, expect

from tests.browser.conftest import OpenPage

pytestmark = pytest.mark.browser


def test_overview_is_the_landing_page(paired_page: Page) -> None:
    page = paired_page
    expect(page.get_by_role("tab", name="概览")).to_have_attribute("aria-selected", "true")
    expect(page.locator(".brand img")).to_have_attribute("src", "/static/favicon.svg")
    expect(page.locator("#pane-overview .canvas")).to_be_visible()
    expect(page.locator("#pane-calendar")).to_be_hidden()
    page.get_by_role("tab", name="日历").click()
    expect(page.locator(".cal-frame")).to_have_attribute("aria-busy", "false")
    expect(page.locator(".canvas")).to_be_hidden()
    page.locator(".seg.views [data-v=month]").click()
    page.locator(".top-r [href='#/settings']").click()
    expect(page.locator("aside.insp")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#pane-calendar .calendar")).to_have_attribute("data-view", "month")
    page.go_back()
    expect(page.locator("#pane-overview")).to_be_visible()


def test_theme_override_is_remembered(open_page: OpenPage) -> None:
    page = open_page(path="/?lang=en")
    page.get_by_role("button", name="Dark mode").click(timeout=3000)
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.reload()
    page.emulate_media(color_scheme="light")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.get_by_role("button", name="Light mode").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")


def test_calendar_keeps_its_date_view_and_filters(paired_page: Page) -> None:
    page = paired_page
    page.locator("#tab-calendar").click()
    page.locator('.dh[data-day="2026-10-29"]').click()
    page.locator(".layer-toggle").click()
    page.locator(".layer", has_text="我的日历").click()
    page.locator("#tab-activity").click()
    page.locator("#tab-calendar").click()
    expect(page.locator(".calendar")).to_have_attribute("data-view", "day", timeout=1500)
    expect(page.locator(".dcol")).to_have_attribute("data-day", "2026-10-29")
    expect(page.locator(".layer", has_text="我的日历")).to_have_attribute("aria-pressed", "false")


def test_delayed_save_does_not_replace_another_inspector(paired_page: Page) -> None:
    page = paired_page
    held: list[Route] = []
    page.route("**/api/ops/event.create", lambda route: held.append(route))
    page.locator("#tab-calendar").click()
    page.locator('[data-role="new-event"]').click()
    page.locator("#ev-title").fill("Test")
    with page.expect_request("**/api/ops/event.create"):
        page.locator('aside [data-role="save"]').click()
    page.locator('.top-r [href="#/settings"]').click()
    inspector = page.locator("aside.insp")
    expect(inspector).to_have_attribute("data-route", "settings")
    with page.expect_response("**/api/status"):
        held[0].fulfill(json={"data": {}})
    expect(inspector).to_have_attribute("data-route", "settings", timeout=1500)
