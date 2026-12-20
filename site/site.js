(() => {
  const $ = selector => document.querySelector(selector);
  const english = new URLSearchParams(location.search).get('lang') === 'en';
  const t = (zh, en) => english ? en : zh;
  const policy = document.body.classList.contains('policy');
  const language = $('.lang');
  if (english) {
    document.documentElement.lang = 'en';
    document.title = policy ? 'Privacy policy — calsync' : 'calsync — Google Calendar to iCloud and CalDAV';
    document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
    document.querySelectorAll('[href="privacy/"], [href="../"]').forEach(a => { a.href += '?lang=en'; });
    language.querySelector('span').textContent = '中文';
    language.hreflang = 'zh-CN';
    language.setAttribute('aria-label', '切换到中文');
    if (policy) {
      $('article div[lang="en"]').hidden = false;
      $('article div[lang="zh-CN"]').hidden = true;
    } else {
      $('.start a').href = 'https://github.com/Aryous/calsync/blob/main/README.md#quick-start';
    }
  }
  function updateLanguageLink() {
    language.href = location.pathname + (english ? '' : '?lang=en') + location.hash;
  }
  updateLanguageLink();
  window.addEventListener('hashchange', updateLanguageLink);
  if (policy) return;

  const toggle = $('.nav-toggle');
  function menu(open) {
    document.body.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.onclick = () => menu(!document.body.classList.contains('open'));
  document.addEventListener('click', e => { if (!toggle.contains(e.target)) menu(false); });
  document.addEventListener('focusin', e => { if (!e.target.closest('.mast')) menu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('open')) {
      menu(false);
      toggle.focus();
    }
  });
  const links = [...document.querySelectorAll('nav a')];
  function updateNav() {
    document.body.classList.toggle('scrolled', scrollY > 32);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const active = atEnd ? links.at(-1) : links.findLast(a => $(a.hash).getBoundingClientRect().top <= innerHeight * .36);
    for (const link of links) {
      if (active === link) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  updateNav();
  window.addEventListener('scroll', updateNav, {passive: true});
  window.addEventListener('resize', updateNav);

  const clock = $('.time time');
  const zone = $('.time small');
  const localTime = new Intl.DateTimeFormat('en-GB', {timeStyle: 'medium', hourCycle: 'h23'});
  function now() {
    const date = new Date();
    clock.textContent = localTime.format(date);
    clock.dateTime = date.toISOString();
    const minutes = -date.getTimezoneOffset();
    const rest = Math.abs(minutes % 60);
    zone.textContent = 'UTC' + (minutes < 0 ? '−' : '+') + Math.floor(Math.abs(minutes) / 60)
      + (rest ? ':' + String(rest).padStart(2, '0') : '');
  }
  now();
  setInterval(() => { if (scrollY < innerHeight && !document.hidden) now(); }, 1000);

  // Only the two example cards are updated. No calendar or account is connected.
  const demo = $('#reschedule');
  const status = $('.demo-control p');
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let moved = false;
  demo.addEventListener('click', () => {
    if (demo.getAttribute('aria-disabled') === 'true') return;
    moved = !moved;
    const time = moved ? '15:30 – 16:30' : '15:00 – 16:00';
    demo.setAttribute('aria-disabled', 'true');
    $('.source time').textContent = time;
    status.textContent = t('正在同步示例日程…', 'Syncing sample event…');
    $('.bridge').classList.add('sending');
    $('.target').classList.remove('arrived');
    setTimeout(() => {
      $('.bridge').classList.remove('sending');
      $('.target time').textContent = time;
      $('.target').classList.add('arrived');
      const alarm = moved ? '15:15' : '14:45';
      status.textContent = t('副本已更新，提醒时间为 ', 'Copy updated. Reminder at ') + alarm;
      demo.querySelector('span').textContent = moved ? t('恢复原时间', 'Reset time') : t('推迟 30 分钟', 'Move 30 min later');
      demo.removeAttribute('aria-disabled');
    }, lessMotion.matches ? 0 : 750);
  });

  const descriptions = {
    map: $('.caption').textContent,
    calendar: t('并排查看不同日历的安排，核对每条日程的提醒。', 'Review events and their alerts across calendars in one view.'),
    activity: t('查看新增、改期与删除记录，追溯每一次同步。', 'Trace additions, updates and deletions through the sync history.'),
  };
  const shot = $('.screen img');
  const views = [...document.querySelectorAll('[data-view]')];
  function selectView(button) {
    for (const view of views) view.setAttribute('aria-pressed', String(view === button));
    const id = button.dataset.view;
    shot.src = 'assets/' + id + t('-zh.webp', '-en.webp');
    shot.alt = button.textContent;
    $('.caption').textContent = descriptions[id];
  }
  for (const view of views) {
    view.onclick = () => {
      selectView(view);
      if (!lessMotion.matches) shot.animate([{opacity: .3, transform:'translateY(6px)'}, {opacity: 1, transform:'none'}], 280);
    };
  }
  if (english) selectView(views[0]);
  const dialog = $('dialog');
  $('.screen').onclick = () => {
    const full = $('dialog img');
    full.src = shot.src;
    full.alt = shot.alt;
    dialog.showModal();
    dialog.scrollTo(0,0);
  };
  dialog.onclick = e => { if (e.target !== $('dialog img')) dialog.close(); };

  const code = $('.install code');
  let copied;
  $('.install button').onclick = async () => {
    const label = $('.install span');
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = t('命令已复制', 'Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      label.textContent = t('请选择复制', 'Select Copy');
    }
    clearTimeout(copied);
    copied = setTimeout(() => { label.textContent = ''; }, 2200);
  };
})();
