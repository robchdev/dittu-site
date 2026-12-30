import {config} from './community-config.js';
const $=id=>document.getElementById(id);
const form=$('proposal'),town=$('town'),search=$('town-search'),feedback=$('feedback'),button=$('submit');
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('it');
let towns=[], send=null, requestId=null, lastPayload=null;
function refreshTowns(){
 const previous=town.value, q=normalize(search.value.trim());
 town.replaceChildren(new Option('Seleziona il comune',''));
 for(const t of towns.filter(t=>normalize(t.nome_comune+' '+t.sigla_provincia).includes(q))){
   town.add(new Option(t.nome_comune+' ('+t.sigla_provincia+')',t.codice_istat));
 }
 if([...town.options].some(o=>o.value===previous))town.value=previous;
}
fetch('./community-towns.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{towns=rows;refreshTowns()}).catch(()=>{town.replaceChildren(new Option('Elenco non disponibile',''));feedback.textContent='Non riesco a caricare i comuni. Riprova.'});
search.addEventListener('input',refreshTowns);
function updateKind(){
 const recipe=form.elements.kind.value==='ricetta';
 for(const [id,show] of [['saying-fields',!recipe],['recipe-fields',recipe]]){
  $(id).hidden=!show;
  $(id).querySelectorAll('input, textarea').forEach(e=>e.disabled=!show);
 }
}
form.addEventListener('change',updateKind);updateKind();
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!send||!form.reportValidity())return;
 const data=Object.fromEntries(new FormData(form));data.consenso=data.consenso==='on';
 const serialized=JSON.stringify(data);
 if(serialized!==lastPayload){requestId=crypto.randomUUID();lastPayload=serialized}
 button.disabled=true;feedback.textContent='Invio in corso…';
 try{await send({...data,id:requestId});feedback.textContent='Ricevuto, grazie! La proposta sarà controllata prima di essere pubblicata.';form.reset();search.value='';refreshTowns();updateKind();requestId=lastPayload=null;}
 catch{feedback.textContent='Invio non confermato. I campi sono rimasti compilati: puoi riprovare.'}
 finally{button.disabled=false}
});
function render(rows){
 const container=$('catalog');container.replaceChildren();
 for(const item of rows){
   const article=document.createElement('article');article.className='card';
   const kind=document.createElement('p');kind.className='eyebrow';kind.textContent=item.tipo==='ricetta'?'Ricetta':'Detto';
   const title=document.createElement('h3');title.textContent=item.titolo;
   const body=document.createElement('p');body.textContent=item.testo;
   const origin=document.createElement('p');origin.className='hint';origin.textContent=[item.paese,item.autore].filter(Boolean).join(' · ');
   const share=document.createElement('button');share.type='button';share.textContent='Condividi';
   share.onclick=async()=>{const text=[item.titolo,item.testo,item.paese,'Dittu',location.href].filter(Boolean).join('\n');try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);share.textContent='Copiato'}}catch{}};
   article.append(kind,title,body,origin,share);container.append(article);
 }
 $('catalog-status').textContent=rows.length?'Ultimi contributi approvati':'Ancora nessun contributo pubblicato.';
}
async function connect(){
 if(!config)return;
 try{
  const [{initializeApp},{initializeAppCheck,ReCaptchaV3Provider},{getFunctions,httpsCallable}]=await Promise.all([
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-check.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js')]);
  const app=initializeApp(config.firebase);
  initializeAppCheck(app,{provider:new ReCaptchaV3Provider(config.recaptchaSiteKey),isTokenAutoRefreshEnabled:true});
  const functions=getFunctions(app,config.region);
  send=httpsCallable(functions,'dittuSubmitCommunity');
  const read=httpsCallable(functions,'dittuListCommunity');
  const result=await read({});render(result.data.items);
  button.disabled=false;feedback.textContent='';
 }catch{send=null;button.disabled=true;feedback.textContent='Il servizio non è disponibile. Riprova più tardi.'}
}
connect();
