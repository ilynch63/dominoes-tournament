'use strict';
const H=DominoHistory,HISTORY_KEY='domino-history-drafts-v2';
let historyBase=H.validate(JSON.parse(document.getElementById('historySeed').textContent));
let historyDrafts={players:[],events:[]},historyData=historyBase,historyConflicts=[],historyError='',historyStatus='Bundled history',historyTab='stats',historySource='',historyEvent='',historySearch='',historyMin=0,historyStatsMode='players',historyH2HMode='players',historyProbMode='players',historyA='',historyB='',matchupIds=[],pendingHistoryState=null,historyAutoRecalculate=(()=>{try{return localStorage.getItem('domino-statistics-calculation-v1')!=='manual';}catch{return true;}})(),historyStale=false;
let historySummary,historyLiveSummary,historyLoading=false,historyStorageError=false,historyStoredRaw=null,historySelectedPlayers=(()=>{try{return new Set(JSON.parse(localStorage.getItem('domino-statistics-highlight-players-v1')||'[]').map(String));}catch{return new Set();}})();
try{historyStoredRaw=localStorage.getItem(HISTORY_KEY);if(historyStoredRaw){historyDrafts=JSON.parse(historyStoredRaw);if(!Array.isArray(historyDrafts.players)||!Array.isArray(historyDrafts.events))throw Error('Invalid draft');}}catch{historyError='Saved history drafts could not be loaded. Export or recover your browser data before making history changes.';historyStorageError=true;}
function rebuildHistory(){
 try{const merged=H.mergeDrafts(historyBase,historyDrafts);historyData=merged.data;historyConflicts=merged.conflicts;historySummary=H.summarize(historyData);}
 catch(e){historyError=e.message;historySummary=H.summarize(historyBase);historyData=historyBase;}
}
rebuildHistory();
const historyNames=ids=>ids.map(id=>historyData.players.find(p=>p.id===id)?.name??id).join(' + ');
const historyNumber=(n,d=1)=>n===null||n===undefined?'—':n.toLocaleString(undefined,{maximumFractionDigits:d,minimumFractionDigits:d});
const historyPercent=n=>n===null||n===undefined?'—':historyNumber(n*100)+'%';
function historyIsSelected(){return false;}
function historyEntryVisible(entry,pairs=false){const ids=pairs?(entry.members??[]):[entry.id];return ids.every(id=>{const player=(globalThis.playerDirectory??[]).find(person=>String(person.id)===String(id));return !player||player.showInStatistics!==false;});}
function historySelectionControl(summary){const eligible=new Set([...summary.players.values()].filter(p=>p.played>0&&historyEntryVisible(p)).map(p=>String(p.id))),visible=window.playerDirectory.filter(p=>eligible.has(String(p.id))),selected=[...historySelectedPlayers].filter(id=>eligible.has(id));return `<div class="history-player-selector"><span class="history-filter-label">Filter players</span><details id="historyPlayerPicker"><summary id="historyPlayerFilter">${selected.length?`${selected.length} selected`:'All players'}</summary><div class="history-player-options">${visible.map(p=>`<label><input type="checkbox" data-highlight-player value="${esc(String(p.id))}" ${historySelectedPlayers.has(String(p.id))?'checked':''}>${esc(p.firstName)}</label>`).join('')||'<span class="small muted">No players have games in this selection.</span>'}</div><button type="button" id="clearPlayerHighlights" class="small">Clear selection</button></details></div>`;}
function groupRadioControl(name,selected){return `<fieldset class="group-filter"><legend>Groups</legend>${[['','All groups'],['workbook','Wednesday Group'],['endless-bonchones','Endless Bonchones']].map(([value,label])=>`<label><input type="radio" name="${name}" value="${value}" ${selected===value?'checked':''}> ${label}</label>`).join('')}</fieldset>`;}
function historyFilterControls(summary){return `<div class="history-overarching-filters">${groupRadioControl('historySource',historySource)}<label>Event<select id="historyEvent"><option value="">All dates</option>${historyData.events.filter(e=>!historySource||e.source?.kind===historySource).slice().reverse().map(e=>`<option value="${esc(e.id)}" ${historyEvent===e.id?'selected':''}>${esc(e.date+' · '+e.title)}</option>`).join('')}</select></label>${historySelectionControl(summary)}</div>`;}

