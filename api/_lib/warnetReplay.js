// AUTO-GENERATED oleh scripts/build-api.mjs — jangan diedit manual.
// src/warnet/engine/rng.ts
function rand(s) {
	s.rng = s.rng + 1831565813 | 0;
	let t = s.rng;
	t = Math.imul(t ^ t >>> 15, t | 1);
	t ^= t + Math.imul(t ^ t >>> 7, t | 61);
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const chance = (s, p) => rand(s) < p;
const randInt = (s, a, b) => a + Math.floor(rand(s) * (b - a + 1));
const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
/** Poisson sederhana (Knuth) untuk laju kecil. */
function poisson(s, lambda) {
	const L = Math.exp(-lambda);
	let k = 0;
	let p = 1;
	do {
		k++;
		p *= rand(s);
	} while (p > L && k < 20);
	return k - 1;
}
function seedFrom(text) {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h | 0;
}
// src/warnet/data/catalog.ts
const START_CASH = 15e5;
const MARKET_RATE = 5e3;
const TARIFF_MIN = 2e3;
const TARIFF_MAX = 12e3;
const VIP_RATE_DEFAULT = 15e3;
const ITEMS = [
	{
		id: "mie",
		name: "Mi Telor Kornet",
		price: 12e3,
		cost: 7500,
		max: 20,
		unlockLevel: 1
	},
	{
		id: "esteh",
		name: "Es Teh Manis Jumbo",
		price: 5e3,
		cost: 2e3,
		max: 30,
		unlockLevel: 1
	},
	{
		id: "kopi",
		name: "Kopi Saset Panas",
		price: 4e3,
		cost: 1500,
		max: 20,
		unlockLevel: 1
	},
	{
		id: "gorengan",
		name: "Gorengan Mix",
		price: 8e3,
		cost: 4500,
		max: 20,
		unlockLevel: 5
	}
];
const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
/** Biaya = total untuk semua bilik reguler saat ada 4 bilik; naik sebanding jumlah bilik. */
const GEAR = {
	monitor: {
		title: "Monitor",
		levels: [
			{
				name: "Monitor Tabung 15\"",
				cost: 0,
				rateBonus: 0,
				comfort: 0,
				note: "Bawaan"
			},
			{
				name: "Monitor LCD 19\"",
				cost: 18e4,
				rateBonus: 1e3,
				comfort: 3,
				note: "+Rp 1.000/jam"
			},
			{
				name: "Monitor LCD 24\"",
				cost: 45e4,
				rateBonus: 2e3,
				comfort: 6,
				note: "+Rp 2.000/jam • +10% nyaman"
			},
			{
				name: "Monitor Lengkung 27\"",
				cost: 11e5,
				rateBonus: 3500,
				comfort: 10,
				note: "+Rp 3.500/jam • +20% nyaman"
			}
		]
	},
	pc: {
		title: "Spek PC",
		levels: [
			{
				name: "PC Standar",
				cost: 0,
				rateBonus: 0,
				comfort: 0,
				note: "Bawaan"
			},
			{
				name: "PC Gaming Menengah",
				cost: 6e5,
				rateBonus: 1e3,
				comfort: 4,
				note: "+Rp 1.000/jam • lebih awet"
			},
			{
				name: "PC Gaming Tinggi",
				cost: 14e5,
				rateBonus: 2e3,
				comfort: 8,
				note: "+Rp 2.000/jam • gamer betah"
			}
		]
	},
	input: {
		title: "Keyboard & Mouse",
		levels: [
			{
				name: "Keyboard Biasa",
				cost: 0,
				rateBonus: 0,
				comfort: 0,
				note: "Bawaan"
			},
			{
				name: "Keyboard Mechanical RGB",
				cost: 2e5,
				rateBonus: 500,
				comfort: 3,
				note: "Tahan Banting Bocil +50%"
			},
			{
				name: "Set Gaming Pro",
				cost: 52e4,
				rateBonus: 1e3,
				comfort: 5,
				note: "Tahan Banting +80%"
			}
		]
	},
	chair: {
		title: "Kursi",
		levels: [
			{
				name: "Kursi Kayu",
				cost: 0,
				rateBonus: 0,
				comfort: 0,
				note: "Bawaan"
			},
			{
				name: "Kursi Busa Empuk",
				cost: 24e4,
				rateBonus: 0,
				comfort: 6,
				note: "+Betah begadang"
			},
			{
				name: "Kursi Gaming",
				cost: 64e4,
				rateBonus: 500,
				comfort: 11,
				note: "+Betah • +Rp 500/jam"
			}
		]
	},
	desk: {
		title: "Meja",
		levels: [
			{
				name: "Meja Kayu",
				cost: 0,
				rateBonus: 0,
				comfort: 0,
				note: "Bawaan"
			},
			{
				name: "Meja Laminasi",
				cost: 15e4,
				rateBonus: 0,
				comfort: 2,
				note: "Lebih tahan kotor"
			},
			{
				name: "Meja Gaming Luas",
				cost: 42e4,
				rateBonus: 0,
				comfort: 4,
				note: "Kotor 25% lebih lambat"
			}
		]
	}
};
const FACILITIES = [
	{
		id: "cctv",
		name: "CCTV 4 Kamera",
		cost: 35e4,
		ratingReq: 0,
		note: "Pantau bocil kabur & orang usil"
	},
	{
		id: "genset",
		name: "Genset Cadangan",
		cost: 8e5,
		ratingReq: 0,
		note: "Mati lampu tidak merugikan"
	},
	{
		id: "ac",
		name: "AC 1 PK Dingin",
		cost: 15e5,
		ratingReq: 4.5,
		note: "+8 nyaman • +10% pelanggan"
	}
];
const WIFI_LEVELS = [
	{
		name: "Wi-Fi Biasa",
		cost: 0,
		comfort: 0,
		daily: 25e3
	},
	{
		name: "Wi-Fi Kenceng",
		cost: 3e5,
		comfort: 4,
		daily: 38e3
	},
	{
		name: "Fiber Super Cepat",
		cost: 8e5,
		comfort: 8,
		daily: 55e3
	}
];
const DECOR = [
	{
		id: "poster",
		name: "Poster Game Klasik",
		cost: 85e3,
		note: "+3% Reputasi Ruangan",
		attract: .03
	},
	{
		id: "tanaman",
		name: "Tanaman Hias",
		cost: 6e4,
		note: "+2 Nyaman",
		comfort: 2
	},
	{
		id: "dispenser",
		name: "Dispenser Air Galon",
		cost: 18e4,
		note: "+8% Betah Begadang",
		comfort: 4
	},
	{
		id: "neon",
		name: "Lampu Neon \"Warnet\"",
		cost: 26e4,
		note: "+5% Pelanggan baru",
		attract: .05
	},
	{
		id: "arcade",
		name: "Mesin Dingdong Retro",
		cost: 45e4,
		note: "+Rp 45.000 / hari Pasif",
		passive: 45e3
	},
	{
		id: "sofa",
		name: "Sofa Ruang Tunggu",
		cost: 7e5,
		note: "Antrean lebih sabar (+1 jam)",
		comfort: 2
	},
	{
		id: "tv",
		name: "TV LED Nobar",
		cost: 12e5,
		note: "+6% Pelanggan baru • +Rp 60.000 / hari",
		attract: .06,
		passive: 6e4
	}
];
/** Usaha sampingan: modal sekali bayar, pemasukan pasif harian. */
const SIDE_BUSINESS = [
	{
		id: "pulsa",
		name: "Konter Pulsa & Token",
		cost: 9e5,
		note: "+Rp 60.000 / hari",
		passive: 6e4
	},
	{
		id: "fotokopi",
		name: "Jasa Print & Fotokopi",
		cost: 14e5,
		note: "+Rp 90.000 / hari",
		passive: 9e4
	},
	{
		id: "kopi",
		name: "Kedai Kopi Depan Warnet",
		cost: 24e5,
		note: "+Rp 150.000 / hari",
		passive: 15e4
	},
	{
		id: "rental",
		name: "Rental Konsol (PS)",
		cost: 45e5,
		note: "+Rp 260.000 / hari",
		passive: 26e4
	}
];
const EXPAND_BASE = 6e5;
const FLOOR2_COST = 25e5;
const FLOOR2_RATING = 4.8;
const VIP_COSTS = [
	0,
	0,
	12e5,
	2e6
];
const VIP_RATING = [
	0,
	0,
	4.8,
	4.9
];
const PKG = {
	begadang: {
		name: "Paket Begadang",
		price: 25e3,
		from: 22,
		to: 6
	},
	pelajar: {
		name: "Paket Pelajar",
		price: 12e3,
		hours: 3
	},
	happy: {
		name: "Happy Hour Pagi",
		from: 8,
		to: 11,
		discount: .25
	}
};
const OP_CANDIDATES = [
	{
		name: "Bang Ujang",
		wage: 45e3,
		hire: 25e4,
		perks: ["masak"]
	},
	{
		name: "Mas Raka",
		wage: 5e4,
		hire: 3e5,
		perks: ["lan"]
	},
	{
		name: "Bang Dedi",
		wage: 65e3,
		hire: 5e5,
		perks: ["begadang"]
	},
	{
		name: "Mbak Sari",
		wage: 55e3,
		hire: 38e4,
		perks: ["masak", "lan"]
	},
	{
		name: "Kang Asep",
		wage: 6e4,
		hire: 45e4,
		perks: ["lan", "begadang"]
	}
];
const GAMES = [
	"Point Blank",
	"Mobile Legends",
	"Valorant",
	"Free Fire",
	"Dota 2",
	"PES 2021"
];
const NAMES = {
	pelajar: [
		"Siti",
		"Dewi",
		"Rina",
		"Andi",
		"Nabila"
	].map((n) => `${n}_SMA`),
	mahasiswa: [
		"Siti_Skripsi",
		"Doni_Tugas",
		"Maya_Kuliah",
		"Fajar_Skripsi",
		"Lisa_Desain"
	],
	gamer: [
		"Budi_ProPlayer",
		"Pro_Aldi",
		"Kevin_Rank",
		"Reza_Sultan",
		"Yoga_Push"
	],
	bocil: [
		"Rian_Bocil",
		"Dika_Gaming",
		"Bayu_Cilik",
		"Zidan_Noob",
		"Fikri_Kecil"
	]
};
const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 500));
const MISSION_TEMPLATES = [
	{
		kind: "serve",
		text: "Layani {n} pelanggan",
		base: 8,
		scale: (s) => Math.round(s * 2.5),
		reward: 1e5
	},
	{
		kind: "begadang",
		text: "Layani {n} anak Paket Begadang",
		base: 3,
		scale: (s) => Math.min(10, Math.round(s * 1.2)),
		reward: 15e4
	},
	{
		kind: "mie",
		text: "Jual {n} porsi Mi Telor Kornet",
		base: 4,
		scale: (s) => Math.min(15, Math.round(s * 1.5)),
		reward: 1e5
	},
	{
		kind: "cleaned",
		text: "Bersihkan {n} bilik kotor",
		base: 4,
		scale: (s) => Math.min(8, s),
		reward: 8e4
	},
	{
		kind: "orders",
		text: "Antar {n} pesanan kantin",
		base: 5,
		scale: (s) => Math.min(14, s * 2),
		reward: 9e4
	},
	{
		kind: "billing",
		text: "Raih billing Rp {n}",
		base: 15e4,
		scale: (s) => s * 55e3,
		reward: 12e4
	}
];
const ACHIEVEMENTS = [
	{
		id: "pel50",
		name: "Mulai Ramai",
		text: "Layani 50 pelanggan",
		reward: 1e5,
		check: (v) => v.pelanggan / 50
	},
	{
		id: "pel300",
		name: "Langganan Setia",
		text: "Layani 300 pelanggan",
		reward: 4e5,
		check: (v) => v.pelanggan / 300
	},
	{
		id: "mie100",
		name: "Raja Indomie",
		text: "Jual 100 porsi mi",
		reward: 3e5,
		check: (v) => v.mie / 100
	},
	{
		id: "malam30",
		name: "Jagoan Begadang",
		text: "Layani 30 Paket Begadang",
		reward: 25e4,
		check: (v) => v.begadang / 30
	},
	{
		id: "bintang45",
		name: "Warnet Bintang 4.5",
		text: "Capai reputasi 4,5★",
		reward: 5e5,
		check: (v) => v.rating >= 4.45 ? 1 : v.rating / 4.45
	},
	{
		id: "razia3",
		name: "Licin Kayak Belut",
		text: "Lolos razia 3 kali",
		reward: 3e5,
		check: (v) => v.raziaLolos / 3
	},
	{
		id: "bilik8",
		name: "Warnet Besar",
		text: "Punya 8 bilik",
		reward: 35e4,
		check: (v) => v.stations / 8
	},
	{
		id: "cuan5jt",
		name: "Cuan Lancar",
		text: "Total cuan Rp 5 juta",
		reward: 4e5,
		check: (v) => v.totalCuan / 5e6
	},
	{
		id: "trofi1",
		name: "Tuan Rumah Turnamen",
		text: "Gelar 1 turnamen",
		reward: 3e5,
		check: (v) => v.trofi / 1
	}
];
/** Syarat PC (level `pc`) untuk tiap game; PC di bawahnya membuat gamer kecewa. */
const GAME_REQ = {
	"Point Blank": 1,
	"Mobile Legends": 1,
	"Free Fire": 1,
	"Valorant": 2,
	"Dota 2": 2,
	"PES 2021": 2
};
const SEASONS = [
	{
		id: "libur",
		name: "Libur Sekolah",
		news: "Libur sekolah! Banyak pelajar mampir main.",
		days: [3, 5],
		chance: .3
	},
	{
		id: "ujian",
		name: "Musim Ujian",
		news: "Musim ujian, pelanggan berkurang. Mahasiswa butuh Wi-Fi kencang.",
		days: [2, 4],
		chance: .25
	},
	{
		id: "rilis",
		name: "Game Baru Rilis",
		news: "Game baru rilis! Gamer berburu PC bertenaga.",
		days: [3, 4],
		chance: .25
	},
	{
		id: "saingan",
		name: "Saingan Promo",
		news: "Warnet saingan buka dan banting harga. Pelanggan sedikit berkurang.",
		days: [2, 4],
		chance: .15
	},
	{
		id: "viral",
		name: "Viral di Medsos",
		news: "Warnetmu viral di medsos! Pelanggan membludak.",
		days: [1, 1],
		chance: .05
	}
];
const WEEKLY_TEMPLATES = [
	{
		kind: "served",
		text: "Layani {n} pelanggan dalam seminggu",
		base: 60,
		reward: 6e5
	},
	{
		kind: "billing",
		text: "Raih billing Rp {n} dalam seminggu",
		base: 25e5,
		reward: 7e5
	},
	{
		kind: "mie",
		text: "Jual {n} porsi Mi Telor Kornet dalam seminggu",
		base: 45,
		reward: 5e5
	},
	{
		kind: "orders",
		text: "Antar {n} pesanan kantin dalam seminggu",
		base: 80,
		reward: 55e4
	}
];
const TITLES = [
	{
		id: "kecamatan",
		name: "Warnet Kecamatan",
		reward: 5e5,
		needs: [{
			text: "8 bilik PC",
			ok: (v) => v.stations >= 8
		}, {
			text: "Reputasi 4,0★",
			ok: (v) => v.rating >= 3.95
		}]
	},
	{
		id: "kota",
		name: "Warnet Kota",
		reward: 15e5,
		needs: [
			{
				text: "12 bilik PC",
				ok: (v) => v.stations >= 12
			},
			{
				text: "Reputasi 4,5★",
				ok: (v) => v.rating >= 4.45
			},
			{
				text: "2 OP bekerja",
				ok: (v) => v.ops >= 2
			}
		]
	},
	{
		id: "legenda",
		name: "Warnet Legendaris",
		reward: 5e6,
		needs: [
			{
				text: "Reputasi 4,9★",
				ok: (v) => v.rating >= 4.85
			},
			{
				text: "Total cuan Rp 50 juta",
				ok: (v) => v.cuan >= 5e7
			},
			{
				text: "3 turnamen digelar",
				ok: (v) => v.trofi >= 3
			},
			{
				text: "Lantai 2 VIP",
				ok: (v) => v.floor2
			}
		]
	}
];
// src/warnet/engine/state.ts
const nid = (s, p) => `${p}${s.nextId++}`;
const absHour = (s) => s.day * 24 + s.hour;
/** 0 = Senin … 6 = Minggu; hari 1 = Senin. */
const dow = (day) => (day - 1) % 7;
const isWeekend = (day) => dow(day) >= 5;
const regulars = (s) => s.stations.filter((x) => !x.vip);
const vips = (s) => s.stations.filter((x) => x.vip);
const level = (s) => levelOf(s.xp);
const hasFacility = (s, id) => s.facilities.includes(id);
const stationNo = (s, st) => s.stations.filter((x) => x.vip === st.vip).findIndex((x) => x.id === st.id) + 1;
const stationLabel = (s, st) => `${st.vip ? "VIP" : "Bilik"} #${String(stationNo(s, st)).padStart(2, "0")}`;
/** Tambahan tarif per jam dari perangkat yang terpasang. */
function gearBonus(s) {
	let b = 0;
	for (const k of [
		"monitor",
		"pc",
		"input",
		"chair"
	]) b += GEAR[k].levels[s.gear[k] - 1].rateBonus;
	return b;
}
/** Kenyamanan (0..~45): perangkat, Wi-Fi, fasilitas, dekorasi. */
function comfort(s, vip = false) {
	let c = 0;
	for (const k of Object.keys(GEAR)) c += GEAR[k].levels[s.gear[k] - 1].comfort;
	c += WIFI_LEVELS[s.wifi - 1].comfort;
	if (hasFacility(s, "ac")) c += 8;
	for (const d of DECOR) if (s.decor.includes(d.id)) c += d.comfort ?? 0;
	if (vip) c += 12;
	return c;
}
function attractiveness(s) {
	let a = .55 + .22 * (s.rating - 1);
	for (const d of DECOR) if (s.decor.includes(d.id)) a *= 1 + (d.attract ?? 0);
	if (hasFacility(s, "ac")) a *= 1.1;
	return a;
}
/** Faktor harga: <1 bila terlalu mahal dibanding nilai yang dirasakan, >1 bila murah. */
function priceFactor(s, discount = 0) {
	const value = MARKET_RATE * (1 + comfort(s) / 60);
	const paid = Math.max(500, (s.tariff + gearBonus(s)) * (1 - discount));
	return Math.min(1.5, Math.max(.35, Math.pow(value / paid, 1.4)));
}
/** Menaikkan daya tarik seiring jumlah bilik (word of mouth), bukan hanya reputasi. */
const stationDraw = (s) => 1 + .07 * (regulars(s).length - 4) + .1 * vips(s).length;
function pushFx(s, k, text, stationId) {
	s.fx.push({
		k,
		text,
		stationId
	});
	if (s.fx.length > 24) s.fx.shift();
}
function genWeekly(s) {
	const t = WEEKLY_TEMPLATES[Math.floor(rand(s) * WEEKLY_TEMPLATES.length)];
	const scale = regulars(s).length / 4 * (1 + (level(s) - 1) * .05);
	const target = t.kind === "billing" ? Math.round(t.base * scale / 1e5) * 1e5 : Math.round(t.base * scale);
	s.weekly = {
		kind: t.kind,
		target,
		reward: Math.round(t.reward * (1 + (level(s) - 1) * .08) / 1e4) * 1e4,
		claimed: false,
		startDay: s.day
	};
	s.wk = {
		served: 0,
		billing: 0,
		mie: 0,
		orders: 0
	};
}
function newStation(s, vip) {
	return {
		id: nid(s, vip ? "v" : "b"),
		vip,
		condition: 100,
		cleanliness: 100,
		status: "kosong",
		customerId: null
	};
}
function makeCandidates(s) {
	const have = new Set(s.ops.map((o) => o.name));
	const pool = OP_CANDIDATES.filter((c) => !have.has(c.name));
	const out = [];
	const pickable = [...pool];
	while (out.length < 2 && pickable.length) {
		const i = Math.floor(rand(s) * pickable.length);
		const c = pickable.splice(i, 1)[0];
		out.push({
			id: nid(s, "op"),
			name: c.name,
			level: 1,
			shift: out.length === 0 ? "pagi" : "malam",
			wage: c.wage,
			stamina: 100,
			perks: c.perks
		});
	}
	return out;
}
function genMissions(s) {
	const pool = [...MISSION_TEMPLATES];
	const n = regulars(s).length;
	const out = [];
	while (out.length < 4 && pool.length) {
		const t = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
		const target = Math.max(t.base, Math.round(t.scale(n) * (1 + (level(s) - 1) * .06)));
		const reward = Math.round(t.reward * (1 + (level(s) - 1) * .08) / 5e3) * 5e3;
		out.push({
			id: nid(s, "m"),
			kind: t.kind,
			target: t.kind === "billing" ? Math.round(target / 1e4) * 1e4 : target,
			reward,
			claimed: false
		});
	}
	return out;
}
function newGame(opts = {}) {
	const s = {
		v: 1,
		rng: seedFrom(opts.seed ?? "WARNET"),
		juragan: opts.juragan ?? "Juragan",
		name: opts.name ?? "NGE-WARNET JAYA",
		day: 1,
		hour: 8,
		cash: START_CASH,
		rating: 3.5,
		reviewCount: 0,
		xp: 0,
		tariff: 5e3,
		vipTariff: VIP_RATE_DEFAULT,
		promos: {
			begadang: false,
			pelajar: false,
			happy: false
		},
		gear: {
			monitor: 1,
			pc: 1,
			input: 1,
			chair: 1,
			desk: 1
		},
		wifi: 1,
		facilities: [],
		decor: [],
		floor2: false,
		stations: [],
		customers: [],
		orders: [],
		incidents: [],
		stock: {
			mie: 10,
			esteh: 12,
			kopi: 8,
			gorengan: 0
		},
		autoAntar: true,
		ops: [],
		candidates: [],
		reviews: [],
		reviewStats: {
			puas: 0,
			biasa: 0,
			komplain: 0
		},
		today: {
			billing: 0,
			kantin: 0,
			customers: 0,
			razia: 0,
			lain: 0,
			occupiedHours: 0
		},
		counters: {
			served: 0,
			begadang: 0,
			mie: 0,
			cleaned: 0,
			orders: 0,
			billing: 0
		},
		missions: [],
		chestClaimed: false,
		achievements: [],
		stats: {
			totalCuan: 0,
			mie: 0,
			pelanggan: 0,
			raziaLolos: 0,
			begadang: 0,
			trofi: 0,
			pergi: 0
		},
		pendingEvent: null,
		lastReport: null,
		reports: [],
		lockUntil: 0,
		tournament: null,
		lastTournamentDay: 0,
		lastRaziaDay: -9,
		nextId: 1,
		log: [],
		speed: 1,
		cleanCd: 0,
		regulars: [],
		season: null,
		news: null,
		weekly: null,
		wk: {
			served: 0,
			billing: 0,
			mie: 0,
			orders: 0
		},
		titles: [],
		fx: [],
		loans: [],
		rp: {
			seed: opts.seed ?? "WARNET",
			bonus: 0,
			n: 0,
			entries: [],
			broken: false
		},
		evLast: {},
		journal: [],
		journalRead: 0,
		endingSeen: false
	};
	for (let i = 0; i < 4; i++) s.stations.push(newStation(s, false));
	s.candidates = makeCandidates(s);
	s.missions = genMissions(s);
	genWeekly(s);
	return s;
}
const itemUnlocked = (s, id) => level(s) >= ITEM_BY_ID[id].unlockLevel;
const availableItems = (s) => ITEMS.filter((i) => itemUnlocked(s, i.id) && s.stock[i.id] > 0).map((i) => i.id);
const pushLog = (s, text) => {
	s.log.unshift(text);
	if (s.log.length > 30) s.log.length = 30;
	s.journal.unshift({
		id: s.nextId++,
		day: s.day,
		hour: s.hour,
		text
	});
	if (s.journal.length > 80) s.journal.length = 80;
};
const ratingOk = (s, req) => s.rating >= req - .08;
// src/warnet/data/events.ts
const hit = (s, p) => chance(s, p);
const rate = (s, d) => {
	s.rating = Math.min(5, Math.max(1, s.rating + d));
};
const sat = (s, d) => {
	for (const c of s.customers) c.satisfaction = Math.min(100, Math.max(0, c.satisfaction + d));
};
const lose = (s, n) => {
	s.cash = Math.max(0, s.cash - n);
	s.today.lain -= n;
};
const gain = (s, n) => {
	s.cash += n;
	s.today.lain += n;
	s.stats.totalCuan += n;
};
const wear = (s, d, n = 1) => {
	const pool = s.stations.filter((x) => x.status !== "rusak");
	for (let i = 0; i < n && pool.length; i++) {
		const st = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
		st.condition = Math.max(0, st.condition + d);
	}
};
const any = (s) => s.customers.some((c) => c.state === "main");
const regName = (s, kind) => s.regulars.find((r) => r.kind === kind)?.name ?? s.regulars[0]?.name ?? "Pelanggan";
/** Kejadian acak dengan pilihan. Setiap pilihan punya biaya dan akibat berbeda. */
const EVENTS = [
	{
		id: "isp",
		title: "INTERNET PUTUS!",
		icon: "wifi",
		weight: 3,
		cooldown: 5,
		when: () => true,
		text: () => "Jaringan dari provider mendadak mati. Pelanggan mulai berisik minta refund.",
		options: [
			{
				label: "Panggil teknisi provider (-Rp 100.000, cepat beres)",
				cost: 1e5,
				apply: () => "Teknisi datang, internet nyala lagi."
			},
			{
				label: "Tethering darurat dari HP (-Rp 30.000, agak lemot)",
				cost: 3e4,
				apply: (s) => {
					sat(s, -6);
					return "Tethering seadanya, pelanggan agak kesal.";
				}
			},
			{
				label: "Tunggu saja (gratis, reputasi turun)",
				apply: (s) => {
					rate(s, -.1);
					sat(s, -15);
					return "Internet lama mati, reputasi turun.";
				}
			}
		]
	},
	{
		id: "virus",
		title: "VIRUS MENYERANG PC!",
		icon: "alert",
		weight: 2,
		cooldown: 7,
		when: (s) => s.stations.length >= 3,
		text: () => "Flashdisk pelanggan membawa virus. Beberapa PC mulai bertingkah aneh.",
		options: [
			{
				label: "Install antivirus & bersihkan (-Rp 80.000)",
				cost: 8e4,
				apply: () => "PC bersih lagi dan aman."
			},
			{
				label: "Reinstal sebagian PC sendiri (gratis, capek)",
				apply: (s) => {
					wear(s, -22, 2);
					return "Dua PC jadi kurang prima setelah reinstal.";
				}
			},
			{
				label: "Abaikan dulu (berisiko)",
				apply: (s) => {
					if (hit(s, .5)) {
						wear(s, -45, 2);
						return "Virus menyebar, dua PC parah kondisinya.";
					}
					return "Untung virusnya jinak.";
				}
			}
		]
	},
	{
		id: "sultan",
		title: "PELANGGAN SULTAN MAMPIR",
		icon: "diamond",
		weight: 2,
		cooldown: 8,
		when: (s) => s.rating >= 3.5 && s.day >= 4,
		text: () => "Anak orang kaya mampir dan minta dilayani spesial. Dompetnya tebal.",
		options: [{
			label: "Layani spesial: traktir kantin (-Rp 40.000, tip besar)",
			cost: 4e4,
			apply: (s) => {
				gain(s, 25e4);
				rate(s, .04);
				return "Sultan puas dan meninggalkan tip Rp 250.000!";
			}
		}, {
			label: "Layani biasa saja",
			apply: (s) => {
				gain(s, 6e4);
				return "Tip kecil Rp 60.000.";
			}
		}]
	},
	{
		id: "preman",
		title: "PREMAN MINTA JATAH",
		icon: "shield",
		weight: 2,
		cooldown: 10,
		when: (s) => s.day >= 5,
		text: () => "Beberapa orang bertato datang minta uang \"keamanan\". Pelanggan menoleh ketakutan.",
		options: [
			{
				label: "Bayar uang keamanan (-Rp 100.000)",
				cost: 1e5,
				apply: () => "Aman untuk sementara."
			},
			{
				label: "Panggil OP/satpam menghadapi (aman bila ada OP)",
				apply: (s) => {
					if (s.ops.length || hit(s, .4)) return "Mereka pergi tanpa ribut.";
					lose(s, 2e5);
					rate(s, -.1);
					return "Gagal, kerugian Rp 200.000 dan reputasi turun.";
				}
			},
			{
				label: "Lapor Pak RT (70% beres)",
				apply: (s) => {
					if (hit(s, .7)) return "Pak RT turun tangan, preman bubar.";
					lose(s, 8e4);
					return "Telat, kamu tetap rugi Rp 80.000.";
				}
			}
		]
	},
	{
		id: "mouse",
		title: "MOUSE RAIB!",
		icon: "keyboard",
		weight: 3,
		cooldown: 4,
		when: any,
		text: () => "Satu mouse hilang dari bilik. Siapa yang usil?",
		options: [{
			label: "Cek rekaman CCTV (butuh CCTV)",
			apply: (s) => s.facilities.includes("cctv") ? hit(s, .85) ? "Pelakunya ketahuan, mouse kembali." : "Rekaman buram, mouse raib." : (lose(s, 6e4), "Tanpa CCTV kamu terpaksa beli baru (-Rp 60.000).")
		}, {
			label: "Beli mouse baru (-Rp 60.000)",
			cost: 6e4,
			apply: () => "Mouse baru terpasang."
		}]
	},
	{
		id: "listrik",
		title: "TARIF LISTRIK NAIK",
		icon: "bolt",
		weight: 2,
		cooldown: 12,
		when: (s) => s.day >= 6,
		text: () => "PLN menaikkan tarif. Tagihan bulananmu bakal bengkak.",
		options: [{
			label: "Naikkan tarif warnet Rp 500 (pelanggan sedikit berkurang)",
			apply: (s) => {
				s.tariff = Math.min(12e3, s.tariff + 500);
				return "Tarif naik Rp 500 per jam.";
			}
		}, {
			label: "Tahan tarif, tanggung selisih (-Rp 120.000)",
			cost: 12e4,
			apply: () => "Kamu menanggung kenaikan biaya."
		}]
	},
	{
		id: "kontes",
		title: "KONTES GAME KAMPUNG",
		icon: "trophy",
		weight: 2,
		cooldown: 10,
		when: (s) => s.day >= 4,
		text: () => "Karang taruna cari sponsor kontes game antar-RT.",
		options: [{
			label: "Sponsori (-Rp 100.000, nama warnet terkenal)",
			cost: 1e5,
			apply: (s) => {
				rate(s, .05);
				return "Warnetmu makin dikenal anak-anak.";
			}
		}, {
			label: "Tolak halus",
			apply: () => "Mereka maklum."
		}]
	},
	{
		id: "tawuran",
		title: "ADA TAWURAN PELAJAR!",
		icon: "run",
		weight: 1,
		cooldown: 14,
		when: (s) => s.day >= 6 && s.hour >= 13,
		text: () => "Dua kelompok pelajar saling kejar di depan warnet.",
		options: [{
			label: "Tutup pintu 3 jam (pelanggan berkurang)",
			apply: (s) => {
				s.lockUntil = s.day * 24 + s.hour + 3;
				return "Pintu dikunci sampai situasi tenang.";
			}
		}, {
			label: "Biarkan buka (30% kaca pecah)",
			apply: (s) => {
				if (hit(s, .3)) {
					lose(s, 15e4);
					return "Kaca depan pecah, ganti Rp 150.000.";
				}
				return "Untung tidak ada yang rusak.";
			}
		}]
	},
	{
		id: "ortu",
		title: "ORANG TUA CARI ANAKNYA",
		icon: "user",
		weight: 2,
		cooldown: 8,
		when: (s) => s.customers.some((c) => c.kind === "pelajar" || c.kind === "bocil"),
		text: () => "Seorang ibu menanyakan anaknya yang belum pulang sekolah.",
		options: [{
			label: "Bantu cari dan antar pulang",
			apply: (s) => {
				rate(s, .04);
				return "Ibu itu berterima kasih, citra warnet naik.";
			}
		}, {
			label: "Pura-pura tidak tahu",
			apply: (s) => {
				rate(s, -.05);
				return "Ketahuan berbohong, citra turun.";
			}
		}]
	},
	{
		id: "diskon",
		title: "DISKON KOMPONEN",
		icon: "tag",
		weight: 2,
		cooldown: 10,
		when: (s) => s.stations.some((x) => x.condition < 80),
		text: () => "Pedagang komponen menawari paket servis massal dengan harga miring.",
		options: [{
			label: "Ambil servis massal (-Rp 250.000)",
			cost: 25e4,
			apply: (s) => {
				for (const st of s.stations) if (st.status !== "rusak") st.condition = Math.min(100, st.condition + 25);
				return "Semua PC jadi lebih segar.";
			}
		}, {
			label: "Lewati",
			apply: () => "Mungkin lain kali."
		}]
	},
	{
		id: "korslet",
		title: "KORSLETING COLOKAN!",
		icon: "bolt",
		weight: 2,
		cooldown: 8,
		when: any,
		text: () => "Percikan api kecil muncul dari stopkontak. Bau gosong menyebar.",
		options: [{
			label: "Panggil tukang listrik (-Rp 120.000)",
			cost: 12e4,
			apply: () => "Instalasi diperbaiki, aman."
		}, {
			label: "Cabut dan perbaiki sendiri (50% aman)",
			apply: (s) => {
				if (hit(s, .5)) return "Berhasil, stopkontak aman lagi.";
				wear(s, -60, 1);
				return "Satu PC kena imbasnya, kondisinya parah.";
			}
		}]
	},
	{
		id: "retribusi",
		title: "PETUGAS RETRIBUSI DATANG",
		icon: "receipt",
		weight: 2,
		cooldown: 14,
		when: (s) => s.day >= 7,
		text: () => "Petugas menagih retribusi usaha.",
		options: [{
			label: "Bayar sesuai tagihan (-Rp 75.000)",
			cost: 75e3,
			apply: () => "Beres, surat resmi diterima."
		}, {
			label: "Coba nego (60% hemat)",
			apply: (s) => {
				if (hit(s, .6)) {
					lose(s, 25e3);
					return "Nego berhasil, cuma Rp 25.000.";
				}
				lose(s, 15e4);
				return "Nego gagal, kena Rp 150.000.";
			}
		}]
	},
	{
		id: "ribut",
		title: "DUA PELANGGAN RIBUT",
		icon: "alert",
		weight: 2,
		cooldown: 6,
		when: (s) => s.customers.filter((c) => c.state === "main").length >= 2,
		text: () => "Rebutan siapa yang kena lag duluan. Suara mulai naik.",
		options: [{
			label: "Lerai dan beri minuman gratis (-Rp 15.000)",
			cost: 15e3,
			apply: (s) => {
				sat(s, 3);
				return "Damai lagi, suasana adem.";
			}
		}, {
			label: "Biarkan saja",
			apply: (s) => {
				sat(s, -10);
				return "Pelanggan lain terganggu.";
			}
		}]
	},
	{
		id: "utang",
		title: "BOCIL MINTA NGUTANG",
		icon: "coin",
		weight: 2,
		cooldown: 6,
		when: (s) => s.customers.some((c) => c.kind === "bocil"),
		text: () => "\"Bang, ngutang sejam dulu ya, besok dibayar!\"",
		options: [{
			label: "Kasih ngutang (-Rp 5.000, kemungkinan jadi langganan)",
			cost: 5e3,
			apply: (s) => {
				if (s.regulars.length < 14 && hit(s, .4)) {
					s.regulars.push({
						name: pick(s, [
							"Dika_Gaming",
							"Bayu_Cilik",
							"Zidan_Noob"
						]),
						kind: "bocil",
						game: "Point Blank",
						visits: 1
					});
					return "Besoknya dia bayar dan jadi langganan!";
				}
				return "Utangnya belum dibayar.";
			}
		}, {
			label: "Tolak",
			apply: () => "Dia pulang cemberut."
		}]
	},
	{
		id: "hajatan",
		title: "WARGA RT MAU HAJATAN",
		icon: "home",
		weight: 1,
		cooldown: 14,
		when: (s) => s.day >= 5,
		text: () => "Pak RT minta izin menyewa ruang warnet untuk rapat arisan.",
		options: [{
			label: "Sewakan sore ini (+Rp 120.000, bilik penuh kena dampak)",
			apply: (s) => {
				gain(s, 12e4);
				sat(s, -5);
				return "Sewa masuk Rp 120.000.";
			}
		}, {
			label: "Tolak",
			apply: () => "Pak RT maklum."
		}]
	},
	{
		id: "tikus",
		title: "TIKUS GIGIT KABEL",
		icon: "wrench",
		weight: 2,
		cooldown: 8,
		when: (s) => s.stations.length >= 3,
		text: () => "Terdengar suara aneh dari bawah meja. Kabel LAN digigit tikus.",
		options: [{
			label: "Pasang perangkap & rapikan kabel (-Rp 40.000)",
			cost: 4e4,
			apply: () => "Kabel aman dan rapi."
		}, {
			label: "Biarkan saja",
			apply: (s) => {
				wear(s, -25, 1);
				return "Satu PC kena imbas kabel putus.";
			}
		}]
	},
	{
		id: "hujan",
		title: "HUJAN DERAS!",
		icon: "drop",
		weight: 3,
		cooldown: 4,
		when: any,
		text: () => "Hujan lebat. Pelanggan terjebak dan ingin yang hangat-hangat.",
		options: [{
			label: "Seduhkan teh hangat gratis (-Rp 30.000)",
			cost: 3e4,
			apply: (s) => {
				sat(s, 10);
				return "Pelanggan betah dan senang.";
			}
		}, {
			label: "Biarkan",
			apply: () => "Hujan reda sendiri."
		}]
	},
	{
		id: "wifihack",
		title: "ADA YANG NUMPANG WI-FI",
		icon: "wifi",
		weight: 2,
		cooldown: 8,
		when: () => true,
		text: () => "Anak-anak sekitar warnet numpang Wi-Fi dari luar. Koneksi jadi lambat.",
		options: [{
			label: "Ganti kata sandi (gratis)",
			apply: () => "Wi-Fi kembali ngebut."
		}, {
			label: "Biarkan (reputasi tetap, pelanggan agak kesal)",
			apply: (s) => {
				sat(s, -6);
				return "Pelanggan mengeluh lemot.";
			}
		}]
	},
	{
		id: "kreator",
		title: "KONTEN KREATOR MAMPIR",
		icon: "cam",
		weight: 1,
		cooldown: 20,
		when: (s) => s.rating >= 4,
		text: () => "Seorang YouTuber lokal minta izin merekam tur warnetmu.",
		options: [{
			label: "Izinkan dan sediakan snack (-Rp 60.000)",
			cost: 6e4,
			apply: (s) => {
				rate(s, .08);
				s.season = {
					id: "viral",
					until: s.day
				};
				return "Videonya viral! Pelanggan membludak besok.";
			}
		}, {
			label: "Tolak",
			apply: () => "Dia pergi mencari tempat lain."
		}]
	},
	{
		id: "titip",
		title: "PENJUAL GORENGAN TITIP DAGANG",
		icon: "ramen",
		weight: 2,
		cooldown: 12,
		when: (s) => s.day >= 3,
		text: () => "Bu Tini minta menitipkan gorengan di kasirmu, bagi hasil.",
		options: [{
			label: "Terima (+Rp 40.000 hari ini)",
			apply: (s) => {
				gain(s, 4e4);
				return "Gorengan laris, bagi hasil masuk.";
			}
		}, {
			label: "Tolak halus",
			apply: () => "Bu Tini mencari tempat lain."
		}]
	},
	{
		id: "bayar",
		title: "LOMBA MABAR DADAKAN",
		icon: "gamepad",
		weight: 2,
		cooldown: 7,
		when: (s) => any(s) && s.stations.length >= 5,
		text: () => "Sekelompok pelanggan menantang tim lain, taruhannya traktir kantin.",
		options: [{
			label: "Jadi wasit dan buka taruhan kantin (+Rp 90.000)",
			apply: (s) => {
				gain(s, 9e4);
				sat(s, 5);
				return "Seru! Kantin laris.";
			}
		}, {
			label: "Biarkan mereka main",
			apply: () => "Mereka main sendiri."
		}]
	},
	{
		id: "nobar",
		title: "NOBAR BOLA MALAM INI",
		icon: "pc",
		weight: 2,
		cooldown: 12,
		when: (s) => s.day >= 5 && s.hour >= 15 && s.hour <= 19,
		text: () => "Ada pertandingan besar malam ini. Anak-anak minta warnet jadi tempat nobar.",
		options: [{
			label: "Sewa layar besar & jual tiket (-Rp 100.000, untung besar)",
			cost: 1e5,
			apply: (s) => {
				gain(s, 38e4);
				sat(s, 4);
				return "Nobar ramai! Tiket terjual Rp 380.000.";
			}
		}, {
			label: "Tolak, fokus billing",
			apply: () => "Warnet tetap tenang seperti biasa."
		}]
	},
	{
		id: "banjir",
		title: "AIR MASUK KE WARNET!",
		icon: "drop",
		weight: 1,
		cooldown: 20,
		when: (s) => s.day >= 8,
		text: () => "Selokan meluap, air mulai merembes ke lantai.",
		options: [{
			label: "Sewa pompa & bersihkan (-Rp 120.000)",
			cost: 12e4,
			apply: () => "Lantai kering, PC selamat."
		}, {
			label: "Pel sendiri seadanya",
			apply: (s) => {
				wear(s, -20, 2);
				return "Dua PC agak terkena lembap.";
			}
		}]
	},
	{
		id: "ojol",
		title: "DRIVER OJOL NUMPANG CAS",
		icon: "bolt",
		weight: 3,
		cooldown: 4,
		when: () => true,
		text: () => "Beberapa driver ojol minta numpang cas HP sambil menunggu orderan.",
		options: [{
			label: "Boleh, sambil jual es teh (+Rp 25.000)",
			apply: (s) => {
				gain(s, 25e3);
				return "Mereka beli minum, jadi akrab.";
			}
		}, {
			label: "Tolak (listrik mahal)",
			apply: () => "Mereka maklum."
		}]
	},
	{
		id: "kucing",
		title: "KUCING MASUK WARNET",
		icon: "user",
		weight: 2,
		cooldown: 8,
		when: any,
		text: () => "Kucing kampung mengeong dan menggesek kaki pelanggan.",
		options: [{
			label: "Biarkan, pelanggan senang",
			apply: (s) => {
				sat(s, 6);
				return "Pelanggan gemas dan tambah betah.";
			}
		}, {
			label: "Usir pelan-pelan",
			apply: () => "Kucing pindah ke warung sebelah."
		}]
	},
	{
		id: "bajakan",
		title: "MINTA INSTALL GAME BAJAKAN",
		icon: "alert",
		weight: 2,
		cooldown: 9,
		when: (s) => s.stations.length >= 3,
		text: () => "Pelanggan memaksa minta game gratisan dari sumber tidak jelas.",
		options: [{
			label: "Tolak tegas",
			apply: (s) => {
				sat(s, -3);
				return "Dia sedikit kesal tapi warnet aman.";
			}
		}, {
			label: "Izinkan (50% kena virus)",
			apply: (s) => {
				if (hit(s, .5)) {
					wear(s, -35, 2);
					return "Ada virus! Dua PC bermasalah.";
				}
				return "Untung aman kali ini.";
			}
		}]
	},
	{
		id: "gratis",
		title: "MINTA GRATIS SEJAM",
		icon: "coin",
		weight: 2,
		cooldown: 6,
		when: (s) => s.customers.some((c) => c.state === "main"),
		text: () => "Langganan lama minta bonus sejam karena baru kena musibah.",
		options: [{
			label: "Kasih 1 jam gratis (-Rp 6.000)",
			cost: 6e3,
			apply: (s) => {
				rate(s, .03);
				return "Dia terharu, ceritanya menyebar.";
			}
		}, {
			label: "Maaf, tidak bisa",
			apply: () => "Dia pulang tanpa komplain."
		}]
	},
	{
		id: "pejabat",
		title: "TAMU DARI KELURAHAN",
		icon: "shield",
		weight: 1,
		cooldown: 20,
		when: (s) => s.day >= 10,
		text: () => "Pak Lurah mampir mengecek usaha di wilayahnya.",
		options: [{
			label: "Sambut ramah, suguh kopi (-Rp 30.000)",
			cost: 3e4,
			apply: (s) => {
				rate(s, .05);
				return "Pak Lurah senang dan memuji warnetmu.";
			}
		}, {
			label: "Sibuk melayani, sapa seperlunya",
			apply: () => "Kunjungan singkat saja."
		}]
	},
	{
		id: "sewa",
		title: "PEMILIK RUKO NAIKKAN SEWA",
		icon: "home",
		weight: 1,
		cooldown: 25,
		when: (s) => s.day >= 12,
		text: () => "Bapak pemilik ruko ingin menaikkan uang sewa tahun depan.",
		options: [{
			label: "Setuju, bayar uang muka (-Rp 150.000)",
			cost: 15e4,
			apply: () => "Hubungan baik dengan pemilik ruko terjaga."
		}, {
			label: "Nego keras (50% turun)",
			apply: (s) => {
				if (hit(s, .5)) {
					lose(s, 5e4);
					return "Nego berhasil, hanya Rp 50.000.";
				}
				lose(s, 2e5);
				return "Nego gagal, kena Rp 200.000.";
			}
		}]
	},
	{
		id: "motor",
		title: "MOTOR PELANGGAN HILANG!",
		icon: "run",
		weight: 1,
		cooldown: 15,
		when: (s) => any(s) && s.day >= 6,
		text: () => "Seorang pelanggan panik: motornya raib dari parkiran.",
		options: [{
			label: "Bantu cek CCTV dan lapor polisi",
			apply: (s) => {
				if (s.facilities.includes("cctv")) {
					rate(s, .05);
					return "Pelaku terekam, pelanggan sangat berterima kasih.";
				}
				return "Tanpa CCTV kamu hanya bisa menemani lapor.";
			}
		}, {
			label: "Bilang itu di luar tanggung jawab",
			apply: (s) => {
				rate(s, -.08);
				return "Pelanggan kecewa dan menyebarkannya.";
			}
		}]
	},
	{
		id: "voltase",
		title: "LISTRIK TIDAK STABIL",
		icon: "bolt",
		weight: 2,
		cooldown: 10,
		when: (s) => s.stations.length >= 4,
		text: () => "Lampu kedap-kedip, PC sempat restart sendiri.",
		options: [{
			label: "Pasang stabilizer (-Rp 90.000)",
			cost: 9e4,
			apply: () => "Tegangan jadi stabil."
		}, {
			label: "Biarkan, semoga membaik",
			apply: (s) => {
				wear(s, -18, 2);
				return "Dua PC jadi sering hang.";
			}
		}]
	},
	{
		id: "tidur",
		title: "PELANGGAN KETIDURAN",
		icon: "moon",
		weight: 2,
		cooldown: 5,
		when: (s) => s.hour >= 1 && s.hour <= 5 && any(s),
		text: () => "Seorang pelanggan tertidur di bilik. Billing terus jalan.",
		options: [{
			label: "Bangunkan dan tawari kopi (-Rp 4.000)",
			cost: 4e3,
			apply: (s) => {
				sat(s, 4);
				return "Dia melek lagi dan lanjut main.";
			}
		}, {
			label: "Biarkan tidur",
			apply: () => "Dia bangun sendiri lewat subuh."
		}]
	},
	{
		id: "iklan",
		title: "TAWARAN IKLAN SPANDUK",
		icon: "megaphone",
		weight: 2,
		cooldown: 12,
		when: (s) => s.day >= 5,
		text: () => "Percetakan menawari spanduk promo warnet dengan harga miring.",
		options: [{
			label: "Pasang spanduk (-Rp 80.000, pelanggan naik besok)",
			cost: 8e4,
			apply: (s) => {
				s.season = {
					id: "viral",
					until: s.day
				};
				return "Spanduk terpasang, pelanggan mulai berdatangan.";
			}
		}, {
			label: "Lewati",
			apply: () => "Mungkin lain waktu."
		}]
	},
	{
		id: "acbocor",
		title: "AC BOCOR MENETES",
		icon: "ac",
		weight: 2,
		cooldown: 10,
		when: (s) => s.facilities.includes("ac"),
		text: () => "Air menetes dari AC ke dekat keyboard pelanggan.",
		options: [{
			label: "Panggil teknisi AC (-Rp 150.000)",
			cost: 15e4,
			apply: () => "AC beres dan dingin lagi."
		}, {
			label: "Taruh ember dulu",
			apply: (s) => {
				sat(s, -6);
				return "Pelanggan terganggu suara tetesan.";
			}
		}]
	},
	{
		id: "lomba",
		title: "LOMBA TYPING DADAKAN",
		icon: "keyboard",
		weight: 2,
		cooldown: 9,
		when: (s) => any(s) && s.stations.length >= 4,
		text: () => "Anak-anak mengajak lomba ketik cepat, hadiahnya traktiran.",
		options: [{
			label: "Jadi juri, siapkan hadiah (-Rp 25.000)",
			cost: 25e3,
			apply: (s) => {
				sat(s, 7);
				gain(s, 7e4);
				return "Seru! Kantin laris Rp 70.000.";
			}
		}, {
			label: "Biarkan mereka atur sendiri",
			apply: () => "Mereka lomba sendiri."
		}]
	},
	{
		id: "cerita_skripsi",
		title: "LANGGANAN BUTUH BANTUAN SKRIPSI",
		icon: "book",
		weight: 3,
		cooldown: 12,
		when: (s) => s.regulars.some((r) => r.kind === "mahasiswa"),
		text: (s) => `${regName(s, "mahasiswa")} deadline skripsi besok dan printernya rusak. Dia minta tolong cetak di warnetmu.`,
		options: [{
			label: "Bantu cetakkan gratis (-Rp 15.000)",
			cost: 15e3,
			apply: (s) => {
				rate(s, .04);
				return "Skripsinya selesai! Dia mentraktir satu kelas ke warnetmu.";
			}
		}, {
			label: "Cetak dengan tarif normal (+Rp 20.000)",
			apply: (s) => {
				gain(s, 2e4);
				return "Dia membayar dan berterima kasih.";
			}
		}]
	},
	{
		id: "cerita_ultah",
		title: "LANGGANAN ULANG TAHUN",
		icon: "star",
		weight: 3,
		cooldown: 10,
		when: (s) => s.regulars.some((r) => r.kind === "bocil" || r.kind === "pelajar"),
		text: (s) => `${regName(s, "bocil") || regName(s, "pelajar")} ulang tahun hari ini dan main ditemani teman-temannya.`,
		options: [{
			label: "Kasih kue kecil & es teh (-Rp 35.000)",
			cost: 35e3,
			apply: (s) => {
				sat(s, 8);
				rate(s, .03);
				return "Dia senang sekali dan merekomendasikanmu ke teman sekelas.";
			}
		}, {
			label: "Ucapkan selamat saja",
			apply: () => "Dia tersenyum, cukup senang."
		}]
	},
	{
		id: "cerita_juara",
		title: "LANGGANAN IKUT LOMBA KOTA",
		icon: "trophy",
		weight: 2,
		cooldown: 15,
		when: (s) => s.regulars.some((r) => r.kind === "gamer"),
		text: (s) => `${regName(s, "gamer")} lolos babak kota dan minta dukungan latihan di warnetmu.`,
		options: [{
			label: "Sponsori jam latihan (-Rp 60.000)",
			cost: 6e4,
			apply: (s) => {
				rate(s, .06);
				return "Dia juara! Namanya menyebut warnetmu di podium.";
			}
		}, {
			label: "Doakan saja",
			apply: () => "Dia tetap latihan di warnetmu dengan bayar normal."
		}]
	},
	{
		id: "cerita_teman",
		title: "LANGGANAN BAWA TEMAN",
		icon: "user",
		weight: 3,
		cooldown: 8,
		when: (s) => s.regulars.length >= 2,
		text: (s) => `${s.regulars[0]?.name ?? "Pelanggan"} datang membawa rombongan teman satu kelas.`,
		options: [{
			label: "Beri diskon rombongan (-Rp 40.000)",
			cost: 4e4,
			apply: (s) => {
				s.season = {
					id: "viral",
					until: s.day
				};
				return "Rombongan puas dan menyebar kabar. Besok ramai!";
			}
		}, {
			label: "Tarif normal",
			apply: (s) => {
				gain(s, 5e4);
				return "Rombongan membayar dan main beberapa jam.";
			}
		}]
	},
	{
		id: "cerita_pamit",
		title: "LANGGANAN PAMIT PINDAH",
		icon: "home",
		weight: 1,
		cooldown: 25,
		when: (s) => s.regulars.length >= 3 && s.day >= 15,
		text: (s) => `${s.regulars[s.regulars.length - 1]?.name ?? "Pelanggan"} mau pindah kota. Hari ini hari terakhirnya main.`,
		options: [{
			label: "Kasih kenang-kenangan (-Rp 30.000)",
			cost: 3e4,
			apply: (s) => {
				s.regulars.pop();
				rate(s, .03);
				return "Dia terharu dan berjanji mampir kalau pulang.";
			}
		}, {
			label: "Salam perpisahan saja",
			apply: (s) => {
				s.regulars.pop();
				return "Dia pamit dengan senyum.";
			}
		}]
	}
];
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
// src/warnet/engine/sim.ts
const HOUR_WEIGHT = [
	.45,
	.35,
	.3,
	.25,
	.2,
	.15,
	.1,
	.12,
	.2,
	.25,
	.3,
	.4,
	.55,
	.6,
	.7,
	.95,
	1,
	1,
	1.05,
	1.15,
	1.25,
	1.2,
	1,
	.7
];
const BASE_ARRIVALS = 2.3;
const addXp$1 = (s, n) => {
	s.xp += n;
};
function kindWeights(h, weekend, season) {
	const w = {
		pelajar: .2,
		mahasiswa: .3,
		gamer: .5,
		bocil: .3
	};
	if (!weekend && h >= 13 && h <= 18) w.pelajar = 3;
	else if (weekend && h >= 11 && h <= 20) w.pelajar = 1.6;
	if (h >= 10 && h <= 22) w.mahasiswa = 1.5;
	if (h >= 17 || h <= 3) w.gamer = 2;
	if (h >= 15 && h <= 23) w.bocil = 1.5;
	else if (h <= 4) w.bocil = 1;
	if (season === "libur") {
		w.pelajar *= 2.5;
		w.bocil *= 1.5;
	}
	if (season === "rilis") w.gamer *= 2.2;
	return w;
}
function pickKind(s) {
	const w = kindWeights(s.hour, isWeekend(s.day), s.season?.id);
	const total = Object.values(w).reduce((a, b) => a + b, 0);
	let r = rand(s) * total;
	for (const k of Object.keys(w)) {
		r -= w[k];
		if (r <= 0) return k;
	}
	return "gamer";
}
const SESSION = {
	pelajar: [2, 3],
	mahasiswa: [2, 4],
	gamer: [3, 6],
	bocil: [2, 6]
};
const PATIENCE = {
	pelajar: 2,
	mahasiswa: 2,
	gamer: 3,
	bocil: 2
};
const ORDER_P = {
	pelajar: .2,
	mahasiswa: .3,
	gamer: .38,
	bocil: .42
};
/** Memulai permainan baru: warnet dibuka sore hari dengan beberapa pelanggan sudah di dalam supaya ruangan tidak kosong. */
function startGame(opts = {}) {
	const s = newGame(opts);
	s.hour = 15;
	["pelajar", "mahasiswa"].forEach((kind, i) => {
		const st = s.stations[i];
		if (!st) return;
		const c = {
			id: nid(s, "c"),
			name: pick(s, NAMES[kind]),
			kind,
			game: pickGame(s, kind),
			state: "antre",
			stationId: null,
			pkg: "jam",
			hoursLeft: 0,
			hoursPlayed: 0,
			waited: 0,
			patience: PATIENCE[kind],
			satisfaction: 62,
			rate: 0,
			prepaid: 0,
			orders: 0
		};
		s.customers.push(c);
		seat(s, c, st);
		c.hoursLeft = 2 + i;
	});
	return s;
}
const opOnShift = (op, hour) => op.shift === "pagi" ? hour >= 6 && hour < 18 : hour >= 18 || hour < 6;
const activeOps = (s) => s.ops.filter((o) => opOnShift(o, s.hour) && o.stamina >= 15);
function review(s, c, stars, text) {
	s.reviewCount++;
	const w = Math.max(.02, 1 / (s.reviewCount + 12));
	s.rating = Math.min(5, Math.max(1, s.rating + (stars - s.rating) * w));
	if (stars >= 4) s.reviewStats.puas++;
	else if (stars === 3) s.reviewStats.biasa++;
	else s.reviewStats.komplain++;
	if (text) {
		const r = {
			day: s.day,
			name: c.name,
			stars,
			text
		};
		s.reviews.unshift(r);
		if (s.reviews.length > 30) s.reviews.length = 30;
	}
}
function reviewText(s, c, st, stars) {
	if (!chance(s, .3)) return "";
	if (stars >= 5) return pick(s, [
		"PC lancar jaya buat push rank sampai subuh!",
		"Wi-Fi kenceng, tempatnya bersih. Mantap bang!",
		"Indomie-nya juara, bakal balik lagi.",
		"Kursinya empuk, betah main lama."
	]);
	if (stars === 4) return pick(s, ["Enak sih, tinggal ditambah bilik biar nggak antre.", "Lumayan, harganya masuk akal."]);
	if (stars === 3) return pick(s, ["Biasa aja, nggak ada yang spesial.", "Cukup lah buat nugas."]);
	if (st && st.cleanliness < 45) return "Mejanya lengket bekas kuah mie, tolong dibersihkan bang.";
	if (c.waited >= 2) return "Antrenya kelamaan, nunggu lama banget.";
	return pick(s, [
		"Pesanan telat datang.",
		"PC-nya agak lemot, mohon dicek.",
		"Kemahalan buat kualitas segini."
	]);
}
function starsFor(s, sat) {
	const raw = 1 + 4 * Math.min(100, Math.max(0, sat)) / 100 + .25 + (rand(s) - .5) * .6;
	return Math.min(5, Math.max(1, Math.round(raw)));
}
function bookIncome(s, amount, kind, stationId) {
	if (amount <= 0) return;
	if (stationId) pushFx(s, "coin", `+Rp ${amount.toLocaleString("id-ID")}`, stationId);
	if (kind === "billing") s.wk.billing += amount;
	s.cash += amount;
	s.today[kind] += amount;
	s.stats.totalCuan += amount;
	if (kind === "billing") s.counters.billing += amount;
	addXp$1(s, amount / 1e3);
}
function findFree(s, c) {
	const free = s.stations.filter((x) => x.status === "kosong" && !x.customerId);
	if (!free.length) return void 0;
	const reg = free.filter((x) => !x.vip);
	const vip = free.filter((x) => x.vip);
	const best = (arr) => [...arr].sort((a, b) => b.cleanliness + b.condition - (a.cleanliness + a.condition))[0];
	if (vip.length && (c.kind === "gamer" && chance(s, .6) || !reg.length && chance(s, .35))) return best(vip);
	return best(reg) ?? void 0;
}
function seat(s, c, st) {
	const disc = s.promos.happy && s.hour >= PKG.happy.from && s.hour < PKG.happy.to ? PKG.happy.discount : 0;
	c.state = "main";
	c.stationId = st.id;
	st.customerId = c.id;
	st.status = "dipakai";
	c.rate = Math.round(((st.vip ? s.vipTariff : s.tariff) * (1 - disc) + (st.vip ? 0 : gearBonus(s))) / 100) * 100;
	const [a, b] = SESSION[c.kind];
	c.hoursLeft = randInt(s, a, b);
	const night = s.hour >= PKG.begadang.from || s.hour < PKG.begadang.to;
	if (s.promos.begadang && night && c.kind !== "pelajar" && chance(s, .6)) {
		const left = s.hour >= PKG.begadang.from ? 24 + PKG.begadang.to - s.hour : PKG.begadang.to - s.hour;
		if (left >= 2) {
			c.pkg = "begadang";
			c.hoursLeft = Math.min(8, left);
			c.prepaid = PKG.begadang.price;
		}
	} else if (s.promos.pelajar && c.kind === "pelajar" && chance(s, .6)) {
		c.pkg = "pelajar";
		c.hoursLeft = PKG.pelajar.hours;
		c.prepaid = PKG.pelajar.price;
	}
	if (c.prepaid > 0) {
		bookIncome(s, c.prepaid, "billing");
		if (c.pkg === "begadang") {
			s.counters.begadang++;
			s.stats.begadang++;
		}
	}
}
/** Tujuan kepuasan pelanggan di sebuah bilik (0-100). */
function satisfactionTarget(s, c, st) {
	let t = 58 + comfort(s, st.vip) * .9;
	t += (st.cleanliness - 60) * .25 + (st.condition - 70) * .15;
	if (c.kind === "gamer") t += (s.gear.pc - 1) * 3;
	if (c.kind === "mahasiswa") t += (s.wifi - 1) * 4;
	if (c.kind === "bocil") t += 5;
	if ((GAME_REQ[c.game] ?? 1) > s.gear.pc) t -= 12;
	if (s.season?.id === "rilis" && c.kind === "gamer") t += s.gear.pc >= 2 ? 5 : -8;
	const value = 5e3 * (1 + comfort(s, st.vip) / 60) * (st.vip ? 2.4 : 1);
	const ratio = c.rate / value;
	if (ratio > 1) t -= (ratio - 1) * 25 * (c.kind === "pelajar" ? 1.5 : 1);
	if (activeOps(s).length) t += 3;
	return Math.min(100, Math.max(0, t));
}
function leave(s, c, st, why) {
	let owed = c.prepaid > 0 ? 0 : c.hoursPlayed * c.rate;
	const sat = why === "rusak" ? Math.min(c.satisfaction, 35) : c.satisfaction;
	if (st) {
		st.customerId = null;
		if (st.status === "dipakai") st.status = "kosong";
	}
	s.orders = s.orders.filter((o) => o.customerId !== c.id);
	if (c.state === "main" && owed > 0 && c.kind === "bocil" && !c.tournament) {
		const guard = (hasFacility(s, "cctv") ? .5 : 1) * (activeOps(s).length ? .6 : 1) * (absHour(s) < s.lockUntil ? .2 : 1);
		if (chance(s, .07 * guard)) {
			s.incidents.push({
				id: nid(s, "i"),
				type: "kabur",
				stationId: st?.id ?? "",
				amount: owed,
				age: 0
			});
			owed = 0;
		}
	}
	bookIncome(s, owed, "billing", st?.id);
	if (c.state === "main") {
		s.today.customers++;
		s.counters.served++;
		s.wk.served++;
		s.stats.pelanggan++;
		const reg = c.regular ? s.regulars.find((r) => r.name === c.name) : void 0;
		if (reg) {
			reg.visits++;
			if (sat >= 70) {
				const tip = Math.min(5, reg.visits) * 1e3;
				s.cash += tip;
				s.today.billing += tip;
				s.stats.totalCuan += tip;
				pushFx(s, "tip", `Tip +Rp ${tip.toLocaleString("id-ID")}`, st?.id);
			}
		} else if (why === "selesai" && sat >= 78 && s.regulars.length < 14 && !s.regulars.some((r) => r.name === c.name) && chance(s, .18)) {
			s.regulars.push({
				name: c.name,
				kind: c.kind,
				game: c.game,
				visits: 1
			});
			pushFx(s, "star", `${c.name} jadi langganan!`, st?.id);
		}
		const stars = starsFor(s, sat);
		review(s, c, stars, reviewText(s, c, st, stars));
	}
	s.customers = s.customers.filter((x) => x.id !== c.id);
}
function deliverOrder(s, o) {
	const def = ITEM_BY_ID[o.item];
	if (s.stock[o.item] <= 0) return false;
	s.stock[o.item]--;
	bookIncome(s, def.price, "kantin", o.stationId);
	s.counters.orders++;
	s.wk.orders++;
	if (o.item === "mie") {
		s.counters.mie++;
		s.wk.mie++;
		s.stats.mie++;
	}
	const c = s.customers.find((x) => x.id === o.customerId);
	const st = s.stations.find((x) => x.id === o.stationId);
	if (c) {
		c.satisfaction = Math.min(100, c.satisfaction + 10);
		c.orders++;
	}
	if (st) st.cleanliness = Math.max(0, st.cleanliness - 10);
	s.orders = s.orders.filter((x) => x.id !== o.id);
	return true;
}
function opWork(s) {
	for (const op of s.ops) if (opOnShift(op, s.hour) && op.stamina >= 15) {
		let budget = op.level;
		for (const st of [...s.stations].sort((a, b) => a.cleanliness - b.cleanliness)) {
			if (budget <= 0) break;
			if (st.status !== "dipakai" && st.cleanliness < 70) {
				st.cleanliness = 100;
				s.counters.cleaned++;
				budget--;
				pushFx(s, "clean", "Bersih", st.id);
			}
		}
		if (op.perks.includes("lan")) {
			for (const st of s.stations) if (st.status === "rusak" && s.cash >= 2e4) {
				st.status = "kosong";
				st.condition = 90;
				s.cash -= 2e4;
				s.today.lain -= 2e4;
				pushLog(s, `${op.name} memperbaiki ${stationLabel(s, st)}`);
			}
		}
		op.stamina = Math.max(0, op.stamina - (s.hour >= 18 || s.hour < 6 ? op.perks.includes("begadang") ? 2 : 5 : 3));
	} else if (!opOnShift(op, s.hour)) op.stamina = Math.min(100, op.stamina + 12);
	else op.stamina = Math.min(100, op.stamina + 4);
}
function spawnOrder(s, c, st) {
	if (s.orders.some((o) => o.customerId === c.id)) return;
	const items = availableItems(s);
	if (!items.length) return;
	const w = {
		mie: .45,
		esteh: .3,
		kopi: .15,
		gorengan: .1
	};
	let r = rand(s) * items.reduce((a, i) => a + w[i], 0);
	let item = items[0];
	for (const i of items) {
		r -= w[i];
		if (r <= 0) {
			item = i;
			break;
		}
	}
	s.orders.push({
		id: nid(s, "o"),
		stationId: st.id,
		customerId: c.id,
		item,
		age: 0
	});
}
function processSessions(s) {
	for (const c of [...s.customers]) {
		if (c.state !== "main") continue;
		const st = s.stations.find((x) => x.id === c.stationId);
		if (!st) {
			s.customers = s.customers.filter((x) => x.id !== c.id);
			continue;
		}
		c.hoursPlayed++;
		c.hoursLeft--;
		s.today.occupiedHours++;
		const input = s.gear.input - 1;
		const save = c.kind === "bocil" ? [
			0,
			.5,
			.8
		][input] : [
			0,
			.1,
			.16
		][input];
		st.condition = Math.max(0, st.condition - .9 * (c.kind === "bocil" ? 1.6 : 1) * (1 - save) * (1 - .08 * (s.gear.pc - 1)) * (st.vip ? .6 : 1));
		st.cleanliness = Math.max(0, st.cleanliness - 7 * (c.kind === "bocil" ? 1.4 : 1) * [
			1,
			.9,
			.75
		][s.gear.desk - 1]);
		c.satisfaction += (satisfactionTarget(s, c, st) - c.satisfaction) * .5;
		if (chance(s, ORDER_P[c.kind])) spawnOrder(s, c, st);
		if (chance(s, .012) && !s.incidents.some((i) => i.stationId === st.id)) {
			if (hasFacility(s, "cctv") || activeOps(s).length) s.incidents.push({
				id: nid(s, "i"),
				type: "casing",
				stationId: st.id,
				amount: 12e4,
				age: 0
			});
			else {
				st.condition = Math.max(0, st.condition - 30);
				s.cash = Math.max(0, s.cash - 6e4);
				s.today.lain -= 6e4;
				pushLog(s, `Ada yang membuka casing ${stationLabel(s, st)} (kerugian Rp 60.000)`);
			}
		}
		if (st.condition < 30 && chance(s, .15)) {
			st.status = "rusak";
			leave(s, c, st, "rusak");
			pushLog(s, `${stationLabel(s, st)} rusak!`);
			pushFx(s, "warn", "PC rusak!", st.id);
			continue;
		}
		if (c.hoursLeft <= 0) leave(s, c, st, "selesai");
	}
}
function processOrders(s) {
	const ops = activeOps(s);
	for (const o of [...s.orders]) {
		if (s.autoAntar && ops.length) {
			if (ops.some((x) => x.perks.includes("masak")) || o.age >= 1) {
				deliverOrder(s, o);
				continue;
			}
		}
		o.age++;
		if (o.age >= 3 * Math.max(1, s.speed)) {
			s.orders = s.orders.filter((x) => x.id !== o.id);
			const c = s.customers.find((x) => x.id === o.customerId);
			if (c) c.satisfaction = Math.max(0, c.satisfaction - 18);
			pushLog(s, "Pesanan terlambat, pelanggan kecewa");
		}
	}
}
function processQueue(s) {
	for (const c of s.customers.filter((x) => x.state === "antre")) {
		const st = findFree(s, c);
		if (st) {
			seat(s, c, st);
			continue;
		}
		c.waited++;
		c.patience--;
		if (c.patience <= 0) {
			s.stats.pergi++;
			if (chance(s, .35)) review(s, c, randInt(s, 1, 2), "Antrenya kelamaan, akhirnya pulang.");
			s.customers = s.customers.filter((x) => x.id !== c.id);
		}
	}
}
function pickGame(s, kind) {
	const ok = GAMES.filter((g) => (GAME_REQ[g] ?? 1) <= s.gear.pc);
	return kind === "gamer" && ok.length && chance(s, .75) ? pick(s, ok) : pick(s, GAMES);
}
function arrivals(s) {
	const tournament = s.tournament?.day === s.day && s.hour >= 19 && s.hour <= 22;
	const disc = s.promos.happy && s.hour >= PKG.happy.from && s.hour < PKG.happy.to ? PKG.happy.discount : 0;
	let lambda = BASE_ARRIVALS * HOUR_WEIGHT[s.hour] * (isWeekend(s.day) ? 1.25 : 1) * attractiveness(s) * priceFactor(s, disc);
	if (disc) lambda *= 1.35;
	if (s.promos.begadang && (s.hour >= 22 || s.hour < 6)) lambda *= 1.15;
	lambda *= stationDraw(s);
	const season = s.season?.id;
	if (season === "libur") lambda *= 1.2;
	else if (season === "ujian") lambda *= .75;
	else if (season === "rilis") lambda *= 1.2;
	else if (season === "saingan") lambda *= s.tariff <= 4500 || s.promos.begadang || s.promos.pelajar ? .95 : .85;
	else if (season === "viral") lambda *= 1.5;
	if (absHour(s) < s.lockUntil) lambda *= .7;
	if (tournament) lambda *= .4;
	const cap = s.stations.length + 3;
	for (const r of s.regulars) {
		if (s.customers.length >= cap) break;
		if (s.customers.some((x) => x.name === r.name)) continue;
		if (!chance(s, .03 * HOUR_WEIGHT[s.hour])) continue;
		const c = {
			id: nid(s, "c"),
			name: r.name,
			kind: r.kind,
			game: r.game,
			state: "antre",
			stationId: null,
			pkg: "jam",
			hoursLeft: 0,
			hoursPlayed: 0,
			waited: 0,
			patience: PATIENCE[r.kind] + 1 + (s.decor.includes("sofa") ? 1 : 0),
			satisfaction: 68,
			rate: 0,
			prepaid: 0,
			orders: 0,
			regular: true
		};
		s.customers.push(c);
		const st = findFree(s, c);
		if (st) seat(s, c, st);
	}
	const n = poisson(s, lambda);
	for (let i = 0; i < n; i++) {
		if (s.customers.length >= cap) break;
		const kind = pickKind(s);
		const c = {
			id: nid(s, "c"),
			name: pick(s, NAMES[kind]),
			kind,
			game: pickGame(s, kind),
			state: "antre",
			stationId: null,
			pkg: "jam",
			hoursLeft: 0,
			hoursPlayed: 0,
			waited: 0,
			patience: PATIENCE[kind] + (s.decor.includes("sofa") ? 1 : 0),
			satisfaction: 60,
			rate: 0,
			prepaid: 0,
			orders: 0
		};
		s.customers.push(c);
		const st = findFree(s, c);
		if (st) seat(s, c, st);
	}
}
function incidents(s) {
	for (const i of [...s.incidents]) {
		i.age++;
		if (i.age < 2) continue;
		s.incidents = s.incidents.filter((x) => x.id !== i.id);
		if (i.type === "kabur") pushLog(s, `Bocil kabur tanpa bayar (Rp ${i.amount.toLocaleString("id-ID")})`);
		else {
			const st = s.stations.find((x) => x.id === i.stationId);
			if (st) st.condition = Math.max(0, st.condition - 35);
			s.cash = Math.max(0, s.cash - 1e5);
			s.today.lain -= 1e5;
			pushLog(s, "Komponen PC raib dibongkar orang (Rp 100.000)");
		}
	}
}
function randomEvents(s) {
	if (s.pendingEvent) return;
	if (s.day >= 2 && chance(s, .018)) {
		const ok = EVENTS.filter((e) => e.when(s) && s.day - (s.evLast[e.id] ?? -99) >= e.cooldown);
		const total = ok.reduce((a, e) => a + e.weight, 0);
		if (total > 0) {
			let r = rand(s) * total;
			let chosen = ok[0];
			for (const e of ok) {
				r -= e.weight;
				if (r <= 0) {
					chosen = e;
					break;
				}
			}
			s.evLast[chosen.id] = s.day;
			s.pendingEvent = {
				type: "misc",
				id: chosen.id
			};
			return;
		}
	}
	const pel = s.customers.filter((c) => c.state === "main" && c.kind === "pelajar");
	if (s.day >= 2 && !isWeekend(s.day) && s.hour >= 8 && s.hour <= 13 && pel.length && s.day - s.lastRaziaDay >= 3 && chance(s, .14)) {
		s.lastRaziaDay = s.day;
		s.pendingEvent = {
			type: "razia",
			count: Math.max(1, Math.min(4, pel.length))
		};
		return;
	}
	if (s.day >= 2 && chance(s, .012)) {
		if (hasFacility(s, "genset")) {
			s.cash = Math.max(0, s.cash - 25e3);
			s.today.lain -= 25e3;
			pushLog(s, "Mati lampu! Genset menyala (BBM Rp 25.000)");
		} else s.pendingEvent = { type: "matilampu" };
	}
}
function tournament(s) {
	const t = s.tournament;
	if (!t || t.day !== s.day || s.hour !== 23) return;
	const n = regulars(s).filter((x) => x.status !== "rusak").length;
	const ticket = Math.round(n * 12e4 / 1e4) * 1e4;
	bookIncome(s, ticket, "billing");
	s.rating = Math.min(5, s.rating + .12);
	s.stats.trofi++;
	s.lastTournamentDay = s.day;
	s.tournament = null;
	pushLog(s, `Turnamen ${t.game} selesai! Tiket Rp ${ticket.toLocaleString("id-ID")}, reputasi naik`);
}
function dayEnd(s) {
	const pcLevel = s.gear.pc;
	const listrik = Math.round(s.today.occupiedHours * 600 * (1 + .25 * (pcLevel - 1)) + 15e3 + (hasFacility(s, "ac") ? 12e3 : 0));
	const wifi = WIFI_LEVELS[s.wifi - 1].daily;
	const gaji = s.ops.reduce((a, o) => a + o.wage, 0);
	const passive = [...DECOR, ...SIDE_BUSINESS].reduce((a, d) => a + (s.decor.includes(d.id) ? d.passive ?? 0 : 0), 0);
	if (passive) bookIncome(s, passive, "lain");
	const costs = listrik + wifi + gaji;
	s.cash = Math.max(0, s.cash - costs);
	let cicilan = 0;
	for (const l of s.loans) {
		const pay = Math.min(l.daily, l.remaining, s.cash);
		l.remaining -= pay;
		s.cash -= pay;
		cicilan += pay;
	}
	if (s.loans.some((l) => l.remaining <= 0)) pushLog(s, "Pinjaman lunas!");
	s.loans = s.loans.filter((l) => l.remaining > 0);
	const profit = s.today.billing + s.today.kantin + s.today.lain + passive - costs;
	const report = {
		cicilan,
		day: s.day,
		billing: s.today.billing,
		kantin: s.today.kantin,
		listrik,
		wifi,
		gaji,
		lain: s.today.lain + passive,
		profit,
		customers: s.today.customers
	};
	s.lastReport = report;
	s.reports.unshift(report);
	if (s.reports.length > 14) s.reports.length = 14;
	s.today = {
		billing: 0,
		kantin: 0,
		customers: 0,
		razia: 0,
		lain: 0,
		occupiedHours: 0
	};
	s.counters = {
		served: 0,
		begadang: 0,
		mie: 0,
		cleaned: 0,
		orders: 0,
		billing: 0
	};
	s.day++;
	s.hour = 0;
	s.chestClaimed = false;
	s.missions = genMissions(s);
	s.news = null;
	if (s.season && s.day > s.season.until) {
		if (s.season.id === "viral") s.rating = Math.min(5, s.rating + .05);
		s.season = null;
	}
	if (!s.season && s.day >= 3) {
		for (const def of SEASONS) if (chance(s, def.chance * .22)) {
			const [a, b] = def.days;
			s.season = {
				id: def.id,
				until: s.day + randInt(s, a, b) - 1
			};
			s.news = def.news;
			pushLog(s, def.news);
			break;
		}
	}
	if ((s.day - 1) % 7 === 0 || !s.weekly) genWeekly(s);
	if ((s.day - 1) % 3 === 0 || !s.candidates.length) s.candidates = makeCandidates(s);
	if (s.cash < 1e5) {
		s.cash = 1e5;
		pushLog(s, "Bantuan modal darurat Rp 100.000");
	}
}
/** Memajukan permainan satu jam. */
function advanceHour(s) {
	s.rp.n++;
	opWork(s);
	arrivals(s);
	processQueue(s);
	processSessions(s);
	processOrders(s);
	incidents(s);
	randomEvents(s);
	tournament(s);
	s.hour++;
	if (s.hour >= 24) dayEnd(s);
}
// src/warnet/engine/types.ts
const OK = { ok: true };
const fail = (err) => ({
	ok: false,
	err
});
// src/warnet/engine/commands.ts
const round = (n, to = 5e3) => Math.round(n / to) * to;
const spend = (s, amount) => s.cash < amount ? fail("Uang tidak cukup") : (s.cash -= amount, null);
const addXp = (s, n) => {
	s.xp += n;
};
/** Biaya upgrade perangkat: total untuk semua bilik reguler (basis 4 bilik). */
function gearCost(s, key) {
	const next = GEAR[key].levels[s.gear[key]];
	return next ? round(next.cost * Math.max(1, regulars(s).length / 4)) : null;
}
const expandCost = (s) => round(EXPAND_BASE * 1.35 ** (regulars(s).length - 4), 1e4);
const restockCost = (s, id) => (ITEM_BY_ID[id].max - s.stock[id]) * ITEM_BY_ID[id].cost;
const repairCost = (s) => 4e4 * s.gear.pc;
const serviceCost = () => 15e3;
const CHEST_REWARD = 25e4;
const LOAN_RATE = 1.2;
const LOAN_OPTIONS = [
	{
		amount: 1e6,
		minDay: 2,
		minRating: 0,
		name: "KUR Mikro"
	},
	{
		amount: 3e6,
		minDay: 7,
		minRating: 3.5,
		name: "Kredit Usaha"
	},
	{
		amount: 8e6,
		minDay: 15,
		minRating: 4.2,
		name: "Kredit Ekspansi"
	}
];
const CLEAN_COST = 3e3;
const OP_UPGRADE_COST = (lv) => 3e5 * lv;
/** Menjalankan perintah dan merekamnya (bila berhasil) untuk verifikasi ulang. */
function applyCommand(s, c) {
	const r = execute(s, c);
	if (r.ok) s.rp.entries.push([s.rp.n, c]);
	return r;
}
const GRANT_STEPS = [
	1e5,
	2e5,
	3e5,
	4e5,
	5e5,
	6e5,
	7e5
];
function execute(s, c) {
	switch (c.type) {
		case "take_loan": {
			const opt = LOAN_OPTIONS.find((o) => o.amount === c.amount);
			if (!opt) return fail("Pilihan pinjaman tidak ada");
			if (s.loans.length >= 2) return fail("Maksimal 2 pinjaman aktif");
			if (s.day < opt.minDay) return fail(`Pinjaman ini tersedia mulai Hari ${opt.minDay}`);
			if (!ratingOk(s, opt.minRating)) return fail(`Butuh reputasi ${opt.minRating} ★`);
			s.cash += opt.amount;
			s.loans.push({
				id: nid(s, "ln"),
				principal: opt.amount,
				remaining: Math.round(opt.amount * LOAN_RATE),
				daily: Math.ceil(opt.amount * LOAN_RATE / 30 / 1e3) * 1e3,
				day: s.day
			});
			return OK;
		}
		case "repay_loan": {
			const l = s.loans.find((x) => x.id === c.id);
			if (!l) return fail("Pinjaman tidak ada");
			const e = spend(s, l.remaining);
			if (e) return e;
			s.loans = s.loans.filter((x) => x !== l);
			return OK;
		}
		case "grant":
			if (!GRANT_STEPS.includes(c.amount)) return fail("Nilai hadiah tidak valid");
			s.cash += c.amount;
			return OK;
		case "deliver": {
			const o = s.orders.find((x) => x.id === c.orderId);
			if (!o) return fail("Pesanan sudah tidak ada");
			return deliverOrder(s, o) ? OK : fail("Stok habis, restok dulu di Kantin");
		}
		case "clean": {
			const st = s.stations.find((x) => x.id === c.stationId);
			if (!st) return fail("Bilik tidak ada");
			if (st.cleanliness >= 100) return fail("Sudah bersih");
			if (st.cleanliness < 60) s.counters.cleaned++;
			st.cleanliness = 100;
			pushFx(s, "clean", "Bersih", st.id);
			return OK;
		}
		case "clean_all": {
			if (absHour(s) < s.cleanCd) return fail("Tim kebersihan masih bekerja, tunggu sebentar");
			const dirty = s.stations.filter((x) => x.cleanliness < 85 && x.status !== "rusak").sort((a, b) => a.cleanliness - b.cleanliness).slice(0, 3);
			if (!dirty.length) return fail("Semua bilik sudah bersih");
			const cost = dirty.length * CLEAN_COST;
			const e = spend(s, cost);
			if (e) return e;
			for (const st of dirty) {
				if (st.cleanliness < 60) s.counters.cleaned++;
				st.cleanliness = 100;
				pushFx(s, "clean", "Bersih", st.id);
			}
			s.cleanCd = absHour(s) + 1;
			return OK;
		}
		case "repair": {
			const st = s.stations.find((x) => x.id === c.stationId);
			if (!st || st.status !== "rusak") return fail("Bilik tidak rusak");
			const e = spend(s, repairCost(s));
			if (e) return e;
			st.status = "kosong";
			st.condition = 90;
			pushFx(s, "fix", "Diperbaiki", st.id);
			return OK;
		}
		case "service": {
			const st = s.stations.find((x) => x.id === c.stationId);
			if (!st || st.status === "rusak") return fail("Perbaiki dulu bilik yang rusak");
			if (st.condition >= 95) return fail("Kondisi PC masih prima");
			const e = spend(s, serviceCost());
			if (e) return e;
			st.condition = Math.min(100, st.condition + 40);
			return OK;
		}
		case "end_session": {
			const st = s.stations.find((x) => x.id === c.stationId);
			const cu = st && s.customers.find((x) => x.id === st.customerId);
			if (!st || !cu) return fail("Bilik kosong");
			cu.hoursLeft = 0;
			return OK;
		}
		case "extend": {
			const st = s.stations.find((x) => x.id === c.stationId);
			const cu = st && s.customers.find((x) => x.id === st.customerId);
			if (!cu) return fail("Bilik kosong");
			cu.hoursLeft += 1;
			cu.satisfaction = Math.min(100, cu.satisfaction + 2);
			return OK;
		}
		case "set_tariff":
			s.tariff = Math.min(TARIFF_MAX, Math.max(TARIFF_MIN, round(c.value, 500)));
			return OK;
		case "set_vip_tariff":
			s.vipTariff = Math.min(3e4, Math.max(8e3, round(c.value, 500)));
			return OK;
		case "toggle_promo":
			s.promos[c.promo] = !s.promos[c.promo];
			return OK;
		case "upgrade": {
			const cost = gearCost(s, c.key);
			if (cost === null) return fail("Sudah level tertinggi");
			const need = GEAR[c.key].levels[s.gear[c.key]].ratingReq;
			if (need && !ratingOk(s, need)) return fail(`Butuh reputasi ${need} ★`);
			const e = spend(s, cost);
			if (e) return e;
			s.gear[c.key]++;
			return OK;
		}
		case "upgrade_wifi": {
			const next = WIFI_LEVELS[s.wifi];
			if (!next) return fail("Sudah level tertinggi");
			const e = spend(s, next.cost);
			if (e) return e;
			s.wifi++;
			return OK;
		}
		case "buy_facility": {
			const f = FACILITIES.find((x) => x.id === c.id);
			if (!f) return fail("Fasilitas tidak dikenal");
			if (hasFacility(s, f.id)) return fail("Sudah dimiliki");
			if (!ratingOk(s, f.ratingReq)) return fail(`Butuh reputasi ${f.ratingReq} ★`);
			const e = spend(s, f.cost);
			if (e) return e;
			s.facilities.push(f.id);
			return OK;
		}
		case "buy_decor": {
			const d = [...DECOR, ...SIDE_BUSINESS].find((x) => x.id === c.id);
			if (!d) return fail("Dekorasi tidak dikenal");
			if (s.decor.includes(d.id)) return fail("Sudah dimiliki");
			const e = spend(s, d.cost);
			if (e) return e;
			s.decor.push(d.id);
			return OK;
		}
		case "expand": {
			if (regulars(s).length >= 16) return fail("Ruangan sudah penuh");
			const e = spend(s, expandCost(s));
			if (e) return e;
			s.stations.push(newStation(s, false));
			return OK;
		}
		case "build_floor2": {
			if (s.floor2) return fail("Lantai 2 sudah ada");
			if (!ratingOk(s, 4.8)) return fail(`Butuh reputasi ${FLOOR2_RATING.toFixed(1)} ★`);
			const e = spend(s, FLOOR2_COST);
			if (e) return e;
			s.floor2 = true;
			s.stations.push(newStation(s, true), newStation(s, true));
			return OK;
		}
		case "buy_vip": {
			if (!s.floor2) return fail("Bangun Lantai 2 dulu");
			const n = vips(s).length;
			if (n >= 4) return fail("Semua bilik VIP sudah dibuka");
			if (!ratingOk(s, VIP_RATING[n])) return fail(`Butuh reputasi ${VIP_RATING[n].toFixed(1)} ★`);
			const e = spend(s, VIP_COSTS[n]);
			if (e) return e;
			s.stations.push(newStation(s, true));
			return OK;
		}
		case "restock": {
			const cost = restockCost(s, c.item);
			if (cost <= 0) return fail("Stok sudah penuh");
			const e = spend(s, cost);
			if (e) return e;
			s.stock[c.item] = ITEM_BY_ID[c.item].max;
			return OK;
		}
		case "restock_all": {
			let total = 0;
			for (const i of ITEMS) if (level(s) >= i.unlockLevel) total += restockCost(s, i.id);
			if (total <= 0) return fail("Semua stok sudah penuh");
			const e = spend(s, total);
			if (e) return e;
			for (const i of ITEMS) if (level(s) >= i.unlockLevel) s.stock[i.id] = i.max;
			return OK;
		}
		case "auto_antar":
			s.autoAntar = c.on;
			return OK;
		case "hire": {
			if (s.ops.length >= 3) return fail("Slot OP penuh");
			const cand = s.candidates.find((x) => x.id === c.candidateId);
			if (!cand) return fail("Kandidat sudah tidak ada");
			const hire = OP_CANDIDATES.find((x) => x.name === cand.name)?.hire ?? 3e5;
			const e = spend(s, hire);
			if (e) return e;
			s.ops.push({
				...cand,
				shift: s.ops.some((o) => o.shift === "pagi") ? "malam" : "pagi"
			});
			s.candidates = s.candidates.filter((x) => x.id !== cand.id);
			return OK;
		}
		case "fire":
			if (!s.ops.some((o) => o.id === c.opId)) return fail("OP tidak ada");
			s.ops = s.ops.filter((o) => o.id !== c.opId);
			return OK;
		case "upgrade_op": {
			const op = s.ops.find((o) => o.id === c.opId);
			if (!op) return fail("OP tidak ada");
			if (op.level >= 3) return fail("Sudah level tertinggi");
			const e = spend(s, OP_UPGRADE_COST(op.level));
			if (e) return e;
			op.level++;
			op.wage = Math.round(op.wage * 1.2 / 1e3) * 1e3;
			return OK;
		}
		case "set_shift": {
			const op = s.ops.find((o) => o.id === c.opId);
			if (!op) return fail("OP tidak ada");
			op.shift = c.shift;
			return OK;
		}
		case "claim_mission": {
			const m = s.missions.find((x) => x.id === c.id);
			if (!m || m.claimed) return fail("Misi tidak tersedia");
			if (missionProgress(s, m.kind) < m.target) return fail("Misi belum selesai");
			m.claimed = true;
			s.cash += m.reward;
			addXp(s, 20);
			return OK;
		}
		case "claim_weekly": {
			const w = s.weekly;
			if (!w || w.claimed) return fail("Misi mingguan tidak tersedia");
			if (weeklyProgress(s) < w.target) return fail("Misi mingguan belum selesai");
			w.claimed = true;
			s.cash += w.reward;
			addXp(s, 60);
			return OK;
		}
		case "claim_title": {
			const t = TITLES.find((x) => x.id === c.id);
			if (!t || s.titles.includes(t.id)) return fail("Gelar tidak tersedia");
			const v = titleView(s);
			if (!t.needs.every((n) => n.ok(v))) return fail("Syarat gelar belum terpenuhi");
			s.titles.push(t.id);
			s.cash += t.reward;
			addXp(s, 100);
			return OK;
		}
		case "set_speed":
			s.speed = Math.max(1, Math.min(8, c.value));
			return OK;
		case "claim_chest":
			if (s.chestClaimed) return fail("Peti sudah diklaim");
			if (!s.missions.every((m) => m.claimed)) return fail("Selesaikan semua misi dulu");
			s.chestClaimed = true;
			s.cash += CHEST_REWARD;
			addXp(s, 30);
			return OK;
		case "claim_achievement": {
			const a = ACHIEVEMENTS.find((x) => x.id === c.id);
			if (!a || s.achievements.includes(a.id)) return fail("Pencapaian tidak tersedia");
			if (achievementProgress(s, a.id) < 1) return fail("Belum tercapai");
			s.achievements.push(a.id);
			s.cash += a.reward;
			addXp(s, 50);
			return OK;
		}
		case "resolve_event": {
			const ev = s.pendingEvent;
			if (!ev) return fail("Tidak ada kejadian");
			if (ev.type === "misc") {
				const def = EVENT_BY_ID[ev.id];
				const opt = def?.options[Number(c.choice.replace("o", ""))];
				if (!def || !opt) return fail("Pilihan tidak valid");
				if (opt.cost) {
					const e = spend(s, opt.cost);
					if (e) return e;
					s.today.lain -= opt.cost;
				}
				pushLog(s, `${def.title.charAt(0) + def.title.slice(1).toLowerCase()}: ${opt.apply(s)}`);
			} else if (ev.type === "razia") {
				if (c.choice === "sembunyi") {
					if (chance(s, .7)) {
						s.stats.raziaLolos++;
						pushLog(s, "Lolos razia lewat pintu belakang!");
					} else {
						s.cash = Math.max(0, s.cash - 15e4);
						s.rating = Math.max(1, s.rating - .1);
						pushLog(s, "Ketahuan! Denda Rp 150.000");
					}
				} else if (c.choice === "denda") {
					s.cash = Math.max(0, s.cash - 15e4);
					pushLog(s, "Bayar denda Rp 150.000");
				} else return fail("Pilihan tidak valid");
			} else if (c.choice === "genset") {
				const e = spend(s, 75e3);
				if (e) return e;
				pushLog(s, "Genset menyala, semua aman");
			} else if (c.choice === "tunggu") {
				s.rating = Math.max(1, s.rating - .3);
				for (const cu of s.customers) cu.satisfaction = Math.max(0, cu.satisfaction - 15);
				pushLog(s, "Menunggu PLN nyala, reputasi turun");
			} else return fail("Pilihan tidak valid");
			s.pendingEvent = null;
			return OK;
		}
		case "catch": {
			const i = s.incidents.find((x) => x.id === c.incidentId && x.type === "kabur");
			if (!i) return fail("Kejadian sudah lewat");
			s.incidents = s.incidents.filter((x) => x !== i);
			s.cash += i.amount;
			s.today.billing += i.amount;
			s.stats.totalCuan += i.amount;
			pushLog(s, `Bocil tertangkap, bayar Rp ${i.amount.toLocaleString("id-ID")}`);
			return OK;
		}
		case "scold": {
			const i = s.incidents.find((x) => x.id === c.incidentId && x.type === "casing");
			if (!i) return fail("Kejadian sudah lewat");
			s.incidents = s.incidents.filter((x) => x !== i);
			pushLog(s, "Orang usil ditegur lewat speaker");
			return OK;
		}
		case "lock_door":
			if (!hasFacility(s, "cctv")) return fail("Butuh CCTV");
			s.lockUntil = absHour(s) + 4;
			return OK;
		case "alarm":
			if (!s.incidents.filter((i) => i.type === "casing").length) return fail("Tidak ada yang mencurigakan");
			s.incidents = s.incidents.filter((i) => i.type !== "casing");
			for (const cu of s.customers) cu.satisfaction = Math.max(0, cu.satisfaction - 5);
			return OK;
		case "start_tournament": {
			if (!GAMES.includes(c.game)) return fail("Game tidak dikenal");
			if (!tournamentAvailable(s)) return fail("Turnamen belum tersedia");
			if (regulars(s).filter((x) => x.status !== "rusak").length < 6) return fail("Butuh minimal 6 bilik siap pakai");
			const e = spend(s, 3e5);
			if (e) return e;
			s.tournament = {
				day: s.day,
				game: c.game
			};
			return OK;
		}
		case "rename": {
			const n = c.name.trim();
			if (n.length < 3 || n.length > 28) return fail("Nama 3–28 huruf");
			s.name = n;
			return OK;
		}
	}
}
function tournamentAvailable(s) {
	return !s.tournament && s.day >= 3 && s.day - s.lastTournamentDay >= 7 && s.hour < 18;
}
function missionProgress(s, kind) {
	const c = s.counters;
	return {
		serve: c.served,
		begadang: c.begadang,
		mie: c.mie,
		cleaned: c.cleaned,
		orders: c.orders,
		billing: c.billing
	}[kind] ?? 0;
}
function weeklyProgress(s) {
	const w = s.weekly;
	if (!w) return 0;
	return {
		served: s.wk.served,
		billing: s.wk.billing,
		mie: s.wk.mie,
		orders: s.wk.orders
	}[w.kind] ?? 0;
}
function titleView(s) {
	return {
		stations: s.stations.length,
		rating: s.rating,
		ops: s.ops.length,
		cuan: s.stats.totalCuan,
		trofi: s.stats.trofi,
		floor2: s.floor2
	};
}
function achievementProgress(s, id) {
	const a = ACHIEVEMENTS.find((x) => x.id === id);
	if (!a) return 0;
	return Math.min(1, a.check({
		...s.stats,
		rating: s.rating,
		stations: s.stations.length
	}));
}
// src/warnet/engine/replay.ts
const MAX_BONUS = 3e6;
const MAX_HOURS = 9600;
const MAX_ENTRIES = 6e4;
/** Mengambil rekaman dari state; null bila tidak bisa diverifikasi. */
function replayOf(s) {
	if (s.rp.broken || !s.rp.seed) return null;
	return {
		seed: s.rp.seed,
		juragan: s.juragan,
		name: s.name,
		bonus: s.rp.bonus,
		hours: s.rp.n,
		entries: s.rp.entries
	};
}
/** Memutar ulang permainan dari awal. Mengembalikan state akhir atau alasan gagal. */
function runReplay(log) {
	if (!log || typeof log.seed !== "string" || !log.seed) return {
		ok: false,
		reason: "rekaman tidak valid"
	};
	if (!Number.isInteger(log.hours) || log.hours < 0 || log.hours > 9600) return {
		ok: false,
		reason: "durasi tidak wajar"
	};
	if (!Array.isArray(log.entries) || log.entries.length > 6e4) return {
		ok: false,
		reason: "terlalu banyak aksi"
	};
	if (!Number.isFinite(log.bonus) || log.bonus < 0 || log.bonus > 3e6) return {
		ok: false,
		reason: "bonus tidak wajar"
	};
	const s = startGame({
		seed: log.seed,
		juragan: log.juragan,
		name: log.name
	});
	s.cash += log.bonus;
	s.rp.bonus = log.bonus;
	let idx = 0;
	const applyDue = (hour) => {
		while (idx < log.entries.length && log.entries[idx][0] <= hour) {
			const [n, cmd] = log.entries[idx];
			if (n !== hour) return "urutan aksi rusak";
			if (!cmd || typeof cmd.type !== "string") return "aksi tidak valid";
			if (!applyCommand(s, cmd).ok) return `aksi ditolak mesin: ${cmd.type}`;
			idx++;
		}
		return null;
	};
	for (let h = 0; h < log.hours; h++) {
		const bad = applyDue(h);
		if (bad) return {
			ok: false,
			reason: bad
		};
		advanceHour(s);
	}
	const bad = applyDue(log.hours);
	if (bad) return {
		ok: false,
		reason: bad
	};
	if (idx !== log.entries.length) return {
		ok: false,
		reason: "aksi melewati batas waktu"
	};
	return {
		ok: true,
		state: s
	};
}
/** Memverifikasi klaim skor dengan memutar ulang rekaman. Skor = total cuan hasil replay. */
function verifyClaim(log, claim) {
	const r = runReplay(log);
	if (!r.ok) return {
		ok: false,
		reason: r.reason
	};
	const s = r.state;
	const score = Math.round(s.stats.totalCuan);
	if (typeof claim.score === "number" && Math.abs(claim.score - score) > Math.max(1e3, score * .001)) return {
		ok: false,
		reason: "skor tidak cocok dengan rekaman"
	};
	return {
		ok: true,
		score,
		day: s.day,
		stations: s.stations.length,
		rating: Math.round(s.rating * 100) / 100
	};
}
export { MAX_BONUS, MAX_ENTRIES, MAX_HOURS, replayOf, runReplay, verifyClaim };
