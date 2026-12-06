"""The README's screenshots, from a live daemon over synthetic data (English names for the English
README, Chinese for the Chinese one). Skipped unless ``CALSYNC_README_SHOTS`` names a directory:

    CALSYNC_README_SHOTS=docs/images uv run pytest -m browser tests/browser/test_readme_shots.py \
        -k chromium

Files: ``<dir>/<en|zh>/<name>.png``: ``map`` and ``map-dark`` (the home page), ``calendar``,
``event`` (an event's detail over the calendar), ``activity``, ``attention`` (an expired sign-in
and held-back deletes) and ``phone``.
"""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from playwright.sync_api import Page

from calsync import events_view
from tests.browser.conftest import DESKTOP, PHONE, OpenPage, watch_of
from tests.browser.live import FAMILY, LiveDaemon, live_daemon
from tests.browser.test_shots import settle

pytestmark = [
    pytest.mark.browser,
    pytest.mark.skipif(
        not os.environ.get("CALSYNC_README_SHOTS"), reason="set CALSYNC_README_SHOTS to a directory"
    ),
]

LANGS = ["en", "zh"]
DENTIST = events_view.event_id("main", FAMILY, "dentist", None)


@pytest.fixture
def readme_live(session_seal: None, request: pytest.FixtureRequest) -> Iterator[LiveDaemon]:
    with live_daemon(english=request.param == "en") as daemon:
        yield daemon


def _out(lang: str, name: str) -> str:
    out = Path(os.environ["CALSYNC_README_SHOTS"]) / lang
    out.mkdir(parents=True, exist_ok=True)
    return str(out / f"{name}.png")


def _open(open_page: OpenPage, daemon: LiveDaemon, lang: str, path: str = "/", **kwargs: object) -> Page:
    page = open_page(daemon=daemon, path=f"/?lang={lang}", reduced_motion="reduce", **kwargs)  # pyright: ignore[reportArgumentType]
    page.locator(".hub-cap small").wait_for(state="attached")
    if path != "/":
        page.goto(path)  # the language is kept from here on
    settle(page)
    return page


def _shoot(page: Page, path: str, *, full_page: bool = False) -> None:
    settle(page)
    page.wait_for_timeout(400)
    watch = watch_of(page)
    assert watch.problems() == []
    page.screenshot(path=path, full_page=full_page, caret="initial")


def _lower_at_top(page: Page) -> None:
    page.evaluate("document.getElementById('lower').scrollIntoView({block: 'start'})")
    page.evaluate("window.scrollBy(0, -16)")


@pytest.mark.parametrize("readme_live", LANGS, indirect=True)
def test_readme_screenshots(
    open_page: OpenPage, readme_live: LiveDaemon, request: pytest.FixtureRequest
) -> None:
    lang = request.node.callspec.params["readme_live"]
    daemon = readme_live

    page = _open(open_page, daemon, lang)
    _shoot(page, _out(lang, "map"))

    page = _open(open_page, daemon, lang, color_scheme="dark")
    _shoot(page, _out(lang, "map-dark"))

    page = _open(open_page, daemon, lang)
    page.locator("#pane-calendar .ev").first.wait_for()
    _lower_at_top(page)
    _shoot(page, _out(lang, "calendar"))

    page = _open(open_page, daemon, lang, path=f"/#/event/{DENTIST}")
    page.locator("aside.insp .ih button").wait_for(state="visible")
    _lower_at_top(page)
    _shoot(page, _out(lang, "event"))

    page = _open(open_page, daemon, lang, path="/#/activity")
    page.locator("#pane-activity .ar").first.wait_for()
    _lower_at_top(page)
    _shoot(page, _out(lang, "activity"))

    page = _open(open_page, daemon, lang, viewport=PHONE)
    _shoot(page, _out(lang, "phone"))

    daemon.stage_auth()
    daemon.stage_blocked()
    page = _open(open_page, daemon, lang, viewport=DESKTOP)
    page.locator(".attn[data-kind=blocked] b a").wait_for(state="attached")
    _shoot(page, _out(lang, "attention"))
