(() => {
  const get = id=>document.getElementById(id);
  const form=get('request'), f=form.elements, review=get('review');
  const topics = new Map([
    ['walls',['Стеновые сэндвич-панели','Укажите размеры стен и проёмов или приложите чертёж фасада.']],
    ['roofing',['Кровельные сэндвич-панели','Укажите размеры и уклон скатов, шаг опор или приложите проект.']],
    ['cut',['Нарезка профнастила в размер','Например, 3 500 мм — 12 листов, 2 800 мм — 6 листов.']]
  ]);
  const topic=topics.get(new URLSearchParams(location.search).get('product'));
  if(topic) f.notes.placeholder=topic[1];
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('mc37_'+key))||fallback;}catch{return fallback;}};
  const profile=read('business_profile',{});
  if(profile.name||profile.inn){
    get('company').hidden=false;
    get('company').querySelector('span').textContent='Добавить в письмо название и ИНН организации '+(profile.name||profile.inn);
    f.business.checked=location.search==='?business';
  }
  f.method.onchange=()=>{
    const shipping=f.method.value==='Доставка';
    get('place').hidden=!shipping;
    f.town.required=shipping;
  };
  const selection=()=>read('cart_items',[]).filter(it=>it.selected!==false).map(it=>
    it.name+' — '+it.qty+' '+(it.unit||'шт.')+'\n'+(it.specs||[]).join(' · '));
  function display(){
    const items=selection();
    get('lines').replaceChildren();
    if(topic) items.unshift(topic[0]);
    for(const text of (items.length?items:['Позиций нет. Опишите проект или приложите чертёж.'])){
      const line=document.createElement('p');
      line.textContent=text;
      get('lines').append(line);
    }
  }
  display();
  window.addEventListener('pageshow',display);
  window.addEventListener('storage',display);
  let body='',plan;
  const recipient='info@msg37.ru',subject='Заявка на расчёт кровли';
  form.onsubmit=e=>{
    e.preventDefault();
    get('err').textContent='';
    const reply=f.reply.value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reply) && !(/^\+?[\d\s()\-]+$/.test(reply)&&/^\d{7,15}$/.test(reply.replace(/\D/g,'')))){
      get('err').textContent='Проверьте телефон или адрес почты.';f.reply.focus();return;
    }
    const items=selection();
    plan=f.plan.files[0];
    if(plan && (plan.size>10485760 || !/\.(pdf|jpg|jpeg|png|xlsx|docx)$/i.test(plan.name))){
      get('err').textContent='Выберите PDF, JPG, PNG, XLSX или DOCX до 10 МБ.';return;
    }
    if((topic||!items.length)&&!plan&&!f.notes.value.trim()){
      get('err').textContent=topic?'Укажите размеры или приложите файл.':'Укажите, что нужно рассчитать, добавьте товар или файл.';return;
    }
    body=['Здравствуйте! Прошу рассчитать заказ.',topic?.[0],f.customer.value.trim(),reply,
      f.business.checked?[profile.name,profile.inn?'ИНН '+profile.inn:''].filter(Boolean).join(', '):'',
      f.method.value+(f.town.required?', '+f.town.value.trim():''),
      items.map((line,i)=>(i+1)+'. '+line).join('\n\n'),f.notes.value.trim(),
      plan?'Приложение: '+plan.name:''].filter(Boolean).join('\n\n');
    review.querySelector('pre').textContent=body;
    const uri='mailto:'+recipient+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    get('open-mail').hidden=!!plan||uri.length>1850;
    get('open-mail').href=uri;
    get('copy').textContent='Скопировать текст';
    get('file-name').textContent=plan?'Скачайте письмо, чтобы сохранить вложение.':'';
    form.parentElement.hidden=true;review.hidden=false;review.focus();review.scrollIntoView();
  };
  get('edit').onclick=()=>{review.hidden=true;form.parentElement.hidden=false;display();form.scrollIntoView();};
  get('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(body);get('copy').textContent='Скопировано';}
    catch{window.getSelection().selectAllChildren(review.querySelector('pre'));get('copy').textContent='Скопируйте выделенный текст';}
  };
  function encode(bytes){
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  const lines=bytes=>encode(bytes).match(/.{1,76}/g)?.join('\r\n')||'';
  const utf8=s=>new TextEncoder().encode(s);
  get('download').onclick=async()=>{
    const boundary='msg-roof-'+Date.now();
    const parts=['X-Unsent: 1','To: '+recipient,'Subject: =?UTF-8?B?'+encode(utf8(subject))+'?=',
      'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','',
      '--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',lines(utf8(body))];
    if(plan){
      try{
        const filename=encodeURIComponent(plan.name).replace(/'/g,'%27');
        parts.push('--'+boundary,'Content-Type: application/octet-stream',
          "Content-Disposition: attachment; filename*=UTF-8''"+filename,
          'Content-Transfer-Encoding: base64','',lines(new Uint8Array(await plan.arrayBuffer())));
      }catch{get('file-name').textContent='Не удалось прочитать файл. Выберите его заново.';return;}
    }
    parts.push('--'+boundary+'--','');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([parts.join('\r\n')],{type:'message/rfc822'}));
    link.download='MSG-request.eml';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
})();
