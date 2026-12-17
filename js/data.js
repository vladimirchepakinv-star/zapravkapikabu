'use strict';
// Данные игры: планировка, товары, порядок открытий, улучшения, задания, одежда, соперники.

const L = {
  roadZ: -20, laneZ: -13.2, parkZ: -10.1, pumpZ: -7.6, inX: -19, outX: 19,
  shopX0: -9, shopX1: 9, shopZ0: -1.5, shopZ1: 9.5, doorX: 1.2, sideZ: 4.4,
  storeX: 15.2, storeZ: 3.6,
  busX: -20.6, busZ: -2.6,
  tank: [18.4, -5.4], tankerX: 16.8,
};
const PUMP_X = [-2.4, 2.8, -7.6, 8.0, -12.8, 13.2];
const SERVE = i => [PUMP_X[i], L.pumpZ + 1.55];
const PILE_PUMP = i => [PUMP_X[i] + 1.9, L.pumpZ + 1.35];
const SHELF_POS = [[-4.3, 2.4], [-1.6, 2.4], [-4.3, 6.2], [-1.6, 6.2], [-4.3, 10.2], [-1.6, 10.2], [-7.0, 2.4]];   // ровная сетка: три ряда, 4–5 — в пристройке
const PALLET_POS = [[12.8, 1.9], [15.6, 1.9], [18.4, 1.9], [18.4, 5.2]];
const REG = { x: 4.5, z: 1.2, serve: [4.5, 0.05], pile: [6.3, 2.9] };
const QUEUE = [[4.5, 2.55], [4.5, 3.45], [4.5, 4.35], [4.5, 5.25], [3.4, 6.0], [2.3, 6.0], [2.3, 7.0]];
const OFFICE = { x: 12.6, z: -2.0, zone: [12.6, -3.3] };   // будка директора у склада
// Кафе — отдельный зал слева от магазина: витрина-стойка, кухня с грилем и кофе, столики
const CAFE = {
  x0: -19, x1: -9, z0: -1.5, z1: 9.5, doorX: -11.5,
  spots: [[-15.2, 0.9], [-14.4, 0.9], [-13.6, 0.9]],   // где гости берут еду у стойки
  col: -9.75, aisle: 5.3,                                 // проход к столикам
  tables: [[-17.0, 7.4], [-13.9, 7.4], [-10.8, 7.4]],
};
// отдельная кухня внутри кафе: витрина — окно раздачи, дверь для персонала с правой стороны
const KITCHEN = { x1: -11.3, z0: 1.75, z1: 4.95, winL: -15.45, winR: -13.35, doorZ0: 2.4, doorZ1: 3.6 };
const DISPLAY = { x: -14.4, z: 1.9, zone: [-14.4, 2.85], cap: 6 };
const MACH = {
  grill:  { x: -15.9, z: 4.1, zone: [-15.9, 3.2], item: 'hotdog', rate: 3.0, cap: 6 },
  coffee: { x: -13.0, z: 4.1, zone: [-13.0, 3.2], item: 'coffee', rate: 2.4, cap: 6 },
};
// Отель — отдельное здание за складом: коридор и номера с кроватями
const HOTEL_BEDS = [12.25, 15.55, 18.85, 22.15, 25.45, 28.75, 32.05, 35.35];   // номера шириной 3,3
const HOTEL = { x0: 10.6, x1: 23.8, z0: 9.4, z1: 17.0, doorX: 16.0, wallZ: 12.8, beds: HOTEL_BEDS.slice(0, 4), bedZ: 15.3, price: 70, sleep: 14 };
// лифт в конце лобби: этажи отеля стоят друг над другом, номера на том же месте
const ELEV = { x: 23.0, z: 10.5, zone: [21.6, 11.6] };
const HOTEL_FLOORS = 3;
// новое крыло отеля: здание тянется вправо до 8 номеров
function hotelWing(on) { HOTEL.x1 = 23.8; HOTEL.beds = HOTEL_BEDS.slice(0, 4); }   // отель растёт вверх, а не вширь
// Коллекция машин: первая заправка каждой — награда. rare — редкие, платят больше
const COLLECTION = [
  { k: 'sedan', n: 'Седан', ico: '🚗' }, { k: 'hatch', n: 'Хэтчбек', ico: '🚗' }, { k: 'van', n: 'Фургон', ico: '🚐' },
  { k: 'pickup', n: 'Пикап', ico: '🛻' }, { k: 'suv', n: 'Внедорожник', ico: '🚙' }, { k: 'taxi', n: 'Такси', ico: '🚕' },
  { k: 'bus', n: 'Автобус', ico: '🚌' }, { k: 'tanker', n: 'Бензовоз', ico: '🚚' }, { k: 'limo', n: 'Лимузин', ico: '🎩', rare: 1 },
  { k: 'retro', n: 'Ретро-автомобиль', ico: '🚘', rare: 1 }, { k: 'camper', n: 'Дом на колёсах', ico: '🏕️', rare: 1 }, { k: 'sport', n: 'Спорткар', ico: '🏎️', rare: 2 },
];
// Колесо удачи: сектора
const WHEEL = [
  { t: 'money', k: 4, n: 'Деньги', c: '#2fae6a' }, { t: 'speed', n: 'Ролики', c: '#2f7bd0' }, { t: 'money', k: 8, n: 'Много денег', c: '#18a37a' }, { t: 'income', n: 'Доход ×2', c: '#f2a91c' },
  { t: 'money', k: 4, n: 'Деньги', c: '#2fae6a' }, { t: 'vip', n: 'VIP-гость', c: '#2a2d33' }, { t: 'money', k: 12, n: 'Куш', c: '#8a6ad0' }, { t: 'money', k: 20, n: 'Джекпот', c: '#e8463a' },
];
const WHEEL_FREE_H = 4;   // бесплатное вращение раз в 4 часа
const xpNeed = l => 15 + l * 12;
// Сервисы за пределами основной площадки: автомойка и шиномонтаж справа, электрозарядка слева.
// Машина въезжает с трассы носом вперёд (+z), стоит в боксе и выезжает задним ходом.
const SERVICES = { wash: { x: 28.0, z: -4.0 }, tire: { x: 35.0, z: -4.0 }, ev: { x: -28.5, z: -4.0 } };
const SERV_K = 1.3;   // боксы сервисов крупнее
const HOTEL_IN = [24.0, -1.0];   // откуда приходят и куда уходят постояльцы отеля
// Бесконечное развитие: в каждом новом цикле появляются модернизации построек (+20% дохода за уровень)
const MOD_SPOTS = [
  { k: 'fuel', name: 'Колонки', need: 'p1', cost: 2400, pos: [-9.6, -3.9] },
  { k: 'shop', name: 'Магазин', need: 'shop', cost: 2600, pos: [-4.6, 0.3] },
  { k: 'cafe', name: 'Кафе', need: 'cafe', cost: 2800, pos: [-11.6, 5.6] },
  { k: 'hotel', name: 'Отель', need: 'hotel', cost: 3200, pos: [13.6, 12.0] },
  { k: 'service', name: 'Сервисы', need: 'wash', cost: 3600, pos: [22.6, -5.2] },
];
// Персонал нанимается в отдельном меню, как только готово рабочее место
const STAFF = [
  { id: 'cash', home: [REG.serve[0] - 1.6, REG.serve[1]],  name: 'Кассир',           ico: '🧾', need: 'shop',  needName: 'Магазин', cost: 300,  text: 'Пробивает покупки на кассе магазина' },
  { id: 'load', home: [11.5, 6.4],  name: 'Грузчик',          ico: '📦', need: 'sh0',   needName: 'первая полка', cost: 450,  text: 'Носит товар со склада на полки' },
  { id: 'att1', home: [-4.8, L.pumpZ + 2.6],  name: 'Заправщик',        ico: '⛽', need: 'p1',    needName: 'Колонка 2', cost: 650,  text: 'Заправляет машины у колонок' },
  { id: 'cook', home: [-17.5, 3.0],  name: 'Повар',            ico: '🍳', need: 'cafe',  needName: 'Кафе', cost: 900,  text: 'Жарит хот-доги и носит их на витрину' },
  { id: 'clean', home: [-11.5, -3.6], name: 'Уборщик',          ico: '🧹', need: 'wc',    needName: 'Туалет', cost: 1200, text: 'Убирает туалет, столики кафе и мусор' },
  { id: 'maid', home: [19.8, 12.0],  name: 'Горничная',        ico: '🛏️', need: 'hotel', needName: 'Отель', cost: 1800, text: 'Застилает кровати в отеле' },
  { id: 'att2', home: [4.8, L.pumpZ + 2.6],  name: 'Второй заправщик', ico: '⛽', need: 'p3',    needName: 'Колонка 4', cost: 2400, text: 'Ещё один заправщик — машины не ждут' },
];
const NEON = { x: 22.4, z: -8.6 };   // неоновая стела у въезда
const WC = { x: -21.6, z: 6.0, cabins: [[-22.7, 3.9], [-20.5, 3.9]], clean: [[-22.7, 3.0], [-20.5, 3.0]] };

