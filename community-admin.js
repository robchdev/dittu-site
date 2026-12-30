import {config} from './community-config.js';
const $=id=>document.getElementById(id);
let api,selected,auth;
const status=$('status'),form=$('review'),result=$('result');
function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e}
function control(label,name,value='',options={}){
 const labelEl=el('label',label),input=el(options.values?'select':options.long?'textarea':'input');labelEl.htmlFor=name;input.id=name;input.name=name;
 if(options.values){for(const option of options.values)input.add(new Option(option,option))}else if(options.number){input.type='number';input.min=String(options.min??0);input.max=String(options.max??10080);input.step='1'}else if(options.checkbox){input.type='checkbox';input.checked=!!value;}
 if(!options.checkbox)input.value=value??'';
 if(options.required)input.required=true;if(options.long)input.rows=options.rows||4;
 if(options.checkbox){labelEl.className='consent';labelEl.prepend(input);form.append(labelEl);}else form.append(labelEl,input);
 return input;
}
function ingredientRow(container,raw=''){
 const match=raw.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|pz|cucchiai?|cucchiaini?)$/i);
 const row=el('div');row.className='ingredient-row';
 const name=el('input');name.required=true;name.className='ingredient-name';name.placeholder='Ingrediente';name.setAttribute('aria-label','Ingrediente');name.value=match?match[1]:raw;
 const amount=el('input');amount.type='number';amount.min='0';amount.max='1000000';amount.step='any';amount.className='ingredient-amount';amount.placeholder='Quantità';amount.setAttribute('aria-label','Quantità');amount.value=match?match[2].replace(',','.'):'';
 const unit=el('input');unit.required=true;unit.className='ingredient-unit';unit.placeholder='g, ml, q.b.';unit.setAttribute('aria-label','Unità di misura');unit.value=match?match[3]:'';
 const remove=el('button','Togli');remove.type='button';remove.onclick=()=>{if(container.children.length>1)row.remove();else{name.value=amount.value=unit.value=''}};
 row.append(name,amount,unit,remove);container.append(row);
}
function ingredients(raw){
 const legend=el('p','Ingredienti e quantità');const hint=el('p','Controlla ogni ingrediente, correggi quantità e unità. Se va a piacere, lascia la quantità vuota e scrivi q.b.');hint.className='hint';
 const rows=el('div');rows.id='ingredient-rows';const lines=raw.split('\n').map(s=>s.trim()).filter(Boolean);
 for(const line of lines.length?lines:[''])ingredientRow(rows,line);
 const add=el('button','+ Aggiungi ingrediente');add.type='button';add.onclick=()=>ingredientRow(rows);
 form.append(legend,hint,rows,add);
}
function buttons(){
 const approve=el('button','Approva e pubblica');approve.className='button';approve.type='submit';const reject=el('button','Rifiuta proposta');reject.type='button';reject.onclick=()=>decision('reject');form.append(approve,reject);
}
function select(item){
 selected=item;result.textContent='';form.replaceChildren();$('detail').hidden=false;$('title').textContent=item.kind==='ricetta'?'Ricetta: '+item.fields.piatto:'Detto: '+item.fields.detto;
 $('origin').textContent=[item.fields.comune,item.fields.provincia,item.fields.nome].filter(Boolean).join(' · ');
 if(item.status!=='pending'){form.append(el('p','Proposta già '+(item.status==='approved'?'approvata':'rifiutata')));return}
 if(item.kind==='detto'){
  control('Testo del detto','say',item.fields.detto,{required:true,long:true});
  if(item.fields.detto_originale)form.append(el('p','Variante del detto: '+item.fields.detto_originale));
  control('Significato','text',item.fields.significato,{required:true,long:true});
  control('Traduzione italiana','translate',item.fields.traduzione,{required:true,long:true});
 }else{
  form.append(el('p','Ingredienti ricevuti: '+item.fields.ingredienti),el('p','Preparazione ricevuta: '+item.fields.preparazione));
  control('Nome italiano del piatto','nome',item.fields.piatto,{required:true});
  control('Nome in dialetto','nome_dialetto',item.fields.piatto,{required:true});
  control('Categoria','tipo','primo',{values:['primo','secondo','dolce','antipasto','contorno','pane']});
  control('Difficoltà','difficolta','facile',{values:['facile','media','difficile']});
  control('Porzioni','porzioni','',{number:true,min:1,max:20,required:true});
  for(const [name,label] of [['minuti_preparazione','Preparazione (minuti)'],['minuti_cottura','Cottura (minuti)'],['minuti_riposo','Riposo (minuti)']])control(label,name,'0',{number:true,required:true});
  control('Presentazione','presentazione','',{long:true});
  ingredients(item.fields.ingredienti);
  control('Passaggi: uno per riga','passaggi',item.fields.preparazione,{long:true,required:true,rows:6});
  control('Allergeni verificati (uno per riga)','allergeni','',{long:true});
  control('Ho controllato gli allergeni','allergeniVerificati',false,{checkbox:true,required:true});
  control('Note di sicurezza (se necessarie)','sicurezza','',{long:true});
  if(item.hasPhoto){const link=el('a','Apri la foto originale nella console Firebase');link.href='https://console.firebase.google.com/project/dittu-content/firestore/databases/-default-/data/~2Fdittu_recipes~2F'+encodeURIComponent(item.sourceId);link.target='_blank';link.rel='noopener';form.append(el('p','La foto non viene pubblicata automaticamente.'),link);}
 }
 if(item.fields.nome)control('Mantieni il nome del contributore, con il consenso ricevuto','credit',false,{checkbox:true});
 buttons();$('detail').scrollIntoView({block:'start',behavior:'smooth'});
}
function readEdit(){
 const data=Object.fromEntries(new FormData(form));data.credit=data.credit==='on';
 if(selected.kind==='ricetta'){
  for(const k of ['porzioni','minuti_preparazione','minuti_cottura','minuti_riposo'])data[k]=Number(data[k]);
  data.ingredienti=[...form.querySelectorAll('.ingredient-row')].map(row=>{const nome=row.querySelector('.ingredient-name').value.trim(),q=row.querySelector('.ingredient-amount').value,unita=row.querySelector('.ingredient-unit').value.trim();if(!nome||!unita||(!q&&unita!=='q.b.'))throw Error('Controlla nome, quantità e unità di ogni ingrediente');return {nome,quantita:q===''?null:Number(q),unita};});
  for(const k of ['passaggi','allergeni'])data[k]=data[k].split('\n').map(s=>s.trim()).filter(Boolean);
  data.allergeniVerificati=data.allergeniVerificati==='on';
 }
 return data;
}
async function decision(action){
 if(!selected||!api)return;
 if(action==='approve'&&!form.reportValidity())return;
 if(!window.confirm(action==='approve'?'Hai verificato il contenuto? Questa azione lo pubblica.':'Rifiutare questa proposta?'))return;
 const controls=[...form.elements];controls.forEach(e=>e.disabled=true);result.textContent='Salvataggio…';
 try{
  // Read before disabling; FormData omits disabled inputs.
  controls.forEach(e=>e.disabled=false);
  const edited=action==='approve'?readEdit():{};
  controls.forEach(e=>e.disabled=true);
  const response=await api.review({id:selected.id,action,edited});result.textContent=response.data.status==='approved'?'Proposta approvata.':'Proposta rifiutata.';form.replaceChildren();await load();
 }catch(e){result.textContent=e.message||'Operazione non confermata.';controls.forEach(e=>e.disabled=false)}
}
form.onsubmit=e=>{e.preventDefault();decision('approve')};
async function load(id){
 if(!api)return;
 try{
  const response=await api.list(id?{id}:{});const items=response.data.items;
  $('inbox').hidden=false;$('items').replaceChildren();status.textContent='Area riservata';
  for(const item of items){const card=el('article');card.className='card';card.append(el('p',item.kind==='ricetta'?'RICETTA':'DETTO'),el('h3',item.fields.piatto||item.fields.detto),el('p',item.fields.comune+' ('+item.fields.provincia+')'));const b=el('button','Apri proposta');b.className='button';b.onclick=()=>select(item);card.append(b);$('items').append(card)}
  if(!items.length)$('items').append(el('p','Nessuna proposta trovata.'));
  if(id&&items.length===1)select(items[0]);
 }catch{ $('inbox').hidden=true;$('detail').hidden=true;form.replaceChildren();selected=null;status.textContent='Accesso non autorizzato o servizio non disponibile.'}
}
$('refresh').onclick=()=>load();
async function connect(){
 if(!config)return;
 try{
  const [{initializeApp},{initializeAppCheck,ReCaptchaV3Provider},{getFunctions,httpsCallable},{getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut}]=await Promise.all([import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-check.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')]);
  const app=initializeApp(config.firebase);initializeAppCheck(app,{provider:new ReCaptchaV3Provider(config.recaptchaSiteKey),isTokenAutoRefreshEnabled:true});
  const f=getFunctions(app,config.region);api={list:httpsCallable(f,'dittuModerationList'),review:httpsCallable(f,'dittuReviewCommunity')};auth=getAuth(app);
  $('login').disabled=false;$('login').onclick=async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider())}catch{status.textContent='Non riesco ad accedere. Riprova nel browser.'}};
  $('logout').onclick=()=>signOut(auth);
  onAuthStateChanged(auth,user=>{$('login').hidden=!!user;$('logout').hidden=!user;if(user)load(new URLSearchParams(location.search).get('id'));else{$('inbox').hidden=true;$('items').replaceChildren();$('detail').hidden=true;form.replaceChildren();status.textContent='Accedi per vedere le proposte.';selected=null;}});
 }catch{status.textContent='Servizio non disponibile.'}
}
connect();
