(() => {
  'use strict';
  const instances = new WeakMap();
  const quadVertex = `
    attribute vec2 vertex;
    varying vec2 screen;
    void main() { screen = vertex; gl_Position = vec4(vertex, 0.999, 1.0); }
  `;
  const planetFragment = `
    precision highp float;
    varying vec2 screen;
    uniform vec2 center, viewport;
    uniform float distanceToEarth, angle, latitude, roll, drift, sunlightZ;
    uniform sampler2D dayMap, cloudMap, lightMap;
    const float pi = 3.14159265;
    vec2 coords(vec3 p) {
      p.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p.xy;
      p.yz = mat2(cos(latitude), -sin(latitude), sin(latitude), cos(latitude)) * p.yz;
      return vec2(fract(0.5 + (angle + atan(p.x, p.z))/(2.0*pi)),
                  0.5 - asin(clamp(p.y,-1.0,1.0))/pi);
    }
    void main() {
      vec2 uv = (screen * .5 + .5 - center) * viewport / viewport.y;
      vec3 ray = normalize(vec3(uv, -1.08));
      float along = -distanceToEarth * ray.z;
      float impact = distanceToEarth * length(ray.xy);
      vec3 sun = normalize(vec3(-.86,.38,sunlightZ));
      if (impact > 1.0) {
        float glow = exp(-max(impact-1.0,0.0)/.0025);
        float sunlight = clamp(dot(normalize(vec3(ray.xy,.01)),sun),0.0,1.0);
        gl_FragColor = vec4(.22,.48,.90,glow * (.035+.54*sunlight));
        return;
      }
      float path = along - sqrt(max(1.0-impact*impact,0.0));
      vec3 n = normalize(vec3(0.0,0.0,distanceToEarth) + path * ray);
      vec3 cn = normalize(vec3(0.0,0.0,distanceToEarth) + (along-sqrt(max(1.006-impact*impact,0.0))) * ray);
      vec2 map = coords(n);
      vec3 albedo = texture2D(dayMap,map).rgb;
      float light = dot(n,sun);
      float diffuse = max(light,0.0);
      float lit = smoothstep(-.13,.30,light);
      float night = texture2D(lightMap,map).r;
      float cloud = texture2D(cloudMap,coords(cn)+vec2(drift,0.0)).r;
      float shading = .026+1.12*pow(diffuse,.78);
      vec3 surface = albedo * shading;
      float water = smoothstep(.025,.10,albedo.b-albedo.r);
      float spec = pow(max(0.0,dot(n,normalize(sun-ray))),98.0);
      surface += water * (vec3(.006,.03,.085)*lit + vec3(.20,.25,.29)*spec);
      surface += vec3(1.0,.70,.37) * pow(night,1.03)*.94*(1.0-lit);
      vec3 clouds = vec3(.85,.90,.99)*(.044+.82*pow(max(dot(cn,sun),0.0),.63));
      vec3 color = mix(surface,clouds,clamp(cloud*.9,0.0,.93));
      float rim=pow(1.0-max(0.0,dot(n,-ray)),3.4);
      color += vec3(.11,.24,.48)*rim*(.02+.60*lit);
      gl_FragColor=vec4(color,1.0);
    }
  `;
  const meshVertex = `
    attribute vec3 position, normal, color;
    uniform vec2 center, viewport;
    uniform vec3 spin;
    uniform float depth;
    varying vec3 N, C, P;
    vec3 rotate(vec3 p) {
      p.yz = mat2(cos(spin.x),sin(spin.x),-sin(spin.x),cos(spin.x))*p.yz;
      p.xz = mat2(cos(spin.y),sin(spin.y),-sin(spin.y),cos(spin.y))*p.xz;
      p.xy = mat2(cos(spin.z),sin(spin.z),-sin(spin.z),cos(spin.z))*p.xy;
      return p;
    }
    void main() {
      vec3 v=rotate(position);
      N=rotate(normal); C=color; P=position;
      float w=depth-v.z;
      gl_Position=vec4(v.xy*vec2(viewport.y/viewport.x,1.0)*2.16 + (center*2.0-1.0)*w,
                       w-1.5,w);
    }
  `;
  const meshFragment = `
    precision mediump float;
    varying vec3 N, C, P;
    void main(){
      vec3 n=normalize(N), l=normalize(vec3(-.62,.72,.48));
      float ndl=max(dot(n,l),0.0);
      float shine=pow(max(dot(n,normalize(l+vec3(.0,.0,1.))),0.0),28.0);
      float fill=max(dot(n,normalize(vec3(.55,-.35,.60))),0.0);
      float grain=fract(sin(dot(P*23.,vec3(5.7,8.13,1.73)))*170.4);
      gl_FragColor=vec4(C*(.18+.78*ndl+.28*fill)*(.96+.04*grain)+vec3(.32,.36,.43)*shine,1.0);
    }
  `;
  function compile(gl, vert, frag, cleanup) {
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,source); gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh); gl.deleteShader(sh);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    cleanup.push(()=>gl.deleteProgram(program));
    return program;
  }
  function satelliteGeometry() {
    const vertices=[];
    const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
    const mul=(a,k)=>a.map(v=>v*k);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const unit=a=>mul(a,1/(Math.hypot(...a)||1));
    function tri(a,b,c,col) {
      const n=unit(cross(sub(b,a),sub(c,a)));
      for(const p of [a,b,c]) vertices.push(...p,...n,...col);
    }
    function quad(a,b,c,d,col){tri(a,b,c,col);tri(c,d,a,col);}
    const steel=[.49,.51,.55], dark=[.15,.16,.18], foil=[.56,.37,.16], edge=[.7,.55,.35];
    function box(c,d,col){
      const p=[];
      for(let k=0;k<8;k++) p.push(c.map((v,i)=>v+((k>>i)&1?1:-1)*d[i]/2));
      for(const [a,b,e,f] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]) quad(p[a],p[b],p[e],p[f],col);
    }
    function cylinder(a,b,r0,r1,sides,col){
      const axis=unit(sub(b,a)), u=unit(cross(Math.abs(axis[1])>.8?[1,0,0]:[0,1,0],axis)),v=cross(axis,u);
      function ring(c,r,i){const t=2*Math.PI*i/sides;return add(c,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),r));}
      for(let i=0;i<sides;i++){
        const p=ring(a,r0,i), q=ring(a,r0,i+1), s=ring(b,r1,i), t=ring(b,r1,i+1);
        quad(p,q,t,s,col);tri(a,q,p,col);tri(b,s,t,col);
      }
    }
    // Faceted thermal blankets wrap the octagonal instrument housing.
    const ring=(i,z,r)=>[Math.cos(i*Math.PI/4+.3927)*r,Math.sin(i*Math.PI/4+.3927)*r,z];
    for(let i=0;i<8;i++){
      for(let j=0;j<5;j++) {
        const a=ring(i,-.44+j*.17,.53), b=ring(i+1,-.44+j*.17,.53);
        const c=ring(i+1,-.27+j*.17,.53), d=ring(i,-.27+j*.17,.53);
        const mid=mul(add(add(a,b),add(c,d)),.25);
        mid[0]*=1.10+.055*Math.sin(i+j);mid[1]*=1.08;
        const material=i%3===0?foil:steel;
        tri(a,b,mid,material);tri(b,c,mid,mul(material,.86));tri(c,d,mid,material);tri(d,a,mid,mul(material,.96));
      }
    }
    cylinder([0,0,-.50],[0,0,-.43],.56,.56,8,edge);
    cylinder([0,0,.40],[0,0,.46],.52,.48,8,steel);
    cylinder([0,0,.46],[0,0,.55],.405,.38,32,dark);
    cylinder([0,0,.55],[0,0,.60],.38,.36,32,steel);
    cylinder([0,0,.60],[0,0,.64],.295,.24,32,[.09,.11,.14]);
    cylinder([0,0,.64],[0,0,.645],.185,.185,32,[.075,.12,.16]);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x=.333*Math.cos(a),y=.333*Math.sin(a);
      cylinder([x,y,.595],[x,y,.612],.012,.012,6,dark);
    }
    for(const side of [-1,1]){
      cylinder([side*.41,0,0],[side*.79,0,0],.075,.055,10,steel);
      const cx=side*1.62;
      box([cx,0,0],[1.78,.80,.044],edge);
      box([cx,0,.024],[1.72,.754,.011],[.065,.074,.105]);
      // Individual photovoltaic cells, busbars and beveled corners.
      for(let i=0;i<16;i++) for(let j=0;j<6;j++){
        const x=cx-.848+i*.106+.004, y=-.370+j*.124;
        const w=.099,h=.115,s=.010,z=.032;
        const pts=[[x+s,y],[x+w-s,y],[x+w,y+s],[x+w,y+h-s],[x+w-s,y+h],[x+s,y+h],[x,y+h-s],[x,y+s]].map(a=>[...a,z]);
        const color=[.12+(i%3)*.009,.14+(j%2)*.01,.235+(i%4)*.012];
        for(let n=1;n<7;n++) tri(pts[0],pts[n],pts[n+1],color);
        quad([x+w*.48,y,z+.001],[x+w*.51,y,z+.001],[x+w*.51,y+h,z+.001],[x+w*.48,y+h,z+.001],[.37,.33,.30]);
      }
      for(const end of [-1,1]){
        cylinder([side*.46,.20*end,-.12],[side*.77,.32*end,-.04],.019,.019,6,foil);
        cylinder([side*.75,.34*end,-.03],[side*2.46,.34*end,-.03],.012,.012,6,steel);
      }
      box([side*.36,-.42,-.31],[.25,.20,.22],foil);
    }
    cylinder([.21,.38,-.24],[.24,.72,-.40],.022,.012,8,steel);
    cylinder([.24,.72,-.40],[.24,.76,-.40],.12,.045,16,edge);
    return new Float32Array(vertices);
  }
  const keys = [
    // Scroll position, globe diameter in screen widths, center X, horizon Y, longitude.
    [0,.25,.51,.38,.26],[.73,1.27,.51,.41,.35],[1.24,1.27,.51,.41,.37],
    [1.88,1.03,1.13,.37,.04],[2.88,1.03,1.13,.37,.04],[4,1.06,1.14,.39,.11],[5,1.12,1.08,.44,.17]
  ];
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  const clamp=t=>Math.max(0,Math.min(1,t));
  const fallback=document.querySelector('.fallback');
  const globes=['night-globe','day-globe'].map(name=>sprite(name));
  const wings=Array.from({length:4},(_,i)=>sprite('satellite-'+i));
  function sprite(name){
    const image=new Image();image.src='assets/'+name+'.webp';image.alt='';
    fallback.append(image);return image;
  }
  function drawFallback(p,time){
    const index=keys.findIndex((row,i)=>i<keys.length-1&&p<=keys[i+1][0]);
    const a=keys[Math.max(0,index)],b=keys[Math.max(0,index)+1];
    const t=ease(clamp((p-a[0])/(b[0]-a[0]))),val=i=>mix(a[i],b[i],t);
    const mobile=innerWidth<720, diameter=val(1)*innerWidth*(mobile?1.48:1);
    const top=(val(3)+(mobile?.1:0))*innerHeight;
    for(const globe of globes){
      globe.style.width=diameter+'px';globe.style.left=(val(2)*100)+'%';globe.style.top=top+'px';
      globe.style.transform='translateX(-50%) rotate('+Math.sin(time*.035)*1.3+'deg)';
    }
    globes[1].style.opacity=ease(clamp((p-1.23)/.65));
    const approach=ease(clamp((p-1.88)/.99)),phase=approach*3;
    wings.forEach((wing,i)=>{
      wing.style.opacity=approach?clamp(1-Math.abs(i-phase)):0;
      wing.style.width=approach*(mobile?103:66)+'vw';
      wing.style.left=mix(89,51,approach)+'%';wing.style.top=(mobile?71:66)+'%';
      wing.style.transform='translate(-50%,-50%) rotate('+Math.sin(time*.09)*2+'deg)';
    });
  }
  function start(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true});
    if(!gl)return null;
    const cleanup=[];
    const earth=compile(gl,quadVertex,planetFragment,cleanup);
    const satellite=compile(gl,meshVertex,meshFragment,cleanup);
    function buffer(data){
      const id=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,id);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return id;
    }
    const face=buffer(new Float32Array([-1,-1,1,-1,-1,1,1,1]));
    const vertices=satelliteGeometry(), model=buffer(vertices);
    function uniforms(program,names){
      return Object.fromEntries(names.split(' ').map(n=>[n,gl.getUniformLocation(program,n)]));
    }
    const e=uniforms(earth,'viewport center distanceToEarth angle latitude roll drift sunlightZ');
    const s=uniforms(satellite,'viewport center depth spin');
    const pos=gl.getAttribLocation(earth,'vertex');
    const attrs=['position','normal','color'].map(a=>gl.getAttribLocation(satellite,a));
    let loaded=0;
    ['day','clouds','night'].forEach((file,i)=>{
      const texture=gl.createTexture(), img=new Image();
      img.onload=()=>{
        gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.useProgram(earth);gl.uniform1i(gl.getUniformLocation(earth,['dayMap','cloudMap','lightMap'][i]),i);
        loaded++;
      };
      img.src=window.localMaps?.[file]||'assets/earth/'+file+'.jpg';
    });
    return (p,time,paused)=>{
      if(loaded!==3||gl.isContextLost())return false;
      const w=innerWidth,h=innerHeight, aspect=w/h, ratio=Math.min(devicePixelRatio,1.65,2200/w);
      const width=Math.round(w*ratio),height=Math.round(h*ratio);
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
      gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const idx=Math.max(0,keys.findIndex((k,i)=>i<keys.length-1&&p<=keys[i+1][0]));
      const a=keys[idx],b=keys[idx+1],t=ease(clamp((p-a[0])/(b[0]-a[0])));
      const val=i=>mix(a[i],b[i],t),mobile=w<720;
      const radius=val(1)*aspect*.5*(mobile?1.48:1);
      const distance=Math.sqrt(1+(1.08/radius)**2);
      gl.disable(gl.DEPTH_TEST);gl.useProgram(earth);gl.bindBuffer(gl.ARRAY_BUFFER,face);
      gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      gl.uniform2f(e.viewport,w,h);gl.uniform2f(e.center,val(2),1-val(3)-radius-(mobile?.1:0));
      gl.uniform1f(e.distanceToEarth,distance);gl.uniform1f(e.angle,val(4)+time*.0018);
      gl.uniform1f(e.sunlightZ,mix(-.44,.39,ease(clamp((p-1.23)/.65))));gl.uniform1f(e.latitude,-.57);gl.uniform1f(e.roll,-.12);gl.uniform1f(e.drift,time*.000035);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(pos);
      if(p>1.88){
        const approach=ease(clamp((p-1.88)/.99));
        const scale=.001+.999*approach;
        gl.enable(gl.DEPTH_TEST);gl.useProgram(satellite);gl.bindBuffer(gl.ARRAY_BUFFER,model);
        attrs.forEach((loc,i)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12)});
        gl.uniform2f(s.viewport,w,h);
        gl.uniform2f(s.center,mix(.89,.51,approach),mobile?.29:.34);
        gl.uniform1f(s.depth,5.45/((mobile?.82:.57)*aspect*scale)+.4);
        gl.uniform3f(s.spin,.13+.13*Math.sin(time*.09),.88-.34*approach+.13*Math.sin(time*.12+p),.13+.25*approach);
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/9);
        attrs.forEach(loc=>gl.disableVertexAttribArray(loc));
      }
      return true;
    };
  }
  window.renderOrbit=(canvas,...args)=>{
    if(!instances.has(canvas)){
      try{instances.set(canvas,start(canvas))}catch(error){console.warn('Earth renderer unavailable',error);instances.set(canvas,null)}
      canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>instances.delete(canvas));
    }
    const rendered=instances.get(canvas)?.(...args)||false;
    if(!rendered)drawFallback(args[0],args[1]);
    return rendered;
  };
})();