// Товары. hot/food — с витрины у кассы, остальное — с полок
const GOODS = {
  chips:  { name: 'Чипсы', price: 18, w: 0.45, ico: '🍟' },
  water:  { name: 'Вода', price: 14, w: 0.35, ico: '💧' },
  oil:    { name: 'Масло', price: 40, w: 0.2, ico: '🛢️' },
  anti:   { name: 'Незамерзайка', price: 34, w: 0.3, ico: '🧴' },
  candy:  { name: 'Шоколад', price: 16, w: 0.35, ico: '🍫' },
  ice:    { name: 'Мороженое', price: 22, w: 0.4, ico: '🍦' },
  toy:    { name: 'Игрушки', price: 48, w: 0.3, ico: '🧸' },
  hotdog: { name: 'Хот-дог', price: 30, ico: '🌭' },
  coffee: { name: 'Кофе', price: 20, ico: '☕' },
};
// Ассортимент магазина теперь выбирается динамически по времени года в Game.locCfg().
const FUEL_PRICE = 30;

// Порядок открытий на постоянном комплексе
// Порядок открытий. Сначала только колонки, магазин строится и растёт по этапам
const UNLOCKS = [
  { id: 'p1',     name: 'Колонка 2',        cost: 50,   pos: [PUMP_X[1], L.pumpZ], w: 2.8, d: 1.4 },
  { id: 'shop',   name: 'Магазин',          cost: 120,  pos: [-1.6, 2.3], w: 3.4, d: 1.8, area: true, big: true, up: 'Покупатели заходят за товарами' },
  { id: 'sh0',    name: 'Полка',            cost: 30,   pos: SHELF_POS[0], w: 2.5, d: 1.1, shelf: 0 },
  { id: 'sh1',    name: 'Полка',            cost: 90,   pos: SHELF_POS[1], w: 2.5, d: 1.1, shelf: 1 },
  { id: 'office', name: 'Кабинет',          cost: 110,  pos: [OFFICE.x, OFFICE.z], w: 1.8, d: 1.2 },
  { id: 'p2',     name: 'Колонка 3',        cost: 200,  pos: [PUMP_X[2], L.pumpZ], w: 2.8, d: 1.4 },
  { id: 'wc',     name: 'Туалет',           cost: 240,  pos: [WC.x, WC.z], w: 4.4, d: 3.2 },
  { id: 'shop2',  name: 'Расширить магазин', cost: 420, pos: [-2.4, 4.9], w: 2.8, d: 1.0, area: true, big: true, up: 'Здание стало больше: новый зал и полки' },
  { id: 'cafe',   name: 'Кафе',             cost: 560,  pos: [-14.0, 3.2], w: 3.4, d: 2.0, area: true, big: true, up: 'Отдельный зал с грилем и столиками' },
  { id: 'sh2',    name: 'Полка',            cost: 720,  pos: SHELF_POS[2], w: 2.5, d: 1.1, shelf: 2 },
  { id: 'p3',     name: 'Колонка 4',        cost: 800, pos: [PUMP_X[3], L.pumpZ], w: 2.8, d: 1.4 },
  { id: 'pu1',    name: 'Новые колонки',    cost: 900, pos: [-9.6, -3.9], w: 2.6, d: 1.4, area: true, up: 'Заправка быстрее, бензин дороже' },
  { id: 'tankc',  name: 'Договор с бензовозом', cost: 1000, pos: L.tank, w: 2.0, d: 2.0 },
  { id: 'coffee', name: 'Кофемашина',       cost: 1100, pos: [MACH.coffee.x, MACH.coffee.z], w: 1.3, d: 0.9 },
  { id: 'ren1',   name: 'Ремонт магазина',  cost: 1300, pos: [-7.4, 8.6], w: 2.0, d: 1.0, area: true, up: 'Покупатели довольнее, товары дороже' },
  { id: 'bus',    name: 'Остановка автобуса', cost: 1450, pos: [L.busX, L.busZ], w: 2.6, d: 5.0 },
  { id: 'sh3',    name: 'Полка',            cost: 1500, pos: SHELF_POS[3], w: 2.5, d: 1.1, shelf: 3 },
  { id: 'hotel',  name: 'Отель',           cost: 1600, pos: [16.0, 12.4], w: 3.4, d: 2.0, area: true, big: true, up: 'Путешественники снимают номера на ночь' },
  { id: 'ext',    name: 'Пристройка магазина', cost: 1850, pos: [-4.6, 8.4], w: 3.0, d: 1.2, area: true, big: true, up: 'Магазин больше, новые полки и игрушки' },
  { id: 'sh4',    name: 'Полка',            cost: 1900, pos: SHELF_POS[4], w: 2.5, d: 1.1, shelf: 4 },
  { id: 'room3',  name: 'Номер 3',          cost: 2050, pos: [HOTEL.beds[2], HOTEL.bedZ], w: 1.6, d: 2.2 },
  { id: 'p4',     name: 'Колонка 5',        cost: 2150, pos: [PUMP_X[4], L.pumpZ], w: 2.8, d: 1.4 },
  { id: 'wash',   name: 'Автомойка',        cost: 4800, pos: [SERVICES.wash.x, -4.0], w: 4.6, d: 5.6, area: true, up: 'Автомобили заезжают на мойку и приносят отдельный доход' },
  { id: 'tire',   name: 'Шиномонтаж',       cost: 7200, pos: [SERVICES.tire.x, -4.0], w: 4.6, d: 5.6, area: true, up: 'Ремонт колёс приносит стабильную выручку' },
  { id: 'ev',     name: 'Электрозарядка',   cost: 10500,pos: [SERVICES.ev.x, -4.0], w: 4.6, d: 5.6, area: true, up: 'Зарядные станции обслуживают электромобили' },
  { id: 'cafe2',  name: 'Ещё столик',       cost: 2400, pos: [CAFE.tables[2][0], CAFE.tables[2][1]], w: 1.8, d: 2.4 },
  { id: 'sh5',    name: 'Полка',            cost: 2550, pos: SHELF_POS[5], w: 2.5, d: 1.1, shelf: 5 },
  { id: 'room4',  name: 'Номер 4',          cost: 2900, pos: [HOTEL.beds[3], HOTEL.bedZ], w: 1.6, d: 2.2 },
  { id: 'p5',     name: 'Колонка 6',        cost: 3050, pos: [PUMP_X[5], L.pumpZ], w: 2.8, d: 1.4 },
  { id: 'sh6',    name: 'Полка',            cost: 3300, pos: SHELF_POS[6], w: 2.5, d: 1.1, shelf: 6 },
  { id: 'pu2',    name: 'Премиум-колонки',  cost: 3600, pos: [-9.6, -3.9], w: 2.6, d: 1.4, area: true, up: 'Самые быстрые колонки и дорогой бензин' },
  { id: 'ren2',   name: 'Неоновая вывеска', cost: 4000, pos: [-7.4, 8.4], w: 2.0, d: 1.0, area: true, up: 'Больше машин заезжает' },
  { id: 'floor2', name: '2 этаж отеля', cost: 6000, pos: ELEV.zone, w: 2.4, d: 1.6, area: true, big: true, up: 'Лифт и второй этаж: ещё четыре номера' },
  { id: 'room5',  name: 'Номер 5',          cost: 6600, pos: [HOTEL_BEDS[0], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 1 },
  { id: 'room6',  name: 'Номер 6',          cost: 7400, pos: [HOTEL_BEDS[1], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 1 },
  { id: 'room7',  name: 'Номер 7',          cost: 8300, pos: [HOTEL_BEDS[2], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 1 },
  { id: 'room8',  name: 'Номер 8',          cost: 9300, pos: [HOTEL_BEDS[3], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 1 },
  { id: 'floor3', name: '3 этаж отеля', cost: 11000, pos: ELEV.zone, w: 2.4, d: 1.6, area: true, big: true, up: 'Третий этаж: ещё четыре номера' },
  { id: 'room9',  name: 'Номер 9',          cost: 12000, pos: [HOTEL_BEDS[0], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 2 },
  { id: 'room10', name: 'Номер 10',         cost: 13200, pos: [HOTEL_BEDS[1], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 2 },
  { id: 'room11', name: 'Номер 11',         cost: 14500, pos: [HOTEL_BEDS[2], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 2 },
  { id: 'room12', name: 'Номер 12',         cost: 16000, pos: [HOTEL_BEDS[3], HOTEL.bedZ], w: 1.6, d: 2.2, floor: 2 },
  { id: 'next',   name: 'Развитие сети',   cost: 5200, pos: [15.6, 7.6], w: 2.6, d: 2.2, big: true, up: 'Новый цикл развития без переезда и сброса построек' },
];

// Улучшения в кабинете: разделы
const UPGRADES = [
  { id: 'speed',  tab: 'Вы',       name: 'Быстрые ноги',     text: 'Ходьба +12%', max: 5, base: 60, k: 2.0, ico: '👟' },
  { id: 'cap',    tab: 'Вы',       name: 'Крепкие руки',     text: '+2 к стопке в руках', max: 5, base: 80, k: 2.1, ico: '📦' },
  { id: 'fuel',   tab: 'Заправка', name: 'Мощные насосы',    text: 'Заправка быстрее на 20%', max: 5, base: 100, k: 2.1, ico: '⛽' },
  { id: 'fprice', tab: 'Заправка', name: 'Премиум-топливо',  text: 'Топливо дороже на 20%', max: 5, base: 140, k: 2.2, ico: '💰' },
  { id: 'tank',   tab: 'Заправка', name: 'Большой резервуар', text: 'Бензина хватает на 15 машин больше', max: 4, base: 120, k: 2.2, ico: '🛢️' },
  { id: 'sprice', tab: 'Магазин',  name: 'Наценка',          text: 'Товары дороже на 20%', max: 5, base: 140, k: 2.2, ico: '🏷️' },
  { id: 'shelf',  tab: 'Магазин',  name: 'Вместительные полки', text: '+2 товара на полке', max: 3, base: 160, k: 2.4, ico: '🗄️' },
  { id: 'mach',   tab: 'Магазин',  name: 'Новая техника',    text: 'Гриль и кофе быстрее на 25%', max: 4, base: 200, k: 2.3, ico: '🌭', need: 'cafe' },
  { id: 'hprice', tab: 'Отель',   name: 'Уютные номера',    text: 'Номера дороже на 25%', max: 4, base: 600, k: 2.3, ico: '🛏️', need: 'hotel' },
  { id: 'staff',  tab: 'Персонал', name: 'Премия',           text: 'Сотрудники быстрее на 15%', max: 5, base: 220, k: 2.2, ico: '⭐', need: 'cash' },
  { id: 'scap',   tab: 'Персонал', name: 'Тележки',          text: 'Грузчик и повар несут больше', max: 3, base: 300, k: 2.4, ico: '🛒', need: 'load' },
  { id: 'night',  tab: 'Персонал', name: 'Ночной менеджер',  text: 'Без вас заправка работает на 2 часа дольше', max: 3, base: 400, k: 2.6, ico: '🌙', need: 'cash' },
];

// Задания дня: n — сколько, r — награда в «доходах за машину»
const QUESTS = [
  { id: 'fuel',  text: n => `Заправить ${n} машин`, n: [15, 25, 40], r: 1 },
  { id: 'sell',  text: n => `Обслужить ${n} покупателей на кассе`, n: [10, 20, 30], r: 1.2, need: 'reg' },
  { id: 'money', text: n => `Собрать ${fmtShort(n)} выручки`, n: [600, 1500, 3000], r: 1.4, money: true },
  { id: 'stock', text: n => `Выложить на полки ${n} товаров`, n: [20, 40, 70], r: 1, need: 'sh0' },
  { id: 'wc',    text: n => `Убрать в туалете ${n} раз`, n: [3, 6, 10], r: 1.2, need: 'wc' },
  { id: 'trash', text: n => `Подобрать ${n} мусора`, n: [8, 15, 25], r: 1 },
  { id: 'food',  text: n => `Продать ${n} хот-догов и кофе`, n: [8, 15, 25], r: 1.3, need: 'cafe' },
  { id: 'hotel', text: n => `Принять ${n} гостей в отеле`, n: [4, 8, 14], r: 1.5, need: 'hotel' },
  { id: 'bus',   text: n => `Встретить ${n} автобуса`, n: [2, 3, 5], r: 1.6, need: 'bus' },
  { id: 'cafe',  text: n => `Убрать ${n} столиков в кафе`, n: [5, 10, 18], r: 1.3, need: 'cafe' },
  { id: 'fast',  text: n => `Заправить ${n} машин без ожидания`, n: [8, 15, 25], r: 1.2 },
];

// Одежда игрока
const OUTFITS = [
  { id: 'base',   name: 'Форма заправки', shirt: '#e8463a', pants: '#2b2f3a', acc: '#e8463a', how: 'С самого начала' },
  { id: 'blue',   name: 'Синяя смена',    shirt: '#2f7bd0', pants: '#22324a', acc: '#2f7bd0', how: 'Подарок за 3-й день' },
  { id: 'green',  name: 'Эко-форма',      shirt: '#2fae6a', pants: '#24412f', acc: '#f2f2f2', how: '5 выполненных заданий' },
  { id: 'night',  name: 'Ночная смена',   shirt: '#2a2d33', pants: '#1c1e22', acc: '#ffcc3a', how: '15 выполненных заданий' },
  { id: 'gold',   name: 'Золотой директор', shirt: '#f2c230', pants: '#3a2f1a', acc: '#f2c230', how: 'Подарок за 7-й день' },
  { id: 'winter', name: 'Тёплый пуховик', shirt: '#ffffff', pants: '#2f5f9a', acc: '#e8463a', how: 'Выиграть в колесе удачи' },
  { id: 'south',  name: 'Гавайка',        shirt: '#ff8fb0', pants: '#e8d6a8', acc: '#ffd34a', how: 'Выиграть в колесе удачи' },
  { id: 'racer',  name: 'Гонщик',         shirt: '#111318', pants: '#111318', acc: '#ff6a00', how: 'Посмотреть рекламу' },
  { id: 'chef',   name: 'Шеф',            shirt: '#f6f6f6', pants: '#2b2f3a', acc: '#f6f6f6', how: '30 выполненных заданий' },
  { id: 'boss',   name: 'Владелец сети',  shirt: '#1c2a44', pants: '#1c2a44', acc: '#d9a632', how: 'Колесо удачи или 10-й уровень' },
  { id: 'trucker', name: 'Дальнобойщик', shirt: '#3c6e8f', pants: '#2c3440', acc: '#e0b24a', how: 'Путевой лист месяца, шаг 10' },
  { id: 'aurora', name: 'Северное сияние', shirt: '#1fb8a6', pants: '#23264a', acc: '#b38cff', how: 'Путевой лист месяца, шаг 20' },
  { id: 'santa',  name: 'Дед Мороз',      shirt: '#d63a34', pants: '#d63a34', acc: '#d63a34', how: 'Новогодние праздники' },
];

// Подарки за вход: 7 дней подряд (пропуск не сбрасывает, день просто не засчитывается)
const CALENDAR = [
  { m: 2 }, { m: 3 }, { spin: 1, m: 3 }, { boost: true, m: 3 }, { m: 5 }, { m: 6 }, { spin: 2, m: 14 },
];

// Соперники в рейтинге заправок трассы
const RIVALS = [
  ['АЗС «У Петровича»', 1.25], ['Заправка «Ветерок»', 1.05], ['«Дальнобой»', 0.95], ['АЗС «Огонёк»', 0.85],
  ['«Привал на трассе»', 0.75], ['АЗС «Колесо»', 0.62], ['«Северная»', 0.5], ['Заправка «Ромашка»', 0.38], ['«Три колонки»', 0.26],
];

// Внешность людей
const SHIRTS = ['#3a7bd5', '#e8463a', '#46b04a', '#f2a91c', '#8a6ad0', '#e0607e', '#2bb3b3', '#6b7fa8', '#d9d9d9', '#ff8f1a', '#7a4a2a', '#1f8a8a'];
const PANTS = ['#2b2f3a', '#3d4a5c', '#4a3f52', '#1f5fa8', '#5a6f3a', '#5a4632', '#6b6f78'];
const SKINS = ['#f6d2b0', '#f1c9a5', '#e3b28c', '#d9a77f', '#c98f6a', '#f3cfae', '#a8714e'];
const HAIRS = ['#2b1d14', '#6a4426', '#c97a32', '#1f1f1f', '#d8b45a', '#8a4b2a', '#dcdcdc', '#b5452a'];
const CAR_COLORS = ['#d9483b', '#3a7bd5', '#ffd34a', '#f0f0f0', '#4caf50', '#5d6470', '#e07ab0', '#ff8f1a', '#2a2d33', '#8a6ad0', '#46c2c2', '#9ab0c8'];
const CAR_KINDS = ['sedan', 'sedan', 'hatch', 'hatch', 'van', 'pickup', 'suv'];

/* ================= настоящий календарь ================= */
// Православная Пасха (юлианский расчёт + 13 дней, верно для 1900–2099)
function orthodoxEaster(y) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const m = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return new Date(y, m - 1, day + 13);
}
const dayOnly = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const inRange = (d, a, b) => d >= a && d <= b;
// последний день недели wd (0 — воскресенье) в месяце m
function lastWeekday(y, m, wd) { const d = new Date(y, m + 1, 0); while (d.getDay() !== wd) d.setDate(d.getDate() - 1); return d; }
// Событие дня. kinds — что получает бонус: fuel, shop, cafe, hotel, service, all. spawn — поток машин.
function realEvent(now) {
  const d = dayOnly(now), y = d.getFullYear(), m = d.getMonth(), dd = d.getDate(), D = (mm, x, yy) => new Date(yy == null ? y : yy, mm, x);
  const E = (id, short, name, desc, kinds, mult, spawn) => ({ id, short, name, desc, kinds, mult, spawn: spawn || 1 });
  if ((m === 11 && dd >= 20) || (m === 0 && dd <= 8)) return E('newyear', '🎄 Новогодние праздники', 'Новогодние праздники', 'Все едут в гости: вся выручка +25%, машин больше', ['all'], 1.25, 1.25);
  const easter = orthodoxEaster(y), mas0 = new Date(easter), mas1 = new Date(easter);
  mas0.setDate(mas0.getDate() - 55); mas1.setDate(mas1.getDate() - 49);
  if (inRange(d, mas0, mas1)) return E('maslenitsa', '🥞 Масленица', 'Масленица', 'Блины нарасхват: кафе приносит на 50% больше', ['cafe'], 1.5);
  const e0 = new Date(easter), e1 = new Date(easter); e0.setDate(e0.getDate() - 1); e1.setDate(e1.getDate() + 1);
  if (inRange(d, e0, e1)) return E('easter', '🥚 Пасха', 'Пасха', 'Праздничные поездки: кафе +30%, машин больше', ['cafe'], 1.3, 1.15);
  if (m === 1 && dd >= 20 && dd <= 23) return E('feb23', '🎁 23 Февраля', '23 Февраля', 'Покупают подарки: магазин +30%', ['shop'], 1.3);
  if (m === 2 && dd >= 5 && dd <= 8) return E('mar8', '💐 8 Марта', '8 Марта', 'Цветы и подарки: магазин +40%', ['shop'], 1.4);
  if ((m === 3) || (m === 9) || (m === 10 && dd <= 15)) {   // смена шин весной и осенью
    if (!(m === 9 && inRange(d, D(9, lastWeekday(y, 9, 0).getDate() - 3), lastWeekday(y, 9, 0))))
      return E('tires', '🛞 Сезон смены шин', 'Сезон смены шин', 'Все меняют резину: шиномонтаж +60%, сервисы +20%', ['service'], 1.2);
  }
  if (m === 4 && dd <= 11) return E('may', '🌷 Майские праздники', 'Майские праздники', 'Все едут на дачи: топливо +40%, машин больше', ['fuel'], 1.4, 1.3);
  if (inRange(d, D(5, 20), D(7, 20))) return E('vacation', '☀️ Сезон отпусков', 'Сезон отпусков', 'Путешественники на трассе: отель +40%, топливо +15%', ['hotel'], 1.4, 1.15);
  if (inRange(d, D(7, 25), D(8, 1))) return E('school', '🎒 Скоро в школу', 'Скоро в школу', 'Сборы к 1 сентября: магазин +30%', ['shop'], 1.3);
  const carDay = lastWeekday(y, 9, 0), cd0 = new Date(carDay); cd0.setDate(cd0.getDate() - 3);
  if (inRange(d, cd0, carDay)) return E('carday', '🚗 День автомобилиста', 'День автомобилиста', 'Праздник водителей: топливо и сервисы +50%', ['fuel', 'service'], 1.5, 1.2);
  const bf = lastWeekday(y, 10, 5), bf1 = new Date(bf); bf1.setDate(bf1.getDate() + 3);
  if (inRange(d, bf, bf1)) return E('blackfriday', '🛍 Чёрная пятница', 'Чёрная пятница', 'Скидки и толпы: магазин +50%', ['shop'], 1.5, 1.1);
  const wd = now.getDay(), h = now.getHours();
  if ((wd === 5 && h >= 16) || wd === 6 || wd === 0) return E('weekend', '🏕 Выходные', 'Выходные', 'Все едут за город: топливо +20%, машин больше', ['fuel'], 1.2, 1.2);
  return E('weekday', '🛣 Будний день', 'Будний день', 'Обычный поток машин', [], 1, 1);
}
// поток машин по часам: ночью тихо, утром и вечером час пик
function hourTraffic(now) {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < 5.5) return 0.55; if (h < 7) return 0.8; if (h < 9.5) return 1.35; if (h < 17) return 1.0; if (h < 19.5) return 1.4; if (h < 22.5) return 0.85; return 0.65;
}
// светло ли сейчас: восход и закат примерно как в средней полосе России по месяцам
const SUN = [[9.0, 16.2], [8.0, 17.5], [7.0, 18.6], [6.0, 19.9], [4.8, 20.9], [3.9, 21.9], [4.3, 21.6], [5.4, 20.4], [6.5, 19.0], [7.5, 17.5], [8.4, 16.4], [9.0, 16.0]];
function daylight(now) {
  const [rise, set] = SUN[now.getMonth()], h = now.getHours() + now.getMinutes() / 60;
  const up = clamp((h - (rise - 0.7)) / 1.4, 0, 1), down = clamp(((set + 0.7) - h) / 1.4, 0, 1);
  return Math.min(up, down);   // 0 — ночь, 1 — день, между — рассвет и закат
}
const isNewYear = d => { d = new Date(d); const m = d.getMonth(), dd = d.getDate(); return (m === 11 && dd >= 15) || (m === 0 && dd <= 14); };
const dayKey = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function fmt(n) { return Math.floor(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' '); }
function fmtShort(n) {
  n = Math.round(n);
  if (n < 10000) return String(n);
  if (n < 1e6) return (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',') + 'К';
  if (n < 1e9) return (n / 1e6).toFixed(1).replace('.', ',') + 'М';
  return (n / 1e9).toFixed(1).replace('.', ',') + 'Млрд';
}

// ===== Удержание игроков: серия дней, путевой лист месяца, достижения =====
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const monthKey = t => { const d = new Date(t); return d.getFullYear() * 100 + d.getMonth() + 1; };
const MONTH_NAMES = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const PASS_N = 30;
const passNeed = i => 40 + 10 * i;          // очков на шаг: 1 очко за машину или покупателя, 15 за задание
const PASS_REW = i => {
  if (i === 9 || i === 19) return { spin: 3, m: i + 10, name: 'Большой сейф', ico: '💼' };
  if (i === 29) return { cup: true, m: 60, name: 'Кубок месяца', ico: '🏆' };
  if (i % 5 === 4) return { spin: 2, name: '2 вращения колеса', ico: '🎡' };
  if (i % 3 === 2) return { boost: 300, name: 'Двойной доход 5 минут', ico: '⚡' };
  return { m: 4 + i, name: 'Деньги', ico: '💰' };
};
const STREAK_STEP = 0.03, STREAK_MAX = 10, ACH_BONUS = 0.02;
const ACH = [
  { id: 'cars100', ico: '⛽', name: 'Первая сотня', text: 'Заправить 100 машин', v: s => s.cars, goal: 100 },
  { id: 'buy100', ico: '🛒', name: 'Своя лавка', text: 'Обслужить 100 покупателей', v: s => s.served, goal: 100 },
  { id: 'streak3', ico: '🔥', name: 'Втянулся', text: 'Заходить 3 дня подряд', v: s => s.streak ? s.streak.best : 0, goal: 3 },
  { id: 'lvl10', ico: '🎖️', name: 'Опытный хозяин', text: 'Достичь 10-го уровня', v: s => s.level, goal: 10 },
  { id: 'quests', ico: '📋', name: 'Исполнительный', text: 'Выполнить 25 заданий', v: s => s.qDone, goal: 25 },
  { id: 'staff', ico: '👥', name: 'Полный штат', text: 'Нанять всех сотрудников', v: s => STAFF.filter(t => s.built[t.id]).length, goal: STAFF.length },
  { id: 'cars1k', ico: '⛽', name: 'Тысяча баков', text: 'Заправить 1000 машин', v: s => s.cars, goal: 1000 },
  { id: 'buy1k', ico: '🛒', name: 'Любимый магазин', text: 'Обслужить 1000 покупателей', v: s => s.served, goal: 1000 },
  { id: 'streak7', ico: '🔥', name: 'Неделя без выходных', text: 'Заходить 7 дней подряд', v: s => s.streak ? s.streak.best : 0, goal: 7 },
  { id: 'cols', ico: '🚗', name: 'Коллекционер', text: 'Встретить 10 разных машин', v: s => Object.keys(s.col).length, goal: 10 },
  { id: 'rich', ico: '💰', name: 'Первый миллион', text: 'Заработать миллион за всё время', v: s => s.total, goal: 1e6 },
  { id: 'cycle1', ico: '⭐', name: 'Модернизация', text: 'Пройти первый цикл развития', v: s => s.prestige || 0, goal: 1 },
  { id: 'pass', ico: '🏆', name: 'Путь пройден', text: 'Пройти путевой лист месяца до конца', v: s => s.pass ? s.pass.cups || 0 : 0, goal: 1 },
  { id: 'cars10k', ico: '⛽', name: 'Легенда трассы', text: 'Заправить 10 000 машин', v: s => s.cars, goal: 10000 },
  { id: 'streak30', ico: '🔥', name: 'Месяц на посту', text: 'Заходить 30 дней подряд', v: s => s.streak ? s.streak.best : 0, goal: 30 },
  { id: 'rich10', ico: '💎', name: 'Десять миллионов', text: 'Заработать 10 миллионов за всё время', v: s => s.total, goal: 1e7 },
  { id: 'cycle5', ico: '🌟', name: 'Пять звёзд', text: 'Пройти пять циклов развития', v: s => s.prestige || 0, goal: 5 },
];
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };

// ===== Бесконечное развитие: на что тратить миллиарды =====
// Каждый уровень +15% к доходу направления, цена растёт в 1,42 раза. На некоторых уровнях в мире появляется новое оснащение.
const GROW_K = 1.42, GROW_STEP = 0.15;
const GROWTH = [
  { id: 'gf', cat: 'Заправка', kind: 'fuel',    name: 'Заправочный комплекс', ico: '⛽', base: 1500, need: 'p1',
    tiers: [[3, 'гирлянда огней над колонками'], [8, 'цветочные кашпо у островков']] },
  { id: 'gs', cat: 'Магазин', kind: 'shop',    name: 'Торговый зал', ico: '🛒', base: 1800, need: 'shop',
    tiers: [[1, 'стойка с мелочами у кассы'], [3, 'холодильники с напитками'], [6, 'ларь с мороженым'], [10, 'стена холодильников']] },
  { id: 'gc', cat: 'Кафе', kind: 'cafe',    name: 'Кафе', ico: '🍳', base: 2400, need: 'cafe',
    tiers: [[2, 'витрина с пирожными'], [5, 'музыкальный автомат и цветы']] },
  { id: 'gk', cat: 'Кафе', kind: 'kitchen', name: 'Кухня', ico: '🔥', base: 2600, need: 'cafe', text: 'Гриль и кофемашина быстрее на 10% за уровень',
    tiers: [[1, 'вытяжка и полки с посудой'], [3, 'вторая плита'], [6, 'холодильник для продуктов'], [10, 'кухня шефа: медная посуда']] },
  { id: 'gh', cat: 'Отель', kind: 'hotel',   name: 'Номера отеля', ico: '🛏️', base: 3000, need: 'hotel',
    tiers: [[2, 'ковры и тумбочки в номерах'], [3, 'фонари и клумбы у отеля'], [6, 'телевизоры и кресла'], [10, 'номера люкс']] },
  { id: 'gh2', cat: 'Отель', kind: 'hotelFlow', name: 'Сервис отеля', ico: '🛎️', base: 3400, need: 'hotel', text: 'Гости приезжают чаще на 5% за уровень (до +100%)',
    tiers: [[2, 'диван и пальмы в лобби'], [5, 'тележка носильщика и табло']] },
  { id: 'gh3', cat: 'Отель', kind: 'hotel',  name: 'Зона отдыха отеля', ico: '🏊', base: 5200, need: 'hotel',
    tiers: [[1, 'бассейн у отеля'], [4, 'шезлонги и зонтики'], [8, 'бар у бассейна']] },
  { id: 'gv', cat: 'Сервисы', kind: 'service', name: 'Автосервисы', ico: '🧽', base: 4500, need: 'wash', tiers: [] },
  { id: 'gt', cat: 'Заправка', kind: 'traffic', name: 'Реклама на трассе', ico: '📣', base: 3500, need: 'shop', text: 'Машин больше на 5% за уровень (до +100%)',
    tiers: [[1, 'рекламный щит у дороги'], [5, 'второй щит с подсветкой']] },
];
// Дизайн зданий: 5 уровней, каждый заметно меняет вид здания и даёт +15% к доходу
GROWTH.push(
  { id: 'df', cat: 'Заправка', kind: 'fuel', name: 'Дизайн заправки', ico: '🎨', base: 2500, k: 4, max: 5, design: 'fuel', need: 'p1',
    tiers: [[1, 'новый цвет навеса'], [2, 'подсветка навеса'], [3, 'светильники на опорах'], [4, 'золотая отделка'], [5, 'неоновая крыша']] },
  { id: 'ds', cat: 'Магазин', kind: 'shop', name: 'Дизайн магазина', ico: '🎨', base: 2800, k: 4, max: 5, design: 'shop', need: 'shop', tiers: [[1, 'новые стены и светлая плитка'], [2, 'тёплый паркет и деревянные панели'], [3, 'светильники на стенах'], [4, 'синий с золотом и растения'], [5, 'мраморный пол и неоновая подсветка']] },
  { id: 'dc', cat: 'Кафе', kind: 'cafe', name: 'Дизайн кафе', ico: '🎨', base: 3200, k: 4, max: 5, design: 'cafe', need: 'cafe', tiers: [[1, 'новые стены и светлая плитка'], [2, 'тёплый паркет и деревянные панели'], [3, 'светильники на стенах'], [4, 'синий с золотом и растения'], [5, 'мраморный пол и неоновая подсветка']] },
  { id: 'dh', cat: 'Отель', kind: 'hotel', name: 'Дизайн отеля', ico: '🎨', base: 4000, k: 4, max: 5, design: 'hotel', need: 'hotel', tiers: [[1, 'новые стены и светлая плитка'], [2, 'тёплый паркет и деревянные панели'], [3, 'светильники на стенах'], [4, 'синий с золотом и растения'], [5, 'мраморный пол и неоновая подсветка']] },
  { id: 'dv', cat: 'Сервисы', kind: 'service', name: 'Дизайн сервисов', ico: '🎨', base: 5000, k: 4, max: 5, design: 'serv', need: 'wash',
    tiers: [[1, 'новая окраска боксов'], [2, 'подсветка боксов'], [3, 'светильники'], [4, 'золотая отделка'], [5, 'неоновые рамки']] },
);
const GROW_CATS = ['Заправка', 'Магазин', 'Кафе', 'Отель', 'Сервисы'];
// палитры дизайна по уровням (0 — исходный вид здания)
const STYLES = [null,
  { fl: ['#f4f1ea', '#e3ddd0'], side: '#ffffff', top: '#57b8ff', trim: '#57d2ff' },
  { fl: ['#c99a6b', '#b7875a'], side: '#fff3e2', top: '#a0612e', trim: '#e0b24a', panel: '#a0612e' },
  { fl: ['#e9eef5', '#d1dbe8'], side: '#f6f9fc', top: '#3a8dff', trim: '#7cf0b0', panel: '#3a8dff', lamps: true },
  { fl: ['#2c3e57', '#35496a'], side: '#f3f1ea', top: '#1c2a44', trim: '#ffd34a', panel: '#1c2a44', lamps: true, plants: true, gold: true },
  { fl: ['#f1e6d6', '#dccab0'], side: '#fffaf2', top: '#d9a632', trim: '#ff5fd2', panel: '#e8e2d8', lamps: true, plants: true, gold: true, neon: true },
];
const growTier = (g, lvl) => g.tiers.filter(t => lvl >= t[0]).length;
