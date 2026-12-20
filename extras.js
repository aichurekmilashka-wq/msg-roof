(() => {
  const get=id=>document.getElementById(id);
  const type=get('type'),query=get('query'),grid=document.querySelector('.extras');
  const families=new Map(accessoriesData.map(x=>[x.product_type,x.product_type_display]));
  for(const [key,name] of [...families].sort((a,b)=>a[1].localeCompare(b[1],'ru')))type.add(new Option(name,key));
  const normalize=text=>text.toLowerCase().replace(/ё/g,'е').replace(/[xх×*]/g,'х');
  query.value=new URLSearchParams(location.search).get('q')||'';
  let limit=12;
  const cart=()=>JSON.parse(localStorage.getItem('mc37_cart_items')||'[]');
  function render(){
    const words=normalize(query.value.trim()).split(/\s+/);
    const rows=accessoriesData.filter(x=>(!type.value||x.product_type===type.value)&&words.every(w=>normalize(x.name+' '+x.product_type_display).includes(w)));
    get('matches').textContent=rows.length?'Найдено позиций: '+rows.length:'Нет совпадений. Попробуйте другой размер или сбросьте фильтры.';
    get('more').hidden=rows.length<=limit;
    grid.replaceChildren();
    for(const x of rows.slice(0,limit)){
      const card=document.createElement('article');
      card.innerHTML='<img loading="lazy" alt=""><h2></h2><div><input type="number" min="1" max="9999" step="1" required value="1" aria-label="Количество"><button type="button" class="primary">В корзину</button></div><small role="status"></small>';
      const image=x.photo||'static/images/no-photo.svg';
      card.querySelector('img').src=image;
      card.querySelector('h2').textContent=x.name;
      const input=card.querySelector('input'),status=card.querySelector('small');
      card.querySelector('button').onclick=()=>{
        if(!input.reportValidity())return;
        try{
          const items=cart(),slug='extra-'+x.id;
          let item=items.find(a=>a.slug===slug);
          if(!item){
            item={slug,id:slug,name:x.name,image,category:'Доборные элементы',specs:[x.product_type_display],url:'accessories.html?q='+encodeURIComponent(x.name),qty:0,priceOnRequest:true,price:0,unit:/комплект/i.test(x.name)?'компл.':'шт.'};
            items.push(item);
          }
          item.qty+=Number(input.value);item.selected=true;
          localStorage.setItem('mc37_cart_items',JSON.stringify(items));
          document.querySelector('.cart-count').textContent=items.reduce((sum,it)=>sum+it.qty,0);
          status.textContent='В корзине: '+item.qty+' '+item.unit;
        }catch{status.textContent='Разрешите хранение данных в браузере.';}
      };
      grid.append(card);
    }
  }
  query.oninput=type.onchange=()=>{limit=12;render();};
  get('clear').onclick=()=>{query.value='';type.value='';limit=12;render();};
  get('more').onclick=()=>{limit+=12;render();};
  render();
})();
