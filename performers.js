// Calendar-quarter rankings from completed games.
let performerQuarter='';
function quarterKey(date){return date.slice(0,4)+'-Q'+Math.ceil(Number(date.slice(5,7))/3);}
function priorQuarter(key){const [year,q]=key.split('-Q').map(Number);return q===1?(year-1)+'-Q4':year+'-Q'+(q-1);}
function performerQuarters(){return [...new Set(historySummary.games.map(g=>quarterKey(g.date)))].sort().reverse();}
function quarterRecords(key,mode){
 const pairs=mode==='pairs',records=new Map();
 for(const game of historySummary.games){if(quarterKey(game.date)!==key)continue;game.teams.forEach((team,side)=>{const ids=pairs?[H.pairKey(team)]:team;for(const id of ids){const record=records.get(id)??{id,points:0,wins:0,played:0,members:pairs?team:[id]};record.points+=game.score[side];record.played++;if(game.score[side]>game.score[1-side])record.wins++;records.set(id,record);}});}
 return records;
}
function performerRankings(key,mode){
 const current=quarterRecords(key,mode),previous=quarterRecords(priorQuarter(key),mode),pairs=mode==='pairs';
 const rows=[...current.values()].filter(r=>historyEntryVisible(r,pairs)).map(r=>({...r,average:r.points/r.played,winRate:r.wins/r.played,improvement:previous.has(r.id)?r.points/r.played-previous.get(r.id).points/previous.get(r.id).played:null}));
 const top=metric=>rows.filter(r=>r[metric]!==null&&(metric!=='improvement'||r[metric]>0)).sort((a,b)=>b[metric]-a[metric]||b.played-a.played||a.id.localeCompare(b.id)).slice(0,3);
 return [top('average'),top('winRate'),top('improvement')];
}
function performersView(){
 const quarters=performerQuarters();if(!quarters.includes(performerQuarter))performerQuarter=quarters[0]??'';
 const frame=mode=>{const pairs=mode==='pairs',rankings=performerRankings(performerQuarter,mode);return `<section class="performer-frame"><h2>${pairs?'Partnerships':'Players'}</h2><div class="performer-grid">${['Highest scoring averages','Highest win percentages','Most improved scoring average'].map((label,i)=>`<article class="performer-card"><h3>${label}</h3><ol>${rankings[i].map((r,j)=>{const names=r.members.map(id=>window.playerDirectory.find(p=>String(p.id)===id));const name=pairs?names.map(p=>p?.firstName??r.id).join(' + '):(names[0]?.fullName||names[0]?.firstName||r.id);const value=i===0?historyNumber(r.average):i===1?historyPercent(r.winRate):'+'+historyNumber(r.improvement);return `<li>${pairs?'':`<span class="medal medal-${j}">${['Gold','Silver','Bronze'][j]}</span>`}<span>${esc(name)}</span><b>${value}</b></li>`;}).join('')||'<li class="muted">No qualifying results</li>'}</ol></article>`).join('')}</div></section>`;};
 return `<section><div class="sectionbar"><h2>Top Performers</h2><label>Calendar quarter<select id="performerQuarter">${quarters.map(q=>`<option ${q===performerQuarter?'selected':''}>${q}</option>`).join('')}</select></label></div><p class="small muted">Improvement compares scoring average with the previous calendar quarter. Only positive increases with games in both quarters qualify.</p>${quarters.length?frame('players')+frame('pairs'):'<p>No completed games yet.</p>'}</section>`;
}
function bindPerformers(){if($('performerQuarter'))$('performerQuarter').onchange=e=>{performerQuarter=e.target.value;render();};}
