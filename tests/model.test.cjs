const {test} = require('node:test');
const assert = require('node:assert/strict');
const {BookingCollection, ObjInf} = require('../UI/model.js');

const sample = (id='101') => ({
  id, description:'Аренда сапборда', createdAt:new Date('2027-06-01T10:00:00Z'),
  author:'Алексей Петров', photoLink:'https://example.com/sup.jpg', craft:'Сапборд',
  location:'Комсомольское озеро', startAt:new Date('2027-06-24T14:00:00Z'),
  durationHours:2, people:1, status:'active', hourlyRate:20
});
const fresh = () => new BookingCollection(ObjInf);
const fields = Object.keys(sample());

test('Исходные данные содержат минимум 20 валидных объектов с уникальными id', () => {
  assert.ok(ObjInf.length >= 20);
  assert.equal(new Set(ObjInf.map(o=>o.id)).size, ObjInf.length);
  const model = fresh();
  for(const item of ObjInf) assert.equal(model.validateObj(item),true);
});

test('Конструктор принимает массив и изолирует его от внешних изменений', () => {
  const item=sample(); const input=[item]; const model=new BookingCollection(input);
  input.push(sample('102')); item.description='Внешняя правка'; item.createdAt.setFullYear(2000);
  assert.equal(model.getObjs(0,100).length,1);
  assert.equal(model.getObj('101').description,'Аренда сапборда');
  assert.equal(model.getObj('101').createdAt.getUTCFullYear(),2027);
  for(const bad of [null, {}, 'bad', [sample(),sample()], [{id:'bad'}]])
    assert.throws(()=>new BookingCollection(bad),TypeError);
});

test('getObjs: стандартная сортировка по id и пагинация', () => {
  const model = new BookingCollection([sample('10'),sample('2'),sample('1')]);
  assert.deepEqual(model.getObjs().map(o=>o.id),['1','2','10']);
  assert.deepEqual(model.getObjs(1,1).map(o=>o.id),['2']);
  assert.deepEqual(model.getObjs(100,10),[]);
  assert.deepEqual(model.getObjs(0,0),[]);
  assert.equal(fresh().getObjs().length,10);
});

test('getObjs отвергает некорректные параметры', () => {
  const model=fresh();
  for(const args of [[-1,10],[0,-1],[0.2,10],[0,2.1],['0',10],[0,'10'],[NaN,10],[0,Infinity],[0,10,null],[0,10,[]],[0,10,{unknown:1}],[0,10,{sortBy:'unknown'}],[0,10,{sortDirection:'sideways'}]])
    assert.deepEqual(model.getObjs(...args),[],JSON.stringify(args));
});

test('Фильтрация доступна для каждого поля и объединяет условия', () => {
  const one=sample('1'); const two={...sample('2'),description:'Катер',author:'Мария',craft:'Катер',location:'Дрозды',createdAt:new Date('2027-06-02T10:00:00Z'),startAt:new Date('2027-06-25T10:00:00Z'),durationHours:3,people:4,status:'cancelled',hourlyRate:50,photoLink:'https://example.com/boat.jpg'};
  const model = new BookingCollection([one,two]);
  for(const field of fields){
    const value=one[field] instanceof Date ? new Date(one[field]) : one[field];
    assert.deepEqual(model.getObjs(0,10,{[field]:value}).map(o=>o.id),['1'],field);
  }
  assert.deepEqual(model.getObjs(0,10,{author:'Мария',status:'cancelled'}).map(o=>o.id),['2']);
  assert.deepEqual(model.getObjs(0,10,{author:'Отсутствует'}),[]);
});

test('Сортировка в обоих направлениях работает по всем полям', () => {
  const one=sample('1');
  const two={...sample('2'),description:'Яхта',author:'Яков',craft:'Яхта',location:'Ясельда',createdAt:new Date('2027-06-02T10:00:00Z'),startAt:new Date('2027-06-25T10:00:00Z'),durationHours:3,people:4,status:'cancelled',hourlyRate:50,photoLink:'https://example.com/zzz.jpg'};
  const model=new BookingCollection([two,one]);
  for(const field of fields){
    const asc=model.getObjs(0,10,{sortBy:field,sortDirection:'asc'});
    const desc=model.getObjs(0,10,{sortBy:field,sortDirection:'desc'});
    assert.equal(asc.length,2,field);assert.equal(desc.length,2,field);
    assert.deepEqual(desc.map(o=>o.id),asc.map(o=>o.id).reverse(),field);
  }
});

test('getObj возвращает независимую копию или undefined', () => {
  const model=new BookingCollection([sample()]);const result=model.getObj('101');
  result.description='Испорчено';result.startAt.setFullYear(2001);
  assert.equal(model.getObj('101').description,'Аренда сапборда');
  assert.equal(model.getObj('101').startAt.getUTCFullYear(),2027);
  const items=model.getObjs();items[0].createdAt.setFullYear(2002);items.pop();
  assert.equal(model.getObj('101').createdAt.getUTCFullYear(),2027);
  assert.equal(model.getObj('missing'),undefined);assert.equal(model.getObj(101),undefined);
});

