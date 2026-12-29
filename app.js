/* Paris Élégance — public client only; authorization is enforced by Supabase RLS. */
'use strict';
const PROJECT_URL='https://ytdzcxlbtqhpopnyyjys.supabase.co';
const PUBLISHABLE_KEY='sb_publishable_tLYB2xEX_-iaWl3qnm0axg_bau0-f0u';
const CATS={palace:'Hôtel & palace',restaurant:'Restaurant',cafe:'Café & salon de thé',walk:'Promenade & nature',bar:'Bar & cocktails',culture:'Culture & patrimoine',shopping:'Shopping',sport:'Sport',other:'Autre'};
const COLORS={palace:'#9b7844',restaurant:'#a85b51',cafe:'#496a8b',walk:'#488066',bar:'#6e5280',culture:'#836347',shopping:'#936581',sport:'#376b8a',other:'#78727a'};
const seed=[
['crillon','Hôtel de Crillon','10 place de la Concorde, 75008 Paris', 'palace',8,48.8671,2.3213,4],
['ritz','Ritz Paris','15 place Vendôme, 75001 Paris','palace',1,48.8681,2.3289,4],
['paix','Café de la Paix','5 place de l’Opéra, 75009 Paris','cafe',9,48.8707,2.3318,3],
['vefour','Le Grand Véfour','17 rue de Beaujolais, 75001 Paris','restaurant',1,48.8665,2.3377,4],
['maxims','Maxim’s','3 rue Royale, 75008 Paris','restaurant',8,48.8689,2.3226,4],
['laperouse','Lapérouse','51 quai des Grands-Augustins, 75006 Paris','restaurant',6,48.8544,2.3415,4],
['nelie','Le Nélie — Jacquemart-André','158 boulevard Haussmann, 75008 Paris','cafe',8,48.8753,2.3102,2],
['angelina','Angelina Rivoli','226 rue de Rivoli, 75001 Paris','cafe',1,48.8651,2.3285,2],
['procope','Le Procope','13 rue de l’Ancienne Comédie, 75006 Paris','restaurant',6,48.8532,2.3395,3],
['colbert','Le Grand Colbert','2 rue Vivienne, 75002 Paris','restaurant',2,48.8665,2.3393,3],
['magots','Les Deux Magots','6 place Saint-Germain-des-Prés, 75006 Paris','cafe',6,48.8541,2.3330,2],
['vendome','Place Vendôme','Place Vendôme, 75001 Paris','walk',1,48.8678,2.3296,0],
['vivienne','Galerie Vivienne','4 rue des Petits-Champs, 75002 Paris','walk',2,48.8666,2.3399,0],
['vosges','Place des Vosges','Place des Vosges, 75004 Paris','walk',4,48.8556,2.3655,0],
['montaigne','Avenue Montaigne','Avenue Montaigne, 75008 Paris','walk',8,48.8662,2.3057,0],
['ambassadeurs','Les Ambassadeurs — Hôtel de Crillon','10 place de la Concorde, 75008 Paris','bar',8,48.8671,2.3213,4],
['bar228','Bar 228 — Le Meurice','228 rue de Rivoli, 75001 Paris','bar',1,48.865241,2.328127,4],
['barbristol','Le Bar du Bristol','112 rue du Faubourg Saint-Honoré, 75008 Paris','bar',8,48.871645,2.314631,4],
['bar8','Bar 8 — Mandarin Oriental','251 rue Saint-Honoré, 75001 Paris','bar',1,48.86724,2.32682,4],
['mariage-marais','Mariage Frères — Le Marais','30 rue du Bourg-Tibourg, 75004 Paris','cafe',4,48.85772,2.356568,2],
['initial','L’Initial','9 rue de Bièvre, 75005 Paris','restaurant',5,48.850666,2.350486,3],
['salonproust','Salon Proust — Ritz Paris','15 place Vendôme, 75001 Paris','cafe',1,48.8681,2.3289,4]
].map(([id,name,address,category,arrondissement,lat,lng,budget])=>({id,name,address,category,arrondissement,lat,lng,budget,description:({
ambassadeurs:'Date grandiose : cocktails et champagne dans un décor historique du XVIIIe siècle.',
bar228:'Date feutré : fauteuils en cuir, cocktails et ambiance musicale au Meurice.',
barbristol:'Date élégant : cocktails signatures dans un bar confidentiel du Bristol.',
bar8:'Date chic : cocktails dans le salon contemporain du Mandarin Oriental.',
'mariage-marais':'Date en journée : dégustation de thés dans une maison historique du Marais.',
initial:'Date gastronomique : table intimiste et cuisine française raffinée près de Notre-Dame.',
salonproust:'Date romantique en journée : tea time et madeleines dans le salon littéraire du Ritz.'
}[id]||''),source:'seed'}));
const $=id=>document.getElementById(id);
let db=null, user=null, roomId=null, roomOwner=false, roomMembers=[],custom=[],visits=[],dateIdeas=[],markers=null,map=null,choosing=false,pendingInvite=null,busy=false;
let rooms=[], authMode='signin', memberPermission='editor', roomRefreshVersion=0, refreshInFlight=null, roomInvite=null, editCover=null, editRoomId=null, roomUIStamp='', stripUIStamp='';
const localKey='paris-elegance-visits-v1';
const escaped=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const alertUI=(message,error=false)=>{let el=$('notice');el.textContent=message;el.className=error?'error':'';el.style.display='block';};
const clearNotice=()=>{$('notice').style.display='none'};
const labelBudget=n=>n===0?'Gratuit':'€'.repeat(Math.max(1,Math.min(4,Number(n)||1)));
const allPlaces=()=>[...seed,...custom.map(p=>({...p,source:'custom'}))];
function isVisited(place){if(user&&roomId)return visits.some(v=>v.place_id===String(place.id)&&v.user_id===user.id&&v.visited);return readLocal().includes(String(place.id))}
function readLocal(){try{return JSON.parse(localStorage.getItem(localKey)||'[]')}catch{return []}}
const saveLocal=items=>localStorage.setItem(localKey,JSON.stringify(items));
const active=()=>Boolean(user&&roomId);
const currentRoom=()=>rooms.find(r=>r.room_id===roomId)||null;
const canEdit=()=>active()&&memberPermission!=='viewer';
const displayName=()=>String(user?.user_metadata?.display_name||'').trim().slice(0,40);
const initials=(name)=>String(name||'Paris Élégance').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toLocaleUpperCase('fr');
const roleLabel=role=>({owner:'Propriétaire',editor:'Éditeur',viewer:'Lecteur'}[role]||'Membre');
const validCover=value=>typeof value==='string'&&value.length<=150000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
function coverMarkup(room){return validCover(room?.cover_data)?'<img alt="" src="'+escaped(room.cover_data)+'">':'<span class="monogram">'+escaped(initials(room?.name||'Paris Élégance'))+'</span>'}
function dialogStatus(id,message='',error=false){const el=$(id);el.textContent=message;el.hidden=!message;el.classList.toggle('error',error)}
function showDialog(id){const target=$(id);if(!target.open)target.showModal()}
function clearRoom(){roomId=null;roomMembers=[];custom=[];visits=[];dateIdeas=[];memberPermission='editor';roomInvite=null;roomRefreshVersion++}
function resetAccount(next){user=next;rooms=[];clearRoom();editRoomId=null;editCover=null;roomUIStamp='';stripUIStamp='';for(const id of ['profileDialog','groupDialog','editRoomDialog'])if($(id).open)$(id).close();for(const id of ['profileIdentity','groupList','roomSummary','memberList','coverPreview'])$(id).innerHTML='';for(const id of ['profileName','groupName','creatorName','joinName','roomInviteLink','editRoomName','editRoomDescription'])$(id).value='';$('roomInviteBox').hidden=true;$('roomManage').hidden=true}
function renderRoomStrip(){const strip=$('roomStrip');strip.hidden=!user;if(!user){strip.innerHTML='';return}const current=currentRoom();const stamp=JSON.stringify([user.id,current?.room_id,current?.name,current?.cover_data,memberPermission,roomMembers.length]);if(stamp===stripUIStamp)return;stripUIStamp=stamp;if(!current){strip.innerHTML='<div class="room-details"><div class="room-title">Mes carnets privés</div><div class="room-meta">Créez un carnet personnel ou rejoignez vos amis.</div></div><button type="button" class="secondary" data-open-rooms>Choisir</button>';return}
strip.innerHTML='<div class="room-cover">'+coverMarkup(current)+'</div><div class="room-details"><div class="room-title">'+escaped(current.name)+'</div><div class="room-meta">'+roleLabel(memberPermission)+' · '+roomMembers.length+' membre(s)</div></div><button type="button" class="secondary" data-open-rooms>Changer</button>'}

