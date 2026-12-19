// Layered title painting. All units use the 1536x864 art canvas.
// One lightweight GPU pass per sprite; the 3D demo remains suspended underneath.
export const ART_WIDTH = 1536, ART_HEIGHT = 864;
export function titleCover(width: number, height: number, mobile: boolean) {
  const scale = Math.max(width / ART_WIDTH, height / ART_HEIGHT);
  return { scale, x: (width - ART_WIDTH * scale) * (mobile ? .43 : .5), y: (height - ART_HEIGHT * scale) * .5 };
}
type Layer = { name: string; x: number; y: number; w: number; h: number; mode: number; alpha: number; phase: number };
export const TITLE_LAYERS: readonly Layer[] = [{"name":"sky","x":0,"y":0,"w":1536,"h":864,"mode":0,"alpha":1,"phase":0},{"name":"clouds","x":0,"y":0,"w":1536,"h":580,"mode":1,"alpha":1,"phase":0},{"name":"land","x":0,"y":0,"w":1536,"h":864,"mode":2,"alpha":1,"phase":0},{"name":"fog-left","x":0,"y":175,"w":640,"h":500,"mode":3,"alpha":0.2,"phase":0.2},{"name":"fog-coast","x":1000,"y":280,"w":536,"h":460,"mode":3,"alpha":0.16,"phase":2.1},{"name":"trees-left","x":0,"y":140,"w":325,"h":555,"mode":4,"alpha":1,"phase":0.5},{"name":"trees-right","x":1030,"y":360,"w":506,"h":490,"mode":4,"alpha":1,"phase":2.7},{"name":"pole","x":108,"y":43,"w":132,"h":690,"mode":0,"alpha":1,"phase":0},{"name":"flag","x":117,"y":84,"w":344,"h":212,"mode":5,"alpha":1,"phase":0},{"name":"soldiers","x":0,"y":295,"w":410,"h":540,"mode":6,"alpha":1,"phase":0.7},{"name":"commander","x":250,"y":310,"w":270,"h":440,"mode":6,"alpha":1,"phase":1.6},{"name":"cape","x":150,"y":365,"w":295,"h":285,"mode":7,"alpha":1,"phase":1.2},{"name":"soldiers-front","x":0,"y":295,"w":410,"h":540,"mode":6,"alpha":1,"phase":0.7},{"name":"grass","x":0,"y":595,"w":1050,"h":309,"mode":8,"alpha":1,"phase":0.3},{"name":"smoke0","x":520,"y":440,"w":70,"h":70,"mode":9,"alpha":0.68,"phase":0},{"name":"smoke1","x":635,"y":370,"w":80,"h":70,"mode":9,"alpha":0.68,"phase":0.91},{"name":"smoke2","x":637,"y":438,"w":80,"h":65,"mode":9,"alpha":0.68,"phase":1.82},{"name":"smoke3","x":818,"y":365,"w":85,"h":90,"mode":9,"alpha":0.68,"phase":2.73},{"name":"smoke4","x":780,"y":456,"w":90,"h":85,"mode":9,"alpha":0.68,"phase":3.64},{"name":"smoke5","x":1030,"y":535,"w":90,"h":95,"mode":9,"alpha":0.68,"phase":4.55},{"name":"smoke6","x":1210,"y":570,"w":105,"h":110,"mode":9,"alpha":0.68,"phase":5.46},{"name":"birds0","x":180,"y":340,"w":60,"h":40,"mode":10,"alpha":0.95,"phase":0},{"name":"birds1","x":562,"y":363,"w":80,"h":60,"mode":10,"alpha":0.95,"phase":2.2},{"name":"birds2","x":1045,"y":335,"w":200,"h":120,"mode":10,"alpha":0.95,"phase":4.4}];

