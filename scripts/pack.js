// Make a standalone offline page. No package install, bundler or CDN.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const dest=process.argv[2]||'exports/ThumbTrace.html';
const page=read('index.html')
  .replace('<link rel="stylesheet" href="src/style.css">',()=>'<style>\n'+read('src/style.css')+'\n</style>')
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>');
if(page.includes('<script src')||page.includes('<link rel="stylesheet"'))throw Error('Unbundled assets found.');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,page,{flag:'wx'});
console.log('Wrote '+dest);
