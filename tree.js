const atlasNames = ['skills','skills-disabled','frame','background','group-background'];
const images = new Map();
const image = name => {
  if (!images.has(name)) {
    const img = new Image();
    img.src = './assets/' + name + '.webp';
    images.set(name,img);
  }
  return images.get(name);
};

export function createTree(canvas, data, onSelect) {
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a695ff';
  const ctx = canvas.getContext('2d');
  const pointers = new Map();
  const recommended = new Map(data.order.map(({key,step}) => [key,step]));
  const entries = Object.entries(data.nodes);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let scene = false, allocated = new Set(), next, selected;
  let width, height, x = 0, y = 0, zoom = .34;
  let redraw = 0, transition = 0, dragged = false, startPoint;

  const edgePath = ([from,to,cx,cy]) => {
    const a = data.nodes[from], b = data.nodes[to];
    const path = new Path2D();
    path.moveTo(a.x,a.y);
    if (cx === undefined) path.lineTo(b.x,b.y);
    else {
      const start = Math.atan2(a.y-cy,a.x-cx), end = Math.atan2(b.y-cy,b.x-cx);
      const arc = Math.atan2(Math.sin(end-start),Math.cos(end-start));
      path.arc(cx,cy,Math.hypot(a.x-cx,a.y-cy),start,start+arc,arc<0);
      path.lineTo(b.x,b.y);
    }
    return path;
  };
  const paths = [false,true].map(asc => {
    const network = new Path2D(), route = [];
    for (const edge of data.edges) {
      if (Boolean(data.nodes[edge[0]].asc) !== asc) continue;
      const path = edgePath(edge);
      network.addPath(path);
      if (recommended.has(edge[0]) && recommended.has(edge[1])) route.push([edge,path]);
    }
    return {network,route};
  });

  const sprite = (atlas,key,nx,ny,size) => {
    const frame = data.atlases[atlas][key], img = image(atlas);
    if (!frame || !img.complete || !img.naturalWidth) return false;
    const [sx,sy,sw,sh] = frame;
    const w = size || sw*2, h = w*sh/sw;
    ctx.drawImage(img,sx,sy,sw,sh,nx-w/2,ny-h/2,w,h);
    return true;
  };
  const ring = (n, radius, colour, weight) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = weight/zoom;
    ctx.beginPath();
    ctx.arc(n.x,n.y,radius,0,2*Math.PI);
    ctx.stroke();
  };
  const paintNode = ([id,n]) => {
    const active = recommended.has(id), done = allocated.has(id);
    const iconType = n.kind === 'keystone' ? 'keystone' : n.kind === 'notable' ? 'notable' : 'normal';
    const art = active || id === selected ? 'skills' : 'skills-disabled';
    const prefix = art === 'skills' ? 'Active' : 'Inactive';
    if (n.icon && zoom >= .055) {
      sprite(art,iconType+prefix+':'+n.icon,n.x,n.y) ||
        sprite(art,'normal'+prefix+':'+n.icon,n.x,n.y,64);
    } else if (n.name) {
      ctx.fillStyle = done ? '#6fdba0' : active ? accent : '#5a5a66';
      ctx.beginPath();ctx.arc(n.x,n.y,(active ? 2.6 : 1.3)/zoom,0,Math.PI*2);ctx.fill();
    }
    const frame = {
      normal:scene ? 'AscendancyFrameNormalUnallocated' : 'PSSkillFrame',
      notable:scene ? 'AscendancyFrameNotableUnallocated' : 'NotableFrameUnallocated',
      keystone:'KeystoneFrameUnallocated',jewel:'JewelFrameUnallocated',ascStart:'AscendancyStartNode'
    }[n.kind];
    if (frame && n.name && zoom >= .055) sprite('frame','frame:'+frame,n.x,n.y);
    const radius = Math.max(5/zoom,n.kind === 'normal' ? 43 : 65);
    if (active) ring(n,radius,done ? '#6fdba0' : accent,1.5);
    if (id === selected) ring(n,radius+4/zoom,'#ccdbeb',1.5);
    if (id === next) {
      ring(n,radius+9/zoom,'#ffffff',3);
      ring(n,radius+17/zoom,accent,1.4);
    }
  };
  function paint() {
    redraw = 0;
    if (!width || !height) return;
    const scale = canvas.width/width;
    ctx.setTransform(scale,0,0,canvas.height/height,0,0);
    const tile = image('background');
    ctx.fillStyle = tile.complete && tile.naturalWidth ? ctx.createPattern(tile,'repeat') : '#151317';
    ctx.fillRect(0,0,width,height);
    ctx.translate(x,y);ctx.scale(zoom,zoom);
    const start = data.nodes[scene ? data.start.asc : data.start.main];
    ctx.globalAlpha = scene ? .67 : .78;
    if (start && data.art) sprite(data.art.sheet,scene ? data.art.asc : data.art.main,start.x,start.y);
    ctx.globalAlpha = 1;
    const {network,route} = paths[Number(scene)];
    ctx.strokeStyle = '#45454f';ctx.lineWidth = Math.max(3,.75/zoom);ctx.stroke(network);
    for (const [edge,path] of route) {
      ctx.strokeStyle = edge.every(key => allocated.has(key)) ? '#6fdba0' : accent;
      ctx.lineWidth = Math.max(5,1.5/zoom);ctx.stroke(path);
    }
    const visible = entries.filter(([,n]) => Boolean(n.asc) === scene &&
      n.x*zoom+x > -90 && n.x*zoom+x < width+90 && n.y*zoom+y > -90 && n.y*zoom+y < height+90
    );
    visible.forEach(paintNode);
  }
  const draw = () => { if (!redraw) redraw = requestAnimationFrame(paint); };
  for (const name of [...atlasNames,data.art?.sheet].filter(Boolean)) image(name).addEventListener('load',draw);
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(devicePixelRatio||1,2);
    x += (w-(width||w))/2;y += (h-(height||h))/2;
    width = w;height = h;
    canvas.width = Math.round(w*ratio);canvas.height = Math.round(h*ratio);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);resize();

  const cancelTransition = () => {cancelAnimationFrame(transition);transition=0;};
  function moveTo(nx,ny,nz,animate=true) {
    cancelTransition();
    if (!animate || reducedMotion.matches) {
      x=nx;y=ny;zoom=nz;draw();return;
    }
    const sx=x,sy=y,sz=zoom,t=performance.now();
    const update = time => {
      const elapsed=Math.min(1,(time-t)/260), ease=1-(1-elapsed)**3;
      x=sx+(nx-sx)*ease;y=sy+(ny-sy)*ease;zoom=sz+(nz-sz)*ease;draw();
      transition=elapsed<1 ? requestAnimationFrame(update) : 0;
    };
    transition=requestAnimationFrame(update);
  }
  const focus = (key, animate=true) => {
    const n = data.nodes[key];
    const scale = scene ? .28 : .34;
    moveTo(width/2-n.x*scale,height/2-n.y*scale,scale,animate);
  };
  function overview(animate=true) {
    const keys = scene ? entries.filter(([,n]) => n.asc).map(([key]) => key)
      : data.order.filter(({key}) => !data.nodes[key].asc).map(({key}) => key);
    const xs=keys.map(key=>data.nodes[key].x), ys=keys.map(key=>data.nodes[key].y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    const z=Math.min((width-50)/(right-left),(height-50)/(bottom-top),.36);
    moveTo(width/2-(left+right)*z/2,height/2-(top+bottom)*z/2,z,animate);
  }
  function scaleAt(factor,px=width/2,py=height/2,oldX=px,oldY=py) {
    const nz = Math.max(.008,Math.min(1.65,zoom*factor));
    x=px-(oldX-x)*nz/zoom;y=py-(oldY-y)*nz/zoom;zoom=nz;draw();
  }
  const point = e => {
    const rect=canvas.getBoundingClientRect();
    return [e.clientX-rect.left,e.clientY-rect.top];
  };
  const gap = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const middle = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    cancelTransition();
    canvas.setPointerCapture(e.pointerId);
    const p=point(e);
    if (!pointers.size) {startPoint=p;dragged=false;}
    else dragged=true;
    pointers.set(e.pointerId,p);
  };
  canvas.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const before=[...pointers.values()], p=point(e), previous=pointers.get(e.pointerId);
    pointers.set(e.pointerId,p);
    if (before.length>1) {
      const after=[...pointers.values()], a=middle(...after), b=middle(...before);
      scaleAt(gap(...after)/Math.max(1,gap(...before)),...a,...b);
    } else if (dragged || gap(p,startPoint)>5) {
      const origin=dragged?previous:startPoint;
      dragged=true;x+=p[0]-origin[0];y+=p[1]-origin[1];draw();
    }
  };
  canvas.onpointerup = e => {
    if (!pointers.delete(e.pointerId) || dragged) return;
    const [px,py]=point(e);
    let result, best=Infinity;
    for (const [id,n] of entries) {
      if (!n.name || Boolean(n.asc)!==scene) continue;
      const distance=gap([px,py],[n.x*zoom+x,n.y*zoom+y]);
      if (distance<best && distance<=Math.max(22,48*zoom)) {result=id;best=distance;}
    }
    if (result) onSelect(result);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => pointers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();cancelTransition();scaleAt(Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.003),...point(e));
  },{passive:false});
  canvas.onkeydown = e => {
    const directions={ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48,0]};
    if (!directions[e.key] && !['+','=','-'].includes(e.key)) return;
    e.preventDefault();cancelTransition();
    if (directions[e.key]) {x+=directions[e.key][0];y+=directions[e.key][1];draw();}
    else scaleAt(e.key==='-'?.8:1.25);
  };
  return {
    update(state, snap=false) {
      const changed=scene!==state.scene;
      ({scene,allocated,next,selected}=state);
      if (snap || changed) {
        if (next) focus(next,!changed && state.animate);
        else overview(!changed && state.animate);
      }
      draw();
    }, focus, overview,
    zoom(factor) {cancelTransition();scaleAt(factor);},
    destroy() {observer.disconnect();cancelTransition();cancelAnimationFrame(redraw);}
  };
}
