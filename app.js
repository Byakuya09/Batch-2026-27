import {settings,list,add,upload,removeFile,ytId,el} from "./firebase.js";
const $=s=>document.querySelector(s);
const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&(e.target.classList.add("show"),io.unobserve(e.target))));
document.querySelectorAll("h2,form").forEach(n=>{n.classList.add("fade");io.observe(n)});
const fail=id=>e=>{console.error(e);$(id).textContent="Couldn't load this section. Check your connection and refresh."};
function fill(id,items,empty){$(id).replaceChildren(...(items.length?items:[el("p",{textContent:empty})]))}
function chips(id,cats,draw){
 const all=["All",...cats];
 const pick=c=>{[...$(id).children].forEach(b=>b.classList.toggle("on",b.textContent===c));draw(c)};
 $(id).replaceChildren(...all.map(c=>el("button",{textContent:c,onclick:()=>pick(c)})));pick("All");
}
let shown=[],i=0;
const box=$("#box"),open=n=>{i=(n+shown.length)%shown.length;box.querySelector("img").src=shown[i].url;box.querySelector("img").alt=box.querySelector("p").textContent=shown[i].caption;box.open||box.showModal()};
$("#prev").onclick=()=>open(i-1);$("#next").onclick=()=>open(i+1);$("#close").onclick=()=>box.close();
box.onkeydown=e=>{if(e.key==="ArrowLeft")open(i-1);if(e.key==="ArrowRight")open(i+1)};

settings().catch(e=>(console.error(e),import("./firebase.js").then(m=>m.DEFAULTS))).then(s=>{
 $("#intro").textContent=s.intro;if(s.heroUrl)$("#heroImg").src=s.heroUrl;
 $("#pf").cat.replaceChildren(...s.cats.map(c=>el("option",{textContent:c})));
 list("photos",true).then(p=>chips("#cats",s.cats,c=>{
  shown=p.filter(x=>c==="All"||x.cat===c);
  fill("#photos",shown.map((x,n)=>el("figure",{},el("img",{src:x.url,alt:x.caption,loading:"lazy",tabIndex:0,onclick:()=>open(n),onkeydown:e=>e.key==="Enter"&&open(n)}),el("figcaption",{textContent:x.caption}))),"No photos here yet. Add the first one below.");
 })).catch(fail("#photos"));
 list("videos").then(v=>chips("#vcats",s.vcats,c=>fill("#vids",v.filter(x=>c==="All"||x.cat===c).map(x=>el("div",{},
  x.yt?el("iframe",{src:"https://www.youtube-nocookie.com/embed/"+x.yt,title:x.title,loading:"lazy",allowFullscreen:true}):el("video",{src:x.url,controls:true,preload:"metadata"}),el("p",{textContent:x.title}))),"No videos yet."))).catch(fail("#vids"));
});
list("timeline").then(t=>fill("#line",t.sort((a,b)=>a.order-b.order).map(x=>el("article",{},el("h3",{textContent:x.title}),el("p",{textContent:x.text}))),"Our story is being written.")).catch(fail("#line"));
list("messages",true).then(m=>fill("#msgs",m.map(x=>el("blockquote",{className:"note"},el("p",{textContent:x.text}),el("p",{},el("b",{textContent:`${x.name}, ${x.stream}`})))),"No messages yet. Write the first one.")).catch(fail("#msgs"));

function send(form,fn){$(form).onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector("button"),s=f.querySelector("[role=status]");b.disabled=true;s.textContent="Compressing & sending…";
 try{await fn(f);f.reset();s.textContent="Sent. It will appear once an admin approves it."}catch(x){console.error(x);s.textContent="Not sent. "+x.message}b.disabled=false}}
send("#pf",async f=>{const file=await upload("photos",f.file.files[0]);try{await add("photos",{...file,cat:f.cat.value,caption:f.caption.value,approved:false})}catch(e){await removeFile(file.path).catch(()=>{});throw e}});
send("#mf",f=>add("messages",{name:f.elements.name.value,stream:f.stream.value,text:f.text.value,approved:false}));
