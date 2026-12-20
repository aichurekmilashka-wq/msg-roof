(() => {
  // Positions are proportions of the original images, before object-fit cropping.
  const scenes = [
    {title:['Кровля для','частного дома'],photo:'home',alt:'Кирпичный дом с двускатной крышей из металлочерепицы',
      parts:[
        ['tile','Металлочерепица','metal-tile.html',54,38],
        ['ridge','Конёк кровли','accessories.html?q=конек',33,20],
        ['edge','Торцевая планка','accessories.html?q=ветровая',17,34],
        ['gutter','Водосточный жёлоб','drainage.html',77,56],
        ['pipe','Водосточная труба','drainage.html',28,72]
      ]},
    {title:['Фасады для','предприятий'],photo:'hall',focus:.80,alt:'Фасад промышленного здания с ленточным остеклением',
      parts:[
        ['sheet','Профнастил','profnastil.html',53,36],
        ['panel','Сэндвич-панель','psp.html',68,80],
        ['corner','Наружный угол','accessories.html?q=угол внешний',77.2,17]
      ]},
    {title:['Ограждения','для участка'],photo:'plot',alt:'Металлический штакетник и ворота с обшивкой из профлиста',
      parts:[
        ['fence','Металлический штакетник','fencing.html',24,53],
        ['sheet','Профнастил для ворот','profnastil.html',76,59],
        ['tile','Металлочерепица','metal-tile.html',44,17]
      ]}
  ];
  const hero=document.querySelector('.showroom');
  const get=selector=>hero.querySelector(selector);
  const tabs=[...hero.querySelectorAll('.scene-choices button')];
  const photo=get('.scene-photo img'),dots=get('.scene-dots'),holder=get('.scene-view');
  const preview=get('.scene-render img'),canvas=get('canvas'),dialog=get('dialog');
  const pad=n=>String(n).padStart(2,'0');
  let current=0,part=0,viewer;
  function select(index){
    const list=scenes[current].parts;
    part=(index+list.length)%list.length;
    const [key,name,url]=list[part];
    [...dots.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===part)));
    get('.scene-info h2').textContent=get('#model-title').textContent=name;
    get('.scene-info a').href=url;
    canvas.setAttribute('aria-label',name+'. Вращайте мышью, пальцем или стрелками клавиатуры.');
    get('.scene-info a').setAttribute('aria-label','Подробнее — '+name);
    get('.scene-steps strong').textContent=pad(part+1);
    get('.scene-total').textContent=pad(list.length);
    get('.scene-track div').style.width=100*(part+1)/list.length+'%';
    preview.alt=name;
    preview.src='media/models/'+key+'.webp';
    if(viewer)viewer.show(key);
  }
  function align(){
    const {width:w,height:h}=dots.getBoundingClientRect();
    if(!photo.naturalWidth || !photo.naturalHeight || !w || !h)return;
    const scale=Math.max(w/photo.naturalWidth,h/photo.naturalHeight);
    const pw=photo.naturalWidth*scale,ph=photo.naturalHeight*scale;
    scenes[current].parts.forEach(([,,,x,y],i)=>{
      const el=dots.children[i];
      el.style.left=(x/100*pw+(scenes[current].focus??.5)*(w-pw))+'px';
      el.style.top=(y/100*ph+.5*(h-ph))+'px';
    });
    dots.style.visibility='visible';
  }
  function scene(index){
    current=(index+scenes.length)%scenes.length;
    const data=scenes[current];
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===current)));
    get('h1').replaceChildren(data.title[0]+' ',document.createElement('br'),data.title[1]);
    dots.style.visibility='hidden';
    photo.alt=data.alt;
    photo.style.objectPosition=(data.focus??.5)*100+'% 50%';
    photo.src='media/'+data.photo+'.webp';
    dots.replaceChildren(...data.parts.map(([,name],i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.title=name;
      button.setAttribute('aria-label',name);
      button.onclick=()=>select(i);
      return button;
    }));
    if(photo.complete)align();
    select(0);
  }
  photo.onload=align;
  new ResizeObserver(align).observe(photo);
  tabs.forEach((tab,i)=>tab.onclick=()=>scene(i));
  hero.querySelectorAll('.scene-steps button').forEach((button,i)=>button.onclick=()=>select(part+(i?1:-1)));
  let start;
  dots.addEventListener('touchstart',e=>{start=e.touches[0];},{passive:true});
  dots.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=start.clientX-e.changedTouches[0].clientX;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(start.clientY-e.changedTouches[0].clientY))scene(current+Math.sign(dx));
    start=null;
  });
  const expand=get('.scene-open'),reset=get('.scene-reset');
  expand.onclick=()=>{
    dialog.insertBefore(holder,get('.scene-zoom'));
    dialog.showModal();
  };
  get('.scene-bar button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    const rect=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom))dialog.close();
  };
  dialog.onclose=()=>{
    get('.scene-slot').append(holder);
    viewer?.reset();
    expand.focus({preventScroll:true});
  };
  reset.hidden=get('.scene-zoom').hidden=true;
  scene(0);
  function fallback(){
    viewer=null;
    canvas.hidden=reset.hidden=get('.scene-zoom').hidden=true;
    preview.hidden=false;
  }
  import('./models.js?v=1').then(({createViewer})=>{
    viewer=createViewer(canvas);
    viewer.show(scenes[current].parts[part][0]);
    preview.hidden=true;
    canvas.hidden=reset.hidden=get('.scene-zoom').hidden=false;
    reset.onclick=()=>viewer.reset();
    hero.querySelectorAll('.scene-zoom button').forEach((btn,i)=>btn.onclick=()=>viewer.zoom(i?1.2:1/1.2));
    canvas.addEventListener('webglcontextlost',fallback);
  }).catch(fallback);
})();