const VERTEX = `
precision highp float;
attribute vec2 aUV;
uniform vec4 uRect;
uniform float uTime, uMode, uPhase;
varying vec2 vUV;
varying vec2 vArt;
void main() {
  vec2 q = aUV;
  vec2 p = uRect.xy + q * uRect.zw;
  float t = uTime;
  float gust = 0.78 + 0.22*sin(t*0.67) + 0.12*sin(t*1.81);
  float f = 1.0-q.y;
  if (uMode == 1.0) { // slow clouds; art edges stay covered
    p.x += (10.0*sin(t*.14)+4.0*sin(t*.27+q.y*3.0))*sin(q.x*3.14159);
    p.y += 3.0*sin(t*.12+q.x*5.0)*sin(q.y*3.14159);
  } else if (uMode == 3.0) { // mist, floating gently across the coast
    p.x += 12.0*sin(t*.28+uPhase+q.y*1.6);
    p.y += 3.0*sin(t*.35+uPhase+q.x*3.0);
  } else if (uMode == 4.0) { // trees: canopy bends more than the rooted trunk
    float weight = f*f;
    p.x += weight*gust*(7.0*sin(t*1.4+q.x*7.0+uPhase)+2.8*sin(t*3.1+q.y*4.0));
    p.y += weight*1.4*sin(t*1.7+q.x*9.0+uPhase);
  } else if (uMode == 5.0) { // flag: pinned along the four attachment tabs
    float weight = smoothstep(.10,.94,q.x-0.08*q.y);
    p.y += weight*gust*(19.0*sin(t*3.0-q.x*9.0+q.y*2.3)+5.0*sin(t*5.1-q.x*17.0));
    p.x += weight*gust*(9.0*sin(t*2.5-q.x*7.0+q.y)+3.0*sin(t*4.7-q.y*8.0));
  } else if (uMode == 6.0) { // quiet, asynchronous breathing; feet stay planted
    float weight = smoothstep(0.05,.84,f);
    float phase = uPhase + floor(p.x/105.0)*1.84;
    p.x += weight*1.3*sin(t*.86+phase);
    p.y += weight*1.5*sin(t*1.35+phase);
  } else if (uMode == 7.0) { // heavy cloak: shoulders anchored, haem responds to wind
    float weight = smoothstep(.13,.98,q.y);
    p.x += weight*gust*(12.0*sin(t*2.0-q.y*7.5)+4.0*sin(t*3.7-q.x*6.0));
    p.y += weight*gust*(9.0*sin(t*2.1-q.y*6.5+q.x*2.0)+3.0*sin(t*4.3-q.x*6.0));
    p.y += (1.0-weight)*1.1*sin(t*1.35+1.6);
  } else if (uMode == 8.0) { // rooted grass, spatially travelling ripples
    float weight = smoothstep(0.0,.90,f);
    p.x += weight*gust*(10.0*sin(t*2.1-q.x*17.0+q.y*4.0)+3.5*sin(t*4.3-q.x*29.0));
    p.y += weight*2.2*sin(t*2.6-q.x*19.0);
  } else if (uMode == 9.0) { // smoke: rooted at chimney, disperses higher up
    p.x += f*gust*(6.0*sin(t*.95+uPhase+q.y*4.0)+3.0);
    p.y += f*(3.5*sin(t*.72+uPhase)-2.0);
  } else if (uMode == 10.0) { // bird groups glide independently
    p.x += 40.0*sin(t*.19+uPhase);
    p.y += 9.0*sin(t*.29+uPhase)+1.2*sin(t*5.0+q.x*8.0+uPhase);
  }
  vUV = q; vArt = uRect.xy + q*uRect.zw;
  gl_Position = vec4(p.x/768.0-1.0,1.0-p.y/432.0,0.0,1.0);
}
`;
const FRAGMENT = `
precision highp float;
uniform sampler2D uTexture;
uniform vec4 uRect;
uniform float uTime, uMode, uAlpha, uPhase;
varying vec2 vUV;
varying vec2 vArt;
float oval(vec2 p,vec2 c,vec2 r) {
  return 1.0-smoothstep(.54,1.0,length((p-c)/r));
}
void main(){
  vec2 uv=vUV;
  float water=0.0;
  if (uMode==2.0) {
    // Water only: conservative soft masks on visible offshore and river areas.
    water=max(oval(vArt,vec2(1220.0,407.0),vec2(160.0,77.0)),
      oval(vArt,vec2(1129.0,554.0),vec2(74.0,58.0)));
    water=max(water,oval(vArt,vec2(670.0,710.0),vec2(100.0,34.0)));
    water=max(water,oval(vArt,vec2(630.0,408.0),vec2(90.0,32.0)));
    uv += water*vec2(1.5*sin(vArt.y*.19+uTime*2.1),.85*sin(vArt.x*.08-uTime*1.9))/uRect.zw;
  }
  vec4 c=texture2D(uTexture,clamp(uv,0.0,1.0));
  if(uMode==2.0) c.rgb += c.a*water*.018*sin(vArt.y*.21+vArt.x*.027-uTime*1.75);
  if(uMode==1.0) c.rgb *= 1.0 + .013*sin(uTime*.16);
  float a=uAlpha;
  if(uMode==3.0) a *= .86+.14*sin(uTime*.47+uPhase);
  if(uMode==9.0) a *= .83+.17*sin(uTime*.88+uPhase);
  gl_FragColor=c*a;
}
`;

function makeShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('title shader allocation failed');
  gl.shaderSource(shader, source); gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'title shader compile failed');
  return shader;
}
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url; });
}
class TitleRenderer {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private meshCount: number;
  private textures: WebGLTexture[] = [];
  private rect: WebGLUniformLocation | null;
  private time: WebGLUniformLocation | null;
  private mode: WebGLUniformLocation | null;
  private alpha: WebGLUniformLocation | null;
  private phase: WebGLUniformLocation | null;
  constructor(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
    const gl = canvas.getContext('webgl', {alpha:false, antialias:false, depth:false, stencil:false, premultipliedAlpha:true, powerPreference:'low-power'});
    if (!gl) throw new Error('title WebGL unavailable');
    this.gl=gl;
    const program=gl.createProgram(); if (!program) throw new Error('title program allocation failed');
    this.program=program;
    const v=makeShader(gl,gl.VERTEX_SHADER,VERTEX), f=makeShader(gl,gl.FRAGMENT_SHADER,FRAGMENT);
    gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'title shader link failure');
    gl.deleteShader(v);gl.deleteShader(f);gl.useProgram(program);
    const verts:number[]=[];
    for(let y=0;y<18;y++) for(let x=0;x<32;x++){
      const x0=x/32,x1=(x+1)/32,y0=y/18,y1=(y+1)/18;
      verts.push(x0,y0,x1,y0,x0,y1,x0,y1,x1,y0,x1,y1);
    }
    this.meshCount=verts.length/2;
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    const uv=gl.getAttribLocation(program,'aUV');gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
    this.rect=gl.getUniformLocation(program,'uRect');this.time=gl.getUniformLocation(program,'uTime');
    this.mode=gl.getUniformLocation(program,'uMode');this.alpha=gl.getUniformLocation(program,'uAlpha');this.phase=gl.getUniformLocation(program,'uPhase');
    gl.uniform1i(gl.getUniformLocation(program,'uTexture'),0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const img of images) {
      const tex=gl.createTexture();if(!tex)throw new Error('title texture allocation failed');
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      this.textures.push(tex);
    }
    if(gl.getError()!==gl.NO_ERROR)throw new Error('title texture setup failed');
  }
  draw(t:number, width:number,height:number) {
    const gl=this.gl;gl.viewport(0,0,width,height);
    gl.clearColor(.10,.12,.12,1);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);gl.uniform1f(this.time,t);
    TITLE_LAYERS.forEach((r,i)=>{
      gl.bindTexture(gl.TEXTURE_2D,this.textures[i]);
      gl.uniform4f(this.rect,r.x,r.y,r.w,r.h);gl.uniform1f(this.mode,r.mode);
      gl.uniform1f(this.alpha,r.alpha);gl.uniform1f(this.phase,r.phase);
      gl.drawArrays(gl.TRIANGLES,0,this.meshCount);
    });
  }
}
export class TitleMotion {
  private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private readonly mobile=matchMedia('(max-width: 700px)');
  private readonly image=new Image();
  private readonly plane=document.createElement('div');
  private readonly layer=document.createElement('div');
  private readonly canvas=document.createElement('canvas');
  private readonly title:HTMLElement;
  private readonly root:string;
  private renderer?:TitleRenderer;
  private raf=0;
  private last=0;
  private elapsed=0;
  private carry=0;
  private ready=false;
  private attempted=false;
  private failed=false;
  constructor(title: HTMLElement, url:string) {
    this.title=title;this.root=url.slice(0,url.lastIndexOf('/')+1);
    this.layer.className='title-art-motion';this.layer.hidden=true;this.layer.setAttribute('aria-hidden','true');
    this.plane.className='title-art-plane';this.image.alt='';this.image.draggable=false;
    this.canvas.hidden=true;this.canvas.setAttribute('aria-hidden','true');
    this.plane.append(this.image,this.canvas);this.layer.append(this.plane);title.prepend(this.layer);
    this.image.onload=()=>{this.ready=true;this.layer.hidden=false;this.sync();};
    this.image.src=url;
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.failed=true;this.sync();});
    this.canvas.addEventListener('webglcontextrestored',()=>{this.failed=false;this.attempted=false;this.renderer=undefined;this.sync();});
    new MutationObserver(()=>this.sync()).observe(title,{attributes:true,attributeFilter:['hidden']});
    new ResizeObserver(()=>this.sync()).observe(title);
    document.addEventListener('visibilitychange',()=>this.sync());
    this.reduced.addEventListener('change',()=>this.sync());this.mobile.addEventListener('change',()=>this.sync());
  }
  get covering(){return this.ready&&!this.title.hidden;}
  private async initialize() {
    this.attempted=true;
    try {
      const images=await Promise.all(TITLE_LAYERS.map(r=>loadImage(this.root+r.name+'.webp')));
      this.renderer=new TitleRenderer(this.canvas,images);
    } catch {this.failed=true;}
    this.sync();
  }
  private sync() {
    const w=this.title.clientWidth,h=this.title.clientHeight;
    if(this.ready&&w&&h){
      const {scale,x,y}=titleCover(w,h,this.mobile.matches);
      this.plane.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
      const cw=Math.min(1536,Math.max(768,Math.round(w* Math.min(1.5,devicePixelRatio))));
      if(this.canvas.width!==cw){this.canvas.width=cw;this.canvas.height=Math.round(cw*9/16);}
    }
    const wanted=this.covering&&!document.hidden&&!this.reduced.matches&&!this.failed;
    if(wanted&&!this.attempted)void this.initialize();
    const running=wanted&&!!this.renderer;
    this.canvas.hidden=!running;
    if(running&&!this.raf){this.last=performance.now();this.carry=1000;this.raf=requestAnimationFrame(this.tick);}
    if(!running&&this.raf){cancelAnimationFrame(this.raf);this.raf=0;}
  }
  private tick=(now:number)=>{
    this.raf=0;
    if(!this.covering||document.hidden||this.reduced.matches||this.failed||!this.renderer)return;
    const delta=Math.max(0,Math.min(100,now-this.last));this.last=now;this.elapsed+=delta/1000;this.carry+=delta;
    if(this.carry>=1000/30){
      this.carry%=1000/30;
      try {this.renderer.draw(this.elapsed,this.canvas.width,this.canvas.height);}
      catch {this.failed=true;this.sync();return;}
    }
    this.raf=requestAnimationFrame(this.tick);
  };
}
