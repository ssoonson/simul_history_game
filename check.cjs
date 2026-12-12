// node check.cjs · Run the actual parser and story state machine with rendering stubbed.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const game=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
new vm.Script(game);
const data=fs.readFileSync('story.txt','utf8');
const db=new Map();
const box={classList:{add(){},toggle(){},remove(){},contains(){return false}},setAttribute(){},style:{}};
const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,String(v)),removeItem:k=>db.delete(k)};
const context={document:{querySelector:()=>box,querySelectorAll:()=>[]},Audio:class{},box,performance:{now:()=>1234},localStorage,console,assert,clearTimeout,clearInterval,data};
const prefix=game.split('/* ================= 이벤트')[0].replace('const shown=id=>$(id).classList.contains(\'on\');',`const shown=id=>id==='#choices';`);
new vm.Script(prefix+`
  G=parse(data);
  console.log(G.errors,G.warns);
  assert.equal(G.errors.length+G.warns.length,0);
  const stats=simulate();
  console.log(stats.paths,stats.cnt);
  assert.equal(stats.loop+stats.dead,0);
  assert.ok(!stats.capped&&Object.values(stats.cnt).every(n=>n));
  const reach=new Set(),ends={},seen=new Set();
  let steps=0,maxGap=0,maxSize=0;
  renderHud=renderChars=restoreView=setBg=playMusic=hideCovers=dismiss=pauseAuto=toast=()=>{};
  box.classList.contains=()=>false;
  let what='',end;
  showSay=t=>{what='say';if(t.paper)S.papers.push(t.paper);S.log.push([t.who||'',t.text]);assert.ok(t.text&&t.text.trim())};
  showChoice=t=>{what='choice';assert.ok(current().question);assert.ok(t.opts.every(o=>o.note&&o.fx.length))};
  showEnding=sc=>{what='end';end=sc.name;assert.ok(sc.question)};
  function walk(gap){
    for(;;){
      reach.add(S.scene);
      assert.ok(steps++<150000);
      if(what==='end'){ends[end]=(ends[end]||0)+1;return}
      const serialized=JSON.stringify(S);
      if(what==='say'){
        maxGap=Math.max(maxGap,++gap);
        const state=load();
        assert.ok(state);
        S=state;run();assert.equal(JSON.stringify(S),serialized);
        advance();continue;
      }
      assert.equal(what,'choice');
      maxSize=Math.max(maxSize,serialized.length);
      const n=step().opts.length;
      for(let i=0;i<n;i++){
        S=JSON.parse(serialized);what='choice';
        const old=S.hist.length;pick(i);
        assert.equal(S.hist.length,old+1);
        if(!seen.has(serialized)){
          seen.add(serialized);
          const after=JSON.stringify(load());
          rewind(old);assert.deepEqual(S,JSON.parse(serialized));
          S=JSON.parse(after);save();run();
        }
        walk(0);
      }
      return;
    }
  }
  S=newState();run();walk(0);
  console.log({steps,maxGap,maxSize,ends,visited:reach.size,missing:G.order.filter(id=>!reach.has(id))});
  assert.equal(reach.size,G.order.length);
  assert.deepEqual(ends,stats.cnt);
}`).runInNewContext(context);
