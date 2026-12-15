"use strict";

// 共用一张离屏网格。各姿势分别绑定发束、袖口、裙裾，骨架和道具不受风力影响。
function createCostume() {
  const canvas=document.createElement("canvas");
  const still=matchMedia("(prefers-reduced-motion: reduce)");
  let gl, program, vertices, indices, disabled=false;
  const poses=new Map();
  const side=48, stride=side+1, count=stride*stride;
  const data=new Float32Array(count*6);
  const joints=20;
  const chains=Array.from({length:6},()=>new Float32Array((joints+1)*4));
  let last=-1, phase=0;

  function smooth(a,b,x) {
    const p=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return p*p*(3-2*p);
  }

  // 每条链在横风方向、景深方向上由前一节牵引。阵风从根部传到末端。
  function simulate(t,boost) {
    if (t===last) return;
    const cold=last<0 || t<last || t-last>.25;
    if (cold) {
      phase=t-2;
      for (const q of chains) q.fill(0);
    }
    const elapsed=cold ? 2:t-last;
    const steps=Math.ceil(elapsed*90);
    const dt=elapsed/steps;
    for (let k=0;k<steps;k++) {
      phase+=dt*(1+.47*boost);
      for (let j=0;j<chains.length;j++) {
        const q=chains[j];
        const a=phase*(4.4-.66*(j%3))+j*.91;
        q[0]=(Math.sin(a)+.24*Math.sin(a*1.77))*(1+.5*boost)-.58*boost;
        q[1]=Math.cos(a*.93+.7*j)*(1+.38*boost);
        for (let i=4;i<q.length;i+=4) {
          q[i+2]+=dt*(300*(q[i-4]-q[i])-23*q[i+2]);
          q[i+3]+=dt*(300*(q[i-3]-q[i+1])-23*q[i+3]);
          q[i]+=q[i+2]*dt;
          q[i+1]+=q[i+3]*dt;
        }
      }
    }
    last=t;
  }

  function bind(photo,pose) {
    const caster=pose==="caster", reverse=pose==="reverse";
    const approach=pose==="approach", front=caster || approach;
    const nodes=[];
    for (let i=0;i<count;i++) {
      const x=(i%stride)/side, y=Math.floor(i/stride)/side;
      const dir=front ? (x<.5 ? -1:1):reverse ? 1:-1;
      const d=dir===1 ? 1-x:x;
      const span=front ? .40:reverse ? .58:.60;
      const edge=1-d/span;
      // 前视图以剑柄上方为界，两侧斜视图跟随各自的剑身斜率。
      const end=approach ? .69:caster ? .91:reverse ? Math.min(.782,.85-.23*d):.737+.15*d;
      let weight=smooth(0,.94,edge)*smooth(end,end-.138,y)*smooth(.033,.127,y);
      if (front) weight*=.63;
      if (caster && dir>0) weight*=smooth(.073,.16,Math.abs(y-.417));
      if (approach && dir<0) weight*=smooth(.222,.338,y);
      const hair=1-smooth(.246,.396,y), skirt=smooth(.38,.627,y);
      const joint=Math.max(0,edge)*joints;
      nodes.push({i:Math.min(joints-1,Math.floor(joint))*4, f:joint===joints ? 1:joint%1,
        chain:front && dir>0 ? 3:0, dir, weight, hair, skirt});
    }
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    try {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
    } catch (e) {
      gl.deleteTexture(texture);
      throw e;
    }
    const rig={texture,nodes};
    poses.set(pose,rig);
    return rig;
  }

  function sample(node,j) {
    const a=chains[node.chain], b=chains[node.chain+1], c=chains[node.chain+2];
    return b[j]+(a[j]-b[j])*node.hair+(c[j]-b[j])*node.skirt;
  }

  function mesh(nodes) {
    for (let k=0;k<count;k++) {
      const n=nodes[k], i=n.i, j=k*6;
      const up=sample(n,i)*(1-n.f)+sample(n,i+4)*n.f;
      const z=sample(n,i+1)*(1-n.f)+sample(n,i+5)*n.f;
      const x=(k%stride)/side, y=Math.floor(k/stride)/side;
      data[j]=x+n.dir*n.weight*(.012*z-.004*up*up);
      data[j+1]=y+n.weight*(.039+.012*n.hair)*up;
      data[j+2]=n.weight*z*.046;
      data[j+3]=x;
      data[j+4]=y;
      // 用相邻顶点的深度差计算布面随转折变化的月光。
      data[j+5]=1+(k%stride ? (data[j+2]-data[j-4])*4:0);
    }
  }

  function setup() {
    if (!gl) gl=canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:true});
    if (!gl) return false;
    program=gl.createProgram();
    function shader(type,source) {
      const s=gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      gl.attachShader(program,s);
      gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,`
      attribute vec3 p;
      attribute vec2 uv;
      attribute float light;
      varying vec2 coords;
      varying float shine;
      void main(){
        gl_Position=vec4((p.xy-.5)*vec2(1.8,-1.8),p.z,1.+p.z);
        coords=uv;
        shine=light;
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform sampler2D photo;
      varying vec2 coords;
      varying float shine;
      void main(){
        vec4 c=texture2D(photo,coords);
        gl_FragColor=vec4(min(c.rgb*shine,vec3(c.a)),c.a);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    vertices=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    function attribute(name,size,offset) {
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,size,gl.FLOAT,false,24,offset);
    }
    attribute("p",3,0);
    attribute("uv",2,12);
    attribute("light",1,20);
    const faces=new Uint16Array(side*side*6);
    for (let y=0;y<side;y++) for(let x=0;x<side;x++) {
      const i=y*stride+x;
      faces.set([i,i+1,i+stride,i+1,i+stride+1,i+stride],(y*side+x)*6);
    }
    indices=gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
    return true;
  }

  function draw(ctx,photo,pose,t,boost,height) {
    if (!disabled && !still.matches && photo.naturalWidth) {
      try {
        if ((program || setup()) && !gl.isContextLost()) {
          const rig=poses.get(pose) || bind(photo,pose);
          const w=photo.naturalWidth,h=photo.naturalHeight;
          const size=height<420 ? 576:height<690 ? 832:1120;
          if (canvas.width<size) canvas.width=canvas.height=size;
          const width=Math.round(size*Math.min(1,w/h));
          gl.viewport(0,0,width,size);
          simulate(t,boost);
          mesh(rig.nodes);
          gl.bindTexture(gl.TEXTURE_2D,rig.texture);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
          gl.drawElements(gl.TRIANGLES,side*side*6,gl.UNSIGNED_SHORT,0);
          ctx.drawImage(canvas,0,canvas.height-size,width,size,-w/18,-h/18,w/.9,h/.9);
          return;
        }
      } catch (_) {
        // 本地文件或跨域图片可能无法作为 WebGL 纹理读取。
      }
      disabled=true;
      release();
    }
    ctx.drawImage(photo,0,0);
  }

  function release() {
    if (!program) return;
    for (const rig of poses.values()) gl.deleteTexture(rig.texture);
    poses.clear();
    gl.deleteBuffer(indices);
    gl.deleteBuffer(vertices);
    gl.useProgram(null);
    gl.deleteProgram(program);
    program=indices=vertices=null;
    canvas.width=canvas.height=1;
    last=-1;
  }
  return {draw,release};
}
