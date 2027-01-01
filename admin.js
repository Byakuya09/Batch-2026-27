import {auth,db,doc,setDoc,updateDoc,deleteDoc,signInWithEmailAndPassword,signOut,onAuthStateChanged,settings,list,add,upload,uploadImageBlob,removeFile,ytId,parseVideoLink,el,DEFAULTS,cdnImg} from "./firebase.js";
const $=s=>document.querySelector(s);
const say=(t,isErr=false)=>{
 const n=$("#status");
 n.textContent=t;
 n.dataset.kind=isErr?"err":"";
 if(t)n.scrollIntoView({block:"nearest"});
};
const errMsg=e=>e?.code?`${e.code} — ${e.message}`:(e?.message||"Unknown error");
const withTimeout=(p,ms,label)=>Promise.race([
 p,
 new Promise((_,rej)=>setTimeout(()=>rej(Error(`${label} timed out after ${Math.round(ms/1000)}s`)),ms))
]);

const field=(name,ph,o={})=>el("input",{name,placeholder:ph,...o});
const textarea=(name,ph,o={})=>el("textarea",{name,placeholder:ph,rows:5,...o});
const select=(name,opts)=>el("select",{name},...opts.map(o=>el("option",{textContent:o})));
const filePicker=(name,label,o={})=>{
 const info=el("span",{className:"upload-name",textContent:"No file chosen"});
 const thumb=el("img",{className:"upload-thumb",alt:"Selected photo preview",hidden:true});
 const {required,...rest}=o;
 const input=el("input",{name,type:"file",hidden:true,...rest,onchange:e=>{
  const file=e.target.files[0];
  info.textContent=file?file.name:"No file chosen";
  if(thumb.dataset.url)URL.revokeObjectURL(thumb.dataset.url);
  if(file&&file.type.startsWith("image/")){
   const u=URL.createObjectURL(file);
   thumb.src=u;thumb.dataset.url=u;thumb.hidden=false;
  }else{thumb.hidden=true;thumb.removeAttribute("src");delete thumb.dataset.url}
 }});
 return el("div",{className:"upload-wrap"},
  el("div",{className:"upload-row"},el("label",{className:"btn upload-btn"},label,input),info),
  thumb
 );
};
function form(label,fields,fn,after){
 return el("form",{className:"admin-form",onsubmit:async e=>{
  e.preventDefault();
  const f=e.target,b=f.querySelector("button[type=submit]");
  if(b)b.disabled=true;
  say("Working…");
  try{
   await fn(f.elements);
   f.reset();
   f.querySelectorAll(".upload-name").forEach(s=>s.textContent="No file chosen");
   f.querySelectorAll(".upload-thumb").forEach(img=>{if(img.dataset.url)URL.revokeObjectURL(img.dataset.url);img.hidden=true;img.removeAttribute("src");delete img.dataset.url});
   if(after)await after();
   say("Saved ✓");
  }catch(err){
   console.error(err);
   say("Failed: "+errMsg(err),true);
  }
  if(b)b.disabled=false;
 }},...fields,el("button",{type:"submit",textContent:label}));
}

