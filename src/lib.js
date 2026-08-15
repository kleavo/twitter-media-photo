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
