// Run locally with the approved owner and site address before the first release.
import {readFileSync, writeFileSync} from 'node:fs';
const [owner, site] = process.argv.slice(2);
if (!/^[a-z0-9][a-z0-9-]{0,38}$/i.test(owner || '') || !site || new URL(site).protocol !== 'https:' || /[\s()<>]/.test(site))
  throw Error('Usage: node scripts/links.mjs OWNER https://OWNER.github.io/datavision-studio-prototype/');
const repo = 'https://github.com/'+owner+'/datavision-studio-prototype';
for(const [file,labels] of [['README.md',['Live demo','Offline HTML','Source','Guide']],['README.zh-CN.md',['在线演示','离线 HTML','完整源码','使用说明']]]){
  const urls=[site,repo+'/releases/latest/download/datavision-studio.html','src/','docs/user-guide/guide.pdf'];
  const links=labels.map((label,i)=>'['+label+']('+urls[i]+')').join(' · ');
  const input=readFileSync(file,'utf8');
  writeFileSync(file,input.replace(/<!-- access:start -->[\s\S]*?<!-- access:end -->/,()=> '<!-- access:start -->\n'+links+'\n<!-- access:end -->'));
}
const notice=readFileSync('NOTICE.md','utf8');
writeFileSync('NOTICE.md',notice.replace(/^Original repository .+$/m,'Original repository · '+repo));
