// ==UserScript==
// @name         X Media Tab Photo Default
// @namespace    http://tampermonkey.net/
// @version      0.1.0
// @description  点击用户主页「媒体」tab 时默认显示图片帖子（/media?filter=photo）
// @match        https://x.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/*__LIB_SOURCE__*/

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
