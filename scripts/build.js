'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const outPath = process.argv[2] || path.join(ROOT, 'twitter-media-photo.user.js');

const lib = fs.readFileSync(path.join(ROOT, 'src', 'lib.js'), 'utf8');
let template = fs.readFileSync(path.join(ROOT, 'src', 'template.user.js'), 'utf8');
if (!template.includes('/*__LIB_SOURCE__*/')) {
  throw new Error('template.user.js 缺少 /*__LIB_SOURCE__*/ 占位符');
}
template = template.replace('/*__LIB_SOURCE__*/', lib);
fs.writeFileSync(outPath, template);
console.log('Built ' + outPath);
