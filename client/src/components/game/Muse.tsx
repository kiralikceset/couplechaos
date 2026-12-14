import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/motion";

type Mood = "play" | "wait" | "judge" | "win" | "draw";
let texture: HTMLCanvasElement | undefined;

// Paint the fur once. Later mounts share this texture, including during route transitions.
function coat() {
  if (texture) return texture;
  const layer = document.createElement("canvas");
  layer.width = 608;
  layer.height = 552;
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  ctx.translate(304, 276);
  ctx.scale(2, 2);
  ctx.lineCap = "round";
  let seed = 246;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Work from silhouette towards the camera. Closer hairs cover their roots.
  const palette = Array.from({length: 48}, (_, k) => {
    const s = k / 47;
    return `rgb(${Math.min(255,153+185*s)},${3+154*s*s},${60+132*s})`;
  });
  for (let i=0; i<16500; i++) {
    const z=i/16500, angle=random()*2*Math.PI, r=Math.sqrt(1-z*z);
    const x=r*Math.cos(angle), y=r*Math.sin(angle);
    const X=x*118, Y=y*104-17*x*x+18*Math.max(0,-y)**5*Math.exp(-18*x*x);
    const h=random(), length=6+random()*14;
    const dx=x*length+5*Math.sin(Y*.13+X*.05)+9*random()-4;
    const dy=y*length+5+4*Math.sin(X*.12)+7*h-4;
    const light=.36+.25*z-.31*y-.16*x+.27*(h-.5)+.23*Math.exp(-z*z*40);
    ctx.strokeStyle=palette[Math.max(0,Math.min(47,Math.round(light*47)))];
    ctx.lineWidth=.7+random()*1.1;
    ctx.beginPath();
    ctx.moveTo(X,Y);
    ctx.quadraticCurveTo(X+dx*.8,Y+dy*.25,X+dx,Y+dy);
    ctx.stroke();
  }
  texture=layer;
  return layer;
}

export default function Muse({mood="play",className=""}:{mood?:Mood;className?:string}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const quiet = useReducedMotion();
  useEffect(()=>{
    const canvas=ref.current;
    if (!canvas) return;
    const context=canvas.getContext("2d");
    const frame=requestAnimationFrame(()=>{
      const layer=coat();
      if (context && layer) context.drawImage(layer,0,0);
    });
    if(quiet) return ()=>cancelAnimationFrame(frame);
    const face=canvas.parentElement!.querySelector<HTMLElement>(".mo-face")!;
    let next=0;
    const follow=(event:PointerEvent)=>{
      if(performance.now()<next)return;
      next=performance.now()+60;
      const box=canvas.getBoundingClientRect();
      const x=(event.clientX-box.left)/box.width-.5;
      const y=(event.clientY-box.top)/box.height-.5;
      const limit=(v:number)=>Math.max(-1,Math.min(1,v));
      face.style.transform=`translate(${limit(x)*18}%,${limit(y)*18}%)`;
    };
    window.addEventListener("pointermove",follow,{passive:true});
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove",follow);
    };
  },[quiet]);
  return <span aria-hidden="true" className={`mochi mo-${mood} ${className}`}>
    <span className="mo-body">
      <i className="mo-foot"/><i className="mo-foot right"/>
      <canvas ref={ref} width={608} height={552}/>
      <span className="mo-face"><i/><b/><i/></span>
      <i className="mo-hand"/><i className="mo-hand right"/>
      {(mood==="judge"||mood==="win")&&<span className="mo-crown"/>}
    </span>
  </span>;
}
