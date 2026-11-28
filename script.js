(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var REVEAL_ALL_AFTER_MS = 3000;

  /* 访客计数（Vercount）。不想统计就改成 null；页脚的计数行只在脚本加载成功后显示。 */
  var VISITOR_COUNTER_URL = 'https://events.vercount.one/js';

  /* 页面加载完成后才注入第三方脚本，服务不可达时不会拖慢页面 */

  /* 滚动淡入：同一容器内的条目依次错开。
     加载 3 秒后无条件显示全部内容，避免长截图、打印预览等场景拍到空白。 */
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal-item'));
    if (!items.length) return;

    var observer = null;

    function revealAll() {
      items.forEach(function (el) { el.classList.add('visible'); });
      if (observer) observer.disconnect();
    }

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    items.forEach(function (el) {
      var siblings = el.parentElement.querySelectorAll(':scope > .reveal-item');
      var index = Array.prototype.indexOf.call(siblings, el);
      el.style.setProperty('--reveal-delay', Math.min(index % 4, 3) * 70 + 'ms');
    });

    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -40px 0px' });

    items.forEach(function (el) { observer.observe(el); });
    window.setTimeout(revealAll, REVEAL_ALL_AFTER_MS);
  }

  /* 导航高亮当前区块 + 回到顶部按钮显隐 */
  function initScrollEffects() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.top-nav-links a'));
    var targets = links
      .map(function (link) { return document.getElementById(link.getAttribute('href').slice(1)); })
      .filter(Boolean);
    var backToTop = document.getElementById('back-to-top');
    var pageBottom = 0;
    var currentId = null;

    function measure() {
      pageBottom = document.documentElement.scrollHeight - window.innerHeight;
    }

    function update() {
      var pageY = window.pageYOffset;
      var line = pageY + 130;
      var current = targets[0];

      targets.forEach(function (target) {
        if (target.getBoundingClientRect().top + pageY <= line) current = target;
      });

      if (pageY >= pageBottom - 4) current = targets[targets.length - 1];

      var previousId = currentId;
      currentId = current ? current.id : null;
      /* 首次执行只记录状态，不触碰滚动位置（避免干扰带 #锚点 的直达链接） */
      var changed = current && previousId !== null && current.id !== previousId;

      links.forEach(function (link) {
        var isActive = current && link.getAttribute('href') === '#' + current.id;
        link.classList.toggle('active', isActive);
        /* 手机端导航可横向滚动，高亮项变化时把它滚入视野 */
        if (isActive && changed) {
          link.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
            behavior: reduceMotion.matches ? 'auto' : 'smooth'
          });
        }
      });

      if (backToTop) backToTop.classList.toggle('visible', pageY > 300);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', function () { measure(); update(); });
    measure();
    update();

    if (backToTop) {
      backToTop.addEventListener('click', function (event) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      });
    }
  }

  function initVisitorCounter() {
    var stats = document.querySelector('.page-stats');
    if (!VISITOR_COUNTER_URL || !stats) return;

    function load() {
      var script = document.createElement('script');
      script.src = VISITOR_COUNTER_URL;
      script.async = true;
      script.onload = function () {
        // 计数服务把数字写进 span 后才显示这一行，服务异常时页脚保持干净
        var observer = new MutationObserver(function () {
          observer.disconnect();
          stats.hidden = false;
        });
        observer.observe(stats, { childList: true, subtree: true, characterData: true });
      };
      document.head.appendChild(script);
    }

    if (document.readyState === 'complete') {
      load();
    } else {
      window.addEventListener('load', load);
    }
  }

  /* 点击图片放大：卡片里的图统一是小尺寸，想看细节时点开全屏查看 */
  function initFigureViewer() {
    var dialog = document.getElementById('figure-viewer');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    var body = dialog.querySelector('.figure-viewer-body');

    function close() {
      if (dialog.open) dialog.close();
    }

    document.querySelectorAll('.tech-pipeline, .pub-figure > img').forEach(function (figure) {
      var label = figure.getAttribute('aria-label') || figure.getAttribute('alt') || '图片';
      figure.setAttribute('tabindex', '0');
      figure.setAttribute('role', 'button');
      figure.setAttribute('aria-label', label + '（点击放大）');

      function open() {
        var clone = figure.cloneNode(true);
        clone.removeAttribute('tabindex');
        clone.removeAttribute('role');
        clone.setAttribute('aria-label', label);
        body.innerHTML = '';
        body.appendChild(clone);
        dialog.showModal();
      }

      figure.addEventListener('click', open);
      figure.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      });
    });

    dialog.querySelector('.figure-viewer-close').addEventListener('click', close);
    dialog.addEventListener('click', function (event) {
      var rect = dialog.getBoundingClientRect();
      var inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) close();
    });
  }

  function init() {
    initFigureViewer();
    initReveal();
    initScrollEffects();
    initVisitorCounter();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
