// Playtest interface for 三国与沙盘 built on the browser's accessibility tree.
// It loads the game in headless Chromium (Playwright) and shows each screen as Playwright's
// ARIA snapshot (roles, names, states, refs), the same tree a screen reader works from.
// Usage: node tools/play_server.js PORT [SEED] [SAVE.json]
// HTTP: GET /?c=look | click REF | go X Y
//   look       show the current screen
//   click e18  press the element with that ref (as shown in the snapshot)
//   go X Y     walk the hero to a map tile (the map grid itself has no accessible labels yet)
const chromium=require(process.env.CHROMIUM||'/tmp/deps/node_modules/@sparticuz/chromium');
const {chromium:pw}=require(process.env.PLAYWRIGHT||'/opt/node-tools/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const PORT=+process.argv[2]||8301,SEED=+process.argv[3]||12345,SAVE=process.argv[4];
const html=fs.readFileSync(process.env.HTML||path.join(__dirname,'..','dist','index.html'),'utf8');
(async()=>{
 const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args});
 const page=await browser.newPage({viewport:{width:1000,height:800},hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith('https://play.test/')?r.fulfill({body:html,contentType:'text/html'}):r.abort());
 await page.goto('https://play.test/');
 await page.evaluate(([seed,save])=>{const G=window.GAME;G.fast=true;G.parFast=true;let s=seed;G.rand=()=>{s=(s*16807)%2147483647;return s/2147483647};if(save)G.load(JSON.parse(save))},[SEED,SAVE?fs.readFileSync(SAVE,'utf8'):null]);
 // START=ch,faction jumps straight to a chapter's start (chapter index from 0) for testing later chapters.
 if(process.env.START){const [ch,f]=process.env.START.split(',');await page.evaluate(([ch,f])=>{const G=window.GAME;G._t.ev(`S={screen:'faction',pick:'${f}'};startChapter(${ch},'${f}',[]);save();render()`)},[+ch,f])}
 const idle=async()=>{for(let i=0;i<400;i++){if(!await page.evaluate(()=>window.GAME.isBusy()))break;await page.waitForTimeout(5)}await page.waitForTimeout(30)};
 async function view(){
  const modal=page.locator('.modal');const root=await modal.count()?modal.first():page.locator('body');
  let out=await root.ariaSnapshot({mode:'ai'});
  if(errors.length)out+='\n!! script errors: '+errors.splice(0).join(' | ');
  return out+'\n'}
 async function run(cmd){const p=(cmd||'look').trim().split(/\s+/);
  try{
   if(p[0]==='look'||!p[0]){}
   else if(p[0]==='click'){await page.locator('body').ariaSnapshot({mode:'ai'});await page.locator('aria-ref='+p[1]).click({timeout:3000});await idle()}
   else if(p[0]==='go'){const ok=await page.evaluate(([x,y])=>window.GAME.travelTo(x,y),[+p[1],+p[2]]);await idle();if(!ok)return 'Cannot reach that tile.\n'+await view()}
   else return 'Unknown command. Use: look, click REF, go X Y\n'+await view();
  }catch(e){return 'Error: '+String(e.message||e).split('\n')[0]+'\n'+await view()}
  return view()}
 http.createServer(async(req,res)=>{const u=new URL(req.url,'http://x');const out=await run(u.searchParams.get('c'));res.writeHead(200,{'content-type':'text/plain; charset=utf-8'});res.end(out)}).listen(PORT,'127.0.0.1',()=>console.log('listening',PORT));
})();
