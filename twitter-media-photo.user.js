// ==UserScript==
// @name         X Media Tab Photo Default
// @namespace    http://tampermonkey.net/
// @version      0.2.0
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
  const PROFILE_ANCHOR_RE = /^\/([^/]+)\/(with_replies|reposts)$/;

  function isMediaTabHref(href) {
    if (typeof href !== 'string' || href === '') return false;
    const path = href.split(/[?#]/)[0];
    return path.endsWith('/media');
  }

  function findProfileAnchor(tabs) {
    if (!Array.isArray(tabs)) return null;
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      if (!tab || typeof tab.href !== 'string' || tab.href === '') continue;
      const path = tab.href.split(/[?#]/)[0];
      const match = path.match(PROFILE_ANCHOR_RE);
      if (match) {
        return { username: match[1], index: i };
      }
    }
    return null;
  }

  function resolveMediaTabHref(tabs, clickedIndex) {
    if (!Array.isArray(tabs) || clickedIndex < 0 || clickedIndex >= tabs.length) {
      return null;
    }
    const clicked = tabs[clickedIndex];
    if (!clicked) return null;

    if (clicked.ariaSelected === 'true' && clicked.ariaHaspopup === 'menu') {
      return null;
    }

    if (typeof clicked.href === 'string' && clicked.href !== '') {
      return isMediaTabHref(clicked.href) ? clicked.href : null;
    }

    const tagName = typeof clicked.tagName === 'string' ? clicked.tagName.toUpperCase() : '';
    if (tagName !== 'BUTTON' || clicked.ariaHaspopup !== 'menu') {
      return null;
    }

    const anchor = findProfileAnchor(tabs);
    if (!anchor || clickedIndex <= anchor.index) {
      return null;
    }

    return '/' + anchor.username + '/media';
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

  return {
    isMediaTabHref,
    findProfileAnchor,
    resolveMediaTabHref,
    shouldIntercept,
    buildPhotoUrl,
    toAbsoluteUrl,
  };
});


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
