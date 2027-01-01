import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
export * from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
export * from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {getFirestore,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,getDocs,query,where,doc,getDoc,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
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

let firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch {
  firestore = getFirestore(app);
}
export const db = firestore, auth = getAuth(app);

export const DEFAULTS={intro:"All the laughter, last-minute revision and lessons learned. Step back with us into the days that made us.",heroUrl:"",
 cats:["Science Stream","Arts Stream","Combined Batch","Teachers","School Events","School Trips","Farewell"],
 vcats:["School","Farewell"]};
export const settings=async()=>({...DEFAULTS,...(await getDoc(doc(db,"settings","site"))).data()});
export async function list(name,onlyApproved){
 const c=collection(db,name);
 const s=await getDocs(onlyApproved?query(c,where("approved","==",true)):c);
 return s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.at?.seconds||0)-(a.at?.seconds||0));
}
export const add=(n,data)=>addDoc(collection(db,n),{...data,at:serverTimestamp()});

const CLOUD_NAME = "goc0efqy";
const VIDEO_PRESET = "batch_videos";
const IMAGE_PRESET = "batch_videos";

// Serve resized WebP/AVIF thumbnails from Cloudinary; pass non-Cloudinary/inline URLs through unchanged.
export const cdnImg = (url, w = 900) => {
 if (!url || typeof url !== "string") return "";
 if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) return url;
 if (/\/image\/upload\/[^/]*\bf_auto/.test(url)) return url;
 return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,w_${w},c_limit/`);
};

function compressImageBlob(file, maxDim = 1600, quality = 0.82) {
 return new Promise((resolve, reject) => {
  const img = new Image(), u = URL.createObjectURL(file);
  img.onload = () => {
   URL.revokeObjectURL(u);
   let { width: w, height: h } = img;
   if (w > maxDim || h > maxDim) {
    if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
    else { w = Math.round(w * maxDim / h); h = maxDim; }
   }
   const c = document.createElement("canvas"); c.width = w; c.height = h;
   c.getContext("2d").drawImage(img, 0, 0, w, h);
   c.toBlob(blob => blob ? resolve(blob) : reject(Error("Could not compress image.")), "image/jpeg", quality);
  };
  img.onerror = () => { URL.revokeObjectURL(u); reject(Error("Could not read image file.")); };
  img.src = u;
 });
}

export async function uploadImageBlob(blob, filename = "photo.jpg") {
 const fd = new FormData();
 fd.append("file", blob, filename);
 fd.append("upload_preset", IMAGE_PRESET);
 const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
  method: "POST",
  body: fd
 });
 const data = await res.json();
 if (!res.ok) {
  const msg = data.error?.message || "Image upload failed.";
  if (/preset|whitelist|resource.?type|not allowed/i.test(msg)) {
   throw Error(`Cloudinary rejected the image (${msg}). In Cloudinary Settings → Upload → Upload presets, make sure "${IMAGE_PRESET}" is Unsigned and allows Image/Auto uploads.`);
  }
  throw Error(msg);
 }
 return { url: data.secure_url, path: data.public_id };
}

export async function upload(folder, file) {
 if (folder === "videos") {
  if (!file.type.startsWith("video/")) throw Error("Choose a video file.");
  if (file.size > 100 * 1048576) throw Error("Video is too large (limit 100 MB).");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", VIDEO_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`, {
   method: "POST",
   body: fd
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error?.message || "Video upload failed.");
  return { url: data.secure_url, path: data.public_id };
 }
 if (!file.type.startsWith("image/")) throw Error("Choose an image file.");
 if (file.size > 15 * 1048576) throw Error("File is too large (limit 15 MB).");
 const blob = await compressImageBlob(file);
 return uploadImageBlob(blob, (file.name || "photo").replace(/\.\w+$/, "") + ".jpg");
}

export const removeFile = async () => null;
export const ytId = u => String(u || "").match(/(?:youtu\.be\/|(?:youtube(?:-nocookie)?\.com)\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/i)?.[1];
export function parseVideoLink(raw) {
 const u = String(raw || "").trim();
 if (!u) return null;
 const yt = ytId(u);
 if (yt) return { yt, ...(/\/shorts\//i.test(u) ? { portrait: true } : {}) };
 const vm = u.match(/(?:player\.)?vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)(?:\/([a-f0-9]+))?/i);
 if (vm) {
  const hash = vm[2] || u.match(/[?&]h=([a-f0-9]+)/i)?.[1];
  const qs = `${hash ? `h=${hash}&` : ""}title=0&byline=0&portrait=0&dnt=1`;
  return { embed: `https://player.vimeo.com/video/${vm[1]}?${qs}` };
 }
 const gd = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]{15,})/i);
 if (gd) return { embed: `https://drive.google.com/file/d/${gd[1]}/preview` };
 const ia = u.match(/archive\.org\/(?:details|embed)\/([A-Za-z0-9._-]+)/i);
 if (ia) return { embed: `https://archive.org/embed/${ia[1]}` };
 if (/^https:\/\/[^\s]+\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u)) return { url: u, path: "external" };
 return null;
}
export function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; }
