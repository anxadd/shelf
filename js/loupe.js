// A brass reading glass. The page is drawn large once; the lens, the worn ink and the rim are a small shader over it.
import { h, $ } from './util.js';
const VS = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D pg,bk;uniform vec2 at,sz;uniform vec3 lamp;uniform float mag,rad,px,wear,thru,dark,age,side;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
// How far from the middle of the glass a point on the page is seen: near life in the centre, squeezed and bent at the rim
vec2 look(vec2 d,float r,float k){return d*(1.+.16*r*r+(.62+k)*pow(r,6.))/mag;}
vec3 page(vec2 u){if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec3(.16,.13,.1);return texture(pg,u).rgb;}
void main(){
 vec2 d=q*1.32;float r=length(d),a=atan(d.y,d.x);vec2 L=normalize(vec2(side*.72,.69));
 float lens=.9;vec4 c=vec4(0.);
 // shadow the glass throws on the page
 vec2 sd=d+L*.11;float sh=smoothstep(1.27,.86,length(sd))*.55;c=vec4(0.,0.,0.,sh);
 if(r<1.){
  vec3 col;float w=fwidth(r)*1.2;
  if(r<lens+.02){float R=r/lens;vec2 n=d/lens;vec3 s;vec2 u[3];float fr=.045*pow(R,3.);
   for(int i=0;i<3;i++){float k=(float(i)-1.)*fr*2.2;vec2 e=look(n,R,k)*rad;u[i]=at+vec2(e.x,-e.y)/sz;}
   vec2 mm=u[1]*sz/px*vec2(1.);vec2 rough=(vec2(vn(mm*3.1),vn(mm*3.1+40.))-.5)*wear*.5*px/sz;
   s=vec3(page(u[0]+rough).r,page(u[1]+rough).g,page(u[2]+rough).b);
   vec3 paper=dark>.5?vec3(.071,.067,.063):vec3(.97,.94,.89);float lum=dot(s,vec3(.3,.59,.11)),ink=dark>.5?0.:smoothstep(.72,.3,lum);
   // ink that never quite took: pinholes, thin patches, a darker squeezed edge
   float pin=smoothstep(.71,.79,vn(mm*2.3+9.)*.62+vn(mm*5.7)*.42),thin=smoothstep(.52,.8,fb(mm*.55+3.));
   s=mix(s,s+(paper-s)*(pin*.85+thin*.34),ink*wear);
   vec2 bu=vec2(1.-u[1].x,u[1].y);float b=dot(texture(bk,bu,1.5).rgb,vec3(.33));if(u[1].x>0.&&u[1].x<1.&&u[1].y>0.&&u[1].y<1.)s*=1.-(1.-smoothstep(.2,.95,b))*thru*(1.-ink*.6);
   // the tooth of the paper under raking light, and a little foxing
   float e=.35,f0=fb(mm*1.6),fx=fb(mm*1.6+vec2(e,0.)),fy=fb(mm*1.6+vec2(0.,e));float bump=dot(vec2(f0-fx,fy-f0),L);s*=1.+bump*(dark>.5?.5:.62);
   if(dark<.5){s*=mix(vec3(1.),vec3(.955,.87,.7),age);s*=mix(vec3(1.),vec3(.93,.8,.6),smoothstep(.6,.86,fb(mm*.12+7.))*age*.8);}
   s*=lamp;
   // glass: darker into the rim, a soft light caught at the edge, one window of glare
   s*=1.-.62*smoothstep(.74,1.02,R);float edge=smoothstep(.8,.97,R)*smoothstep(1.03,.95,R);s+=edge*max(0.,dot(normalize(d),-L))*vec3(.55,.48,.38);
   vec2 g=n-L*.62;g=mat2(L.y,-L.x,L.x,L.y)*g;float gl=smoothstep(.2,.02,length(g*vec2(.8,1.25)));s+=gl*vec3(1.,.97,.9)*.95;s+=smoothstep(.55,.0,length(n-L*.5))*.05;
   col=s;
  }
  // the ring: a rounded bezel, a groove, then a milled edge
  float ring=smoothstep(lens-w,lens+w,r);if(ring>0.){float t=(r-lens)/(1.-lens),nz,nr,k=1.;
   if(t<.16){nr=mix(-.9,.2,t/.16);k=.8;}else if(t<.62){float z=(t-.16)/.46;nr=mix(-.75,.75,z);}else if(t<.68){nr=0.;k=.35;}else{float z=(t-.68)/.32;nr=mix(-.35,.95,z);k=.72+.42*smoothstep(-.35,.6,sin(a*132.));}
   vec2 N2=normalize(d)*nr;nz=sqrt(max(0.,1.-nr*nr));vec3 N=vec3(N2,nz),V=vec3(0.,0.,1.),K=normalize(vec3(L,.85)),H=normalize(K+V);
   float df=max(0.,dot(N,K)),sp=pow(max(0.,dot(N,H)),38.),rf=reflect(-V,N).y*.5+.5,bands=.5+.5*sin(rf*9.+a*.7);
   vec3 brass=vec3(.78,.6,.33);vec3 m=brass*(.2+.72*df+.2*bands*nz)*k+vec3(1.,.93,.74)*sp*.95+brass*.35*pow(1.-nz,2.);m*=mix(vec3(1.),lamp,.55);m*=.94+.12*fb(d*46.);col=mix(col,m,ring);}
  float al=smoothstep(1.,1.-w*1.2,r);c=vec4(mix(c.rgb,col,al),mix(c.a,1.,al));
 }
 o=vec4(c.rgb*c.a,c.a);}`;
let gl, P, U = {}, T = [], cv;
function begin() {
  cv = $('#glass canvas'); gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return false; const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['pg', 'bk', 'at', 'sz', 'lamp', 'mag', 'rad', 'px', 'wear', 'thru', 'dark', 'age', 'side']) U[k] = gl.getUniformLocation(P, k); T = [gl.createTexture(), gl.createTexture()]; gl.uniform1i(U.pg, 0); gl.uniform1i(U.bk, 1); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; }); return true;
}
function feed(i, c) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
// The page, and the page printed on its back, blurred as if through the sheet
export function setPage(c, back) { if (!gl && !begin()) return false; feed(0, c); const b = h('canvas', { width: 512, height: Math.round(512 * c.height / c.width) }), g = b.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, b.width, b.height); if (back?.width) { g.filter = 'blur(1.6px)'; g.drawImage(back, 0, 0, b.width, b.height); } feed(1, b); return true; }
// at: the spot looked at, in fractions of the page. w, h: the page's size on screen. D: the glass on screen, in css pixels
export function drawGlass({ at, w, h: hh, D, dpr, mag, lamp, wear, thru, dark, age, side }) {
  if (!gl) return; const S = Math.round(D * dpr); if (cv.width !== S) cv.width = cv.height = S; gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.at, at[0], at[1]); gl.uniform2f(U.sz, w, hh); gl.uniform3fv(U.lamp, lamp); gl.uniform1f(U.mag, mag); gl.uniform1f(U.rad, D / 2 / 1.32 * .9); gl.uniform1f(U.px, w / 420); gl.uniform1f(U.wear, wear); gl.uniform1f(U.thru, thru); gl.uniform1f(U.dark, dark); gl.uniform1f(U.age, age); gl.uniform1f(U.side, side); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
