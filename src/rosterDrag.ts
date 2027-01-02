/** Pointer-based local roster drag: the browser never enters its OS drag loop,
 * so the actual CSS game cursor remains in control. Touch taps remain untouched. */
type DragKind = 'unit' | 'gear';
type Source = { element: HTMLElement; kind: DragKind; value: string };
type Destination = { element: HTMLElement; kind: DragKind; drop: (value:string)=>void; preview?:(value:string)=>string; accepts?:(value:string)=>boolean };
type Gesture = {source:Source; pointer:number; x:number; y:number; active:boolean; ghost?:HTMLElement; hint?:HTMLElement; target?:Destination};

export class RosterDrag {
  private sources=new WeakMap<Element,Source>();
  private targets=new WeakMap<Element,Partial<Record<DragKind, Destination>>>();
  private gesture?:Gesture;
  private suppressClick=false;
  get active(){return !!this.gesture?.active;}
  constructor(private doc:Document,private change:(active:boolean,kind?:DragKind,value?:string)=>void){
    doc.addEventListener('pointerdown',this.down,true);
    doc.addEventListener('pointermove',this.move,true);
    doc.addEventListener('pointerup',this.up,true);
    doc.addEventListener('pointercancel',this.cancelPointer,true);
    doc.addEventListener('lostpointercapture',this.cancelPointer,true);
    doc.addEventListener('click',e=>{if(this.suppressClick){this.suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
    doc.addEventListener('dragstart',e=>e.preventDefault(),true); // images and links must not invoke native drag feedback either
    doc.defaultView?.addEventListener('blur',()=>this.cancel());
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)this.cancel();});
  }
  source(element:HTMLElement,kind:DragKind,value:string){
    element.draggable=false;element.dataset.rosterDragSource=kind;
    this.sources.set(element,{element,kind,value});
  }
  target(element:HTMLElement,kind:DragKind,drop:(value:string)=>void,preview?:(value:string)=>string,accepts?:(value:string)=>boolean){
    this.targets.set(element,{...this.targets.get(element),[kind]:{element,kind,drop,preview,accepts}});
  }
  private down=(e:PointerEvent)=>{
    this.suppressClick=false;
    if(this.gesture)this.cancel();
    if(e.pointerType!=='mouse'||e.button!==0||!e.isPrimary)return;
    const hit=e.target instanceof Element?e.target:null;
    const source=hit?.closest<HTMLElement>('[data-roster-drag-source]');
    if(!source)return;
    const s=this.sources.get(source);if(!s)return;
    const button=hit?.closest('button,a,input,select,textarea');
    if(button&&button!==source&&source.contains(button))return;
    this.gesture={source:s,pointer:e.pointerId,x:e.clientX,y:e.clientY,active:false};
  };
  private targetAt(x:number,y:number,{kind,value}:Source){
    for(let node=this.doc.elementFromPoint(x,y);node;node=node.parentElement){
      const d=this.targets.get(node)?.[kind];if(d && (!d.accepts || d.accepts(value)))return d;
    }
    return undefined;
  }
  private highlight(g:Gesture,x:number,y:number){
    const next=this.targetAt(x,y,g.source);
    if(next===g.target)return;
    const cls=g.source.kind==='unit'?'unit-over':'gear-over';
    g.target?.element.classList.remove(cls);g.target=next;next?.element.classList.add(cls);
    g.hint?.remove();
    const text=next?.preview?.(g.source.value);
    if(text){
      const hint=this.doc.createElement('div');
      hint.className='doc-move-hint';hint.textContent=text;
      this.doc.body.append(hint);g.hint=hint;
    }
  }
  private move=(e:PointerEvent)=>{
    const g=this.gesture;if(!g||g.pointer!==e.pointerId)return;
    if(!g.source.element.isConnected||!(e.buttons&1)){this.cancel();return;}
    if(!g.active){
      if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;
      g.active=true;g.source.element.classList.add('dragging');
      try{g.source.element.setPointerCapture(e.pointerId);}catch{/* window-level events still cover this drag */}
      const face=g.source.element.querySelector('img');
      const ghost=this.doc.createElement('div');ghost.className='roster-drag-ghost';ghost.setAttribute('aria-hidden','true');
      if(face){const copy=face.cloneNode(false) as HTMLImageElement;copy.draggable=false;ghost.append(copy);}
      const label=g.source.element.querySelector('b')?.textContent;
      if(label)ghost.append(this.doc.createTextNode(label));
      this.doc.body.append(ghost);g.ghost=ghost;this.change(true,g.source.kind,g.source.value);
    }
    e.preventDefault();
    if(g.ghost)g.ghost.style.transform=`translate(${e.clientX+18}px,${e.clientY+18}px)`;
    this.highlight(g,e.clientX,e.clientY);
  };
  private up=(e:PointerEvent)=>{
    const g=this.gesture;if(!g||g.pointer!==e.pointerId)return;
    if(!g.active){this.gesture=undefined;return;}
    this.highlight(g,e.clientX,e.clientY);
    const drop=g.target,value=g.source.value;
    e.preventDefault();e.stopPropagation();this.cancel();drop?.drop(value);
  };
  private cancelPointer=(e:PointerEvent)=>{if(this.gesture?.pointer===e.pointerId)this.cancel();};
  cancel(){
    const g=this.gesture;if(!g)return false;this.gesture=undefined;
    if(!g.active)return false;
    g.source.element.classList.remove('dragging');
    g.target?.element.classList.remove('unit-over','gear-over');g.ghost?.remove();g.hint?.remove();
    try{if(g.source.element.hasPointerCapture(g.pointer))g.source.element.releasePointerCapture(g.pointer);}catch{}
    this.suppressClick=true;this.change(false);return true;
  }
}
