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
