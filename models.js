import * as T from './vendor/three-169.min.js';

// Illustrative sections in relative units. X is across the profile, Z runs down the sheet.
const metal=(color=0x46505c)=>new T.MeshPhongMaterial({
  color,specular:0x555962,shininess:38,side:T.DoubleSide
});
function add(group,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  m.castShadow=m.receiveShadow=true;
  group.add(m);
  return m;
}
function box(group,material,w,h,d,x,y,z){
  return add(group,new T.BoxGeometry(w,h,d),material,x,y,z);
}
// Folded strip with separate face normals at the bends.
function fold(group,material,profile,length,dx=0,dy=0){
  const geo=new T.BufferGeometry(),pts=[],idx=[];
  for(let i=1;i<profile.length;i++){
    const n=pts.length/3;
    for(const [x,y] of [profile[i-1],profile[i]])for(const z of [-length/2,length/2])pts.push(x,y,z);
    idx.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return add(group,geo,material,dx,dy);
}
function tile(group,paint){
  // The press step crosses all six longitudinal waves at each row.
  const path=[];
  for(let row=0;row<3;row++){
    const z=row*1.6;
    path.push([z,0],[z+.035,.012],[z+1.49,.157],[z+1.53,.152],[z+1.57,.132],[z+1.585,.03]);
  }
  path.push([4.8,0],[4.92,.01]);
  const positions=[],indices=[],cols=180;
  for(let i=0;i<path.length;i++){
    for(let j=0;j<=cols;j++){
      const x=j*6/cols,phase=x*Math.PI*2;
      const wave=Math.pow(.5+.5*Math.cos(phase+.42*Math.sin(phase)),1.45);
      positions.push(x-3,path[i][1]+wave*.235,path[i][0]-2.46+.085*wave);
      if(i && j){
        const n=i*(cols+1)+j;
        indices.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  add(group,geo,paint);
}
function model(key){
  const group=new T.Group(),paint=metal();
  let yaw=.56,elevation=.63;
  if(key==='tile')tile(group,paint);
  if(key==='sheet' || key==='silver'){
    if(key==='silver')paint.color.setHex(0xbfc6d1);
    const points=[];
    for(let i=-3;i<3;i++)points.push([i,0],[i+.47,0],[i+.58,.22],[i+.86,.22],[i+.98,0]);
    points.push([3.24,0]);
    fold(group,paint,points,5.2);
  }
  if(key==='panel'){
    const core=new T.MeshLambertMaterial({color:0xe6cc91});
    box(group,core,6,.68,4.2,0,0,0);
    for(const side of [-1,1]){
      box(group,side===1?paint:metal(0xced3da),6,.038,4.25,0,.353*side,0);
      for(let i=-2.9;i<3;i+=.3)box(group,paint,.07,.023,4.25,i,.381*side,0);
    }
    box(group,core,.2,.26,4.2,3.1,0,0);
    elevation=.50;
  }
  if(key==='mesh'){
    const wire=metal(0x30383f);
    const rows=[[-2,0],[-1.40,0],[-1.24,.15],[-1.08,0],[-.54,0],[0,0],[.54,0],[1.08,0],[1.24,.15],[1.40,0],[2,0]];
    const path=new T.CurvePath();
    for(let i=1;i<rows.length;i++){
      path.add(new T.LineCurve3(new T.Vector3(0,...rows[i-1]),new T.Vector3(0,...rows[i])));
    }
    const rod=new T.TubeGeometry(path,100,.019,6,false);
    for(let i=0;i<31;i++){
      add(group,rod,wire,-3+i*.2,0,0);
    }
    const cross=new T.CylinderGeometry(.019,.019,6,8);
    for(const [y,z] of rows)add(group,cross,wire,0,y,z+.03).rotation.z=Math.PI/2;
    for(const x of [-3.06,3.06])box(group,wire,.14,4.3,.14,x,-.05,-.05);
    elevation=.21;yaw=-.48;
  }
  if(key==='fence'){
    const rail=metal(0x242931);
    for(const y of [-1.4,1.4])box(group,rail,6,.18,.17,0,y,-.17);
    for(let i=-3;i<=3;i++){
      const bar=fold(group,paint,[[-.33,-.07],[-.29,-.07],[-.22,.07],[-.07,.07],[0,.04],[.07,.07],[.22,.07],[.29,-.07],[.33,-.07]],4.1,i*.87);
      const points=bar.geometry.attributes.position;
      for(let p=0;p<points.count;p++)if(points.getZ(p)<0)points.setZ(p,-2.16+.95*points.getX(p)**2);
      bar.rotation.x=Math.PI/2;
    }
    elevation=.22;yaw=-.48;
  }
  if(['ridge','edge','corner','pipe','gutter'].includes(key)){
    yaw=.98;elevation=.45;
    if(key==='ridge')fold(group,paint,[[-1.3,-.25],[-1.39,-.27],[-1.38,-.2],[-1.04,-.2],[-.1,.38],[.1,.38],[1.04,-.2],[1.38,-.2],[1.39,-.27],[1.3,-.25]],6);
    if(key==='edge')fold(group,paint,[[-1,.3],[-1,.42],[.46,.42],[.46,-.56],[.6,-.65],[.6,-.74]],6);
    if(key==='corner')fold(group,metal(0x333e4b),[[-.84,.5],[-.9,.55],[-.9,.6],[.51,.6],[.6,.51],[.6,-.9],[.55,-.9],[.5,-.84]],6);
    if(key==='gutter'){
      const path=Array.from({length:51},(_,i)=>[-Math.cos(i*Math.PI/50),-Math.sin(i*Math.PI/50)]);
      path.unshift([-1.07,.13],[-1,.14]);
      fold(group,paint,path,6);
      add(group,new T.CylinderGeometry(.098,.098,6,36,true),paint,1.07,0).rotation.x=Math.PI/2;
      elevation=.66;
    }
    if(key==='pipe'){
      const path=[[.63,-3],[.63,2.4],[.675,2.48],[.675,2.96],[.69,3],[.65,3],[.65,2.49],[.608,2.4],[.608,-3],[.63,-3]];
      add(group,new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),80),paint).rotation.x=Math.PI/2;
      elevation=.35;
    }
  }
  const bounds=new T.Box3().setFromObject(group);
  group.position.sub(bounds.getCenter(new T.Vector3()));
  return {group,yaw,elevation,height:bounds.max.y-bounds.min.y};
}

export function createViewer(canvas){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)throw new Error('WebGL2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2.5));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,80);
  scene.add(new T.HemisphereLight(0xf5f8ff,0xd1cede,1.35));
  function light(x,y,z,intensity,color){
    const l=new T.DirectionalLight(color,intensity);
    l.position.set(x,y,z);scene.add(l);return l;
  }
  const keyLight=light(-5,9,5,2.1,0xfffaf4);
  keyLight.castShadow=true;
  Object.assign(keyLight.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:28});
  keyLight.shadow.mapSize.set(1024,1024);
  keyLight.shadow.bias=-.00015;keyLight.shadow.normalBias=.012;
  light(3,3,-7,2.25,0xe3edff);
  light(-6,4,-4,1.35,0xffffff);
  const floor=new T.Mesh(new T.PlaneGeometry(22,22),new T.ShadowMaterial({opacity:.16}));
  floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;scene.add(floor);
  const stock=new Map();
  let item,yaw,elevation,zoom=1,frame=0,span=1;
  const parent=canvas.parentElement;
  function fit(){
    // Fit the actual projected vertices, so long fittings and flat sheets share the same viewer.
    const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    const point=new T.Vector3();
    let x=0,y=0;
    item.group.updateMatrixWorld();
    for(const mesh of item.group.children){
      const attr=mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        point.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
        x=Math.max(x,Math.abs(right.dot(point)));y=Math.max(y,Math.abs(up.dot(point)));
      }
    }
    span=Math.max(x*1.08*parent.clientHeight/parent.clientWidth,y*1.15);
  }
  function draw(refit=false){
    if(!item||!parent.clientWidth||!parent.clientHeight)return;
    const w=parent.clientWidth,h=parent.clientHeight;
    camera.position.setFromSphericalCoords(20,Math.PI/2-elevation,yaw);
    camera.lookAt(0,0,0);camera.updateMatrixWorld();
    if(refit)fit();
    const half=span/zoom;
    Object.assign(camera,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});
    camera.updateProjectionMatrix();
    floor.visible=elevation>.12;
    renderer.render(scene,camera);
  }
  function resize(){
    renderer.setSize(parent.clientWidth,parent.clientHeight,false);
    draw(true);
  }
  function reset(){
    yaw=item.yaw;elevation=item.elevation;zoom=1;resize();
  }
  function show(key){
    if(item)scene.remove(item.group);
    if(!stock.has(key))stock.set(key,model(key));
    item=stock.get(key);scene.add(item.group);
    floor.position.y=-item.height*.5-.035;
    reset();
  }
  function rotate(dx,dy){
    yaw-=dx;elevation=T.MathUtils.clamp(elevation+dy,-1.5,1.5);
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw(true);});
  }
  let drag;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag=e;
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    const scale=5/canvas.clientWidth;
    rotate((e.clientX-drag.clientX)*scale,(e.clientY-drag.clientY)*scale);
    drag=e;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta){e.preventDefault();rotate(delta[0]*.15,delta[1]*.15);}
    if(e.key==='Home')reset();
  };
  new ResizeObserver(resize).observe(parent);
  return {show,reset,zoom(factor){zoom=T.MathUtils.clamp(zoom*factor,.65,2.5);draw();}};
}
