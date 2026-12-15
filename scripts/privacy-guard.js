// Fail if any tracked file looks like private recording data.
'use strict';
const {execFileSync}=require('node:child_process');
const files=execFileSync('git',['ls-files'],{encoding:'utf8'}).split('\n').filter(Boolean);
const blocked=[
  /\.(mp4|mov|m4v|webm|avi|mkv|webp|heic|png|jpe?g|wav|m4a|csv|zip|bundle|pem|key)$/i,
  /\.trace\.json/i, /(^|\/)\.env/i,
  /(^|\/)(private|data|recordings|reports|exports|sessions|original|ThumbTrace-Private)\//i,
  /(^|\/)(answer|calibration|coords|tracking)\.json$/i, /(^|\/)replay\.html$/i,
];
const bad=files.filter(f=>blocked.some(r=>r.test(f)));
const big=files.filter(f=>{try{return require('node:fs').statSync(f).size>512*1024}catch{return false}});
if(bad.length||big.length){
  if(bad.length)console.error('Private-looking files are tracked:\n  '+bad.join('\n  '));
  if(big.length)console.error('Files over 512 KB are tracked:\n  '+big.join('\n  '));
  process.exit(1);
}
console.log(`Privacy guard passed: ${files.length} tracked files checked.`);
