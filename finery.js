"use strict";

// 花簪和耳坠分别合并成一个静态网格。尺寸以毫米计，左右使用同一局部坐标系。
function buildFinery(T,head,side) {
  const {PI,sin,cos,abs}=Math;
  const tau=2*PI;
  const main=side<0;
  const metal=new T.MeshPhongMaterial({
    vertexColors:true,side:T.DoubleSide,shininess:44,specular:0x7a8496,emissive:0x0a0c14
  });
  const pos=[],rgb=[],faces=[];
  const color=new T.Color();
  function surface(m,n,fn) {
    for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
      const [x,y,z,hue,value=1]=fn(i/m,j/n);
      const b=pos.length/3;
      pos.push(.001*x,.001*y,.001*z);
      color.setHex(hue);
      rgb.push(value*color.r,value*color.g,value*color.b);
      if(i && j) faces.push(b-m-2,b-m-1,b,b-m-2,b,b-1);
    }
  }
  function finish(parent) {
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,metal);
    parent.add(mesh);
    pos.length=rgb.length=faces.length=0;
  }
  const silver=0xb9c9e3, gold=0xe1b987, ice=0xaff4ff;
  // 细金丝沿弧线弯折，曲线切线决定金属丝的截面方向。
  function wire(x,y,z,X,Y,Z,bow,r=.53,hue=silver) {
    const dx=X-x,dy=Y-y,k=1/Math.hypot(dx,dy);
    surface(5,bow?10:2,(u,t)=>{
      const h=4*bow*t*(1-t),slope=4*bow*(1-2*t)*k;
      const w=r*cos(u*tau)*k/Math.sqrt(1+slope*slope);
      return [x+t*dx-h*dy*k-w*(dy+dx*slope),y+t*dy+h*dx*k+w*(dx-dy*slope),z+t*(Z-z)+r*sin(u*tau),hue,.62+.39*cos(u*tau)];
    });
  }
  function jewel(x,y,z,r,h,hue=ice,pear=false) {
    surface(r>3?12:7,r>3?9:5,(u,v)=>{
      const width=r*sin(PI*v)*(pear ? .88-.46*cos(PI*v):1);
      const flash=Math.max(0,sin(PI*v)*sin(tau*u-.5)+.4*cos(PI*v));
      return [x+width*cos(tau*u),y+h*cos(PI*v),z+width*sin(tau*u),hue,.48+.38*v+flash**16*.77];
    });
  }
  // 贝母花瓣以弧面内收，瓣缘翻卷。银叶有尖端和浅色中脉。
  function petal(x,y,z,angle,r,width,curl,leaf=false) {
    const c=cos(angle),s=sin(angle);
    surface(6,6,(u,t)=>{
      const q=2*u-1;
      const reach=t*r*(leaf ? 1:1-.078*cos(2*PI*q)*t*t);
      const w=q*width*(sin(t*PI)**(leaf ? .83:.55))*(leaf ? 1:.55+.82*t)+
        (leaf ? .42*width*sin(PI*t)*cos(4*angle):0);
      const fold=leaf ? .22*(1-abs(q)) : .23*q*q-.12*sin(3*PI*u);
      const depth=curl*t*t+width*fold*sin(PI*t)+.42*sin(t*PI)*cos(6*PI*u);
      const value=leaf ? (q===0 ? 1:.41+.23*q) : .17+.65*t+.22*q*q+.09*cos(6*PI*u);
      return [x+c*reach-s*w,y+s*reach+c*w,z+depth,leaf?0xabc3df:0xe1e5fc,value];
    });
  }
  function blossom(x,y,z,r,phase) {
    for(let i=0;i<5;i++) {
      const a=phase+i*tau/5;
      if(r>14) petal(x,y,z-1,a+.63,r*.86,r*.36,.14*r);
      petal(x,y,z,a,r*(1+.09*sin(a)),.46*r,.36*r);
    }
    if(r>9) for(let i=0;i<7;i++) {
      const a=i*tau/7;
      jewel(x+r*.224*cos(a),y+r*.224*sin(a),z+r*.235,r*.071,r*.082,gold);
    }
    jewel(x,y,z+.26*r,.167*r,.18*r,ice);
  }

  const pin=new T.Group();
  head.add(pin);
  pin.position.set(side*.087,main ? .174:.18,.039);
  pin.rotation.y=side*.54;
  const scale=main ? 1:.77;
  pin.scale.set(scale*side,scale,scale);
  wire(-10,0,-6,52,9,-3,2,1.15);
  wire(8,3,-3,47,9,-3,13,.78);
  wire(4,-6,1,36,-8,0,-9,.68);
  wire(2,-3,2,28,-12,0,-11,.61);
  wire(2,0,0,36,-8,0,-2,.83,gold);
  for(const [a,r,w] of [[.08,42,4.7],[.45,36,6.7],[.81,34,4.7],[1.28,31,4],
      [2.25,32,5],[2.63,27,4],[-.51,32,5],[-1.01,27,4.3],[-1.5,23,3.6]]) {
    petal(0,0,-2,a,r,w,3.8,true);
  }
  blossom(-13,16,5,10,1.45);
  wire(-2,8,3,16,30,2,2,.58);
  jewel(16,30,2,2.2,2.2);
  jewel(28,19,1,1.64,1.64);
  jewel(38,17.6,-2,1.42,1.42,gold);
  blossom(18,7,6,9,.4);
  blossom(0,0,9,17,.55);
  jewel(52,9,-3,2.4,2.4);
  for(const [x,y,z,h] of [[47,9,-3,main?48:34],[36,-8,0,main?62:44],[23,-9,1,35]]) {
    wire(x,y,z,x+3,y-h,z-7,1,.86);
    jewel(x+2.35,y-h*.45,z-3,1.87,2.05);
    jewel(x+3,y-h,z-7,1.92,1.8,gold);
    jewel(x+3,y-h-7,z-7,3.7,6.9,ice,true);
  }
  finish(pin);

  const drop=new T.Group();
  head.add(drop);
  drop.position.set(side*.077,.056,.026);
  blossom(0,0,-1,5.4,.4);
  jewel(0,0,1,2.62,2.61);
  wire(0,-2,0,0,-13,0,0,.91);
  for(const d of [-1,1]) {
    wire(0,-12,0,0,-30,0,d*5.4,.74);
    wire(0,-29,0,0,-52,0,d*7.4,.71,gold);
  }
  jewel(0,-21,0,2.9,4.6,0xc3e8ff,true);
  jewel(0,-29,0,2.5,2.3,gold);
  jewel(0,-42.2,0,5.75,10.2,0xc4e4ff,true);
  jewel(0,-53,0,1.7,2);
  finish(drop);
  return drop;
}
