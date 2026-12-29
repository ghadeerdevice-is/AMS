import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { baggageBelts } from "./MapData.js";

// Interior fittings share world coordinates with searchable map destinations.
export function buildHall({shade,facilities, box, round, part, sphere, sign, local, white, glass, steel, navy, blue, colors}) {
  const pi = Math.PI, ink = 0x213042, aluminium = 0xbfcbd5, wood = 0xbe8855;
  const shell = new RoundedBoxGeometry(1,1,1,1,0.15);
  const at = (id, draw) => {
    const [x,z] = facilities[id];
    draw(x,z);
  };
  function board(text,x,y,z,w,h,bg,fg) {
    box(x,y,z,w+0.5,h+0.5,1,ink);
    sign(text,x,y,z+0.55,w,h,bg,fg);
    sign(text,x,y,z-0.55,w,h,bg,fg,pi);
  }
  function planter(x,z) {
    shade(x,z,6,6);
    round(x,4,z,5.5,4,5.5,aluminium);
    round(x,6,z,5,0.4,5,0x61493e);
    for(let i=0;i<7;i++) {
      const a = i*2.4;
      part(sphere,x+1.6*Math.sin(a),8+i%3,z+1.6*Math.cos(a),1.6,6,1.3,
        i%2?0x528542:0x2c664c,a,0,0.55);
    }
  }
  function traveler(x,z,n,yaw=0,withBag=true) {
    const skin = [0xe2ae89,0x97644a,0xe8bc94,0xc48662][n%4];
    const jacket = [navy,white,0x456774,0xe29945,0x6578a4,0x924056,0x483c42][n%7];
    shade(x,z,3.6,3.4,0.53);
    const pants=[ink,0x304358,0x524643,0x233140,0x797369][n%5];
    const walking=withBag && n%3!==1;
    local(x,2.15,z,yaw+((n%7)-3)*0.064,()=>{
      for(const side of [-1,1]) {
        const stride=walking?side*0.97:side*0.16;
        const knee=stride*0.5+0.18;
        part(sphere,side*0.51,3.25,knee/2,1.08,2.99,1.22,pants,0,0,-knee/2);
        part(sphere,side*0.51,1.45,(knee+stride)/2,0.83,2.68,0.97,pants,0,0,(knee-stride)/2);
        part(shell,side*0.51,0.28,stride+0.29,0.9,0.53,1.55,0x202226);
        const elbow=withBag && side===1?-0.43:-stride*0.64;
        part(sphere,side*1.28,5.86,elbow/2,0.73,2.32,0.87,jacket,0,side*0.12,-elbow*0.52);
        part(sphere,side*1.46,4.42,elbow+0.18,0.62,1.87,0.67,jacket,0,0,0.18);
        part(sphere,side*1.48,3.57,elbow+0.31,0.55,0.86,0.58,skin);
      }
      part(shell,0,5.42,0,2.27,3.1,1.54,jacket,0,0,0.07);
      part(sphere,0,6.58,0.07,2.87,1.02,1.7,jacket);
      round(0,7.12,0.12,0.81,0.9,0.81,skin);
      if(n%3===0) {
        part(sphere,0,5.55,-1,2.25,3.15,1.14,0x39424b);
        for(const side of [-1,1]) box(side*0.82,5.77,0.62,0.24,2.45,0.23,ink);
      }
      if(n%4===1) part(sphere,0,7.76,-0.52,1.67,2.43,1.15,0x97704c);
      part(sphere,0,7.9,0.22,1.5,1.96,1.65,skin);
      part(sphere,0,8.38,0.05,1.64,1.25,1.81, n%3?0x382a25:0x97704c);
      if(withBag) {
        box(1.65,2,-1.12,0.36,3.55,0.36,steel,0,0,0.44);
        part(shell,1.65,1.8,-1.96,2.45,3.2,1.7,colors[n%6],0,0,0.35);
        part(shell,1.65,1.8,-1.96,2.49,3.23,0.14,ink,0,0,0.35);
        for(const dx of [0.8,2.5]) round(dx,0.3,-2.22,0.67,0.42,0.67,ink,0,pi/2);
      }
    });
  }
  // Tiled floor, contrasting border inlays and glazed clerestory.
  box(470,2.015,303,507,0.05,285,0xe9e8e3);
  for(let x=220;x<724;x+=10) box(x,2.06,302,0.14,0.05,280,0xb8c3cb);
  for(let z=161;z<444;z+=10) box(470,2.06,z,506,0.05,0.14,0xb8c3cb);
  for(const x of [290,435,505,650]) {
    box(x,2.1,303,3,0.09,283,aluminium);
    box(x+2.2,2.1,303,0.5,0.09,283,0x738999);
  }
  for(const z of [221,230,302,328,430]) box(470,2.1,z,355,0.08,1.6,aluminium);
  for(const z of [352,378,404]) for (const side of [-1,1])
    box(458+side*2,2.19,z,1.8,0.08,7,0x8098aa,-side*0.75);
  box(470,18,160,508,32,2,0x74a3b9);
  for(const y of [4,15,26,34]) box(470,y,160,508,1.6,4,white);
  for(let x=220;x<=720;x+=12.5) box(x,18,161,0.85,32,2,aluminium);
  // Steel ribs at the back edge of the cutaway and clerestory lights.
  for (let x=220;x<720;x+=25) {
    box(x,22,163,1.8,40,1.8,white);
    for(let i=0;i<7;i++) {
      const a = (i+0.5)*pi/14;
      box(x,35+17*Math.sin(a),181-17*Math.cos(a),1.35,4.2,1.4,white,0,0,a);
    }
  }
  for(let i=0;i<7;i++){
    const a=(i+0.5)*pi/14;
    box(470,35+18*Math.sin(a),181-18*Math.cos(a),507,4.3,0.8,aluminium,0,0,a);
    if(i%2===1) box(470,35+16*Math.sin(a),181-16*Math.cos(a),506,0.6,0.8,0xfff2ce);
  }
  box(470,52,181,506,1.6,2.2,aluminium);
  // Skylights and cantilevered soffit above the rear glazing.
  box(470,52.7,192,506,1.6,22,0x74a3b9);
  for(let x=220;x<=720;x+=25) {
    box(x,51.8,192,1.5,2.3,23,white);
    box(x,50.58,192,0.58,0.25,21,0xfff2ce);
  }
  box(470,52,203,506,2.7,1.4,white);
  box(470,50.48,203,506,0.35,0.77,0xfff2ce);
  box(470,47,169,506,1.6,2.2,white);
  for(const x of [217,723]) box(x,11,302,4,19,284,glass);
  for(const z of [223,329,436]) for(const x of [297,413,527,643]) {
    shade(x,z,8,8);
    round(x,20,z,3.8,36,3.8,white);
    round(x,5,z,4.1,6,4.1,steel);
    round(x,35,z,4.5,0.82,4.5,0xfff2ce);
    for(const side of [-1,1]) box(x+side*4,37,z,1.4,13,1.6,white,0,-side*0.8);
    for (const y of [4,31,36]) round(x,y,z,4.3,1,4.3,steel);
    round(x,38,z,8.5,1.3,8.5,aluminium);
    round(x,37,z,7.4,0.8,7.4,white);
  }
  for(const x of [302,364,413,527,575,638]) planter(x,335);

  // Continuous racetrack conveyors with individual rubber plates and metal edging.
  at("baggage-services",(x,z)=>{
    box(x,6,z,19,7,10,blue);
    box(x,9.5,z,20,1,11,white);
    box(x,13,z,1,6,1,ink);
    board("Bag help",x,17,z,22,6);
    traveler(x,z-7,1,0,false);
  });
  baggageBelts.forEach(({x,y:z},j)=>{
    for(let dz=-27;dz<=27;dz+=9) shade(x,z+dz,25,21,0.4);
    function track(y,w,h,color) {
      box(x,y,z,w,h,52,color);
      for(const dz of [-26,26]) round(x,y,z+dz,w,h,w,color);
    }
    track(2.35,32,0.4,0x4b525b);
    track(3.2,29.5,2,ink);
    track(5,32,2.5,steel);
    track(6.3,32.6,0.6,white);
    track(6.68,31,0.4,ink);
    track(7.7,15.5,2.6,aluminium);
    track(9,14,0.48,0x8398a9);
    for(let i=-5;i<=5;i++) box(x,9.28,z+i*5,13.6,0.09,0.13,ink);
    for(const side of [-1,1]) {
      box(x+side*15.99,4.83,z,0.12,0.68,51,ink);
      box(x+side*15.99,5.46,z,0.15,0.18,51,0xfff2ce);
      for(let dz=-25;dz<=25;dz+=5) box(x+side*16,4.24,z+dz,0.13,2.3,0.12,ink);
    }
    for(const side of [-1,1]) {
      for(let i=0;i<26;i++) box(x+11.5*side,6.9,z-25+i*2,7.6,0.4,1.84,0x414b58);
      for(let i=0;i<22;i++) {
        const a = (i+0.5)*pi/22;
        box(x+11.5*Math.cos(a),6.9,z+side*(26+11.5*Math.sin(a)),7.6,0.4,1.52,0x414b58,-a*side);
      }
      box(x+side*6.6,9.4,z,0.5,0.4,51,steel);
      box(x+side*3,11,z,0.8,4,0.8,ink);
      box(x+side*6.3,20,z,0.32,15,2.4,steel);
    }
    const number="0"+(j+1);
    box(x,20,z,12.5,16,2,0x101926);
    for(const side of [-1,1]) {
      const yaw=side===1?0:pi;
      sign("BAGGAGE",x,25.7,z+side*1.05,12,3.8,"#172437","#e6f5ff",yaw);
      sign(number,x,18,z+side*1.05,12,11.65,"#101926","#ffda78",yaw);
      box(x,23.73,z+side*1.08,11.9,0.13,0.1,0xfff2ce);
      sign("BELT   "+number,x,4.84,z+side*42.14,6,1.78,"#101926","#ffda78",yaw);
    }
    for(let k=0;k<6;k++) local(x+(k%2?11.5:-11.5),7.2,z-25+k*10,k*0.33,()=>{
      part(shell,0,1.4,0,4.2,2.8,6.3,colors[(j+k)%6]);
      for(let dx=-1.5;dx<=1.5;dx+=0.6)
        box(dx,2.79,0,0.21,0.14,5.24,colors[(j+k)%6]);
      box(0,1.4,0,4.35,0.27,6.4,ink);
      box(0,1.5,3.3,1.8,0.5,0.48,ink);
      for (const dx of [-1.45,1.45]) round(dx,0.42,-3.19,0.83,0.4,0.83,ink,0,pi/2);
    });
    for(let i=0;i<5;i++) traveler(x+(i%2?22:-22),z-24+i*11,j*5+i,i%2?-pi/2:pi/2,i%3===0);
  });
  at("arrivals-hall",(x,z)=>{
    for(const side of [-1,1]) round(x+side*19,14,z,1,24,1,steel);
    board("Arrivals   \u2193",x,25,z,41,8);
  });

  // Check-in islands, scales, queue barriers and staffed desks.
  at("departures-hall",(cx,signZ)=>{
    const z=signZ+6;
    [cx-114,cx,cx+114].forEach((center,row)=>{
      const letter = "ABC"[row];
      shade(center,z,65,20,0.65);
      box(center,3,z,92,1,19,0xacbac6);
      box(center,17,z-7,93,1,2,steel);
      box(center,23,z-5,94,1.4,9,aluminium);
      box(center,22.65,z-0.42,93,0.48,0.18,0xfff2ce);
      for(const dx of [-45,45]) {
        box(center+dx,13,z-6,1.3,20,4,steel);
        box(center+dx,12,z-3.9,0.62,15,0.25,0xfff2ce);
      }
      for(let i=0;i<6;i++) {
        const x=center+i*15-37.5;
        box(x,6,z,9.7,6,9,white);
        box(x,6,z+4.5,9.4,5,0.6,navy);
        box(x,8.71,z+4.7,9.4,0.24,0.27,0xfff2ce);
        for(let k=-4;k<=4;k++) box(x+k,6,z+4.84,0.13,4.7,0.18,steel);
        box(x,9.4,z,10.4,0.8,9.7,aluminium);
        box(x+2,11,z,0.43,2.2,0.52,steel);
        box(x+2,12,z,4,2.6,0.43,ink);
        box(x+2,12,z+0.24,3.72,2.27,0.14,glass);
        box(x-2,10.28,z+2,2.9,0.83,2.4,ink);
        box(x-2,10.71,z+2,2.5,0.09,1.94,blue);
        box(x+7,4.3,z,4.7,2,18,steel);
        box(x+7,5.4,z,4.1,0.4,17,ink);
        for(let k=0;k<7;k++) box(x+7,5.62,z+2+k,4,0.09,0.16,steel);
        if(i%3!==1) part(shell,x+7,6.78,z+4,3.4,2.35,5.3,colors[(row+i)%6]);
        box(x,12,z-7,0.64,18,0.64,steel);
        board(letter+" 0"+(i+1),x,19,z-7,12,6,i%3?"#155991":"#00406d");
        traveler(x,z-6.1,1,0,false);
        if(i%3!==1) traveler(x,z+10,5*i+row,pi);
      }
      for(const side of [-1,1]) round(center+side*21,21,z-6,0.88,18,0.88,steel);
      board("Check-in   "+letter,center,27,z-6,45,8);
      for(let i=0;i<7;i++) {
        const x = center-42+i*14;
        for(const dz of [16,30,44]) {
          round(x,2.45,z+dz,2,0.5,2,ink);
          round(x,4.8,z+dz,0.39,5,0.39,steel);
          round(x,6.98,z+dz,0.73,1.16,0.73,ink);
        }
        box(x,6.6,z+30,0.35,0.88,28,navy);
        for(let n=0;n<(i+row)%4;n++) traveler(x+7,z+20+n*9,5*row+i+n,pi);
      }
    });
  });
  at("security-screening",(cx,z)=>{
    for(let i=-4;i<=4;i++) {
      const x=cx+i*34;
      box(x-8,5,z,10,6,40,steel);
      box(x-8,8,z,9,1,40,ink);
      for(const dz of [-14,-8,10,16]) box(x-8,9,z+dz,7,1,5,aluminium);
      box(x-8,12,z,11,11,12,white);
      box(x-8,11,z,8,7,12.3,ink);
      for (const dx of [2,12]) box(x+dx,10,z,1.6,16,6,glass);
      box(x+7,18,z,12,2,6,navy);
      box(x+7,18,z+3.1,5,0.66,0.3,0x00ed99);
      traveler(x+7,z+12,i+5,pi,false);
    }
    board("\u2191   Security",cx,25,z,51,10,"#14263a","#ffda60");
  });

  // Open-front shops and service booths along the perimeter.
  const shops = [
    ["service-lounges","Lounge",0x465673],["service-prayer-rooms","Prayer room",0x287470],
    ["duty-free-main","Duty Free",0x28324c],["restroom-dep-west","Restrooms",blue],
    ["food-west-wing","Cafe",0x946142],["medical-arr","First aid",0x078677],
    ["service-currency-exchange","Exchange",0x424883],["service-car-rental","Car rental",blue],
  ];
  for(const [id,label,color] of shops) at(id,(x,z)=>{
    const side = x<470 ? 1 : -1;
    shade(x,z,43,38);
    box(x,2.4,z,53,0.6,47,0xc9ced1);
    box(x,12,z-22,54,20,2,glass);
    box(x-side*26,12,z,1.6,20,45,white);
    for(const dx of [-25,25]) round(x+dx,12,z+20,1.4,20,1.4,steel);
    for(const dz of [-22,22]) box(x,22,z+dz,54,6,2,color);
    for(const dx of [-26,26]) box(x+dx,22,z,2,6,45,color);
    box(x,24,z-15,55,2,16,white);
    sign(label,x,22,z+23.1,41,6);
    sign(label,x+side*27.1,22,z,36,6,"#102943","white",side*pi/2);
    for (let i=-2;i<=2;i++) {
      box(x+i*9,10,z-19,8.6,13,3,aluminium);
      for(const y of [6,10,14]) box(x+i*9,y,z-17,8,2.4,1.4,colors[i+2]);
    }
    if (label==="Cafe" || label==="Lounge") {
      for(const dx of [-14,5]) for(const dz of [-5,12]) {
        round(x+dx,5,z+dz,1.4,5,1.4,steel);
        round(x+dx,7.5,z+dz,9,0.8,9,wood);
        for(const d of [-7,7]) round(x+dx+d,4.42,z+dz,4.2,4,4.2,color);
      }
    } else {
      box(x,6,z+4,35,7,8,color);
      box(x,9.5,z+4,36,1,9,wood);
      for(const dx of [-10,10]) box(x+dx,12,z+4,5,4,0.7,ink);
    }
    if(label==="First aid") {
      box(x,26,z-15,13,1,4,0xd24546);
      box(x,26,z-15,4,1,13,0xd24546);
    }
    planter(x+side*19,z+16);
  });

  at("service-charging-stations",(x,z)=>{
    for (const cx of [x,350,470,576]) for(let i=-2;i<=2;i++) {
      const sx = cx+i*5.7;
      box(sx,4,z,1,4,1,steel);
      box(sx,5,z,5.2,1,5.4,navy);
      box(sx,7.5,z-2.6,5.2,5,0.7,navy,0,0,-0.15);
      box(sx+2.7,6.6,z,0.38,0.48,4,steel);
    }
    board("Charge",x,12,z,14,4);
  });
  at("info-desk",(x,z)=>{
    round(x,6,z,24,7,24,blue);
    round(x,9.5,z,25,1,25,white);
    round(x,10,z,17,0.5,17,steel);
    round(x,13,z,1,6,1,ink);
    board("Information",x,17,z,25,6);
  });
  for(const [id,text] of [["service-atms","ATM"],["service-wifi","Wi-Fi"],["service-accessibility","Assistance"]]) {
    at(id,(x,z)=>{
      for(const dx of (text==="ATM"?[-9,0,9]:[0])) {
        box(x+dx,8,z,7.5,12,5,white);
        box(x+dx,9,z+2.6,6,6,0.4,glass);
        box(x+dx,6,z+3.5,6,0.6,2,steel);
      }
      board(text,x,15,z,20,5);
    });
  }
  // Sliding glass entries below the outside drop-off canopy.
  for(const x of [310,470,620]) {
    box(x,18,444,43,3,3,aluminium);
    for(const dx of [-20,-9,9,20]) box(x+dx,10,444,1,16,2,white);
    for(const dx of [-14.5,14.5]) {
      box(x+dx,10,444,10,14,0.9,0x83b4c7);
      box(x+dx,8,444,10,1.2,1.2,blue);
    }
  }
  for(let i=0;i<30;i++) {
    traveler(334+i*10,309+(i*13)%16,i,i%2?1.6:-1.5);
    if(i%2===0) traveler(438+(i*17)%63,338+i*3.5,i,pi);
  }
}
