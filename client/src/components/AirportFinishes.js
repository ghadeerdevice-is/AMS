import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Reflector } from "three/addons/objects/Reflector.js";

// Static surface maps are generated once, so the XAMPP build works offline.
function surface(width,height) {
  const canvas = document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  return canvas.getContext("2d");
}

function finish(ctx,grain) {
  const {width,height}=ctx.canvas;
  const pixels=ctx.getImageData(0,0,width,height);
  let seed=23;
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const value=((seed>>>24)/255-0.5)*grain;
    for(let j=0;j<3;j++) pixels.data[i+j]+=value;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(ctx.canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=8;
  return texture;
}

function facade() {
  const c=surface(1024,256);
  const sky=c.createLinearGradient(0,0,0,256);
  for(const [height,color] of [[0,"#4682a6"],[0.39,"#b7dae9"],[0.58,"#5d8197"],[0.62,"#33495b"],[1,"#78919b"]])
    sky.addColorStop(height,color);
  c.fillStyle=sky;
  c.fillRect(0,0,1024,256);
  for(let i=0;i<40;i++) {
    c.fillStyle="rgba(7,28,52,"+(0.07+(i*17%11)*0.023)+")";
    c.fillRect(i*25.6,0,26,256);
    c.fillStyle="#112e46";
    c.fillRect(i*25.6,0,1.4,256);
    for(let j=0;j<3;j++) {
      c.fillStyle=(i+j*3)%7===0?"#ffdfa3":"#e9fbff77";
      c.fillRect(i*25.6+3,j*85+39,19,3);
    }
  }
  return finish(c,9);
}

function cladding() {
  const c=surface(256,1024);
  c.fillStyle="#d8dfe3";
  c.fillRect(0,0,256,1024);
  for(let x=0;x<256;x+=32) {
    c.fillStyle="#8a969f";
    c.fillRect(x,0,3,1024);
    c.fillStyle="#ffffff";
    c.fillRect(x+3,0,4,1024);
  }
  for(let y=0;y<=1024;y+=64) {
    c.fillStyle="#7d8c96";
    c.fillRect(0,y,256,1);
  }
  return finish(c,19);
}

export function airportFinishes(renderer,scene,interior,small) {
  const studio=new RoomEnvironment();
  const pmrem=new T.PMREMGenerator(renderer);
  const lighting=pmrem.fromScene(studio,0.025);
  scene.environment=lighting.texture;
  studio.dispose();
  pmrem.dispose();

  const floor=surface(2048,1152);
  floor.scale(2048/510,1152/288);
  floor.translate(-215,-159);
  floor.fillStyle="#96a3ac";
  floor.fillRect(215,159,510,288);
  for(let x=210;x<725;x+=10) for(let z=151;z<448;z+=10) {
    const tone=199+((x*7+z*3)%13);
    floor.fillStyle="rgb("+tone+","+(tone+4)+","+(tone+6)+")";
    floor.fillRect(x,z,9.85,9.85);
    floor.fillStyle="#ffffff80";
    floor.fillRect(x,z,9.85,0.22);
  }
  function shade(x,z,w,d,strength=0.43) {
    floor.save();
    floor.translate(x,z);
    floor.scale(w,d);
    const shadow=floor.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,"rgba(12,26,43,"+strength+")");
    shadow.addColorStop(1,"rgba(12,26,43,0)");
    floor.fillStyle=shadow;
    floor.fillRect(-1,-1,2,2);
    floor.restore();
  }
  const lettering=surface(512,64);
  lettering.fillStyle="#113560";
  lettering.font="bold italic 62px Arial";
  lettering.textAlign="center";
  lettering.fillText("A M S   A I R",256,53,500);
  const decal=new T.MeshStandardMaterial({map:new T.CanvasTexture(lettering.canvas),alphaTest:0.36,roughness:0.35});
  decal.map.colorSpace=T.SRGBColorSpace;
  const satin=new T.MeshStandardMaterial({roughness:0.61});
  const metal=new T.MeshStandardMaterial({roughness:0.28,metalness:0.69});
  const glass=new T.MeshStandardMaterial({map:facade(),roughness:0.14,metalness:0.34});
  const roof=new T.MeshStandardMaterial({map:cladding(),roughness:0.42,metalness:0.31});
  const paint=new T.MeshStandardMaterial({roughness:0.24,metalness:0.14});
  const strip=new T.MeshStandardMaterial({emissive:0xffedcd,emissiveIntensity:1.4});
  const stone=new T.MeshStandardMaterial({roughness:0.4,metalness:0.13});
  const polished=new Set([0x9baebc,0xbfcbd5,0xb9c6d1,0xbed0da,0xb7c8d2,0xdce4eb]);
  const glazed=new Set([0x32617a,0x74a3b9,0x5a90ae,0x5e94ad,0x83b4c7,0x244e67]);
  function material(color,w,h,d) {
    if(color==="airline") return decal;
    if(color===0xe9e8e3) return stone;
    if(color===0xfff2ce) return strip;
    if(glazed.has(color) && Math.max(w,d)>18) return glass;
    if(color===0xf4f7fa && d>290) return roof;
    if(polished.has(color)) return metal;
    return color===0xf9fbff || color===0xd6dfe7 || color===0xf4f7fa ? paint : satin;
  }

  // Reserve a camera layer for reflections so wide overviews skip the extra render pass.
  const resolution=small?256:512;
  const mirror=new Reflector(new T.PlaneGeometry(506,284),{
    textureWidth:resolution,textureHeight:resolution,multisample:0,
    color:0xa8a8a8,clipBias:0.0001,
  });
  mirror.position.set(470,2.13,303);
  mirror.rotation.x=-Math.PI/2;
  mirror.material.transparent=true;
  mirror.material.depthWrite=false;
  mirror.material.fragmentShader=mirror.material.fragmentShader.replace(
    "vec4 base = texture2DProj( tDiffuse, vUv );",
    "vec2 uv=vUv.xy/vUv.w; vec2 r=vec2(0.0015,0.003);"+
    "vec4 base=0.4*texture2D(tDiffuse,uv)+0.15*(texture2D(tDiffuse,uv+r)+texture2D(tDiffuse,uv-r)+texture2D(tDiffuse,uv+vec2(r.x,-r.y))+texture2D(tDiffuse,uv+vec2(-r.x,r.y)));"
  ).replace("color ), 1.0","color ), 0.19");
  mirror.layers.set(1);
  interior.add(mirror);
  return {
    material,shade,
    tint:(m,color)=>m===decal||m===glass||m===stone||m===roof?0xffffff:color,
    bake(){ stone.map=finish(floor,12); },
    draw(camera,scale,cutaway){
      scene.environmentIntensity=0.245;
      if(cutaway && scale>1.15) camera.layers.enable(1);
      else camera.layers.disable(1);
    },
    dispose(){
      lighting.dispose();
      mirror.dispose();
      mirror.geometry.dispose();
      for(const m of [decal,satin,metal,glass,roof,paint,strip,stone]) {
        m.map?.dispose();
        m.dispose();
      }
    },
  };
}
