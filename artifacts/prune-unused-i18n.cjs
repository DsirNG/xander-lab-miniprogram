const fs=require('fs')
const used=new Set()
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=dir+'/'+e.name;if(e.isDirectory()){if(!['i18n','assets','test'].includes(e.name))walk(f)}else if(/\.tsx?$/.test(f)&&!f.includes('.test.'))for(const m of fs.readFileSync(f,'utf8').matchAll(/t\(['"]ui\.([^'"]+)['"]/g))used.add(m[1])}}
walk('src')
let removed=0
for(const locale of ['zh','en','fr','ja','ru','vi']){const f='src/i18n/locales/'+locale+'.ts';let s=fs.readFileSync(f,'utf8');const begin=s.indexOf('  ui: {'),end=s.indexOf('\n  common:',begin);if(begin<0||end<0)throw Error('Missing locale block');const block=s.slice(begin,end).split('\n').filter(line=>{const m=line.match(/^    (?:"([^"]+)"|([A-Za-z0-9_]+)):/);if(m&&!used.has(m[1]||m[2])){removed++;return false}return true}).join('\n');s=s.slice(0,begin)+block+s.slice(end);fs.writeFileSync(f,s)}console.log('Removed unused generated locale entries:',removed)