const isDateIdea=p=>active()&&dateIdeas.some(x=>x.place_id===String(p.id));
function popup(p){return '<div style="min-width:180px"><b>'+escaped(p.name)+'</b><p>'+escaped(p.address)+'</p><small>'+escaped(CATS[p.category]||'Autre')+' · '+labelBudget(p.budget)+'</small></div>'}
function filters(){return {text:$('search').value.toLocaleLowerCase('fr').trim(),cat:$('category').value,status:$('status').value,district:$('district').value,budget:$('budget').value}}
function filtered(){const f=filters();return allPlaces().filter(p=>(!f.text||[p.name,p.address,p.description].join(' ').toLocaleLowerCase('fr').includes(f.text))&&(f.cat==='all'||p.category===f.cat)&&(f.status==='all'||(f.status==='together'?isDateIdea(p):(f.status==='visited')===isVisited(p)))&&(f.district==='all'||String(p.arrondissement)===f.district)&&(f.budget==='all'||Number(p.budget)===Number(f.budget)))}
function setOptions(){const select=$('district'),v=select.value,arr=[...new Set(allPlaces().map(p=>p.arrondissement))].sort((a,b)=>a-b);select.innerHTML='<option value="all">Tous</option>'+arr.map(n=>'<option value="'+n+'">'+(n===0?'Hors Paris':n+'e')+'</option>').join('');select.value=arr.map(String).includes(v)?v:'all'}
function render(){setOptions();const f=filtered(),total=allPlaces().length,completed=allPlaces().filter(isVisited).length;
$('count').textContent=completed+' / '+total;$('togetherCount').textContent=active()?dateIdeas.length+' envie(s) en commun':'Connectez-vous à un carnet pour choisir ensemble';$('bar').style.width=(total?100*completed/total:0)+'%';
$('places').innerHTML=f.length?f.map(p=>'<article class="place"><div class="place-top"><div><span class="chip" style="background:'+COLORS[p.category]+'18;color:'+COLORS[p.category]+'">'+escaped(CATS[p.category]||'Autre')+'</span><h3>'+escaped(p.name)+'</h3></div><span class="muted" style="font-size:11px">'+labelBudget(p.budget)+'</span></div><p>'+escaped(p.address)+'</p>'+ (p.description?'<p>'+escaped(p.description)+'</p>':'')+'<div class="actions"><label class="visit"><input type="checkbox" data-visit="'+escaped(p.id)+'" '+(isVisited(p)?'checked':'')+'> Visité</label><button type="button" data-focus="'+escaped(p.id)+'">Voir sur la carte</button></div><button type="button" class="date-idea '+(isDateIdea(p)?'selected':'')+'" data-date="'+escaped(p.id)+'" aria-pressed="'+isDateIdea(p)+'" '+(active()&&!canEdit()?'disabled title="Réservé aux éditeurs"':'')+'>'+(isDateIdea(p)?'❤️ À faire ensemble ✓':'♡ À faire ensemble')+'</button></article>').join(''):'<p class="help">Aucun lieu pour ces filtres.</p>';
if(markers) {markers.clearLayers();for(const p of f){if(!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lng)))continue;const icon=L.divIcon({html:'<div style="width:16px;height:16px;background:'+COLORS[p.category]+';border:3px solid #fff;border-radius:50%;box-shadow:0 1px 8px #0006;'+(isVisited(p)?'outline:3px solid #c7a469;':'')+'"></div>',className:'',iconSize:[16,16],iconAnchor:[8,8]});const marker=L.marker([p.lat,p.lng],{icon}).bindPopup(popup(p));marker.placeId=String(p.id);markers.addLayer(marker)}}
$('account').textContent=user?(displayName()||'Connecté'):'Mode découverte';
$('authBtn').textContent=user?'Mon profil':'Se connecter';
$('addBtn').disabled=active()&&!canEdit();$('importBtn').disabled=active()&&!canEdit();
renderRoomStrip();
if($('groupDialog').open)renderRooms();
}
function initMap(){
const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
map=L.map('map',{scrollWheelZoom:!mobile,zoomControl:true,zoomAnimation:!mobile,fadeAnimation:!mobile,markerZoomAnimation:!mobile}).setView([48.8647,2.336],13);
let baseLayer=null,errors=0,loaded=0;
const status=$('mapStatus');
function loadTiles(){
if(baseLayer){baseLayer.off();map.removeLayer(baseLayer)}
errors=0;loaded=0;status.style.display='none';
baseLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
maxZoom:19,keepBuffer:2,updateWhenIdle:mobile,
attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
});
baseLayer.on('tileload',()=>{loaded++;if(loaded>0)status.style.display='none'});
baseLayer.on('tileerror',()=>{if(++errors>=3&&loaded===0)status.style.display='block'});
baseLayer.addTo(map);
map.invalidateSize({pan:false});
}
$('reloadMap').addEventListener('click',loadTiles);
$('retryMap').addEventListener('click',loadTiles);
loadTiles();
markers=L.layerGroup().addTo(map);
let resizeScheduled=false;
function refreshMapSize(){
if(resizeScheduled)return;
resizeScheduled=true;
requestAnimationFrame(()=>{resizeScheduled=false;map.invalidateSize({pan:false,debounceMoveend:true});});
}
window.addEventListener('resize',refreshMapSize);
window.addEventListener('orientationchange',refreshMapSize);
window.addEventListener('pageshow',refreshMapSize);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMapSize()});
if('ResizeObserver' in window)new ResizeObserver(refreshMapSize).observe($('map'));
requestAnimationFrame(refreshMapSize);
map.whenReady(refreshMapSize);
map.on('click',e=>{if(!choosing)return;choosing=false;$('newLat').value=e.latlng.lat.toFixed(6);$('newLng').value=e.latlng.lng.toFixed(6);$('addDialog').showModal();alertUI('Coordonnées enregistrées. Complétez l’adresse puis validez.')});
}
function focusPlace(id){const p=allPlaces().find(x=>String(x.id)===String(id));if(!p||!map)return;map.setView([p.lat,p.lng],16);markers.eachLayer(m=>{if(m.placeId===String(id))m.openPopup()});if(innerWidth<850)window.scrollTo({top:250,behavior:'smooth'})}
async function toggleDateIdea(id){
if(!active()){alertUI('Connectez-vous et sélectionnez un carnet privé pour préparer vos sorties ensemble.',true);if(!user)openAuth();else showGroup();return}
if(!canEdit()){alertUI('Le rôle lecteur ne permet pas de modifier les envies communes.',true);return}
const currentRoom=roomId,uid=user.id,version=roomRefreshVersion,found=dateIdeas.find(x=>x.place_id===id);
try{
const response=found?await db.from('room_date_ideas').delete().eq('room_id',currentRoom).eq('place_id',id):await db.from('room_date_ideas').insert({room_id:currentRoom,place_id:id,added_by:user.id});
if(response.error)throw response.error;
if(roomId!==currentRoom||user?.id!==uid||version!==roomRefreshVersion)return;
dateIdeas=found?dateIdeas.filter(x=>x.place_id!==id):[...dateIdeas,{room_id:currentRoom,place_id:id,added_by:user.id}];
render();alertUI(found?'Adresse retirée des envies communes.':'❤️ Adresse ajoutée aux envies communes du carnet.');
}catch(err){alertUI('Liste commune non modifiée : '+err.message,true)}
}
async function toggleVisit(id,checked){if(!active()){let ids=readLocal();ids=checked?[...new Set([...ids,id])]:ids.filter(v=>v!==id);saveLocal(ids);render();return}
const current=roomId,uid=user.id,version=roomRefreshVersion;
try{const payload={room_id:current,place_id:id,user_id:uid,visited:checked};const {error}=await db.from('place_visits').upsert(payload,{onConflict:'room_id,place_id,user_id'});if(error)throw error;if(roomId!==current||user?.id!==uid||version!==roomRefreshVersion)return;visits=visits.filter(v=>!(v.place_id===id&&v.user_id===uid));visits.push(payload);render()}catch(err){alertUI('Visite non sauvegardée : '+err.message,true);render()}}
async function refresh(){
if(!active())return false;
const id=roomId,uid=user.id,version=roomRefreshVersion;
if(refreshInFlight?.id===id&&refreshInFlight?.version===version)return refreshInFlight.task;
const task=(async()=>{try{
const [p,v,m,d]=await Promise.all([
db.from('custom_places').select('*').eq('room_id',id).order('created_at',{ascending:true}),
db.from('place_visits').select('*').eq('room_id',id),
db.from('room_members').select('room_id,user_id,display_name,joined_at,permission').eq('room_id',id),
db.from('room_date_ideas').select('room_id,place_id,added_by,created_at').eq('room_id',id)
]);
for(const result of [p,v,m,d])if(result.error)throw result.error;
if(id!==roomId||uid!==user?.id||version!==roomRefreshVersion)return false;
const mine=(m.data||[]).find(x=>x.user_id===uid);
if(!mine){
clearRoom();rooms=rooms.filter(x=>x.room_id!==id);render();alertUI('Ce carnet n’est plus accessible avec votre compte.',true);return false;
}
custom=p.data||[];visits=v.data||[];roomMembers=m.data||[];dateIdeas=d.data||[];
memberPermission=currentRoom()?.owner_id===uid?'owner':mine.permission||'editor';
if(currentRoom())currentRoom().role=memberPermission;
render();return true;
}catch(e){if(id===roomId&&uid===user?.id)alertUI('Synchronisation impossible : '+e.message,true);return false}
finally{if(refreshInFlight?.id===id&&refreshInFlight?.version===version)refreshInFlight=null}})();
refreshInFlight={id,version,task};return task;
}
async function loadRooms({autoSelect=true}={}){
if(!user)return [];const uid=user.id;
const {data,error}=await db.rpc('pe_list_rooms');if(error)throw error;if(user?.id!==uid)return [];
rooms=(data||[]).map(r=>({...r,role:r.role||'editor'}));
if(roomId&&!rooms.some(r=>r.room_id===roomId))clearRoom();
if(autoSelect&&!roomId&&rooms.length){roomId=rooms[0].room_id;memberPermission=rooms[0].role;roomRefreshVersion++}
else if(currentRoom())memberPermission=currentRoom().role;
render();return rooms
}
async function selectRoom(id,{close=false,announce=true}={}){
if(!rooms.some(r=>r.room_id===id))await loadRooms({autoSelect:false});
if(!rooms.some(r=>r.room_id===id)){dialogStatus('groupStatus','Carnet inaccessible.',true);return false}
if(roomId!==id){clearRoom();roomId=id;memberPermission=currentRoom().role;render()}
const ok=await refresh();if(ok){if(close&&$('groupDialog').open)$('groupDialog').close();if(announce)alertUI('Carnet sélectionné : '+currentRoom().name)}
return ok;
}
function parseInvite(text){try{const url=new URL(text,location.href);const token=new URLSearchParams(url.hash.slice(1)).get('invite');if(token)return parseInvite(token)}catch{}const m=String(text||'').trim().match(/^([0-9a-f-]{36})\.([0-9a-f]{64})$/i);return m?{room:m[1],token:m[2]}:null}
function inviteLink(id,token){return location.origin+location.pathname+'#invite='+id+'.'+token}
function extractInvite(){const hash=new URLSearchParams(location.hash.slice(1)).get('invite');if(hash){pendingInvite=parseInvite(hash);if(pendingInvite){$('inviteInput').value=hash;alertUI('Invitation détectée. Connectez-vous puis rejoignez le carnet.') }history.replaceState(null,'',location.pathname+location.search)}}
function renderRooms(force=false){
const current=currentRoom();const stamp=JSON.stringify([rooms,roomId,memberPermission,roomMembers,roomInvite?.link]);if(!force&&stamp===roomUIStamp)return;roomUIStamp=stamp;
$('groupList').innerHTML=rooms.length?rooms.map(r=>'<button class="room-card '+(r.room_id===roomId?'active':'')+'" type="button" data-room="'+escaped(r.room_id)+'" aria-pressed="'+(r.room_id===roomId)+'"><div class="room-cover">'+coverMarkup(r)+'</div><div class="room-card-body"><strong>'+escaped(r.name)+'</strong><small>'+roleLabel(r.role)+'</small>'+(r.room_id===roomId?'<span class="active-label">✓ Carnet actif</span>':'')+'</div></button>').join(''):'<p class="help">Aucun carnet pour le moment.</p>';
$('roomManage').hidden=!current;if(!current)return;
const owner=memberPermission==='owner';
$('roomSummary').innerHTML='<div class="room-active-head"><div class="room-cover">'+coverMarkup(current)+'</div><div><h3>'+escaped(current.name)+'</h3><div class="room-meta">'+(current.description?escaped(current.description)+'<br>':'')+roomMembers.length+' membre(s) · '+roleLabel(memberPermission)+'</div></div></div>';
$('roomOwnerActions').hidden=!owner;$('leaveRoomBtn').hidden=owner;
const showInvite=owner&&roomInvite?.room===roomId;
$('roomInviteBox').hidden=!showInvite;$('roomInviteLink').value=showInvite?roomInvite.link:'';
$('memberList').innerHTML=roomMembers.length?roomMembers.map(m=>{
const isOwner=m.user_id===current.owner_id,me=m.user_id===user?.id,role=isOwner?'owner':m.permission||'editor';
return '<div class="member-row"><span class="avatar">'+escaped(initials(m.display_name))+'</span><span class="member-name">'+escaped(m.display_name||'Membre')+(me?' (vous)':'')+'</span>'+
(owner&&!isOwner?'<select data-permission="'+escaped(m.user_id)+'" aria-label="Rôle de '+escaped(m.display_name||'membre')+'"><option value="editor" '+(role==='editor'?'selected':'')+'>Éditeur</option><option value="viewer" '+(role==='viewer'?'selected':'')+'>Lecteur</option></select><button type="button" class="secondary danger" data-remove="'+escaped(m.user_id)+'">Retirer</button>':'<span class="role-pill">'+roleLabel(role)+'</span>')+'</div>'
}).join(''):'<p class="help">Chargement des membres…</p>';
if(owner&&roomMembers.length>1)$('memberList').insertAdjacentHTML('beforeend','<small class="help">Éditeur : ajoute des adresses et des envies communes. Lecteur : consulte et suit ses propres visites.</small>');
}
async function showGroup(){
if(!user){openAuth();return}if($('profileDialog').open)$('profileDialog').close();
dialogStatus('groupStatus','Chargement des carnets…');showDialog('groupDialog');
$('creatorName').value=$('creatorName').value||displayName();
$('joinName').value=$('joinName').value||displayName();
try{await loadRooms();if(!user)return;if(roomId)await refresh();renderRooms();dialogStatus('groupStatus');if(!rooms.length&&!pendingInvite)$('createDetails').open=true;if(pendingInvite){$('joinDetails').open=true;$('inviteInput').value=pendingInvite.room+'.'+pendingInvite.token;dialogStatus('groupStatus','Invitation détectée : renseignez votre pseudo et rejoignez ce carnet.')}}catch(e){dialogStatus('groupStatus','Impossible de charger vos carnets : '+e.message,true)}
}
function openAuth(mode='signin'){authMode=mode;const signup=mode==='signup';$('authTitle').textContent=signup?'Créer mon compte':'Connexion';$('authIntro').textContent=signup?'Créez votre espace personnel pour enregistrer et partager vos adresses.':'Retrouvez vos carnets sur tous vos appareils.';$('signupNameField').hidden=!signup;$('signupName').required=signup;$('password').autocomplete=signup?'new-password':'current-password';$('authSubmit').textContent=signup?'Créer mon compte':'Se connecter';$('authModeBtn').textContent=signup?'Déjà un compte ? Se connecter':'Pas encore de compte ? Créer un compte';$('authUtilities').hidden=signup;dialogStatus('authStatus');showDialog('authDialog')}
function showProfile(){if(!user){openAuth();return}const name=displayName()||'Mon profil';$('profileIdentity').innerHTML='<span class="avatar">'+escaped(initials(name))+'</span><div><strong>'+escaped(name)+'</strong><small>'+escaped(user.email||'')+'</small></div>';$('profileName').value=displayName();dialogStatus('profileStatus');showDialog('profileDialog')}
async function afterSignIn(next,{showNotebook=false}={}){
if(next?.id!==user?.id)resetAccount(next);
if(!next){render();return}user=next;render();
try{await loadRooms();await refresh();if(pendingInvite||showNotebook&&!rooms.length)showGroup()}catch(e){alertUI('Connexion active, mais carnets indisponibles : '+e.message,true)}
}
async function auth(){
if(!window.supabase){alertUI('La bibliothèque Supabase ne s’est pas chargée. Vérifiez votre connexion.',true);return}
db=window.supabase.createClient(PROJECT_URL,PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
db.auth.onAuthStateChange((event,session)=>{
const next=session?.user||null;
if(event==='PASSWORD_RECOVERY'){setTimeout(()=>{if($('authDialog').open)$('authDialog').close();showDialog('passwordDialog')},0)}
if(event==='INITIAL_SESSION')return;
if(next?.id!==user?.id){resetAccount(next);render();setTimeout(()=>{if(user?.id===next?.id)afterSignIn(next)},0)}
else if(next){user=next;render()}
});
try{const {data,error}=await db.auth.getUser();if(error&&error.name!=='AuthSessionMissingError')alertUI('Connexion au compte indisponible : '+error.message,true);await afterSignIn(data?.user||null)}catch(e){alertUI('Connexion indisponible : '+e.message,true)}
}
function closeDialogs(){document.querySelectorAll('dialog').forEach(d=>d.close())}
document.addEventListener('DOMContentLoaded',async()=>{
try{if(window.L)initMap();else alertUI('La carte ne s’est pas chargée. Les adresses restent disponibles.',true)}catch(e){alertUI('Carte indisponible : '+e.message,true)}render();extractInvite();
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closeDialogs));
['search','category','status','district','budget'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',render));
$('resetBtn').onclick=()=>{for(const id of ['category','status','district','budget'])$(id).value='all';$('search').value='';render()};
$('places').addEventListener('change',e=>{if(e.target.matches('[data-visit]'))toggleVisit(e.target.dataset.visit,e.target.checked)});
$('places').addEventListener('click',e=>{const heart=e.target.closest('[data-date]');if(heart){toggleDateIdea(heart.dataset.date);return}const focus=e.target.closest('[data-focus]');if(focus)focusPlace(focus.dataset.focus)});
$('authBtn').onclick=()=>user?showProfile():openAuth();
$('roomStrip').onclick=e=>{if(e.target.closest('[data-open-rooms]'))showGroup()};
$('authModeBtn').onclick=()=>openAuth(authMode==='signup'?'signin':'signup');
const authRedirect=location.origin+location.pathname;
const emailValue=()=>$('email').value.trim().toLowerCase();
const explainAuthError=err=>{
const code=err?.code||'',message=err?.message||'';
if(code==='email_not_confirmed'||/email not confirmed/i.test(message))return "Votre e-mail n'est pas confirmé. Ouvrez le dernier e-mail de confirmation, ou cliquez sur « Renvoyer la confirmation ».";
if(code==='over_email_send_rate_limit'||err?.status===429)return "Limite d'envoi d'e-mails atteinte. Réessayez plus tard, sans multiplier les demandes.";
if(code==='invalid_credentials'||/invalid login credentials/i.test(message))return "Identifiants incorrects. Vérifiez votre adresse e-mail et votre mot de passe, ou utilisez « Mot de passe oublié ? ».";
if(/redirect|url not allowed/i.test(message))return "Adresse de retour non autorisée dans Supabase Auth. Vérifiez les Redirect URLs du projet.";
return message||"Une erreur d'authentification s'est produite.";
};
async function authAction(button,callback,status='authStatus'){
if(!db){dialogStatus(status,'Connexion à Supabase indisponible.',true);return}
button.disabled=true;dialogStatus(status);
try{await callback()}catch(err){dialogStatus(status,explainAuthError(err),true)}
finally{button.disabled=false}
}
$('authForm').onsubmit=async e=>{e.preventDefault();await authAction($('authSubmit'),async()=>{
if(authMode==='signup'){
const name=$('signupName').value.trim();if(!name){dialogStatus('authStatus','Votre prénom ou pseudo est nécessaire.',true);return}
const {error,data}=await db.auth.signUp({email:emailValue(),password:$('password').value,options:{emailRedirectTo:authRedirect,data:{display_name:name}}});
if(error)throw error;
$('password').value='';
if(data?.session){closeDialogs();await afterSignIn(data.session.user,{showNotebook:true});alertUI('Compte créé. Bienvenue !')}
else{openAuth('signin');dialogStatus('authStatus','Compte demandé. Confirmez votre adresse depuis le dernier e-mail reçu, puis revenez vous connecter. Si vous avez reçu une invitation, rouvrez-la après confirmation.')}
}else{
const {error,data}=await db.auth.signInWithPassword({email:emailValue(),password:$('password').value});if(error)throw error;
$('password').value='';closeDialogs();await afterSignIn(data.user,{showNotebook:true});alertUI('Connexion réussie. Bienvenue !');
}
})};
$('newPasswordForm').onsubmit=async e=>{e.preventDefault();if(!db)return;await authAction($('newPasswordForm').querySelector('[type="submit"]'),async()=>{const {error}=await db.auth.updateUser({password:$('newPassword').value});if(error)throw error;$('newPasswordForm').reset();closeDialogs();alertUI('Mot de passe modifié. Votre session est active.')},'passwordStatus')};
$('resendBtn').onclick=()=>authAction($('resendBtn'),async()=>{
if(!emailValue()||!$('email').checkValidity()){dialogStatus('authStatus','Indiquez une adresse e-mail valide.',true);return}
const {error}=await db.auth.resend({type:'signup',email:emailValue(),options:{emailRedirectTo:authRedirect}});
if(error)throw error;
dialogStatus('authStatus',"Si votre compte attend une confirmation, un nouvel e-mail a été demandé. Consultez aussi les indésirables.");
});
$('resetPasswordBtn').onclick=()=>authAction($('resetPasswordBtn'),async()=>{
if(!emailValue()||!$('email').checkValidity()){dialogStatus('authStatus','Indiquez une adresse e-mail valide.',true);return}
const {error}=await db.auth.resetPasswordForEmail(emailValue(),{redirectTo:authRedirect});
if(error)throw error;
dialogStatus('authStatus',"Si un compte existe pour cette adresse, vous recevrez un lien de réinitialisation du mot de passe.");
});
$('profileForm').onsubmit=async e=>{e.preventDefault();await authAction($('profileForm').querySelector('[type="submit"]'),async()=>{
const name=$('profileName').value.trim();if(!name)throw Error('Indiquez un prénom ou pseudo.');
const {data,error}=await db.auth.updateUser({data:{display_name:name}});if(error)throw error;user=data.user;render();showProfile();dialogStatus('profileStatus','Profil enregistré. Vos pseudos propres à chaque carnet restent inchangés.');
},'profileStatus')};
$('profileRooms').onclick=showGroup;
$('profilePassword').onclick=()=>{$('profileDialog').close();dialogStatus('passwordStatus');showDialog('passwordDialog')};
$('signOutBtn').onclick=()=>authAction($('signOutBtn'),async()=>{const {error}=await db.auth.signOut();if(error)throw error;resetAccount(null);pendingInvite=null;$('inviteInput').value='';closeDialogs();$('password').value='';render();alertUI('Déconnexion effectuée. Mode découverte activé.')},'profileStatus');
$('groupBtn').onclick=showGroup;
$('groupList').onclick=async e=>{const btn=e.target.closest('[data-room]');if(!btn)return;dialogStatus('groupStatus');await selectRoom(btn.dataset.room,{announce:false})};
async function groupAction(button,callback){
button.disabled=true;dialogStatus('groupStatus');
try{await callback()}catch(e){dialogStatus('groupStatus',e.message||'Cette action n’a pas abouti.',true)}
finally{button.disabled=false}
}
function setInvite(id,token){if(!token||!parseInvite(id+'.'+token))throw Error('Aucun lien valide retourné. Renouvelez le lien pour inviter vos amis.');roomInvite={room:id,link:inviteLink(id,token)};renderRooms()}
$('copyInviteBtn').onclick=async()=>{if(!roomInvite||roomInvite.room!==roomId||memberPermission!=='owner')return;try{await navigator.clipboard.writeText(roomInvite.link);dialogStatus('groupStatus','Lien privé copié.')}catch{$('roomInviteLink').focus();$('roomInviteLink').select();dialogStatus('groupStatus','Sélectionnez puis copiez le lien ci-dessous.')}};
$('rotateBtn').onclick=()=>groupAction($('rotateBtn'),async()=>{
if(memberPermission!=='owner')return;
if(!confirm('Renouveler le lien d’invitation ? Les anciens liens ne fonctionneront plus.'))return;
const id=roomId;const {data,error}=await db.rpc('rotate_invite',{p_room:id});if(error)throw error;if(roomId===id){setInvite(id,data);dialogStatus('groupStatus','Nouveau lien privé disponible.')}
});
$('createGroupForm').onsubmit=async e=>{e.preventDefault();if(!user)return;await groupAction(e.target.querySelector('[type="submit"]'),async()=>{
const name=$('groupName').value.trim(),alias=$('creatorName').value.trim();
if(!name||!alias)throw Error('Indiquez le nom du carnet et votre pseudo.');
const {data,error}=await db.rpc('pe_create_room',{p_name:name,p_display_name:alias});if(error)throw error;
if(!data?.room_id)throw Error('Carnet créé mais réponse incomplète. Rechargez vos carnets.');
await loadRooms({autoSelect:false});await selectRoom(data.room_id,{announce:false});
$('groupName').value='';$('createDetails').open=false;
setInvite(data.room_id,data.invite_token);dialogStatus('groupStatus','Carnet créé ! Il est privé jusqu’à ce que vous invitiez quelqu’un.');
})};
$('joinGroupForm').onsubmit=async e=>{e.preventDefault();if(!user)return;await groupAction(e.target.querySelector('[type="submit"]'),async()=>{
const inv=parseInvite($('inviteInput').value),alias=$('joinName').value.trim();if(!inv||!alias)throw Error('Vérifiez le lien d’invitation et votre pseudo.');
const {error}=await db.rpc('join_room',{p_room:inv.room,p_token:inv.token,p_name:alias});if(error)throw error;
pendingInvite=null;$('inviteInput').value='';$('joinDetails').open=false;await loadRooms({autoSelect:false});await selectRoom(inv.room,{announce:false});dialogStatus('groupStatus','Vous avez rejoint ce carnet.');
})};
$('memberList').addEventListener('change',async e=>{const input=e.target.closest('[data-permission]');if(!input||memberPermission!=='owner')return;const id=roomId;const member=input.dataset.permission;const value=input.value;
await groupAction(input,async()=>{const {error}=await db.rpc('pe_set_member_role',{p_room:id,p_member:member,p_role:value});if(error)throw error;if(roomId===id){await refresh();dialogStatus('groupStatus','Permission mise à jour.')}});if(roomId===id)renderRooms(true)
});
$('memberList').addEventListener('click',async e=>{const btn=e.target.closest('[data-remove]');if(!btn||memberPermission!=='owner')return;const id=roomId;
const name=roomMembers.find(m=>m.user_id===btn.dataset.remove)?.display_name||'ce membre';
if(!confirm('Retirer '+name+' ? Son accès sera révoqué et l’ancien lien d’invitation invalidé. Ses contributions déjà partagées restent dans le carnet.'))return;
await groupAction(btn,async()=>{const {data,error}=await db.rpc('pe_remove_member',{p_room:id,p_member:btn.dataset.remove});if(error)throw error;if(roomId!==id)return;await refresh();setInvite(id,data);dialogStatus('groupStatus','Membre retiré. Un nouveau lien d’invitation est disponible.');})
});
$('leaveRoomBtn').onclick=()=>groupAction($('leaveRoomBtn'),async()=>{
if(!active()||memberPermission==='owner'||!confirm('Quitter ce carnet ? Vos contributions déjà partagées restent dans le carnet.'))return;
const id=roomId;const {error}=await db.rpc('pe_leave_room',{p_room:id});if(error)throw error;clearRoom();await loadRooms();await refresh();dialogStatus('groupStatus','Vous avez quitté le carnet.')
});
$('editRoomBtn').onclick=()=>{const current=currentRoom();if(!current||memberPermission!=='owner')return;editRoomId=roomId;editCover=current.cover_data||null;$('editRoomName').value=current.name;$('editRoomDescription').value=current.description||'';$('editRoomCover').value='';$('coverPreview').innerHTML=coverMarkup(current);dialogStatus('editRoomStatus');$('groupDialog').close();showDialog('editRoomDialog')};
$('closeEditRoom').onclick=()=>{$('editRoomDialog').close();editRoomId=null;showGroup()};
$('removeCoverBtn').onclick=()=>{editCover=null;$('editRoomCover').value='';$('coverPreview').innerHTML=coverMarkup({name:$('editRoomName').value});dialogStatus('editRoomStatus','Photo retirée. Enregistrez pour appliquer.')};
async function compressCover(file){
if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('Choisissez une image JPEG, PNG ou WebP de moins de 15 Mo.');
const url=URL.createObjectURL(file);
try{const image=new Image();image.src=url;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Image illisible.'))});if(!image.naturalWidth||!image.naturalHeight)throw Error('Image illisible.');
const w=640,h=360,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.fillStyle='#24382d';ctx.fillRect(0,0,w,h);
const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
let value='';for(const quality of [.84,.72,.6,.48,.36]){value=canvas.toDataURL('image/jpeg',quality);if(validCover(value))return value}throw Error('Image trop volumineuse après compression.');
}finally{URL.revokeObjectURL(url)}
}
$('editRoomCover').onchange=async e=>{const file=e.target.files?.[0],id=editRoomId;if(!file)return;const submit=$('editRoomForm').querySelector('[type="submit"]');submit.disabled=true;
try{const data=await compressCover(file);if(id!==editRoomId||!$('editRoomDialog').open)return;editCover=data;$('coverPreview').innerHTML=coverMarkup({cover_data:data});dialogStatus('editRoomStatus','Photo préparée. Enregistrez pour appliquer.')}
catch(err){dialogStatus('editRoomStatus',err.message,true)}finally{submit.disabled=false}};
$('editRoomForm').onsubmit=async e=>{e.preventDefault();if(!editRoomId||memberPermission!=='owner'||editRoomId!==roomId)return;const id=editRoomId;const button=e.target.querySelector('[type="submit"]');button.disabled=true;
try{const name=$('editRoomName').value.trim();if(!name)throw Error('Le nom du carnet ne peut pas être vide.');const {error}=await db.rpc('pe_update_room',{p_room:id,p_name:name,p_description:$('editRoomDescription').value.trim(),p_cover_data:editCover});if(error)throw error;await loadRooms({autoSelect:false});$('editRoomDialog').close();editRoomId=null;await showGroup();dialogStatus('groupStatus','Carnet personnalisé.')}
catch(err){dialogStatus('editRoomStatus',err.message,true)}finally{button.disabled=false}
};
$('addBtn').onclick=()=>{if(!active()){alertUI('Pour ajouter un lieu partagé, connectez-vous et choisissez un carnet privé.',true);if(!user)openAuth();else showGroup();return}$('addDialog').showModal()};
$('pickCoords').onclick=()=>{choosing=true;$('addDialog').close();alertUI('Cliquez sur la carte pour placer votre nouveau lieu.')};
$('addForm').onsubmit=async e=>{e.preventDefault();if(!canEdit())return;const payload={room_id:roomId,creator_id:user.id,name:$('newName').value.trim(),address:$('newAddress').value.trim(),category:$('newCategory').value,arrondissement:Number($('newDistrict').value),lat:Number($('newLat').value),lng:Number($('newLng').value),budget:Number($('newBudget').value),description:$('newDescription').value.trim()};if(!payload.name||!payload.address||!Number.isFinite(payload.lat)||!Number.isFinite(payload.lng)||payload.lat< -90||payload.lat>90||payload.lng< -180||payload.lng>180){alertUI('Veuillez saisir un nom, une adresse et des coordonnées valides.',true);return}const {error}=await db.from('custom_places').insert(payload);if(error){alertUI(error.message,true);return}$('addForm').reset();closeDialogs();await refresh();alertUI('Lieu ajouté au carnet partagé.')};
$('exportBtn').onclick=()=>{const json=JSON.stringify({version:1,app:'Paris Élégance',places:custom,visits:active()?visits.filter(v=>v.user_id===user.id):readLocal().map(place_id=>({place_id,visited:true}))},null,2);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download='paris-elegance-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.places)||data.places.length>250)throw new Error('Format ou taille de fichier non reconnu');if(data.places.length&&!canEdit())throw new Error('Un carnet et le rôle éditeur sont nécessaires pour importer des lieux');let count=0;const targetRoom=roomId,targetUser=user?.id,targetVersion=roomRefreshVersion;for(const p of data.places){if(!canEdit()||roomId!==targetRoom||user?.id!==targetUser||roomRefreshVersion!==targetVersion)throw Error('Le carnet ou le compte a changé pendant l’import.');if(typeof p.name!=='string'||typeof p.address!=='string'||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lng)))continue;const record={room_id:targetRoom,creator_id:targetUser,name:p.name.slice(0,100),address:p.address.slice(0,220),category:Object.hasOwn(CATS,p.category)?p.category:'other',arrondissement:Math.max(0,Math.min(20,Math.trunc(Number(p.arrondissement)||0))),lat:Number(p.lat),lng:Number(p.lng),budget:Math.max(0,Math.min(4,Number(p.budget)||0)),description:String(p.description||'').slice(0,400)};const {error}=await db.from('custom_places').insert(record);if(error)throw error;count++}if(!data.places.length&&Array.isArray(data.visits)&&!active()){saveLocal(data.visits.filter(v=>v.visited).map(v=>String(v.place_id)));render()}else await refresh();alertUI('Import terminé : '+count+' lieu(x) ajouté(s).')}catch(err){alertUI('Import impossible : '+err.message,true)}finally{e.target.value=''}};
setInterval(()=>{if(user&&roomId&&!document.hidden)refresh()},5000);
await auth();
});
