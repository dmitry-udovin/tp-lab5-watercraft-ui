// Выполнять построчно в DevTools (F12 → Console).
RentalApp.setUser('Студент');
RentalApp.getObjs(0, 10);
RentalApp.getObjs(10, 10, {sortBy: 'createdAt', sortDirection: 'desc'});
RentalApp.addObj({id: 'demo-1', description: 'Пробная аренда', createdAt: new Date(), author: 'Студент', craft: 'Лодка', location: 'Дрозды', startAt: new Date(Date.now()+86400000), durationHours: 2, people: 2, status: 'active', hourlyRate: 30});
RentalApp.filter({author: 'Студент'});
RentalApp.editObj('demo-1', {description: 'Изменённая аренда'});
RentalApp.editObj('demo-1', {author: 'Другой'}); // false
RentalApp.addObj({id: 'bad'}); // false
RentalApp.removeObj('demo-1');
RentalApp.setUser(null); // кнопки автора и фильтры скрыты

// Полная проверка API № 6.a в изолированной коллекции, без изменения списка сайта.
(() => {
  const list = new BookingCollection(ObjInf);
  console.assert(list.getObjs().length === 10, 'Стандартная порция');
  console.assert(list.getObjs(10, 10).length === 10, 'Вторая порция');
  console.assert(list.getObjs(-1, 10).length === 0, 'Неверная пагинация');
  const first = list.getObj('1001');
  console.assert(first && list.validateObj(first), 'getObj и validateObj');
  console.assert(!list.validateObj({id: 'bad'}), 'Неверная запись');
  for (const field of Object.keys(first)) {
    console.assert(list.getObjs(0, 100, {[field]: first[field]}).length > 0, `Фильтр ${field}`);
    console.assert(list.getObjs(0, 100, {sortBy: field, sortDirection: 'desc'}).length === 24, `Сортировка ${field}`);
  }
  const item = {...first, id: 'test-new'};
  console.assert(list.addObj(item) && !list.addObj(item), 'Добавление и дубликат');
  console.assert(list.editObj(item.id, {description: 'Изменено'}), 'Изменение');
  console.assert(!list.editObj(item.id, {author: 'Другой'}), 'Неизменяемый автор');
  console.assert(!list.editObj(item.id, {description: ''}), 'Неверное изменение');
  console.assert(list.removeObj(item.id) && !list.removeObj(item.id), 'Удаление');
  console.assert(list.addAll([{...first, id: 'batch'}, {id: 'bad'}]).length === 1, 'addAll');
  const memory = {value: null, setItem(key, value) {this.value=value;}, getItem() {return this.value;}};
  console.assert(list.save(memory), 'save');
  list.clear();
  console.assert(list.getObjs().length === 0, 'clear');
  console.assert(list.restore(memory) && list.getObj('1001').createdAt instanceof Date, 'restore и Date');
  console.log('Проверка всех методов завершена; ошибки отмечаются console.assert.');
})();
