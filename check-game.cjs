// Smoke test of game rules in Node. This does not replace testing on a real phone.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),events={};
function element(){return {hidden:false,style:{},children:[],listeners:{},classList:{add(){},remove(){}},textContent:'',innerHTML:'',append(...xs){this.children.push(...xs)},replaceChildren(){this.children=[]},setAttribute(){},addEventListener(name,fn){this.listeners[name]=fn},querySelector(){return this.child??=element()},getBoundingClientRect(){return {left:0,top:0,width:120,height:120}},setPointerCapture(){}}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,addEventListener(){},body:element()};
document.getElementById('game').getContext=()=>new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>(target[key]=value,true)});
let nextFrame;
const sandbox={document,innerWidth:390,innerHeight:844,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame(fn){nextFrame=fn},performance:{now:()=>0},setTimeout(){},Math,console,location:{href:'https://example.test'},navigator:{}};
let source=fs.readFileSync('dist/game.js','utf8');source=source.replace(/\}\)\(\);\s*$/,`globalThis.test={start,step,pause,dash,levelUp,end,get player(){return player},get state(){return state},get enemies(){return enemies},get bullets(){return bullets},set elapsed(v){elapsed=v},set spawnClock(v){spawnClock=v},set shotClock(v){shotClock=v},set enemies(v){enemies=v},set gems(v){gems=v}};})();`);
vm.runInNewContext(source,sandbox);const g=sandbox.test;nextFrame(16);
g.start();assert.equal(g.state,'playing');assert.equal(g.player.hp,5);
const joy=elements.get('joystick');joy.listeners.pointerdown({pointerId:1,clientX:95,clientY:60,preventDefault(){}});g.step(.1);assert(g.player.x>1100,'touch joystick moves player');joy.listeners.pointercancel({pointerId:1});const stopped=g.player.x;g.step(.1);assert.equal(g.player.x,stopped,'cancelled touch stops movement');g.start();nextFrame(32);
events.keydown({code:'KeyD',preventDefault(){}});g.step(.1);assert(g.player.x>1100);events.keyup({code:'KeyD'});
g.dash();assert.equal(g.player.dash,3);assert(g.player.invincible>0);g.step(.1);assert(g.player.dash<3);
g.pause();assert.equal(g.state,'paused');elements.get('resume').onclick();assert.equal(g.state,'playing');
g.start();g.enemies=[{x:1200,y:1100,r:16,hp:2,speed:0,type:'normal',hit:0}];g.step(.01);assert(g.bullets.length>0,'auto aim fires');
g.start();g.player.xp=g.player.needed;g.levelUp();assert.equal(g.state,'upgrade');assert.equal(elements.get('choices').children.length,3);elements.get('choices').children[0].onclick();assert.equal(g.state,'playing');assert.equal(g.player.level,2);
g.start();g.player.invincible=0;g.player.hp=1;g.enemies=[{x:1100,y:1100,r:16,hp:100,speed:0,type:'normal',hit:0}];g.step(.01);assert.equal(g.state,'ended','collision ends game at zero health');
g.start();g.elapsed=179.99;g.step(.02);assert.equal(g.state,'ended');assert.equal(elements.get('modal-title').textContent,'VOCÊ É UMA LENDA.');
g.start();g.enemies=[];g.spawnClock=100;g.shotClock=100;g.player.xp=0;g.gems=[{x:1100,y:1100,value:1}];g.step(.01);assert.equal(g.player.xp,1);
g.start();for(let i=0;i<18000&&g.state==='playing';i++)g.step(.01);assert(['ended','upgrade'].includes(g.state));
console.log('PASS: movement, dash, pause/resume, auto aim, upgrades, damage, victory, energy collection and simulation.');
