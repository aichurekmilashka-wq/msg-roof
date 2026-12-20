const one = selector => document.querySelector(selector);
const many = selector => Array.from(document.querySelectorAll(selector));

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
