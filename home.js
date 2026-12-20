const one = selector => document.querySelector(selector);
const many = selector => Array.from(document.querySelectorAll(selector));
const slides = [
  ['Производитель кровельных материалов','Кровля и фасады<br>из стали','Смотреть продукцию','#catalog'],
  ['Промышленные здания','Профнастил<br>для фасадов','Выбрать профнастил','#profnastil'],
  ['Производство МСГ','Профилирование<br>стали','О производстве','#benefits']
];
let position = 0;
function move(direction) {
  position = (position + direction + slides.length) % slides.length;
  const [label,title,action,target] = slides[position];
  many('.frames img').forEach((el,i) => el.hidden = position !== i);
  one('.kicker').textContent = label;
  one('h1').innerHTML = title;
  one('.copy-slide span').textContent = action;
  one('.copy-slide a').href = target;
  one('.scale strong').textContent = '0'+(position+1);
  one('.scale i').style.transform = 'translateX('+position*100+'%)';
}
many('.controls button').forEach((btn,i) => btn.onclick=()=>move(i ? 1 : -1));
let start;
one('.showcase').addEventListener('touchstart', e=>start=e.touches[0],{passive:true});
one('.showcase').addEventListener('touchend', e=>{
  if(!start)return;
  const dx = start.clientX - e.changedTouches[0].clientX;
  if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(start.clientY-e.changedTouches[0].clientY))move(Math.sign(dx));
  start=null;
});

function choices(selector, names, select, colors) {
  const group = one(selector);
  group.replaceChildren();
  names.forEach((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', name);
    if (colors) button.style.background = colors[i];
    else button.textContent = name;
    button.onclick = () => {
      for (const item of group.children) item.setAttribute('aria-pressed', item === button);
      select(i, name);
    };
    group.append(button);
  });
  group.firstChild.click();
}
const tones = ['#41454c','#841c32','#5f3528','#20533d','#dde0db'];
choices('.palette',['Графит · RAL 7024','Вишня · RAL 3005','Шоколад · RAL 8017','Зелёный · RAL 6005','Белый · RAL 9003'],(i,name)=>{
  one('#hue').textContent=name;
  one('.tint').style.background = i ? tones[i] : 'transparent';
  one('.tint').style.mixBlendMode = i===4?'screen':'color';
},tones);
const categories = many('#categories a');
const cards = many('.product');
const grades = ['Все серии','Премиум','Стандарт','Эконом'];
cards.forEach(card=>{
  card.dataset.grade = card.closest('.tier').querySelector('.tier-name').textContent;
  card.querySelector('small').textContent = 'Серия · '+card.dataset.grade;
  card.dataset.kind = card.dataset.slug.replace(/^[a-z]+-/,'').replace(/-0\d+$/,'').replace('accessories','drainage');
});
function selectKind(hash){
  const kind = hash.slice(1);
  const category = categories.find(el=>el.dataset.kind === kind);
  if(!category && kind!=='all')return;
  categories.forEach(el=>el.setAttribute('aria-current',el===category));
  one('#selection').hidden=false;
  one('#category-name').textContent=category?.textContent || 'Весь каталог';
  const matches = cards.filter(el=>!category || el.dataset.kind===kind);
  choices('.grade',grades.filter((name,i)=>!i || matches.some(el=>el.dataset.grade===name)),(i,name)=>{
    for (const el of cards) el.hidden=!matches.includes(el) || (i>0 && el.dataset.grade!==name);
  });
  one('#selection').scrollIntoView();
}
one('#reset').onclick=()=>{
  one('#selection').hidden=true;
  categories.forEach(el=>el.removeAttribute('aria-current'));
  location.hash='catalog';
  one('#catalog').scrollIntoView();
};
window.addEventListener('hashchange',()=>selectKind(location.hash));
document.addEventListener('click',e=>{
  const link=e.target.closest('a');
  if(link && link.hash===location.hash)selectKind(link.hash);
});
document.addEventListener('DOMContentLoaded',()=>selectKind(location.hash));

one('#ideas .action').addEventListener('click',()=>{
  const selected = one('.palette [aria-pressed=true]').getAttribute('aria-label');
  cards.filter(el=>el.dataset.kind==='metal-tile' && !el.querySelector('.cart-control.is-active'))
    .forEach(el=>el.querySelector('.color-option[title="'+selected+'"]')?.click());
});

