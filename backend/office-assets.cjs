'use strict';
const fs = require('node:fs');
const path = require('node:path');
const scenes = require('../frontend/assets/scenes.js');

const types = {'.png':'image/png','.webp':'image/webp','.js':'text/javascript','.css':'text/css'};
const files = ['office.css','office.js','scenes.js','office.png', ...Object.values(scenes).map(s=>s.file)];
const assets = new Map(files.map(file=>['/assets/'+file, {
  file:path.join(__dirname,'../frontend/assets',file),
  type:types[path.extname(file)]
}]));

module.exports = function serveOfficeAsset(url, res) {
  const asset = assets.get(url);
  if (!asset) return false;
  const bytes = fs.readFileSync(asset.file);
  res.writeHead(200, {
    'Content-Type':asset.type,
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':asset.type.startsWith('image/') ? 'public, max-age=3600' : 'no-cache'
  });
  res.end(bytes);
  return true;
};
