const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const expected = ['app/(protected)/layout.tsx','app/components/layouts/demo1/layout.tsx'];
for (const item of expected) {
  if (!fs.existsSync(path.join(root,item))) throw new Error(`Metronic zorunlu dosya yok: ${item}`);
}
if (!read(expected[0]).includes('Demo1Layout')) throw new Error('Admin protected layout Metronic degil');
if (fs.existsSync(path.join(root,'app/components/AdminShell.tsx'))) throw new Error('Eski AdminShell tespit edildi');
const dirs = ['app','components','config'];
const bad = [];
for (const dir of dirs) {
  const base = path.join(root,dir);
  if (!fs.existsSync(base)) continue;
  const walk = p => {for(const e of fs.readdirSync(p,{withFileTypes:true})){
    if(e.name==='node_modules'||e.name==='.next') continue;
    const f=path.join(p,e.name);
    if(e.isDirectory()) walk(f);
    else if(/\.(tsx?|jsx?)$/.test(e.name) && /\bAdminShell\b|from ['\"][^'\"]*adminRoutes['\"]/.test(fs.readFileSync(f,'utf8'))) bad.push(path.relative(root,f));
  }};
  walk(base);
}
if(bad.length) throw new Error('Eski yonetim arayuzu referansi: '+bad.join(', '));
console.log('METRONIC_ONLY_CHECK=PASS');
