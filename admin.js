import {auth,db,doc,setDoc,updateDoc,deleteDoc,signInWithEmailAndPassword,signOut,onAuthStateChanged,settings,list,add,upload,removeFile,ytId,el,DEFAULTS} from "./firebase.js";
const $=s=>document.querySelector(s);
const say=(t,isErr=false)=>{
 const n=$("#status");
 n.textContent=t;
 n.dataset.kind=isErr?"err":"";
 if(t)n.scrollIntoView({block:"nearest"});
};
async function run(fn){say("Working…");try{await fn();await render();say("Saved ✓")}catch(e){console.error(e);say("Failed: "+(e.code?`${e.code} — `:"")+e.message,true)}}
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
function form(label,fields,fn){return el("form",{className:"admin-form",onsubmit:e=>{e.preventDefault();run(()=>fn(e.target.elements))}},...fields,el("button",{type:"submit",textContent:label}))}
const igUser=raw=>{
 if(!raw)return"";
 let s=String(raw).trim();
 const m=s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
 if(m)s=m[1];
 s=s.replace(/^@+/,"").split(/[/?#]/)[0];
 return/^[A-Za-z0-9._]{1,30}$/.test(s)?s:"";
};
const LABELS={year:"Year",title:"Title",text:"Story / memory",note:"Short Polaroid note (optional)",order:"Order (unlimited)",name:"Name",stream:"Stream",ig:"Instagram username (optional)"};
function row(col,x,keys){
 const inputs=keys.map(k=>k==="text"
  ?el("textarea",{value:x[k]??"",rows:4,ariaLabel:LABELS[k]||k,placeholder:LABELS[k]||k})
  :el("input",{value:x[k]??"",type:k==="order"?"number":"text",...(k==="order"?{step:"any"}:{}),ariaLabel:LABELS[k]||k,placeholder:LABELS[k]||k}));
 const controls=(col==="timeline"||col==="students")
  ?keys.map((k,n)=>el("label",{className:"small-label"},LABELS[k]||k,inputs[n]))
  :inputs;
 const replace=col==="timeline"?el("input",{type:"file",accept:"image/*",ariaLabel:"Replace photo"}):null;
 const btn=(t,fn,cls="")=>el("button",{type:"button",className:cls,textContent:t,onclick:()=>run(fn)});
 return el("div",{className:"admin-card"},
  x.url&&!!x.url&&col!=="videos"&&el("img",{src:x.url,width:140,alt:""}),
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
let last;const confirmed=id=>{const ok=last===id;last=id;return ok};
const panel=(title,count,f,items)=>el("details",{},
 el("summary",{},el("span",{textContent:title}),el("span",{className:"panel-count",textContent:count})),
 f,
 el("div",{className:"grid admin-grid"},...items)
);
const withTimeout=(p,ms,label)=>Promise.race([
 p,
 new Promise((_,rej)=>setTimeout(()=>rej(Error(`${label} timed out after ${Math.round(ms/1000)}s`)),ms))
]);
const errMsg=e=>e?.code?`${e.code} — ${e.message}`:(e?.message||"Unknown error");

async function render(){
 const openSet=new Set([...document.querySelectorAll("details[open] summary span:first-child")].map(s=>s.textContent));
 let done=0;
 const total=6;
 say(`Loading panels… (0/${total})`);
 const track=(label,fn)=>withTimeout(fn(),25000,label).then(res=>{done++;say(`Loading panels… (${done}/${total})`);return{ok:true,val:res}}).catch(err=>{done++;console.error(label,err);say(`Loading panels… (${done}/${total})`);return{ok:false,err}});
 const [sR,pR,vR,tR,mR,kR]=await Promise.all([
  track("settings",settings),
  track("photos",()=>list("photos")),
  track("videos",()=>list("videos")),
  track("timeline",()=>list("timeline")),
  track("messages",()=>list("messages")),
  track("students",()=>list("students"))
 ]);
 const s=sR.ok?sR.val:DEFAULTS;
 const p=pR.ok?pR.val:[];
 const v=vR.ok?vR.val:[];
 const t=tR.ok?tR.val:[];
 const m=mR.ok?mR.val:[];
 const k=kR.ok?kR.val:[];
 const failed=[["Settings",sR],["Photos",pR],["Videos",vR],["Timeline",tR],["Messages",mR],["Yearbook",kR]].filter(([,r])=>!r.ok);
 const errCard=r=>r.ok?[]:[el("p",{className:"admin-msg-preview",textContent:`Couldn't load: ${errMsg(r.err)}`})];
 const split=x=>x.split(",").map(c=>c.trim()).filter(Boolean);
 const nextOrder=t.length?Math.max(...t.map(x=>Number(x.order)||0))+1:1;
 $("#panels").replaceChildren(
  panel("Timeline (The Journey)",tR.ok?`${t.length}`:"!",form("Publish story →",[
   field("year","Year, e.g. 2025",{maxLength:10}),
   field("title","Story title, e.g. A Goodbye Worth Remembering",{required:true}),
   textarea("text","Write your full memory or story here (not a short caption)…",{required:true,maxLength:2000}),
   field("note","Optional short line on Polaroid bottom",{maxLength:120}),
   el("label",{className:"small-label"},"Order (unlimited — auto-set to next number)",field("order","e.g. 1, 2, 3, 4…",{type:"number",step:"any",value:nextOrder,required:true})),
   filePicker("photo","Upload photo",{accept:"image/*"})
  ],async f=>add("timeline",{...(f.photo.files[0]?await upload("photos",f.photo.files[0]):{}),year:f.year.value.trim(),title:f.title.value.trim(),text:f.text.value.trim(),note:f.note.value.trim(),order:Number(f.order.value)})),[...errCard(tR),...t.sort((a,b)=>a.order-b.order).map(x=>row("timeline",x,["year","title","text","note","order"]))]),
  panel("Photos (Media Vault)",pR.ok?`${p.length}`:"!",form("Upload photos →",[field("files","",{type:"file",accept:"image/*",multiple:true,required:true}),select("cat",s.cats),field("caption","Caption")],async f=>{
   for(const file of f.files.files) await add("photos",{...await upload("photos",file),cat:f.cat.value,caption:f.caption.value,approved:true})}),[...errCard(pR),...p.map(x=>row("photos",x,["caption","cat"]))]),
  panel("Videos",vR.ok?`${v.length}`:"!",form("Add video →",[field("title","Title",{required:true}),select("cat",s.vcats),field("link","YouTube link (optional)"),field("file","",{type:"file",accept:"video/mp4,video/*"})],async f=>{
   const file=f.file.files[0],yt=ytId(f.link.value),portrait=/\/shorts\//i.test(f.link.value);if(!yt&&!file)throw Error("Add a YouTube link or choose an MP4 video.");
   await add("videos",{title:f.title.value,cat:f.cat.value,...(yt?{yt,...(portrait?{portrait:true}:{})}:await upload("videos",file))})}),[...errCard(vR),...v.map(x=>row("videos",x,["title","cat"]))]),
  panel("Messages (The Wall)",mR.ok?`${m.length}`:"!",form("Add message →",[field("name","Name",{required:true}),select("stream",["Science","Arts"]),textarea("text","Message",{required:true,rows:3,maxLength:800})],f=>add("messages",{name:f.name.value,stream:f.stream.value,text:f.text.value,approved:true})),[...errCard(mR),...m.map(x=>row("messages",x,[]))]),
  panel("Yearbook",kR.ok?`${k.length}`:"!",form("Add student →",[field("name","Name",{required:true}),select("stream",["Science","Arts"]),field("ig","Instagram username or link (optional)",{maxLength:120}),filePicker("photo","Upload student photo",{accept:"image/*"})],async f=>{
   if(!f.photo.files[0])throw Error("Please upload a student photo.");
   const rawIg=f.ig.value.trim(),ig=igUser(rawIg);
   if(rawIg&&!ig)throw Error("Enter a valid Instagram username or profile link.");
   await add("students",{...await upload("photos",f.photo.files[0]),name:f.name.value.trim(),stream:f.stream.value,...(ig?{ig}:{})});
  }),[...errCard(kR),...k.map(x=>row("students",x,["name","stream","ig"]))]),
  panel("Website content",sR.ok?"Settings":"!",form("Save content →",[field("intro","Introduction",{value:s.intro}),field("cats","Photo categories (comma separated)",{value:s.cats.join(", ")}),field("vcats","Video categories (comma separated)",{value:s.vcats.join(", ")}),el("label",{className:"check-row"},el("input",{name:"nophoto",type:"checkbox"}),"Remove background photo"),filePicker("hero","Upload background photo",{accept:"image/*"})],async f=>{
   const heroUrl=f.hero.files[0]?(await upload("photos",f.hero.files[0])).url:f.nophoto.checked?"":s.heroUrl;
   await setDoc(doc(db,"settings","site"),{intro:f.intro.value,cats:split(f.cats.value),vcats:split(f.vcats.value),heroUrl})}),errCard(sR))
 );
 document.querySelectorAll("details").forEach(d=>d.open=openSet.has(d.firstChild.firstChild.textContent));
 if(failed.length){
  say(`Couldn't load ${failed.map(([n])=>n).join(", ")}: ${errMsg(failed[0][1].err)}`,true);
  const retry=el("button",{type:"button",className:"btn-muted",textContent:"↻ Retry loading",onclick:()=>render()});
  $("#panels").prepend(retry);
 }else{
  say("");
 }
}
$("#login").onsubmit=e=>{e.preventDefault();say("Logging in…");signInWithEmailAndPassword(auth,e.target.email.value,e.target.pass.value).catch(err=>say(`Login failed: ${errMsg(err)}`,true))};
$("#out").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{
 $("#login").hidden=!!u;
 $("#dash").hidden=!u;
 if(u){
  try{await render()}catch(e){console.error(e);say(`Couldn't load: ${errMsg(e)}`,true)}
 }else{
  say("");
 }
});
