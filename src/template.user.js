// ==UserScript==
// @name         X Media Tab Photo Default
// @namespace    http://tampermonkey.net/
// @version      0.2.0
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

  function readTabDescriptors(tabEls) {
    return tabEls.map(function (el) {
      return {
        tagName: el.tagName,
        href: el.getAttribute('href'),
        ariaHaspopup: el.getAttribute('aria-haspopup'),
        ariaSelected: el.getAttribute('aria-selected'),
      };
    });
  }

  function onClickCapture(event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const tab = target.closest('[role="tablist"] [role="tab"]');
    if (!tab) return;
    const tablist = tab.closest('[role="tablist"]');
    if (!tablist) return;

    const tabEls = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const clickedIndex = tabEls.indexOf(tab);
    const mediaHref = XMediaTabLib.resolveMediaTabHref(readTabDescriptors(tabEls), clickedIndex);
    if (!mediaHref) return;
    if (!XMediaTabLib.shouldIntercept(window.location.href, mediaHref)) return;

    event.preventDefault();
    event.stopPropagation();
    navigateToPhoto(mediaHref);
  }

  document.addEventListener('click', onClickCapture, true);
})();
