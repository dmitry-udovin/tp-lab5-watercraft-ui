/* Настройка гостевого режима: null. Для демонстрации можно указать имя. */
(function () {
  'use strict';
  const DEFAULT_USER = null;
  const KEY = 'watercraft.bookings.v1';
  const model = new BookingCollection([]);
  let storageAvailable = true;
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { storageAvailable = false; }
  if (stored === null) model.addAll(ObjInf);
  else if (!model.restore(localStorage, KEY)) storageAvailable = false;
  let user = DEFAULT_USER;
  try { user = localStorage.getItem('watercraft.user') || DEFAULT_USER; } catch { storageAvailable = false; }
  let skip = 0, top = 10, filters = {}, editing = null, deleting = null;
  const fields = ['id','description','createdAt','author','photoLink','craft','location','startAt','durationHours','people','status','hourlyRate'];
  const $ = id => document.getElementById(id);
  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  class BookingView {
    render(items, total) {
      const container = $('records'); container.replaceChildren();
      if (!items.length) container.append(node('p', 'Бронирования не найдены. Измените фильтры или создайте новую бронь.'));
      for (const item of items) {
        const article = node('article', undefined, 'booking-row');
        article.dataset.id = item.id;
        const body = node('div');
        body.append(node('span', item.status === 'active' ? 'Активна' : 'Отменена', 'badge'), node('h2', item.description));
        body.append(node('p', `№ ${item.id}. ${item.craft}, ${item.location}. Автор: ${item.author}`));
        body.append(node('p', `${item.startAt.toLocaleString('ru-RU')} — ${item.durationHours} ч, ${item.people} чел. Стоимость: ${(item.durationHours * item.hourlyRate).toFixed(2)} BYN`));
        body.append(node('p', `Создано: ${item.createdAt.toLocaleString('ru-RU')}`));
        if (item.photoLink) { const a = node('a','Фото средства'); a.href=item.photoLink; a.target='_blank'; a.rel='noopener noreferrer'; body.append(a); }
        article.append(body);
        if (user === item.author) {
          const actions = node('div', undefined, 'record-actions');
          for (const [action, title] of [['edit','Редактировать'],['delete','Удалить']]) {
            const button=node('button',title,'secondary'); button.type='button';button.dataset.action=action; actions.append(button);
          }
          article.append(actions);
        }
        container.append(article);
      }
      $('count').textContent = `Показано ${items.length ? skip + 1 : 0}–${Math.min(skip + top,total)} из ${total}`;
      $('more').hidden = skip + top >= total;
      $('filters').hidden = !user;
      document.querySelector('a[href="#editor"]').hidden = !user;
      $('account').replaceChildren(node('span', user ? `Пользователь: ${user} ` : 'Гость '));
      if (user) { const b=node('button','Выйти','secondary');b.type='button';b.dataset.action='logout';$('account').append(b); }
      else {const a=node('a','Войти');a.href='#login';$('account').append(a);}
      this.options('author-filter','author'); this.options('craft-filter','craft');
    }
    options(id, field) {
      const select=$(id), value=select.value;
      const values=[...new Set(model.getObjs(0,Number.MAX_SAFE_INTEGER).map(x=>x[field]))].sort();
      select.replaceChildren(new Option('Все',''),...values.map(v=>new Option(v,v)));
      select.value=values.includes(value)?value:'';
    }
    message(text) { $('message').textContent=text; }
  }
  const view = new BookingView();
  function render() {
    const total=model.getObjs(0,Number.MAX_SAFE_INTEGER,filters).length;
    if(skip>=total)skip=0;
    view.render(model.getObjs(skip,top,filters),total);
  }
  function persist() {
    try { if (!model.save(localStorage,KEY)) view.message('Изменения есть в памяти, но сохранить их в браузере не удалось.'); } catch { view.message('Хранилище недоступно; изменения только в памяти.'); }
  }
  function mutate(method,...args) {
    const obj=method==='addObj'?args[0]:model.getObj(args[0]);
    if(!user || !obj || obj.author!==user) {view.message('Войдите под именем автора записи.');return false;}
    const ok=model[method](...args);
    if(ok){render();view.message('Изменения сохранены.');persist();}
    else view.message('Некорректные данные. Изменения не внесены.');
    return ok;
  }
  function setUser(name) {
    if(name!==null && (typeof name!=='string'||!name.trim()))return false;
    user=name===null?null:name.trim();filters={};skip=0;top=10;$('filters').reset();
    try {if(user)localStorage.setItem('watercraft.user',user);else localStorage.removeItem('watercraft.user');}catch {view.message('Не удалось сохранить пользователя.');}
    render();return true;
  }
  function route() {
    let target=location.hash.slice(1);
    if(!['list','editor','login'].includes(target))target='list';
    if(target==='editor'&&!user){target='login';view.message('Для добавления брони сначала войдите.');}
    for(const id of ['list','editor','login'])$(id).hidden=id!==target;
    if(target==='editor'&&!editing)$('booking-form').reset();
    if(target!=='editor'){editing=null;$('editor-title').textContent='Новая бронь';}
  }
  for(const field of fields)$('sort').add(new Option(field,field));
  $('filters').addEventListener('submit',e=>{
    e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
    filters=Object.fromEntries(Object.entries(data).filter(([,v])=>v!==''));skip=0;top=10;render();
  });
  $('filters').addEventListener('reset',()=>{filters={};skip=0;top=10;render();});
  $('more').addEventListener('click',()=>{top+=10;render();});
  $('login-form').addEventListener('submit',e=>{e.preventDefault();setUser(new FormData(e.target).get('user'));location.hash='list';view.message('Вход выполнен.');});
  $('account').addEventListener('click',e=>{if(e.target.closest('[data-action="logout"]')){setUser(null);location.hash='list';}});
  $('records').addEventListener('click',e=>{
    const button=e.target.closest('button[data-action]');if(!button)return;
    const item=model.getObj(button.closest('[data-id]').dataset.id);if(!item||item.author!==user)return;
    if(button.dataset.action==='delete'){deleting=item.id;$('delete-description').textContent=item.description;$('delete-dialog').showModal();}
    else {
      editing=item.id;$('editor-title').textContent=`Редактирование № ${item.id}`;
      for(const field of fields){const input=$('booking-form').elements.namedItem(field);if(!input)continue;
        if(field==='startAt'){const d=new Date(item.startAt.getTime()-item.startAt.getTimezoneOffset()*60000);input.value=d.toISOString().slice(0,16);}
        else input.value=item[field]??'';
      }
      location.hash='editor';route();
    }
  });
  $('delete-dialog').addEventListener('close',()=>{if($('delete-dialog').returnValue==='delete'&&deleting)mutate('removeObj',deleting);deleting=null;});
  $('booking-form').addEventListener('submit',e=>{
    e.preventDefault();const raw=Object.fromEntries(new FormData(e.target));
    if (!raw.photoLink) { if (editing) raw.photoLink = null; else delete raw.photoLink; }
    const patch={...raw,startAt:new Date(raw.startAt),durationHours:Number(raw.durationHours),people:Number(raw.people),hourlyRate:Number(raw.hourlyRate)};
    if(patch.startAt.getTime()<Date.now()+7200000){view.message('Бронирование доступно не ранее чем через 2 часа.');return;}
    const capacity={'Сапборд':1,'Лодка':3,'Катамаран':4,'Рафт':6,'Катер':5};
    if(patch.people>capacity[patch.craft]){view.message('Количество человек превышает вместимость средства.');return;}
    const overlap=model.getObjs(0,Number.MAX_SAFE_INTEGER).some(x=>x.id!==editing&&x.status==='active'&&patch.status==='active'&&x.craft===patch.craft&&x.location===patch.location&&x.startAt.getTime()<patch.startAt.getTime()+patch.durationHours*3600000&&patch.startAt.getTime()<x.startAt.getTime()+x.durationHours*3600000);
    if(overlap){view.message('Средство уже занято на выбранное время.');return;}
    const ok=editing?mutate('editObj',editing,patch):mutate('addObj',{...patch,id:crypto.randomUUID(),author:user,createdAt:new Date()});
    if(ok){editing=null;e.target.reset();location.hash='list';route();}
  });
  window.addEventListener('hashchange',route);
  // Единый модуль для демонстрации лабораторной 6 из консоли.
  window.RentalApp=Object.freeze({
    getObjs:(...args)=>model.getObjs(...args),getObj:id=>model.getObj(id),
    validateObj:obj=>model.validateObj(obj),addObj:obj=>mutate('addObj',obj),
    editObj:(id,patch)=>mutate('editObj',id,patch),removeObj:id=>mutate('removeObj',id),
    setUser,
    filter:(config={})=>{filters=config;skip=0;top=10;render();},
    showMore:()=>{top+=10;render();},
    refresh:render
  });
  render();route();
  if(stored===null)persist();
  if(!storageAvailable)view.message('Хранилище недоступно или повреждено. Исходные данные не перезаписаны.');
})();
