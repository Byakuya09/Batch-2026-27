import {auth,db,doc,setDoc,updateDoc,deleteDoc,signInWithEmailAndPassword,signOut,onAuthStateChanged,settings,list,add,upload,removeFile,ytId,el} from "./firebase.js";
const $=s=>document.querySelector(s), say=t=>{$("#status").textContent=t;$("#status").scrollIntoView({block:"nearest"})};
async function run(fn){say("Working…");try{await fn();await render();say("Saved.")}catch(e){console.error(e);say("Failed: "+e.message)}}
const field=(name,ph,o={})=>el("input",{name,placeholder:ph,...o});
const select=(name,opts)=>el("select",{name},...opts.map(o=>el("option",{textContent:o})));
function form(label,fields,fn){return el("form",{onsubmit:e=>{e.preventDefault();run(()=>fn(e.target.elements))}},...fields,el("button",{textContent:label}))}
function row(col,x,keys){
 const inputs=keys.map(k=>el("input",{value:x[k]??"",ariaLabel:k}));
 const btn=(t,fn)=>el("button",{type:"button",textContent:t,onclick:()=>run(fn)});
 return el("div",{className:"note"},x.url&&!!x.url&&col!=="videos"&&el("img",{src:x.url,width:120}),
  x.text&&x.name&&el("p",{textContent:`${x.name}, ${x.stream}: ${x.text}`}),...inputs,
  keys.length>0&&btn("Save",()=>updateDoc(doc(db,col,x.id),Object.fromEntries(keys.map((k,n)=>[k,k==="order"?Number(inputs[n].value):inputs[n].value])))),
  "approved" in x&&btn(x.approved?"Hide":"Approve",()=>updateDoc(doc(db,col,x.id),{approved:!x.approved})),
  btn(x.approved===false?"Reject and delete":"Delete",async()=>{if(!confirmed(x.id))throw Error("Tap delete again to confirm.");await deleteDoc(doc(db,col,x.id));await removeFile(x.path)}));
}
let last;const confirmed=id=>{const ok=last===id;last=id;return ok};
const panel=(title,f,items)=>el("details",{},el("summary",{textContent:title}),f,el("div",{className:"grid"},...items));
async function render(){
 const openSet=new Set([...document.querySelectorAll("details[open] summary")].map(s=>s.textContent));
 const [s,p,v,t,m,k]=await Promise.all([settings(),list("photos"),list("videos"),list("timeline"),list("messages"),list("students")]);
 const split=x=>x.split(",").map(c=>c.trim()).filter(Boolean);
 $("#panels").replaceChildren(
  panel("Photos",form("Upload photos",[field("files","",{type:"file",accept:"image/*",multiple:true,required:true}),select("cat",s.cats),field("caption","Caption")],async f=>{
   for(const file of f.files.files) await add("photos",{...await upload("photos",file),cat:f.cat.value,caption:f.caption.value,approved:true})}),p.map(x=>row("photos",x,["caption","cat"]))),
  panel("Videos",form("Add video",[field("title","Title",{required:true}),select("cat",s.vcats),field("link","YouTube link (optional)"),field("file","",{type:"file",accept:"video/mp4,video/*"})],async f=>{
   const file=f.file.files[0],yt=ytId(f.link.value);if(!yt&&!file)throw Error("Add a YouTube link or choose an MP4 video.");
   await add("videos",{title:f.title.value,cat:f.cat.value,...(yt?{yt}:await upload("videos",file))})}),v.map(x=>row("videos",x,["title","cat"]))),
  panel("Timeline",form("Add event",[field("title","Title, e.g. First day",{required:true}),field("text","The memory",{required:true}),field("order","Order (1, 2, 3)",{type:"number",required:true}),field("photo","",{type:"file",accept:"image/*"})],async f=>add("timeline",{...(f.photo.files[0]?await upload("photos",f.photo.files[0]):{}),title:f.title.value,text:f.text.value,order:Number(f.order.value)})),t.map(x=>row("timeline",x,["title","text","order"]))),
  panel("Messages",form("Add message",[field("name","Name",{required:true}),select("stream",["Science","Arts"]),field("text","Message",{required:true,maxLength:800})],f=>add("messages",{name:f.name.value,stream:f.stream.value,text:f.text.value,approved:true})),m.map(x=>row("messages",x,[]))),
  panel("Yearbook",form("Add student",[field("name","Name",{required:true}),select("stream",["Science","Arts"]),field("photo","",{type:"file",accept:"image/*",required:true})],async f=>add("students",{...await upload("photos",f.photo.files[0]),name:f.name.value,stream:f.stream.value})),k.map(x=>row("students",x,["name","stream"]))),
  panel("Website content",form("Save content",[field("intro","Introduction",{value:s.intro}),field("cats","Photo categories",{value:s.cats.join(", ")}),field("vcats","Video categories",{value:s.vcats.join(", ")}),el("label",{},el("input",{name:"nophoto",type:"checkbox",style:"width:auto"})," Remove background photo"),el("label",{textContent:"Upload background photo"},field("hero","",{type:"file",accept:"image/*"}))],async f=>{
   const heroUrl=f.hero.files[0]?(await upload("photos",f.hero.files[0])).url:f.nophoto.checked?"":s.heroUrl;
   await setDoc(doc(db,"settings","site"),{intro:f.intro.value,cats:split(f.cats.value),vcats:split(f.vcats.value),heroUrl})}),[]));
 document.querySelectorAll("details").forEach(d=>d.open=openSet.has(d.firstChild.textContent));
}
$("#login").onsubmit=e=>{e.preventDefault();say("Logging in…");signInWithEmailAndPassword(auth,e.target.email.value,e.target.pass.value).catch(()=>say("Wrong email or password."))};
$("#out").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{$("#login").hidden=!!u;$("#dash").hidden=!u;say("");if(u)try{await render()}catch(e){console.error(e);say("Couldn't load. Check that this account is listed in admins.")}});
