"""The flow map connects real source colours and never treats a shared failure as healthy."""

import re
from typing import Any

import pytest
from playwright.sync_api import Page, expect

from tests.browser.conftest import (
    NARROW,
    PHONE,
    OpenPage,
    edited_status,
    ready,
    refresh_status,
    settled,
    watch_of,
)
from tests.browser.live import LiveDaemon

pytestmark = pytest.mark.browser


def test_flow_layers_follow_the_source(paired_page: Page) -> None:
    page = paired_page
    ready(page)
    expect(page.locator(".hub img")).to_have_attribute("src", "/static/favicon.svg")
    expect(page.locator(".canvas .dial")).to_be_visible()
    source = page.locator(".canvas .src .cal", has_text="工作")
    expect(source.locator(".dot use")).to_have_attribute("href", "#i-briefcase")
    key = source.get_attribute("data-cal")
    segment = page.locator(f'.wires .w[data-seg="s:{key}"]')
    colour = source.get_attribute("data-colour")
    assert colour and colour != "none"
    expect(segment).to_have_attribute("data-colour", colour)
    expect(page.locator(f'.wires .strands[data-colour="{colour}"]').first).to_be_visible()
    source.hover()
    expect(page.locator(".canvas .tgt .cal", has_text="我的日历")).to_have_class(re.compile(r"\bhot\b"))
    expect(page.locator(".canvas .tgt .cal", has_text="共享日历")).to_have_class(re.compile(r"\bdim\b"))


@pytest.mark.parametrize("theme", ["light", "dark"])
def test_highlight_keeps_the_logo_above_the_wires(open_page: OpenPage, theme: str) -> None:
    page = open_page(color_scheme=theme, reduced_motion="reduce")
    ready(page)
    source = page.locator(".canvas .src .cal", has_text="工作")
    source.hover()
    for clicked in (False, True):
        if clicked:
            source.click()
            expect(page.locator("aside.insp.open")).to_be_visible()
            page.mouse.move(5, 5)  # the selection now persists without pointer hover
        expect(page.locator(".wires .w.hot")).to_have_count(2)
        settled(page)
        expect(page.locator(".hub img")).to_have_css("opacity", "1", timeout=1000)
        expect(page.locator(".wires .port").first).to_have_css("opacity", "0", timeout=1000)
        assert page.locator(".hubwrap").evaluate(
            """hub => {
              const r = hub.getBoundingClientRect();
              return hub.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }"""
        )


def test_shared_calendar_check_requires_every_line_to_work(
    open_page: OpenPage, fresh_live: LiveDaemon
) -> None:
    fresh_live.stage_auth()
    page = open_page(daemon=fresh_live)
    ready(page)
    shared = page.locator(".canvas .tgt .cal", has_text="共享日历")
    mine = page.locator(".canvas .tgt .cal", has_text="我的日历")
    expect(shared.locator(".line-state use")).to_have_attribute("href", "#i-checked")
    expect(mine.locator(".line-state use")).to_have_attribute("href", "#i-warning")
    expect(mine).to_have_accessible_name(re.compile("授权失效"))
    expect(page.locator('.wires .runner[data-rule="work-me"]')).to_have_count(0)


def test_stale_map_stops_the_idle_flow(paired_page: Page) -> None:
    page = paired_page
    ready(page)
    expect(page.locator(".canvas .runner")).to_have_count(4)
    watch_of(page).allow(r"Failed to load resource|ERR_FAILED|Load failed|/api/status")
    page.route("**/api/status", lambda route: route.abort())
    refresh_status(page)
    expect(page.locator(".canvas.stale")).to_be_visible()
    expect(page.locator(".canvas .runner")).to_have_count(0)
    expect(page.locator('.canvas .line-state use[href="#i-checked"]')).to_have_count(0)


@pytest.mark.parametrize(
    "viewport", [{"width": 320, "height": 568}, NARROW, {"width": 375, "height": 812}, PHONE]
)
def test_phone_shows_the_whole_service_beside_the_add_control(
    paired_page: Page, viewport: dict[str, int]
) -> None:
    page = paired_page
    ready(page)

    def single_pair(status: dict[str, Any]) -> dict[str, Any]:
        status["accounts"] = [a for a in status["accounts"] if a["name"] in {"main", "icloud-shared"}]
        status["rules"] = [r for r in status["rules"] if r["name"] in {"life-shared", "course-shared"}]
        return status

    edited_status(page, single_pair)
    expect(page.locator(".canvas .provider")).to_have_count(2)
    names = page.locator(".canvas .provider").evaluate_all(
        """els => els.map(el => [el.innerText, el.scrollWidth - el.clientWidth])"""
    )
    assert names == [["Google" if viewport["width"] <= 360 else "Google 日历", 0], ["iCloud", 0]]
    for add in page.locator(".canvas .add-acct").all():
        box = add.bounding_box()
        assert box and box["height"] >= 44 and box["width"] >= 44
