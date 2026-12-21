// Shared backup and display controls.
function exportAppBackup(){
 const data={format:'endless-bonchones-backup',version:1,players:window.playerDirectory,games:dateStore,tournament:state,historyDrafts};
 download('endless-bonchones-backup.json',JSON.stringify(data,null,2),'application/json');tell('Application backup downloaded.');
}
async function restoreAppBackup(e){
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>20000000)throw Error('Backup is too large.');const data=JSON.parse(await file.text());
 if(data.format!=='endless-bonchones-backup'){if(data.schemaVersion===1&&Array.isArray(data.dates)){DominoDates.validate(data);if(await ask('Restore Games?','Replace the Games data in this browser with this file?','Restore Games')){dateStore=data;DominoDates.persist(dateStore);syncHistoryDirectory(true);render();tell('Games restored.');}return;}return restore({target:{files:[file]}});}
 if(data.version!==1||!Array.isArray(data.players)||data.players.some(p=>!Number.isInteger(p.id)||typeof p.firstName!=='string')||new Set(data.players.map(p=>p.id)).size!==data.players.length)throw Error('Invalid Players data.');
 DominoDates.validate(data.games);D.validate(data.tournament);H.mergeDrafts(historyBase,data.historyDrafts??{players:[],events:[]});
 if(!await ask('Restore application backup?','This replaces Players, Games, Tournament and history drafts in this browser. Export your current backup first if needed.','Restore backup'))return;
 const values={'domino-player-directory-v1':data.players,[DominoDates.KEY]:data.games,[KEY]:data.tournament,[HISTORY_KEY]:data.historyDrafts??{players:[],events:[]}};
 const old=Object.fromEntries(Object.keys(values).map(k=>[k,localStorage.getItem(k)]));try{for(const [key,value] of Object.entries(values))localStorage.setItem(key,JSON.stringify(value));}catch(error){for(const [key,value] of Object.entries(old)){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}catch{}}throw error;}location.reload();
 }catch(error){tell('Could not restore: '+error.message);}
}
async function chooseTV(){
 const dialog=$('tvChooser'),list=$('tvScreens'),status=$('tvScreenStatus');list.innerHTML='';status.textContent='Checking available displays…';dialog.showModal();
 let screens=[];try{if(window.getScreenDetails){const details=await window.getScreenDetails();screens=[...details.screens];} }catch{}
 if(!screens.length){status.textContent='Display selection is unavailable in this browser or permission was denied. Open the display and move its window to the TV.';screens=[null];}else status.textContent='Choose a display for the TV window.';
 screens.forEach((screen,index)=>{const button=document.createElement('button');button.type='button';button.textContent=screen?(screen.label||'Display '+(index+1))+(screen.isPrimary?' (primary)':''):'Open TV window';button.onclick=()=>{const url=new URL(location.href);url.searchParams.set('tv','1');url.searchParams.set('module',activeModule);const features=screen?`popup,left=${screen.availLeft},top=${screen.availTop},width=${screen.availWidth},height=${screen.availHeight}`:'';const popup=window.open(url.href,'domino-tv-'+activeModule,features);if(!popup){tell('Allow popups to open the TV display.');return;}if(screen)try{popup.moveTo(screen.availLeft,screen.availTop);popup.resizeTo(screen.availWidth,screen.availHeight);}catch{}dialog.close();};list.append(button);});
}
function bindSharedActions(){
 $('tvOpen').onclick=chooseTV;$('export').onclick=exportAppBackup;$('import').onclick=()=>$('file').click();$('file').onchange=restoreAppBackup;
}
