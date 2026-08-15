// ==UserScript==
// @name         X Media Tab Photo Default
// @namespace    http://tampermonkey.net/
// @version      0.1.0
// @description  点击用户主页「媒体」tab 时默认显示图片帖子（/media?filter=photo）
// @match        https://x.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

'use strict';

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.XMediaTabLib = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  function isMediaTabHref(href) {
    if (typeof href !== 'string' || href === '') return false;
    const path = href.split('?')[0];
    return path.endsWith('/media');
  }

  function shouldIntercept(currentUrl, tabHref) {
    if (!isMediaTabHref(tabHref)) return false;
    const url = new URL(currentUrl);
    return url.searchParams.get('filter') !== 'photo';
  }

  function buildPhotoUrl(tabHref) {
    const url = new URL(tabHref, 'https://x.com');
    url.searchParams.set('filter', 'photo');
    return url.pathname + url.search;
  }

  function toAbsoluteUrl(pathname) {
    return new URL(pathname, 'https://x.com').toString();
  }

  return { isMediaTabHref, shouldIntercept, buildPhotoUrl, toAbsoluteUrl };
});


(function () {
  'use strict';

  function navigateToPhoto(tabHref) {
    const url = XMediaTabLib.buildPhotoUrl(tabHref);
    window.history.pushState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  function onClickCapture(event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const tab = target.closest('[role="tablist"] a[role="tab"]');
    if (!tab) return;
    const href = tab.getAttribute('href');
    if (!XMediaTabLib.shouldIntercept(window.location.href, href)) return;

    event.preventDefault();
    event.stopPropagation();
    navigateToPhoto(href);
  }

  document.addEventListener('click', onClickCapture, true);
})();
