import * as T from "three";

// Build a skin between ordered cross sections. All stands share the same shapes.
function skin(rows, segments = 28) {
  const points = [], indices = [];
  rows.forEach((point, j) => {
    for (let i = 0; i < segments; i++) {
      const a = 2 * Math.PI * i / segments;
      points.push(...point(Math.cos(a), Math.sin(a)));
      if (!j) continue;
      const b = j * segments + i, c = j * segments + (i+1)%segments;
      indices.push(b-segments, c-segments, b, b, c-segments, c);
    }
  });
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(points,3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function profile(stations) {
  return skin(stations.map(([z,r,y=0]) => (c,s) => [c*r,y+s*r,z]));
}

// The leading edge is rounded and the trailing edge tapers to a thin seam.
function foil(sections, side) {
  return skin(sections.map(([span,front,back,y,thickness]) => (c,s) => [
    side*span, y+side*s*thickness*(1-0.64*c), front+(back-front)*(1+c)/2,
  ]).reverse(), 18);
}

function fin(points, width) {
  const path = new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)));
  const geo = new T.ExtrudeGeometry(path,{depth:width,bevelEnabled:false});
  return geo.translate(0,0,-width/2).rotateY(Math.PI/2);
}

export function aircraftBuilder({part,box,round,sphere}) {
  const fuselage = profile([
    [43,0,-1.1],[43.25,1.05,-1.05],[44,2,-0.91],[45,2.65,-0.72],
    [46.5,3.25,-0.35],[49,3.84,0],[52,4.06,0],[56,4.12,0],
    [98,4.12,0],[102,4,0.1],[106,3.63,0.42],[112,2.65,1.12],
    [118,1.44,1.92],[121,0.67,2.36],[122,0,2.42],
  ]);
  const badge = new T.PlaneGeometry(16,1.64,1,8);
  const positions = badge.attributes.position;
  for(let i=0;i<positions.count;i++) {
    const h=positions.getY(i)+2.5;
    positions.setXYZ(i,positions.getX(i),h,Math.sqrt(4.15**2-h*h));
  }
  badge.computeVertexNormals();
  const wings = [], stabilizers = [];
  for (const side of [-1,1]) {
    wings.push(foil([[2,69,91,6.3,1.22],[6,71,91,6.48,1.04],[13,74.5,91.5,7.13,0.8],
      [22,79,93,8.25,0.54],[33,84.8,94.6,9.72,0.32],[36,86.7,94.9,10.32,0.21],
      [36.3,87.3,94.5,10.55,0.08]],side));
    stabilizers.push(foil([[0,104,115,10.2,0.6],[4,106,115.7,10.6,0.55],
      [14,113.3,117.7,12.4,0.25],[15,114.6,117.6,12.55,0.08]],side));
  }
  const tail = fin([[99,11],[107,14],[117,30],[121.5,30],[118,11]],0.79);
  const stripe = fin([[110.6,19.7],[119.8,23.1],[120.1,24.8],[112.6,22.9]],0.84);
  const winglet = fin([[86.6,10.1],[92.6,15.6],[94.15,15.6],[94.4,10.1]],0.35);
  const engine = profile([[-4.9,2.12],[-5.12,2.39],[-4.9,2.63],[-3.6,2.77],[0.5,2.74],[3.6,2.31],[4,2.02]]);
  const lip = profile([[-4.4,2.06],[-5.1,2.1],[-5.23,2.35],[-5.08,2.59],[-4.62,2.7]]);
  const exhaust = profile([[2.8,2.13],[6.6,1.65],[6.65,1.41],[5,1.3]]);
  const pi = Math.PI, white = 0xf9fbff, silver = 0xb9c6d1, ink = 0x122236;
  return function aircraft(color) {
    const shape = (geo,tint) => part(geo,0,0,0,1,1,1,tint);
    part(fuselage,0,8.8,0,1,1,1,white);
    shape(tail,color);
    shape(stripe,white);
    part(sphere,0,13.04,82,0.69,0.54,0.81,0xe63732);
    part(sphere,0,12.89,94,0.9,0.69,3.7,white);
    part(sphere,0,11.2,121,1.2,1.25,2.65,silver);
    for (const side of [-1,1]) {
      const k = side < 0 ? 0 : 1;
      shape(wings[k],0xd6dfe7);
      shape(stabilizers[k],0xdde6ef);
      part(winglet,side*36,0,0,1,1,1,color);
      part(sphere,side*36.14,10.54,87.51,0.63,0.54,1.05,side>0?0x07946a:0xdb2923);
      // Slat and flap seams follow the wing sweep, taper and dihedral.
      for (const [span, chord, y, run, sweep] of [
        [9.5,74,7.78,8,0.48],[17.5,78,8.27,10,0.48],[27.6,83,9.27,12,0.48],
        [10,88,7.43,10,0.04],[18,89.2,8.26,9,0.15],[28,91.3,9.72,12,0.18],
      ]) box(side*span,y,chord,run,0.12,0.18,0x8d9cac,-side*sweep,side*0.114);
      part(badge,0,8.8,64,1,1,1,"airline",side*pi/2);
      for(const z of [55,72,95]) {
        box(side*4.13,9.06,z,0.035,1.47,0.055,silver);
      }
      // Windshield panes follow the curvature of the nose.
      for (const [x,y,z,w,yaw] of [[0.86,10.9,45.72,1.67,0.31],[2.24,10.9,46.53,1.45,0.88],[3.03,10.9,47.94,1.48,1.27]]) {
        box(side*x,y,z,w,1.24,0.24,ink,-side*yaw,0,0.55);
      }
      for(let i=0;i<31;i++) {
        if ([12,13,14].includes(i)) continue;
        part(sphere,side*4.04,9.53,56+i*1.45,0.27,1.02,0.76,ink);
      }
      for(const z of [53.4,74.1,101.3]) {
        box(side*4.028,9,z,0.12,3.84,1.92,0x7d8da1);
        box(side*4.092,9,z,0.07,3.61,1.72,white);
        box(side*4.14,9.6,z,0.08,0.68,0.52,ink);
      }
      box(side*3.90,7.6,77.8,0.15,0.48,47.5,color);
      for (const x of [11,20,29]) {
        part(sphere,side*x,5.14+x*0.121,90+x*0.126,1.15,1.27,8, silver);
      }
      // Turbofan nacelle, intake rim, fan blades, pylon and rear cone.
      const x = side*13.25;
      box(x,6.5,76,1.3,3.1,9,silver,0,0,-0.13);
      part(engine,x,4.43,73.4,1,1,1,color);
      part(lip,x,4.43,73.4,1,1,1,0xe5e9eb);
      part(exhaust,x,4.43,73.4,1,1,1,0x718291);
      round(x,4.43,79.6,2.96,0.3,2.96,ink,0,0,pi/2);
      part(sphere,x,4.43,80.1,1.7,1.7,3.6,0x606970);
      round(x,4.43,69.1,4.4,0.3,4.4,ink,0,0,pi/2);
      for (let j=0;j<12;j++) {
        const a = pi*j/6;
        box(x+1.14*Math.cos(a),4.43+1.14*Math.sin(a),68.87,1.72,0.12,0.2,0x657180,0,a+0.23);
      }
      part(sphere,x,4.43,68.8,0.92,0.92,1.3,silver);
      round(side*4.7,3.5,85,0.7,5.8,0.7,silver);
      for (const dx of [-0.57,0.57]) round(side*4.7+dx,1.26,85,2.5,0.92,2.5,0x202831,0,pi/2);
      round(side*5.77,1.26,85,1.08,0.2,1.08,silver,0,pi/2);
      round(side*0.85,0.9,53,0.77,0.18,0.77,silver,0,pi/2);
      round(side*0.45,0.9,53,1.8,0.68,1.8,0x202831,0,pi/2);
    }
    round(0,3,53,0.6,5,0.6,silver);
  };
}
