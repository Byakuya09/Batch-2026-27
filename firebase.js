import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
export * from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
export * from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFirestore,collection,getDocs,query,where,doc,getDoc,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

const app=initializeApp({
  apiKey: "AIzaSyB1p1H7FMz9mOseUUPdbq2ZQQx8us41VOA",
  authDomain: "batch-2026-27.firebaseapp.com",
  projectId: "batch-2026-27",
  storageBucket: "batch-2026-27.firebasestorage.app",
  messagingSenderId: "715095061179",
  appId: "1:715095061179:web:a83663316de66742962f9e",
  measurementId: "G-ZRDV6PS105"
});
export const db=getFirestore(app), auth=getAuth(app);

export const DEFAULTS={intro:"We walked in as strangers from two streams. We leave as one batch, carrying the same bells, benches and laughter.",heroUrl:"",
 cats:["Science Stream","Arts Stream","Combined Batch","Teachers","School Events","School Trips","Farewell"],
 vcats:["School","Farewell"]};
export const settings=async()=>({...DEFAULTS,...(await getDoc(doc(db,"settings","site"))).data()});
export async function list(name,onlyApproved){
 const c=collection(db,name);
 const s=await getDocs(onlyApproved?query(c,where("approved","==",true)):c);
 return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0));
}
export const add=(n,data)=>addDoc(collection(db,n),{...data,at:serverTimestamp()});

function compressImage(file,maxDim=1280,quality=0.72){
 return new Promise((resolve,reject)=>{
  const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{
   URL.revokeObjectURL(u);
   let {width:w,height:h}=img;
   if(w>maxDim||h>maxDim){if(w>=h){h=Math.round(h*maxDim/w);w=maxDim}else{w=Math.round(w*maxDim/h);h=maxDim}}
   const c=document.createElement("canvas");c.width=w;c.height=h;
   c.getContext("2d").drawImage(img,0,0,w,h);
   let q=quality,dataUrl=c.toDataURL("image/jpeg",q);
   while(dataUrl.length>880000&&q>0.3){q-=0.1;dataUrl=c.toDataURL("image/jpeg",q)}
   if(dataUrl.length>900000)reject(Error("Compressed image still exceeds 900 KB limit. Try a smaller photo."));
   else resolve({url:dataUrl,path:"inline"});
  };
  img.onerror=()=>{URL.revokeObjectURL(u);reject(Error("Could not read image file."))};
  img.src=u;
 });
}

export async function upload(folder,file){
 if(folder==="videos") throw Error("Direct video file uploads require Firebase Storage. Paste a YouTube link instead.");
 if(!file.type.startsWith("image/")) throw Error("Choose an image file.");
 if(file.size>15*1048576) throw Error("File is too large (limit 15 MB).");
 return compressImage(file);
}
export const removeFile=async()=>null;
export const ytId=u=>u.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/)?.[1];
export function el(tag,props={},...kids){const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(Boolean));return n}