const igUser=raw=>{
 if(!raw)return"";
 let s=String(raw).trim();
 const m=s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
 if(m)s=m[1];
 s=s.replace(/^@+/,"").split(/[/?#]/)[0];
 return/^[A-Za-z0-9._]{1,30}$/.test(s)?s:"";
};
const dataUrlToBlob=dataUrl=>{
 const [head,b64]=dataUrl.split(",");
 const mime=head.match(/data:([^;]+)/)?.[1]||"image/jpeg";
 const bin=atob(b64),arr=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
 return new Blob([arr],{type:mime});
};

let last;const confirmed=id=>{const ok=last===id;last=id;return ok};
const LABELS={year:"Year",title:"Title",text:"Story / memory",note:"Short Polaroid note (optional)",order:"Order (unlimited)",name:"Name",stream:"Stream",ig:"Instagram username (optional)"};

function row(col,x,keys,reload){
 const inputs=keys.map(k=>k==="text"
  ?el("textarea",{value:x[k]??"",rows:4,ariaLabel:LABELS[k]||k,placeholder:LABELS[k]||k})
  :el("input",{value:x[k]??"",type:k==="order"?"number":"text",...(k==="order"?{step:"any"}:{}),ariaLabel:LABELS[k]||k,placeholder:LABELS[k]||k}));
 const controls=(col==="timeline"||col==="students")
  ?keys.map((k,n)=>el("label",{className:"small-label"},LABELS[k]||k,inputs[n]))
  :inputs;
 const replace=col==="timeline"?el("input",{type:"file",accept:"image/*",ariaLabel:"Replace photo"}):null;
 const runBtn=async fn=>{say("Working…");try{await fn();await reload();say("Saved ✓")}catch(e){console.error(e);say("Failed: "+errMsg(e),true)}};
 const btn=(t,fn,cls="")=>el("button",{type:"button",className:cls,textContent:t,onclick:()=>runBtn(fn)});
 return el("div",{className:"admin-card"},
  x.url&&!!x.url&&col!=="videos"&&el("img",{src:cdnImg(x.url,320),width:140,loading:"lazy",alt:""}),
  x.text&&x.name&&el("p",{className:"admin-msg-preview",textContent:`${x.name} (${x.stream}): ${x.text}`}),
  ...controls,
  replace&&el("label",{className:"small-label"},"Replace photo (optional)",replace),
  el("div",{className:"admin-card-actions"},
   keys.length>0&&btn("Save",async()=>{
    const patch=Object.fromEntries(keys.map((k,n)=>{
     const raw=inputs[n].value;
     if(k==="order")return[k,Number(raw)];
     if(k==="ig"){
      const clean=igUser(raw);
      if(raw.trim()&&!clean)throw Error("Enter a valid Instagram username or profile link.");
      return[k,clean];
     }
     return[k,raw.trim()];
    }));
    if(replace?.files[0])Object.assign(patch,await upload("photos",replace.files[0]));
    await updateDoc(doc(db,col,x.id),patch);
   }),
   "approved" in x&&btn(x.approved?"Hide":"Approve",()=>updateDoc(doc(db,col,x.id),{approved:!x.approved}),"btn-muted"),
   btn(x.approved===false?"Reject & delete":"Delete",async()=>{if(!confirmed(x.id))throw Error("Tap delete again to confirm.");await deleteDoc(doc(db,col,x.id));await removeFile(x.path)},"btn-danger")
  )
 );
}

async function migrateInlinePhotos(btn){
 if(!confirmed("migrate-inline"))return say("Tap again to move all old inline photos to Cloudinary.");
 btn.disabled=true;
 let moved=0,total=0;
 try{
  say("Scanning existing photos…");
  const [s,p,t,k]=await Promise.all([settings(),list("photos"),list("timeline"),list("students")]);
  const jobs=[];
  if(s.heroUrl?.startsWith("data:image"))jobs.push({type:"hero",url:s.heroUrl});
  for(const x of t)if(x.url?.startsWith("data:image"))jobs.push({col:"timeline",id:x.id,url:x.url,label:x.title||"story"});
  for(const x of k)if(x.url?.startsWith("data:image"))jobs.push({col:"students",id:x.id,url:x.url,label:x.name||"student"});
  for(const x of p)if(x.url?.startsWith("data:image"))jobs.push({col:"photos",id:x.id,url:x.url,label:x.caption||"photo"});
  total=jobs.length;
  if(!total){say("All photos are already on Cloudinary ✓");btn.disabled=false;return}
  for(const job of jobs){
   say(`Moving photo ${moved+1}/${total} to Cloudinary…`);
   const blob=dataUrlToBlob(job.url);
   const {url,path}=await uploadImageBlob(blob,"migrated.jpg");
   if(job.type==="hero"){
    await updateDoc(doc(db,"settings","site"),{heroUrl:url});
   }else{
    await updateDoc(doc(db,job.col,job.id),{url,path});
   }
   moved++;
  }
  say(`Done! Moved ${moved} photos to Cloudinary — site is now super fast ✓`);
  await init();
 }catch(e){
  console.error(e);
  say(`Moved ${moved}/${total}. Stopped: ${errMsg(e)}`,true);
 }
 btn.disabled=false;
}

function makeLazyPanel(title,buildForm,loader){
 const badge=el("span",{className:"panel-count",textContent:"Tap to load"});
 const body=el("div",{className:"admin-panel-body"});
 const itemsGrid=el("div",{className:"grid admin-grid"});
 let loaded=false,busy=false;
 const reload=async()=>{
  if(busy)return;
  busy=true;
  badge.textContent="Loading…";
  try{
   const {count,nodes}=await loader(reload);
   badge.textContent=count;
   itemsGrid.replaceChildren(...nodes);
   loaded=true;
  }catch(e){
   console.error(title,e);
   badge.textContent="!";
   itemsGrid.replaceChildren(
    el("p",{className:"admin-msg-preview",textContent:`Couldn't load: ${errMsg(e)}`}),
    el("button",{type:"button",className:"btn-muted",textContent:"↻ Retry",onclick:reload})
   );
  }
  busy=false;
 };
 const d=el("details",{},
  el("summary",{},el("span",{textContent:title}),badge),
  body
 );
 const f=buildForm(reload);
 body.append(f,itemsGrid);
 d.ontoggle=()=>{if(d.open&&!loaded)reload()};
 return d;
}

async function init(){
 say("Loading settings…");
 let s=DEFAULTS;
 try{
  s=await withTimeout(settings(),20000,"settings");
  say("");
 }catch(e){
  console.error(e);
  say(`Using defaults (${errMsg(e)})`,true);
 }
 const split=x=>x.split(",").map(c=>c.trim()).filter(Boolean);
 const migrateBtn=el("button",{type:"button",className:"btn",textContent:"⚡ Move old photos to Cloudinary",onclick:()=>migrateInlinePhotos(migrateBtn)});

 $("#panels").replaceChildren(
  makeLazyPanel("Timeline (The Journey)",reload=>{
   const orderInput=field("order","e.g. 1, 2, 3, 4…",{type:"number",step:"any",value:1,required:true});
   const f=form("Publish story →",[
    field("year","Year, e.g. 2025",{maxLength:10}),
    field("title","Story title, e.g. A Goodbye Worth Remembering",{required:true}),
    textarea("text","Write your full memory or story here (not a short caption)…",{required:true,maxLength:2000}),
    field("note","Optional short line on Polaroid bottom",{maxLength:120}),
    el("label",{className:"small-label"},"Order (unlimited)",orderInput),
    filePicker("photo","Upload photo",{accept:"image/*"})
   ],async els=>add("timeline",{...(els.photo.files[0]?await upload("photos",els.photo.files[0]):{}),year:els.year.value.trim(),title:els.title.value.trim(),text:els.text.value.trim(),note:els.note.value.trim(),order:Number(els.order.value)}),reload);
   f._orderInput=orderInput;
   return f;
  },async reload=>{
   const t=await withTimeout(list("timeline"),25000,"timeline");
   const next=t.length?Math.max(...t.map(x=>Number(x.order)||0))+1:1;
   const oi=document.querySelector('input[name="order"]');if(oi)oi.value=next;
   return{count:`${t.length}`,nodes:t.sort((a,b)=>a.order-b.order).map(x=>row("timeline",x,["year","title","text","note","order"],reload))};
  }),

  makeLazyPanel("Photos (Media Vault)",reload=>form("Upload photos →",[
   field("files","",{type:"file",accept:"image/*",multiple:true,required:true}),
   select("cat",s.cats),
   field("caption","Caption")
  ],async els=>{
   const files=[...els.files.files];
   for(let i=0;i<files.length;i++){
    say(`Uploading photo ${i+1}/${files.length} to Cloudinary…`);
    await add("photos",{...await upload("photos",files[i]),cat:els.cat.value,caption:els.caption.value,approved:true});
   }
  },reload),async reload=>{
   const p=await withTimeout(list("photos"),30000,"photos");
   return{count:`${p.length}`,nodes:p.map(x=>row("photos",x,["caption","cat"],reload))};
  }),

  makeLazyPanel("Videos",reload=>form("Add video →",[
   field("title","Title",{required:true}),
   select("cat",s.vcats),
   el("p",{className:"upload-name",textContent:"Zero-logo: paste an Internet Archive direct .mp4 link (archive.org/download/…/video.mp4). Backup: Google Drive link (set sharing to Anyone with the link — Viewer)."}),
   field("link","Archive.org (.mp4 or details) / Google Drive link"),
   el("label",{className:"check-row"},el("input",{name:"portrait",type:"checkbox"}),"Portrait / vertical video (9:16)"),
   el("label",{className:"small-label"},"Optional tiny clip (< 20 MB, uses Cloudinary bandwidth)",field("file","",{type:"file",accept:"video/mp4,video/*"}))
  ],async els=>{
   const rawLink=els.link.value.trim(),file=els.file.files[0];
   const parsed=rawLink?parseVideoLink(rawLink):null;
   if(rawLink&&!parsed)throw Error("Paste a valid Internet Archive (.mp4 or /details/), Google Drive, YouTube, Vimeo, or direct HTTPS MP4 link.");
   if(!parsed&&!file)throw Error("Paste a video link or choose a tiny MP4 clip.");
   const isPortrait=els.portrait.checked||Boolean(parsed?.portrait);
   const media=parsed?{...parsed,...(isPortrait?{portrait:true}:{})}:{...await upload("videos",file),...(isPortrait?{portrait:true}:{})};
   await add("videos",{title:els.title.value.trim(),cat:els.cat.value,...media});
  },reload),async reload=>{
   const v=await withTimeout(list("videos"),20000,"videos");
   return{count:`${v.length}`,nodes:v.map(x=>row("videos",x,["title","cat"],reload))};
  }),

  makeLazyPanel("Messages (The Wall)",reload=>form("Add message →",[
   field("name","Name",{required:true}),
   select("stream",["Science","Arts"]),
   textarea("text","Message",{required:true,rows:3,maxLength:800})
  ],els=>add("messages",{name:els.name.value,stream:els.stream.value,text:els.text.value,approved:true}),reload),async reload=>{
   const m=await withTimeout(list("messages"),20000,"messages");
   return{count:`${m.length}`,nodes:m.map(x=>row("messages",x,[],reload))};
  }),

  makeLazyPanel("Yearbook",reload=>form("Add student →",[
   field("name","Name",{required:true}),
   select("stream",["Science","Arts"]),
   field("ig","Instagram username or link (optional)",{maxLength:120}),
   filePicker("photo","Upload student photo",{accept:"image/*"})
  ],async els=>{
   if(!els.photo.files[0])throw Error("Please upload a student photo.");
   const rawIg=els.ig.value.trim(),ig=igUser(rawIg);
   if(rawIg&&!ig)throw Error("Enter a valid Instagram username or profile link.");
   await add("students",{...await upload("photos",els.photo.files[0]),name:els.name.value.trim(),stream:els.stream.value,...(ig?{ig}:{})});
  },reload),async reload=>{
   const k=await withTimeout(list("students"),30000,"students");
   return{count:`${k.length}`,nodes:k.map(x=>row("students",x,["name","stream","ig"],reload))};
  }),

  el("details",{},
   el("summary",{},el("span",{textContent:"Website content & Speed"}),el("span",{className:"panel-count",textContent:"Settings"})),
   el("div",{className:"admin-card",style:"margin-bottom:16px"},
    el("p",{className:"admin-msg-preview",textContent:"Move existing inline photos out of Firestore into Cloudinary so your website loads in under 1 second. Safe to tap — already-moved photos are skipped."}),
    migrateBtn
   ),
   form("Save content →",[
    field("intro","Introduction",{value:s.intro}),
    field("cats","Photo categories (comma separated)",{value:s.cats.join(", ")}),
    field("vcats","Video categories (comma separated)",{value:s.vcats.join(", ")}),
    el("label",{className:"check-row"},el("input",{name:"nophoto",type:"checkbox"}),"Remove background photo"),
    filePicker("hero","Upload background photo",{accept:"image/*"})
   ],async els=>{
    const heroUrl=els.hero.files[0]?(await upload("photos",els.hero.files[0])).url:els.nophoto.checked?"":s.heroUrl;
    await setDoc(doc(db,"settings","site"),{intro:els.intro.value,cats:split(els.cats.value),vcats:split(els.vcats.value),heroUrl});
   },init)
  )
 );
}

$("#login").onsubmit=e=>{e.preventDefault();say("Logging in…");signInWithEmailAndPassword(auth,e.target.email.value,e.target.pass.value).catch(err=>say(`Login failed: ${errMsg(err)}`,true))};
$("#out").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{
 $("#login").hidden=!!u;
 $("#dash").hidden=!u;
 if(u){
  try{await init()}catch(e){console.error(e);say(`Couldn't load: ${errMsg(e)}`,true)}
 }else{
  say("");
 }
});
