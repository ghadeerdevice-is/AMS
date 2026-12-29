/*!
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
// The scene uses X/Z for the terminal plan, and Y for height.
import * as T from "three";
import { airportFinishes } from "./AirportFinishes.js";
import { buildHall } from "./TerminalHall.js";
import { aircraftBuilder } from "./Aircraft.js";
import { referenceLocations, facilities } from "./MapData.js";

const gates = new Map();
const pi = Math.PI;
for (const wing of ["A", "B", "C"]) {
  const list = referenceLocations.filter(p => p.name.startsWith("Gate " + wing));
  list.forEach((p, i) => {
    const side = wing === "B" ? 1 : -1;
    gates.set(p.id, wing === "A"
      ? { x: 249 + i * 74, z: 109, angle: pi }
      : { x: 470 + side * (282 + i * 27), z: 162 + i * 54, angle: side * 2.03444 });
  });
}

export function positionOf(place) {
  const gate = gates.get(place.id);
  if (gate) {
    // Root of the actual boarding bridge at the airside roof edge.
    const c = Math.cos(gate.angle), s = Math.sin(gate.angle);
    return { x: gate.x - 11*c + 23*s, z: gate.z + 11*s + 23*c, angle: gate.angle, height: 29.6 };
  }
  return { x: place.x, z: place.y, height: place.height ?? 3 };
}

export function inside(place) {
  return place.category !== "Gates" && place.y < 450;
}

export function viewPoint(place, angle, tilt) {
  const { x, z } = positionOf(place);
  const dx = x - 470, dz = z - 295;
  return {
    x: dx * Math.cos(angle) - dz * Math.sin(angle),
    y: (dx * Math.sin(angle) + dz * Math.cos(angle)) * Math.sin(tilt),
  };
}

// A long lens keeps the whole airport legible. Zooming in opens up the field of view.
function focalLength(size, zoom) {
  return Math.max(size.width, size.height) * (1.37 + 1.45/zoom);
}

// Undo perspective on the horizontal plane through the orbit center. Limit
// the gain near the horizon so a short drag cannot jump past the airport.
export function dragOffset(point, size, zoom, tilt) {
  const x = point.x - size.width / 2;
  const y = point.y - size.height / 2;
  const depth = Math.max(0.65, 1 + y / (focalLength(size, zoom) * Math.tan(tilt)));
  return { x: x / depth, y: y / depth };
}

export function mapCamera(size, pose, fit, angle, tilt) {
  const { width, height } = size;
  const { pan, zoom } = pose;
  const c = Math.cos(angle), s = Math.sin(angle);
  const across = -pan.x/zoom, along = -pan.y/(zoom*Math.sin(tilt));
  const target = new T.Vector3(470 + across*c + along*s, 12, 295 - across*s + along*c);
  const focal = focalLength(size, zoom);
  const distance = focal / (fit*zoom);
  const fov = 2 * Math.atan(height/(2*focal)) * 180/pi;
  const camera = new T.PerspectiveCamera(fov, width/height, 1, distance+3600);
  camera.position.set(s*Math.cos(tilt), Math.sin(tilt), c*Math.cos(tilt))
    .multiplyScalar(distance).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

export function screenPoint(place, camera, size) {
  const {x,z,height} = positionOf(place);
  const point = new T.Vector3(x,height,z).project(camera);
  if (point.z < -1 || point.z > 1) return { x:-1000, y:-1000 };
  return { x:(1+point.x)*size.width/2, y:(1-point.y)*size.height/2 };
}

function pavement(resolution) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = resolution;
  const ctx = canvas.getContext("2d");
  ctx.scale(resolution / 2560, resolution / 2560);
  ctx.translate(810, 985);
  function fill(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(points, color, width, dash = []) {
    ctx.beginPath();
    ctx.setLineDash(dash);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  fill(-810,-985,2560,2560,"#83a57b");
  for (let n=-970;n<1500;n+=36) fill(-810,n,2560,18,"#88a880");
  fill(-460,-132,1860,735,"#b6bfc6");
  for (let n=-460;n<1400;n+=22) {
    fill(n,-132,0.65,735,"#a3aeb6");
    if (n > -132 && n < 603) fill(-460,n,1860,0.65,"#a3aeb6");
  }
  for (const z of [-720,-296,1010]) {
    fill(-810,z-54,2560,108,"#636e79");
    for (const d of [-1,1]) fill(-810,z+48*d,2560,2,"#e9f0ef");
    line([[-810,z],[1750,z]],"#fafbff",3,[32,30]);
    for (let i=0;i<5;i++) {
      fill(37,z-37+16*i,65,6,"#fafbff");
      fill(895,z-37+16*i,65,6,"#fafbff");
    }
  }
  const paths = [
    [[-790,-85],[1720,-85]],
    [[-290,-500],[-290,-170],[-205,-85],[1140,-85],[1245,-190],[1245,-540]],
    [[-655,932],[-230,932],[-170,872],[-170,548],[107,-6],[838,-6],[1110,538],[1110,915],[1710,915]],
    [[15,-286],[215,-86]],[[1120,-285],[920,-85]],
  ];
  ctx.lineJoin="round";
  for (const p of paths) line(p,"#84929c",59);
  for (const p of paths) line(p,"#ffe090",1.8);
  for (const [id,{x,z,angle}] of gates) {
    ctx.save();
    ctx.translate(x,z);
    ctx.rotate(-angle);
    line([[0,29],[0,145]],"#f8cd64",1.6);
    line([[-24,32],[-24,118],[24,118],[24,32],[-24,32]],"#ebeff1",1);
    line([[-18,38],[18,38]],"#bd6f60",1.8);
    for(let i=0;i<6;i++) {
      line([[8,43+i*3],[15,40+i*3]],"#e5e9e7",0.62);
      line([[21,72+i*4],[24,72+i*4]],"#f2e8d0",0.74);
    }
    line([[16,40],[16,61],[8,61],[8,40],[16,40]],"#c7624c",0.88);
    line([[0,144],[0,134]],"#f2e3aa",0.88,[1,1]);
    ctx.setLineDash([]);
    ctx.strokeStyle = "#f8f9ed";
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.arc(0,69,19,0,2*Math.PI);
    ctx.stroke();
    fill(9,30,13,7,"#343e48");
    ctx.fillStyle = "#ffcb4a";
    ctx.font = "bold 6px Arial";
    ctx.fillText(id.slice(5).toUpperCase(),11,36);
    for(let i=0;i<5;i++) line([[-18,48+i*2],[-13,48+i*2]],"#eceae6",1);
    for (const dx of [-4.7,4.7]) {
      const rubber = ctx.createLinearGradient(0,80,0,126);
      rubber.addColorStop(0,"#2530442e");
      rubber.addColorStop(1,"#25304400");
      fill(dx-1.4,80,2.8,46,rubber);
    }
    ctx.restore();
  }
  fill(-810,488,2560,366,"#94b384");
  fill(150,447,640,120,"#d5d9dc");
  for (let i=-810;i<1750;i+=30) fill(i,488,15,366,"#91b081");
  const road = [[-810,726],[-45,726],[177,504],[756,504],[978,726],[1750,726]];
  line(road,"#f2f2ed",68);
  line(road,"#515f70",63);
  line(road,"#92b788",6);
  for (const d of [-16,16]) line(road.map(([x,z])=>[x,z+d]),"#f8f7e9",1.3,[10,8]);
  for (const x of [310,466,620]) for (let i=0;i<14;i++) fill(x-12,470+i*5,24,2.6,"white");
  for (const [x,slope] of [[160,-1],[777,1]]) {
    const loop = [[x,510],[x+slope*41,580],[x+slope*41,780],[x-slope*308,780],[x-slope*308,554]];
    line(loop,"#e6e8e5",29);
    line(loop,"#637181",25);
    line(loop,"white",1,[8,7]);
    for (const z of [617,705]) line([[x+slope*41,z],[x-slope*33,z]],"#647280",18);
  }
  for (const x of [160,498]) {
    fill(x,576,280,171,"#d5dadd");
    fill(x+3,579,274,165,"#647280");
    for (let row=0;row<4;row++) for (let i=0;i<23;i++)
      fill(x+9+i*12,586+row*44,1,20,"#c9d4dd");
  }
  // Cast slab patches, expansion joints and weathered concrete.
  for(let x=-460;x<1400;x+=22) for(let z=-132;z<446;z+=22) {
    const mix = Math.sin(x*18.34+z*9.12+Math.sin(z*x));
    ctx.fillStyle = mix>0?"rgba(255,248,224,0.045)":"rgba(50,58,62,0.032)";
    ctx.fillRect(x,z,21.7,21.7);
  }
  // Fine surface variation on concrete, asphalt and grass.
  const pixels = ctx.getImageData(0,0,resolution,resolution);
  const data = pixels.data;
  let seed = 137;
  for (let i=0; i<data.length; i+=4) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    const noise = (seed >>> 28) - 7;
    data[i] += noise;
    data[i+1] += noise;
    data[i+2] += noise;
  }
  ctx.putImageData(pixels,0,0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createTerminal(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const small = window.matchMedia('(max-width: 700px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  scene.background = new T.Color(0x90ae86);
  scene.fog = new T.Fog(0xdbe3ec,900,2300);
  const sun = new T.DirectionalLight(0xfff6e6, 2.05);
  sun.target.position.set(470,0,280);
  sun.position.set(-160,590,70);
  sun.castShadow = true;
  const shadowSize = small ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera, {left:-760,right:760,top:730,bottom:-730,near:10,far:1900});
  sun.shadow.normalBias = 0.18;
  sun.shadow.bias = -0.00025;
  const sky = new T.HemisphereLight(0xeaf5ff,0xcececb,1.78);
  scene.add(sky,sun,sun.target);
  const apron = new T.Mesh(new T.PlaneGeometry(2560,2560), new T.MeshLambertMaterial({map:pavement(small ? 2048 : 4096)}));
  apron.rotation.x = -pi/2;
  apron.position.set(470,-0.2,295);
  apron.receiveShadow = true;
  scene.add(apron);

  // Repeated parts share geometry and draw calls, including all windows and parked vehicles.
  const common = new T.Group(), exterior = new T.Group(), interior = new T.Group();
  scene.add(common,exterior,interior);
  const batches = new Map();
  const boxGeo = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5,0.5,1,16);
  const sphere = new T.SphereGeometry(0.5,16,10);
  const canopy = new T.IcosahedronGeometry(0.5,1);
  const finishes = airportFinishes(renderer,scene,interior,small);
  const scratch = new T.Object3D();
  let group = common, frame = new T.Matrix4();
  function local(x,y,z,angle,draw) {
    const previous = frame;
    frame = previous.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    draw();
    frame = previous;
  }
  function part(geo,x,y,z,w,h,d,color,yaw=0,roll=0,pitch=0) {
    if (!batches.has(group)) batches.set(group,new Map());
    const batch = batches.get(group);
    const material = finishes.material(color,w,h,d);
    if (!batch.has(geo)) batch.set(geo,new Map());
    const subsets = batch.get(geo);
    if (!subsets.has(material)) subsets.set(material,[]);
    scratch.position.set(x,y,z);
    scratch.rotation.set(pitch,yaw,roll,"YXZ");
    scratch.scale.set(w,h,d);
    scratch.updateMatrix();
    subsets.get(material).push([new T.Matrix4().multiplyMatrices(frame,scratch.matrix),finishes.tint(material,color)]);
  }
  const box = (...args) => part(boxGeo,...args);
  const round = (...args) => part(cylinder,...args);
  const white = 0xf4f7fa, glass = 0x32617a, steel = 0x9baebc, navy = 0x16365b, blue = 0x187ac3;
  const colors = [navy,0x1979b4,0xde503f,0x0e9597,0x3154a1,0x734d91];
  function car(x,z,angle,color,long=false) {
    local(x,0,z,angle,()=>{
      const length = long ? 27 : 12;
      box(0,2.4,0,6,2.95,length,color);
      box(0,4.55,0,5.8,long?3:1.8,long?26:7,navy);
      box(0,long?6.2:5.55,0,5.75,0.48,long?26:5.8,color);
      box(0,4.7,0,5.95,1.8,0.36,color);
      for (const side of [-1,1]) {
        for (const end of [-1,1]){
          round(side*2.72,1.05,end*length*0.32,2.1,0.86,2.1,0x182330,0,pi/2);
          box(side*2,2.76,end*length/2,1.45,0.65,0.17,end===1?white:0xde4332);
        }
        if(long) for(let i=-10;i<=10;i+=4) box(side*2.92,4.6,i,0.15,3,0.28,steel);
      }
    });
  }
  function baggageTrain() {
    local(-20,0,57,0,()=>{
      box(0,2.05,0,5.8,2.3,10,white);
      box(0,4.6,-1,5,3,5,glass);
      box(0,6.25,-1,5.6,0.4,5.6,white);
      round(0,6.8,-1,0.95,0.9,0.95,0xffa215);
      box(0,1.4,12,0.5,0.5,20,steel);
      for (const d of [0,12,23]) {
        for (const side of [-1,1]) for (const dz of [-3,3]) {
          round(side*2.65,1,d+dz,2,0.8,2,0x182330,0,pi/2);
          round(side*3.1,1,d+dz,0.86,0.14,0.86,steel,0,pi/2);
        }
        if (!d) continue;
        box(0,2,d,6,0.86,9,0xffb936);
        box(0,4.3,d,5.6,3.8,8.6,0x516378);
        box(0,6.35,d,6,0.45,9,white);
        for(const dz of [-4,0,4]) box(0,4.3,d+dz,5.9,4,0.32,white);
        for(const dz of [-2,2]) box(0,4,d+dz,5.76,1.8,3.2,colors[(d+dz)%6]);
      }
    });
  }
  function tree(x,z,i) {
    const h=11+Math.sin(i*43)*3;
    round(x,h/2,z,1.8,h,1.8,0x685444);
    part(canopy,x,h,z,h*0.94,h*1.2,h*0.94,[0x387c58,0x599650,0x689f56][i%3]);
  }
  for (const x of [160,498]) {
    for(let row=0;row<4;row++) for(let i=0;i<22;i++) {
      const index = i*7+row*13+x;
      if (Math.sin(index*31)>0.58) continue;
      car(x+15+i*12,596+44*row,0,[white,steel,navy,white,0xc4524a,0x273f50,0x5382b0][index%7]);
    }
    for (let i=0;i<16;i++) tree(x+i*18,759,i);
  }
  for (let i=0;i<27;i++) {
    tree(160+i*24,566,i);
    if(i%3) car(180+i*21, i%2?480:516,pi/2,i%4?white:0xfaba34);
  }
  for (let i=0;i<10;i++) {
    tree(467,582+i*18,i);
    tree(120-i*13,613+i*14,i);
    tree(808+i*13,613+i*14,i);
  }
  for (let i=0;i<29;i++) {
    tree(84-i*12,650+i*7,i);
    tree(868+i*13,576+i*9,i);
    tree(121+24*i,813,i);
    if (i%2) car(140+i*24,783,pi/2,i%3?white:navy);
  }
  for (const x of [328,364,400]) car(x,545,pi/2,0xffbf23);
  for (const x of [540,580,620]) car(x,545,pi/2,blue,true);

  function glassHall(x,z,w,d,h,angle) {
    local(x,0,z,angle,()=>{
      box(0,h/2,0,w,h,d,glass);
      for (const y of [3,h*0.54,h-2]) box(0,y,0,w+2,2,d+2,steel);
      for (let k=-w/2;k<=w/2;k+=10) box(k,h/2,0,1,h,d+1.5,0x8cabbc);
      box(0,h,0,w+6,3,d+7,white);
      box(0,h+2,0,w-5,1,d-4,0xc5d2de);
      for (let k=-w/2+13;k<w/2-9;k+=26) {
        box(k,h+3,0,21,1.5,10,0x547d95);
        box(k,h+4,0,1,1,10,steel);
      }
    });
  }
  glassHall(470,109,562,47,26,0);
  glassHall(470,142,88,48,19,0);
  for(const side of [-1,1]) {
    glassHall(470+side*347,292,448,42,25,-side*1.10715);
    // End the connections at the facade, clear of the shops in the cutaway.
    glassHall(470+side*288,235,62,36,17,0);
    glassHall(470+side*320,366,126,35,17,0);
  }

  const signs = [];
  function sign(text,x,y,z,width,height,bg="#102943",ink="white",yaw=0) {
    const label = document.createElement("canvas");
    label.width = 512;
    label.height = height>width*0.5?512:128;
    const ctx = label.getContext("2d");
    ctx.scale(1,label.height/128);
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,512,128);
    ctx.fillStyle = ink;
    ctx.font = "bold 80px Arial";
    ctx.textAlign = "center";
    // Preserve the letter proportions on wide wayfinding boards.
    ctx.translate(256,0);
    ctx.scale(4*height/width,1);
    ctx.fillText(text,0,94,116*width/height);
    const map = new T.CanvasTexture(label);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy=4;
    const panel = new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}));
    panel.rotation.y = yaw;
    panel.position.set(x,y,z);
    group.add(panel);
    signs.push(panel);
  }
  const airliner = aircraftBuilder({part,box,round,sphere});
  let number=0;
  for (const [id,gate] of gates) {
    const anchor = positionOf({id});
    const code = id.slice(5).toUpperCase();
    // A gate plaque directly below each HTML pin, visible with markers hidden.
    const c = Math.cos(gate.angle), s = Math.sin(gate.angle);
    box(anchor.x,29,anchor.z,12,1.1,6,navy,gate.angle);
    box(anchor.x,22,anchor.z,11,6,4,navy,gate.angle);
    sign(code,anchor.x+2.1*s,22,anchor.z+2.1*c,11,6,"#102943","#ffdc72",gate.angle);
    local(gate.x,0,gate.z,gate.angle,()=>{
      // The jet bridge ends at the forward door. Its landing gear stays below the tunnel.
      round(-11,10,24,9,12,9,steel);
      box(-11,10.5,37,7,6.4,26,0xe3e9ee);
      box(-11,10.5,37,7.15,3.9,26,glass);
      for (let k=0;k<9;k++) box(-11,10.5,25+k*3,7.35,5.2,0.36,white);
      box(-11,14,37,7.9,0.65,27,white);
      round(-11,4.6,47,1.6,8.6,1.6,steel);
      for (const dx of [-2,2]) round(-11+dx,1.1,47,2.2,1.5,2.2,navy,0,pi/2);
      round(-10.5,10.3,53,8.3,7.2,8.3,steel);
      box(-7,10,53.5,6,6,5.8,0x606e7e);
      for (let k=0;k<5;k++) box(-8+k,10,53.5,0.35,6.2,6.1,0x394350);
      if (![1,5,8,10,14,17,19].includes(number)) {
        const width = number < 7 ? 0.95 : 0.78;
        const stand = frame;
        frame = frame.clone().scale(new T.Vector3(width,1,1));
        airliner(colors[number%6]);
        frame = stand;
      }
      for(const dx of [-1,1]) for(const d of [43,68]) {
        const x=dx*(d===43?6:18);
        box(x,0.18,d,1.65,0.36,1.65,navy);
        round(x,0.69,d,1.1,0.78,1.1,0xec622a);
        round(x,1.28,d,0.79,0.44,0.79,white);
        round(x,1.78,d,0.53,0.62,0.53,0xec622a);
      }
      baggageTrain();
    });
    number++;
  }

  // Glazed facade, steel mullions, drop-off canopy, and ribbed roof bays.
  box(470,1,303,510,2,288,0xe0e7ec);
  group=exterior;
  for (let x=225;x<=715;x+=35) {
    round(x,10,455,2.6,20,2.6,steel);
    box(x,21,456,2,3,27,white);
  }
  box(470,20,456,498,1.8,23,0x5e94ad);
  box(470,24,300,505,46,278,glass);
  for(let y=4;y<=44;y+=13) box(470,y,300,508,2,281,0xbed0da);
  for(let x=220;x<=720;x+=8) box(x,23,300,1.4,46,280,steel);
  for(let z=165;z<=435;z+=10) box(470,23,z,507,46,1.6,steel);
  for(const center of [306,470,634]) {
    const high = center===470?14:0;
    box(center,46+high/2,300,162,high+6,281,0x244e67);
    for(let k=-8;k<=8;k++) {
      const x=center+k*9.8, rise=17-k*k*0.245;
      const slope=Math.atan(-k*0.05);
      box(x,50+high+rise,300,10.8,3,296,Math.abs(k)<2?0x5a90ae:white,0,slope);
      box(x,49+high+rise/2,300,9.85,rise,281,glass);
      box(x,52+high+rise,300,0.85,1,296,0xb7c8d2,0,slope);
    }
    for(let k=0;k<24;k++) box(center,68+high,159+k*12.3,31,1,1.5,white);
    for(let k=0;k<7;k++) {
      box(center-49,65+high,180+k*38,16,4,22,steel);
      round(center-49,67.2+high,180+k*38,10,1,10,0x273640);
      for(let n=-4;n<=4;n++) {
        box(center-49+n,67.8+high,180+k*38,0.33,0.28,2*Math.sqrt(25-n*n),steel);
      }
      box(center-40,65+high,180+k*38,2,2,39,steel);
    }
  }
  sign("AMS   •   T1",470,43,442,99,22);
  // Control tower with a glazed cab and antenna.
  round(748,58,431,17,116,17,0xdce4eb);
  round(748,111,431,32,8,32,white);
  round(748,120,431,37,14,37,navy);
  round(748,128,431,40,3,40,white);
  round(748,139,431,2,22,2,steel);
  round(748,151,431,3,3,3,0xff5942);

  group=interior;
  buildHall({ shade:finishes.shade, facilities, box, round, part, sphere, sign, local, white, glass, steel, navy, blue, colors });

  finishes.bake();
  const geometrySet = new Set([boxGeo,cylinder,sphere,canopy,apron.geometry]);
  for(const [layer, shapes] of batches) {
    for(const [geometry,subsets] of shapes) for(const [material,items] of subsets) {
      geometrySet.add(geometry);
      const mesh = new T.InstancedMesh(geometry, material, items.length);
      items.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new T.Color(color));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      layer.add(mesh);
    }
  }
  batches.clear();
  let lastLayer;
  return {
    draw({width,height,camera,scale,cutaway}) {
      finishes.draw(camera,scale,cutaway);
      renderer.toneMappingExposure=cutaway?1.03:0.93;
      sky.color.set(0xeaf5ff);
      sky.groundColor.set(0xcececb);
      sky.intensity = cutaway ? 1.75 : 1.16;
      sun.color.set(0xfff6e6);
      sun.intensity = 1.93;
      apron.material.color.set(0xffffff);
      if (canvas.height !== Math.floor(height*renderer.getPixelRatio()) || canvas.width !== Math.floor(width*renderer.getPixelRatio()))
        renderer.setSize(width,height,false);
      if (lastLayer !== cutaway) {
        const radius=cutaway?365:760;
        Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
        sun.shadow.camera.updateProjectionMatrix();
        exterior.visible = !cutaway;
        interior.visible = cutaway;
        lastLayer = cutaway;
        renderer.shadowMap.needsUpdate = true;
      }
      scene.background.set(0xdde7ef);
      scene.fog.color.copy(scene.background);
      scene.fog.near = camera.far - 3600 + 370;
      scene.fog.far = scene.fog.near + 1120;
      renderer.render(scene,camera);
    },
    dispose() {
      scene.traverse(node=>{ if(node.isInstancedMesh) node.dispose(); });
      for(const geo of geometrySet) geo.dispose();
      for (const sign of signs) {
        sign.material.map.dispose();
        sign.material.dispose();
        sign.geometry.dispose();
      }
      apron.material.map.dispose();
      apron.material.dispose();
      finishes.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
