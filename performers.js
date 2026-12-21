// Awards by calendar period.
let awardsPeriod='current',awardsPlayerMin=10,awardsPairMin=5,awardsGroup='';
function quarterKey(date){return date.slice(0,4)+'-Q'+Math.ceil(Number(date.slice(5,7))/3);}
function priorQuarter(key){const [year,q]=key.split('-Q').map(Number);return q===1?(year-1)+'-Q4':year+'-Q'+(q-1);}
function awardsPeriodKey(){return quarterKey(localDay());}
function awardsPeriods(){return [['current','Current Quarter'],['ytd','Year to Date'],...[...new Set(historySummary.games.map(g=>quarterKey(g.date)))].filter(q=>q<awardsPeriodKey()).sort().reverse().map(q=>[q,q]),['all','Entire Dataset']];}
function awardsGroupGames(){const sources=new Map(historyData.events.map(e=>[e.id,e.source?.kind]));return historySummary.games.filter(g=>!awardsGroup||sources.get(g.eventId)===awardsGroup);}
function awardsGames(period){const current=awardsPeriodKey(),year=localDay().slice(0,4);return awardsGroupGames().filter(g=>period==='all'||(period==='current'?quarterKey(g.date)===current:period==='ytd'?g.date.startsWith(year)&&g.date<=localDay():quarterKey(g.date)===period));}
function awardsRecords(games,mode){
 const pairs=mode==='pairs',records=new Map();
 for(const game of games)game.teams.forEach((team,side)=>{for(const id of pairs?[H.pairKey(team)]:team){const r=records.get(id)??{id,points:0,wins:0,played:0,members:pairs?team:[id]};r.points+=game.score[side];r.played++;if(game.score[side]>game.score[1-side])r.wins++;records.set(id,r);}});
 return records;
}
function awardsRankings(period,mode){
 const pairs=mode==='pairs',min=pairs?awardsPairMin:awardsPlayerMin,current=awardsRecords(awardsGames(period),mode);
 const games=awardsGroupGames();
 // Compare equal-length periods when possible. Entire Dataset uses its two most recent populated quarters.
 let previous;
 if(period==='all'){const qs=[...new Set(games.map(g=>quarterKey(g.date)))].sort().reverse();previous=awardsRecords(games.filter(g=>quarterKey(g.date)===qs[1]),mode);const latest=awardsRecords(games.filter(g=>quarterKey(g.date)===qs[0]),mode);return awardsRankRows(current,previous,min,pairs,latest);}
 if(period==='ytd'){const year=Number(localDay().slice(0,4));previous=awardsRecords(games.filter(g=>g.date.startsWith(String(year-1))&&g.date.slice(5)<=localDay().slice(5)),mode);}
 else previous=awardsRecords(games.filter(g=>quarterKey(g.date)===priorQuarter(period==='current'?awardsPeriodKey():period)),mode);
 return awardsRankRows(current,previous,min,pairs);
}
function awardsRankRows(current,previous,min,pairs,improvementCurrent=current){
 const rows=[...current.values()].filter(r=>r.played>=min&&historyEntryVisible(r,pairs)).map(r=>{const prev=previous.get(r.id),now=improvementCurrent.get(r.id);return {...r,average:r.points/r.played,winRate:r.wins/r.played,improvement:prev&&now&&prev.played>=min&&now.played>=min?now.points/now.played-prev.points/prev.played:null,winImprovement:prev&&now&&prev.played>=min&&now.played>=min?now.wins/now.played-prev.wins/prev.played:null};});
 const top=metric=>rows.filter(r=>r[metric]!==null&&(!['improvement','winImprovement'].includes(metric)||r[metric]>0)).sort((a,b)=>b[metric]-a[metric]||b.played-a.played||a.id.localeCompare(b.id)).slice(0,3);
 return [top('average'),top('winRate'),top('improvement'),top('winImprovement')];
}
function performersView(){
 const periods=awardsPeriods();if(!periods.some(([id])=>id===awardsPeriod))awardsPeriod='current';
 const frame=mode=>{const pairs=mode==='pairs',rankings=awardsRankings(awardsPeriod,mode);return `<section class="performer-frame"><div class="sectionbar"><h2>${pairs?'Partnerships':'Players'}</h2><label>Minimum ${pairs?'games together':'games'}<input type="number" min="1" step="1" id="${pairs?'awardsPairMin':'awardsPlayerMin'}" value="${pairs?awardsPairMin:awardsPlayerMin}"></label></div><div class="performer-grid">${['Highest scoring averages','Highest win percentages','Most improved scoring average','Most improved win %'].map((label,i)=>`<article class="performer-card"><h3>${label}</h3><ol>${rankings[i].map((r,j)=>{const names=r.members.map(id=>window.playerDirectory.find(p=>String(p.id)===id));const name=pairs?names.map((p,k)=>p?.firstName??r.members[k]).join(' + '):(names[0]?.fullName||names[0]?.firstName||r.id);const value=i===0?historyNumber(r.average):i===1?historyPercent(r.winRate):i===2?'+'+historyNumber(r.improvement):'+'+historyNumber(r.winImprovement*100)+' pp';return `<li><span class="medal medal-${j}">${['Gold','Silver','Bronze'][j]}</span><span>${esc(name)}</span><b>${value}</b></li>`;}).join('')||'<li class="muted">No qualifying results</li>'}</ol></article>`).join('')}</div></section>`;};
 return `<section><div class="sectionbar"><h2>Awards</h2><label class="awards-period">Period<select id="awardsPeriod">${periods.map(([id,label])=>`<option value="${id}" ${id===awardsPeriod?'selected':''}>${label}</option>`).join('')}</select></label></div><div class="history-overarching-filters">${groupRadioControl('awardsGroup',awardsGroup)}</div>${frame('players')+frame('pairs')}</section>`;
}
function bindPerformers(){
 document.querySelectorAll('input[name="awardsGroup"]').forEach(input=>input.onchange=()=>{awardsGroup=input.value;render();});
 $('awardsPeriod').onchange=e=>{awardsPeriod=e.target.value;render();};
 for(const [id,set] of [['awardsPlayerMin',v=>awardsPlayerMin=v],['awardsPairMin',v=>awardsPairMin=v]])$(id).onchange=e=>{set(Math.max(1,Math.floor(Number(e.target.value)||1)));render();};
}
