import {settings,list,add,upload,removeFile,ytId,el,cdnImg} from "./firebase.js";
const $=s=>document.querySelector(s);
const io=new IntersectionObserver(es=>es.forEach(e=>{
 if(e.isIntersecting){e.target.classList.add("show");io.unobserve(e.target)}
}),{threshold:0.01,rootMargin:"0px 0px 60px 0px"});
const reveal=n=>{n.classList.add("fade");io.observe(n)};
document.querySelectorAll(".sec-head,form").forEach(reveal);
const fail=id=>e=>{console.error(e);$(id).textContent="Couldn't load this section. Check your connection and refresh."};
function fill(id,items,empty){$(id).replaceChildren(...(items.length?items:[el("p",{className:"empty-state",textContent:empty})]))}
function chips(id,cats,draw){
 const all=["All",...cats];
 const pick=c=>{[...$(id).children].forEach(b=>b.classList.toggle("on",b.textContent===c));draw(c)};
 $(id).replaceChildren(...all.map(c=>el("button",{type:"button",textContent:c,onclick:()=>pick(c)})));pick("All");
}
const videoPoster=u=>u&&u.includes("res.cloudinary.com")&&u.includes("/video/upload/")?u.replace("/video/upload/","/video/upload/so_1,f_jpg/").replace(/\.\w+(\?.*)?$/,".jpg"):undefined;
const igUser=raw=>{
 if(!raw)return"";
 let s=String(raw).trim();
 const m=s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
 if(m)s=m[1];
 s=s.replace(/^@+/,"").split(/[/?#]/)[0];
 return/^[A-Za-z0-9._]{1,30}$/.test(s)?s:"";
};

let shown=[],i=0;
const box=$("#box"),open=n=>{
 if(!shown.length)return;
 i=(n+shown.length)%shown.length;
 const img=box.querySelector("img"),cap=box.querySelector("p");
 img.src=cdnImg(shown[i].url,1600);
 img.alt=shown[i].caption||`Photo ${i+1}`;
 cap.textContent=shown[i].caption?`${shown[i].caption}  (${i+1}/${shown.length})`:`${i+1} / ${shown.length}`;
 box.open||box.showModal();
};
$("#prev").onclick=()=>open(i-1);
$("#next").onclick=()=>open(i+1);
$("#close").onclick=()=>box.close();
box.onclick=e=>{if(e.target===box)box.close()};
box.onkeydown=e=>{if(e.key==="ArrowLeft")open(i-1);if(e.key==="ArrowRight")open(i+1)};

settings().catch(e=>(console.error(e),import("./firebase.js").then(m=>m.DEFAULTS))).then(s=>{
 $("#intro").textContent=s.intro;
 if(s.heroUrl)$("#heroImg").src=cdnImg(s.heroUrl,1600);
 list("photos",true).then(p=>chips("#cats",s.cats,c=>{
  shown=p.filter(x=>c==="All"||x.cat===c);
  fill("#photos",shown.map((x,n)=>el("figure",{className:"vault-card"},
   el("img",{src:cdnImg(x.url,800),alt:x.caption||"Batch photo",loading:"lazy",tabIndex:0,onclick:()=>open(n),onkeydown:e=>e.key==="Enter"&&open(n)}),
   x.caption&&el("figcaption",{textContent:x.caption})
  )),"No photos here yet.");
 })).catch(fail("#photos"));
 list("videos").then(v=>chips("#vcats",s.vcats,c=>fill("#vids",v.filter(x=>c==="All"||x.cat===c).map(x=>{
  let safeEmbed=typeof x.embed==="string"&&/^https:\/\/(player\.vimeo\.com\/video\/\d|drive\.google\.com\/file\/d\/|archive\.org\/embed\/)/.test(x.embed)?x.embed:"";
  if(safeEmbed.startsWith("https://player.vimeo.com/video/")&&!/[?&]title=0\b/.test(safeEmbed)){
   safeEmbed+=(safeEmbed.includes("?")?"&":"?")+"title=0&byline=0&portrait=0&dnt=1";
  }
  const embedSrc=x.yt?"https://www.youtube-nocookie.com/embed/"+x.yt:safeEmbed;
  const poster=!embedSrc?videoPoster(x.url):undefined;
  const card=el("div",{className:`video-card${x.portrait?" is-portrait":""}`},
   embedSrc?el("iframe",{src:embedSrc,title:x.title,loading:"lazy",allow:"autoplay; fullscreen; picture-in-picture",allowFullscreen:true}):el("video",{src:x.url,controls:true,playsInline:true,preload:"metadata",...(poster?{poster}:{}),onloadedmetadata:e=>{if(e.target.videoHeight>e.target.videoWidth)card.classList.add("is-portrait")}}),
   el("div",{className:"video-meta"},el("p",{textContent:x.title}),el("span",{className:"vid-tag",textContent:x.cat||"Clip"}))
  );
  return card;
 }),"No videos yet."))).catch(fail("#vids"));
});

list("timeline").then(t=>fill("#line",t.sort((a,b)=>a.order-b.order).map((x,idx)=>el("article",{className:`j-item${idx%2?" flip":""}`},
 el("span",{className:"j-year",textContent:x.year||""}),
 el("div",{className:"j-copy"},
  el("span",{className:"j-index",textContent:`STORY ${String(idx+1).padStart(2,"0")}`}),
  el("h3",{textContent:x.title}),
  el("p",{textContent:x.text})
 ),
 x.url&&el("figure",{className:"polaroid"},
  el("img",{src:cdnImg(x.url,900),alt:x.title,loading:"lazy"}),
  x.note&&el("figcaption",{textContent:x.note})
 )
)),"Our story is being written.")).then(()=>document.querySelectorAll("#line .j-item").forEach(reveal)).catch(fail("#line"));

list("messages",true).then(m=>fill("#msgs",m.map(x=>el("blockquote",{className:"note"},
 el("p",{className:"note-text",textContent:x.text}),
 el("footer",{className:"note-author"},el("b",{textContent:x.name}),el("span",{textContent:x.stream}))
)),"No messages yet.")).catch(fail("#msgs"));

// replay the photo animation on Previous / Next
new MutationObserver(()=>{const m=$("#box img");m.style.animation="none";m.offsetWidth;m.style.animation=""}).observe($("#box img"),{attributeFilter:["src"]});

list("students").then(t=>chips("#streams",["Science","Arts"],c=>fill("#students",t.filter(x=>c==="All"||x.stream===c).map(x=>{
 const ig=igUser(x.ig);
 return el("figure",{className:`id-card ${x.stream==="Arts"?"is-arts":"is-sci"}`},
  el("div",{className:"id-frame"},el("img",{src:cdnImg(x.url,600),alt:x.name,loading:"lazy"})),
  el("figcaption",{},el("strong",{textContent:x.name}),el("span",{textContent:x.stream})),
  ig&&el("a",{className:"id-ig",href:`https://www.instagram.com/${encodeURIComponent(ig)}/`,target:"_blank",rel:"noopener noreferrer",ariaLabel:`Open @${ig} on Instagram`,textContent:`@${ig}`})
 );
}),"Classmates will appear here."))).catch(fail("#students"));

document.querySelector("#mf").onsubmit=async e=>{
 e.preventDefault();
 const f=e.target,b=f.querySelector("button"),s=f.querySelector("[role=status]");
 b.disabled=true;s.textContent="Sending…";
 try{
  await add("messages",{name:f.elements.name.value,stream:f.stream.value,text:f.text.value,approved:false});
  f.reset();s.textContent="Sent! It’ll stick to the wall once admin approves it ♡";
 }catch(x){
  console.error(x);s.textContent="Not sent. Check your connection and try again.";
 }
 b.disabled=false;
};
