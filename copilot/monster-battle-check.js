(() => {
      const ITEMS = [
        {id:'green', name:'Green', color:'#53b75b', text:'+2 attack on Land'},
        {id:'brown', name:'Brown', color:'#95613a', text:'+6 life on Land'},
        {id:'blue', name:'Dark blue', color:'#246fca', text:'+2 attack on Ocean'},
        {id:'lightblue', name:'Light blue', color:'#67cdeb', text:'+6 life on Ocean'},
        {id:'black', name:'Black', color:'#20232b', text:'+1 attack anywhere; each pair: +1 vote'},
        {id:'pink', name:'Pink', color:'#ed7caf', text:'+1 vote; each pair: +1 attack'},
        {id:'yellow', name:'Yellow', color:'#f2c43e', text:'Every 4: +4 votes; each pair: +1 heart'},
        {id:'red', name:'Red', color:'#dc4c4c', text:'+3 life; every 3: +1 heart'}
      ];
      const item = id => ITEMS.find(x => x.id === id);
      const BOT_DRAFTS = {
        easy:['black','black','red','red','red','pink','pink','yellow','yellow','green','brown','blue','lightblue','red','black','red','yellow','pink','green','blue'],
        medium:['black','black','black','black','black','red','red','red','red','pink','pink','pink','yellow','yellow','green','brown','blue','lightblue','red','black'],
        hard:['black','black','black','black','black','black','black','red','red','red','red','red','pink','pink','pink','pink','yellow','yellow','red','black']
      };
      const blank = () => ({ ...Object.fromEntries(ITEMS.map(x => [x.id, 0])), history:[] });
      const state = { phase:'buying', picks:[blank(),blank()], buyTurn:0, terrain:null, buildPlayer:0, monsters:[[],[]], selected:0, battle:null, botEnabled:false, botDifficulty:'medium' };
      const game = document.querySelector('#game');
      const botDifficultyElement = document.querySelector('#bot-difficulty');
      const botDifficultyLabel = document.querySelector('#bot-difficulty-label');
      const modeToggleButton = document.querySelector('#mode-toggle');
      const count = (bag, id) => bag[id] || 0;
      const total = bag => ITEMS.reduce((n,x) => n + count(bag,x.id), 0);
      const votes = bag => count(bag,'pink') + Math.floor(count(bag,'black') / 2) + Math.floor(count(bag,'yellow') / 4) * 4;
      const terrainName = () => state.terrain === 'both' ? 'Both — Land and Ocean' : state.terrain;
      const botDraft = () => BOT_DRAFTS[state.botDifficulty];
      const botSettings = () => ({easy:{delay:850,defend:.06,attack:.68},medium:{delay:550,defend:.18,attack:.9},hard:{delay:350,defend:.3,attack:1}})[state.botDifficulty];
      function stats(bag) {
        const land = state.terrain === 'land' || state.terrain === 'both';
        const ocean = state.terrain === 'ocean' || state.terrain === 'both';
        return {
          attack: count(bag,'black') + Math.floor(count(bag,'pink') / 2) + (land ? count(bag,'green') * 2 : 0) + (ocean ? count(bag,'blue') * 2 : 0),
          life: count(bag,'red') * 3 + (land ? count(bag,'brown') * 6 : 0) + (ocean ? count(bag,'lightblue') * 6 : 0),
          hearts: Math.floor(count(bag,'yellow') / 2) + Math.floor(count(bag,'red') / 3)
        };
      }
      function firstStatItem(bag, stat) {
        const replay = blank();
        for (const id of bag.history) {
          const before = stats(replay)[stat];
          replay[id] += 1;
          if (stats(replay)[stat] > before) return item(id);
        }
        return null;
      }
      function firstStatColor(bag, stat) { return firstStatItem(bag, stat)?.color || '#465873'; }
      function firstVoteHorns(bag) {
        const replay = blank();
        for (const id of bag.history) {
          const before = votes(replay);
          replay[id] += 1;
          if (votes(replay) > before) return { color:item(id).color, count:count(replay, id) };
        }
        return null;
      }
      function monsterMarkup(bag, p, label='Monster', winner=false, pose='') {
        const headItem = item(bag.history.at(-1));
        const head = headItem?.color || '#465873';
        const headShape = ['green','brown'].includes(headItem?.id) ? 'tiger' : ['blue','lightblue'].includes(headItem?.id) ? 'shark' : 'normal';
        const attackItem = firstStatItem(bag, 'attack');
        const arms = attackItem?.color || '#465873';
        const armShape = attackItem?.id === 'green' ? 'clawed' : attackItem?.id === 'blue' ? 'shark-fin' : 'normal';
        const lifeItem = firstStatItem(bag, 'life');
        const legs = lifeItem?.color || '#465873';
        const legShape = lifeItem?.id === 'lightblue' ? 'shark-tail' : lifeItem?.id === 'brown' ? 'clawed' : 'original';
        const stomach = firstStatColor(bag, 'hearts');
        const hornConfig = firstVoteHorns(bag);
        const legsMarkup = legShape === 'shark-tail'
          ? ''
          : ['left', 'right'].map((side) => `<span class="monster-part monster-leg ${legShape} ${side}" aria-hidden="true">${legShape === 'clawed' ? '<span class="claws"><span class="claw"></span><span class="claw"></span><span class="claw"></span></span>' : ''}</span>`).join('');
        const armsMarkup = ['left', 'right'].map((side) => `<span class="monster-part monster-arm ${armShape} ${side}" aria-hidden="true">${armShape === 'clawed' ? '<span class="arm-claws"><span class="arm-claw"></span><span class="arm-claw"></span><span class="arm-claw"></span></span>' : ''}</span>`).join('');
        const hornsMarkup = hornConfig ? `<span class="monster-horns" style="--horn:${hornConfig.color};--horn-count:${hornConfig.count}" aria-hidden="true">${'<span class="monster-horn"></span>'.repeat(hornConfig.count)}</span>` : '';
        return `<span class="monster ${winner?'winner-glow':''} ${pose}" role="img" aria-label="${label}" style="--head:${head};--arms:${arms};--legs:${legs};--stomach:${stomach};--eyes:${p ? '#b783ff' : '#ff9b3d'}"><span class="monster-tail ${legShape === 'shark-tail' ? 'shark-tail' : ''}" aria-hidden="true"></span>${legsMarkup}${armsMarkup}<span class="monster-part monster-stomach" aria-hidden="true"></span>${hornsMarkup}<span class="monster-part monster-head ${headShape}" aria-hidden="true"></span></span>`;
      }
      function updateTrack() { document.querySelectorAll('.phase').forEach(e => e.classList.toggle('active', e.dataset.phase === state.phase)); }
      function playerSummary(p, reveal=true) { if (!reveal) return `<div class="player-box p${p+1}"><h3>Player ${p+1}</h3><p class="subtle">Selections are hidden while the other player is choosing.</p></div>`; const bag=state.picks[p]; return `<div class="player-box p${p+1}"><h3>Player ${p+1}</h3><div class="counter">${total(bag)} / 20 items</div><div class="stats"><div class="stat"><b>${votes(bag)}</b>votes</div><div class="stat"><b>${count(bag,'yellow') ? Math.floor(count(bag,'yellow')/2) : 0}</b>yellow hearts</div><div class="stat"><b>${count(bag,'red') ? Math.floor(count(bag,'red')/3) : 0}</b>red hearts</div></div></div>`; }
      function renderBuying() {
        const p=state.buyTurn, canPick=total(state.picks[p]) < 20;
        const botTurn=state.botEnabled&&p===1;
        game.innerHTML = `<h2>Buying</h2><div class="notice"><strong>${botTurn?`Bot is drafting its ${state.botDifficulty} picks.`:`Player ${p+1}'s picks.`}</strong> Player 1 drafts all 20 items first, then Player 2 drafts all 20 items. The other player's selections stay hidden until buying ends.</div><div class="players">${playerSummary(0,p===0)}${playerSummary(1,p===1)}</div><h3>Choose one unlimited item card</h3><div class="card-grid">${ITEMS.map(x => `<button class="item-card" data-buy="${x.id}" style="--card:${x.color}" ${canPick&&!botTurn?'':'disabled'}><strong><span class="swatch" style="--card:${x.color}"></span>${x.name}</strong><small>${x.text}</small></button>`).join('')}</div>`;
        game.querySelectorAll('[data-buy]').forEach(b => b.onclick=() => buy(b.dataset.buy));
      }
      function buy(id) {
        const p=state.buyTurn; if (total(state.picks[p]) >= 20) return;
        state.picks[p][id]++;
        if (p === 0 && total(state.picks[0]) === 20) {
          state.buyTurn=1;
          if (state.botEnabled) window.setTimeout(draftBotItems, 550);
        }
        else if (p === 1 && total(state.picks[1]) === 20) state.phase='choosing';
        render();
      }
      function draftBotItems() {
        if (!state.botEnabled || state.phase!=='buying' || state.buyTurn!==1) return;
        botDraft().forEach(id=>state.picks[1][id]++);
        state.phase='choosing';
        render();
      }
      function renderChoosing() {
        const a=votes(state.picks[0]), b=votes(state.picks[1]);
        if (a === b) { state.terrain='both'; game.innerHTML=`<h2>Choosing</h2><div class="notice"><strong>It is a ${a}–${b} tie.</strong> Both terrain bonuses apply to every monster: Land and Ocean.</div><div class="players">${playerSummary(0)}${playerSummary(1)}</div><div class="actions"><button class="primary" id="continue">Continue to Building</button></div>`; document.querySelector('#continue').onclick=() => { state.phase='building'; render(); }; return; }
        const winner=a>b?0:1;
        if (state.botEnabled && winner===1) {
          game.innerHTML=`<h2>Choosing</h2><div class="notice"><strong>Bot won the vote (${b} to ${a}).</strong> It is choosing the terrain.</div><div class="players">${playerSummary(0)}${playerSummary(1)}</div>`;
          window.setTimeout(()=>{if(state.phase==='choosing'){const bot=state.picks[1],land=count(bot,'green')*2+count(bot,'brown')*6,ocean=count(bot,'blue')*2+count(bot,'lightblue')*6;state.terrain=land>=ocean?'land':'ocean';state.phase='building';render();}},650);
          return;
        }
        game.innerHTML=`<h2>Choosing</h2><div class="notice"><strong>Player ${winner+1} won the vote (${Math.max(a,b)} to ${Math.min(a,b)}).</strong> Choose the terrain. It affects every monster's item bonuses.</div><div class="players">${playerSummary(0)}${playerSummary(1)}</div><div class="choice"><button class="land" data-terrain="land">Choose Land<br><small>Green attack + Brown life</small></button><button class="ocean" data-terrain="ocean">Choose Ocean<br><small>Dark blue attack + Light blue life</small></button></div>`;
        game.querySelectorAll('[data-terrain]').forEach(b => b.onclick=() => { state.terrain=b.dataset.terrain; state.phase='building'; render(); });
      }
      function allocated(p) { const out=blank(); state.monsters[p].forEach(m => ITEMS.forEach(x => out[x.id]+=count(m,x.id))); return out; }
      function valid(bag) { const s=stats(bag); return s.hearts>=1 && s.attack>=1 && s.life>=1; }
      function renderBuilding() {
        const p=state.buildPlayer, roster=state.monsters[p], selected=roster[state.selected], used=allocated(p), remaining=Object.fromEntries(ITEMS.map(x=>[x.id,count(state.picks[p],x.id)-count(used,x.id)]));
        const selectedStats=stats(selected);
        game.innerHTML=`<h2>Building — Player ${p+1}</h2><div class="notice"><strong>Terrain: ${terrainName()}.</strong> Allocate your 20 drafted items among up to five monsters. Only valid monsters enter battle: at least <b>1 heart, 1 attack, and 1 life</b>. Unused items are allowed; invalid allocations are not alive.</div>
          <div class="build-layout"><section><h3>Your monster roster</h3><div class="monster-tabs">${roster.map((m,i)=>`<button class="monster-tab ${i===state.selected?'selected':''} ${valid(m)?'':'invalid'}" data-select="${i}">${monsterMarkup(m,p,`Monster ${i+1}`)}<br>Monster ${i+1}<br><small>${valid(m)?'ready':'invalid'}</small></button>`).join('')}</div>
          <div class="actions"><button id="add-monster" ${roster.length>=5?'disabled':''}>Add monster</button></div><div class="monster-preview">${monsterMarkup(selected,p,'Selected monster')}<div><h3>Monster ${state.selected+1} ${valid(selected)?'— Ready':'— Not battle-ready'}</h3>${statMarkup(selectedStats)}<span class="subtle">Arms use the first item that adds attack: green gives claws, blue gives fins, and black keeps normal arms. The first life item colors the legs: light blue gives a shark tail, brown gives claws, and red keeps the original legs. The stomach uses the first heart item; the head uses the last item added—land colors make a tiger head and ocean colors make a shark head. The first voting item adds matching horns: one pink, two black, or four yellow.</span></div></div></section>
          <section><h3>Allocate to Monster ${state.selected+1}</h3><p class="subtle">Click + to move an available draft item to this monster; − returns its most recently added copy to your supply.</p><div class="allocation-list">${ITEMS.map(x=>`<div class="allocation" style="--card:${x.color}"><span><b>${x.name}</b><br><small>${count(selected,x.id)} allocated · ${remaining[x.id]} free</small></span><span class="alloc-controls"><button aria-label="Remove ${x.name}" data-remove="${x.id}" ${count(selected,x.id)?'':'disabled'}>−</button><button aria-label="Add ${x.name}" data-add="${x.id}" ${remaining[x.id]?'':'disabled'}>+</button></span></div>`).join('')}</div></section></div>
          <div class="actions"><button class="primary" id="finish-build" ${roster.some(valid)?'':'disabled'}>${p ? 'Start Battle' : 'Player 2: Build your roster →'}</button></div>`;
        game.querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>{state.selected=+b.dataset.select;render();});
        game.querySelector('#add-monster').onclick=()=>{ if(roster.length<5){roster.push(blank());state.selected=roster.length-1;render();} };
        game.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const id=b.dataset.add;if(remaining[id]){selected[id]++;selected.history.push(id);render();}});
        game.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const id=b.dataset.remove;if(selected[id]){selected[id]--;selected.history.splice(selected.history.lastIndexOf(id),1);render();}});
        game.querySelector('#finish-build').onclick=finishBuilding;
      }
      function statMarkup(s) { return `<div class="stats"><div class="stat"><b>${s.hearts}</b>hearts</div><div class="stat"><b>${s.attack}</b>attack</div><div class="stat"><b>${s.life}</b>life</div></div>`; }
      function buildBotRoster() {
        const monster=blank();
        botDraft().forEach(id=>{monster[id]++;monster.history.push(id);});
        state.monsters[1]=[monster];
      }
      function finishBuilding() { if(!state.monsters[state.buildPlayer].some(valid)) return; if(state.buildPlayer===0){if(state.botEnabled){buildBotRoster();startBattle();return;}state.buildPlayer=1;state.selected=0;state.monsters[1]=[blank()];render();} else startBattle(); }
      function startBattle() {
        const rosters=state.monsters.map(r=>r.filter(valid).map(bag=>{const monsterStats=stats(bag);return {...monsterStats,maxLife:monsterStats.life,bag};}));
        state.phase='battle'; state.battle={rosters, indices:[0,0], positions:[{r:0,c:0},{r:8,c:8}], attackCooldown:[0,0], defendCooldown:[0,0], defending:[0,0], animation:null, winner:null};
        render(); state.battle.timer=setInterval(renderBattle, 125); if(state.botEnabled)state.battle.botTimer=setInterval(runBotTurn, botSettings().delay);
      }
      function active(p) { const b=state.battle; return b.rosters[p][b.indices[p]]; }
      function timeLeft(stamp) { return Math.max(0, (stamp-Date.now())/1000); }
      function battlePose(p) { const b=state.battle, animation=b.animation&&b.animation.until>Date.now()?b.animation:null; return `${timeLeft(b.defending[p])?'blocking':''} ${animation?.attacker===p?`punch-p${p+1}`:''} ${animation?.blocked&&animation.defender===p?'blocked':''}`; }
      function renderBattle() {
        if(state.phase!=='battle') return; const b=state.battle, now=Date.now(), occupied=(r,c)=>b.positions.findIndex(pos=>pos.r===r&&pos.c===c);
        const cells=Array.from({length:81},(_,i)=>{const r=Math.floor(i/9),c=i%9,p=occupied(r,c), defeated=b.winner!==null&&p!==b.winner; return `<div class="cell">${p<0||defeated?'':monsterMarkup(active(p).bag,p,`Player ${p+1} monster`,p===b.winner,battlePose(p))}</div>`;}).join('');
        const playerInfo=p=>{const won=b.winner===p, defeated=b.winner!==null&&!won;if(defeated)return `<div class="player-box p${p+1}"><h3>Player ${p+1}</h3><p class="subtle">All monsters defeated.</p></div>`;const m=active(p), attackCd=timeLeft(b.attackCooldown[p]), defendCd=timeLeft(b.defendCooldown[p]), defending=timeLeft(b.defending[p]); return `<div class="player-box p${p+1} ${won?'winner-glow':''}"><h3>${state.botEnabled&&p===1?'Bot':`Player ${p+1}`}${won?' — Winner!':''} — Monster ${b.indices[p]+1}/${b.rosters[p].length}</h3>${statMarkup(m)}<div><b>Current life:</b> ${m.life} / ${m.maxLife} · <b>Attack:</b> ${attackCd?`${attackCd.toFixed(1)}s cooldown`:'ready'} · <b>Defend:</b> ${defending?`ACTIVE ${defending.toFixed(1)}s`:defendCd?`${defendCd.toFixed(1)}s cooldown`:'ready'}</div><p class="subtle">${p===0?'<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Left Shift</kbd> attack · <kbd>1</kbd> defend':state.botEnabled?'Bot moves, attacks, and defends automatically.':'Arrow keys move · <kbd>Right Shift</kbd> attack · <kbd>0</kbd> defend'}</p></div>`;};
        const sideLife=p=>{const defeated=b.winner!==null&&b.winner!==p;return `<div class="side-life p${p+1}"><strong>Player ${p+1}</strong><span class="subtle">Current life</span><b>${defeated?'0':`${active(p).life} / ${active(p).maxLife}`}</b></div>`;};
        const controls=p=>{const attackReady=!timeLeft(b.attackCooldown[p]), defendReady=!timeLeft(b.defendCooldown[p]);return `<div class="actions"><button class="primary" data-attack="${p}" ${attackReady?'':'disabled'}>Punch attack</button><button data-defend="${p}" ${defendReady?'':'disabled'}>Block attack</button></div>`;};
        game.innerHTML=`<h2>Battle — ${terrainName()} Arena</h2><div class="notice">Move on the 9×9 grid. Attack an adjacent enemy (Manhattan distance 1) to make your monster punch. Defend raises a block for one second and stops incoming attacks. Attack and defend each recharge in 5 seconds.</div><div class="battle-info">${playerInfo(0)}${playerInfo(1)}</div><div class="arena-wrap"><div class="battle-board">${sideLife(0)}<div class="arena ${state.terrain}" role="img" aria-label="Nine by nine ${terrainName()} monster battle grid">${cells}</div>${sideLife(1)}</div></div>${b.winner!==null?`<div class="winner">Player ${b.winner+1} wins — all opposing monsters were destroyed!</div>`:`<div class="battle-controls">${controls(0)}${state.botEnabled?'':controls(1)}</div>`}`;
        game.querySelectorAll('[data-attack]').forEach(button=>button.onclick=()=>attack(+button.dataset.attack));
        game.querySelectorAll('[data-defend]').forEach(button=>button.onclick=()=>defend(+button.dataset.defend));
      }
      function move(p, dr, dc) { const b=state.battle;if(!b||b.winner!==null)return;const old=b.positions[p], next={r:old.r+dr,c:old.c+dc}, foe=b.positions[1-p];if(next.r<0||next.r>8||next.c<0||next.c>8||(next.r===foe.r&&next.c===foe.c))return;b.positions[p]=next;renderBattle(); }
      function attack(p) { const b=state.battle;if(!b||b.winner!==null||timeLeft(b.attackCooldown[p]))return; b.attackCooldown[p]=Date.now()+5000; const foe=1-p, a=b.positions[p], d=b.positions[foe], adjacent=Math.abs(a.r-d.r)+Math.abs(a.c-d.c)<=1, blocked=adjacent&&!!timeLeft(b.defending[foe]); b.animation={attacker:p,defender:foe,blocked,until:Date.now()+650}; if(adjacent&&!blocked) { active(foe).life-=active(p).attack; if(active(foe).life<=0) defeat(foe); } renderBattle(); }
      function defend(p) { const b=state.battle;if(!b||b.winner!==null||timeLeft(b.defendCooldown[p]))return;b.defendCooldown[p]=Date.now()+5000;b.defending[p]=Date.now()+1000;renderBattle(); }
      function runBotTurn() { const b=state.battle;if(!state.botEnabled||!b||b.winner!==null)return;const settings=botSettings(),bot=b.positions[1],player=b.positions[0],distance=Math.abs(bot.r-player.r)+Math.abs(bot.c-player.c);if(distance===1){if(Math.random()<settings.defend&&!timeLeft(b.defendCooldown[1]))defend(1);else if(Math.random()<settings.attack)attack(1);return;}if(Math.abs(bot.r-player.r)>=Math.abs(bot.c-player.c))move(1,player.r>bot.r?1:-1,0);else move(1,0,player.c>bot.c?1:-1); }
      function defeat(p) { const b=state.battle;b.indices[p]++; if(b.indices[p]>=b.rosters[p].length){b.winner=1-p;clearInterval(b.timer);clearInterval(b.botTimer);return;} b.positions[p]=p?{r:8,c:8}:{r:0,c:0}; }
      window.addEventListener('keydown', e => { if(state.phase!=='battle'||state.battle.winner!==null)return; const key=e.key, code=e.code, moveKey=e.key.length===1?e.key.toLowerCase():e.key; const movement={w:[0,-1,0],a:[0,0,-1],s:[0,1,0],d:[0,0,1],ArrowUp:[1,-1,0],ArrowDown:[1,1,0],ArrowLeft:[1,0,-1],ArrowRight:[1,0,1]}; if(movement[moveKey]){e.preventDefault();const [p,r,c]=movement[moveKey];if(!state.botEnabled||p===0)move(p,r,c);return;} if(code==='ShiftLeft'){e.preventDefault();if(!e.repeat)attack(0);} if(code==='ShiftRight'&&!state.botEnabled){e.preventDefault();if(!e.repeat)attack(1);} if(key==='1'){e.preventDefault();if(!e.repeat)defend(0);} if(key==='0'&&!state.botEnabled){e.preventDefault();if(!e.repeat)defend(1);} });
      function render() { updateTrack(); if(state.phase==='buying')renderBuying(); else if(state.phase==='choosing')renderChoosing(); else if(state.phase==='building')renderBuilding(); else renderBattle(); }
      function newGame() { if(state.battle?.timer)clearInterval(state.battle.timer);if(state.battle?.botTimer)clearInterval(state.battle.botTimer);Object.assign(state,{phase:'buying',picks:[blank(),blank()],buyTurn:0,terrain:null,buildPlayer:0,monsters:[[blank()],[]],selected:0,battle:null});render(); }
      botDifficultyElement.onchange=()=>{state.botDifficulty=botDifficultyElement.value;if(state.botEnabled)newGame();};
      modeToggleButton.onclick=()=>{state.botEnabled=!state.botEnabled;botDifficultyLabel.classList.toggle('hidden',!state.botEnabled);modeToggleButton.textContent=state.botEnabled?'Play 2 players':'Play vs bot';newGame();};
      document.querySelector('#restart').onclick=newGame;
      state.monsters[0]=[blank()]; render();
    })();