# Art Studio: Image-to-Art Editor

## Overview
A single-page website that turns an uploaded photo into art, entirely in the browser.

## Features
- Upload or drag and drop
- 9 styles: Pencil Sketch, Cartoon, Oil Painting, Watercolor, Pop Art, Pointillism, Mosaic, Neon Glow, Vintage
- Rotate, brightness, contrast, effect strength
- Hold to compare with the original
- PNG download

## Tech stack
HTML, CSS, JavaScript, Canvas API. No build step or server.

## How it works
1. The photo is resized to at most 900 px and drawn on a canvas.
2. The chosen filter processes the pixels (edge detection, blur, color mapping, dot patterns).
3. The result is blended with the original according to Strength.

## Run it
Save the code below as `index.html` and open it in a modern browser.

## Deploy
Upload `index.html` to Netlify, Vercel or GitHub Pages.

## Test checklist
- [ ] JPG and PNG upload
- [ ] Every style
- [ ] Rotate and sliders
- [ ] Download
- [ ] Phone screen

## Not built yet
Crop, text and stickers, batch conversion, Web Worker processing, accounts and gallery, AI styles (need a backend and a model or paid API).

## Source code: index.html
```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Art Studio</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#15131a;color:#f3efe7}
main{max-width:900px;margin:auto;padding:24px 16px}
h1{font-family:Georgia,serif;margin:0 0 4px}
#drop{display:block;border:2px dashed #e8a33d;border-radius:14px;padding:28px;text-align:center;margin:18px 0;cursor:pointer}
.row{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
button,.btn{background:#2a2632;color:inherit;border:1px solid #463f52;border-radius:20px;padding:9px 15px;cursor:pointer;text-decoration:none;font-size:14px}
button.on{background:#e8a33d;color:#15131a}
img{max-width:100%;border-radius:10px;display:block;margin:12px auto}
input[type=file]{display:block;margin:12px auto 0}
</style></head><body><main>
<h1>Art Studio</h1><div>Upload a photo and turn it into art. Your image stays on your device.</div>
<label id="drop">Click to choose or drag a photo here<input id="file" type="file" accept="image/*"></label>
<div id="tools" hidden>
<div class="row" id="styles"></div>
<div class="row"><button id="rot">Rotate 90°</button><label>Brightness <input id="bri" type="range" min="50" max="150" value="100"></label><label>Contrast <input id="con" type="range" min="50" max="150" value="100"></label></div>
<label>Strength <input id="amt" type="range" min="0" max="100" value="100"></label>
<div class="row"><button id="cmp">Hold to see original</button><a class="btn" id="dl" download="art.png">Download PNG</a></div>
<div>If download doesn't start, right-click or long-press the image to save it.</div>
<img id="out" alt="Your artwork"></div>
<p id="msg" role="status"></p>
</main><script>
const $=i=>document.getElementById(i),src=document.createElement('canvas'),c=document.createElement('canvas');
let style='Pencil Sketch',orig,art;
const clamp=v=>v<0?0:v>255?255:v;
const lum=(d,i)=>.3*d[i]+.59*d[i+1]+.11*d[i+2];
function blur(img,r,f='blur'){const t=document.createElement('canvas');t.width=img.width;t.height=img.height;const x=t.getContext('2d');x.putImageData(img,0,0);const u=document.createElement('canvas');u.width=t.width;u.height=t.height;const y=u.getContext('2d');y.drawImage(t,0,0);y.filter=`blur(${r}px)`;y.drawImage(t,0,0);return y.getImageData(0,0,t.width,t.height)}
function edges(img){const{width:w,height:h,data:d}=img,e=new Float32Array(w*h),g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=lum(d,i*4);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,a=g[i-w-1],b=g[i-w],cc=g[i-w+1],l=g[i-1],r=g[i+1],p=g[i+w-1],q=g[i+w],s=g[i+w+1];e[i]=Math.hypot(cc+2*r+s-a-2*l-p,p+2*q+s-a-2*b-cc)}return e}
function map(img,fn){const o=new ImageData(new Uint8ClampedArray(img.data),img.width,img.height),d=o.data;for(let i=0;i<d.length;i+=4){const v=fn(d[i],d[i+1],d[i+2],i/4);d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2]}return o}
function oil(img,r){const{width:w,height:h,data:d}=img,o=new ImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=Array(10).fill(0),R=n.slice(),G=n.slice(),B=n.slice();for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)for(let k=Math.max(0,x-r);k<=Math.min(w-1,x+r);k++){const i=(j*w+k)*4,b=lum(d,i)/26|0;n[b]++;R[b]+=d[i];G[b]+=d[i+1];B[b]+=d[i+2]}let m=0;for(let b=1;b<10;b++)if(n[b]>n[m])m=b;o.data.set([R[m]/n[m],G[m]/n[m],B[m]/n[m],255],(y*w+x)*4)}return o}
function dots(img,mosaic){const{width:w,height:h,data:d}=img,t=document.createElement('canvas');t.width=w;t.height=h;const x=t.getContext('2d'),s=Math.max(5,w/(mosaic?70:110)|0);x.fillStyle='#f6f0e2';x.fillRect(0,0,w,h);for(let j=0;j<h;j+=s)for(let k=0;k<w;k+=s){const i=(Math.min(h-1,j+s/2|0)*w+Math.min(w-1,k+s/2|0))*4;x.fillStyle=`rgb(${d[i]},${d[i+1]},${d[i+2]})`;if(mosaic)x.fillRect(k,j,s-1,s-1);else{x.beginPath();x.arc(k+s/2,j+s/2,s*.75*Math.sqrt(1-lum(d,i)/300),0,7);x.fill()}}return x.getImageData(0,0,w,h)}
const S={
'Pencil Sketch':m=>{const e=edges(blur(m,1));return map(m,(r,g,b,i)=>{const v=clamp(255-e[i]*1.3);return[v,v,v]})},
'Cartoon':m=>{const e=edges(blur(m,1));return map(blur(m,2),(r,g,b,i)=>e[i]>110?[25,20,25]:[r,g,b].map(v=>clamp(Math.round(v/51)*51)))},
'Oil Painting':m=>oil(m,4),
'Watercolor':m=>map(oil(blur(m,1),3),(r,g,b)=>[r,g,b].map(v=>v*.8+55)),
'Pop Art':m=>{const p=[[35,20,80],[225,35,110],[250,150,30],[255,235,90]];return map(m,(r,g,b)=>p[Math.min(3,(.3*r+.59*g+.11*b)/64|0)])},
'Pointillism':m=>dots(m,false),
'Mosaic':m=>dots(m,true),
'Neon Glow':m=>{const e=edges(m);return map(m,(r,g,b,i)=>{const k=e[i]/110;return[r*k+8,g*k+5,b*k+20].map(clamp)})},
'Vintage':m=>map(m,(r,g,b)=>[r*.39+g*.77+b*.19,r*.35+g*.69+b*.17,r*.27+g*.53+b*.13].map(clamp))};
function show(){const x=c.getContext('2d');x.globalAlpha=1;x.putImageData(orig,0,0);const t=document.createElement('canvas');t.width=c.width;t.height=c.height;t.getContext('2d').putImageData(art,0,0);x.globalAlpha=$('amt').value/100;x.drawImage(t,0,0);$('out').src=$('dl').href=c.toDataURL()}
function run(){$('msg').textContent='Painting…';setTimeout(()=>{art=S[style](orig);show();$('msg').textContent=''},30)}
for(const n in S){const b=document.createElement('button');b.textContent=n;b.className=n==style?'on':'';b.onclick=()=>{style=n;[...$('styles').children].forEach(z=>z.className=z==b?'on':'');run()};$('styles').append(b)}
let photo,turn=0;
function prepare(){const k=Math.min(1,900/Math.max(photo.width,photo.height)),w=Math.round(photo.width*k),h=Math.round(photo.height*k),side=turn%2;c.width=src.width=side?h:w;c.height=src.height=side?w:h;const x=src.getContext('2d');x.save();x.fillStyle='#fff';x.fillRect(0,0,src.width,src.height);x.filter=`brightness(${$('bri').value}%) contrast(${$('con').value}%)`;x.translate(src.width/2,src.height/2);x.rotate(turn*Math.PI/2);x.drawImage(photo,-w/2,-h/2,w,h);x.restore();orig=x.getImageData(0,0,src.width,src.height);art=null;run()}
$('rot').onclick=()=>{turn=(turn+1)%4;prepare()};
$('bri').onchange=$('con').onchange=prepare;
function load(f){if(!f)return;const i=new Image();i.onload=()=>{photo=i;turn=0;$('bri').value=$('con').value=100;$('tools').hidden=false;prepare();URL.revokeObjectURL(i.src)};i.onerror=()=>$('msg').textContent="Couldn't read that file. Try a JPG or PNG.";i.src=URL.createObjectURL(f)}
$('file').onchange=e=>load(e.target.files[0]);
$('drop').ondragover=e=>e.preventDefault();
$('drop').ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])};
$('amt').onchange=()=>art&&show();
$('cmp').onpointerdown=()=>{src.getContext('2d');$('out').src=src.toDataURL()};
$('cmp').onpointerup=$('cmp').onpointerleave=()=>art&&($('out').src=c.toDataURL());
$('dl').onclick=async e=>{if(!window.claude)return;e.preventDefault();try{const d=await window.claude.use('downloads');if(!d)throw 0;const b=await new Promise(r=>c.toBlob(r));await d.save({filename:'art.png',data:b})}catch(x){$('msg').textContent='Not saved. You can right-click or long-press the image instead.'}};
</script></body></html>
```