test('validateObj проверяет обязательные поля, типы и ограничения', () => {
  const model=new BookingCollection([]);
  assert.equal(model.validateObj(sample()),true);
  const optional=sample();delete optional.photoLink;assert.equal(model.validateObj(optional),true);
  for(const field of ['id','description','createdAt','author','craft','location','startAt','durationHours','people','status','hourlyRate']){
    const item=sample();delete item[field];assert.equal(model.validateObj(item),false,field);
  }
  for(const patch of [{id:1},{id:''},{description:'x'.repeat(200)},{createdAt:'2027-06-01'},{createdAt:new Date('invalid')},{author:'   '},{photoLink:123},{photoLink:'javascript:alert(1)'},{startAt:'2027-06-24'},{durationHours:0},{durationHours:1.5},{people:0},{people:'1'},{status:'unknown'},{hourlyRate:-1}])
    assert.equal(model.validateObj({...sample(),...patch}),false,JSON.stringify(patch));
  for(const bad of [null,undefined,[],42])assert.equal(model.validateObj(bad),false);
});

test('addObj добавляет только валидный объект с новым id', () => {
  const model=new BookingCollection([]);const item=sample();
  assert.equal(model.addObj(item),true);assert.equal(model.addObj(item),false);
  assert.equal(model.addObj({id:'broken'}),false);assert.equal(model.getObjs().length,1);
  item.description='Внешнее изменение';assert.equal(model.getObj('101').description,'Аренда сапборда');
});

test('editObj объединяет patch и сохраняет неизменяемые поля', () => {
  const model=new BookingCollection([sample()]);
  assert.equal(model.editObj('101',{description:'Новое описание',people:2}),true);
  assert.equal(model.getObj('101').description,'Новое описание');assert.equal(model.getObj('101').people,2);
  for(const patch of [{id:'new'},{author:'Другой'},{createdAt:new Date()},{people:0},{description:'x'.repeat(200)},{unexpected:1},null])
    assert.equal(model.editObj('101',patch),false);
  assert.equal(model.getObj('101').id,'101');assert.equal(model.getObj('101').author,'Алексей Петров');
  assert.equal(model.editObj('missing',{description:'a'}),false);
});

test('removeObj, addAll и clear', () => {
  const model=new BookingCollection([sample('1')]);
  const bad={id:'bad'};
  const rejected=model.addAll([sample('2'),sample('1'),bad]);
  assert.equal(rejected.length,2);assert.equal(model.getObjs().length,2);
  assert.equal(model.removeObj('2'),true);assert.equal(model.removeObj('2'),false);assert.equal(model.removeObj(1),false);
  model.clear();assert.deepEqual(model.getObjs(),[]);assert.equal(model.getObj('1'),undefined);
});

function memoryStorage(){
  const data=new Map();
  return {getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value))};
}

test('save/restore: JSON и даты восстанавливаются без потери типа', () => {
  const storage=memoryStorage();const original=new BookingCollection([sample('7')]);
  assert.equal(original.save(storage),true);
  const restored=new BookingCollection([]);assert.equal(restored.restore(storage),true);
  assert.deepEqual(restored.getObj('7'),original.getObj('7'));
  assert.ok(restored.getObj('7').createdAt instanceof Date);
  assert.ok(restored.getObj('7').startAt instanceof Date);
});

test('save/restore: отдельный ключ и пустая коллекция', () => {
  const storage=memoryStorage();const model=new BookingCollection([]);
  assert.equal(model.save(storage,'empty'),true);
  const restored=new BookingCollection([sample()]);
  assert.equal(restored.restore(storage,'empty'),true);assert.deepEqual(restored.getObjs(),[]);
  assert.equal(restored.restore(storage,'missing'),false);
});

test('restore отклоняет повреждённые данные атомарно', () => {
  const storage=memoryStorage();const model=new BookingCollection([sample('safe')]);
  for(const raw of ['{broken','null','{}',JSON.stringify([{id:'bad'}]),JSON.stringify([sample('dup'),sample('dup')])]){
    storage.setItem('watercraft.bookings.v1',raw);
    assert.equal(model.restore(storage),false,raw);
    assert.equal(model.getObj('safe').description,'Аренда сапборда');
    assert.equal(model.getObjs().length,1);
  }
});

test('save/restore обрабатывают отказ хранилища', () => {
  const model=new BookingCollection([sample()]);
  const failed={getItem(){throw Error('Storage unavailable');},setItem(){throw Error('Quota exceeded');}};
  assert.equal(model.save(failed),false);assert.equal(model.restore(failed),false);
  assert.equal(model.getObjs().length,1);
});

test('editObj удаляет необязательную фотографию через null', () => {
  const {BookingCollection, ObjInf} = require('../UI/model.js');
  const list = new BookingCollection(ObjInf);
  assert.equal(list.editObj('1001', {photoLink: 'https://example.com/boat.png'}), true);
  assert.equal(list.editObj('1001', {photoLink: null}), true);
  assert.equal(Object.hasOwn(list.getObj('1001'), 'photoLink'), false);
});