function historyFilteredEntries(summary,mode){const pairs=mode==='pairs';return [...(pairs?summary.pairs:summary.players).values()].filter(p=>p.played>0&&historyEntryVisible(p,pairs)&&(!historySelectedPlayers.size||(pairs?p.members.some(id=>historySelectedPlayers.has(String(id))):historySelectedPlayers.has(String(p.id)))));}
function localDay(value=new Date()){const d=new Date(value);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function matchingHistoryEvent(s){return historyData.events.find(e=>e.id===s.historyId)||historyData.events.find(e=>e.legacyKey===H.fingerprint(s));}
async function refreshHistory(){
 if(location.protocol==='file:'){historyStatus='Bundled history · offline file';return;}
 historyLoading=true;
 try{const response=await fetch('dominos-tournament-data.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('HTTP '+response.status);const data=H.validate(await response.json());historyBase=data;historyStatus='Loaded from dominos-tournament-data.json';if(typeof syncHistoryDirectory==='function')syncHistoryDirectory();else rebuildHistory();}
 catch(e){historyStatus='Bundled history · refresh failed';tell('Could not refresh shared history. The bundled copy is available; check your connection before exporting.');}
 finally{historyLoading=false;}
}
function persistHistory(next){
 if(historyStorageError)throw Error('History storage needs attention. Existing drafts have been preserved.');
 if(localStorage.getItem(HISTORY_KEY)!==historyStoredRaw)throw Error('History was changed in another tab. Reload this page before saving.');
 H.mergeDrafts(historyBase,next);
 // Do not claim success or lose the previous draft if storage is full/disabled.
 const raw=JSON.stringify(next);localStorage.setItem(HISTORY_KEY,raw);historyStoredRaw=raw;historyDrafts=next;rebuildHistory();
}
function stageHistoryEvent(converted){
 if(historyError||historyConflicts.length)throw Error('Resolve history issues before adding results.');
 const next=JSON.parse(JSON.stringify(historyDrafts));
 next.players=converted.players.filter(p=>!historyBase.players.some(q=>q.id===p.id));
 const old=next.events.find(e=>e.event.id===converted.event.id),remote=historyBase.events.find(e=>e.id===converted.event.id)??null;
 const entry={event:converted.event,base:old&&H.canonical(remote)!==H.canonical(old.event)?old.base:H.canonical(remote)};
 next.events=next.events.filter(e=>e.event.id!==entry.event.id);next.events.push(entry);persistHistory(next);
}
function refreshLiveHistory(){
 historyLiveSummary=historySummary;
 try{if(!state.rounds.length)return;const existing=matchingHistoryEvent(state);const id=existing?.id??state.historyId??'current-preview';const converted=H.eventFromState(state,historyData,{id,date:state.historyDate??existing?.date??localDay()});
  historyLiveSummary=H.summarize({...historyData,players:converted.players,events:[...historyData.events.filter(e=>e.id!==id),converted.event]});
 }catch{/* Invalid event input is reported by the organizer's existing validation. */}
}
function matchProbability(m){
 if(m.score)return '';const lookup=new Map(historyData.players.flatMap(p=>[p.name,...(p.aliases??[])].map(n=>[H.normalize(n),p.id])));
 const teams=m.teams.map(t=>t.map(i=>String(state.playerIds?.[i]??lookup.get(H.normalize(state.players[i]))??H.playerId(state.players[i])))),prediction=H.predict(historyLiveSummary??historySummary,teams);
 return `<p class="match-probability small">${prediction.probability===null?'Win probability unavailable · both pairs need history':`Win probability · ${historyPercent(prediction.probability)} / ${historyPercent(1-prediction.probability)}`}<br><span class="muted">ELO rating${m.score?'':' · saved results included'}</span></p>`;
}
function historyView(){
 const summary=H.summarize(historyData,{source:historySource,eventId:historyEvent});
 const scored=summary.games.length,events=new Set(summary.games.map(m=>m.eventId)).size,players=[...summary.players.values()].filter(p=>p.played&&historyEntryVisible(p)).length,pairs=[...summary.pairs.values()].filter(p=>p.played&&historyEntryVisible(p,true)).length;
 return `${historyFilterControls(summary)}<div class="history-calc-controls"><button id="historyRecalculate" class="primary">Recalculate statistics</button><fieldset><legend>Calculation mode</legend><label><input type="radio" name="historyCalcMode" value="automatic" ${historyAutoRecalculate?'checked':''}> Automatic</label><label><input type="radio" name="historyCalcMode" value="manual" ${historyAutoRecalculate?'':'checked'}> Manual</label></fieldset><span class="small muted" aria-live="polite">${historyStale?'Changes pending recalculation':'Statistics are up to date'}</span></div>
 <div class="stats"><div class="stat"><b>${scored}</b><span>Completed games</span></div><div class="stat"><b>${events}</b><span>Dates with results</span></div><div class="stat"><b>${players}</b><span>Players</span></div><div class="stat"><b>${pairs}</b><span>Partnerships</span></div></div>
 ${historyError?`<div class="notice" role="alert">${esc(historyError)}</div>`:''}
 ${historyConflicts.length?`<div class="notice" role="alert"><b>Shared history changed while you had local drafts.</b><p>Export is paused. Review the affected records: ${historyConflicts.map(c=>esc(c.title)).join(', ')}.</p><button id="historyUsePublished">Discard local drafts and use shared history</button><button id="historyKeepDrafts">Keep my versions of conflicting events</button></div>`:''}
 <div class="history-tabs" role="group" aria-label="Statistics views">${[['stats','Statistics'],['h2h','Head 2 Head'],['prob','Win Probability']].map(([id,label])=>`<button data-history-tab="${id}" class="${historyTab===id?'active':''}">${label}</button>`).join('')}</div>
 <div id="historyContent">${historyTab==='h2h'?historyH2HMatrix(summary,historyH2HMode):historyTab==='prob'?historyProbabilityMatrix(summary):historyStatsTable(summary)}</div>
 <details class="panel history-method"><summary>How ratings and probabilities work</summary><p><b>Weighted Score = 0.50 × average points + 0.30 × win rate + 0.10 × average points in wins + 0.10 × average points in losses.</b> Win rate is a fraction from 0 to 1. The former total-points term is removed. Missing individual loss average uses 1; a partnership’s uses 0.</p><p><b>ELO Score</b> is calculated chronologically from game results, starting each player and partnership at 1500. Each game uses K = 32 and expected score 1 / (1 + 10<sup>((opponent rating − team rating) / 400)</sup>). For player ratings, a team’s rating is the average of its two players; both teammates receive the same rating change. Partnerships also have their own rating, updated only when that exact partnership plays. The winner’s result is 1 and the loser’s 0; point margin does not change ELO.</p><p>Win Probability, Expected Win %, and WOE use ELO Score. Player predictions use player ELO; partnership predictions use the exact partnership ELO. Individual H2H counts games on opposite teams. Partnership H2H requires those exact partnerships.</p><p>These are model estimates, not calibrated guarantees. Small samples may be misleading. Filters recalculate both scores from the selected games. Upcoming organizer games use all history plus saved results in the current event; completed games show their result without a retrospective prediction.</p></details>`;
}
function historyStatsTable(summary){
 const pairs=historyStatsMode==='pairs',all=[...(pairs?summary.pairs:summary.players).values()].filter(p=>p.played>0&&historyEntryVisible(p,pairs)),rank=(p,key)=>1+all.filter(q=>q[key]>p[key]).length;
 let rows=historyFilteredEntries(summary,historyStatsMode);
 rows.sort((a,b)=>(b.eloScore??-Infinity)-(a.eloScore??-Infinity)||a.name.localeCompare(b.name));
 return `<div class="history-tabs history-subtabs" role="group" aria-label="Statistics population"><button data-stats-mode="players" class="${!pairs?'active':''}">Players</button><button data-stats-mode="pairs" class="${pairs?'active':''}">Partnerships</button></div><p class="small muted">Sorted by ELO Score · only participants with games</p>
 <div class="table-wrap"><table><caption>${pairs?'Partnership':'Player'} statistics · selected results · sorted by ELO Score</caption><thead><tr>${['Rank',pairs?'Partnership':'Player','Total points','Average points','Games played','Wins','Losses','Avg win points','Avg loss points','Avg pts rank','Win % rank','Weighted Score','ELO Score','Win %','Expected Win %','WOE'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((p,i)=>`<tr class="${historyIsSelected(p,pairs)?'matrix-selected':''}"><td>${i+1}</td><td>${esc(p.name)}</td><td>${p.points}</td><td>${historyNumber(p.average)}</td><td>${p.played}</td><td>${p.wins}</td><td>${p.losses}</td><td>${historyNumber(p.winAverage)}</td><td>${historyNumber(p.lossAverage)}</td><td>${rank(p,'average')}</td><td>${rank(p,'winRate')}</td><td>${historyNumber(p.weightedScore,2)}</td><td><b>${historyNumber(p.eloScore,2)}</b></td><td>${historyPercent(p.winRate)}</td><td>${historyPercent(p.expected)}</td><td class="${p.woe===null?'':p.woe<0?'woe-negative':p.woe>0?'woe-positive':'woe-neutral'}"><b>${p.woe===null?'—':historyNumber(p.woe*100)+' pp'}</b></td></tr>`).join('')||'<tr><td colspan="16">No results match these filters.</td></tr>'}</tbody></table></div>`;
}
function matrixEntries(summary,mode){const pairs=mode==='pairs';return historyFilteredEntries(summary,mode).sort((a,b)=>(b.eloScore??-Infinity)-(a.eloScore??-Infinity)||a.name.localeCompare(b.name));}
function buildH2HMatrix(summary,mode){
 const matrix=new Map(),record=(row,col,score,opponent)=>{const key=JSON.stringify([row,col]),cell=matrix.get(key)??{played:0,wins:0,points:0};cell.played++;cell.points+=score;if(score>opponent)cell.wins++;matrix.set(key,cell);};
 for(const game of summary.games){const teams=mode==='pairs'?game.teams.map(team=>[H.pairKey(team)]):game.teams;for(const row of teams[0])for(const col of teams[1]){record(row,col,game.score[0],game.score[1]);record(col,row,game.score[1],game.score[0]);}}
 return matrix;
}
function historyH2HMatrix(summary,mode){
 const pairs=mode==='pairs',rows=matrixEntries(summary,mode),switcher=`<div class="history-tabs history-subtabs" role="group" aria-label="Head to head population"><button data-h2h-mode="players" class="${!pairs?'active':''}">Players</button><button data-h2h-mode="pairs" class="${pairs?'active':''}">Partnerships</button></div>`;if(!rows.length)return `${switcher}<section class="panel"><p>No completed games in this selection.</p></section>`;
 const matrix=buildH2HMatrix(summary,mode),cells=rows.map(row=>`<tr><th scope="row" class="${historyIsSelected(row,pairs)?'matrix-selected':''}">${esc(row.name)}</th>${rows.map(col=>{const highlight=historyIsSelected(row,pairs)?' matrix-selected':'';if(row.id===col.id)return `<td class="matrix-diagonal${highlight}">—</td>`;const h=matrix.get(JSON.stringify([row.id,col.id]));return h?`<td class="${highlight.trim()}" title="${esc(row.name)} against ${esc(col.name)}">${h.played} / ${historyPercent(h.wins/h.played)} / ${historyNumber(h.points/h.played)}</td>`:`<td class="matrix-empty${highlight}">—</td>`;}).join('')}</tr>`).join('');
 return `${switcher}<section class="panel"><h2>${pairs?'Partnership':'Player'} head-to-head</h2><p class="small muted">Each cell: games played / row win % / row average points. Rows and columns include participants with completed games.</p><div class="table-wrap stats-matrix-wrap"><table class="stats-matrix"><thead><tr><th scope="col">${pairs?'Partnership':'Player'}</th>${rows.map(p=>`<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></div></section>`;
}
function historyProbabilityMatrix(summary){
 const pairs=historyProbMode==='pairs',rows=matrixEntries(summary,historyProbMode);if(!rows.length)return '<section class="panel"><p>No completed games in this selection.</p></section>';
 const cells=rows.map(row=>`<tr><th scope="row" class="${historyIsSelected(row,pairs)?'matrix-selected':''}">${esc(row.name)}</th>${rows.map(col=>{const highlight=historyIsSelected(row,pairs)?' matrix-selected':'';if(row.id===col.id)return `<td class="matrix-diagonal${highlight}">—</td>`;if(pairs&&row.members.some(id=>col.members.includes(id)))return `<td class="matrix-empty${highlight}">—</td>`;const chance=H.probability(row.eloScore,col.eloScore);return `<td class="${highlight.trim()}" title="${esc(row.name)} win probability against ${esc(col.name)}">${historyPercent(chance)}</td>`;}).join('')}</tr>`).join('');
 return `<div class="history-tabs history-subtabs" role="group" aria-label="Win probability population"><button data-prob-mode="players" class="${!pairs?'active':''}">Players</button><button data-prob-mode="pairs" class="${pairs?'active':''}">Partnerships</button></div><section class="panel"><h2>${pairs?'Partnership':'Player'} win probability</h2><p class="small muted">ELO estimate for the row participant against the column participant. Shared players and self comparisons are blank. Only participants with completed games are shown.</p><div class="table-wrap stats-matrix-wrap"><table class="stats-matrix"><thead><tr><th scope="col">${pairs?'Partnership':'Player'}</th>${rows.map(p=>`<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></div></section>`;
}
function historyOptions(rows,value){return rows.map(p=>`<option value="${esc(p.id)}" ${p.id===value?'selected':''}>${esc(p.name)}</option>`).join('');}
function historyPrediction(summary){
 const rows=historyData.players.slice().sort((a,b)=>a.name.localeCompare(b.name));if(!matchupIds.length)matchupIds=rows.slice(0,4).map(p=>p.id);
 const teams=[matchupIds.slice(0,2),matchupIds.slice(2,4)],result=H.predict(summary,teams);
 return `<section class="panel"><p class="eyebrow">NEXT MATCHUP</p><h2>Who has the edge?</h2><p class="muted">Choose two partnerships. Uses the results selected above.</p><div class="prediction-teams">${[0,1].map(side=>`<fieldset><legend>Team ${side?'B':'A'}</legend>${[0,1].map(i=>`<label>Player ${i+1}<select id="matchup${side*2+i}">${historyOptions(rows,matchupIds[side*2+i])}</select></label>`).join('')}</fieldset>`).join('')}</div><div class="prediction-result" aria-live="polite">${result.probability===null?`<h3>Probability unavailable</h3><p>${esc(result.reason)}</p>`:`<div class="probability-numbers"><strong>${historyPercent(result.probability)}</strong><span>Team A · Team B</span><strong>${historyPercent(1-result.probability)}</strong></div><div class="probability-bar" aria-hidden="true"><span style="width:${result.probability*100}%"></span></div><p>Partnership games: ${result.games.join(' / ')} · Partnership ratings: ${result.ratings.map(n=>historyNumber(n,2)).join(' / ')}</p>`}</div></section>`;
}
function bindHistory(){
 document.querySelectorAll('[data-highlight-player]').forEach(input=>input.onchange=()=>{if(input.checked)historySelectedPlayers.add(String(input.value));else historySelectedPlayers.delete(String(input.value));try{localStorage.setItem('domino-statistics-highlight-players-v1',JSON.stringify([...historySelectedPlayers]));}catch{}render();if($('historyPlayerPicker'))$('historyPlayerPicker').open=true;});
 if($('clearPlayerHighlights'))$('clearPlayerHighlights').onclick=()=>{historySelectedPlayers.clear();try{localStorage.setItem('domino-statistics-highlight-players-v1','[]');}catch{}render();};
 document.querySelectorAll('[data-history-tab]').forEach(b=>b.onclick=()=>{historyTab=b.dataset.historyTab;render();});
 document.querySelectorAll('[data-stats-mode]').forEach(b=>b.onclick=()=>{historyStatsMode=b.dataset.statsMode;render();});
 document.querySelectorAll('[data-h2h-mode]').forEach(b=>b.onclick=()=>{historyH2HMode=b.dataset.h2hMode;render();});
 document.querySelectorAll('[data-prob-mode]').forEach(b=>b.onclick=()=>{historyProbMode=b.dataset.probMode;render();});
 document.querySelectorAll('input[name="historyCalcMode"]').forEach(input=>input.onchange=()=>{historyAutoRecalculate=input.value==='automatic';try{localStorage.setItem('domino-statistics-calculation-v1',historyAutoRecalculate?'automatic':'manual');}catch{}if(historyAutoRecalculate)syncHistoryDirectory(true);render();});
 $('historyRecalculate').onclick=()=>{syncHistoryDirectory(true);render();};
 document.querySelectorAll('input[name="historySource"]').forEach(input=>input.onchange=()=>{historySource=input.value;historyEvent='';render();});$('historyEvent').onchange=e=>{historyEvent=e.target.value;render();};

 for(let i=0;i<4;i++)if($('matchup'+i))$('matchup'+i).onchange=()=>{matchupIds=[0,1,2,3].map(j=>$('matchup'+j).value);render();};
 if($('historyRefresh'))$('historyRefresh').onclick=async()=>{await refreshHistory();render();};
 if($('historyCancelImport'))$('historyCancelImport').onclick=()=>{pendingHistoryState=null;render();};
 if($('historyStage'))$('historyStage').onclick=async()=>{
  try{const candidate=pendingHistoryState??state,date=$('historyDate').value,target=$('historyTarget').value;const matched=matchingHistoryEvent(candidate);
   if(matched&&!target)throw Error('This event is already in history. Select its existing entry to avoid counting it twice.');
   const id=target||candidate.historyId||'event-'+crypto.randomUUID();const converted=H.eventFromState(candidate,historyData,{id,date});
   const oldCount=historyData.events.find(e=>e.id===id)?.matches.filter(m=>m.score).length??0,newCount=converted.event.matches.filter(m=>m.score).length;
   if(!await ask(target?'Replace this event’s history?':'Add this event to history?',`${candidate.title} on ${date}: ${newCount} scored games. ${target?`The existing ${oldCount} scored games will be replaced. ${newCount<oldCount?'This removes saved results from the shared history export. Check that you are not importing an older backup.':''}`:'A new event will be added.'}`,'Save history'))return;
   const remote=historyData.events.find(e=>e.id===id);if(remote?.source)converted.event.source=remote.source;
   if(!pendingHistoryState){const latest=localStorage.getItem(KEY);if(latest&&H.canonical(JSON.parse(latest))!==H.canonical(state))throw Error('The tournament changed in another tab. Reload before saving it to history.');}
   stageHistoryEvent(converted);if(!pendingHistoryState){state.historyId=id;state.historyDate=date;save();}pendingHistoryState=null;render();tell('History saved locally. Export the history JSON to update GitHub.');
  }catch(e){tell(e.message);}
 };
 if($('historyImportBackup')){$('historyImportBackup').onclick=()=>$('historyBackupFile').click();$('historyBackupFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>1000000)throw Error('Backup is too large.');pendingHistoryState=D.validate(JSON.parse(await file.text()));render();tell('Review the event date and matching event before saving.');}catch(error){tell(error.message);}};}
 if($('historyImportData')){$('historyImportData').onclick=()=>$('historyDataFile').click();$('historyDataFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20000000)throw Error('History file is too large.');const incoming=H.validate(JSON.parse(await file.text()));if(!await ask('Merge this history file?',`Review ${incoming.events.length} incoming events. Matching event IDs replace local versions; other existing events are kept.`,'Merge history'))return;
  let next=JSON.parse(JSON.stringify(historyDrafts));for(const p of incoming.players){const existing=historyData.players.find(q=>q.id===p.id);if(existing&&H.canonical(existing)!==H.canonical(p))throw Error('Player identity differs: '+p.name);if(!existing)next.players.push(p);}
  for(const event of incoming.events){const old=next.events.find(e=>e.event.id===event.id),remote=historyBase.events.find(e=>e.id===event.id)??null;next.events=next.events.filter(e=>e.event.id!==event.id);if(H.canonical(remote)!==H.canonical(event))next.events.push({event,base:old&&H.canonical(remote)!==H.canonical(old.event)?old.base:H.canonical(remote)});}
  persistHistory(next);render();tell('History merged locally. Export to update GitHub.');}catch(error){tell(error.message);}};}
 if($('historyUsePublished'))$('historyUsePublished').onclick=async()=>{if(await ask('Discard all local history drafts?','Only the shared history file will remain. Exported files and the current organizer event are unaffected.','Use shared history')){try{persistHistory({players:[],events:[]});render();}catch(e){tell(e.message);}}};
 if($('historyKeepDrafts'))$('historyKeepDrafts').onclick=async()=>{if(historyConflicts.some(c=>c.type==='player'))return tell('Player identity changed in shared history. Resolve the player records before exporting.');if(await ask('Keep local event versions?','Your local versions will replace conflicting shared events in the next export. Review both versions in GitHub before merging.','Keep local versions')){try{const next=JSON.parse(JSON.stringify(historyDrafts));next.events.forEach(e=>e.base=H.canonical(historyBase.events.find(r=>r.id===e.event.id)??null));persistHistory(next);render();}catch(e){tell(e.message);}}};
}