// Coordinates refer to the unscaled original artwork, including its margins.
const roofViews = [
  {
    image:'media/cottage.webp', size:[1448,1086], alt:'Кирпичный коттедж с двускатной крышей',
    parts:[
      [849,343,'Металлочерепица','Стальные листы с волнообразным профилем отводят осадки к карнизу. Полимерное покрытие защищает металл и задаёт цвет крыши.'],
      [575,115,'Конёк','Закрывает стык двух скатов от дождя и снега. В вентилируемой конструкции под коньковой планкой оставляют выход для воздуха.'],
      [910,194,'Выход вентиляции','Труба выводит воздух из вентиляционного канала выше кровли. Проходной элемент подбирают под профиль листа, чтобы вода не попадала в стык.'],
      [524,266,'Торцевая планка','Закрывает боковую кромку покрытия со стороны фронтона. Защищает край листа от ветра, а торцы обрешётки от осадков.'],
      [178,363,'Подшивка свеса','Закрывает нижнюю сторону выступающей части крыши. Здесь видна деревянная подшивка фронтонного свеса.'],
      [1154,522,'Жёлоб','Собирает воду по нижнему краю ската. Небольшой уклон направляет её к воронке и дальше в водосточную трубу.'],
      [728,703,'Водосточная труба','Принимает воду из воронки. Внизу поток направляют в ливневую систему или отводят от фундамента.']
    ]
  },
  {
    image:'assets/roof-sandwich-exploded.png', size:[760,424], alt:'Семь элементов утеплённой кровли в разрезе',
    parts:[
      [451,71,'Металлочерепица','Наружное покрытие принимает на себя дождь и снег. Листы крепят к обрешётке кровельными саморезами с уплотнителями.'],
      [238,125,'Обрешётка','Поперечные доски служат опорой для листов. Шаг обрешётки выбирают под конкретный профиль металлочерепицы.'],
      [395,208,'Гидроизоляция','Мембрана под покрытием защищает утеплитель от капель конденсата. Над ней контробрешётка создаёт зазор для движения воздуха.'],
      [219,231,'Утеплитель','Минеральная вата между стропилами замедляет потери тепла. Плиты укладывают плотно, без щелей и сквозных стыков.'],
      [515,258,'Стропила','Несущие балки образуют скаты и передают вес кровли и снеговую нагрузку на опоры. Их сечение и шаг определяют расчётом.'],
      [302,330,'Пароизоляция','Со стороны помещения плёнка ограничивает поступление водяного пара в утеплитель. Стыки полотен и примыкания герметизируют.'],
      [466,350,'Внутренняя отделка','Облицовка закрывает конструкцию со стороны мансарды. На схеме показана деревянная обшивка.']
    ]
  },
  {
    image:'assets/roof-assembled.png', size:[500,279], alt:'Скатная крыша в сборе с водостоком',
    parts:[
      [318,86,'Кровельное покрытие','Металлочерепицу укладывают с нахлёстом. Нижний край листов выводят над жёлобом, чтобы вода стекала в него.'],
      [195,35,'Конёк','Верхняя планка перекрывает зазор между скатами. Под ней располагают элементы защиты от задувания снега.'],
      [148,154,'Фронтон','Треугольная часть стены между скатами закрывает чердачное пространство. На этой схеме она обшита деревом.'],
      [327,148,'Карнизный свес','Нижняя часть ската выступает за стену. Карниз защищает фасад от осадков, а вдоль него проходит водосточный жёлоб.'],
      [406,194,'Водосток','Жёлоб соединяется с вертикальной трубой через воронку и колена. Изгиб позволяет провести трубу от края свеса к стене.']
    ]
  }
];
const modes = many('.roof-modes button');
const plane = one('.roof-plane');
const pinGroup = one('.roof-pins');
const partGroup = one('.roof-list');
let activeView = 0;
let selectedPart = 0;
function selectPart(index){
  const parts = roofViews[activeView].parts;
  selectedPart = index;
  for (const group of [pinGroup,partGroup]) {
    [...group.children].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  }
  one('.roof-count').textContent = index<0 ? 'Выберите деталь' : '0'+(index+1)+' / 0'+parts.length;
  one('#roof-note h3').textContent = index<0 ? 'Где что находится?' : parts[index][2];
  one('#roof-note p').textContent = index<0 ? 'Нажмите на знак «+» или название в списке, чтобы узнать назначение элемента.' : parts[index][3];
}
function setRoofView(index){
  activeView=index;
  modes.forEach((mode,i)=>mode.setAttribute('aria-pressed',String(i===index)));
  const {image,alt,parts,size:[width,height]}=roofViews[index];
  const photo=plane.querySelector('img');
  plane.style.aspectRatio=width+'/'+height;
  photo.src=image;
  photo.alt=alt;
  pinGroup.replaceChildren();
  partGroup.replaceChildren();
  parts.forEach(([x,y,name],i)=>{
    const pin=document.createElement('button');
    pin.style.left=x/width*100+'%';
    pin.style.top=y/height*100+'%';
    pin.setAttribute('aria-label',name);
    pin.title=name;
    const label=document.createElement('button');
    label.textContent=name;
    for(const button of [pin,label]){
      button.type='button';
      button.setAttribute('aria-controls','roof-note');
      button.onclick=()=>selectPart(selectedPart===i ? -1 : i);
    }
    pinGroup.append(pin);
    partGroup.append(label);
  });
  selectPart(0);
}
modes.forEach((button,i)=>button.onclick=()=>setRoofView(i));
many('.roof-navigation button').forEach((button,i)=>button.onclick=()=>{
  const length=roofViews[activeView].parts.length;
  const from=selectedPart<0 ? (i?-1:0) : selectedPart;
  selectPart((from+(i?1:-1)+length)%length);
});
setRoofView(0);
const partsLink=document.createElement('a');
partsLink.className='roof-shop';
one('.roof-list').after(partsLink);
function linkPart(){
  const name=one('#roof-note h3').textContent;
  const dest={
    'Металлочерепица':'metal-tile.html','Кровельное покрытие':'metal-tile.html',
    'Конёк':'accessories.html?q=конек','Торцевая планка':'accessories.html?q=ветровая',
    'Карнизный свес':'accessories.html?q=карнизная','Водосток':'drainage.html',
    'Жёлоб':'drainage.html','Водосточная труба':'drainage.html'
  }[name];
  partsLink.href=dest||'catalog.html';
  partsLink.textContent=dest?'Посмотреть в каталоге →':'Весь каталог →';
}
linkPart();
one('#story').addEventListener('click',linkPart);
