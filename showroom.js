(() => {
  // Positions are proportions of the original images, before object-fit cropping.
  const scenes = [
    {title:['Металлочерепица','для коттеджа'],photo:'home',alt:'Кирпичный дом с двускатной крышей из металлочерепицы',
      parts:[
        ['tile','Металлочерепица','metal-tile.html',54,38],
        ['ridge','Конёк кровли','accessories.html?q=конек',33,20],
        ['edge','Торцевая планка','accessories.html?q=ветровая',17,34],
        ['gutter','Водосточный жёлоб','drainage.html',77,56],
        ['pipe','Водосточная труба','drainage.html',28,72]
      ]},
    {title:['Профнастил для','двускатной крыши'],photo:'barn',alt:'Загородный дом с двускатной крышей из профлиста',
      parts:[
        ['sheet','Кровельный профнастил','profnastil.html',45,37],
        ['edge','Торцевая планка','accessories.html?q=ветровая',75,28],
        ['gutter','Водосточный жёлоб','drainage.html',29,51],
        ['pipe','Водосточная труба','drainage.html',64,68]
      ]},
    {title:['Профнастил','для фасада цеха'],photo:'hall',focus:.80,alt:'Фасад промышленного здания с ленточным остеклением',
      parts:[
        ['sheet','Профнастил','profnastil.html',53,36],
        ['panel','Сэндвич-панель','psp.html',68,80],
        ['corner','Наружный угол','accessories.html?q=угол внешний',77.2,17]
      ]},
    {title:['Сэндвич-панели','для склада'],photo:'warehouse',alt:'Склад с фасадом из сэндвич-панелей и светлой крышей',
      parts:[
        ['panel','Стеновая сэндвич-панель','psp.html',32,62],
        ['silver','Профнастил для кровли','profnastil.html',59,35],
        ['pipe','Водосточная труба','drainage.html',24.5,50]
      ]},
    {title:['Штакетник','для участка'],photo:'plot',alt:'Металлический штакетник и ворота с обшивкой из профлиста',
      parts:[
        ['fence','Металлический штакетник','fencing.html',24,53],
        ['sheet','Профнастил для ворот','profnastil.html',76,59],
        ['tile','Металлочерепица','metal-tile.html',44,17]
      ]},
    {title:['Сетчатый забор','у гаража'],photo:'garage',alt:'Кирпичный гараж и ограждение из сварных сетчатых секций',
      parts:[
        ['mesh','Секция 3D-забора','fencing.html',71,64],
        ['sheet','Кровельный профнастил','profnastil.html',51,23],
        ['edge','Торцевая планка','accessories.html?q=ветровая',30,20],
        ['pipe','Водосточная труба','drainage.html',44,40]
      ]}
  ];
  const details={
    tile:'Сталь 0,45–0,55 мм',ridge:'Для стыка двух скатов',edge:'Для защиты края кровли',
    pipe:'Отвод воды от жёлоба',gutter:'Сбор воды со ската',corner:'Для стыка стен',
    sheet:'Полимерное покрытие',silver:'Трапециевидный профиль',
    panel:'Облицовка из стали',fence:'Сталь 0,45 или 0,50 мм',mesh:'Пруток Ø 3,5 или 4 мм'
  };
  const hero=document.querySelector('.showroom');
  const get=selector=>hero.querySelector(selector);
  const tabs=[...hero.querySelectorAll('.scene-choices button')];
  const photo=get('.scene-photo img'),dots=get('.scene-dots'),holder=get('.scene-view');
  const preview=get('.scene-render img'),canvas=get('canvas'),dialog=get('dialog');
  const pad=n=>String(n).padStart(2,'0');
  const playback=get('.scene-play');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const interval=6000;
  let paused=reduced.matches,visible=false,timer,holding=false;
  const nextPhoto=new Image();
  nextPhoto.fetchPriority='low';
  function schedule(delay=interval){
    clearTimeout(timer);
    if(paused || !visible || document.hidden || dialog.open || holding)return;
    if(hero.querySelector('.scene-dots :focus-visible,.scene-card canvas:focus-visible,.scene-info a:focus-visible'))return;
    timer=setTimeout(()=>scene(current+1),delay);
  }
  function setPaused(value){
    paused=value;
    playback.dataset.paused=String(paused);
    playback.title=paused?'Продолжить показ':'Приостановить показ';
    playback.setAttribute('aria-label',playback.title);
    playback.querySelector('path').setAttribute('d',paused?'M4 2l9 6-9 6Z':'M5 3v10M11 3v10');
    hero.querySelectorAll('[aria-live]').forEach(el=>el.setAttribute('aria-live',paused?'polite':'off'));
    schedule();
  }
  playback.onclick=()=>setPaused(!paused);
  reduced.addEventListener('change',()=>setPaused(reduced.matches));
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    schedule();
  }).observe(hero);
  document.addEventListener('visibilitychange',()=>schedule());
  hero.addEventListener('pointerdown',()=>{
    holding=true;
    clearTimeout(timer);
  });
  function release(){
    if(!holding)return;
    holding=false;
    schedule();
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  hero.addEventListener('focusin',()=>schedule());
  hero.addEventListener('focusout',()=>queueMicrotask(()=>schedule()));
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
    get('.scene-info p').textContent=details[key];
    preview.alt=name;
    preview.src='media/models/'+key+'.webp';
    if(viewer)viewer.show(key);
    schedule(interval*2);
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
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===Math.floor(current/2))));
    get('.scene-index strong').textContent=pad(current+1);
    get('.scene-total').textContent=pad(scenes.length);
    get('.scene-track div').style.width=100*(current+1)/scenes.length+'%';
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
    if(!reduced.matches){
      for(const el of [photo,get('h1'),get('.scene-card')]){
        el.animate([{opacity:.4},{opacity:1}],{duration:350,easing:'ease-out'});
      }
    }
    nextPhoto.src='media/'+scenes[(current+1)%scenes.length].photo+'.webp';
    schedule();
  }
  photo.onload=align;
  new ResizeObserver(align).observe(photo);
  tabs.forEach((tab,i)=>tab.onclick=()=>scene(i*2));
  hero.querySelectorAll('.scene-steps>button').forEach((button,i)=>button.onclick=()=>scene(current+(i?1:-1)));
  function browse(e,change){
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      change(e.key==='ArrowRight'?1:-1);
    }
  }
  dots.onkeydown=e=>browse(e,delta=>{
    select(part+delta);
    dots.children[part].focus({preventScroll:true});
  });
  get('.scene-steps').onkeydown=e=>browse(e,delta=>scene(current+delta));
  get('.scene-choices').onkeydown=e=>browse(e,delta=>scene(current+delta));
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
    schedule();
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
    schedule();
  };
  reset.hidden=get('.scene-zoom').hidden=true;
  setPaused(paused);
  scene(0);
  function fallback(){
    viewer=null;
    canvas.hidden=reset.hidden=get('.scene-zoom').hidden=true;
    preview.hidden=false;
  }
  import('./models.js?v=6').then(({createViewer})=>{
    viewer=createViewer(canvas);
    viewer.show(scenes[current].parts[part][0]);
    preview.hidden=true;
    canvas.hidden=reset.hidden=get('.scene-zoom').hidden=false;
    reset.onclick=()=>viewer.reset();
    hero.querySelectorAll('.scene-zoom button').forEach((btn,i)=>btn.onclick=()=>viewer.zoom(i?1.2:1/1.2));
    canvas.addEventListener('webglcontextlost',fallback);
  }).catch(fallback);
})();
