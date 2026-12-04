/* Модель коллекции. Входные и возвращаемые объекты копируются вместе с датами. */
(function (global) {
  'use strict';

  const REQUIRED = ['id', 'description', 'createdAt', 'author', 'craft', 'location',
    'startAt', 'durationHours', 'people', 'status', 'hourlyRate'];
  const FIELDS = [...REQUIRED, 'photoLink'];
  const IMMUTABLE = ['id', 'author', 'createdAt'];
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const isDate = value => value instanceof Date && Number.isFinite(value.getTime());
  const nonempty = value => typeof value === 'string' && value.trim().length > 0;

  class BookingCollection {
    constructor(objects = []) {
      this._objects = [];
      if (!Array.isArray(objects)) throw new TypeError('Ожидался массив объектов');
      for (const object of objects) {
        if (!this.addObj(object)) throw new TypeError('Неверный объект или повторяющийся id');
      }
    }

    _clone(object) {
      return { ...object, createdAt: new Date(object.createdAt), startAt: new Date(object.startAt) };
    }

    validateObj(object) {
      if (!isRecord(object) || Object.keys(object).some(key => !FIELDS.includes(key))) return false;
      if (REQUIRED.some(key => !Object.prototype.hasOwnProperty.call(object, key))) return false;
      if (!['id', 'description', 'author', 'craft', 'location'].every(key => nonempty(object[key]))) return false;
      if (object.description.length >= 200 || !isDate(object.createdAt) || !isDate(object.startAt)) return false;
      if (!Number.isInteger(object.durationHours) || object.durationHours < 1
        || !Number.isInteger(object.people) || object.people < 1) return false;
      if (!['active', 'cancelled'].includes(object.status)
        || typeof object.hourlyRate !== 'number' || !Number.isFinite(object.hourlyRate)
        || object.hourlyRate < 0) return false;
      if (Object.prototype.hasOwnProperty.call(object, 'photoLink')) {
        if (typeof object.photoLink !== 'string') return false;
        try {
          const url = new URL(object.photoLink);
          if (!['http:', 'https:'].includes(url.protocol)) return false;
        } catch (_) { return false; }
      }
      return true;
    }

    _validFilter(config) {
      if (!isRecord(config)) return false;
      for (const [key, value] of Object.entries(config)) {
        if (key === 'sortBy') {
          if (!FIELDS.includes(value)) return false;
        } else if (key === 'sortDirection') {
          if (!['asc', 'desc'].includes(value)) return false;
        } else if (!FIELDS.includes(key)) return false;
        else if (['createdAt', 'startAt'].includes(key)) {
          if (!isDate(value)) return false;
        } else if (['durationHours', 'people', 'hourlyRate'].includes(key)) {
          if (typeof value !== 'number' || !Number.isFinite(value)) return false;
        } else if (typeof value !== 'string') return false;
      }
      return true;
    }

    _compare(a, b, field) {
      const x = a[field];
      const y = b[field];
      if (x === undefined || y === undefined) return x === y ? 0 : (x === undefined ? -1 : 1);
      if (x instanceof Date) return x.getTime() - y.getTime();
      if (typeof x === 'number') return x - y;
      return x.localeCompare(y, 'ru', { numeric: field === 'id' });
    }

    getObjs(skip = 0, top = 10, filterConfig = {}) {
      if (!Number.isInteger(skip) || skip < 0 || !Number.isInteger(top) || top < 0
        || !this._validFilter(filterConfig)) return [];
      const { sortBy = 'id', sortDirection = 'asc', ...filters } = filterConfig;
      const direction = sortDirection === 'asc' ? 1 : -1;
      return this._objects.filter(object => Object.entries(filters).every(([key, value]) =>
        value instanceof Date ? object[key] instanceof Date && object[key].getTime() === value.getTime()
          : object[key] === value))
        .sort((a, b) => direction * this._compare(a, b, sortBy) || this._compare(a, b, 'id'))
        .slice(skip, skip + top).map(object => this._clone(object));
    }

    getObj(id) {
      if (!nonempty(id)) return undefined;
      const object = this._objects.find(item => item.id === id);
      return object ? this._clone(object) : undefined;
    }

    addObj(object) {
      if (!this.validateObj(object) || this._objects.some(item => item.id === object.id)) return false;
      this._objects.push(this._clone(object));
      return true;
    }

    editObj(id, patch) {
      if (!nonempty(id) || !isRecord(patch) || Object.keys(patch).length === 0
        || Object.keys(patch).some(key => IMMUTABLE.includes(key) || !FIELDS.includes(key))) return false;
      const index = this._objects.findIndex(item => item.id === id);
      if (index === -1) return false;
      const edited = { ...this._objects[index], ...patch };
      if (patch.photoLink === null) delete edited.photoLink;
      if (!this.validateObj(edited)) return false;
      this._objects[index] = this._clone(edited);
      return true;
    }

    removeObj(id) {
      if (!nonempty(id)) return false;
      const index = this._objects.findIndex(item => item.id === id);
      if (index === -1) return false;
      this._objects.splice(index, 1);
      return true;
    }

    addAll(objects) {
      if (!Array.isArray(objects)) throw new TypeError('Ожидался массив объектов');
      return objects.filter(object => !this.addObj(object));
    }

    clear() {
      this._objects = [];
    }

    save(storage, key = 'watercraft.bookings.v1') {
      try {
        const target = storage === undefined ? global.localStorage : storage;
        if (!nonempty(key) || !target || typeof target.setItem !== 'function') return false;
        target.setItem(key, JSON.stringify(this._objects));
        return true;
      } catch (_) { return false; }
    }

    restore(storage, key = 'watercraft.bookings.v1') {
      try {
        const source = storage === undefined ? global.localStorage : storage;
        if (!nonempty(key) || !source || typeof source.getItem !== 'function') return false;
        const json = source.getItem(key);
        if (json === null) return false;
        const data = JSON.parse(json);
        if (!Array.isArray(data)) return false;
        const restored = data.map(object => {
          if (!isRecord(object) || typeof object.createdAt !== 'string'
            || typeof object.startAt !== 'string') throw new TypeError('Неверные даты');
          return { ...object, createdAt: new Date(object.createdAt), startAt: new Date(object.startAt) };
        });
        const checked = new BookingCollection(restored);
        this._objects = checked._objects;
        return true;
      } catch (_) { return false; }
    }
  }

  const craft = ['Сапборд', 'Лодка', 'Катамаран', 'Рафт', 'Катер'];
  const authors = ['Алексей Петров', 'Мария Иванова', 'Дмитрий Вдовин'];
  const ObjInf = Array.from({ length: 24 }, (_, i) => ({
    id: String(1001 + i),
    description: `${i % 3 === 0 ? 'Обучение' : 'Аренда'}: ${craft[i % craft.length]}`,
    createdAt: new Date(2026, 11, 1 + i % 3, 9 + i % 8),
    author: authors[i % authors.length],
    craft: craft[i % craft.length],
    location: i % 2 === 0 ? 'Комсомольское озеро' : 'Дрозды',
    startAt: new Date(2027, 5, 24 + Math.floor(i / 5), 10 + (i % 5) * 2),
    durationHours: i % 2 + 1,
    people: i % craft.length === 0 ? 1 : i % 3 + 1,
    status: i % 6 === 0 ? 'cancelled' : 'active',
    hourlyRate: [20, 30, 35, 45, 60][i % craft.length]
  }));

  global.BookingCollection = BookingCollection;
  global.ObjInf = ObjInf;
  if (typeof module !== 'undefined' && module.exports) module.exports = { BookingCollection, ObjInf };
})(typeof window !== 'undefined' ? window : globalThis);
