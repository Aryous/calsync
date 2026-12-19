"""Overview dates, reminder policies and per-copy delivery in the live browser fixtures."""

import pytest
from playwright.sync_api import Page, expect

from tests.browser.conftest import NARROW, OpenPage, refresh_status
from tests.browser.live import PENDING_TITLE, WORK, LiveDaemon
from tests.factories import google_event

pytestmark = pytest.mark.browser


def test_today_includes_each_occurrence_and_all_its_destinations(paired_page: Page) -> None:
    agenda = paired_page.locator(".agenda")
    expect(agenda.locator("h2")).to_have_text("今天")
    expect(agenda.locator("button[aria-pressed=true]")).to_have_attribute("data-date", "2026-10-26")
    expect(agenda.locator(".agenda-title")).to_have_text(["晨跑", "周会", PENDING_TITLE, "视频通话"])
    run = agenda.locator(".agenda-event", has_text="晨跑")
    expect(run.locator("time")).to_have_text(["07:00", "07:45"])
    lunch = agenda.locator(".agenda-event", has_text=PENDING_TITLE)
    expect(lunch.locator('[data-state="delivered"]')).to_contain_text("共享日历")
    expect(lunch.locator('[data-state="pending"]')).to_contain_text("我的日历")
    lunch.click()
    expect(paired_page.locator("#insp-title")).to_have_text(PENDING_TITLE)


def test_agenda_switches_days_and_shows_all_day_reminders(paired_page: Page) -> None:
    agenda = paired_page.locator(".agenda")
    agenda.locator('[data-date="2026-10-29"]').click()
    fee = agenda.locator(".agenda-event").first
    expect(fee).to_contain_text("交物业费")
    expect(fee).to_contain_text("全天")
    expect(fee).to_contain_text("提前 9 小时")
    agenda.locator('[data-date="2026-11-01"]').click()
    expect(agenda).to_contain_text("这天没有日程。")
    agenda.get_by_role("button", name="查看日历").click()
    expect(paired_page.locator("#pane-calendar .calendar")).to_be_visible()


def test_agenda_rechecks_after_a_sync_and_a_pause(open_page: OpenPage, fresh_live: LiveDaemon) -> None:
    page = open_page(daemon=fresh_live)
    lunch = page.locator(".agenda-event", has_text=PENDING_TITLE)
    expect(lunch.locator('[data-state="pending"]')).to_have_count(1)
    fresh_live.op("rule.set", {"name": "life-me", "key": "alarms", "value": "strip"})
    fresh_live.trigger("life-me")
    refresh_status(page)
    expect(lunch.locator('[data-state="delivered"]')).to_have_count(2)
    mine = lunch.locator(".agenda-copy", has_text="我的日历")
    expect(mine.locator(".agenda-alarm")).to_have_text("不提醒")
    fresh_live.pause("life-me")
    refresh_status(page)
    expect(lunch.locator('[data-state="paused"]')).to_contain_text("暂停中")


def test_agenda_on_a_phone(open_page: OpenPage) -> None:
    page = open_page(viewport=NARROW, has_touch=True, path="/?lang=en")
    agenda = page.locator(".agenda")
    expect(agenda.locator("h2")).to_have_text("Today")
    expect(agenda.locator(".agenda-event", has_text=PENDING_TITLE)).to_be_visible()
    assert agenda.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    assert agenda.locator("[data-date]").evaluate_all(
        "els => els.length === 7 && els.every(el => el.offsetWidth >= 44 && el.offsetHeight >= 44)"
    )
    agenda.locator('[data-date="2026-10-27"]').click()
    expect(agenda.locator("h2")).to_have_text("Tomorrow")
    expect(agenda.locator(".agenda-event", has_text="设计评审")).to_be_visible()
    agenda.get_by_role("button", name="View calendar").click()
    expect(page.locator(".dcol")).to_have_attribute("data-day", "2026-10-27")


def test_overnight_event_on_both_local_days(open_page: OpenPage, fresh_live: LiveDaemon) -> None:
    event = google_event(
        "overnight",
        "夜间值班",
        "2026-10-26T23:00:00+08:00",
        "2026-10-27T01:00:00+08:00",
        tz="Asia/Shanghai",
    )
    fresh_live.in_loop(lambda: fresh_live.world.google["work"].put_event(WORK, event))
    fresh_live.trigger("work-me")
    page = open_page(daemon=fresh_live)
    row = page.locator(".agenda-event", has_text="夜间值班")
    expect(row.locator("time")).to_have_text(["23:00", "10月27日 01:00"])
    page.locator('.agenda [data-date="2026-10-27"]').click()
    expect(row.locator("time")).to_have_text(["10月26日 23:00", "01:00"])


def test_read_failure_can_be_retried_without_presenting_an_empty_day(paired_page: Page) -> None:
    page = paired_page
    agenda = page.locator(".agenda")
    expect(agenda.locator(".agenda-event").first).to_be_visible()
    page.route(
        "**/api/events?*", lambda route: route.fulfill(body="null", content_type="application/json"), times=1
    )
    page.reload()
    expect(agenda).to_contain_text("现在读不到日程。")
    expect(agenda).not_to_contain_text("这天没有日程。")
    agenda.get_by_role("button", name="重新读取").click()
    expect(agenda.locator(".agenda-event").first).to_be_visible()
