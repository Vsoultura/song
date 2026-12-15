"use strict";

// 与人物共用世界坐标。冰晶、鎏金纹饰、发光镶线分别合批，流苏复用顶点。
function buildSpirit(THREE) {
  const group=new THREE.Group();
  group.position.y=-.021;
  const vertex=new THREE.Color();
  function batch() {
    const points=[], colors=[];
    function point(v,c) {
      points.push(...v);
      vertex.setHex(c);
      colors.push(vertex.r,vertex.g,vertex.b);
    }
    function quad(a,b,c,d,p,q=p) {
      point(a,p); point(b,q); point(c,q);
      point(c,q); point(d,p); point(a,p);
    }
    function finish(material) {
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
      g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      if (!material.isMeshBasicMaterial) g.computeVertexNormals();
      group.add(new THREE.Mesh(g,material));
    }
    return {quad,finish};
  }
  const ice=batch(), silver=batch(), light=batch();
  const white=0xedfcff, cyan=0x67faff, blue=0x3e8dcc, gold=0xffda98;
  const satin=0xb6cbe5, shade=0x5078a0, jade=0x208f95;
  const sections=[[-.705,.045],[-.42,.061],[.65,.057],[.906,.048],[1.19,0]];
  for(let i=1;i<sections.length;i++) {
    const [a,wa]=sections[i-1], [b,wb]=sections[i];
    for(const sx of [-1,1]) for(const sy of [-1,1]) {
      const at=(z,w,u)=>[w*sx*u,sy*w*(.36-.31*u),z];
      function line(layer,from,to,c1,c2) {
        layer.quad(at(a,wa,from),at(a,wa,to),at(b,wb,to),at(b,wb,from),c1,c2);
      }
      line(light,0,.04,white,cyan);
      line(ice,.04,.79,sx*sy>0 ? 0x99ebff : 0x67b4f4,blue);
      line(ice,.79,.94,blue,cyan);
      line(light,.94,1,cyan,white);
      light.quad(at(a,wa,1),[sx*wa,0,a],
                 [sx*wb,0,b],at(b,wb,1),white);
    }
  }

  // 多面玉饰：分段横截面同时生成正面、背面和弧形反光。
  function crystal(z0,profiles,n=10) {
    function p(j,k) {
      const [z,w,h]=profiles[j];
      const ang=k*Math.PI*2/n;
      return [Math.cos(ang)*w,Math.sin(ang)*h,z0+z];
    }
    for(let j=1;j<profiles.length;j++) for(let k=0;k<n;k++) {
      silver.quad(p(j-1,k),p(j-1,k+1),p(j,k+1),p(j,k),
        profiles[j-1][3],profiles[j][3]);
    }
  }
  crystal(0,[[-1.12,0,0,gold],[-1.09,.041,.041,satin],[-1.064,.036,.036,white],
    [-1.048,.025,.025,gold],[-1.041,.019,.019,shade],[-.807,.019,.019,satin],
    [-.792,.032,.032,gold],[-.754,.05,.038,white],[-.678,.063,.041,satin],
    [-.552,.028,.023,shade],[-.47,0,0,gold]]);
  for(let i=0;i<8;i++) {
    crystal(-1.037+.031*i,[[-.005,.019,.019,satin],[0,.022,.022,i%3===0?gold:white],
      [.005,.019,.019,shade]]);
  }
  // 以两重向后卷起的云纹围住主石。
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    for(const offset of [0,.055]) {
      const profile=[[.013,.031,-.73,.034],[.071,.041,-.664,.048],
        [.109,.027,-.656,.03],[.148,.018,-.684,.022],
        [.169,.031,-.742,.013],[.161,.037,-.776,0]];
      const section=(i,side)=>{
        const [x,y,z,r]=profile[i];
        const s=offset ? .71:1;
        return [x*sx*s,(y+(side===0 ? .014:0))*sy*s,z+side*r-offset];
      };
      for(let j=1;j<profile.length;j++) {
        silver.quad(section(j-1,-1),section(j-1,0),section(j,0),section(j,-1),shade,white);
        silver.quad(section(j-1,0),section(j-1,1),section(j,1),section(j,0),white,gold);
      }
    }
    silver.quad([sx*.074,0,-.709],[sx*.079,sy*.033,-.627],
      [sx*.035,sy*.022,-.374],[sx*.052,0,-.565],satin,gold);
    light.quad([sx*.017,sy*.021,.54],[sx*.029,sy*.015,.67],
      [0,sy*.017,.866],[sx*.024,sy*.016,.67],gold,cyan);
    light.quad([0,sy*.023,.632],[sx*.015,sy*.021,.708],
      [0,sy*.022,.789],[0,sy*.024,.708],cyan,white);
  }
  crystal(-.7,[[-.099,0,0,white],[-.045,.07,.06,gold],
    [0,.086,.068,shade],[.034,.072,.061,gold],[.106,0,0,satin]],8);
  crystal(-.7,[[-.061,0,0,jade],[-.035,.084,.072,white],
    [0,.095,.079,0x2af3f1],[.028,.086,.071,jade],[.054,0,0,white]],8);
  const material={vertexColors:true,side:THREE.DoubleSide};
  silver.finish(new THREE.MeshPhongMaterial({...material,shininess:75,specular:0xbddffc}));
  ice.finish(new THREE.MeshBasicMaterial({...material,transparent:true,opacity:.81,depthWrite:false}));
  const shine=new THREE.MeshBasicMaterial({...material,transparent:true,depthWrite:false});
  light.finish(shine);

  const tail=new THREE.BufferGeometry(), indices=[], colors=[];
  const rows=17, strands=11;
  const pos=new THREE.BufferAttribute(new Float32Array(rows*strands*6),3);
  for(let i=0;i<strands;i++) for(let j=0;j<rows;j++) {
    const k=(i*rows+j)*2;
    if (j) indices.push(k-2,k-1,k,k,k-1,k+1);
    vertex.setHex(j<2?gold:i%4===0?white:i%2===0?satin:0x71cce3);
    for(let s=0;s<2;s++) colors.push(vertex.r,vertex.g,vertex.b);
  }
  tail.setAttribute("position",pos);
  tail.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  tail.setIndex(indices);
  const tassel=new THREE.Mesh(tail,new THREE.MeshBasicMaterial(material));
  tassel.frustumCulled=false;
  group.add(tassel);
  function update(t,speed,cast) {
    shine.opacity=.85+.09*Math.sin(4*t)+.06*cast;
    for(let i=0;i<strands;i++) {
      let x=0,y=-.02,z=-.822;
      for(let j=0;j<rows;j++) {
        const k=2*(i*rows+j), u=j/(rows-1);
        const wave=t*4-u*6+i*.09;
        const pitch=.34+.88*u+.46*speed+.28*Math.sin(wave);
        const ds=.0145+.001*(i%4);
        x+=ds*(.1*Math.cos(wave*.71)+u*(i-5)*.033);
        y-=ds*Math.cos(pitch+u*(i-5)*.048);
        z-=ds*Math.sin(pitch);
        const r=.0038*(1-u*u);
        pos.setXYZ(k,x-r,y-r,z+r);
        pos.setXYZ(k+1,x+r,y+r,z-r);
      }
    }
    pos.needsUpdate=true;
  }
  update(0,0,0);
  return {group,update};
}
