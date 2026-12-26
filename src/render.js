'use strict';
// ---------- renderer: WebGL2, small internal picture scaled up as pixels ----------
const canvas = document.getElementById('view');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const MOON = (() => { const v = [.1, .56, -1], l = hyp(...v); return v.map(c => c / l); })();   // the moon never moves

const G_SKY = `
uniform vec3 uTop,uHor,uSun,uSunC,uMoon; uniform float uNight;
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uTop,pow(h,.5));
  float s=max(dot(d,uSun),0.);
  c+=uSunC*(pow(s,5.)*.22+pow(s,40.)*.3);
  c+=vec3(.55,.3,.38)*pow(max(dot(d,uMoon),0.),14.)*.22*uNight;
  return c;
}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return h31(vec3(p,7.));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const VS_MESH = HEAD + `
layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;
layout(location=3)in vec4 i0;layout(location=4)in vec4 i1;layout(location=5)in vec4 i2;layout(location=6)in vec4 iT;
uniform mat4 uVP;uniform float uTime,uGrass;uniform vec3 uCam;
out vec3 vW,vN,vC,vO;out float vE,vF;
void main(){
  vec3 p=aP;
  if(uGrass>0.){float d=distance(uCam.xz,vec2(i0.w,i2.w));p*=1.-smoothstep(uGrass*.65,uGrass,d);}
  vec4 q=vec4(p,1);
  vec3 w=vec3(dot(i0,q),dot(i1,q),dot(i2,q));
  if(aN.w>0.){float s=aN.w*1.4;w.x+=sin(uTime*1.7+w.x*.21+w.z*.13)*s*.35;w.z+=cos(uTime*1.3+w.x*.17+w.z*.25)*s*.25;}
  vN=vec3(dot(i0.xyz,aN.xyz),dot(i1.xyz,aN.xyz),dot(i2.xyz,aN.xyz));
  vW=w;vC=aC.rgb*iT.rgb;vE=aC.a;vF=iT.a;
  vO=aP*vec3(length(vec3(i0.x,i1.x,i2.x)),length(vec3(i0.y,i1.y,i2.y)),length(vec3(i0.z,i1.z,i2.z)));
  gl_Position=uVP*vec4(w,1);
}`;
const FS_MESH = HEAD + G_SKY + `
in vec3 vW,vN,vC,vO;in float vE,vF;out vec4 o;
uniform vec3 uCam,uL,uLC,uAmbS,uAmbG;uniform float uFog,uShOn;
uniform mat4 uLVP;uniform sampler2DShadow uSh;
uniform vec4 uLP[10];uniform vec3 uLK[10];uniform int uLN;
void main(){
  vec3 n=normalize(vN);vec3 dv=vW-uCam;float dist=length(dv);
  float tx=h31(floor((vO+.0137)*7.));
  vec3 c=vC*(1.+(tx-.5)*.3*(1.-smoothstep(18.,70.,dist)));
  c*=c*.55+.5;
  float nl=max(dot(n,uL),0.);
  nl=mix(nl,floor(nl*4.+.5)/4.,.6);
  float sh=1.;
  if(uShOn>0.&&nl>0.){vec3 s=(uLVP*vec4(vW+n*.14,1)).xyz*.5+.5;
    vec2 e=abs(s.xy-.5);float ed=smoothstep(.42,.49,max(e.x,e.y));
    if(ed<1.&&s.z<1.)sh=mix(texture(uSh,vec3(s.xy,s.z-.0012)),1.,ed);}
  vec3 l=mix(uAmbG,uAmbS,n.y*.5+.5)+uLC*nl*sh;
  for(int i=0;i<uLN;i++){vec3 d=uLP[i].xyz-vW;float r=length(d)/uLP[i].w;if(r<1.){float a=1.-r;l+=uLK[i]*a*a*(.35+.65*max(dot(n,normalize(d)),0.));}}
  vec3 r=c*l;
  r=mix(r,vC*1.5,vE);
  r=mix(r,vC*1.35,vF);
  float f=1.-exp(-pow(dist*uFog,1.45));
  f=max(f,(1.-exp(-dist*.011))*.55*smoothstep(16.,-2.,vW.y)*(1.-smoothstep(200.,500.,dist)*.4));
  o=vec4(mix(r,skyCol(normalize(dv+vec3(0,dist*.03,0))),clamp(f*(1.-max(vE,vF)*.45),0.,1.)),1);
}`;
const FS_NONE = HEAD + `void main(){}`;
const VS_FULL = HEAD + `out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,1,1);}`;
const FS_SKY = HEAD + G_SKY + `
in vec2 vU;out vec4 o;
uniform vec3 uR,uU,uF;uniform vec2 uTan;uniform float uTime,uBreak,uMoonA,uDay,uBeam;
const vec3 K[7]=vec3[7](vec3(-.42,.02,.5),vec3(.42,.5,.02),vec3(.66,-.02,.0),vec3(.36,-.52,.05),vec3(.22,.02,.0),vec3(-.12,-.82,.0),vec3(-.05,.86,.0));
const vec2 D[7]=vec2[7](vec2(-.05,0),vec2(.3,.26),vec2(.56,.02),vec2(.3,-.36),vec2(.2,-.04),vec2(.02,-.3),vec2(.06,.24));
vec2 piece(vec2 q){float a=9.,b=9.,id=0.;for(int i=0;i<7;i++){float d=distance(q,K[i].xy)-K[i].z+(vn(q*7.+float(i))-.5)*.1;if(d<a){b=a;a=d;id=float(i);}else if(d<b)b=d;}return vec2(id,b-a);}
void main(){
  vec2 u=vU*2.-1.;vec3 d=normalize(uF+uR*u.x*uTan.x+uU*u.y*uTan.y);
  vec3 c=skyCol(d);
  // stars and a milky band
  if(uNight>.02&&d.y>-.05){
    vec3 sp=d*170.;vec3 si=floor(sp);float s=h31(si);
    float tw=.6+.4*sin(uTime*2.+s*900.);
    c+=step(.9965,s)*smoothstep(.55,.15,length(fract(sp)-.5))*tw*uNight*mix(vec3(.7,.8,1),vec3(1,.75,.6),fract(s*917.))*1.3;
    float b=abs(dot(d,normalize(vec3(.7,.4,.5))));float mw=vn(d.xz*6.+d.y*4.)*vn(d.zy*14.);
    c+=vec3(.35,.22,.6)*smoothstep(.45,.0,b)*mw*uNight*.8;
    float au=vn(vec2(d.x*5.+uTime*.05,uTime*.03))*vn(vec2(d.x*16.+uTime*.1,3.));
    c+=mix(vec3(.05,.9,.55),vec3(.55,.2,.95),smoothstep(.15,.6,d.y))*au*smoothstep(.08,.25,d.y)*smoothstep(.75,.3,d.y)*smoothstep(.1,-.5,d.z)*uNight*.55;
  }
  // sun
  float sd=dot(d,uSun);c+=uSunC*smoothstep(.9985,.9991,sd)*2.2;
  // the broken moon
  float md=dot(d,uMoon);
  if(md>.8&&uMoonA>0.){
    vec3 mr=normalize(cross(vec3(0,1,0),uMoon))*-1.,mu=cross(uMoon,mr)*-1.;if(mu.y<0.)mu=-mu;
    vec2 p=vec2(dot(d,mr),dot(d,mu))/md/.2;
    float br=uBreak;
    // light leaking out of the wound
    vec2 gp=p-vec2(.25,.0);float leak=exp(-dot(gp,gp)*2.6);
    c+=vec3(1.,.32,.22)*leak*.55*min(br,1.)*uMoonA*mix(1.,.45,uDay);
    float dr=smoothstep(.5,.0,abs(p.x-.24+sin(p.y*3.)*.05))*smoothstep(-3.2,-.4,p.y)*smoothstep(.1,-.3,p.y);
    c+=vec3(1.,.3,.28)*dr*(.35+.65*vn(vec2(p.x*26.,p.y*2.+uTime*.35)))*.4*min(br,1.)*uMoonA*mix(1.,.35,uDay);
    for(int i=0;i<7;i++){
      vec2 q=p-D[i]*br-vec2(sin(uTime*.23+float(i)*2.),cos(uTime*.19+float(i)))*.012*min(br,1.);
      if(dot(q,q)<1.){vec2 pc=piece(q);if(int(pc.x+.5)==i){
        vec3 n=vec3(q,sqrt(1.-dot(q,q)));
        vec2 t=floor(q*46.)/46.;float cr=vn(t*3.+4.)*.6+vn(t*8.)*.4;float cr2=smoothstep(.62,.7,vn(t*5.5+9.));
        float li=clamp(dot(n,normalize(vec3(-.55,.45,.75))),0.,1.);
        vec3 m=mix(vec3(.62,.6,.78),vec3(1.,.96,.88),cr)*(1.-cr2*.28)*(.16+li);
        m+=vec3(1.7,.55,.2)*smoothstep(.1,.0,pc.y)*min(br,1.);
        m=mix(m,uTop*.5+m*.55,uDay*.62);
        c=mix(c,m,uMoonA);
      }}
    }
    vec2 g=floor(p*26.);float ds=h21(g);float belt=smoothstep(.32,.0,abs(p.y*.8+p.x*.28-.05))*smoothstep(.4,1.,p.x)*smoothstep(2.3,1.2,p.x);
    c+=step(1.-.13*belt,ds)*vec3(.95,.88,.85)*.7*min(br,1.)*uMoonA*mix(1.,.4,uDay);
  }
  // clouds, drawn in bands
  if(d.y>.015){
    vec2 q=d.xz/(d.y+.09)*1.15+uTime*.006;
    float f=vn(q)*.5+vn(q*2.1+3.)*.27+vn(q*4.3+uTime*.01)*.15+vn(q*9.)*.08;
    float cl=smoothstep(.5,.72,f);cl=floor(cl*5.+h21(floor(gl_FragCoord.xy))*.6)/5.;
    vec3 cc=mix(uHor*1.05+uSunC*.18,uTop*.7+uHor*.35,clamp(f*1.7-.75,0.,1.));
    c=mix(c,cc,cl*.72*smoothstep(.015,.16,d.y)*(1.-smoothstep(.93,.985,md)*.75*uMoonA));
  }
  if(uBeam>0.){c+=vec3(1.,.9,.75)*pow(max(md,0.),60.)*uBeam;}
  o=vec4(c,1);
}`;
const VS_WATER = HEAD + `
layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec3 uCam;out vec3 vW;
void main(){vW=vec3(aP.x*2600.+uCam.x,0.,aP.y*2600.+uCam.z);gl_Position=uVP*vec4(vW,1);}`;
const FS_WATER = HEAD + G_SKY + `
in vec3 vW;out vec4 o;uniform vec3 uCam,uL,uLC,uAmbS;uniform float uTime,uFog,uSize;uniform sampler2D uH;
void main(){
  vec3 dv=vW-uCam;float dist=length(dv);vec3 d=dv/dist;
  vec2 uv=vW.xz/uSize+.5;float dep=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?14.:(1.-texture(uH,uv).r)*14.;
  vec2 p=floor(vW.xz*3.)/3.;float k=1.-smoothstep(60.,420.,dist);
  float a=vn(p*.5+uTime*vec2(.5,.3)),b=vn(p*.9-uTime*vec2(.4,.6));
  vec3 n=normalize(vec3((a-.5)*.5*k,1,(b-.5)*.5*k));
  vec3 r=reflect(d,n);r.y=abs(r.y);
  float fr=.12+.88*pow(1.-max(dot(-d,n),0.),4.);
  vec3 lit=uAmbS+uLC*.5;
  vec3 c=mix(vec3(.12,.62,.58),vec3(.05,.17,.36),smoothstep(0.,7.,dep))*lit;
  c=mix(c,skyCol(r),fr*.85);
  c+=uLC*pow(max(dot(r,uL),0.),90.)*1.3+vec3(1.,.75,.7)*pow(max(dot(r,uMoon),0.),34.)*.5*uNight;
  c+=step(.8,a*b*1.9)*k*.12*lit;
  float foam=step(dep,.35+.45*sin(uTime*.9+a*5.)*.5+.25);
  c=mix(c,vec3(.9,.95,1.)*lit*.9,foam*.65);
  float al=mix(.55,.95,smoothstep(0.,3.5,dep));
  float f=1.-exp(-pow(dist*uFog,1.45));
  o=vec4(mix(c,skyCol(normalize(vec3(d.x,abs(d.y)*.2+.03,d.z))),f),max(max(al,f),foam*.8));
}`;
const FS_BRIGHT = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uT;void main(){vec3 c=texture(uT,vU).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.85,1.7,l),1);}`;
const FS_BLUR = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec3 c=texture(uT,vU).rgb*.227;c+=(texture(uT,vU+uD*1.38).rgb+texture(uT,vU-uD*1.38).rgb)*.316;c+=(texture(uT,vU+uD*3.23).rgb+texture(uT,vU-uD*3.23).rgb)*.07;o=vec4(c,1);}`;
const FS_POST = HEAD + `
in vec2 vU;out vec4 o;uniform sampler2D uT,uB;uniform vec3 uHurt;uniform float uFade,uLevels,uTime,uWarp;
void main(){
  vec2 u=vU;vec2 q=u-.5;
  u+=q*dot(q,q)*uWarp;
  vec3 c=texture(uT,u).rgb;
  if(uWarp!=0.){c.r=texture(uT,u+q*uWarp*.05).r;c.b=texture(uT,u-q*uWarp*.05).b;}
  c+=texture(uB,u).rgb*.85;
  c=c*.94;c=(c*(2.2*c+.1))/(c*(1.85*c+.62)+.16);
  float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.18);
  float v=dot(q,q);c*=1.-v*.75;
  c=mix(c,uHurt*(.4+g),clamp(v*2.6,0.,1.)*step(.001,dot(uHurt,uHurt))*length(uHurt));
  ivec2 i=ivec2(gl_FragCoord.xy)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  float t=(float(m[i.y*4+i.x])+.5)/16.-.5;
  c=floor(c*uLevels+t+.5)/uLevels;
  o=vec4(c*uFade,1);
}`;

const R = {
  meshes: {}, lights: [], w: 0, h: 0, layer: 1, breakAmt: 1, moonA: 1, beam: 0, warp: 0, fade: 1, hurt: [0, 0, 0],
  opt: { px: 360, shadows: true, view: 1 }, stats: {},
  prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  },
  init() {
    this.pMesh = this.prog(VS_MESH, FS_MESH); this.pDepth = this.prog(VS_MESH, FS_NONE); this.pSky = this.prog(VS_FULL, FS_SKY);
    this.pWater = this.prog(VS_WATER, FS_WATER); this.pBright = this.prog(VS_FULL, FS_BRIGHT); this.pBlur = this.prog(VS_FULL, FS_BLUR); this.pPost = this.prog(VS_FULL, FS_POST);
    this.vEmpty = gl.createVertexArray();
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.vWater = gl.createVertexArray(); gl.bindVertexArray(this.vWater);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // shadow map
    this.shS = 1024; this.shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shT);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shS, this.shS);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindVertexArray(null);
  },
  target(w, h, depth) {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (this.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, depth ? gl.NEAREST : gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let rb = null; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { t, f, w, h, rb, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (rb) gl.deleteRenderbuffer(rb); } };
  },
  resize() {
    const cw = innerWidth || 1280, ch = innerHeight || 720, h = Math.min(this.opt.px, ch), w = Math.max(2, Math.round(h * cw / ch));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; canvas.width = w; canvas.height = h;
    for (const k of ['main', 'b1', 'b2']) if (this[k]) this[k].free();
    this.main = this.target(w, h, true); const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2); this.b1 = this.target(bw, bh); this.b2 = this.target(bw, bh);
  },
  attribs() {
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
  },
  instAttribs() { for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(3 + i, 1); } },
  mesh(name, mb, o = {}) {
    const { buf, n } = mb.pack(), vbo = gl.createBuffer(), ibo = gl.createBuffer(), vao = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); this.attribs();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibo); this.instAttribs(); gl.bindVertexArray(null);
    return this.meshes[name] = { name, n, vbo, ibo, vao, q: [0, 1, 2].map(() => ({ a: new Float32Array(16 * 8), n: 0 })), far: o.far || 500, cast: o.cast !== false, onlyFar: 0 };
  },
  static(buf, n) {                                            // terrain piece, no instances
    const vbo = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); this.attribs(); gl.bindVertexArray(null); return { vao, n };
  },
  instSet(meshName, arr) {                                    // a fixed set of instances (grass)
    const m = this.meshes[meshName], ibo = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); this.attribs();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibo); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); this.instAttribs(); gl.bindVertexArray(null); return { vao, ibo, n: m.n, c: arr.length / 16, free() { gl.deleteBuffer(ibo); gl.deleteVertexArray(vao); } };
  },
  grow(q, k) { if ((q.n + k) * 16 > q.a.length) { const b = new Float32Array(Math.max(q.a.length * 2, (q.n + k) * 16)); b.set(q.a.subarray(0, q.n * 16)); q.a = b; } },
  draw(name, A, r = 1, g = 1, b = 1, f = 0) {
    const m = this.meshes[name]; const q = m.q[this.layer]; this.grow(q, 1); const o = q.n++ * 16, a = q.a;
    for (let i = 0; i < 12; i++)a[o + i] = A[i]; a[o + 12] = r; a[o + 13] = g; a[o + 14] = b; a[o + 15] = f;
  },
  drawMany(name, arr) { const q = this.meshes[name].q[0], k = arr.length / 16; this.grow(q, k); q.a.set(arr, q.n * 16); q.n += k; },
  light(x, y, z, rad, r, g, b) { this.lights.push([x, y, z, rad, r, g, b]); },
  flush(layer, cast) {
    for (const k in this.meshes) {
      const m = this.meshes[k], q = m.q[layer]; if (!q.n || (cast && !m.cast)) continue;
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ibo); gl.bufferData(gl.ARRAY_BUFFER, q.a.subarray(0, q.n * 16), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, q.n); this.stats.calls++; this.stats.tris += m.n / 3 * q.n;
    }
  },
  clearQ(l) { for (const k in this.meshes) this.meshes[k].q[l].n = 0; },
  identity() { gl.vertexAttrib4f(3, 1, 0, 0, 0); gl.vertexAttrib4f(4, 0, 1, 0, 0); gl.vertexAttrib4f(5, 0, 0, 1, 0); gl.vertexAttrib4f(6, 1, 1, 1, 0); },
  env(P, E, cam) {                                            // shared uniforms
    const u = P.u; gl.useProgram(P.p);
    for (const [k, v] of [['uTop', E.top], ['uHor', E.hor], ['uSun', E.sun], ['uSunC', E.sunC], ['uMoon', MOON], ['uCam', cam], ['uL', E.L], ['uLC', E.LC], ['uAmbS', E.ambS], ['uAmbG', E.ambG]]) if (u[k]) gl.uniform3fv(u[k], v);
    for (const [k, v] of [['uNight', E.night], ['uTime', E.time], ['uFog', E.fog], ['uGrass', 0]]) if (u[k]) gl.uniform1f(u[k], v);
  },
  frame(E, C) {                                               // E: environment, C: camera affine
    this.stats = { calls: 0, tris: 0 }; this.resize();
    const cam = [C[3], C[7], C[11]], asp = this.w / this.h, V = viewFrom(C), VP = mul4(persp(E.fov, asp, .15, 2400), V);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // --- shadows ---
    let LVP = null;
    if (this.opt.shadows) {
      const S = 85, LA = aim(0, 0, 0, -E.L[0], -E.L[1], -E.L[2]), tex = 2 * S / this.shS;
      const cx = cam[0] - C[2] * 35, cy = cam[1], cz = cam[2] - C[10] * 35;
      let rx = LA[0] * cx + LA[4] * cy + LA[8] * cz, ry = LA[1] * cx + LA[5] * cy + LA[9] * cz, rz = LA[2] * cx + LA[6] * cy + LA[10] * cz; rx = Math.round(rx / tex) * tex; ry = Math.round(ry / tex) * tex;
      const W = ap(LA, rx, ry, rz); LA[3] = W[0]; LA[7] = W[1]; LA[11] = W[2];
      LVP = mul4(ortho(S, -220, 220), viewFrom(LA));
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shF); gl.viewport(0, 0, this.shS, this.shS); gl.clear(gl.DEPTH_BUFFER_BIT);
      this.env(this.pDepth, E, cam); gl.uniformMatrix4fv(this.pDepth.u.uVP, false, LVP); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      this.identity(); World.drawTerrain(cam, null, 130);
      this.clearQ(0); World.gather(cam, null, 120); this.flush(0, true); this.flush(1, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // --- main picture ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const u = this.pMesh.u; this.env(this.pMesh, E, cam); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uShOn, LVP ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shT); gl.uniform1i(u.uSh, 0); if (LVP) gl.uniformMatrix4fv(u.uLVP, false, LVP);
    const L = this.lights; for (const l of L) l.d = (l[0] - cam[0]) ** 2 + (l[1] - cam[1]) ** 2 + (l[2] - cam[2]) ** 2 - l[3] * l[3] * 2; L.sort((a, b) => a.d - b.d); const n = Math.min(L.length, 10);
    const lp = new Float32Array(40), lk = new Float32Array(30); for (let i = 0; i < n; i++) { lp.set(L[i].slice(0, 4), i * 4); lk.set(L[i].slice(4, 7), i * 3); }
    gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLK, lk); gl.uniform1i(u.uLN, n);
    const planes = this.planes(VP);
    this.clearQ(0); World.gather(cam, planes, 2000 * this.opt.view); this.flush(0); this.flush(1);
    this.identity(); World.drawTerrain(cam, planes, 2400);
    gl.disable(gl.CULL_FACE); gl.uniform1f(u.uGrass, World.grassR); World.drawGrass(cam, planes); gl.uniform1f(u.uGrass, 0);
    // sky fills what is left
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); const s = this.pSky.u; this.env(this.pSky, E, cam);
    gl.uniform3f(s.uR, C[0], C[4], C[8]); gl.uniform3f(s.uU, C[1], C[5], C[9]); gl.uniform3f(s.uF, -C[2], -C[6], -C[10]); const tf = Math.tan(E.fov / 2); gl.uniform2f(s.uTan, tf * asp, tf);
    gl.uniform1f(s.uBreak, this.breakAmt); gl.uniform1f(s.uMoonA, this.moonA); gl.uniform1f(s.uDay, E.day); gl.uniform1f(s.uBeam, this.beam);
    gl.bindVertexArray(this.vEmpty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.depthFunc(gl.LESS);
    // water
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.env(this.pWater, E, cam); gl.uniformMatrix4fv(this.pWater.u.uVP, false, VP); gl.uniform1f(this.pWater.u.uSize, World.S);
    gl.bindTexture(gl.TEXTURE_2D, World.hTex); gl.uniform1i(this.pWater.u.uH, 0); gl.bindVertexArray(this.vWater); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    // hands and gun, on top of everything
    gl.enable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pMesh.p); gl.bindTexture(gl.TEXTURE_2D, this.shT);
    gl.uniformMatrix4fv(u.uVP, false, mul4(persp(1.05, asp, .02, 10), V)); this.flush(2);
    // --- glow and final colours ---
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.vEmpty); gl.viewport(0, 0, this.b1.w, this.b1.h);
    const pass = (P, src, dst, f) => { gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(P.u.uT, 0); f && f(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    pass(this.pBright, this.main, this.b1.f);
    for (const k of [1, 2]) { pass(this.pBlur, this.b1, this.b2.f, q => gl.uniform2f(q.uD, k / this.b1.w, 0)); pass(this.pBlur, this.b2, this.b1.f, q => gl.uniform2f(q.uD, 0, k / this.b1.h)); }
    gl.viewport(0, 0, this.w, this.h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b1.t); gl.activeTexture(gl.TEXTURE0);
    pass(this.pPost, this.main, null, q => { gl.uniform1i(q.uB, 1); gl.uniform3fv(q.uHurt, this.hurt); gl.uniform1f(q.uFade, this.fade); gl.uniform1f(q.uLevels, 30); gl.uniform1f(q.uWarp, this.warp); });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
    this.lights.length = 0; this.clearQ(1); this.clearQ(2);
  },
  planes(m) { const o = []; for (const [r, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]]) { const p = [m[3] + s * m[r], m[7] + s * m[4 + r], m[11] + s * m[8 + r], m[15] + s * m[12 + r]], l = hyp(p[0], p[1], p[2]); o.push(p.map(v => v / l)); } return o; },
  vis(P, x, y, z, r) { if (!P) return true; for (const p of P) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; }
};
