// AUTO-GENERATED oleh scripts/build-api.mjs — jangan diedit manual.
// src/engine/calendar.ts
const MS_DAY = 864e5;
function daysInMonth(y, m) {
	return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
const toUtc = (d) => Date.UTC(d.y, d.m - 1, d.d);
function fromUtc(ms) {
	const x = new Date(ms);
	return {
		y: x.getUTCFullYear(),
		m: x.getUTCMonth() + 1,
		d: x.getUTCDate()
	};
}
function addDays(date, n) {
	return fromUtc(toUtc(date) + n * MS_DAY);
}
/** Tambah bulan; hari dipotong ke akhir bulan bila perlu. */
function addMonths(date, n) {
	const idx = date.y * 12 + (date.m - 1) + n;
	const y = Math.floor(idx / 12);
	const m = (idx % 12 + 12) % 12 + 1;
	return {
		y,
		m,
		d: Math.min(date.d, daysInMonth(y, m))
	};
}
/** a - b dalam hari. */
function diffDays(a, b) {
	return Math.round((toUtc(a) - toUtc(b)) / MS_DAY);
}
/** Jumlah bulan penuh dari `from` sampai `to`. */
function monthsBetween(from, to) {
	let n = (to.y - from.y) * 12 + (to.m - from.m);
	if (to.d < from.d) n -= 1;
	return n;
}
/** 0 = Minggu ... 6 = Sabtu. */
function weekday(date) {
	return new Date(toUtc(date)).getUTCDay();
}
function compareDate(a, b) {
	return a.y - b.y || a.m - b.m || a.d - b.d;
}
const sameDay = (a, b) => compareDate(a, b) === 0;
const pad = (n) => String(n).padStart(2, "0");
/** "2026-03" */
function periodOf(date) {
	return `${date.y}-${pad(date.m)}`;
}
function prevPeriod(date) {
	return periodOf(addMonths({
		...date,
		d: 1
	}, -1));
}
// src/data/messageVariants.ts
/** Jumlah varian teks per kunci pesan (`base.1` ... `base.N` di i18n). */
const MESSAGE_VARIANTS = {
	"msg.late": 3,
	"msg.deferred": 2,
	"msg.prospect.ok": 2,
	"msg.prospect.nego": 2,
	"msg.thanks_defer": 2,
	"msg.thanks_relief": 2
};
// src/engine/helpers.ts
const OK = { ok: true };
const fail = (error) => ({
	ok: false,
	error
});
function nextId(state, prefix) {
	return `${prefix}_${state.counters.nextId++}`;
}
function clamp(v, lo, hi) {
	return Math.min(hi, Math.max(lo, v));
}
function allRooms(state) {
	return state.properties.flatMap((p) => p.rooms);
}
function findRoom(state, id) {
	return allRooms(state).find((r) => r.id === id);
}
/** Penghuni yang masih tinggal (termasuk yang sudah pamit tapi belum pindah). */
function livingTenants(state) {
	return Object.values(state.tenants).filter((t) => t.status !== "pindah");
}
function book(state, e) {
	const amount = Math.round(e.amount);
	if (amount === 0) return;
	if (e.capex && e.kind === "expense") state.finance.capex = (state.finance.capex ?? 0) + amount;
	state.finance.ledger.push({
		date: { ...state.clock.date },
		period: e.period ?? periodOf(state.clock.date),
		kind: e.kind,
		category: e.category,
		amount,
		note: e.note
	});
	state.finance.cash += e.kind === "income" ? amount : -amount;
}
/** Pilih kunci varian acak: `base.N`. */
function variantKey(rng, base) {
	const n = MESSAGE_VARIANTS[base];
	return n ? `${base}.${rng.int(1, n)}` : base;
}
/** Batasi kotak masuk: yang dibuang lebih dulu adalah pesan lama yang sudah dibaca; yang belum dibaca dipertahankan. */
function trimInbox(state) {
	while (state.inbox.length > 200) {
		const i = state.inbox.findIndex((m) => m.read);
		state.inbox.splice(i === -1 ? 0 : i, 1);
	}
}
/**
* Tandai terbaca pesan yang urusannya sudah selesai: kejadian sudah dijawab/lewat, calon penghuni sudah diterima,
* ditolak, atau kedaluwarsa, dan tagihan sudah lunas. Tanpa ini penghitung "belum dibaca" membengkak tanpa batas.
*/
function sweepInbox(state) {
	for (const m of state.inbox) {
		if (m.read || !m.ref) continue;
		const { type, id } = m.ref;
		if (type === "event" && !state.events.pending.some((p) => p.id === id)) m.read = true;
		else if (type === "prospect" && !state.prospects.some((p) => p.id === id)) m.read = true;
		else if (type === "invoice" && !state.invoices.some((i) => i.id === id && i.status === "open")) m.read = true;
	}
}
function pushMessage(state, ctx, m) {
	const msg = {
		id: nextId(state, "msg"),
		date: { ...state.clock.date },
		read: false,
		...m
	};
	state.inbox.push(msg);
	trimInbox(state);
	ctx.out.push(msg);
	return msg;
}
function addMemory(t, state, kind, weight) {
	t.memories.push({
		date: { ...state.clock.date },
		kind,
		weight
	});
	if (t.memories.length > 50) t.memories.shift();
}
function playerTitle(state) {
	return state.player.gender === "ibu" ? "Bu" : "Pak";
}
/** Kedekatan dengan Ibu/Bapak Kost (0-100), dihitung dari memori yang pelan-pelan memudar (paruh ~1 tahun). */
function bondOf(t, now) {
	let sum = 0;
	for (const m of t.memories) sum += m.weight * Math.pow(.5, diffDays(now, m.date) / 365);
	return clamp(50 + sum, 0, 100);
}
const isWeekend = (d) => {
	const w = weekday(d);
	return w === 0 || w === 6;
};
/** Tetangga: kamar berurutan di lantai yang sama + kamar di atas/bawahnya. */
function linkNeighbors(rooms) {
	const byFloor = /* @__PURE__ */ new Map();
	for (const r of rooms) byFloor.set(r.floor, [...byFloor.get(r.floor) ?? [], r]);
	for (const [, row] of byFloor) row.sort((a, b) => a.id.localeCompare(b.id, void 0, { numeric: true }));
	for (const r of rooms) {
		const row = byFloor.get(r.floor) ?? [];
		const i = row.indexOf(r);
		const n = /* @__PURE__ */ new Set();
		if (row[i - 1]) n.add(row[i - 1].id);
		if (row[i + 1]) n.add(row[i + 1].id);
		for (const df of [-1, 1]) {
			const other = byFloor.get(r.floor + df)?.[i];
			if (other) n.add(other.id);
		}
		r.neighbors = [...n];
	}
}
// src/engine/rng.ts
/** Ubah string seed jadi angka 32-bit (FNV-1a). */
function hashSeed(seed) {
	let h = 2166136261;
	for (let i = 0; i < seed.length; i++) {
		h ^= seed.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
function createRngState(seed) {
	return { s: hashSeed(seed) | 0 };
}
var Rng = class {
	st;
	constructor(st) {
		this.st = st;
	}
	/** Float [0,1). */
	next() {
		this.st.s = this.st.s + 1831565813 | 0;
		let t = this.st.s;
		t = Math.imul(t ^ t >>> 15, t | 1);
		t ^= t + Math.imul(t ^ t >>> 7, t | 61);
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	}
	/** Integer [min,max] inklusif. */
	int(min, max) {
		return min + Math.floor(this.next() * (max - min + 1));
	}
	float(min, max) {
		return min + this.next() * (max - min);
	}
	chance(p) {
		return this.next() < p;
	}
	pick(items) {
		if (items.length === 0) throw new Error("Rng.pick: array kosong");
		return items[Math.floor(this.next() * items.length)];
	}
	/** Pilih berdasarkan bobot. */
	weighted(items) {
		const total = items.reduce((a, [, w]) => a + w, 0);
		let r = this.next() * total;
		for (const [item, w] of items) {
			r -= w;
			if (r < 0) return item;
		}
		return items[items.length - 1][0];
	}
};
// src/data/people.ts
const REGIONS = [
	{
		id: "jawa",
		weight: 30,
		sorry: "Nyuwun sewu",
		first: {
			L: [
				"Budi",
				"Agus",
				"Slamet",
				"Bagas",
				"Dimas",
				"Joko",
				"Wahyu",
				"Eko",
				"Aji",
				"Rizky"
			],
			P: [
				"Sri",
				"Ayu",
				"Dewi",
				"Wulan",
				"Lestari",
				"Rina",
				"Tutik",
				"Putri",
				"Ratna",
				"Fitri"
			]
		},
		last: [
			"Santoso",
			"Wijaya",
			"Pratama",
			"Utomo",
			"Handayani",
			"Susanto",
			"Kusuma",
			"Wibowo"
		],
		religions: [
			["islam", 88],
			["kristen", 6],
			["katolik", 4],
			["buddha", 2]
		]
	},
	{
		id: "sunda",
		weight: 15,
		sorry: "Punten",
		first: {
			L: [
				"Asep",
				"Dede",
				"Ujang",
				"Rizal",
				"Yayan",
				"Cecep",
				"Deni",
				"Iwan"
			],
			P: [
				"Neng",
				"Euis",
				"Siti",
				"Rina",
				"Imas",
				"Nia",
				"Tini",
				"Lia"
			]
		},
		last: [
			"Suryana",
			"Kusumah",
			"Permana",
			"Nugraha",
			"Hidayat",
			"Sutisna",
			"Gunawan"
		],
		religions: [
			["islam", 96],
			["kristen", 3],
			["katolik", 1]
		]
	},
	{
		id: "batak",
		weight: 8,
		sorry: "Mohon maaf",
		first: {
			L: [
				"Rudi",
				"Tigor",
				"Bonar",
				"Parlin",
				"Henry",
				"Jonathan",
				"Daniel",
				"Marulitua"
			],
			P: [
				"Rosmauli",
				"Sinta",
				"Christine",
				"Mawar",
				"Ruth",
				"Elisabeth",
				"Debora",
				"Lamria"
			]
		},
		last: [
			"Siregar",
			"Nainggolan",
			"Simanjuntak",
			"Hutapea",
			"Sitompul",
			"Panjaitan",
			"Harahap",
			"Tambunan",
			"Lubis"
		],
		religions: [
			["kristen", 65],
			["katolik", 10],
			["islam", 25]
		]
	},
	{
		id: "minang",
		weight: 8,
		sorry: "Maaf",
		first: {
			L: [
				"Rizal",
				"Fauzi",
				"Hendra",
				"Yoga",
				"Zulkifli",
				"Rafi",
				"Irfan",
				"Dafri"
			],
			P: [
				"Nurhayati",
				"Yuni",
				"Rahmi",
				"Elvi",
				"Sari",
				"Mutia",
				"Dewi"
			]
		},
		last: [
			"Chaniago",
			"Piliang",
			"Koto",
			"Tanjung",
			"Sikumbang",
			"Malik"
		],
		religions: [["islam", 99], ["kristen", 1]]
	},
	{
		id: "betawi",
		weight: 10,
		sorry: "Maap",
		first: {
			L: [
				"Rahmat",
				"Fadli",
				"Ridwan",
				"Maman",
				"Zainal",
				"Soleh",
				"Bahrudin",
				"Ilham"
			],
			P: [
				"Nurul",
				"Siti",
				"Aisyah",
				"Maemunah",
				"Yati",
				"Fatimah",
				"Rohana"
			]
		},
		last: [
			"Saipudin",
			"Mulyadi",
			"Hasan",
			"Sanusi",
			"Marzuki"
		],
		religions: [
			["islam", 95],
			["kristen", 3],
			["katolik", 2]
		]
	},
	{
		id: "bugis",
		weight: 6,
		sorry: "Maaf",
		first: {
			L: [
				"Andi Fajar",
				"Muh. Arif",
				"Ilham",
				"Syamsul",
				"Hasanuddin",
				"Rusdi",
				"Ismail"
			],
			P: [
				"Andi Nurul",
				"Besse",
				"Sitti",
				"Hasna",
				"Nurfadilah",
				"Rahmawati"
			]
		},
		last: [
			"Hamid",
			"Basri",
			"Mansur",
			"Latief",
			"Rasyid"
		],
		religions: [["islam", 97], ["kristen", 3]]
	},
	{
		id: "manado",
		weight: 4,
		sorry: "Maaf",
		first: {
			L: [
				"Jefry",
				"Stevan",
				"Rendy",
				"Billy",
				"Kevin",
				"Ronald",
				"Alfred"
			],
			P: [
				"Vanessa",
				"Merry",
				"Grace",
				"Jessica",
				"Fenny",
				"Priskila",
				"Christy"
			]
		},
		last: [
			"Mandagi",
			"Rumbayan",
			"Tumbel",
			"Lumentut",
			"Wowor",
			"Pangemanan",
			"Sumual"
		],
		religions: [
			["kristen", 80],
			["katolik", 8],
			["islam", 12]
		]
	},
	{
		id: "bali",
		weight: 3,
		sorry: "Ampura",
		first: {
			L: [
				"I Wayan",
				"I Made",
				"I Nyoman",
				"I Ketut",
				"I Komang",
				"I Putu",
				"I Gede",
				"I Kadek"
			],
			P: [
				"Ni Wayan",
				"Ni Made",
				"Ni Nyoman",
				"Ni Ketut",
				"Ni Komang",
				"Ni Putu",
				"Ni Luh",
				"Ni Kadek"
			]
		},
		last: [
			"Suartika",
			"Mahendra",
			"Wirawan",
			"Adnyana",
			"Sudarma",
			"Yasa",
			"Antara",
			"Dharma"
		],
		religions: [
			["hindu", 92],
			["islam", 5],
			["buddha", 3]
		]
	},
	{
		id: "papua",
		weight: 3,
		sorry: "Maaf",
		first: {
			L: [
				"Yohanis",
				"Markus",
				"Yance",
				"Dominggus",
				"Otniel",
				"Alberth",
				"Obet"
			],
			P: [
				"Maria",
				"Yuliana",
				"Rosalina",
				"Elisabeth",
				"Agustina",
				"Priskila",
				"Debora"
			]
		},
		last: [
			"Wanimbo",
			"Kogoya",
			"Mote",
			"Tabuni",
			"Wenda",
			"Kambu",
			"Rumbiak"
		],
		religions: [
			["kristen", 60],
			["katolik", 25],
			["islam", 15]
		]
	},
	{
		id: "madura",
		weight: 4,
		sorry: "Ampun",
		first: {
			L: [
				"Hasan",
				"Moh. Ali",
				"Syaiful",
				"Zainal",
				"Imam",
				"Hosnan",
				"Abdul"
			],
			P: [
				"Siti",
				"Nurhasanah",
				"Maimunah",
				"Halimah",
				"Fatimah",
				"Mariyam"
			]
		},
		last: [
			"Hidayat",
			"Rahman",
			"Sulaiman",
			"Fauzi",
			"Anwar",
			"Munir"
		],
		religions: [["islam", 99], ["kristen", 1]]
	}
];
const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
const OCCUPATIONS = [
	{
		id: "mahasiswa",
		weight: 30,
		age: [18, 24],
		income: [15e5, 45e5],
		stayMonths: [8, 48],
		reasons: ["lulus", "pulang_kampung"],
		reliabilityShift: -.1,
		schedules: [["kuliah_pagi", 55], ["kuliah_siang", 45]],
		incomeDelay: [.18, 10]
	},
	{
		id: "karyawan",
		weight: 22,
		age: [22, 38],
		income: [38e5, 14e6],
		stayMonths: [6, 60],
		reasons: ["pindah_kerja", "menikah"],
		reliabilityShift: .1,
		schedules: [["kantor", 85], ["shift_pagi", 15]],
		incomeDelay: [.08, 7]
	},
	{
		id: "pekerja_pabrik",
		weight: 14,
		age: [19, 35],
		income: [32e5, 55e5],
		stayMonths: [4, 36],
		reasons: ["pulang_kampung", "pindah_kerja"],
		reliabilityShift: .05,
		schedules: [["shift_pagi", 55], ["shift_malam", 45]],
		incomeDelay: [.05, 5]
	},
	{
		id: "freelancer",
		weight: 8,
		age: [21, 35],
		income: [25e5, 13e6],
		stayMonths: [4, 36],
		reasons: ["pindah_kerja", "pulang_kampung"],
		reliabilityShift: -.1,
		schedules: [["wfh", 80], ["nokturnal", 20]],
		incomeDelay: [.3, 14]
	},
	{
		id: "ojol",
		weight: 8,
		age: [20, 40],
		income: [28e5, 55e5],
		stayMonths: [3, 30],
		reasons: ["pulang_kampung", "pindah_kerja"],
		reliabilityShift: 0,
		schedules: [["ojol", 100]],
		incomeDelay: [.05, 4]
	},
	{
		id: "guru_honorer",
		weight: 5,
		age: [22, 35],
		income: [2e6, 45e5],
		stayMonths: [6, 48],
		reasons: ["menikah", "pindah_kerja"],
		reliabilityShift: -.05,
		schedules: [["guru", 100]],
		incomeDelay: [.35, 15]
	},
	{
		id: "perawat",
		weight: 6,
		age: [22, 34],
		income: [35e5, 1e7],
		stayMonths: [6, 48],
		reasons: ["pindah_kerja", "menikah"],
		reliabilityShift: .1,
		schedules: [["shift_pagi", 50], ["shift_malam", 50]],
		incomeDelay: [.05, 5]
	}
];
const OCCUPATION_BY_ID = Object.fromEntries(OCCUPATIONS.map((o) => [o.id, o]));
// src/data/calendar.ts
/**
* Hari raya Islam dihitung PERKIRAAN dari Idul Fitri 2026 (20 Maret) dengan tahun hijriah ±354,37 hari.
* Penetapan resmi (sidang isbat) bisa beda ±1–2 hari; cukup untuk kebutuhan simulasi.
*/
const EID_2026 = Date.UTC(2026, 2, 20);
const LUNAR_YEAR = 354.367;
const MS = 864e5;
function toDate(ms) {
	const d = new Date(ms);
	return {
		y: d.getUTCFullYear(),
		m: d.getUTCMonth() + 1,
		d: d.getUTCDate()
	};
}
/** Idul Fitri yang jatuh pada tahun masehi `year` (bisa dua kali dalam satu tahun, bisa nol). */
function idulFitriIn(year) {
	const out = [];
	for (let n = -20; n <= 80; n++) {
		const d = toDate(EID_2026 + Math.round(n * LUNAR_YEAR) * MS);
		if (d.y === year) out.push(d);
	}
	return out;
}
const IMLEK = {
	2026: [2, 17],
	2027: [2, 6],
	2028: [1, 26],
	2029: [2, 13],
	2030: [2, 3],
	2031: [1, 23],
	2032: [2, 11],
	2033: [1, 31],
	2034: [2, 19],
	2035: [2, 8]
};
const near = (date, target, before, after) => {
	const d = diffDays(date, target);
	return d >= -before && d <= after;
};
/** Musim dan peristiwa kalender pada suatu tanggal. */
function seasonsOn(date) {
	const key = date.y * 1e4 + date.m * 100 + date.d;
	const hit = seasonCache.get(key);
	if (hit) return new Set(hit);
	const s = computeSeasons(date);
	if (seasonCache.size > 800) seasonCache.clear();
	seasonCache.set(key, s);
	return new Set(s);
}
const seasonCache = /* @__PURE__ */ new Map();
function computeSeasons(date) {
	const s = /* @__PURE__ */ new Set();
	const { y, m, d } = date;
	if (m >= 11 || m <= 3) s.add("hujan");
	if (m >= 6 && m <= 9) s.add("kemarau");
	if (m === 7 && d >= 10 || m === 8 || m === 9 && d <= 10) s.add("tahun_ajaran");
	if (m === 6 && d <= 25 || m === 12 && d <= 20 || m === 1 && d >= 10 && d <= 25) s.add("ujian");
	if (m === 12 && d >= 20 && d <= 26) s.add("natal");
	if (m === 12 && d >= 26 || m === 1 && d <= 2) s.add("akhir_tahun");
	if (m === 8 && d >= 8 && d <= 18) s.add("agustusan");
	if (m === 3 && d >= 12 && d <= 28) s.add("nyepi");
	const imlek = IMLEK[y];
	if (imlek && near(date, {
		y,
		m: imlek[0],
		d: imlek[1]
	}, 3, 2)) s.add("imlek");
	for (const yr of [
		y - 1,
		y,
		y + 1
	]) for (const eid of idulFitriIn(yr)) {
		if (near(date, addDays(eid, -29), 0, 28)) s.add("ramadan");
		if (near(date, eid, 7, 6)) s.add("lebaran");
		if (near(date, addDays(eid, 68), 1, 1)) s.add("idul_adha");
	}
	return s;
}
const fractionCache = /* @__PURE__ */ new Map();
/** Perkiraan porsi hari dalam setahun saat salah satu musim aktif (rata-rata 2026–2028). */
function seasonFraction(ids) {
	const key = [...ids].sort().join(",");
	const hit = fractionCache.get(key);
	if (hit !== void 0) return hit;
	let on = 0;
	let total = 0;
	for (let d = {
		y: 2026,
		m: 1,
		d: 1
	}; d.y < 2029; d = addDays(d, 1)) {
		const now = seasonsOn(d);
		if (ids.some((i) => now.has(i))) on++;
		total++;
	}
	const f = on / total;
	fractionCache.set(key, f);
	return f;
}
/**
* Pengali bobot kejadian musiman: jendela yang sempit (Lebaran, Natal) dapat dorongan besar
* supaya tidak tenggelam di antara kejadian lain; musim panjang (hujan) hampir tidak didorong.
*/
function seasonWeightMult(ids) {
	const f = seasonFraction(ids);
	return f <= 0 ? 1 : Math.min(14, Math.max(1, .5 / f));
}
/** Pengali kedatangan calon penghuni menurut musim: tahun ajaran baru rebutan, Lebaran sepi. */
function seasonProspectMult(date) {
	return seasonEffects(date).reduce((m, e) => m * e.prospect, 1);
}
/** Pengaruh tiap musim ke kedatangan calon (1 = tak berpengaruh). */
const SEASON_PROSPECT = {
	tahun_ajaran: 2,
	lebaran: .3,
	ramadan: .8,
	akhir_tahun: .7
};
/** Musim yang sedang berlangsung beserta pengaruhnya; yang berpengaruh besar ke calon diurutkan lebih dulu. */
function seasonEffects(date) {
	return [...seasonsOn(date)].map((id) => ({
		id,
		prospect: SEASON_PROSPECT[id] ?? 1
	})).sort((a, b) => Math.abs(Math.log(b.prospect)) - Math.abs(Math.log(a.prospect)));
}
// src/data/economy.ts
/** Konstanta ekonomi (Rupiah). Semua nilai dasar, dikali inflasi saat dipakai. */
const ECONOMY = {
	marketRent: 65e4,
	electricityPerKwh: 1445,
	kwhCommon: 45,
	waterPerM3: 8e3,
	waterBase: 25e3,
	waterCommon: 3,
	wifi: 25e4,
	sampahDanRT: 75e3,
	keamanan: 1e5,
	pbbMonthly: 6e4,
	cleaningServiceRestore: 10,
	cleanRoomCost: 3e4,
	inflationMonthly: .003,
	depositMonths: 1
};
const DIFFICULTY = {
	mudah: {
		startCash: 25e6,
		startTenants: 2,
		prospectMult: 1.25,
		reliabilityShift: .08
	},
	normal: {
		startCash: 15e6,
		startTenants: 2,
		prospectMult: 1,
		reliabilityShift: 0
	},
	sulit: {
		startCash: 8e6,
		startTenants: 1,
		prospectMult: .8,
		reliabilityShift: -.08
	}
};
function inflationFactor(elapsedDays) {
	return Math.pow(1 + ECONOMY.inflationMonthly, elapsedDays / 30);
}
// src/data/staff.ts
const ROLES = [
	{
		id: "kebersihan",
		icon: "🧹",
		wage: 5e5
	},
	{
		id: "tukang",
		icon: "🔧",
		wage: 55e4
	},
	{
		id: "satpam",
		icon: "🛡️",
		wage: 7e5
	},
	{
		id: "pengelola",
		icon: "🗂️",
		wage: 8e5
	}
];
const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
/** Gaji pasar untuk peran dan kecakapan tertentu. */
const marketWage = (role, skill, inflation) => Math.round(ROLE_BY_ID[role].wage * (.8 + .35 * skill) * inflation / 5e4) * 5e4;
function addJournal(state, entry) {
	state.journal.entries.push({
		id: nextId(state, "jrn"),
		date: { ...state.clock.date },
		kind: entry.kind,
		textKey: entry.textKey,
		params: entry.params
	});
	if (state.journal.entries.length > 120) state.journal.entries.splice(0, state.journal.entries.length - 120);
}
const CALL_TUKANG_COST = 25e4;
const MAX_STAFF_SKILL = 1.4;
const TRAIN_BASE_COST = 12e5;
const maxPerRole = (role) => role === "tukang" ? 3 : 1;
const staffCount = (state, role) => state.staff.filter((s) => s.role === role).length;
const staffOf = (state, role) => state.staff.find((s) => s.role === role);
/** Kecakapan karyawan untuk peran tertentu; 0 bila tak ada. Tukang tambahan ikut mempercepat perawatan harian. */
const staffSkill = (state, role) => {
	const list = state.staff.filter((s) => s.role === role);
	if (list.length === 0) return 0;
	if (list.length === 1) return list[0].skill;
	return list.map((s) => s.skill).sort((a, b) => b - a).reduce((sum, sk, idx) => sum + sk * Math.pow(.75, idx), 0);
};
const hasStaff = (state, role) => !!staffOf(state, role);
const wageNow = (state, role, skill) => marketWage(role, skill, inflationFactor(state.clock.elapsedDays));
const monthlyPayroll = (state) => state.staff.reduce((a, s) => a + s.wage, 0);
/** Kepuasan penghuni dari karyawan yang responsif dan keamanan malam. */
const staffSatisfaction = (state) => 2 * staffSkill(state, "satpam") + 1.8 * staffSkill(state, "pengelola");
function newCandidate(state, ctx, role) {
	const region = ctx.rng.weighted(REGIONS.map((r) => [r, r.weight]));
	const gender = ctx.rng.chance(role === "satpam" ? .1 : .5) ? "P" : "L";
	const first = ctx.rng.pick(region.first[gender]);
	const last = ctx.rng.chance(.6) ? ` ${ctx.rng.pick(region.last)}` : "";
	const skill = Math.round(ctx.rng.float(.6, 1.4) * 100) / 100;
	return {
		id: nextId(state, "cnd"),
		name: `${first}${last}`,
		role,
		skill,
		wage: wageNow(state, role, skill)
	};
}
/** Segarkan calon karyawan: selalu ada pilihan untuk peran yang masih punya slot kosong (tukang maks. 3). */
function refreshCandidates(state, ctx) {
	const open = ROLES.map((r) => r.id).filter((r) => staffCount(state, r) < maxPerRole(r));
	state.staffCandidates = [];
	for (const role of open) {
		const n = role === "tukang" ? 2 : ctx.rng.int(1, 2);
		for (let i = 0; i < n; i++) state.staffCandidates.push(newCandidate(state, ctx, role));
	}
}
const staffSystem = {
	id: "staff",
	onDay(state) {
		const cleaner = staffSkill(state, "kebersihan");
		const fixer = staffSkill(state, "tukang");
		if (cleaner === 0 && fixer === 0) return;
		for (const r of allRooms(state)) {
			if (cleaner > 0) r.cleanliness = clamp(r.cleanliness + 1.3 * cleaner, 0, 100);
			if (fixer > 0 && r.condition < 85) r.condition = clamp(r.condition + .12 * fixer, 0, 100);
		}
	},
	onMonthStart(state, ctx) {
		const bu = playerTitle(state);
		const date = state.clock.date;
		let lebaranJustPassed = false;
		if (!isThrSeason(date)) {
			for (let d = 1; d <= 31; d++) if (seasonsOn(addDays(date, -d)).has("lebaran")) {
				lebaranJustPassed = true;
				break;
			}
		}
		for (const s of [...state.staff]) {
			const market = wageNow(state, s.role, s.skill);
			const ratio = s.wage / market;
			let loyalty = s.loyalty + (ratio - .95) * 40;
			if (state.finance.cash < 0) loyalty -= 10;
			if (lebaranJustPassed && state.clock.elapsedDays - s.hiredDay >= 60 && (s.lastThrYear ?? 0) !== date.y && (s.lastThrYear ?? 0) !== -date.y) {
				loyalty -= 8;
				s.lastThrYear = -date.y;
				pushMessage(state, ctx, {
					from: s.name,
					kind: "info",
					textKey: "msg.thr_missed",
					params: {
						name: s.name,
						bu
					}
				});
			}
			s.loyalty = clamp(loyalty, 0, 100);
			if (s.loyalty < 25 && ctx.rng.chance(.5)) {
				state.staff = state.staff.filter((x) => x.id !== s.id);
				pushMessage(state, ctx, {
					from: s.name,
					kind: "info",
					textKey: "msg.staff_quit",
					params: {
						name: s.name,
						role: `role.${s.role}`,
						bu
					}
				});
			}
		}
		refreshCandidates(state, ctx);
	}
};
function hireStaff(state, candidateId) {
	const i = state.staffCandidates.findIndex((c) => c.id === candidateId);
	const c = state.staffCandidates[i];
	if (!c) return fail("err.no_candidate");
	if (staffCount(state, c.role) >= maxPerRole(c.role)) return fail("err.role_filled");
	state.staffCandidates.splice(i, 1);
	state.staff.push({
		id: nextId(state, "stf"),
		name: c.name,
		role: c.role,
		skill: c.skill,
		wage: c.wage,
		hiredDay: state.clock.elapsedDays,
		loyalty: 70,
		lastTrainedDay: -999,
		lastThrYear: 0
	});
	if (staffCount(state, c.role) >= maxPerRole(c.role)) state.staffCandidates = state.staffCandidates.filter((x) => x.role !== c.role);
	return OK;
}
function callTukangCost(state) {
	return state.staffCandidates.some((c) => c.role === "tukang") ? Math.round(CALL_TUKANG_COST * inflationFactor(state.clock.elapsedDays) / 5e4) * 5e4 : 0;
}
/** Panggil calon tukang baru kapan saja (gratis bila daftar calon tukang kosong, atau biaya biro kecil untuk segarkan pilihan). */
function callTukang(state, ctx) {
	if (staffCount(state, "tukang") >= 3) return fail("err.role_filled");
	const cost = callTukangCost(state);
	if (cost > 0) {
		if (state.finance.cash < cost) return fail("err.no_cash");
		book(state, {
			kind: "expense",
			category: "pemasaran",
			amount: cost,
			note: "cari_tukang"
		});
	}
	state.staffCandidates = state.staffCandidates.filter((x) => x.role !== "tukang");
	state.staffCandidates.push(newCandidate(state, ctx, "tukang"), newCandidate(state, ctx, "tukang"));
	return OK;
}
function fireStaff(state, staffId) {
	if (!state.staff.some((s) => s.id === staffId)) return fail("err.no_staff");
	state.staff = state.staff.filter((s) => s.id !== staffId);
	return OK;
}
/** Naikkan gaji 10%: karyawan lebih setia. */
function raiseWage(state, staffId) {
	const s = state.staff.find((x) => x.id === staffId);
	if (!s) return fail("err.no_staff");
	s.wage = Math.round(s.wage * 1.1 / 5e4) * 5e4;
	s.loyalty = clamp(s.loyalty + 12, 0, 100);
	return OK;
}
function trainStaffCost(state) {
	return Math.round(TRAIN_BASE_COST * inflationFactor(state.clock.elapsedDays) / 5e4) * 5e4;
}
function trainCooldownLeft(state, s) {
	return Math.max(0, 30 - (state.clock.elapsedDays - (s.lastTrainedDay ?? -999)));
}
/** Pelatihan berbayar: menaikkan kecakapan (+0,15) dan kesetiaan (+8). */
function trainStaff(state, staffId) {
	const s = state.staff.find((x) => x.id === staffId);
	if (!s) return fail("err.no_staff");
	if (s.skill >= 1.4) return fail("err.maxed");
	if (trainCooldownLeft(state, s) > 0) return fail("err.train_cooldown");
	const cost = trainStaffCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "pelatihan",
		amount: cost,
		note: s.name
	});
	s.skill = Math.min(MAX_STAFF_SKILL, Math.round((s.skill + .15) * 100) / 100);
	s.loyalty = clamp(s.loyalty + 8, 0, 100);
	s.lastTrainedDay = state.clock.elapsedDays;
	return OK;
}
const isThrSeason = (date) => {
	const ss = seasonsOn(date);
	return ss.has("ramadan") || ss.has("lebaran");
};
function staffThrAmount(state, s) {
	return state.clock.elapsedDays - s.hiredDay >= 180 ? s.wage : Math.round(s.wage * .5 / 5e4) * 5e4;
}
function unpaidThrStaff(state) {
	const yr = state.clock.date.y;
	return state.staff.filter((s) => (s.lastThrYear ?? 0) !== yr);
}
function thrTotal(state) {
	return unpaidThrStaff(state).reduce((a, s) => a + staffThrAmount(state, s), 0);
}
/** Bagikan THR Lebaran ke semua karyawan yang belum menerima tahun ini. */
function payThr(state) {
	if (!isThrSeason(state.clock.date)) return fail("err.thr_not_season");
	const targets = unpaidThrStaff(state);
	if (targets.length === 0) return fail("err.thr_done");
	const total = thrTotal(state);
	if (state.finance.cash < total) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "thr",
		amount: total,
		note: `thr_${state.clock.date.y}`
	});
	for (const s of targets) {
		s.lastThrYear = state.clock.date.y;
		s.loyalty = clamp(s.loyalty + 18, 0, 100);
	}
	addJournal(state, {
		kind: "keuangan",
		textKey: "journal.pay_thr",
		params: {
			count: targets.length,
			total
		}
	});
	return OK;
}
// src/online/liveEvent.ts
const NEUTRAL = {
	active: false,
	title: "",
	rentMult: 1,
	xpMult: 1,
	buildDiscountPct: 0,
	expiresAt: null
};
let current = { ...NEUTRAL };
function getLiveEvent() {
	if (current.active && current.expiresAt && Date.parse(current.expiresAt) <= Date.now()) current = { ...NEUTRAL };
	return current;
}
/** Diskon biaya bangun/beli kamar & lantai saat Event LiveOps aktif (0% jika tidak ada event). */
function applyBuildDiscount(cost) {
	const ev = getLiveEvent();
	if (!ev.active || ev.buildDiscountPct <= 0) return cost;
	return Math.max(1e5, Math.round(cost * (100 - ev.buildDiscountPct) / 100 / 5e4) * 5e4);
}
// src/systems/billing.ts
const remaining = (i) => i.amount - i.paid;
function payDelayDays(ctx, r, chase = 0) {
	const days = r >= .7 ? 0 : r >= .5 ? ctx.rng.chance(.55) ? 0 : ctx.rng.int(1, 3) : r >= .3 ? ctx.rng.int(1, 6) : ctx.rng.int(3, 10);
	return Math.round(days * (1 - .4 * chase));
}
function payInvoice(state, inv, t) {
	const amt = remaining(inv);
	t.cash -= amt;
	inv.paid = inv.amount;
	inv.status = "paid";
	if (compareDate(state.clock.date, inv.due) <= 0) t.record.onTime += 1;
	else t.record.late += 1;
	const ev = getLiveEvent();
	book(state, {
		kind: "income",
		category: "sewa",
		amount: ev.active && ev.rentMult > 1 ? Math.round(amt * ev.rentMult) : amt,
		note: t.name
	});
}
/** Penghuni melunasi semua tagihan yang sudah jatuh tempo (mis. setelah mendapat kiriman). Mengembalikan jumlah yang masuk. */
function settleOverdue(state, tenantId) {
	const t = state.tenants[tenantId];
	if (!t || t.status === "pindah") return 0;
	let total = 0;
	for (const inv of state.invoices) {
		if (inv.tenantId !== tenantId || inv.status !== "open" || compareDate(inv.due, state.clock.date) > 0) continue;
		const amt = remaining(inv);
		t.cash = Math.max(t.cash, amt);
		payInvoice(state, inv, t);
		total += amt;
	}
	return total;
}
const billingSystem = {
	id: "billing",
	onDay(state, ctx) {
		const date = state.clock.date;
		const period = periodOf(date);
		const dim = daysInMonth(date.y, date.m);
		for (const t of livingTenants(state)) {
			if (date.d !== Math.min(t.dueDay, dim)) continue;
			if (sameDay(t.moveIn, date)) continue;
			if (t.leaveOn && compareDate(t.leaveOn, date) <= 0) continue;
			if (!t.roomId) continue;
			if (state.invoices.some((i) => i.tenantId === t.id && i.period === period)) continue;
			state.invoices.push({
				id: nextId(state, "inv"),
				tenantId: t.id,
				roomId: t.roomId,
				period,
				amount: t.rent,
				paid: 0,
				due: { ...date },
				payOn: addDays(date, payDelayDays(ctx, t.payReliability, staffSkill(state, "pengelola"))),
				status: "open",
				notified: false
			});
		}
		for (const inv of state.invoices) {
			if (inv.status !== "open") continue;
			const t = state.tenants[inv.tenantId];
			if (!t || t.status === "pindah") continue;
			if (compareDate(date, inv.payOn) >= 0 && t.cash >= remaining(inv)) payInvoice(state, inv, t);
		}
		for (const inv of state.invoices) {
			if (inv.status !== "open" || inv.notified || diffDays(date, inv.due) < 3) continue;
			const t = state.tenants[inv.tenantId];
			if (!t || t.status === "pindah") continue;
			inv.notified = true;
			if (!ctx.rng.chance(.7)) continue;
			pushMessage(state, ctx, {
				from: t.name,
				kind: "bill",
				textKey: variantKey(ctx.rng, "msg.late"),
				params: {
					name: t.name,
					bu: playerTitle(state),
					sorry: REGION_BY_ID[t.region].sorry,
					amount: remaining(inv)
				},
				ref: {
					type: "invoice",
					id: inv.id
				}
			});
		}
	},
	onMonthStart(state) {
		state.invoices = state.invoices.filter((i) => i.status === "open" || diffDays(state.clock.date, i.due) <= 60);
	}
};
function getOpen(state, id) {
	const inv = state.invoices.find((i) => i.id === id);
	if (!inv || inv.status !== "open") return null;
	const t = state.tenants[inv.tenantId];
	return t ? {
		inv,
		t
	} : null;
}
/** Tagih langsung. Kalau penghuni belum punya uang, dia minta waktu. */
function collectInvoice(state, ctx, id) {
	const g = getOpen(state, id);
	if (!g) return fail("err.invoice_gone");
	const { inv, t } = g;
	if (t.cash >= remaining(inv)) {
		payInvoice(state, inv, t);
		return OK;
	}
	if (compareDate(inv.payOn, state.clock.date) > 0) return fail("err.already_promised");
	const days = ctx.rng.int(3, 8);
	inv.payOn = addDays(state.clock.date, days);
	t.satisfaction = clamp(t.satisfaction - 3, 0, 100);
	addMemory(t, state, "ditagih_saat_bokek", -1);
	pushMessage(state, ctx, {
		from: t.name,
		kind: "tenant",
		textKey: variantKey(ctx.rng, "msg.deferred"),
		params: {
			name: t.name,
			bu: playerTitle(state),
			sorry: REGION_BY_ID[t.region].sorry,
			days
		},
		ref: {
			type: "invoice",
			id: inv.id
		}
	});
	return OK;
}
function deferInvoice(state, ctx, id, days) {
	const g = getOpen(state, id);
	if (!g) return fail("err.invoice_gone");
	const { inv, t } = g;
	if ((inv.deferrals ?? 0) >= 2) return fail("err.defer_limit");
	inv.deferrals = (inv.deferrals ?? 0) + 1;
	inv.due = addDays(inv.due, days);
	inv.payOn = addDays(compareDate(inv.payOn, state.clock.date) > 0 ? inv.payOn : state.clock.date, days);
	inv.notified = false;
	t.satisfaction = clamp(t.satisfaction + 2, 0, 100);
	addMemory(t, state, "ditunda", 2);
	pushMessage(state, ctx, {
		from: t.name,
		kind: "tenant",
		textKey: variantKey(ctx.rng, "msg.thanks_defer"),
		params: {
			name: t.name,
			bu: playerTitle(state),
			days
		}
	});
	return OK;
}
function reliefInvoice(state, ctx, id, pct) {
	const g = getOpen(state, id);
	if (!g) return fail("err.invoice_gone");
	const { inv, t } = g;
	if (inv.paid > 0) return fail("err.invoice_partial");
	if (inv.relieved) return fail("err.already_relieved");
	inv.relieved = true;
	inv.amount = Math.round(inv.amount * (1 - pct));
	t.satisfaction = clamp(t.satisfaction + 8, 0, 100);
	addMemory(t, state, "keringanan", 5);
	pushMessage(state, ctx, {
		from: t.name,
		kind: "tenant",
		textKey: variantKey(ctx.rng, "msg.thanks_relief"),
		params: {
			name: t.name,
			bu: playerTitle(state)
		}
	});
	return OK;
}
/** Minigame negosiasi tagih sewa alot dengan 4 pendekatan strategis */
function negotiateInvoice(state, ctx, id, approach) {
	const g = getOpen(state, id);
	if (!g) return fail("err.invoice_gone");
	const { inv, t } = g;
	if (inv.lastNegotiationDay !== void 0 && state.clock.elapsedDays - inv.lastNegotiationDay < 3) return fail("err.negotiate_cooldown");
	inv.lastNegotiationDay = state.clock.elapsedDays;
	if (approach === "coffee") {
		t.satisfaction = clamp(t.satisfaction + 8, 0, 100);
		addMemory(t, state, "diajak_ngopi_saat_bokek", 3);
		const half = Math.round(remaining(inv) / 2);
		if (t.cash >= half && half > 0) {
			t.cash -= half;
			inv.paid += half;
			inv.payOn = addDays(state.clock.date, 4);
			book(state, {
				kind: "income",
				category: "sewa",
				amount: half,
				note: `${t.name} (Cicil 50%)`
			});
		} else inv.payOn = addDays(state.clock.date, 5);
		return OK;
	}
	if (approach === "strict") {
		t.payReliability = Math.min(1, t.payReliability + .15);
		if (t.cash >= remaining(inv)) payInvoice(state, inv, t);
		else {
			inv.due = addDays(state.clock.date, 3);
			inv.payOn = addDays(state.clock.date, 3);
			t.satisfaction = clamp(t.satisfaction - 3, 0, 100);
		}
		return OK;
	}
	if (approach === "gembok") {
		if (t.cash >= remaining(inv)) {
			payInvoice(state, inv, t);
			t.satisfaction = clamp(t.satisfaction - 10, 0, 100);
			addMemory(t, state, "diancam_gembok_bayar", -2);
		} else {
			t.satisfaction = clamp(t.satisfaction - 18, 0, 100);
			t.stress = clamp((t.stress ?? 0) + 20, 0, 100);
			addMemory(t, state, "diancam_gembok", -5);
			inv.payOn = addDays(state.clock.date, 2);
		}
		return OK;
	}
	if (approach === "barter") {
		const discount = Math.min(remaining(inv), 1e5);
		inv.amount = Math.max(0, inv.amount - discount);
		t.satisfaction = clamp(t.satisfaction + 10, 0, 100);
		state.reputation = clamp(state.reputation + 2, 0, 100);
		addMemory(t, state, "barter_kerjaan", 4);
		for (const prop of state.properties) for (const r of prop.rooms) r.cleanliness = clamp(r.cleanliness + 35, 0, 100);
		if (t.cash >= remaining(inv) && remaining(inv) > 0) payInvoice(state, inv, t);
		else inv.payOn = addDays(state.clock.date, 4);
		return OK;
	}
	return OK;
}
const UPGRADE_BY_ID = Object.fromEntries([
	{
		id: "kipas",
		icon: "🌀",
		cost: 15e4,
		days: 0,
		kind: "facility",
		facility: "kipas"
	},
	{
		id: "ac",
		icon: "❄️",
		cost: 32e5,
		days: 0,
		kind: "facility",
		facility: "ac"
	},
	{
		id: "meja",
		icon: "🪑",
		cost: 35e4,
		days: 0,
		kind: "facility",
		facility: "meja"
	},
	{
		id: "lemari",
		icon: "🚪",
		cost: 6e5,
		days: 0,
		kind: "facility",
		facility: "lemari"
	},
	{
		id: "jendela",
		icon: "🪟",
		cost: 7e5,
		days: 0,
		kind: "facility",
		facility: "jendela"
	},
	{
		id: "ventilasi",
		icon: "💨",
		cost: 25e4,
		days: 0,
		kind: "facility",
		facility: "ventilasi"
	},
	{
		id: "water_heater",
		icon: "🚿",
		cost: 14e5,
		days: 0,
		kind: "facility",
		facility: "water_heater",
		requires: (r) => r.bathroom === "dalam"
	},
	{
		id: "led",
		icon: "💡",
		cost: 12e4,
		days: 0,
		kind: "facility",
		facility: "led"
	},
	{
		id: "keran_hemat",
		icon: "🚰",
		cost: 4e5,
		days: 0,
		kind: "facility",
		facility: "keran_hemat"
	},
	{
		id: "kamar_mandi_dalam",
		icon: "🛁",
		cost: 75e5,
		days: 0,
		kind: "bathroom",
		requires: (r) => r.bathroom === "luar"
	},
	{
		id: "cat_ulang",
		icon: "🎨",
		cost: 6e5,
		days: 0,
		kind: "paint"
	}
].map((u) => [u.id, u]));
/** Nilai fasilitas untuk kepuasan penghuni. */
const FACILITY_VALUE = {
	ac: 6,
	kipas: 2,
	kasur: 3,
	lemari: 2,
	meja: 2,
	jendela: 2,
	ventilasi: 1,
	water_heater: 3,
	led: 1,
	keran_hemat: 0
};
/** Kenaikan harga wajar karena fasilitas (dipakai menilai apakah sewa sepadan & menaikkan sewa otomatis saat upgrade). */
const FACILITY_PREMIUM = {
	ac: .26,
	water_heater: .15,
	jendela: .06,
	meja: .02,
	lemari: .025,
	kipas: .015,
	ventilasi: .02,
	led: .015,
	keran_hemat: .015
};
const facilityPremium = (facilities) => facilities.reduce((a, f) => a + (FACILITY_PREMIUM[f] ?? 0), 0);
/** Pengali pemakaian listrik dan air dari fasilitas hemat. */
const kwhFactor = (r) => r.facilities.includes("led") ? .88 : 1;
const waterFactor = (r) => r.facilities.includes("keran_hemat") ? .75 : 1;
// src/data/common.ts
/** Biaya naik ke level 2 dan 3 sebagai kelipatan biaya bangun. */
const COMMON_LEVEL_COST = [
	0,
	1,
	.9,
	1.6
];
const has$1 = (t, h) => t.habits.includes(h);
const COMMON = [
	{
		id: "dapur_bersama",
		icon: "🍳",
		cost: 45e5,
		upkeep: 6e4,
		kwh: 20,
		water: 2,
		appeal: 2,
		sat: (t) => has$1(t, "masak_di_kamar") || t.traits.includes("hemat") ? 2.5 : .5
	},
	{
		id: "mesin_cuci",
		icon: "🧺",
		cost: 32e5,
		upkeep: 3e4,
		kwh: 25,
		water: 0,
		waterPerTenant: .6,
		appeal: 2,
		sat: (t) => t.occupation === "karyawan" || t.occupation === "perawat" || t.occupation === "pekerja_pabrik" ? 2.5 : 1.5
	},
	{
		id: "cctv",
		icon: "📹",
		cost: 25e5,
		upkeep: 2e4,
		kwh: 10,
		water: 0,
		appeal: 1,
		security: .6,
		sat: (t) => 1 + (t.gender === "P" || t.schedule === "shift_malam" ? 1 : 0)
	},
	{
		id: "wifi_cepat",
		icon: "📶",
		cost: 18e5,
		upkeep: 15e4,
		kwh: 0,
		water: 0,
		appeal: 1,
		prospect: 1.08,
		sat: (t) => has$1(t, "kerja_online") || t.occupation === "freelancer" || t.occupation === "mahasiswa" ? 3 : 1
	},
	{
		id: "parkir",
		icon: "🛵",
		cost: 5e6,
		upkeep: 0,
		kwh: 0,
		water: 0,
		appeal: 2,
		prospect: 1.06,
		sat: (t) => t.occupation === "ojol" ? 3 : t.occupation === "karyawan" ? 1.5 : .5
	},
	{
		id: "jemuran",
		icon: "👕",
		cost: 12e5,
		upkeep: 0,
		kwh: 0,
		water: 0,
		appeal: 1,
		sat: (_t, rainy) => rainy ? .5 : 1.5
	},
	{
		id: "taman",
		icon: "🌿",
		cost: 15e5,
		upkeep: 4e4,
		kwh: 0,
		water: 1,
		appeal: 2,
		prospect: 1.04,
		sat: () => 1.5
	},
	{
		id: "ruang_tamu",
		icon: "🛋️",
		cost: 28e5,
		upkeep: 0,
		kwh: 8,
		water: 0,
		appeal: 1,
		minLevel: 4,
		sat: (t) => t.traits.includes("ramah") ? 3 : 1.5
	},
	{
		id: "gym",
		icon: "🏋️",
		cost: 42e5,
		upkeep: 5e4,
		kwh: 15,
		water: 0,
		appeal: 1,
		minLevel: 5,
		sat: (t) => t.occupation === "mahasiswa" || t.occupation === "freelancer" ? 2.5 : 1.5
	},
	{
		id: "mushola",
		icon: "🕌",
		cost: 56e5,
		upkeep: 5e4,
		kwh: 6,
		water: 1,
		appeal: 2,
		minLevel: 6,
		sat: (t) => t.traits.includes("religius") ? 3.5 : 1
	},
	{
		id: "lift",
		icon: "🛗",
		cost: 12e6,
		upkeep: 5e5,
		kwh: 60,
		water: 0,
		appeal: 3,
		prospect: 1.05,
		minLevel: 8,
		needsFloors: 2,
		sat: (_t, _r, floor = 1) => floor >= 2 ? 3 : 1
	},
	{
		id: "rooftop",
		icon: "🌇",
		cost: 7e6,
		upkeep: 1e5,
		kwh: 10,
		water: 0,
		appeal: 2,
		prospect: 1.03,
		minLevel: 10,
		needsFloors: 2,
		sat: (_t, rainy) => rainy ? 1 : 2.5
	}
];
const COMMON_BY_ID = Object.fromEntries(COMMON.map((c) => [c.id, c]));
// src/data/progress.ts
/** XP minimum untuk mencapai tiap level (indeks 0 = level 1). */
const LEVEL_XP = [
	0,
	60,
	150,
	280,
	450,
	680,
	950,
	1300,
	1700,
	2200,
	2800,
	3500,
	4300,
	5200,
	6200
];
const MAX_LEVEL = LEVEL_XP.length;
const levelOf$1 = (xp) => {
	let lv = 1;
	for (let i = 0; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) lv = i + 1;
	return lv;
};
/** Fitur yang terkunci sampai level tertentu. */
const GATES = {
	hias: 2,
	warung: 3,
	ekspansi: 1,
	investasi: 5,
	kawasan: 7,
	cabang: 8
};
/** XP per tindakan pemain yang berhasil. */
const COMMAND_XP = {
	accept_prospect: 4,
	screen_prospect: 1,
	start_campaign: 3,
	buy_upgrade: 6,
	build_common: 10,
	host_gathering: 3,
	hire_staff: 5,
	raise_rent: 1,
	warn_tenant: 1,
	buy_lot: 8,
	build_on_lot: 15,
	upgrade_lot: 12,
	open_branch: 30,
	upgrade_branch: 12,
	build_warung: 12,
	upgrade_warung: 8,
	buy_decor: 4,
	set_facade: 2,
	set_sign: 2,
	upgrade_building: 25,
	set_room_theme: 2,
	add_room: 14,
	add_floor: 25,
	unlock_district: 40,
	acquire_landmark: 60,
	refill_supply: 1,
	train_staff: 5,
	pay_thr: 8
};
/** Apakah fitur sudah terbuka untuk XP tertentu. */
const gateOpen = (xp, feature) => levelOf$1(xp) >= GATES[feature];
const DECOR_BY_ID = Object.fromEntries([
	{
		id: "poster_aturan",
		icon: "📜",
		cost: 15e4,
		appeal: 0,
		sat: 0
	},
	{
		id: "pot_tanaman",
		icon: "🪴",
		cost: 35e4,
		appeal: 1,
		sat: .7
	},
	{
		id: "lampu_taman",
		icon: "🏮",
		cost: 9e5,
		appeal: 1,
		sat: .3,
		security: .9
	},
	{
		id: "mural",
		icon: "🎨",
		cost: 15e5,
		appeal: 1.5,
		sat: .5
	},
	{
		id: "air_mancur_sultan",
		icon: "⛲",
		cost: 0,
		appeal: 4.5,
		sat: 1.4,
		prospect: 1.07,
		exclusive: true
	},
	{
		id: "patung_juragan",
		icon: "🗽",
		cost: 0,
		appeal: 5.5,
		sat: 1.5,
		prospect: 1.1,
		exclusive: true
	},
	{
		id: "kucing_oren",
		icon: "🐈",
		cost: 0,
		appeal: 4,
		sat: 1.5,
		prospect: 1.06,
		exclusive: true
	},
	{
		id: "kolam_koi",
		icon: "🐟",
		cost: 0,
		appeal: 4.5,
		sat: 1.6,
		prospect: 1.07,
		exclusive: true
	},
	{
		id: "vespa_klasik",
		icon: "🛵",
		cost: 0,
		appeal: 3.5,
		sat: 1,
		prospect: 1.05,
		exclusive: true
	},
	{
		id: "mobil_sport",
		icon: "🏎️",
		cost: 0,
		appeal: 6,
		sat: 1.2,
		prospect: 1.1,
		exclusive: true
	},
	{
		id: "rooftop_taman",
		icon: "🌿",
		cost: 0,
		appeal: 5,
		sat: 1.8,
		prospect: 1.08,
		exclusive: true
	},
	{
		id: "helipad_sultan",
		icon: "🚁",
		cost: 0,
		appeal: 7,
		sat: 1.5,
		prospect: 1.12,
		exclusive: true
	},
	{
		id: "lampu_gantung",
		icon: "✨",
		cost: 0,
		appeal: 3.5,
		sat: 1.5,
		prospect: 1.06,
		security: .9,
		exclusive: true
	}
].map((d) => [d.id, d]));
const FACADE_BY_ID = Object.fromEntries([
	{
		id: "mint",
		wall: "#b9e6da",
		dark: "#1f7a70"
	},
	{
		id: "krem",
		wall: "#f0e2c0",
		dark: "#8a6a3a"
	},
	{
		id: "biru",
		wall: "#bcd7ee",
		dark: "#2f5f8f"
	},
	{
		id: "bata",
		wall: "#e3b4a0",
		dark: "#8a4a38"
	},
	{
		id: "kuning",
		wall: "#f4e08a",
		dark: "#9a7a1a"
	},
	{
		id: "sage",
		wall: "#c1d0b5",
		dark: "#526e48"
	},
	{
		id: "monokrom",
		wall: "#d6d9dc",
		dark: "#495057"
	},
	{
		id: "terracotta",
		wall: "#d48c68",
		dark: "#6e3b23"
	},
	{
		id: "lavender",
		wall: "#dcd3e8",
		dark: "#5e4b78"
	},
	{
		id: "garis_biru",
		wall: "#e4eef7",
		dark: "#2f5f8f",
		pattern: "garis"
	},
	{
		id: "bata_ekspos",
		wall: "#c9805f",
		dark: "#6e3b23",
		pattern: "bata"
	},
	{
		id: "kayu_hangat",
		wall: "#d9b88f",
		dark: "#6b4a2b",
		pattern: "kayu"
	},
	{
		id: "marmer",
		wall: "#f5f2eb",
		dark: "#b8964c",
		exclusive: true
	},
	{
		id: "cyber",
		wall: "#243447",
		dark: "#06b6d4",
		exclusive: true
	},
	{
		id: "sultan",
		wall: "#f5df9c",
		dark: "#a16207",
		pattern: "garis",
		exclusive: true
	}
].map((f) => [f.id, f]));
const SIGN_BY_ID = Object.fromEntries([
	{
		id: "klasik",
		bg: "#fff6d6",
		border: "#8a5a3c",
		title: "#3b9585",
		sub: "#e8794f"
	},
	{
		id: "modern",
		bg: "#1f3a40",
		border: "#0f1f24",
		title: "#ffffff",
		sub: "#f4c95d"
	},
	{
		id: "kayu",
		bg: "#c89a6a",
		border: "#5a3a24",
		title: "#3a2410",
		sub: "#fff1d0"
	},
	{
		id: "neon",
		bg: "#111827",
		border: "#06b6d4",
		title: "#22d3ee",
		sub: "#f472b6",
		glow: "rgba(6,182,212,0.45)"
	},
	{
		id: "akrilik",
		bg: "#f8fafc",
		border: "#0284c7",
		title: "#0369a1",
		sub: "#0891b2"
	},
	{
		id: "emas_elite",
		bg: "#1c1917",
		border: "#eab308",
		title: "#fef08a",
		sub: "#ca8a04",
		glow: "rgba(234,179,8,0.4)"
	},
	{
		id: "neon_sultan",
		bg: "#090d16",
		border: "#facc15",
		title: "#fde047",
		sub: "#38bdf8",
		glow: "rgba(250,204,21,0.65)",
		exclusive: true
	},
	{
		id: "marmer_emas",
		bg: "#fdfbf5",
		border: "#ca8a04",
		title: "#854d0e",
		sub: "#a16207",
		glow: "rgba(202,138,4,0.35)",
		exclusive: true
	}
].map((s) => [s.id, s]));
const FACADE_COST = 7e5;
const SIGN_COST = 3e5;
const RENAME_KOST_COST = 5e4;
const DEFAULT_DECOR = {
	owned: [],
	facade: "mint",
	sign: "klasik"
};
const BUILDING_TIERS = [
	{
		id: "sederhana",
		cost: 0,
		level: 1,
		appeal: 0,
		prospect: 1,
		sat: 0
	},
	{
		id: "nyaman",
		cost: 18e6,
		level: 5,
		appeal: 1,
		prospect: 1.05,
		sat: .8
	},
	{
		id: "premium",
		cost: 45e6,
		level: 9,
		appeal: 2.5,
		prospect: 1.12,
		sat: 1.6
	}
];
const ROOM_THEME_BY_ID = Object.fromEntries([
	{
		id: "polos",
		wall: "#fbf7ee",
		accent: "#8ab6a9",
		likes: ["rapi", "pendiam"]
	},
	{
		id: "hangat",
		wall: "#f8e4cd",
		accent: "#e8794f",
		likes: ["ramah", "boros"]
	},
	{
		id: "laut",
		wall: "#e3eff8",
		accent: "#4d8eb8",
		likes: ["pendiam", "hemat"]
	},
	{
		id: "hijau",
		wall: "#e5f1df",
		accent: "#5aa469",
		likes: ["religius", "rapi"]
	},
	{
		id: "ungu",
		wall: "#ece4f4",
		accent: "#8e6bbf",
		likes: ["nokturnal", "ramah"]
	},
	{
		id: "japandi",
		wall: "#f2eadc",
		accent: "#9c6644",
		likes: [
			"rapi",
			"pendiam",
			"hemat",
			"religius"
		],
		exclusive: true
	},
	{
		id: "suite_hotel",
		wall: "#e6ecf5",
		accent: "#c59b27",
		likes: [
			"ramah",
			"boros",
			"rapi",
			"nokturnal"
		],
		exclusive: true
	},
	{
		id: "gaming_rgb",
		wall: "#201b3a",
		accent: "#a855f7",
		likes: [
			"nokturnal",
			"boros",
			"ramah",
			"pendiam"
		],
		exclusive: true
	},
	{
		id: "villa_bali",
		wall: "#f5ead6",
		accent: "#2d8a68",
		likes: [
			"ramah",
			"rapi",
			"hemat",
			"religius"
		],
		exclusive: true
	},
	{
		id: "loft_industrial",
		wall: "#dedad2",
		accent: "#b45309",
		likes: [
			"rapi",
			"pendiam",
			"nokturnal",
			"boros"
		],
		exclusive: true
	}
].map((t) => [t.id, t]));
const ROOM_THEME_COST = 18e4;
const tierOf = (n) => BUILDING_TIERS[Math.max(0, Math.min(BUILDING_TIERS.length - 1, n ?? 0))];
// src/systems/market.ts
/** Kenaikan harga wajar dari fasilitas bersama yang sudah dibangun. */
const COMMON_RENT_PREMIUM = {
	wifi_cepat: .03,
	dapur_bersama: .04,
	mesin_cuci: .03,
	parkir: .04,
	cctv: .02,
	taman: .02,
	jemuran: .01,
	lift: .12,
	rooftop: .08,
	ruang_tamu: .02,
	gym: .08,
	mushola: .01
};
/** Pengali efek menurut level fasilitas (level 1 = 1, tiap level +50%). */
const levelMult = (level) => 1 + .5 * (Math.max(1, level) - 1);
const commonLevelOf = (state, id) => {
	const prop = state.properties[0];
	return prop?.common.includes(id) ? Math.max(1, prop.commonLevel?.[id] ?? 1) : 0;
};
/** Kenaikan harga wajar dari tingkat bangunan (Sederhana, Nyaman, Premium). */
const TIER_RENT_PREMIUM = [
	0,
	.04,
	.2
];
/** Total kenaikan harga wajar semua kamar karena kualitas bangunan dan fasilitas bersama. */
function buildingRentPremium(state) {
	const prop = state.properties[0];
	if (!prop) return 0;
	return (prop.common ?? []).reduce((a, id) => a + (COMMON_RENT_PREMIUM[id] ?? 0) * levelMult(prop.commonLevel?.[id] ?? 1), 0) + (TIER_RENT_PREMIUM[Math.max(0, Math.min(TIER_RENT_PREMIUM.length - 1, prop.tier ?? 0))] ?? 0);
}
// src/systems/rooms.ts
const roomsSystem = {
	id: "rooms",
	onDay(state) {
		for (const p of state.properties) for (const r of p.rooms) {
			r.cleanliness = clamp(r.cleanliness - (r.tenantId ? .4 : .1), 0, 100);
			r.condition = clamp(r.condition - .055, 0, 100);
		}
	},
	onMonthStart(state) {
		if (hasStaff(state, "kebersihan")) return;
		for (const p of state.properties) for (const r of p.rooms) r.cleanliness = clamp(r.cleanliness + ECONOMY.cleaningServiceRestore, 0, 100);
	}
};
const MIN_ROOM_RENT = 2e5;
const MAX_ROOM_RENT = 4e6;
function setRent(state, roomId, rent) {
	const room = findRoom(state, roomId);
	if (!room) return fail("err.no_room");
	const next = clamp(Math.round(rent / 1e4) * 1e4, MIN_ROOM_RENT, MAX_ROOM_RENT);
	if (next === room.rent) return fail("err.no_change");
	room.rent = next;
	return OK;
}
const money$4 = (state, base) => Math.round(base * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
/** Biaya membersihkan satu kamar (ikut inflasi). Dipakai engine dan UI supaya selalu sama. */
const cleanCost = (state) => money$4(state, ECONOMY.cleanRoomCost);
/** Biaya memperbaiki satu kamar: lebih murah bila ada tukang (maks. diskon 75%, tak pernah negatif walau 3 tukang). */
const repairCost = (state) => money$4(state, REPAIR_BASE * Math.max(.25, 1 - .3 * staffSkill(state, "tukang")));
const REPAIR_BASE = 15e4;
/** Kunci galat bila kamar tak perlu/tak bisa dibersihkan, atau null bila boleh. */
function cleanBlocker(room) {
	if (room.renovation) return "err.room_renovating";
	if (room.cleanliness >= 90) return "err.already_clean";
	return null;
}
function repairBlocker(room) {
	if (room.renovation) return "err.room_renovating";
	if (room.condition >= 90) return "err.already_good";
	return null;
}
function cleanRoom(state, roomId) {
	const room = findRoom(state, roomId);
	if (!room) return fail("err.no_room");
	const blocked = cleanBlocker(room);
	if (blocked) return fail(blocked);
	const cost = cleanCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "kebersihan",
		amount: cost,
		note: room.name
	});
	room.cleanliness = Math.max(room.cleanliness, 95);
	return OK;
}
/** Perbaiki kamar. Menepati janji perbaikan bila ada. */
function repairRoom(state, roomId) {
	const room = findRoom(state, roomId);
	if (!room) return fail("err.no_room");
	const blocked = repairBlocker(room);
	if (blocked) return fail(blocked);
	const cost = repairCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "perbaikan",
		amount: cost,
		note: room.name
	});
	room.condition = clamp(room.condition + 25, 0, 100);
	state.events.promises = state.events.promises.filter((p) => p.roomId !== roomId);
	return OK;
}
// src/systems/reprice.ts
/** Harga otomatis naik setelah upgrade (bawaan: aktif). */
const autoRentOn = (state) => state.autoRent !== false;
const BATH_MULT = 1.3;
const roundRent = (n) => Math.round(n / 1e4) * 1e4;
/** Pengali harga wajar sebuah kamar bila peningkatan dipasang (1 = tak berpengaruh). */
function upgradeFactor(room, up, buildingPremium = 0) {
	if (up.kind === "bathroom") return room.bathroom === "luar" ? BATH_MULT : 1;
	if (up.kind === "paint") return room.painted ? 1 : 1.03;
	if (up.kind === "facility" && up.facility && !room.facilities.includes(up.facility)) {
		const before = facilityPremium(room.facilities);
		return (1 + facilityPremium([...room.facilities, up.facility]) + buildingPremium) / (1 + before + buildingPremium);
	}
	return 1;
}
/**
* Menaikkan harga pasang kamar sebesar `factor` secara otomatis saat fasilitas/gedung di-upgrade
* (dibatasi maksimal `MAX_ROOM_RENT` = Rp 4.000.000), sekaligus menyesuaikan tarif sewa penghuni aktif
* secara proporsional dalam batas kemampuan gajinya.
*/
function repriceRoom(state, room, factor) {
	if (!autoRentOn(state) || factor <= 1.0005) return null;
	const from = room.rent;
	const to = Math.min(MAX_ROOM_RENT, roundRent(from * factor));
	if (to <= from) return null;
	room.rent = to;
	const t = room.tenantId ? state.tenants[room.tenantId] : void 0;
	if (t && t.status === "tinggal") {
		const next = Math.min(MAX_ROOM_RENT, roundRent(t.rent * factor));
		const limit = roundRent(t.budget * inflationFactor(state.clock.elapsedDays) * 1.25);
		const incomeCap = roundRent(t.monthlyIncome * .5);
		const capped = Math.min(MAX_ROOM_RENT, to, limit, incomeCap);
		if (next > t.rent && capped > t.rent) {
			t.rent = Math.min(next, capped);
			t.rentNotice = null;
		}
	}
	return {
		from,
		to
	};
}
function repriceAll(state, factor) {
	let n = 0;
	for (const r of allRooms(state)) if (repriceRoom(state, r, factor)) n++;
	if (n > 0) addJournal(state, {
		kind: "keuangan",
		textKey: "journal.reprice_all",
		params: {
			n,
			pct: Math.round((factor - 1) * 100)
		}
	});
	return n;
}
function repriceForUpgrade(state, room, factor) {
	const r = repriceRoom(state, room, factor);
	if (r) addJournal(state, {
		kind: "keuangan",
		textKey: "journal.reprice",
		params: {
			room: room.name,
			from: r.from,
			to: r.to
		}
	});
}
// src/online/profanity.ts
const BLOCKED_WORDS = /* @__PURE__ */ new Set([
	"anjing",
	"ajg",
	"anjir",
	"anjrit",
	"babi",
	"bego",
	"tolol",
	"goblok",
	"idiot",
	"bodoh",
	"bangsat",
	"bajingan",
	"kampret",
	"brengsek",
	"bejat",
	"kontol",
	"kntl",
	"peler",
	"pepek",
	"memek",
	"itil",
	"jembut",
	"tetek",
	"toket",
	"ngentot",
	"ngewe",
	"sange",
	"bokep",
	"porno",
	"mesum",
	"pantek",
	"puki",
	"jancuk",
	"jancok",
	"dancok",
	"cuk",
	"lonte",
	"perek",
	"pelacur",
	"bencong",
	"banci",
	"ngentod",
	"entot",
	"tempik",
	"pukimak",
	"kimak",
	"keparat",
	"jablay",
	"pecun",
	"sundal",
	"kunyuk",
	"kimcil",
	"bangke",
	"brengsek",
	"anjg",
	"bgst",
	"bngst",
	"jnck",
	"ngntd",
	"mmk",
	"kntl",
	"bitchy",
	"motherfucker",
	"cock",
	"penis",
	"vagina",
	"rape",
	"nazi",
	"fuck",
	"fucking",
	"fucker",
	"shit",
	"bitch",
	"bastard",
	"asshole",
	"cunt",
	"dick",
	"pussy",
	"whore",
	"slut",
	"nigger",
	"nigga",
	"faggot"
]);
const EXACT_TOKENS = /* @__PURE__ */ new Set([
	"tai",
	"taik",
	"tae",
	"asu",
	"cok",
	"sex",
	"porn"
]);
function normalizeLeetspeak(input) {
	return input.toLowerCase().replace(/[@4]/g, "a").replace(/[8]/g, "b").replace(/[3]/g, "e").replace(/[1!|]/g, "i").replace(/[0]/g, "o").replace(/[$5]/g, "s").replace(/[7+]/g, "t");
}
function collapseRepeats(str) {
	return str.replace(/(.)\1{2,}/g, "$1$1");
}
/**
* Mengecek apakah teks mengandung kata yang tidak pantas/kasar.
* Menghindari false positive pada kata-kata umum (seperti Pantai, Masuk, Cocok, Pempek).
*/
function containsProfanity(text) {
	if (!text || typeof text !== "string") return false;
	const raw = text.trim();
	if (raw.length === 0) return false;
	const leetText = normalizeLeetspeak(raw);
	const tokens = leetText.replace(/[^a-z0-9]/g, " ").split(/\s+/).filter(Boolean);
	for (const token of tokens) {
		const collapsed = collapseRepeats(token);
		if (EXACT_TOKENS.has(token) || EXACT_TOKENS.has(collapsed)) return true;
		if (BLOCKED_WORDS.has(token) || BLOCKED_WORDS.has(collapsed)) return true;
	}
	const strippedLeet = collapseRepeats(leetText.replace(/[^a-z0-9]/g, ""));
	for (const word of BLOCKED_WORDS) if (word.length >= 4 && strippedLeet.includes(word)) return true;
	return false;
}
// src/systems/decor.ts
const money$3 = (state, base) => Math.round(base * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
const decorCost = (state, id) => money$3(state, DECOR_BY_ID[id]?.cost ?? 0);
const facadeCost = (state) => money$3(state, FACADE_COST);
const signCost = (state) => money$3(state, SIGN_COST);
const roomThemeCost = (state) => Math.round(ROOM_THEME_COST * inflationFactor(state.clock.elapsedDays) / 1e4) * 1e4;
const renameKostCost = (state) => money$3(state, RENAME_KOST_COST);
const hasDecor = (state, id) => state.decor.owned.includes(id);
const hasFacade = (state, color) => color === "mint" || state.decor.facade === color || (state.decor.ownedFacades ?? []).includes(color);
const hasSign = (state, style) => style === "klasik" || state.decor.sign === style || (state.decor.ownedSigns ?? []).includes(style);
const hasRoomTheme = (state, theme) => theme === "polos" || (state.decor.ownedThemes ?? []).includes(theme) || allRooms(state).some((r) => r.theme === theme);
function decorEffects(state) {
	const out = {
		appeal: 0,
		prospectMult: 1,
		securityMult: 1,
		sat: 0
	};
	for (const id of state.decor.owned) {
		const d = DECOR_BY_ID[id];
		if (!d) continue;
		out.appeal += d.appeal;
		out.sat += d.sat;
		out.prospectMult *= d.prospect ?? 1;
		out.securityMult *= d.security ?? 1;
	}
	const tier = tierOf(state.properties[0]?.tier);
	out.appeal += tier.appeal;
	out.prospectMult *= tier.prospect;
	out.sat += tier.sat;
	if (state.decor.facade !== "mint") {
		out.appeal += 1;
		out.sat += .3;
	}
	if (state.decor.sign !== "klasik") {
		out.appeal += .5;
		out.prospectMult *= 1.03;
		out.sat += .3;
	}
	out.appeal = Math.min(25, out.appeal);
	out.prospectMult = Math.min(1.45, out.prospectMult);
	out.securityMult = Math.max(.7, out.securityMult);
	return out;
}
/** Kepuasan penghuni dari hiasan kost. */
const decorSatisfaction = (state, _t) => clamp(decorEffects(state).sat, 0, 4);
function gate(state) {
	return gateOpen(state.progress.xp, "hias") ? null : "err.need_level";
}
function buyDecor(state, id) {
	const d = DECOR_BY_ID[id];
	if (!d) return fail("err.bad_decor");
	if (d.exclusive) return fail("err.diamond_only");
	const g = gate(state);
	if (g) return fail(g);
	if (hasDecor(state, id)) return fail("err.already_has");
	const cost = decorCost(state, id);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "hias",
		amount: cost,
		note: id
	});
	state.decor.owned.push(id);
	if (id === "poster_aturan") for (const t of livingTenants(state)) t.compliance = clamp(t.compliance + 5, 5, 100);
	return OK;
}
function setFacade(state, color) {
	const def = FACADE_BY_ID[color];
	if (!def) return fail("err.bad_decor");
	const g = gate(state);
	if (g) return fail(g);
	if (state.decor.facade === color) return fail("err.already_has");
	if (!hasFacade(state, color)) {
		if (def.exclusive) return fail("err.diamond_only");
		const cost = facadeCost(state);
		if (state.finance.cash < cost) return fail("err.no_cash");
		book(state, {
			kind: "expense",
			category: "hias",
			amount: cost,
			note: `cat_${color}`
		});
		const prev = state.decor.facade;
		const list = state.decor.ownedFacades ??= ["mint"];
		if (!list.includes(prev)) list.push(prev);
		if (!list.includes(color)) list.push(color);
	}
	state.decor.facade = color;
	return OK;
}
function setSign(state, style) {
	const def = SIGN_BY_ID[style];
	if (!def) return fail("err.bad_decor");
	const g = gate(state);
	if (g) return fail(g);
	if (state.decor.sign === style) return fail("err.already_has");
	if (!hasSign(state, style)) {
		if (def.exclusive) return fail("err.diamond_only");
		const cost = signCost(state);
		if (state.finance.cash < cost) return fail("err.no_cash");
		book(state, {
			kind: "expense",
			category: "hias",
			amount: cost,
			note: `papan_${style}`
		});
		const prev = state.decor.sign;
		const list = state.decor.ownedSigns ??= ["klasik"];
		if (!list.includes(prev)) list.push(prev);
		if (!list.includes(style)) list.push(style);
	}
	state.decor.sign = style;
	return OK;
}
function renameKost(state, name) {
	const clean = name.trim();
	if (clean.length < 3 || clean.length > 30) return fail("err.name_length");
	if (containsProfanity(clean)) return fail("err.profanity");
	const prop = state.properties[0];
	if (!prop) return fail("err.generic");
	if (prop.name === clean) return fail("err.already_has");
	const cost = renameKostCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "hias",
		amount: cost,
		note: `ganti_nama_${clean}`
	});
	prop.name = clean;
	return OK;
}
/** Naikkan tingkat bangunan satu tingkat (Sederhana → Nyaman → Premium); dibayar dan butuh level tertentu. */
function upgradeBuilding(state) {
	const prop = state.properties[0];
	if (!prop) return fail("err.no_room");
	const next = (prop.tier ?? 0) + 1;
	const def = BUILDING_TIERS[next];
	if (!def) return fail("err.max_tier");
	if (levelOf$1(state.progress.xp) < def.level) return fail("err.need_level");
	const cost = Math.round(def.cost * inflationFactor(state.clock.elapsedDays) / 1e5) * 1e5;
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: `tier_${def.id}`,
		capex: true
	});
	const before = buildingRentPremium(state);
	prop.tier = next;
	repriceAll(state, (1 + buildingRentPremium(state)) / (1 + before));
	addJournal(state, {
		kind: "bangunan",
		textKey: "journal.upgrade_building",
		params: { tier: `tier.${def.id}` }
	});
	return OK;
}
/** Pasang tema kamar. Beli sekali untuk membuka tema — setelah dimiliki, gratis dipasang di kamar mana saja. */
function setRoomTheme(state, roomId, theme) {
	const room = state.properties[0]?.rooms.find((r) => r.id === roomId);
	if (!room) return fail("err.no_room");
	const def = ROOM_THEME_BY_ID[theme];
	if (!def) return fail("err.bad_decor");
	if ((room.theme ?? "polos") === theme) return fail("err.already_has");
	if (!hasRoomTheme(state, theme)) {
		if (def.exclusive) return fail("err.diamond_only");
		const cost = roomThemeCost(state);
		if (state.finance.cash < cost) return fail("err.no_cash");
		book(state, {
			kind: "expense",
			category: "hias",
			amount: cost,
			note: `tema_${roomId}_${theme}`
		});
		const list = state.decor.ownedThemes ??= ["polos"];
		if (!list.includes(theme)) list.push(theme);
	}
	room.theme = theme;
	return OK;
}
/** Bonus kepuasan dari tema kamar: +0,8 untuk kamar bertema; +1,6 tambahan bila sifat penghuni cocok. */
function themeSatisfaction(room, traits) {
	const th = room.theme ? ROOM_THEME_BY_ID[room.theme] : void 0;
	if (!th || th.id === "polos") return 0;
	return .8 + (th.likes.some((l) => traits.includes(l)) ? 1.6 : 0);
}
/** Simpan kombinasi cat fasad + papan nama + tema kamar saat ini ke slot preset (butuh Slot Preset Tema dari Toko Berlian). */
function saveDecorPreset(state, slot, name) {
	if (!state.decor.presetsUnlocked) return fail("err.preset_locked");
	if (!Number.isInteger(slot) || slot < 0 || slot >= 3) return fail("err.bad_decor");
	const firstTheme = allRooms(state).find((r) => r.theme && r.theme !== "polos")?.theme ?? "polos";
	const cleanName = (name ?? "").trim().slice(0, 20) || `Preset ${slot + 1}`;
	if (containsProfanity(cleanName)) return fail("err.profanity");
	const list = state.decor.presets ??= Array.from({ length: 3 }, () => null);
	while (list.length < 3) list.push(null);
	list[slot] = {
		name: cleanName,
		facade: state.decor.facade,
		sign: state.decor.sign,
		roomTheme: firstTheme
	};
	return OK;
}
/** Terapkan preset tampilan kost dalam 1 klik (hanya memakai fasad/papan/tema yang sudah dimiliki). */
function applyDecorPreset(state, slot) {
	if (!state.decor.presetsUnlocked) return fail("err.preset_locked");
	if (!Number.isInteger(slot) || slot < 0 || slot >= 3) return fail("err.bad_decor");
	const preset = state.decor.presets?.[slot];
	if (!preset) return fail("err.no_preset");
	if (FACADE_BY_ID[preset.facade] && hasFacade(state, preset.facade)) state.decor.facade = preset.facade;
	if (SIGN_BY_ID[preset.sign] && hasSign(state, preset.sign)) state.decor.sign = preset.sign;
	if (preset.roomTheme && ROOM_THEME_BY_ID[preset.roomTheme] && hasRoomTheme(state, preset.roomTheme)) for (const r of allRooms(state)) r.theme = preset.roomTheme;
	return OK;
}
// src/systems/facilities.ts
const money$2 = (state, base) => Math.round(base * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
const upgradeCost = (state, up) => money$2(state, up.cost);
const commonCost = (state, id) => money$2(state, COMMON_BY_ID[id]?.cost ?? 0);
const hasCommon = (state, id) => (state.properties[0]?.common ?? []).includes(id);
/** Kunci galat bila fasilitas bersama belum boleh dibangun, atau null bila boleh. */
function commonBlocker(state, id) {
	const def = COMMON_BY_ID[id];
	if (!def) return "err.bad_common";
	if (hasCommon(state, id)) return "err.already_has";
	if (def.minLevel && levelOf$1(state.progress.xp) < def.minLevel) return "err.need_level";
	if (def.needsFloors) {
		if (new Set((state.properties[0]?.rooms ?? []).map((r) => r.floor)).size < def.needsFloors) return "err.need_floors";
	}
	return null;
}
/** Biaya naik ke level berikutnya (null bila sudah maksimal atau belum dibangun). */
function commonUpgradeCost(state, id) {
	const def = COMMON_BY_ID[id];
	const lv = commonLevelOf(state, id);
	if (!def || lv === 0 || lv >= 3) return null;
	return money$2(state, def.cost * (COMMON_LEVEL_COST[lv + 1] ?? 1));
}
function upgradeCommon(state, id) {
	const prop = state.properties[0];
	const def = COMMON_BY_ID[id];
	if (!prop || !def || !prop.common.includes(id)) return fail("err.bad_common");
	const cost = commonUpgradeCost(state, id);
	if (cost === null) return fail("err.max_level");
	if (state.finance.cash < cost) return fail("err.no_cash");
	const before = buildingRentPremium(state);
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: `${id}_lv${commonLevelOf(state, id) + 1}`,
		capex: true
	});
	prop.commonLevel = {
		...prop.commonLevel ?? {},
		[id]: commonLevelOf(state, id) + 1
	};
	repriceAll(state, (1 + buildingRentPremium(state)) / (1 + before));
	return OK;
}
/** Kunci galat bila peningkatan tak bisa dipasang di kamar ini, atau null bila boleh. */
function upgradeBlocker(room, up) {
	if (room.renovation) return "err.room_renovating";
	if (up.kind === "facility" && room.facilities.includes(up.facility)) return "err.already_has";
	if (up.kind === "paint" && room.painted) return "err.already_has";
	if (up.requires && !up.requires(room)) return "err.upgrade_na";
	return null;
}
function applyUpgrade(room, up) {
	switch (up.kind) {
		case "facility":
			room.facilities.push(up.facility);
			break;
		case "bathroom":
			room.bathroom = "dalam";
			room.condition = clamp(room.condition + 10, 0, 100);
			break;
		case "paint":
			room.painted = true;
			room.cleanliness = 100;
			room.condition = clamp(room.condition + 10, 0, 100);
	}
}
function buyUpgrade(state, roomId, upgradeId) {
	const room = findRoom(state, roomId);
	if (!room) return fail("err.no_room");
	const up = UPGRADE_BY_ID[upgradeId];
	if (!up) return fail("err.bad_upgrade");
	const blocked = upgradeBlocker(room, up);
	if (blocked) return fail(blocked);
	const cost = upgradeCost(state, up);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: `${room.name}: ${up.id}`,
		capex: true
	});
	const factor = upgradeFactor(room, up, buildingRentPremium(state));
	if (up.days <= 0) {
		applyUpgrade(room, up);
		repriceForUpgrade(state, room, factor);
		if (up.kind !== "facility") state.events.promises = state.events.promises.filter((p) => p.roomId !== room.id);
	} else {
		room.renovation = {
			id: up.id,
			untilDay: state.clock.elapsedDays + up.days
		};
		state.prospects = state.prospects.filter((p) => p.roomId !== room.id);
	}
	return OK;
}
function buildCommon(state, id) {
	const def = COMMON_BY_ID[id];
	const prop = state.properties[0];
	if (!def || !prop) return fail("err.bad_common");
	const blocked = commonBlocker(state, id);
	if (blocked) return fail(blocked);
	const cost = commonCost(state, id);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: id,
		capex: true
	});
	const before = buildingRentPremium(state);
	prop.common.push(id);
	repriceAll(state, (1 + buildingRentPremium(state)) / (1 + before));
	return OK;
}
const built = (state) => COMMON.filter((c) => hasCommon(state, c.id));
function commonEffects(state) {
	const tenants = livingTenants(state).filter((t) => t.status === "tinggal").length;
	const out = {
		prospectMult: 1,
		securityMult: 1,
		kwh: 0,
		water: 0,
		upkeep: 0
	};
	for (const c of built(state)) {
		const L = commonLevelOf(state, c.id);
		const m = levelMult(L);
		out.prospectMult *= 1 + ((c.prospect ?? 1) - 1) * m;
		out.securityMult *= Math.max(.2, 1 - (1 - (c.security ?? 1)) * m);
		out.kwh += c.kwh * (1 + .3 * (L - 1));
		out.water += (c.water + (c.waterPerTenant ?? 0) * tenants) * (1 + .3 * (L - 1));
		out.upkeep += money$2(state, c.upkeep) * (1 + .35 * (L - 1));
	}
	const d = decorEffects(state);
	out.prospectMult *= d.prospectMult;
	out.securityMult *= d.securityMult;
	return out;
}
const isRainySeason$1 = (m) => m >= 11 || m <= 3;
/** Kepuasan penghuni dari fasilitas bersama (maks +8). */
function commonSatisfaction(state, t) {
	const rainy = isRainySeason$1(state.clock.date.m);
	const floor = t.roomId ? state.properties[0]?.rooms.find((r) => r.id === t.roomId)?.floor ?? 1 : 1;
	return Math.min(10, built(state).reduce((a, c) => a + c.sat(t, rainy, floor) * levelMult(commonLevelOf(state, c.id)), 0));
}
const appealTotal = (state) => built(state).reduce((a, c) => a + c.appeal * levelMult(commonLevelOf(state, c.id)), 0) + decorEffects(state).appeal;
const facilitiesSystem = {
	id: "facilities",
	onDay(state, ctx) {
		const day = state.clock.elapsedDays;
		for (const room of allRooms(state)) {
			const rn = room.renovation;
			if (!rn) continue;
			const tenant = room.tenantId ? state.tenants[room.tenantId] : void 0;
			if (day >= rn.untilDay) {
				const up = UPGRADE_BY_ID[rn.id];
				if (up) {
					const factor = upgradeFactor(room, up, buildingRentPremium(state));
					applyUpgrade(room, up);
					repriceForUpgrade(state, room, factor);
					if (up.kind !== "facility") state.events.promises = state.events.promises.filter((p) => p.roomId !== room.id);
				} else if (rn.id === "renovasi_total") {
					room.cleanliness = 100;
					room.condition = 100;
					state.events.promises = state.events.promises.filter((p) => p.roomId !== room.id);
				}
				room.renovation = null;
				pushMessage(state, ctx, {
					from: "Tukang",
					kind: "info",
					textKey: "msg.renovation_done",
					params: {
						room: room.name,
						what: `upgrade.${rn.id}`
					}
				});
			} else if (tenant && tenant.status !== "pindah") {
				tenant.satisfaction = clamp(tenant.satisfaction - .8, 0, 100);
				tenant.stress = clamp(tenant.stress + 1, 0, 100);
			}
		}
	}
};
// src/systems/bulk.ts
/** Satu perbaikan menaikkan kondisi 25 poin; kamar rusak parah butuh beberapa kali. */
const repairSteps = (r) => repairBlocker(r) === null ? Math.max(1, Math.ceil((90 - r.condition) / 25)) : 0;
/** Kamar yang perlu dibersihkan atau diperbaiki beserta total biayanya. */
function careSummary(state) {
	const rooms = [];
	let clean = 0;
	let repair = 0;
	let repairs = 0;
	for (const r of allRooms(state)) {
		const c = cleanBlocker(r) === null;
		const p = repairBlocker(r) === null;
		if (c || p) rooms.push(r);
		if (c) clean++;
		if (p) {
			repair++;
			repairs += repairSteps(r);
		}
	}
	const all = allRooms(state);
	return {
		rooms,
		clean,
		repair,
		repairs,
		cost: clean * cleanCost(state) + repairs * repairCost(state),
		avgCondition: all.length ? Math.round(all.reduce((a, r) => a + r.condition, 0) / all.length) : 100
	};
}
/** Rawat semua kamar yang perlu: bersihkan dan perbaiki sekaligus (semua atau tidak sama sekali). */
function careAll(state) {
	const sum = careSummary(state);
	if (sum.rooms.length === 0) return fail("err.nothing_to_do");
	if (state.finance.cash < sum.cost) return fail("err.no_cash");
	for (const r of sum.rooms) {
		if (cleanBlocker(r) === null) cleanRoom(state, r.id);
		for (let k = 0; k < 6 && repairBlocker(r) === null; k++) repairRoom(state, r.id);
	}
	return OK;
}
/** Pasang peningkatan terpilih di semua kamar yang memenuhi syarat; semua atau tidak sama sekali. */
function bulkUpgrade(state, ids) {
	const uniq = [...new Set(ids)].slice(0, 12);
	if (uniq.length === 0 || uniq.some((id) => !UPGRADE_BY_ID[id])) return fail("err.bad_upgrade");
	const jobs = [];
	let total = 0;
	for (const id of uniq) {
		const up = UPGRADE_BY_ID[id];
		for (const r of allRooms(state)) if (upgradeBlocker(r, up) === null) {
			jobs.push({
				roomId: r.id,
				id
			});
			total += upgradeCost(state, up);
		}
	}
	if (jobs.length === 0) return fail("err.nothing_to_do");
	if (state.finance.cash < total) return fail("err.no_cash");
	for (const j of jobs) buyUpgrade(state, j.roomId, j.id);
	return OK;
}
/** Urutan membuka kota cabang (rentang sewa dan persaingan yang makin tinggi) dan level juragan yang dibutuhkan untuk tiap urutan. */
const BRANCH_ORDER = [
	"yogyakarta",
	"bandung",
	"surabaya",
	"jakarta"
];
const BRANCH_LEVELS = [
	10,
	12,
	14
];
/** Modal membuka cabang (Rupiah, sebelum inflasi). */
const BRANCH_COST = {
	yogyakarta: 2e8,
	bandung: 35e7,
	surabaya: 55e7,
	jakarta: 8e8
};
/** Harga lama (sebelum dinaikkan): dipakai menilai cabang yang sudah dibuka sebelum perubahan agar kekayaan pemain tidak melonjak. */
const LEGACY_BRANCH_COST = {
	yogyakarta: 6e7,
	bandung: 7e7,
	surabaya: 8e7,
	jakarta: 9e7
};
/** Level juragan yang dibutuhkan untuk membuka cabang di `cityId`, atau null bila itu kota asal. */
function branchUnlockLevel(homeId, cityId) {
	if (cityId === homeId) return null;
	const idx = BRANCH_ORDER.filter((c) => c !== homeId).indexOf(cityId);
	return idx < 0 ? null : BRANCH_LEVELS[Math.min(idx, BRANCH_LEVELS.length - 1)];
}
const CITY_BY_ID = Object.fromEntries([
	{
		id: "bandung",
		name: "Bandung",
		district: "Gang Mawar, Dago",
		rentMult: 1,
		demandMult: 1,
		rivalQualityShift: 0,
		occMult: {},
		startCash: 15e6,
		startTenants: 1,
		tagline: "Kota Kembang Sejuk & Dinamis",
		desc: "Seimbang dan bersahabat untuk pemula; perpaduan mahasiswa kampus ternama dan pekerja kantor."
	},
	{
		id: "yogyakarta",
		name: "Yogyakarta",
		district: "Pogung, Sleman",
		rentMult: .85,
		demandMult: 1.15,
		rivalQualityShift: -4,
		occMult: {
			mahasiswa: 1.8,
			freelancer: 1.2,
			pekerja_pabrik: .5
		},
		startCash: 15e6,
		startTenants: 1,
		tagline: "Kawasan Pelajar Ramah & Hemat",
		desc: "Biaya hidup murah dan calon mahasiswa melimpah; sewa lebih miring dengan persaingan longgar."
	},
	{
		id: "surabaya",
		name: "Surabaya",
		district: "Rungkut, Surabaya",
		rentMult: 1.1,
		demandMult: 1,
		rivalQualityShift: 3,
		occMult: {
			pekerja_pabrik: 1.8,
			karyawan: 1.4,
			perawat: 1.25,
			mahasiswa: .8
		},
		startCash: 15e6,
		startTenants: 1,
		tagline: "Sentra Industri & Bisnis Cepat",
		desc: "Didominasi pekerja pabrik dan karyawan. Cuaca terik butuh fasilitas prima, perputaran cepat dan persaingan cukup ketat."
	},
	{
		id: "jakarta",
		name: "Jakarta",
		district: "Setiabudi, Jaksel",
		rentMult: 1.35,
		demandMult: 1.05,
		rivalQualityShift: 8,
		occMult: {
			karyawan: 1.9,
			freelancer: 1.3,
			ojol: 1.2,
			mahasiswa: .55
		},
		startCash: 15e6,
		startTenants: 1,
		tagline: "Metropolitan Ibu Kota Bertarif Tinggi",
		desc: "Potensi omset sewa tertinggi, dengan biaya operasional lebih mahal dan saingan kelas kakap."
	}
].map((c) => [c.id, c]));
const cityOf = (state) => CITY_BY_ID[state.meta.cityId] ?? CITY_BY_ID["bandung"];
// src/data/invest.ts
const BUILDINGS_INVEST = [
	{
		id: "kontrakan",
		icon: "🏘️",
		cost: 6e7,
		income: 11e5,
		upkeep: 1e5,
		minRep: 0,
		needsManager: false
	},
	{
		id: "laundry",
		icon: "🧺",
		cost: 45e6,
		income: 145e4,
		upkeep: 25e4,
		minRep: 25,
		needsManager: false,
		satBonus: 3
	},
	{
		id: "minimarket",
		icon: "🏪",
		cost: 85e6,
		income: 28e5,
		upkeep: 55e4,
		minRep: 45,
		needsManager: false,
		satBonus: 4
	},
	{
		id: "kafe",
		icon: "☕",
		cost: 105e6,
		income: 35e5,
		upkeep: 7e5,
		minRep: 55,
		needsManager: false,
		satBonus: 5
	},
	{
		id: "cabang",
		icon: "🏠",
		cost: 12e7,
		income: 0,
		upkeep: 6e5,
		minRep: 60,
		needsManager: true
	}
];
/** Usaha khas Yogyakarta: kota pelajar dan wisata, jadi modalnya lebih kecil tetapi sangat dipengaruhi kalender kampus dan musim turis. */
const YOGYA_BUILDINGS = [
	{
		id: "angkringan",
		icon: "🍢",
		cost: 28e6,
		income: 15e5,
		upkeep: 25e4,
		minRep: 0,
		needsManager: false,
		satBonus: 2
	},
	{
		id: "burjo",
		icon: "🍲",
		cost: 42e6,
		income: 23e5,
		upkeep: 5e5,
		minRep: 15,
		needsManager: false,
		satBonus: 3
	},
	{
		id: "fotokopi",
		icon: "🖨️",
		cost: 38e6,
		income: 19e5,
		upkeep: 35e4,
		minRep: 20,
		needsManager: false,
		satBonus: 1
	},
	{
		id: "rental_motor",
		icon: "🛵",
		cost: 7e7,
		income: 33e5,
		upkeep: 65e4,
		minRep: 35,
		needsManager: false
	},
	{
		id: "homestay",
		icon: "🏡",
		cost: 13e7,
		income: 52e5,
		upkeep: 95e4,
		minRep: 50,
		needsManager: true
	}
];
/** Semua jenis usaha (untuk mencari definisi), dan katalog yang ditawarkan di tiap kota. */
const BUILDING_BY_ID = Object.fromEntries([...BUILDINGS_INVEST, ...YOGYA_BUILDINGS].map((b) => [b.id, b]));
const CATALOGS = {
	jakarta: BUILDINGS_INVEST,
	yogyakarta: [
		...YOGYA_BUILDINGS,
		BUILDINGS_INVEST.find((b) => b.id === "laundry"),
		BUILDINGS_INVEST.find((b) => b.id === "kafe")
	]
};
/** Usaha yang boleh dibangun di kota `cityId` (kota tanpa katalog sendiri memakai katalog Jakarta). */
const catalogOf = (cityId) => CATALOGS[cityId] ?? BUILDINGS_INVEST;
const SELL_FEE = .03;
/** Nilai buku bangunan saat dijual, dibanding biaya bangunnya. */
const BUILDING_RESALE = .85;
/** Hash kecil yang stabil untuk pilihan "acak" yang tetap sama tiap kali. */
function tileHash(x, y, salt) {
	let h = x * 73856093 ^ y * 19349663 ^ salt * 83492791;
	h = Math.imul(h ^ h >>> 13, 1274126177);
	return (h ^ h >>> 16) >>> 0;
}
const inside = (r, x, y, margin = 0) => x >= r.x - margin && x < r.x + r.w + margin && y >= r.y - margin && y < r.y + r.d + margin;
const SHIRTS = [
	"#e8794f",
	"#3b9585",
	"#5b7c99",
	"#d9534f",
	"#f6d36b",
	"#8e6bbf",
	"#2f7d4f",
	"#c0392b",
	"#5b9bd5",
	"#e76f51",
	"#2a9d8f",
	"#8a5a3c"
];
/** Jalur pejalan: titik tengah petak ± jalur samping supaya tidak menabrak tiang lampu di tengah trotoar. */
function walkerOf(id, run, salt, over = {}) {
	const h = tileHash(run.fixed, run.a, salt);
	const side = h % 2 === 0 ? .27 : .73;
	const a = run.a + .5, b = run.b + .5;
	const len = b - a;
	const dur = Math.max(16, Math.round(len * 5.5 + h % 7));
	const rev = (h >> 3) % 2 === 1;
	const p = (u) => run.axis === "x" ? [u, run.fixed + side] : [run.fixed + side, u];
	return {
		id,
		from: p(rev ? b : a),
		to: p(rev ? a : b),
		dur,
		delay: -((h >> 5) % dur),
		shirt: SHIRTS[(h >> 9) % SHIRTS.length],
		crowd: (h >> 12) % 75 / 100,
		...over
	};
}
const idleOf = (id, kind, x, y, face, over = {}) => ({
	id,
	kind,
	from: [x, y],
	to: [x, y],
	dur: 100,
	delay: 0,
	shirt: "#2a9d8f",
	idle: true,
	face,
	...over
});
function gridOf(spec) {
	const g = Array.from({ length: 40 }, () => Array(54).fill("."));
	const fill = (x, y, w, d, c) => {
		for (let yy = y; yy < y + d; yy++) for (let xx = x; xx < x + w; xx++) if (g[yy]?.[xx] !== void 0) g[yy][xx] = c;
	};
	spec.paint(fill);
	for (const l of spec.lots) if (!l.requiresNorth) fill(l.x, l.y, l.w, l.d, "d");
	fill(spec.parking.x, spec.parking.y, spec.parking.w, spec.parking.d, "d");
	return g;
}
function solidOf(spec) {
	return [
		{
			x: spec.guardPost.x,
			y: spec.guardPost.y,
			w: 1,
			d: 1
		},
		...spec.buildings.map((b) => ({
			x: b.x,
			y: b.y,
			w: b.w,
			d: b.d
		})),
		...spec.lots.map((l) => ({
			x: l.x,
			y: l.y,
			w: l.w,
			d: l.d
		})),
		{
			x: spec.parking.x,
			y: spec.parking.y,
			w: spec.parking.w,
			d: spec.parking.d
		},
		{
			x: spec.kostSpot.x,
			y: spec.kostSpot.y,
			w: 5,
			d: spec.kostSpot.d
		}
	];
}
function blockedOf(spec, solid) {
	const blocked = /* @__PURE__ */ new Set();
	for (const r of solid) for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) blocked.add(`${x},${y}`);
	for (const [x, y] of spec.trees) blocked.add(`${x},${y}`);
	for (const [x, y] of spec.poles) blocked.add(`${Math.floor(x)},${Math.floor(y)}`);
	for (const st of spec.stalls) blocked.add(`${Math.floor(st.x)},${Math.floor(st.y)}`);
	for (const sg of spec.signals) blocked.add(`${sg.x},${sg.y}`);
	return blocked;
}
function runsOf(g, blocked) {
	const ok = (x, y) => g[y]?.[x] === "=" && !blocked.has(`${x},${y}`);
	const runs = [];
	for (const axis of ["x", "y"]) {
		const outer = axis === "x" ? 40 : 54;
		const inner = axis === "x" ? 54 : 40;
		for (let fixed = 0; fixed < outer; fixed++) {
			let start = -1;
			for (let i = 0; i <= inner; i++) {
				const free = i < inner && (axis === "x" ? ok(i, fixed) : ok(fixed, i));
				if (free && start < 0) start = i;
				if (!free && start >= 0) {
					if (i - start >= 3) runs.push({
						axis,
						fixed,
						a: start,
						b: i - 1
					});
					start = -1;
				}
			}
		}
	}
	return runs.filter((r) => r.b - r.a + 1 >= 3);
}
function lampsOf(spec, g, solid) {
	const road = (x, y) => g[y]?.[x] === "#" || g[y]?.[x] === "b";
	const poles = new Set(spec.poles.map(([x, y]) => `${Math.floor(x)},${Math.floor(y)}`));
	const out = [];
	for (let y = 0; y < 40; y++) for (let x = 0; x < 54; x++) {
		if (g[y][x] !== "=") continue;
		const alongH = road(x, y - 1) || road(x, y + 1);
		if (alongH === (road(x - 1, y) || road(x + 1, y))) continue;
		if (!(alongH ? x % 3 === (road(x, y + 1) ? 1 : 2) : y % 3 === (road(x + 1, y) ? 1 : 2))) continue;
		if (poles.has(`${x},${y}`) || solid.some((r) => inside(r, x, y))) continue;
		out.push([x + .5, y + .5]);
	}
	return out;
}
function propsOf(spec, g, solid) {
	const trees = new Set(spec.trees.map(([x, y]) => `${x},${y}`));
	const out = [];
	const near = (x, y, ch) => [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	].some(([dx, dy]) => g[y + dy]?.[x + dx] === ch);
	for (let y = 0; y < 40; y++) for (let x = 0; x < 54; x++) {
		const c = g[y][x];
		if (c !== "." && c !== "p" || solid.some((r) => inside(r, x, y, 0)) || trees.has(`${x},${y}`)) continue;
		const h = tileHash(x, y, 7);
		if (c === "p" && h % 3 === 0) out.push({
			kind: "bench",
			x: x + .5,
			y: y + .5
		});
		else if (c === "." && near(x, y, "=") && h % 3 === 0) out.push({
			kind: "bush",
			x: x + .5,
			y: y + .5
		});
		else if (c === "." && near(x, y, "=") && h % 9 === 1) out.push({
			kind: "bin",
			x: x + .5,
			y: y + .5
		});
	}
	return out;
}
function walkersOf(spec, runs) {
	const out = [];
	const runAt = (x, y) => runs.filter((r) => r.axis === "x" ? r.fixed === y && x >= r.a && x <= r.b : r.fixed === x && y >= r.a && y <= r.b).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
	const used = /* @__PURE__ */ new Set();
	for (const [id, x, y, over] of spec.specialWalkers) {
		const r = runAt(x, y);
		if (!r) continue;
		used.add(r);
		out.push(walkerOf(id, r, 99, over));
	}
	runs.forEach((r, i) => {
		if (used.has(r)) return;
		const h = tileHash(r.fixed + (r.axis === "x" ? 100 : 0), r.a, 5);
		const len = r.b - r.a + 1;
		if (h % 100 < 40) out.push(walkerOf(`w${i}`, r, 11));
		if (len >= 11 && (h >> 4) % 4 === 0) out.push(walkerOf(`w${i}b`, r, 23));
	});
	out.push(...spec.ambient({
		runs,
		walkerOf,
		idle: idleOf
	}));
	return out;
}
const derivedCache = /* @__PURE__ */ new Map();
/** Turunan dunia (grid, ruas trotoar, lampu, dst.) dihitung sekali per kota lalu disimpan. */
function deriveWorld(spec) {
	const hit = derivedCache.get(spec.id);
	if (hit && hit.spec === spec) return hit;
	const g = gridOf(spec);
	const solid = solidOf(spec);
	const blocked = blockedOf(spec, solid);
	const runs = runsOf(g, blocked);
	const d = {
		spec,
		grid: () => g.map((row) => row.slice()),
		solid,
		blocked,
		runs,
		lamps: lampsOf(spec, g, solid),
		props: propsOf(spec, g, solid),
		walkers: walkersOf(spec, runs)
	};
	derivedCache.set(spec.id, d);
	return d;
}
// src/data/worldYogya.ts
const core = {
	id: "yogyakarta",
	districtName: "Pogung – Sinduadi, Sleman (Jl. Kaliurang)",
	features: {
		busway: false,
		mrt: false,
		cfd: false,
		nightMarket: false,
		flood: false,
		north: false
	},
	kostSpot: {
		x: 26,
		y: 13,
		d: 2
	},
	lots: [
		{
			id: "lot_yg_belakang1",
			x: 26,
			y: 11,
			w: 2,
			d: 2,
			name: "Tanah belakang kost",
			price: 35e6
		},
		{
			id: "lot_yg_belakang2",
			x: 29,
			y: 11,
			w: 2,
			d: 2,
			name: "Tanah samping kost",
			price: 38e6
		},
		{
			id: "lot_yg_gang1",
			x: 36,
			y: 16,
			w: 2,
			d: 2,
			name: "Kavling Gang Pogung 1",
			price: 42e6
		},
		{
			id: "lot_yg_gang2",
			x: 39,
			y: 16,
			w: 2,
			d: 2,
			name: "Kavling Gang Pogung 2",
			price: 45e6
		},
		{
			id: "lot_yg_kaliurang1",
			x: 25,
			y: 22,
			w: 2,
			d: 2,
			name: "Kavling Kaliurang Km 5",
			price: 7e7
		},
		{
			id: "lot_yg_kaliurang2",
			x: 28,
			y: 22,
			w: 2,
			d: 2,
			name: "Kavling Kaliurang Km 5,5",
			price: 78e6
		},
		{
			id: "lot_yg_sawah1",
			x: 16,
			y: 2,
			w: 2,
			d: 2,
			name: "Kavling Sawah Sinduadi 1",
			price: 3e7
		},
		{
			id: "lot_yg_sawah2",
			x: 26,
			y: 2,
			w: 2,
			d: 2,
			name: "Kavling Sawah Sinduadi 2",
			price: 32e6
		},
		{
			id: "lot_yg_sawah3",
			x: 31,
			y: 2,
			w: 2,
			d: 2,
			name: "Kavling Sawah Sinduadi 3",
			price: 36e6
		},
		{
			id: "lot_yg_selatan1",
			x: 37,
			y: 35,
			w: 2,
			d: 2,
			name: "Kavling Monjali Selatan 1",
			price: 55e6
		},
		{
			id: "lot_yg_selatan2",
			x: 40,
			y: 35,
			w: 2,
			d: 2,
			name: "Kavling Monjali Selatan 2",
			price: 58e6
		},
		{
			id: "lot_yg_palagan",
			x: 49,
			y: 22,
			w: 2,
			d: 2,
			name: "Kavling Palagan Tentara Pelajar",
			price: 85e6
		}
	],
	parking: {
		x: 28,
		y: 15,
		w: 2,
		d: 2
	},
	buildings: [
		{
			id: "h_sawah1",
			type: "house",
			x: 2,
			y: 5,
			w: 2,
			d: 2,
			h: 14,
			wall: "#e8d5b0",
			roof: "#b4532f"
		},
		{
			id: "embung",
			type: "joglo",
			x: 12,
			y: 3,
			w: 2,
			d: 2,
			h: 15,
			wall: "#efe4c8",
			roof: "#b4532f",
			label: "Embung Wisata Sinduadi",
			sub: "Level 12 • Rp 450jt"
		},
		{
			id: "h_e1c",
			type: "house",
			x: 36,
			y: 4,
			w: 2,
			d: 2,
			h: 15,
			wall: "#d9e8c9",
			roof: "#9a4f30",
			tin: true
		},
		{
			id: "monjali",
			type: "monumen",
			x: 45,
			y: 2,
			w: 3,
			d: 3,
			h: 86,
			wall: "#e8e4d8",
			label: "Monumen Jogja Kembali",
			sub: "Monjali"
		},
		{
			id: "gsp",
			type: "joglo",
			x: 1,
			y: 10,
			w: 5,
			d: 3,
			h: 28,
			wall: "#efe4c8",
			roof: "#9c4a2b",
			label: "Grha Sabha Pramana",
			sub: "Balairung UGM"
		},
		{
			id: "fmipa",
			type: "campus",
			x: 6,
			y: 10,
			w: 2,
			d: 3,
			h: 36,
			wall: "#e8dcc0",
			label: "Fakultas MIPA"
		},
		{
			id: "ft",
			type: "campus",
			x: 1,
			y: 14,
			w: 4,
			d: 3,
			h: 42,
			wall: "#ece0c6",
			label: "Fakultas Teknik UGM",
			sub: "Blok T"
		},
		{
			id: "perpus",
			type: "kolonial",
			x: 6,
			y: 14,
			w: 2,
			d: 3,
			h: 32,
			wall: "#efe4c8",
			label: "Perpustakaan Pusat",
			sub: "Bangunan kolonial"
		},
		{
			id: "rektorat",
			type: "campus",
			x: 11,
			y: 10,
			w: 4,
			d: 3,
			h: 40,
			wall: "#ece0c6",
			label: "Rektorat UGM",
			sub: "Gedung Pusat"
		},
		{
			id: "masjid_ugm",
			type: "masjid",
			x: 16,
			y: 10,
			w: 4,
			d: 3,
			h: 22,
			wall: "#f3efe2",
			label: "Masjid Kampus UGM"
		},
		{
			id: "fk",
			type: "campus",
			x: 11,
			y: 14,
			w: 4,
			d: 3,
			h: 38,
			wall: "#ece0c6",
			label: "Fakultas Kedokteran"
		},
		{
			id: "bundaran",
			type: "monumen",
			x: 17,
			y: 14,
			w: 2,
			d: 2,
			h: 58,
			wall: "#f4efe0",
			label: "Tugu Bundaran UGM"
		},
		{
			id: "halte_ugm",
			type: "halte",
			x: 16,
			y: 18,
			w: 3,
			d: 1,
			h: 10,
			wall: "#bfe0ee",
			label: "Halte Trans Jogja UGM"
		},
		{
			id: "rv_pogung1",
			type: "rival",
			x: 31,
			y: 11,
			w: 2,
			d: 2,
			h: 26,
			wall: "#f1e3c8",
			roof: "#8e6bbf",
			label: "Kost Putri Pogung Asri",
			sub: "Saingan"
		},
		{
			id: "burjo",
			type: "shop",
			x: 25,
			y: 17,
			w: 2,
			d: 1,
			h: 12,
			wall: "#cfe8dd",
			roof: "#e8794f",
			label: "Burjo Pogung 24 Jam"
		},
		{
			id: "fotokopi",
			type: "shop",
			x: 30,
			y: 17,
			w: 2,
			d: 1,
			h: 12,
			wall: "#f6e7c8",
			roof: "#3b6ea5",
			label: "Fotokopi & ATK"
		},
		{
			id: "h_e1a",
			type: "house",
			x: 36,
			y: 11,
			w: 2,
			d: 2,
			h: 16,
			wall: "#e8c58c",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "rv_merapi",
			type: "rival",
			x: 39,
			y: 11,
			w: 2,
			d: 2,
			h: 26,
			wall: "#e6d5ef",
			roof: "#8e6bbf",
			label: "Kost Putra Merapi",
			sub: "Saingan"
		},
		{
			id: "h_e1b",
			type: "house",
			x: 42,
			y: 11,
			w: 2,
			d: 2,
			h: 18,
			wall: "#c9d9e8",
			roof: "#e67e22"
		},
		{
			id: "joglo",
			type: "joglo",
			x: 36,
			y: 14,
			w: 3,
			d: 2,
			h: 18,
			wall: "#e8d9b0",
			roof: "#8a4626",
			label: "Pendopo Joglo",
			sub: "Balai warga"
		},
		{
			id: "rv_pogung2",
			type: "rival",
			x: 41,
			y: 14,
			w: 2,
			d: 2,
			h: 26,
			wall: "#ece0c6",
			roof: "#3b6ea5",
			label: "Kost Pak Darto",
			sub: "Saingan"
		},
		{
			id: "halte_palagan",
			type: "halte",
			x: 40,
			y: 18,
			w: 3,
			d: 1,
			h: 10,
			wall: "#bfe0ee",
			label: "Halte Trans Jogja Palagan"
		},
		{
			id: "apt_castle",
			type: "flat",
			x: 49,
			y: 11,
			w: 4,
			d: 3,
			h: 58,
			wall: "#f2c6c2",
			label: "Apartemen Student Castle"
		},
		{
			id: "bb_palagan",
			type: "billboard",
			x: 48,
			y: 15,
			w: 1,
			d: 1,
			h: 46,
			wall: "#e9c46a"
		},
		{
			id: "h_e2",
			type: "house",
			x: 50,
			y: 15,
			w: 2,
			d: 2,
			h: 18,
			wall: "#f0d6c0",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "h_e2b",
			type: "house",
			x: 52,
			y: 22,
			w: 1,
			d: 2,
			h: 16,
			wall: "#d9e8c9",
			roof: "#2e8b6a"
		},
		{
			id: "h_w0a",
			type: "house",
			x: 1,
			y: 22,
			w: 2,
			d: 2,
			h: 16,
			wall: "#e8c58c",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "sd_muh",
			type: "school",
			x: 4,
			y: 22,
			w: 3,
			d: 2,
			h: 24,
			wall: "#d7c8e6",
			roof: "#3b6ea5",
			label: "SD Muhammadiyah Pogung"
		},
		{
			id: "ruko_k1",
			type: "ruko",
			x: 11,
			y: 22,
			w: 2,
			d: 2,
			h: 34,
			wall: "#f4c7a1",
			label: "Gudeg Kaliurang"
		},
		{
			id: "ruko_k2",
			type: "ruko",
			x: 13,
			y: 22,
			w: 2,
			d: 2,
			h: 34,
			wall: "#bfe0d6",
			label: "Fotokopi Skripsi"
		},
		{
			id: "pasar",
			type: "shop",
			x: 16,
			y: 22,
			w: 4,
			d: 2,
			h: 14,
			wall: "#f6efe0",
			label: "Pasar Pogung"
		},
		{
			id: "koperasi",
			type: "shop",
			x: 31,
			y: 22,
			w: 2,
			d: 2,
			h: 14,
			wall: "#f6efe0",
			roof: "#c0392b",
			label: "Koperasi Mahasiswa"
		},
		{
			id: "ruko_e1",
			type: "ruko",
			x: 36,
			y: 22,
			w: 2,
			d: 2,
			h: 34,
			wall: "#e5d4f0",
			label: "Ruko Pogung Baru"
		},
		{
			id: "angkringan",
			type: "angkringan",
			x: 39,
			y: 22,
			w: 3,
			d: 2,
			h: 13,
			wall: "#e8d9b0",
			roof: "#2c6aa0",
			label: "Angkringan Lik Man",
			sub: "Kopi Joss & Lesehan"
		},
		{
			id: "h_e1d",
			type: "house",
			x: 36,
			y: 25,
			w: 2,
			d: 2,
			h: 16,
			wall: "#f0d6c0",
			roof: "#d35400",
			tin: true
		},
		{
			id: "jbt_kaliurang",
			type: "bridge",
			x: 22,
			y: 24,
			w: 2,
			d: 4,
			h: 6,
			wall: "#c9b79a",
			label: "Jembatan Selokan Mataram"
		},
		{
			id: "jbt_palagan",
			type: "bridge",
			x: 45,
			y: 27,
			w: 2,
			d: 4,
			h: 6,
			wall: "#c9b79a",
			label: "Jembatan Palagan"
		},
		{
			id: "h_w0b",
			type: "house",
			x: 16,
			y: 29,
			w: 2,
			d: 2,
			h: 16,
			wall: "#c9d9e8",
			roof: "#e67e22"
		},
		{
			id: "h_s1",
			type: "house",
			x: 3,
			y: 35,
			w: 2,
			d: 2,
			h: 14,
			wall: "#e8c58c",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "h_s2",
			type: "house",
			x: 12,
			y: 36,
			w: 2,
			d: 2,
			h: 14,
			wall: "#f0d6c0",
			roof: "#d35400",
			tin: true
		},
		{
			id: "hartono",
			type: "mall",
			x: 31,
			y: 35,
			w: 5,
			d: 3,
			h: 36,
			wall: "#c9d2da",
			label: "Hartono Mall",
			sub: "Mal"
		},
		{
			id: "rv_selatan",
			type: "rival",
			x: 26,
			y: 38,
			w: 3,
			d: 2,
			h: 26,
			wall: "#f1e3c8",
			roof: "#8e6bbf",
			label: "Kost Eksklusif Monjali",
			sub: "Saingan"
		},
		{
			id: "sma7",
			type: "school",
			x: 37,
			y: 38,
			w: 4,
			d: 2,
			h: 24,
			wall: "#d7c8e6",
			roof: "#3b6ea5",
			label: "SMA Negeri Sinduadi"
		},
		{
			id: "hotel",
			type: "flat",
			x: 49,
			y: 35,
			w: 4,
			d: 3,
			h: 58,
			wall: "#e8d2be",
			label: "Hotel Sinduadi"
		},
		{
			id: "rusunawa",
			type: "flat",
			x: 49,
			y: 38,
			w: 3,
			d: 2,
			h: 46,
			wall: "#bcd7ec",
			label: "Rusunawa Sinduadi"
		}
	],
	landmarks: [
		{
			id: "kaliurang",
			x: 22.5,
			y: 12,
			z: 6,
			text: "JL. KALIURANG (ARAH MERAPI)",
			tone: "dark"
		},
		{
			id: "persatuan",
			x: 6,
			y: 19.5,
			z: 6,
			text: "JL. PERSATUAN",
			tone: "dark"
		},
		{
			id: "palagan",
			x: 45.5,
			y: 15,
			z: 6,
			text: "JL. PALAGAN TENTARA PELAJAR",
			tone: "dark"
		},
		{
			id: "gang",
			x: 34.5,
			y: 14,
			z: 6,
			text: "GANG POGUNG",
			tone: "green"
		},
		{
			id: "kampus",
			x: 9.5,
			y: 12.2,
			z: 14,
			text: "KAMPUS UGM",
			tone: "red"
		},
		{
			id: "selokan",
			x: 10,
			y: 25.8,
			z: 4,
			text: "SELOKAN MATARAM",
			tone: "blue"
		},
		{
			id: "embung",
			x: 8.5,
			y: 4.5,
			z: 4,
			text: "EMBUNG SINDUADI",
			tone: "blue"
		},
		{
			id: "sawah",
			x: 33,
			y: 5.5,
			z: 4,
			text: "PERSAWAHAN KAKI MERAPI",
			tone: "green"
		},
		{
			id: "sawah2",
			x: 9,
			y: 31,
			z: 4,
			text: "SAWAH KARANGWUNI",
			tone: "green"
		},
		{
			id: "taman",
			x: 18,
			y: 13,
			z: 6,
			text: "BUNDARAN UGM",
			tone: "green"
		},
		{
			id: "lapangan",
			x: 27.5,
			y: 36.5,
			z: 4,
			text: "LAPANGAN DESA",
			tone: "green"
		}
	],
	guardPost: {
		x: 26,
		y: 16
	},
	staffSpots: {
		satpam: [27.4, 15.6],
		pengelola: [30.4, 15.6],
		tukang: [25.6, 14.5],
		sapu: [[25.5, 18.5], [31.5, 18.5]],
		bahan: [25.6, 15.5]
	},
	poles: [
		[33.5, 11.5],
		[35.5, 11.5],
		[33.5, 15.5],
		[35.5, 15.5],
		[33.5, 22.5],
		[35.5, 22.5],
		[8.5, 13.5],
		[10.5, 13.5]
	],
	wires: [
		[[33.5, 11.5], [33.5, 15.5]],
		[[35.5, 11.5], [35.5, 15.5]],
		[[33.5, 11.5], [35.5, 11.5]],
		[[33.5, 15.5], [35.5, 15.5]],
		[[33.5, 15.5], [33.5, 22.5]],
		[[35.5, 15.5], [35.5, 22.5]],
		[[33.5, 22.5], [35.5, 22.5]],
		[[8.5, 13.5], [10.5, 13.5]]
	],
	bunting: [
		[[21.5, 12.5], [24.5, 12.5]],
		[[33.5, 12.5], [35.5, 12.5]],
		[[44.5, 12.5], [47.5, 12.5]],
		[[8.5, 22.5], [10.5, 22.5]],
		[[21.5, 22.5], [24.5, 22.5]]
	],
	signals: [
		{
			x: 21,
			y: 18,
			phase: 0
		},
		{
			x: 24,
			y: 21,
			phase: 0
		},
		{
			x: 24,
			y: 18,
			phase: 1
		},
		{
			x: 21,
			y: 21,
			phase: 1
		},
		{
			x: 21,
			y: 8,
			phase: 0
		},
		{
			x: 24,
			y: 10,
			phase: 0
		},
		{
			x: 24,
			y: 8,
			phase: 1
		},
		{
			x: 21,
			y: 10,
			phase: 1
		},
		{
			x: 44,
			y: 18,
			phase: 0
		},
		{
			x: 47,
			y: 21,
			phase: 0
		},
		{
			x: 47,
			y: 18,
			phase: 1
		},
		{
			x: 44,
			y: 21,
			phase: 1
		},
		{
			x: 21,
			y: 32,
			phase: 0
		},
		{
			x: 24,
			y: 34,
			phase: 0
		}
	],
	parked: [
		{
			x: 37.5,
			y: 13.5,
			color: "#d9534f"
		},
		{
			x: 40.5,
			y: 13.5,
			color: "#2a9d8f",
			flip: true
		},
		{
			x: 32.4,
			y: 15.4,
			color: "#5b7c99"
		},
		{
			x: 27.4,
			y: 16.5,
			color: "#f6d36b",
			flip: true
		},
		{
			x: 30.4,
			y: 16.4,
			color: "#8e6bbf"
		},
		{
			x: 32.4,
			y: 17.4,
			color: "#d9534f",
			flip: true
		},
		{
			x: 3.5,
			y: 17.5,
			color: "#e8794f"
		},
		{
			x: 12.5,
			y: 17.45,
			color: "#5b7c99",
			flip: true
		},
		{
			x: 14.5,
			y: 17.5,
			color: "#f6d36b"
		},
		{
			x: 2.5,
			y: 21.55,
			color: "#d9534f"
		},
		{
			x: 12.5,
			y: 21.55,
			color: "#2a9d8f",
			flip: true
		},
		{
			x: 17.5,
			y: 21.55,
			color: "#e8794f"
		},
		{
			x: 37.5,
			y: 21.55,
			color: "#8e6bbf",
			flip: true
		},
		{
			x: 50.5,
			y: 17.5,
			color: "#5b7c99"
		},
		{
			x: 27.5,
			y: 21.55,
			color: "#f6d36b"
		},
		{
			x: 42.5,
			y: 22.55,
			color: "#d9534f",
			flip: true
		},
		{
			x: 33.5,
			y: 34.5,
			color: "#2a9d8f"
		}
	],
	stalls: [
		{
			x: 38.5,
			y: 21.5,
			color: "#2c6aa0",
			label: "Angkringan Lik Man (Lesehan)",
			hours: [[16, 24], [0, 3]],
			kind: "angkringan"
		},
		{
			x: 24.5,
			y: 16.5,
			color: "#d96b27",
			label: "Angkringan Pogung",
			hours: [[17, 24], [0, 2]],
			kind: "angkringan"
		},
		{
			x: 24.5,
			y: 21.5,
			color: "#2a7f77",
			label: "Angkringan Kaliurang",
			hours: [[17, 24], [0, 2]],
			kind: "angkringan"
		},
		{
			x: 15.5,
			y: 18.5,
			color: "#c45b2c",
			label: "Angkringan Kopi Joss UGM",
			hours: [[17, 24], [0, 2]],
			kind: "angkringan"
		},
		{
			x: 43.5,
			y: 32.5,
			color: "#2c6aa0",
			label: "Angkringan Monjali",
			hours: [[17, 24], [0, 2]],
			kind: "angkringan"
		},
		{
			x: 3.5,
			y: 21.5,
			color: "#e8794f",
			label: "Gudeg Pagi Bu Tjitro",
			hours: [[5, 11]]
		},
		{
			x: 10.5,
			y: 18.5,
			color: "#2a9d8f",
			label: "Es Dawet & Lotek UGM",
			hours: [[9, 18]]
		},
		{
			x: 35.5,
			y: 10.5,
			color: "#d9534f",
			label: "Sate Klathak & Ronde",
			hours: [[17, 24], [0, 1]]
		}
	],
	juraganSpot: [27.3, 15.2],
	jumps: [
		{
			icon: "🌋",
			label: "Sawah",
			x: 22,
			y: 4
		},
		{
			icon: "🎓",
			label: "UGM",
			x: 12,
			y: 14
		},
		{
			icon: "🏮",
			label: "Angkringan",
			x: 39,
			y: 22
		},
		{
			icon: "🏛️",
			label: "Monjali",
			x: 46,
			y: 4
		}
	],
	traffic: [
		{
			id: "y1",
			kind: "motor",
			axis: "x",
			lane: 19.35,
			from: 0,
			to: 54,
			dur: 34,
			delay: 0,
			color: "#d9534f"
		},
		{
			id: "y2",
			kind: "motor",
			axis: "x",
			lane: 19.7,
			from: 0,
			to: 54,
			dur: 30,
			delay: -12,
			color: "#2a9d8f"
		},
		{
			id: "y3",
			kind: "bus",
			axis: "x",
			lane: 19.55,
			from: 0,
			to: 54,
			dur: 62,
			delay: -22,
			color: "#2f8a4e"
		},
		{
			id: "y4",
			kind: "mpv",
			axis: "x",
			lane: 19.65,
			from: 0,
			to: 54,
			dur: 52,
			delay: -35,
			color: "#5b7c99"
		},
		{
			id: "y5",
			kind: "motor",
			axis: "x",
			lane: 20.3,
			from: 0,
			to: 54,
			dur: 32,
			delay: -6,
			color: "#f6d36b",
			reverse: true
		},
		{
			id: "y6",
			kind: "sedan",
			axis: "x",
			lane: 20.6,
			from: 0,
			to: 54,
			dur: 48,
			delay: -26,
			color: "#8e6bbf",
			reverse: true
		},
		{
			id: "y7",
			kind: "becak",
			axis: "x",
			lane: 20.45,
			from: 0,
			to: 54,
			dur: 96,
			delay: -40,
			color: "#e8794f",
			reverse: true
		},
		{
			id: "y8",
			kind: "bus",
			axis: "x",
			lane: 20.4,
			from: 0,
			to: 54,
			dur: 66,
			delay: -50,
			color: "#2f8a4e",
			reverse: true
		},
		{
			id: "y9",
			kind: "angkot",
			axis: "x",
			lane: 19.5,
			from: 0,
			to: 54,
			dur: 70,
			delay: -8,
			color: "#2a9d8f"
		},
		{
			id: "y32",
			kind: "sepeda",
			axis: "x",
			lane: 19.82,
			from: 0,
			to: 34,
			dur: 56,
			delay: -17,
			color: "#1d4ed8"
		},
		{
			id: "y33",
			kind: "andong",
			axis: "x",
			lane: 20.52,
			from: 0,
			to: 54,
			dur: 118,
			delay: -64,
			color: "#a9783f"
		},
		{
			id: "y10",
			kind: "motor",
			axis: "x",
			lane: 9.3,
			from: 22,
			to: 54,
			dur: 24,
			delay: -3,
			color: "#1f8f4f"
		},
		{
			id: "y11",
			kind: "mpv",
			axis: "x",
			lane: 9.7,
			from: 22,
			to: 54,
			dur: 40,
			delay: -15,
			color: "#e8794f",
			reverse: true
		},
		{
			id: "y12",
			kind: "becak",
			axis: "x",
			lane: 9.5,
			from: 22,
			to: 54,
			dur: 78,
			delay: -33,
			color: "#3b9585"
		},
		{
			id: "y13",
			kind: "motor",
			axis: "x",
			lane: 33.3,
			from: 0,
			to: 54,
			dur: 34,
			delay: -9,
			color: "#f6d36b"
		},
		{
			id: "y14",
			kind: "sedan",
			axis: "x",
			lane: 33.7,
			from: 0,
			to: 54,
			dur: 54,
			delay: -28,
			color: "#5b7c99",
			reverse: true
		},
		{
			id: "y15",
			kind: "angkot",
			axis: "x",
			lane: 33.6,
			from: 0,
			to: 54,
			dur: 64,
			delay: -30,
			color: "#e76f51",
			reverse: true
		},
		{
			id: "y16",
			kind: "motor",
			axis: "y",
			lane: 22.35,
			from: 0,
			to: 40,
			dur: 30,
			delay: -4,
			color: "#d9534f"
		},
		{
			id: "y17",
			kind: "mpv",
			axis: "y",
			lane: 22.65,
			from: 0,
			to: 40,
			dur: 46,
			delay: -18,
			color: "#3b9585"
		},
		{
			id: "y18",
			kind: "bus",
			axis: "y",
			lane: 22.5,
			from: 0,
			to: 40,
			dur: 60,
			delay: -34,
			color: "#2f8a4e"
		},
		{
			id: "y19",
			kind: "motor",
			axis: "y",
			lane: 23.35,
			from: 0,
			to: 40,
			dur: 28,
			delay: -9,
			color: "#f6d36b",
			reverse: true
		},
		{
			id: "y20",
			kind: "sedan",
			axis: "y",
			lane: 23.65,
			from: 0,
			to: 40,
			dur: 44,
			delay: -24,
			color: "#8e6bbf",
			reverse: true
		},
		{
			id: "y21",
			kind: "andong",
			axis: "y",
			lane: 23.5,
			from: 0,
			to: 40,
			dur: 110,
			delay: -50,
			color: "#a9783f",
			reverse: true
		},
		{
			id: "y22",
			kind: "angkot",
			axis: "y",
			lane: 22.45,
			from: 0,
			to: 40,
			dur: 68,
			delay: -42,
			color: "#2a9d8f"
		},
		{
			id: "y23",
			kind: "sedan",
			axis: "y",
			lane: 45.35,
			from: 9,
			to: 40,
			dur: 36,
			delay: -2,
			color: "#3b6ea5"
		},
		{
			id: "y24",
			kind: "motor",
			axis: "y",
			lane: 45.65,
			from: 9,
			to: 40,
			dur: 24,
			delay: -15,
			color: "#1f8f4f"
		},
		{
			id: "y25",
			kind: "mpv",
			axis: "y",
			lane: 46.35,
			from: 9,
			to: 40,
			dur: 44,
			delay: -21,
			color: "#e8794f",
			reverse: true
		},
		{
			id: "y26",
			kind: "motor",
			axis: "y",
			lane: 46.65,
			from: 9,
			to: 40,
			dur: 26,
			delay: -11,
			color: "#d9534f",
			reverse: true
		},
		{
			id: "y27",
			kind: "motor",
			axis: "y",
			lane: 34.3,
			from: 9,
			to: 26,
			dur: 24,
			delay: -3,
			color: "#2a9d8f"
		},
		{
			id: "y28",
			kind: "motor",
			axis: "y",
			lane: 34.7,
			from: 9,
			to: 26,
			dur: 26,
			delay: -14,
			color: "#f6d36b",
			reverse: true
		},
		{
			id: "y29",
			kind: "becak",
			axis: "y",
			lane: 34.5,
			from: 9,
			to: 26,
			dur: 84,
			delay: -38,
			color: "#8e6bbf"
		},
		{
			id: "y30",
			kind: "motor",
			axis: "y",
			lane: 9.3,
			from: 11,
			to: 23,
			dur: 22,
			delay: -6,
			color: "#d9534f"
		},
		{
			id: "y31",
			kind: "becak",
			axis: "y",
			lane: 9.6,
			from: 11,
			to: 23,
			dur: 66,
			delay: -19,
			color: "#e8794f",
			reverse: true
		},
		{
			id: "y34",
			kind: "sepeda",
			axis: "y",
			lane: 9.45,
			from: 11,
			to: 23,
			dur: 38,
			delay: -11,
			color: "#0f766e"
		}
	],
	crossings: {
		x: [
			[9, 10],
			[22, 24],
			[34, 35],
			[45, 47]
		],
		y: [
			[9, 10],
			[19, 21],
			[33, 34]
		]
	},
	busStops: [
		16.5,
		29.5,
		41.5
	],
	paint(fill) {
		fill(0, 0, 21, 10, "w");
		fill(25, 0, 29, 8, "w");
		fill(0, 28, 21, 12, "w");
		fill(5, 2, 7, 5, "s");
		fill(6, 3, 5, 3, "~");
		fill(42, 1, 9, 6, "p");
		fill(0, 10, 21, 8, "c");
		fill(15, 13, 6, 5, "p");
		fill(1, 21, 7, 3, "p");
		fill(39, 24, 5, 3, "p");
		fill(25, 35, 5, 3, "g");
		fill(8, 11, 1, 13, "=");
		fill(10, 11, 1, 13, "=");
		fill(21, 0, 1, 24, "=");
		fill(24, 0, 1, 24, "=");
		fill(21, 28, 1, 12, "=");
		fill(24, 28, 1, 12, "=");
		fill(33, 9, 1, 18, "=");
		fill(35, 9, 1, 18, "=");
		fill(44, 9, 1, 18, "=");
		fill(47, 9, 1, 18, "=");
		fill(44, 31, 1, 9, "=");
		fill(47, 31, 1, 9, "=");
		fill(21, 8, 33, 1, "=");
		fill(21, 10, 33, 1, "=");
		fill(0, 18, 54, 1, "=");
		fill(0, 21, 54, 1, "=");
		fill(0, 32, 54, 1, "=");
		fill(0, 34, 54, 1, "=");
		fill(22, 9, 32, 1, "#");
		fill(0, 19, 54, 2, "#");
		fill(0, 33, 54, 1, "#");
		fill(9, 11, 1, 13, "#");
		fill(22, 0, 2, 24, "#");
		fill(22, 28, 2, 12, "#");
		fill(34, 9, 1, 18, "#");
		fill(45, 9, 2, 18, "#");
		fill(45, 31, 2, 9, "#");
		fill(0, 24, 29, 1, "s");
		fill(0, 27, 27, 1, "s");
		fill(26, 27, 1, 4, "s");
		fill(29, 24, 1, 4, "s");
		fill(29, 27, 25, 1, "s");
		fill(27, 30, 27, 1, "s");
		fill(0, 25, 28, 2, "~");
		fill(27, 25, 2, 5, "~");
		fill(27, 28, 27, 2, "~");
	},
	specialWalkers: [[
		"bakso",
		3,
		18,
		{
			kind: "pedagang",
			shirt: "#2a9d8f",
			crowd: .1,
			hours: [[10, 22]]
		}
	], [
		"wedang",
		36,
		21,
		{
			kind: "pedagang",
			shirt: "#8a5a3c",
			crowd: .1,
			hours: [[17, 24]]
		}
	]],
	ambient({ runs, walkerOf, idle }) {
		const out = [];
		const west = runs.filter((r) => r.axis === "x" && (r.fixed === 18 || r.fixed === 21) && r.a <= 12).sort((p, q) => q.b - q.a - (p.b - p.a));
		const kampusHours = [
			[7, 9.5],
			[12, 13.5],
			[15.5, 17.5]
		];
		west.slice(0, 2).forEach((r, i) => {
			for (let k = 0; k < 3; k++) out.push(walkerOf(`mhs${i}_${k}`, r, 31 + k * 6 + i, {
				kind: "mahasiswa",
				shirt: "#2c5d8a",
				hours: kampusHours,
				crowd: void 0,
				dur: 20 + k * 4,
				delay: -k * 7
			}));
		});
		out.push(idle("ojol1", "ojol", 20.5, 17.6, -1, {
			hours: [[6, 22]],
			crowd: .1
		}));
		out.push(idle("ojol2", "ojol", 24.5, 22.4, 1, {
			hours: [[7, 22]],
			crowd: .3,
			shirt: "#2f7d4f"
		}));
		out.push(idle("ojol3", "ojol", 35.5, 34.4, 1, {
			hours: [[8, 22]],
			crowd: .25,
			shirt: "#1f8f4f"
		}));
		out.push(idle("asongan1", "asongan", 24.6, 17.7, -1, {
			hours: [[7, 21]],
			crowd: .45,
			shirt: "#e76f51"
		}));
		out.push(idle("asongan2", "asongan", 43.5, 21.4, 1, {
			hours: [[8, 20]],
			crowd: .4,
			shirt: "#5b9bd5"
		}));
		out.push(idle("ngkr1", "mahasiswa", 39.4, 24.3, 1, {
			hours: [[17, 24], [0, 2]],
			crowd: 0,
			shirt: "#2c5d8a"
		}));
		out.push(idle("ngkr2", "mahasiswa", 40.3, 24.4, -1, {
			hours: [[17, 24], [0, 2]],
			crowd: 0,
			shirt: "#e8794f"
		}));
		out.push(idle("ngkr3", "mahasiswa", 41.2, 24.2, -1, {
			hours: [[18, 24], [0, 2]],
			crowd: .1,
			shirt: "#2f7d4f"
		}));
		return out;
	}
};
/** Pohon peneduh otomatis: rumput/taman tepi trotoar + pohon kelapa jarang di pematang sawah. */
function autoTrees(spec) {
	const g = gridOf(spec);
	const solid = solidOf(spec);
	const taken = /* @__PURE__ */ new Set();
	const mark = (x, y) => {
		taken.add(`${Math.floor(x)},${Math.floor(y)}`);
	};
	spec.poles.forEach(([x, y]) => mark(x, y));
	spec.stalls.forEach((s) => mark(s.x, s.y));
	spec.signals.forEach((s) => mark(s.x, s.y));
	spec.parked.forEach((p) => mark(p.x, p.y));
	const near = (x, y, ch = "=") => [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	].some(([dx, dy]) => g[y + dy]?.[x + dx] === ch);
	const out = [];
	for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
		const c = g[y][x];
		if (c !== "." && c !== "p" && c !== "w" || taken.has(`${x},${y}`)) continue;
		if (solid.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d)) continue;
		const h = tileHash(x, y, 3);
		if (c === "." && near(x, y) && h % 5 === 0 || c === "p" && h % 4 === 0) out.push([x, y]);
		else if (c === "w" && (near(x, y, "s") || near(x, y, "=")) && h % 9 === 0) out.push([x, y]);
	}
	return out;
}
const YOGYAKARTA_SPEC = {
	...core,
	trees: autoTrees(core)
};
const JAKARTA_SPEC = {
	id: "jakarta",
	districtName: "Setiabudi – SCBD – Tebet, Jakarta Selatan",
	features: {
		busway: true,
		mrt: true,
		cfd: true,
		nightMarket: true,
		flood: true,
		north: true
	},
	kostSpot: {
		x: 11,
		y: 9,
		d: 2
	},
	lots: [
		{
			id: "lot_belakang",
			x: 11,
			y: 7,
			w: 2,
			d: 2,
			name: "Tanah belakang kost",
			price: 4e7
		},
		{
			id: "lot_pojok",
			x: 11,
			y: 21,
			w: 2,
			d: 2,
			name: "Tanah pojok gang",
			price: 75e6
		},
		{
			id: "lot_ujung",
			x: 14,
			y: 20,
			w: 2,
			d: 3,
			name: "Tanah ujung gang",
			price: 6e7
		},
		{
			id: "lot_c1",
			x: 23,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Blok C1",
			price: 45e6
		},
		{
			id: "lot_c2",
			x: 26,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Blok C2",
			price: 48e6
		},
		{
			id: "lot_c3",
			x: 33,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Blok C3",
			price: 52e6
		},
		{
			id: "lot_c4",
			x: 36,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Blok C4",
			price: 58e6
		},
		{
			id: "lot_d1",
			x: 45,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Rasuna 1",
			price: 85e6
		},
		{
			id: "lot_d2",
			x: 48,
			y: 1,
			w: 2,
			d: 2,
			name: "Kavling Rasuna 2",
			price: 95e6
		},
		{
			id: "lot_tebet1",
			x: 11,
			y: 37,
			w: 2,
			d: 2,
			name: "Kavling Tebet Barat",
			price: 7e7
		},
		{
			id: "lot_tebet2",
			x: 14,
			y: 37,
			w: 2,
			d: 2,
			name: "Kavling Tebet Tengah",
			price: 78e6
		},
		{
			id: "lot_tebet3",
			x: 45,
			y: 37,
			w: 2,
			d: 2,
			name: "Kavling Mega Kuningan",
			price: 115e6
		},
		{
			id: "lot_utara1",
			x: 3,
			y: 2,
			w: 2,
			d: 2,
			name: "Kavling Menteng Utara",
			price: 105e6,
			requiresNorth: true
		},
		{
			id: "lot_utara2",
			x: 13,
			y: 2,
			w: 2,
			d: 2,
			name: "Kavling Boulevard Utara",
			price: 125e6,
			requiresNorth: true
		}
	],
	parking: {
		x: 16,
		y: 9,
		w: 2,
		d: 2
	},
	buildings: [
		{
			id: "lk1",
			type: "locked",
			x: 0,
			y: 0,
			w: 2,
			d: 2,
			h: 70,
			wall: "#4a5058"
		},
		{
			id: "lk2",
			type: "locked",
			x: 3,
			y: 0,
			w: 3,
			d: 2,
			h: 52,
			wall: "#454b53"
		},
		{
			id: "lk3",
			type: "locked",
			x: 7,
			y: 0,
			w: 2,
			d: 3,
			h: 84,
			wall: "#4a5058"
		},
		{
			id: "lk4",
			type: "locked",
			x: 10,
			y: 0,
			w: 2,
			d: 2,
			h: 60,
			wall: "#41474f"
		},
		{
			id: "lk5",
			type: "locked",
			x: 0,
			y: 3,
			w: 3,
			d: 1,
			h: 36,
			wall: "#525a63"
		},
		{
			id: "lk6",
			type: "locked",
			x: 13,
			y: 0,
			w: 3,
			d: 2,
			h: 66,
			wall: "#454b53"
		},
		{
			id: "lk7",
			type: "locked",
			x: 16,
			y: 1,
			w: 2,
			d: 2,
			h: 48,
			wall: "#4a5058"
		},
		{
			id: "h1",
			type: "house",
			x: 0,
			y: 7,
			w: 2,
			d: 2,
			h: 16,
			wall: "#e8c58c",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "h2",
			type: "house",
			x: 3,
			y: 7,
			w: 2,
			d: 2,
			h: 18,
			wall: "#c9d9e8",
			roof: "#e67e22"
		},
		{
			id: "h3",
			type: "house",
			x: 6,
			y: 7,
			w: 1,
			d: 2,
			h: 14,
			wall: "#f0d6c0",
			roof: "#d35400"
		},
		{
			id: "rv1",
			type: "rival",
			x: 0,
			y: 10,
			w: 2,
			d: 2,
			h: 26,
			wall: "#f1e3c8",
			roof: "#8e6bbf",
			label: "Kost Pak Joko",
			sub: "Saingan"
		},
		{
			id: "h4",
			type: "house",
			x: 3,
			y: 10,
			w: 2,
			d: 2,
			h: 16,
			wall: "#d9e8c9",
			roof: "#2e8b6a",
			tin: true
		},
		{
			id: "h5",
			type: "house",
			x: 6,
			y: 10,
			w: 1,
			d: 2,
			h: 15,
			wall: "#e5d4f0",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "rv3",
			type: "rival",
			x: 14,
			y: 7,
			w: 2,
			d: 2,
			h: 26,
			wall: "#ece0c6",
			roof: "#3b6ea5",
			label: "Kost Putri Melati Indah",
			sub: "Saingan"
		},
		{
			id: "h6",
			type: "house",
			x: 17,
			y: 7,
			w: 1,
			d: 2,
			h: 14,
			wall: "#c9d9e8",
			roof: "#2e8b6a"
		},
		{
			id: "warteg",
			type: "shop",
			x: 16,
			y: 12,
			w: 2,
			d: 1,
			h: 12,
			wall: "#cfe8dd",
			roof: "#e8794f",
			label: "Warteg Bahari"
		},
		{
			id: "ronda",
			type: "house",
			x: 13,
			y: 12,
			w: 1,
			d: 1,
			h: 10,
			wall: "#e8d9b0",
			roof: "#7a5233",
			label: "Pos Ronda"
		},
		{
			id: "bb1",
			type: "billboard",
			x: 6,
			y: 12,
			w: 1,
			d: 1,
			h: 46,
			wall: "#e9c46a"
		},
		{
			id: "bb2",
			type: "billboard",
			x: 36,
			y: 13,
			w: 1,
			d: 1,
			h: 46,
			wall: "#2a9d8f"
		},
		{
			id: "halte1",
			type: "halte",
			x: 14,
			y: 17,
			w: 3,
			d: 1,
			h: 10,
			wall: "#bfe0ee",
			label: "Halte Setiabudi"
		},
		{
			id: "halte2",
			type: "halte",
			x: 24,
			y: 13,
			w: 3,
			d: 1,
			h: 10,
			wall: "#bfe0ee",
			label: "Halte Karet"
		},
		{
			id: "jpo1",
			type: "jpo",
			x: 12,
			y: 13,
			w: 1,
			d: 5,
			h: 18,
			wall: "#d9dde2",
			label: "JPO"
		},
		{
			id: "jpo2",
			type: "jpo",
			x: 28,
			y: 13,
			w: 1,
			d: 5,
			h: 18,
			wall: "#d9dde2"
		},
		{
			id: "mrt",
			type: "mrt",
			x: 23,
			y: 7,
			w: 4,
			d: 2,
			h: 16,
			wall: "#e6edf2",
			label: "MRT Setiabudi",
			sub: "Stasiun"
		},
		{
			id: "tugu",
			type: "monumen",
			x: 25,
			y: 10,
			w: 2,
			d: 2,
			h: 76,
			wall: "#d8d2c2",
			label: "Tugu Selamat Datang"
		},
		{
			id: "tw0",
			type: "tower",
			x: 27,
			y: 7,
			w: 2,
			d: 2,
			h: 92,
			wall: "#6f93ad",
			label: "Menara Setiabudi"
		},
		{
			id: "bb3",
			type: "billboard",
			x: 26,
			y: 17,
			w: 1,
			d: 1,
			h: 46,
			wall: "#d9534f"
		},
		{
			id: "tw3",
			type: "tower",
			x: 32,
			y: 7,
			w: 3,
			d: 3,
			h: 126,
			wall: "#5d7f99",
			label: "Menara Kuningan"
		},
		{
			id: "tw4",
			type: "tower",
			x: 36,
			y: 7,
			w: 3,
			d: 3,
			h: 146,
			wall: "#7b8fa3"
		},
		{
			id: "flat1",
			type: "flat",
			x: 32,
			y: 11,
			w: 3,
			d: 2,
			h: 58,
			wall: "#f2c6c2",
			roof: void 0,
			label: "Rusun Setiabudi"
		},
		{
			id: "tw7",
			type: "tower",
			x: 36,
			y: 11,
			w: 2,
			d: 2,
			h: 98,
			wall: "#8aa9bd"
		},
		{
			id: "ruko1",
			type: "ruko",
			x: 0,
			y: 18,
			w: 2,
			d: 1,
			h: 36,
			wall: "#f4c7a1",
			label: "Ruko Sudirman"
		},
		{
			id: "ruko2",
			type: "ruko",
			x: 2,
			y: 18,
			w: 2,
			d: 1,
			h: 36,
			wall: "#bfe0d6"
		},
		{
			id: "sd",
			type: "school",
			x: 4,
			y: 18,
			w: 3,
			d: 2,
			h: 24,
			wall: "#d7c8e6",
			roof: "#3b6ea5",
			label: "SD Negeri 07"
		},
		{
			id: "h7",
			type: "house",
			x: 4,
			y: 21,
			w: 2,
			d: 2,
			h: 16,
			wall: "#f0d6c0",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "h8",
			type: "house",
			x: 6,
			y: 21,
			w: 1,
			d: 2,
			h: 14,
			wall: "#c9d9e8",
			roof: "#e67e22",
			tin: true
		},
		{
			id: "masjid",
			type: "masjid",
			x: 11,
			y: 18,
			w: 4,
			d: 2,
			h: 20,
			wall: "#f3efe2",
			label: "Masjid Al-Ikhlas"
		},
		{
			id: "pasar",
			type: "shop",
			x: 16,
			y: 21,
			w: 3,
			d: 2,
			h: 14,
			wall: "#f6efe0",
			roof: void 0,
			label: "Pasar Rakyat"
		},
		{
			id: "rusun",
			type: "flat",
			x: 16,
			y: 18,
			w: 3,
			d: 2,
			h: 44,
			wall: "#bcd7ec",
			label: "Rusun Gang Mawar"
		},
		{
			id: "mall",
			type: "mall",
			x: 23,
			y: 18,
			w: 5,
			d: 3,
			h: 36,
			wall: "#c9d2da",
			label: "Plaza Setiabudi",
			sub: "Mal"
		},
		{
			id: "bioskop",
			type: "cinema",
			x: 23,
			y: 21,
			w: 3,
			d: 2,
			h: 26,
			wall: "#b9c7d1",
			label: "Bioskop & Foodcourt",
			sub: "Level 10 • Rp 250jt"
		},
		{
			id: "kampus",
			type: "campus",
			x: 32,
			y: 20,
			w: 4,
			d: 3,
			h: 40,
			wall: "#ece0c6",
			label: "Universitas Nusantara",
			sub: "Blok B"
		},
		{
			id: "rv2",
			type: "rival",
			x: 36,
			y: 20,
			w: 2,
			d: 2,
			h: 34,
			wall: "#e6d5ef",
			roof: "#8e6bbf",
			label: "Griya Anyar",
			sub: "Saingan"
		},
		{
			id: "tw5",
			type: "tower",
			x: 32,
			y: 18,
			w: 3,
			d: 2,
			h: 112,
			wall: "#6a8aa4"
		},
		{
			id: "tw6",
			type: "tower",
			x: 36,
			y: 18,
			w: 3,
			d: 2,
			h: 100,
			wall: "#7f97ab"
		},
		{
			id: "arsip",
			type: "kolonial",
			x: 38,
			y: 0,
			w: 2,
			d: 3,
			h: 34,
			wall: "#efe4c8",
			label: "Gedung Arsip Tua",
			sub: "Bangunan kolonial"
		},
		{
			id: "jembatan",
			type: "bridge",
			x: 20,
			y: 26,
			w: 2,
			d: 5,
			h: 6,
			wall: "#c9b79a",
			label: "Jembatan",
			sub: "Level 14 • Rp 1,2M"
		},
		{
			id: "jembatan_timur",
			type: "bridge",
			x: 42,
			y: 26,
			w: 2,
			d: 5,
			h: 6,
			wall: "#c9b79a",
			label: "Jembatan Rasuna"
		},
		{
			id: "tw8",
			type: "tower",
			x: 51,
			y: 0,
			w: 3,
			d: 3,
			h: 158,
			wall: "#56758f",
			label: "Menara SCBD"
		},
		{
			id: "tw9",
			type: "tower",
			x: 45,
			y: 7,
			w: 3,
			d: 3,
			h: 138,
			wall: "#6687a1",
			label: "Menara Rasuna"
		},
		{
			id: "tw10",
			type: "tower",
			x: 49,
			y: 7,
			w: 3,
			d: 3,
			h: 164,
			wall: "#4d6b82",
			label: "Wisma Nusantara"
		},
		{
			id: "flat2",
			type: "flat",
			x: 50,
			y: 11,
			w: 3,
			d: 2,
			h: 68,
			wall: "#e8d2be",
			label: "Apartemen Rasuna"
		},
		{
			id: "halte3",
			type: "halte",
			x: 45,
			y: 17,
			w: 3,
			d: 1,
			h: 10,
			wall: "#bfe0ee",
			label: "Halte Rasuna Said"
		},
		{
			id: "jpo3",
			type: "jpo",
			x: 49,
			y: 13,
			w: 1,
			d: 5,
			h: 18,
			wall: "#d9dde2",
			label: "JPO Rasuna"
		},
		{
			id: "bb4",
			type: "billboard",
			x: 45,
			y: 13,
			w: 1,
			d: 1,
			h: 48,
			wall: "#e76f51"
		},
		{
			id: "mall2",
			type: "mall",
			x: 45,
			y: 18,
			w: 4,
			d: 3,
			h: 40,
			wall: "#d3dce3",
			label: "SCBD Gallery",
			sub: "Mal"
		},
		{
			id: "tw11",
			type: "tower",
			x: 50,
			y: 18,
			w: 3,
			d: 3,
			h: 122,
			wall: "#6f8ea6",
			label: "Menara Mega"
		},
		{
			id: "ruko3",
			type: "ruko",
			x: 45,
			y: 21,
			w: 2,
			d: 2,
			h: 36,
			wall: "#f3d1b0",
			label: "Kafe Rasuna"
		},
		{
			id: "ruko4",
			type: "ruko",
			x: 48,
			y: 21,
			w: 2,
			d: 2,
			h: 36,
			wall: "#c7e3da"
		},
		{
			id: "kolonial2",
			type: "kolonial",
			x: 51,
			y: 21,
			w: 3,
			d: 2,
			h: 32,
			wall: "#f0e6cc",
			label: "Balai Budaya",
			sub: "Bangunan kolonial"
		},
		{
			id: "ruko5",
			type: "ruko",
			x: 1,
			y: 32,
			w: 2,
			d: 2,
			h: 34,
			wall: "#f4c7a1",
			label: "Kuliner Tebet"
		},
		{
			id: "ruko6",
			type: "ruko",
			x: 4,
			y: 32,
			w: 2,
			d: 2,
			h: 34,
			wall: "#cfe8dd"
		},
		{
			id: "shop_tebet",
			type: "shop",
			x: 7,
			y: 32,
			w: 3,
			d: 2,
			h: 14,
			wall: "#f6e7c8",
			roof: "#e8794f",
			label: "Pasar Tebet"
		},
		{
			id: "h9",
			type: "house",
			x: 11,
			y: 32,
			w: 2,
			d: 2,
			h: 16,
			wall: "#e8c58c",
			roof: "#c0392b",
			tin: true
		},
		{
			id: "h10",
			type: "house",
			x: 14,
			y: 32,
			w: 2,
			d: 2,
			h: 18,
			wall: "#c9d9e8",
			roof: "#2e8b6a"
		},
		{
			id: "h11",
			type: "house",
			x: 17,
			y: 32,
			w: 2,
			d: 2,
			h: 16,
			wall: "#f0d6c0",
			roof: "#d35400"
		},
		{
			id: "flat3",
			type: "flat",
			x: 34,
			y: 32,
			w: 3,
			d: 2,
			h: 52,
			wall: "#d9e4ec",
			label: "Apartemen Tebet"
		},
		{
			id: "ruko7",
			type: "ruko",
			x: 38,
			y: 32,
			w: 2,
			d: 2,
			h: 36,
			wall: "#e5d4f0",
			label: "Ruko Tebet Timur"
		},
		{
			id: "tw12",
			type: "tower",
			x: 45,
			y: 32,
			w: 3,
			d: 2,
			h: 96,
			wall: "#6c8ca3",
			label: "Menara Selatan"
		},
		{
			id: "flat4",
			type: "flat",
			x: 49,
			y: 32,
			w: 3,
			d: 2,
			h: 60,
			wall: "#f2d3c2",
			label: "Rusun Rasuna"
		},
		{
			id: "sd2",
			type: "school",
			x: 6,
			y: 37,
			w: 3,
			d: 2,
			h: 24,
			wall: "#d7c8e6",
			roof: "#3b6ea5",
			label: "SMA Negeri 26"
		},
		{
			id: "h12",
			type: "house",
			x: 17,
			y: 37,
			w: 2,
			d: 2,
			h: 16,
			wall: "#d9e8c9",
			roof: "#2e8b6a"
		},
		{
			id: "masjid2",
			type: "masjid",
			x: 35,
			y: 37,
			w: 4,
			d: 2,
			h: 22,
			wall: "#f3efe2",
			label: "Masjid Agung Tebet"
		},
		{
			id: "kolonial3",
			type: "kolonial",
			x: 48,
			y: 37,
			w: 3,
			d: 2,
			h: 30,
			wall: "#efe4c8",
			label: "Museum Menteng",
			sub: "Bangunan kolonial"
		},
		{
			id: "h13",
			type: "house",
			x: 52,
			y: 37,
			w: 2,
			d: 2,
			h: 18,
			wall: "#f0d6c0",
			roof: "#c0392b"
		}
	],
	trees: [
		[1, 12],
		[3, 12],
		[5, 12],
		[12, 11],
		[15, 12],
		[11, 12],
		[13, 7],
		[13, 8],
		[18, 8],
		[18, 10],
		[18, 11],
		[23, 10],
		[24, 11],
		[28, 10],
		[28, 11],
		[7, 19],
		[3, 23],
		[7, 20],
		[12, 20],
		[13, 22],
		[19, 19],
		[19, 21],
		[39, 22],
		[25, 3],
		[28, 3],
		[35, 3],
		[39, 3],
		[31, 2],
		[24, 12],
		[39, 12],
		[39, 20],
		[3, 13],
		[16, 13],
		[23, 13],
		[34, 13],
		[5, 17],
		[24, 17],
		[37, 17],
		[46, 11],
		[48, 10],
		[48, 12],
		[49, 11],
		[47, 3],
		[50, 3],
		[53, 10],
		[53, 12],
		[47, 13],
		[52, 13],
		[51, 17],
		[24, 32],
		[26, 33],
		[29, 32],
		[31, 33],
		[24, 38],
		[27, 37],
		[29, 38],
		[32, 37],
		[33, 39],
		[10, 32],
		[16, 33],
		[39, 38],
		[40, 32],
		[48, 33],
		[52, 32],
		[10, 38],
		[16, 39],
		[47, 39]
	],
	landmarks: [
		{
			id: "cross",
			x: 21,
			y: 15.5,
			z: 6,
			text: "PERSIMPANGAN SETIABUDI",
			tone: "dark"
		},
		{
			id: "sudirman",
			x: 5,
			y: 15.5,
			z: 6,
			text: "JL. JEND. SUDIRMAN",
			tone: "dark"
		},
		{
			id: "gang",
			x: 9.5,
			y: 11,
			z: 6,
			text: "GANG MAWAR",
			tone: "green"
		},
		{
			id: "kanal",
			x: 8,
			y: 28,
			z: 4,
			text: "KANAL BANJIR",
			tone: "blue"
		},
		{
			id: "cbd",
			x: 35.5,
			y: 12.6,
			z: 6,
			text: "KAWASAN BISNIS",
			tone: "red"
		},
		{
			id: "taman",
			x: 25.5,
			y: 9.4,
			z: 8,
			text: "TAMAN TUGU",
			tone: "green"
		},
		{
			id: "lapangan",
			x: 2,
			y: 20.5,
			z: 4,
			text: "LAPANGAN",
			tone: "green"
		},
		{
			id: "blokc",
			x: 30.5,
			y: 1.2,
			z: 20,
			text: "BLOK C",
			tone: "red"
		},
		{
			id: "baru",
			x: 9,
			y: 2,
			z: 100,
			text: "KAWASAN BARU • SEGERA HADIR",
			tone: "lock"
		},
		{
			id: "rasuna",
			x: 43,
			y: 15.5,
			z: 6,
			text: "JL. H.R. RASUNA SAID",
			tone: "dark"
		},
		{
			id: "scbd",
			x: 49,
			y: 11.2,
			z: 8,
			text: "DISTRIK SCBD TIMUR",
			tone: "red"
		},
		{
			id: "tebet",
			x: 12,
			y: 35.5,
			z: 6,
			text: "JL. TEBET RAYA",
			tone: "dark"
		},
		{
			id: "ecopark",
			x: 28,
			y: 37.8,
			z: 6,
			text: "TAMAN TEBET ECO PARK",
			tone: "green"
		}
	],
	guardPost: {
		x: 14,
		y: 12
	},
	staffSpots: {
		satpam: [14.55, 11.5],
		pengelola: [15.55, 11.5],
		tukang: [12.5, 12.5],
		/** Tukang kebersihan menyapu trotoar di depan kost, bolak-balik. */
		sapu: [[13.3, 13.5], [15.6, 13.5]],
		/** Tumpukan bahan bangunan saat ada proyek. */
		bahan: [11.5, 11.5]
	},
	poles: [
		[8.5, 7.5],
		[8.5, 11.5],
		[10.5, 7.5],
		[10.5, 11.5],
		[8.5, 18.5],
		[8.5, 21.5],
		[10.5, 18.5],
		[10.5, 21.5]
	],
	wires: [
		[[8.5, 7.5], [8.5, 11.5]],
		[[10.5, 7.5], [10.5, 11.5]],
		[[8.5, 7.5], [10.5, 7.5]],
		[[8.5, 11.5], [10.5, 11.5]],
		[[8.5, 18.5], [8.5, 21.5]],
		[[10.5, 18.5], [10.5, 21.5]],
		[[8.5, 18.5], [10.5, 18.5]],
		[[8.5, 21.5], [10.5, 21.5]],
		[[10.5, 11.5], [10.5, 18.5]],
		[[8.5, 11.5], [8.5, 18.5]]
	],
	bunting: [
		[[19.5, 9.5], [22.5, 9.5]],
		[[19.5, 20.5], [22.5, 20.5]],
		[[29.5, 9.5], [31.5, 9.5]],
		[[41.5, 9.5], [44.5, 9.5]],
		[[19.5, 32.5], [22.5, 32.5]]
	],
	signals: [
		{
			x: 19,
			y: 13,
			phase: 0
		},
		{
			x: 22,
			y: 17,
			phase: 0
		},
		{
			x: 22,
			y: 13,
			phase: 1
		},
		{
			x: 19,
			y: 17,
			phase: 1
		},
		{
			x: 29,
			y: 13,
			phase: 1
		},
		{
			x: 31,
			y: 17,
			phase: 1
		},
		{
			x: 31,
			y: 13,
			phase: 0
		},
		{
			x: 29,
			y: 17,
			phase: 0
		},
		{
			x: 8,
			y: 13,
			phase: 0
		},
		{
			x: 10,
			y: 17,
			phase: 0
		},
		{
			x: 41,
			y: 13,
			phase: 0
		},
		{
			x: 44,
			y: 17,
			phase: 0
		},
		{
			x: 44,
			y: 13,
			phase: 1
		},
		{
			x: 41,
			y: 17,
			phase: 1
		},
		{
			x: 19,
			y: 34,
			phase: 0
		},
		{
			x: 22,
			y: 36,
			phase: 0
		},
		{
			x: 41,
			y: 34,
			phase: 0
		},
		{
			x: 44,
			y: 36,
			phase: 0
		}
	],
	parked: [
		{
			x: 2.5,
			y: 9.55,
			color: "#d9534f"
		},
		{
			x: 5.5,
			y: 9.6,
			color: "#2a9d8f",
			flip: true
		},
		{
			x: 2.4,
			y: 12.55,
			color: "#5b7c99"
		},
		{
			x: 6.4,
			y: 9.4,
			color: "#f6d36b"
		},
		{
			x: 13.5,
			y: 11.6,
			color: "#8e6bbf"
		},
		{
			x: 16.5,
			y: 11.6,
			color: "#d9534f",
			flip: true
		},
		{
			x: 18.5,
			y: 9.55,
			color: "#2a9d8f"
		},
		{
			x: 4.5,
			y: 20.55,
			color: "#e8794f"
		},
		{
			x: 6.5,
			y: 20.5,
			color: "#3b9585",
			flip: true
		},
		{
			x: 17.5,
			y: 20.55,
			color: "#5b7c99"
		},
		{
			x: 35.5,
			y: 12.5,
			color: "#f6d36b"
		},
		{
			x: 26.5,
			y: 12.5,
			color: "#d9534f"
		},
		{
			x: 45.5,
			y: 12.5,
			color: "#2a9d8f"
		},
		{
			x: 47.5,
			y: 22.5,
			color: "#e8794f",
			flip: true
		},
		{
			x: 3.5,
			y: 33.5,
			color: "#5b7c99"
		},
		{
			x: 13.5,
			y: 33.5,
			color: "#d9534f",
			flip: true
		},
		{
			x: 37.5,
			y: 33.5,
			color: "#f6d36b"
		},
		{
			x: 52.5,
			y: 33.5,
			color: "#8e6bbf"
		}
	],
	stalls: [
		{
			x: 11.5,
			y: 6,
			color: "#e8794f",
			label: "Nasi uduk",
			hours: [[5, 11]]
		},
		{
			x: 28.5,
			y: 12.5,
			color: "#2a9d8f",
			label: "Kopi",
			hours: [[6, 23]]
		},
		{
			x: 22.5,
			y: 22.5,
			color: "#d9534f",
			label: "Sate malam",
			hours: [[17, 24], [0, 1]]
		},
		{
			x: 47.5,
			y: 12.5,
			color: "#e8794f",
			label: "Es kopi SCBD",
			hours: [[7, 21]]
		},
		{
			x: 25.5,
			y: 31.5,
			color: "#2a9d8f",
			label: "Es kelapa Tebet",
			hours: [[8, 19]]
		},
		{
			x: 10.5,
			y: 34.5,
			color: "#f4a261",
			label: "Angkringan Tebet",
			hours: [[17, 24], [0, 2]]
		}
	],
	juraganSpot: [13.4, 11.4],
	traffic: [
		{
			id: "t1",
			kind: "mpv",
			axis: "x",
			lane: 16.6,
			from: 0,
			to: 54,
			dur: 50,
			delay: 0,
			color: "#e8794f"
		},
		{
			id: "t2",
			kind: "angkot",
			axis: "x",
			lane: 16.3,
			from: 0,
			to: 54,
			dur: 60,
			delay: -28,
			color: "#2a9d8f"
		},
		{
			id: "t3",
			kind: "sedan",
			axis: "x",
			lane: 14.4,
			from: 0,
			to: 54,
			dur: 45,
			delay: -10,
			color: "#d9534f",
			reverse: true
		},
		{
			id: "t4",
			kind: "bajaj",
			axis: "x",
			lane: 14.7,
			from: 0,
			to: 54,
			dur: 68,
			delay: -36,
			color: "#f08a24",
			reverse: true
		},
		{
			id: "t5",
			kind: "bus",
			axis: "x",
			lane: 15.3,
			from: 0,
			to: 54,
			dur: 58,
			delay: -14,
			color: "#2d6fb3"
		},
		{
			id: "t6",
			kind: "bus",
			axis: "x",
			lane: 15.7,
			from: 0,
			to: 54,
			dur: 64,
			delay: -40,
			color: "#2d6fb3",
			reverse: true
		},
		{
			id: "t7",
			kind: "motor",
			axis: "x",
			lane: 16.8,
			from: 0,
			to: 54,
			dur: 36,
			delay: -18,
			color: "#1f8f4f",
			reverse: true
		},
		{
			id: "t8",
			kind: "sedan",
			axis: "x",
			lane: 5.3,
			from: 0,
			to: 54,
			dur: 52,
			delay: -5,
			color: "#5b7c99"
		},
		{
			id: "t9",
			kind: "motor",
			axis: "x",
			lane: 5.7,
			from: 0,
			to: 54,
			dur: 34,
			delay: -14,
			color: "#266d5c",
			reverse: true
		},
		{
			id: "t10",
			kind: "bajaj",
			axis: "x",
			lane: 24.3,
			from: 0,
			to: 54,
			dur: 74,
			delay: -22,
			color: "#f08a24"
		},
		{
			id: "t11",
			kind: "mpv",
			axis: "x",
			lane: 24.7,
			from: 0,
			to: 54,
			dur: 54,
			delay: -32,
			color: "#f6d36b",
			reverse: true
		},
		{
			id: "t12",
			kind: "sedan",
			axis: "y",
			lane: 20.35,
			from: 0,
			to: 40,
			dur: 44,
			delay: -4,
			color: "#d9534f"
		},
		{
			id: "t13",
			kind: "angkot",
			axis: "y",
			lane: 20.4,
			from: 0,
			to: 40,
			dur: 56,
			delay: -26,
			color: "#e76f51"
		},
		{
			id: "t14",
			kind: "mpv",
			axis: "y",
			lane: 21.6,
			from: 0,
			to: 40,
			dur: 46,
			delay: -14,
			color: "#3b9585",
			reverse: true
		},
		{
			id: "t15",
			kind: "motor",
			axis: "y",
			lane: 21.7,
			from: 0,
			to: 40,
			dur: 32,
			delay: -9,
			color: "#1f8f4f",
			reverse: true
		},
		{
			id: "t16",
			kind: "sedan",
			axis: "y",
			lane: 30.35,
			from: 0,
			to: 26,
			dur: 32,
			delay: -7,
			color: "#5b7c99"
		},
		{
			id: "t17",
			kind: "motor",
			axis: "y",
			lane: 30.65,
			from: 0,
			to: 26,
			dur: 22,
			delay: -13,
			color: "#f6d36b",
			reverse: true
		},
		{
			id: "t18",
			kind: "motor",
			axis: "y",
			lane: 9.4,
			from: 5,
			to: 25,
			dur: 30,
			delay: -3,
			color: "#1f8f4f"
		},
		{
			id: "t19",
			kind: "bajaj",
			axis: "y",
			lane: 9.65,
			from: 5,
			to: 25,
			dur: 46,
			delay: -21,
			color: "#f08a24",
			reverse: true
		},
		{
			id: "t20",
			kind: "sedan",
			axis: "y",
			lane: 42.35,
			from: 0,
			to: 40,
			dur: 42,
			delay: -3,
			color: "#3b6ea5"
		},
		{
			id: "t21",
			kind: "mpv",
			axis: "y",
			lane: 42.4,
			from: 0,
			to: 40,
			dur: 52,
			delay: -25,
			color: "#e8794f"
		},
		{
			id: "t22",
			kind: "sedan",
			axis: "y",
			lane: 43.6,
			from: 0,
			to: 40,
			dur: 44,
			delay: -11,
			color: "#2a9d8f",
			reverse: true
		},
		{
			id: "t23",
			kind: "motor",
			axis: "y",
			lane: 43.7,
			from: 0,
			to: 40,
			dur: 30,
			delay: -22,
			color: "#1f8f4f",
			reverse: true
		},
		{
			id: "t24",
			kind: "angkot",
			axis: "x",
			lane: 35.3,
			from: 0,
			to: 54,
			dur: 58,
			delay: -6,
			color: "#2a9d8f"
		},
		{
			id: "t25",
			kind: "sedan",
			axis: "x",
			lane: 35.7,
			from: 0,
			to: 54,
			dur: 46,
			delay: -19,
			color: "#d9534f",
			reverse: true
		},
		{
			id: "t26",
			kind: "bajaj",
			axis: "x",
			lane: 35.35,
			from: 0,
			to: 54,
			dur: 68,
			delay: -34,
			color: "#f08a24"
		},
		{
			id: "t27",
			kind: "motor",
			axis: "x",
			lane: 35.75,
			from: 0,
			to: 54,
			dur: 34,
			delay: -28,
			color: "#f6d36b",
			reverse: true
		}
	],
	crossings: {
		x: [
			[9, 10],
			[20, 22],
			[30, 31],
			[42, 44]
		],
		y: [
			[5, 6],
			[14, 17],
			[24, 25],
			[35, 36]
		]
	},
	busStops: [
		15.5,
		25.5,
		46.5
	],
	paint(fill) {
		for (const [x, y, w, d] of [
			[
				23,
				0,
				6,
				4
			],
			[
				32,
				0,
				9,
				4
			],
			[
				23,
				7,
				6,
				6
			],
			[
				32,
				7,
				9,
				6
			],
			[
				23,
				18,
				6,
				5
			],
			[
				32,
				18,
				9,
				5
			],
			[
				45,
				0,
				9,
				4
			],
			[
				45,
				7,
				9,
				6
			],
			[
				45,
				18,
				9,
				5
			]
		]) fill(x, y, w, d, "c");
		fill(0, 0, 19, 4, "x");
		for (const y of [
			4,
			6,
			13,
			17,
			23,
			25,
			31,
			34,
			36
		]) fill(0, y, 54, 1, "=");
		fill(8, 7, 1, 16, "=");
		fill(10, 7, 1, 16, "=");
		fill(19, 0, 1, 26, "=");
		fill(22, 0, 1, 26, "=");
		fill(19, 31, 1, 9, "=");
		fill(22, 31, 1, 9, "=");
		fill(29, 0, 1, 26, "=");
		fill(31, 0, 1, 26, "=");
		fill(41, 0, 1, 26, "=");
		fill(44, 0, 1, 26, "=");
		fill(41, 31, 1, 9, "=");
		fill(44, 31, 1, 9, "=");
		for (const y of [
			5,
			14,
			16,
			24,
			35
		]) fill(0, y, 54, 1, "#");
		fill(0, 15, 54, 1, "b");
		fill(20, 0, 2, 26, "#");
		fill(20, 31, 2, 9, "#");
		fill(9, 5, 1, 20, "#");
		fill(30, 0, 1, 26, "#");
		fill(42, 0, 2, 26, "#");
		fill(42, 31, 2, 9, "#");
		for (const x of [
			9,
			20,
			21,
			30,
			42,
			43
		]) fill(x, 15, 1, 1, "#");
		fill(0, 26, 54, 1, "s");
		fill(0, 27, 54, 3, "~");
		fill(0, 30, 54, 1, "s");
		fill(23, 9, 6, 3, "p");
		fill(45, 10, 4, 3, "p");
		fill(23, 32, 10, 2, "p");
		fill(23, 37, 11, 3, "p");
		fill(0, 19, 4, 4, "g");
		fill(0, 37, 5, 3, "g");
	},
	specialWalkers: [
		[
			"ondel1",
			25,
			6,
			{
				kind: "ondel",
				shirt: "#d9322f",
				crowd: .2,
				hours: [[9, 22]]
			}
		],
		[
			"ondel2",
			14,
			6,
			{
				kind: "ondel",
				shirt: "#e8794f",
				crowd: .25,
				hours: [[9, 22]]
			}
		],
		[
			"bakso",
			3,
			6,
			{
				kind: "pedagang",
				shirt: "#2a9d8f",
				crowd: .1,
				hours: [[10, 22]]
			}
		],
		[
			"kopi",
			35,
			23,
			{
				kind: "pedagang",
				shirt: "#8a5a3c",
				crowd: .1,
				hours: [[6, 23]]
			}
		]
	],
	ambient({ runs, walkerOf, idle }) {
		const out = [];
		const sd = runs.filter((r) => r.axis === "x" && r.fixed === 17 && r.a <= 2).sort((p, q) => q.b - q.a - (p.b - p.a))[0];
		if (sd) {
			out.push(walkerOf("siswa1", sd, 31, {
				kind: "siswa",
				shirt: "#ffffff",
				hours: [[6, 7.4], [12.4, 13.4]],
				crowd: void 0,
				dur: 22
			}));
			out.push(walkerOf("siswa2", sd, 37, {
				kind: "siswa",
				shirt: "#ffffff",
				hours: [[6, 7.4], [12.4, 13.4]],
				crowd: void 0,
				dur: 25,
				delay: -8
			}));
			out.push(walkerOf("siswa3", sd, 43, {
				kind: "siswa",
				shirt: "#ffffff",
				hours: [[6.2, 7.4], [12.4, 13.4]],
				crowd: void 0,
				dur: 28,
				delay: -15
			}));
		}
		out.push(idle("ojol1", "ojol", 27.6, 9.7, -1, {
			hours: [[6, 23]],
			crowd: .1
		}));
		out.push(idle("ojol2", "ojol", 27.4, 11.4, -1, {
			hours: [[7, 22]],
			crowd: .3
		}));
		out.push(idle("ojol3", "ojol", 27.3, 17.7, 1, {
			hours: [[6, 23]],
			crowd: .2,
			shirt: "#2f7d4f"
		}));
		out.push(idle("ojol4", "ojol", 46.4, 10.6, -1, {
			hours: [[7, 22]],
			crowd: .2,
			shirt: "#1f8f4f"
		}));
		out.push(idle("ojol5", "ojol", 22.6, 33.4, 1, {
			hours: [[7, 22]],
			crowd: .25,
			shirt: "#2f7d4f"
		}));
		out.push(idle("asongan1", "asongan", 22.7, 12.7, -1, {
			hours: [[7, 21]],
			crowd: .45,
			shirt: "#e76f51"
		}));
		out.push(idle("asongan2", "asongan", 19.5, 18.4, 1, {
			hours: [[7, 21]],
			crowd: .5,
			shirt: "#5b9bd5"
		}));
		out.push(idle("asongan3", "asongan", 44.5, 12.6, -1, {
			hours: [[8, 20]],
			crowd: .35,
			shirt: "#e8794f"
		}));
		return out;
	}
};
const WORLDS = {
	jakarta: JAKARTA_SPEC,
	yogyakarta: YOGYAKARTA_SPEC
};
let active = JAKARTA_SPEC;
const worldIds = () => Object.keys(WORLDS);
const worldSpecOf = (id) => WORLDS[id] ?? JAKARTA_SPEC;
/** Larik/objek "hidup": isinya selalu milik dunia aktif, jadi kode lama yang mengimpor LOTS, BUILDINGS, dst. tetap bekerja. */
function live(get) {
	const target = Array.isArray(get()) ? [] : {};
	return new Proxy(target, {
		get: (_t, p) => Reflect.get(get(), p),
		has: (_t, p) => Reflect.has(get(), p),
		ownKeys: () => Reflect.ownKeys(get()),
		getOwnPropertyDescriptor: (_t, p) => {
			const d = Reflect.getOwnPropertyDescriptor(get(), p);
			if (!d) return void 0;
			return Array.isArray(target) && p === "length" ? {
				...d,
				configurable: false
			} : {
				...d,
				configurable: true
			};
		}
	});
}
const derived = () => deriveWorld(active);
const KOST_SPOT = live(() => active.kostSpot);
const LOTS = live(() => active.lots);
live(() => active.parking);
const BUILDINGS = live(() => active.buildings);
live(() => active.trees);
live(() => active.landmarks);
live(() => active.guardPost);
live(() => active.staffSpots);
live(() => active.poles);
live(() => active.wires);
live(() => active.bunting);
live(() => active.signals);
live(() => active.parked);
live(() => active.stalls);
live(() => active.juraganSpot);
live(() => active.traffic);
live(() => derived().walkers);
live(() => active.crossings);
live(() => active.busStops);
/** Semua kavling di semua kota (untuk mencari kavling milik pemain di kota mana pun). */
const allLots = () => worldIds().flatMap((id) => worldSpecOf(id).lots);
const lotCityId = (lotId) => worldIds().find((id) => worldSpecOf(id).lots.some((l) => l.id === lotId)) ?? "jakarta";
// src/data/rivals.ts
/** Kost saingan di kawasan. `rv1` digambar di peta. */
const RIVAL_TEMPLATES = [
	{
		id: "rv1",
		name: "Kost Pak Joko",
		owner: "Pak Joko",
		rooms: 8,
		strategy: "murah",
		quality: 52,
		reputation: 54
	},
	{
		id: "rv2",
		name: "Griya Anyar",
		owner: "Bu Rina",
		rooms: 10,
		strategy: "mewah",
		quality: 82,
		reputation: 74
	},
	{
		id: "rv3",
		name: "Kost Putri Melati Indah",
		owner: "Bu Hesti",
		rooms: 7,
		strategy: "seimbang",
		quality: 68,
		reputation: 64
	}
];
/** Kost saingan awal, harganya mengikuti pasar. */
function initialRivals(marketRent) {
	return RIVAL_TEMPLATES.map((t) => ({
		...t,
		rent: Math.round(marketRent * STRATEGY_RENT[t.strategy] * (.9 + .2 * (t.quality / 100)) / 1e4) * 1e4,
		occupancy: .75,
		promoUntilDay: 0
	}));
}
/** Pengali sewa terhadap pasar menurut strategi. */
const STRATEGY_RENT = {
	murah: .86,
	seimbang: 1,
	mewah: 1.22
};
// src/data/supplies.ts
const SUPPLY_KINDS = [
	"token",
	"galon",
	"gas"
];
const SUPPLY_DEFS = {
	token: {
		id: "token",
		fullCost: 25e4,
		minCost: 25e3,
		icon: "⚡"
	},
	galon: {
		id: "galon",
		fullCost: 15e4,
		minCost: 2e4,
		icon: "💧"
	},
	gas: {
		id: "gas",
		fullCost: 12e4,
		minCost: 2e4,
		icon: "🔥"
	}
};
// src/data/gatherings.ts
const social = (t) => .4 + t.sociability / 150 + (t.traits.includes("ramah") ? .15 : 0) - (t.traits.includes("pendiam") ? .15 : 0);
const GATHERING_BY_ID = Object.fromEntries([
	{
		id: "makan_bersama",
		icon: "🍛",
		cost: 1e5,
		perHead: 25e3,
		cooldown: 30,
		minTenants: 3,
		affinity: 6,
		sat: 4,
		stress: -3,
		rep: .3,
		attend: social
	},
	{
		id: "arisan",
		icon: "🧕",
		cost: 4e4,
		perHead: 0,
		cooldown: 30,
		minTenants: 4,
		affinity: 4,
		sat: 2,
		stress: -1,
		rep: .2,
		attend: (t) => social(t) + .1
	},
	{
		id: "nonton_bareng",
		icon: "📺",
		cost: 6e4,
		perHead: 1e4,
		cooldown: 14,
		minTenants: 2,
		affinity: 5,
		sat: 3,
		stress: -2,
		rep: 0,
		attend: (t) => social(t) - (t.schedule === "shift_malam" || t.schedule === "ojol" ? .3 : 0)
	},
	{
		id: "kerja_bakti",
		icon: "🧹",
		cost: 3e4,
		perHead: 5e3,
		cooldown: 45,
		minTenants: 3,
		affinity: 3,
		sat: -1,
		stress: 1,
		rep: .5,
		clean: 12,
		attend: (t) => .45 + (t.traits.includes("rapi") ? .25 : 0) - (t.traits.includes("jorok") ? .25 : 0) - (t.traits.includes("nokturnal") ? .1 : 0)
	},
	{
		id: "pengajian",
		icon: "🕌",
		cost: 5e4,
		perHead: 1e4,
		cooldown: 30,
		minTenants: 2,
		affinity: 8,
		sat: 3,
		stress: -4,
		rep: .3,
		attend: (t) => t.traits.includes("religius") ? .9 : .15
	}
].map((g) => [g.id, g]));
// src/data/rules.ts
const RULES = [
	{
		id: "tamu",
		habits: ["bawa_tamu"],
		options: [
			{
				id: "bebas",
				level: 0
			},
			{
				id: "batas_jam",
				level: 1
			},
			{
				id: "dilarang_menginap",
				level: 2
			}
		]
	},
	{
		id: "jam_malam",
		habits: ["main_gitar_malam", "musik_keras"],
		options: [
			{
				id: "tidak",
				level: 0
			},
			{
				id: "jam_23",
				level: 1
			},
			{
				id: "jam_22",
				level: 2
			}
		]
	},
	{
		id: "rokok",
		habits: ["merokok"],
		options: [
			{
				id: "bebas",
				level: 0
			},
			{
				id: "di_luar",
				level: 1
			},
			{
				id: "dilarang",
				level: 2
			}
		]
	},
	{
		id: "hewan",
		habits: ["kucing_diam_diam"],
		options: [{
			id: "kucing_ok",
			level: 0
		}, {
			id: "dilarang",
			level: 2
		}]
	},
	{
		id: "masak",
		habits: ["masak_di_kamar"],
		options: [{
			id: "bebas",
			level: 0
		}, {
			id: "dilarang",
			level: 1
		}]
	}
];
const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r]));
const DEFAULT_RULES = {
	tamu: "batas_jam",
	jam_malam: "tidak",
	rokok: "di_luar",
	hewan: "dilarang",
	masak: "bebas"
};
function ruleLevel(rules, id) {
	return RULE_BY_ID[id].options.find((o) => o.id === rules[id])?.level ?? 0;
}
function totalStrictness(rules) {
	return RULES.reduce((a, r) => a + ruleLevel(rules, r.id), 0);
}
/** Aturan yang membatasi sebuah kebiasaan, dengan tingkatnya (hanya yang > 0). */
function rulesAgainst(rules, habit) {
	return RULES.filter((r) => r.habits.includes(habit)).map((r) => ({
		rule: r.id,
		level: ruleLevel(rules, r.id)
	})).filter((x) => x.level > 0);
}
/** Pengali kedatangan calon penghuni: aturan longgar menarik lebih banyak, ketat lebih sedikit. */
function ruleProspectMult(rules) {
	return Math.min(1.2, Math.max(.75, 1 - .04 * (totalStrictness(rules) - 4)));
}
// src/engine/events/conditions.ts
function flagActive(state, key) {
	const until = state.events.flags[key];
	return until !== void 0 && (until === -1 || until > state.clock.elapsedDays);
}
function activeFlags(state) {
	return Object.keys(state.events.flags).filter((k) => flagActive(state, k));
}
function worldOk(state, c) {
	if (!c) return true;
	const date = state.clock.date;
	const rooms = allRooms(state);
	const tenants = livingTenants(state).filter((t) => t.status === "tinggal");
	const occupied = rooms.filter((r) => r.tenantId).length;
	const occ = rooms.length ? occupied / rooms.length : 0;
	if (c.months && !c.months.includes(date.m)) return false;
	if (c.season) {
		const want = [].concat(c.season);
		const now = seasonsOn(date);
		if (!want.some((s) => now.has(s))) return false;
	}
	if (c.weekend !== void 0) {
		const w = new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay();
		if ((w === 0 || w === 6) !== c.weekend) return false;
	}
	if (c.minTenants !== void 0 && tenants.length < c.minTenants) return false;
	if (c.maxTenants !== void 0 && tenants.length > c.maxTenants) return false;
	if (c.minOccupancy !== void 0 && occ < c.minOccupancy) return false;
	if (c.maxOccupancy !== void 0 && occ > c.maxOccupancy) return false;
	if (c.minVacant !== void 0 && rooms.length - occupied < c.minVacant) return false;
	if (c.minCash !== void 0 && state.finance.cash < c.minCash) return false;
	if (c.maxCash !== void 0 && state.finance.cash > c.maxCash) return false;
	if (c.minRep !== void 0 && state.reputation < c.minRep) return false;
	if (c.maxRep !== void 0 && state.reputation > c.maxRep) return false;
	if (c.minDay !== void 0 && state.clock.elapsedDays < c.minDay) return false;
	if (c.flag !== void 0 && !flagActive(state, c.flag)) return false;
	if (c.noFlag !== void 0 && flagActive(state, c.noFlag)) return false;
	if (c.roomCondBelow !== void 0 && !rooms.some((r) => r.condition < c.roomCondBelow)) return false;
	if (c.roomCleanBelow !== void 0 && !rooms.some((r) => r.cleanliness < c.roomCleanBelow)) return false;
	if (c.kostType !== void 0 && rooms[0]?.type !== c.kostType) return false;
	if (c.hasUnpaid !== void 0) {
		if (state.invoices.some((i) => i.status === "open" && compareDate(i.due, date) < 0) !== c.hasUnpaid) return false;
	}
	if (c.rule) {
		const lv = ruleLevel(state.rules, c.rule.id);
		if (c.rule.minLevel !== void 0 && lv < c.rule.minLevel) return false;
		if (c.rule.maxLevel !== void 0 && lv > c.rule.maxLevel) return false;
	}
	if (c.minRooms !== void 0 && rooms.length < c.minRooms) return false;
	if (c.unlockedNorth !== void 0 && !!state.world?.unlockedNorth !== c.unlockedNorth) return false;
	if (c.lowSupply !== void 0) {
		if ((!!state.supplies && (state.supplies.token < 35 || state.supplies.galon < 35 || state.supplies.gas < 35)) !== c.lowSupply) return false;
	}
	if (c.minStaff !== void 0 && state.staff.length < c.minStaff) return false;
	if (c.minSharedBathroom !== void 0) {
		if (rooms.filter((r) => r.tenantId && r.bathroom === "luar").length < c.minSharedBathroom) return false;
	}
	return true;
}
function tenantOk(state, t, c) {
	if (!c || c === true) return true;
	if (c.trait && !t.traits.includes(c.trait)) return false;
	if (c.noTrait && t.traits.includes(c.noTrait)) return false;
	if (c.habit && !t.habits.includes(c.habit)) return false;
	if (c.occupation && !c.occupation.includes(t.occupation)) return false;
	if (c.religion && !c.religion.includes(t.religion)) return false;
	if (c.region && !c.region.includes(t.region)) return false;
	if (c.gender && t.gender !== c.gender) return false;
	if (c.minSat !== void 0 && t.satisfaction < c.minSat) return false;
	if (c.maxSat !== void 0 && t.satisfaction > c.maxSat) return false;
	if (c.minStress !== void 0 && t.stress < c.minStress) return false;
	if (c.maxCash !== void 0 && t.cash > c.maxCash) return false;
	if (c.minAge !== void 0 && t.age < c.minAge) return false;
	if (c.maxAge !== void 0 && t.age > c.maxAge) return false;
	if (c.maxReliability !== void 0 && t.payReliability > c.maxReliability) return false;
	if (c.minReliability !== void 0 && t.payReliability < c.minReliability) return false;
	const lived = monthsBetween(t.moveIn, state.clock.date);
	if (c.minLivedMonths !== void 0 && lived < c.minLivedMonths) return false;
	if (c.maxLivedMonths !== void 0 && lived > c.maxLivedMonths) return false;
	if (c.sick !== void 0 && !!t.sickUntil !== c.sick) return false;
	if (c.overdue !== void 0) {
		if (state.invoices.some((i) => i.tenantId === t.id && i.status === "open" && compareDate(i.due, state.clock.date) < 0) !== c.overdue) return false;
	}
	return true;
}
function roomOk(r, c) {
	if (!c) return true;
	if (c.condBelow !== void 0 && r.condition >= c.condBelow) return false;
	if (c.cleanBelow !== void 0 && r.cleanliness >= c.cleanBelow) return false;
	if (c.occupied !== void 0 && !!r.tenantId !== c.occupied) return false;
	if (c.floor !== void 0 && r.floor !== c.floor) return false;
	if (c.bathroom !== void 0 && r.bathroom !== c.bathroom) return false;
	if (c.facility !== void 0 && !r.facilities.includes(c.facility)) return false;
	return true;
}
function roomOf(state, t) {
	return t.roomId ? findRoom(state, t.roomId) : void 0;
}
// src/data/personality.ts
const TRAITS = {
	rapi: {
		weight: 14,
		conflicts: ["jorok"]
	},
	jorok: {
		weight: 10,
		conflicts: ["rapi"]
	},
	pendiam: {
		weight: 14,
		conflicts: ["ramah", "tukang_ghibah"]
	},
	ramah: {
		weight: 16,
		conflicts: ["pendiam"]
	},
	tukang_ghibah: {
		weight: 8,
		conflicts: ["pendiam"]
	},
	hemat: {
		weight: 12,
		conflicts: ["boros"]
	},
	boros: {
		weight: 10,
		conflicts: ["hemat"]
	},
	pemarah: {
		weight: 8,
		conflicts: ["ramah"]
	},
	religius: {
		weight: 12,
		conflicts: []
	},
	nokturnal: {
		weight: 9,
		conflicts: []
	}
};
/** Pekerjaan yang masuk akal untuk sifat nokturnal. */
const NOCTURNAL_OCCUPATIONS = ["mahasiswa", "freelancer"];
const HABITS = {
	bangun_siang: {
		hidden: false,
		noise: 0,
		kwh: 0,
		mess: 0
	},
	masak_di_kamar: {
		hidden: false,
		noise: 0,
		kwh: 1,
		mess: .25
	},
	bawa_tamu: {
		hidden: false,
		noise: 20,
		kwh: .2,
		mess: .1
	},
	kucing_diam_diam: {
		hidden: true,
		noise: 8,
		kwh: 0,
		mess: .3
	},
	merokok: {
		hidden: true,
		noise: 0,
		kwh: 0,
		mess: .15
	},
	main_gitar_malam: {
		hidden: false,
		noise: 35,
		kwh: 0,
		mess: 0
	},
	kerja_online: {
		hidden: false,
		noise: 0,
		kwh: .9,
		mess: 0
	},
	musik_keras: {
		hidden: false,
		noise: 40,
		kwh: .3,
		mess: 0
	}
};
const H = "home";
const O = "out";
const S = "sleep";
/** Pagi / siang / sore / malam. */
const SCHEDULES = {
	kuliah_pagi: {
		weekday: [
			O,
			O,
			H,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	kuliah_siang: {
		weekday: [
			H,
			O,
			O,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	kantor: {
		weekday: [
			O,
			O,
			O,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	shift_pagi: {
		weekday: [
			O,
			O,
			H,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	shift_malam: {
		weekday: [
			S,
			S,
			H,
			O
		],
		weekend: [
			S,
			S,
			H,
			O
		]
	},
	ojol: {
		weekday: [
			O,
			O,
			H,
			O
		],
		weekend: [
			O,
			O,
			H,
			O
		]
	},
	wfh: {
		weekday: [
			H,
			H,
			H,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	guru: {
		weekday: [
			O,
			O,
			H,
			H
		],
		weekend: [
			H,
			H,
			H,
			H
		]
	},
	nokturnal: {
		weekday: [
			S,
			S,
			H,
			H
		],
		weekend: [
			S,
			S,
			H,
			H
		]
	}
};
function slotStatus(schedule, isWeekend, slot) {
	const d = SCHEDULES[schedule];
	return (isWeekend ? d.weekend : d.weekday)[slot];
}
// src/systems/household.ts
/** Kebisingan yang dipancarkan penghuni di malam hari (0-100). */
function nightNoise(t, weekend, rules) {
	if (slotStatus(t.schedule, weekend, 3) !== "home") return 0;
	const damp = 1 - .25 * (rules ? ruleLevel(rules, "jam_malam") : 0) * (t.compliance / 100);
	let n = t.habits.reduce((a, h) => a + HABITS[h].noise * (h === "main_gitar_malam" || h === "musik_keras" ? damp : 1), 0);
	if (t.traits.includes("nokturnal")) n += 8;
	return Math.min(100, n * (weekend ? 1.3 : 1));
}
/** Seberapa sensitif penghuni terhadap suara. */
function noiseSensitivity(t) {
	let s = 1;
	if (t.traits.includes("pendiam")) s *= 1.4;
	if (t.traits.includes("religius")) s *= 1.15;
	if (t.traits.includes("nokturnal")) s *= .5;
	return s;
}
const homeSlotsOf = (t, weekend) => [
	0,
	1,
	2,
	3
].filter((i) => slotStatus(t.schedule, weekend, i) !== "out").length;
/** Kebiasaan yang bergeser ke dapur bersama bila ada: masak di kamar tak lagi boros dan berantakan. */
const habitScale = (state, h) => h === "masak_di_kamar" && hasCommon(state, "dapur_bersama") ? .5 : 1;
function dailyKwh(state, t, weekend, room) {
	const homeSlots = homeSlotsOf(t, weekend);
	const habits = t.habits.reduce((a, h) => a + HABITS[h].kwh * habitScale(state, h), 0);
	const ac = room.facilities.includes("ac") ? .35 * homeSlots : 0;
	const heater = room.facilities.includes("water_heater") && homeSlots > 0 ? .25 : 0;
	return Math.max(.5, (t.kwhBase + habits + ac + heater + (homeSlots - 2.5) * .4) * kwhFactor(room));
}
/** Pemakaian air harian (m³): mandi, cuci, masak; lebih banyak bila di rumah seharian. */
function dailyWater(t, weekend, room) {
	return (.05 + .025 * homeSlotsOf(t, weekend) + (room.bathroom === "dalam" ? .02 : 0) + (t.habits.includes("masak_di_kamar") ? .01 : 0)) * waterFactor(room);
}
function neighborsOf(state, t) {
	const room = t.roomId ? findRoom(state, t.roomId) : void 0;
	if (!room) return [];
	return room.neighbors.map((id) => findRoom(state, id)?.tenantId).map((id) => id ? state.tenants[id] : void 0).filter((x) => !!x && x.status !== "pindah");
}
const SOURCE_MESSAGES = {
	kucing_diam_diam: true,
	merokok: true
};
const householdSystem = {
	id: "household",
	onDay(state) {
		const weekend = isWeekend(state.clock.date);
		const tenants = livingTenants(state);
		for (const t of tenants) {
			const room = t.roomId ? findRoom(state, t.roomId) : void 0;
			if (!room) continue;
			room.kwhMonth += dailyKwh(state, t, weekend, room);
			room.waterMonth += dailyWater(t, weekend, room);
			let mess = t.habits.reduce((a, h) => a + HABITS[h].mess * habitScale(state, h), 0);
			if (t.traits.includes("jorok")) mess += .3;
			if (t.traits.includes("rapi")) mess -= .25;
			room.cleanliness = clamp(room.cleanliness - mess, 0, 100);
			const heard = neighborsOf(state, t).reduce((a, n) => a + nightNoise(n, weekend, state.rules) * .6, 0) * noiseSensitivity(t);
			t.noiseHeard = t.noiseHeard * .9 + Math.min(100, heard) * .1;
		}
	},
	onMonthStart(state, ctx) {
		const bu = playerTitle(state);
		for (const t of livingTenants(state)) {
			if (t.status !== "tinggal") continue;
			const room = t.roomId ? findRoom(state, t.roomId) : void 0;
			const neighbors = neighborsOf(state, t);
			for (const h of t.habits) {
				if (!HABITS[h].hidden || t.revealedHabits.includes(h) || !SOURCE_MESSAGES[h]) continue;
				if (!ctx.rng.chance(.2)) continue;
				t.revealedHabits.push(h);
				pushMessage(state, ctx, {
					from: (neighbors.length ? ctx.rng.pick(neighbors) : null)?.name ?? "Bu Sri (tetangga)",
					kind: "tenant",
					textKey: `msg.discover.${h}`,
					params: {
						name: t.name,
						room: room?.name ?? "",
						bu
					},
					ref: {
						type: "tenant",
						id: t.id
					}
				});
			}
			if (t.noiseHeard > 40 && ctx.rng.chance(.15 + (1 - t.patience / 100) * .5)) {
				const loud = [...neighbors].sort((a, b) => nightNoise(b, false, state.rules) - nightNoise(a, false, state.rules))[0];
				if (loud && nightNoise(loud, false, state.rules) > 0) {
					loud.record.complaints += 1;
					pushMessage(state, ctx, {
						from: t.name,
						kind: "tenant",
						textKey: "msg.complaint_noise",
						params: {
							name: t.name,
							noisy: loud.name,
							bu
						},
						ref: {
							type: "tenant",
							id: t.id
						}
					});
				}
			}
		}
	}
};
// src/systems/social.ts
const pairKey = (a, b) => a < b ? `${a}|${b}` : `${b}|${a}`;
const has = (t, x) => t.traits.includes(x);
function areNeighbors(state, a, b) {
	const ra = a.roomId ? findRoom(state, a.roomId) : void 0;
	return !!ra && !!b.roomId && ra.neighbors.includes(b.roomId);
}
/** "Klik" atau tidaknya dua orang di luar sifat mereka: tetap untuk pasangan yang sama (hash id), -1..1. */
function chemistry(aId, bId) {
	const key = pairKey(aId, bId);
	let h = 2166136261;
	for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
	return ((h >>> 0) % 2001 - 1e3) / 1e3;
}
/** Kecocokan alami dua penghuni (-70..70): arah yang akan dituju kedekatan mereka seiring waktu. */
function compatibility(state, a, b) {
	let c = 0;
	if (a.region === b.region) c += 8;
	if (a.religion === b.religion) c += 6;
	else if (has(a, "religius") && has(b, "religius")) c -= 4;
	if (a.occupation === b.occupation) c += 5;
	const dAge = Math.abs(a.age - b.age);
	c += dAge <= 4 ? 5 : dAge > 12 ? -4 : 0;
	if (has(a, "ramah") && has(b, "ramah")) c += 8;
	if (has(a, "pendiam") && has(b, "pendiam")) c += 4;
	if (has(a, "rapi") && has(b, "jorok") || has(a, "jorok") && has(b, "rapi")) c -= 14;
	if (has(a, "boros") && has(b, "hemat") || has(a, "hemat") && has(b, "boros")) c -= 4;
	for (const t of [a, b]) {
		if (has(t, "pemarah")) c -= 8;
		if (has(t, "tukang_ghibah")) c -= 6;
	}
	if (has(a, "nokturnal") && has(b, "nokturnal")) c += 6;
	else if (has(a, "nokturnal") !== has(b, "nokturnal")) c -= 4;
	if (areNeighbors(state, a, b)) {
		const noise = (nightNoise(a, false, state.rules) + nightNoise(b, false, state.rules)) / 2;
		c -= Math.min(25, noise * .4);
	}
	return clamp((c + chemistry(a.id, b.id) * 22) * 1.5, -70, 70);
}
/** Seberapa sering dua penghuni berpapasan: tetangga kamar > selantai > beda lantai. */
function contact(state, a, b) {
	const ra = a.roomId ? findRoom(state, a.roomId) : void 0;
	const rb = b.roomId ? findRoom(state, b.roomId) : void 0;
	return (areNeighbors(state, a, b) ? 2 : ra && rb && ra.floor === rb.floor ? 1.2 : .6) * (.6 + (a.sociability + b.sociability) / 200);
}
const relationBetween = (state, a, b) => state.relations[pairKey(a, b)];
const affinityOf = (state, a, b) => relationBetween(state, a, b)?.affinity ?? 0;
function ensureRelation(state, a, b) {
	const key = pairKey(a.id, b.id);
	let r = state.relations[key];
	if (!r) {
		const [x, y] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
		r = {
			a: x,
			b: y,
			affinity: Math.round(compatibility(state, a, b) * .3)
		};
		state.relations[key] = r;
	}
	return r;
}
function adjustAffinity(state, aId, bId, delta) {
	const a = state.tenants[aId];
	const b = state.tenants[bId];
	if (!a || !b || a.status === "pindah" || b.status === "pindah" || aId === bId) return;
	const r = ensureRelation(state, a, b);
	r.affinity = clamp(r.affinity + delta, -100, 100);
}
/** Hubungan seorang penghuni dengan penghuni lain yang masih tinggal, urut dari yang terdekat. */
function relationsOf(state, tenantId) {
	const out = [];
	for (const r of Object.values(state.relations)) {
		if (r.a !== tenantId && r.b !== tenantId) continue;
		const other = state.tenants[r.a === tenantId ? r.b : r.a];
		if (other && other.status !== "pindah") out.push({
			other,
			affinity: r.affinity
		});
	}
	return out.sort((x, y) => y.affinity - x.affinity);
}
function livingRelations(state) {
	return Object.values(state.relations).filter((r) => {
		const a = state.tenants[r.a];
		const b = state.tenants[r.b];
		return a && b && a.status !== "pindah" && b.status !== "pindah";
	});
}
function averageAffinity(state) {
	const rs = livingRelations(state);
	return rs.length ? rs.reduce((s, r) => s + r.affinity, 0) / rs.length : 0;
}
/** Pengaruh pergaulan ke kepuasan: sahabat dekat menyenangkan, musuh serumah menyiksa. */
function socialFactor(state, t) {
	let v = 0;
	for (const { other, affinity } of relationsOf(state, t.id)) {
		const w = areNeighbors(state, t, other) ? 1 : .5;
		if (affinity > 10) v += (affinity - 10) / 100 * w * 10;
		else if (affinity < -10) v += (affinity + 10) / 100 * w * 14;
	}
	return clamp(v * (.6 + t.sociability / 150), -8, 6);
}
const socialSystem = {
	id: "social",
	onDay(state) {
		const living = livingTenants(state);
		const alive = new Set(living.map((t) => t.id));
		for (const [k, r] of Object.entries(state.relations)) if (!alive.has(r.a) || !alive.has(r.b)) delete state.relations[k];
		const akrab = flagActive(state, "kost_akrab") ? .15 : 0;
		const tegang = flagActive(state, "kost_tegang") ? .15 : 0;
		for (let i = 0; i < living.length; i++) for (let j = i + 1; j < living.length; j++) {
			const a = living[i];
			const b = living[j];
			const r = ensureRelation(state, a, b);
			const target = compatibility(state, a, b);
			r.affinity = clamp(r.affinity + (target - r.affinity) * .012 * contact(state, a, b) + akrab - tegang, -100, 100);
		}
	},
	onMonthStart(state, ctx) {
		const bu = playerTitle(state);
		const feud = livingRelations(state).filter((r) => r.affinity <= -40).map((r) => [state.tenants[r.a], state.tenants[r.b]]).filter(([a, b]) => a.status === "tinggal" && b.status === "tinggal");
		const pair = feud.length ? ctx.rng.pick(feud) : null;
		if (pair && ctx.rng.chance(.4)) pushMessage(state, ctx, {
			from: "Bu Sri (tetangga)",
			kind: "info",
			textKey: "msg.rivalry",
			params: {
				name: pair[0].name,
				other: pair[1].name,
				bu
			}
		});
	}
};
/** Dipanggil saat penghuni resmi pindah: sahabat kehilangan, musuh lega, dan kadang ikut pindah. */
function onTenantLeft(state, ctx, left) {
	const bu = playerTitle(state);
	for (const r of Object.values(state.relations)) {
		if (r.a !== left.id && r.b !== left.id) continue;
		const other = state.tenants[r.a === left.id ? r.b : r.a];
		if (!other || other.status !== "tinggal") continue;
		if (r.affinity >= 40) {
			other.stress = clamp(other.stress + 6, 0, 100);
			other.satisfaction = clamp(other.satisfaction - 5, 0, 100);
			addMemory(other, state, "sahabat_pindah", -2);
			if (ctx.rng.chance(.18)) {
				other.status = "pamit";
				other.leaveReason = "tidak_betah";
				other.leaveOn = { ...state.clock.date };
				other.leaveOn.d = Math.min(28, other.leaveOn.d + 10);
				pushMessage(state, ctx, {
					from: other.name,
					kind: "tenant",
					textKey: "msg.friend_follow",
					params: {
						name: other.name,
						friend: left.name,
						bu
					},
					ref: {
						type: "tenant",
						id: other.id
					}
				});
			} else pushMessage(state, ctx, {
				from: other.name,
				kind: "tenant",
				textKey: "msg.friend_left",
				params: {
					name: other.name,
					friend: left.name,
					bu
				},
				ref: {
					type: "tenant",
					id: other.id
				}
			});
		} else if (r.affinity <= -40) {
			other.satisfaction = clamp(other.satisfaction + 4, 0, 100);
			other.stress = clamp(other.stress - 4, 0, 100);
		}
	}
}
function gatheringCost(state, id, headcount) {
	const g = GATHERING_BY_ID[id];
	if (!g) return 0;
	return Math.round((g.cost + g.perHead * headcount) * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
}
function gatheringCooldownLeft(state, id) {
	const g = GATHERING_BY_ID[id];
	const last = state.community.lastHeld[id];
	if (!g || last === void 0) return 0;
	return Math.max(0, last + g.cooldown - state.clock.elapsedDays);
}
/** Adakan acara bersama di kost. Peserta ditentukan sifat dan pergaulannya. */
function holdGathering(state, ctx, id) {
	const g = GATHERING_BY_ID[id];
	if (!g) return fail("err.bad_gathering");
	const pool = livingTenants(state).filter((t) => t.status === "tinggal");
	if (pool.length < g.minTenants) return fail("err.gathering_few");
	if (gatheringCooldownLeft(state, id) > 0) return fail("err.gathering_cooldown");
	const cost = gatheringCost(state, id, pool.length);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "acara",
		amount: cost,
		note: id
	});
	state.community.lastHeld[id] = state.clock.elapsedDays;
	const guests = pool.filter((t) => !t.sickUntil && ctx.rng.chance(clamp(g.attend(t), .05, .97)));
	if (guests.length < 2) return {
		ok: true,
		text: {
			key: "msg.gathering.sepi",
			params: {
				n: guests.length,
				total: pool.length
			}
		}
	};
	let clashes = 0;
	for (const t of guests) {
		t.satisfaction = clamp(t.satisfaction + g.sat, 0, 100);
		t.stress = clamp(t.stress + g.stress, 0, 100);
		addMemory(t, state, `acara_${id}`, 1);
	}
	for (let i = 0; i < guests.length; i++) for (let j = i + 1; j < guests.length; j++) {
		const a = guests[i];
		const b = guests[j];
		if (affinityOf(state, a.id, b.id) < -30) {
			clashes += 1;
			adjustAffinity(state, a.id, b.id, -g.affinity * .7);
			a.stress = clamp(a.stress + 3, 0, 100);
			b.stress = clamp(b.stress + 3, 0, 100);
		} else adjustAffinity(state, a.id, b.id, g.affinity);
	}
	if (g.clean) for (const r of state.properties.flatMap((p) => p.rooms)) r.cleanliness = clamp(r.cleanliness + g.clean, 0, 100);
	state.reputation = clamp(state.reputation + g.rep, 0, 100);
	return {
		ok: true,
		text: {
			key: clashes > 0 ? "msg.gathering.cekcok" : "msg.gathering.seru",
			params: {
				n: guests.length,
				total: pool.length,
				clashes
			}
		}
	};
}
/** Level minimum untuk membuka lantai ke-n (gedung 4 tingkat × 5 kamar = 20 kamar maks). */
const FLOOR_LEVELS = {
	2: 3,
	3: 6,
	4: 9
};
const floorLevel = (floor) => FLOOR_LEVELS[floor] ?? 99;
const NORTH_BASE_COST = 25e6;
const NORTH_PROSPECT_MULT = 1.18;
const NORTH_RENT_MULT = 1.06;
const NORTH_WARUNG_MULT = 1.15;
const round100k = (n) => Math.round(n / 1e5) * 1e5;
/** Biaya beli & bangun 1 slot kamar terkunci di lantai tertentu (progresif per slot & lantai). */
function addRoomCost(state, bathroom, floor = 1) {
	const base = bathroom === "dalam" ? 75e5 : 5e6;
	const prop = state.properties[0];
	const onFloor = prop ? prop.rooms.filter((r) => r.floor === floor).length : 2;
	const pending = state.projects.filter((p) => p.kind === "room" && p.floor === floor).length;
	const slotMult = 1 + Math.max(0, onFloor + pending - 2) * .2;
	const floorMult = floor <= 1 ? 1 : floor === 2 ? 1.2 : floor === 3 ? 1.45 : 1.75;
	return applyBuildDiscount(round100k(base * slotMult * floorMult * inflationFactor(state.clock.elapsedDays)));
}
const FLOOR_BASE_COSTS = {
	2: 16e6,
	3: 28e6,
	4: 45e6
};
/** Biaya upgrade & membuka lantai ke-n (termasuk 2 kamar awal; makin tinggi makin mahal). */
function addFloorCost(state, floor = 2) {
	const base = FLOOR_BASE_COSTS[floor] ?? 45e6 * Math.max(1, floor - 2);
	return applyBuildDiscount(round100k(base * inflationFactor(state.clock.elapsedDays)));
}
/** Banyaknya proyek yang bisa berjalan bersamaan: 1 tukang borongan + tiap tukang karyawan (maks 3) + slot berlian permanen (maks 2). */
const builderCapacity = (state) => 1 + staffCount(state, "tukang") + Math.min(2, state.world?.extraBuilderSlots ?? 0);
/** Nomor lantai berikutnya yang bisa dibangun (memperhitungkan proyek lantai yang sedang berjalan). */
function nextFloorNumber(state) {
	const rooms = state.properties[0]?.rooms ?? [];
	return (rooms.length ? Math.max(...rooms.map((r) => r.floor)) : 1) + state.projects.filter((p) => p.kind === "floor").length + 1;
}
function districtUnlockCost(state) {
	return round100k(NORTH_BASE_COST * inflationFactor(state.clock.elapsedDays));
}
function nextRoomNumber(rooms) {
	let max = 0;
	for (const r of rooms) {
		const m = /^room_(\d+)$/.exec(r.id);
		if (m) max = Math.max(max, Number(m[1]));
	}
	return max + 1;
}
function makeRoom(num, floor, type, bathroom, rentMult = 1) {
	const inside = bathroom === "dalam";
	const baseRent = inside ? 85e4 : 6e5;
	return {
		id: `room_${num}`,
		name: `Kamar ${num}`,
		floor,
		sizeM2: inside ? 12 : 9,
		type,
		rent: Math.round(baseRent * rentMult / 1e4) * 1e4,
		cleanliness: 95,
		condition: 90,
		bathroom,
		facilities: inside ? [
			"kasur",
			"lemari",
			"ac",
			"meja"
		] : [
			"kasur",
			"lemari",
			"kipas"
		],
		tenantId: null,
		neighbors: [],
		kwhMonth: 0,
		kwhLast: 0,
		waterMonth: 0,
		waterLast: 0,
		renovation: null
	};
}
/** Mulai proyek 1 kamar tambahan di lantai yang sudah terbuka (maks 5 kamar per lantai); jadi setelah `ROOM_BUILD_DAYS` hari. */
function addRoom(state, floor, bathroom) {
	if (!gateOpen(state.progress.xp, "ekspansi")) return fail("err.need_level");
	const prop = state.properties[0];
	if (!prop || prop.rooms.length === 0) return fail("err.no_room");
	const onFloor = prop.rooms.filter((r) => r.floor === floor);
	if (onFloor.length === 0) return fail("err.bad_floor");
	const pending = state.projects.filter((p) => p.kind === "room" && p.floor === floor).length;
	if (onFloor.length + pending >= 5) return fail("err.floor_full");
	if (state.projects.length >= builderCapacity(state)) return fail("err.builders_busy");
	const cost = addRoomCost(state, bathroom, floor);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "ekspansi",
		amount: cost,
		note: `room_f${floor}_${bathroom}`,
		capex: true
	});
	startProject(state, {
		kind: "room",
		floor,
		bathroom
	}, 2);
	return OK;
}
/** Mulai proyek buka/upgrade lantai berikutnya (lantai 2-4) beserta 2 kamar awal; jadi setelah `FLOOR_BUILD_DAYS` hari. */
function addFloor(state) {
	const prop = state.properties[0];
	if (!prop || prop.rooms.length === 0) return fail("err.no_room");
	const newFloor = nextFloorNumber(state);
	if (newFloor > 4) return fail("err.max_floors");
	if (levelOf$1(state.progress.xp) < floorLevel(newFloor)) return fail("err.need_level");
	if (state.projects.length >= builderCapacity(state)) return fail("err.builders_busy");
	const cost = addFloorCost(state, newFloor);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "ekspansi",
		amount: cost,
		note: `floor_${newFloor}`,
		capex: true
	});
	startProject(state, {
		kind: "floor",
		floor: newFloor,
		bathroom: "luar"
	}, 5);
	return OK;
}
function startProject(state, p, days) {
	const startDay = state.clock.elapsedDays;
	state.projects.push({
		id: `prj_${startDay}_${state.projects.length}_${p.kind}${p.floor}`,
		...p,
		startDay,
		untilDay: startDay + days
	});
}
/** Selesaikan proyek yang waktunya tiba: kamar/lantai muncul, tetangga dihubungkan ulang, penghuni diberi kabar. */
function finishProjects(state, ctx) {
	const prop = state.properties[0];
	if (!prop || state.projects.length === 0) return;
	const done = state.projects.filter((p) => p.untilDay <= state.clock.elapsedDays);
	if (done.length === 0) return;
	state.projects = state.projects.filter((p) => p.untilDay > state.clock.elapsedDays);
	const rentMult = cityOf(state).rentMult;
	for (const p of done) {
		const type = prop.rooms[0]?.type ?? "campur";
		let num = nextRoomNumber(prop.rooms);
		if (p.kind === "room") {
			const room = makeRoom(num, p.floor, type, p.bathroom, rentMult);
			prop.rooms.push(room);
			addJournal(state, {
				kind: "bangunan",
				textKey: "journal.add_room",
				params: {
					room: room.name,
					floor: p.floor
				}
			});
			pushMessage(state, ctx, {
				from: "Tukang",
				kind: "info",
				textKey: "msg.build_room_done",
				params: { room: room.name }
			});
		} else {
			prop.rooms.push(makeRoom(num++, p.floor, type, "luar", rentMult), makeRoom(num++, p.floor, type, "dalam", rentMult));
			addJournal(state, {
				kind: "bangunan",
				textKey: "journal.add_floor",
				params: { floor: p.floor }
			});
			pushMessage(state, ctx, {
				from: "Tukang",
				kind: "info",
				textKey: "msg.build_floor_done",
				params: { floor: p.floor }
			});
		}
		linkNeighbors(prop.rooms);
	}
}
const constructionSystem = {
	id: "construction",
	onDay(state, ctx) {
		finishProjects(state, ctx);
	}
};
/** Selesaikan seluruh proyek pembangunan kamar/lantai yang sedang berjalan secara instan (dipakai Toko Berlian). */
function rushAllProjects(state, ctx) {
	const count = state.projects.length;
	if (count === 0) return 0;
	for (const p of state.projects) p.untilDay = state.clock.elapsedDays;
	finishProjects(state, ctx);
	return count;
}
/** Buka akses ke kawasan utara peta untuk memperluas pasar kost. */
function unlockDistrict(state, ctx) {
	if (state.world.unlockedNorth) return fail("err.already_unlocked");
	if (!gateOpen(state.progress.xp, "kawasan")) return fail("err.need_level");
	if (state.reputation < 65) return fail("err.need_rep");
	const cost = districtUnlockCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "ekspansi",
		amount: cost,
		note: "unlock_north"
	});
	state.world.unlockedNorth = true;
	addJournal(state, {
		kind: "bangunan",
		textKey: "journal.unlock_north",
		params: {}
	});
	pushMessage(state, ctx, {
		from: "Kabar Kawasan",
		kind: "info",
		textKey: "msg.north_unlocked",
		params: {}
	});
	return OK;
}
const LANDMARK_IDS = [
	"bioskop",
	"jembatan",
	"embung"
];
const CITY_PROJECTS = {
	bioskop: {
		id: "bioskop",
		name: "Bioskop & Foodcourt",
		minLevel: 10,
		cost: 25e7,
		monthlyIncome: 14e6,
		prospectMult: 1.15,
		rentMult: 1.05,
		repBonus: 6,
		perks: [
			"Pendapatan pasif bulanan ~Rp 14 juta dari bagi hasil tiket & tenant foodcourt",
			"Permintaan calon penghuni naik +15% & harga sewa wajar +5%",
			"Bonus langsung +6 reputasi kawasan"
		]
	},
	jembatan: {
		id: "jembatan",
		name: "Revitalisasi Jembatan",
		minLevel: 14,
		cost: 12e8,
		monthlyIncome: 58e6,
		prospectMult: 1.25,
		rentMult: 1.1,
		repBonus: 12,
		perks: [
			"Pendapatan konsesi & komersial jembatan ~Rp 58 juta/bulan",
			"Lonjakan permintaan sewa dari koridor Tebet (+25%) & sewa wajar +10%",
			"Bonus langsung +12 reputasi & ikon kota milik juragan"
		]
	},
	embung: {
		id: "embung",
		name: "Embung Wisata Sinduadi",
		minLevel: 12,
		cost: 45e7,
		monthlyIncome: 24e6,
		prospectMult: 1.12,
		rentMult: 1.06,
		repBonus: 8,
		perks: [
			"Menghadirkan dermaga kayu, perahu bebek wisata, gazebo & lampu taman di Embung Sinduadi (Yogyakarta)",
			"Pendapatan pasif bulanan ~Rp 24 juta dari wisata air & kafe tepi sawah kaki Merapi",
			"Permintaan sewa naik +12%, sewa wajar +6%, serta bonus langsung +8 reputasi"
		]
	}
};
function hasLandmark(state, id) {
	return !!state.world?.landmarks?.[id];
}
function landmarkMultipliers(state) {
	let prospectMult = 1 + (state.world?.rtRep ?? 0) / 100 * .08;
	let rentMult = 1;
	for (const id of LANDMARK_IDS) {
		if (!hasLandmark(state, id)) continue;
		prospectMult *= CITY_PROJECTS[id].prospectMult;
		rentMult *= CITY_PROJECTS[id].rentMult;
	}
	return {
		prospectMult,
		rentMult
	};
}
/** Akuisisi / revitalisasi proyek landmark kota (Bioskop & Foodcourt, Jembatan). */
function acquireLandmark(state, ctx, id) {
	const def = CITY_PROJECTS[id];
	if (!def) return fail("err.bad_building");
	if (hasLandmark(state, id)) return fail("err.already_unlocked");
	if (levelOf$1(state.progress.xp) < def.minLevel) return fail("err.need_level");
	if (state.finance.cash < def.cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "ekspansi",
		amount: def.cost,
		note: `landmark_${id}`,
		capex: true
	});
	state.world.landmarks = {
		...state.world.landmarks ?? {},
		[id]: true
	};
	state.reputation = clamp(state.reputation + def.repBonus, 0, 100);
	addJournal(state, {
		kind: "bangunan",
		textKey: "journal.landmark_acquired",
		params: { name: def.name }
	});
	pushMessage(state, ctx, {
		from: "Pemerintah Kota",
		kind: "info",
		textKey: "msg.landmark_acquired",
		params: {
			name: def.name,
			income: def.monthlyIncome
		}
	});
	return OK;
}
// src/systems/rules.ts
/** Tingkat benturan antara kebiasaan penghuni dan aturan yang berlaku (0, 0.5, atau 1 per aturan). */
function habitConflicts(t, rules) {
	const out = [];
	for (const h of t.habits) for (const r of rulesAgainst(rules, h)) out.push({
		...r,
		habit: h
	});
	return out;
}
const rulesSystem = {
	id: "rules",
	onMonthStart(state, ctx) {
		const bu = playerTitle(state);
		for (const t of livingTenants(state)) {
			if (t.status !== "tinggal") continue;
			for (const c of habitConflicts(t, state.rules)) {
				if (t.openViolations.includes(c.rule)) continue;
				const p = (c.level === 2 ? .6 : .35) * (1 - t.compliance / 100) * 1.3 * (hasDecor(state, "poster_aturan") ? .8 : 1);
				if (!ctx.rng.chance(p)) continue;
				t.openViolations.push(c.rule);
				t.record.violations += 1;
				pushMessage(state, ctx, {
					from: "Bu Sri (tetangga)",
					kind: "tenant",
					textKey: `msg.violation.${c.rule}`,
					params: {
						name: t.name,
						bu,
						sorry: REGION_BY_ID[t.region].sorry
					},
					ref: {
						type: "tenant",
						id: t.id
					}
				});
			}
			if (t.openViolations.length > 0) t.compliance = clamp(t.compliance - 3, 5, 100);
		}
	}
};
function setRule(state, rule, option) {
	const def = RULE_BY_ID[rule];
	if (!def || !def.options.some((o) => o.id === option)) return fail("err.bad_rule");
	if (state.rules[rule] === option) return fail("err.no_change");
	state.rules[rule] = option;
	for (const t of livingTenants(state)) t.openViolations = t.openViolations.filter((r) => ruleLevel(state.rules, r) > 0);
	return OK;
}
/** Tegur penghuni yang melanggar: pelanggaran selesai, kepatuhan naik, tapi dia tidak senang. */
function warnTenant(state, _ctx, tenantId) {
	const t = state.tenants[tenantId];
	if (!t || t.status === "pindah") return fail("err.no_tenant");
	if (t.openViolations.length === 0) return fail("err.no_violation");
	t.openViolations = [];
	t.compliance = clamp(t.compliance + 10, 5, 100);
	t.satisfaction = clamp(t.satisfaction - 2, 0, 100);
	addMemory(t, state, "ditegur", t.traits.includes("pemarah") ? -3 : -1);
	return OK;
}
// src/data/warung.ts
const WARUNG_LEVELS = [
	{
		cost: 5e6,
		income: 1,
		sat: 1.5
	},
	{
		cost: 4e6,
		income: 1.35,
		sat: 2.2
	},
	{
		cost: 8e6,
		income: 1.7,
		sat: 3
	}
];
/** Biaya bahan dari pendapatan kotor. */
const WARUNG_COGS = .55;
// src/systems/warung.ts
const money$1 = (state, base) => Math.round(base * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
const round1$2 = (n) => Math.round(n * 10) / 10;
/** Stok dagangan warung saat ini (0–100; save lama tanpa kolom stock dianggap 100). */
const warungStock = (state) => state.warung.stock === void 0 ? 100 : clamp(state.warung.stock, 0, 100);
/** Pemakaian stok dagangan warung per hari saat warung sudah berdiri. */
function warungDailyBurn(state) {
	if (state.warung.level <= 0) return 0;
	const tenants = livingTenants(state).filter((t) => t.status === "tinggal").length;
	return round1$2(1.6 + tenants * .35 + state.warung.level * .45);
}
/** Biaya restok penuh dagangan warung ke 100% (Rp 0 bila belum bangun atau sudah penuh). */
function warungRestockCost(state) {
	if (state.warung.level <= 0) return 0;
	const missing = Math.max(0, 100 - warungStock(state));
	if (missing < 1) return 0;
	const raw = (7e4 + state.warung.level * 35e3) * (missing / 100) * inflationFactor(state.clock.elapsedDays);
	return Math.max(15e3, Math.round(raw / 5e3) * 5e3);
}
/** Restok dagangan warung kembali ke 100%. */
function restockWarung(state) {
	if (state.warung.level <= 0) return fail("err.no_warung");
	const cost = warungRestockCost(state);
	if (cost <= 0) return fail("err.supply_full");
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "bahan_warung",
		amount: cost,
		note: "restock_warung"
	});
	state.warung.stock = 100;
	return OK;
}
/** Biaya membangun (level 0 → 1) atau menaikkan ke level berikutnya; null bila sudah maksimal. */
function warungNextCost(state) {
	const next = WARUNG_LEVELS[state.warung.level];
	return next ? money$1(state, next.cost) : null;
}
function revenue(state, mult) {
	const f = inflationFactor(state.clock.elapsedDays);
	let total = 0;
	for (const t of livingTenants(state)) {
		if (t.status !== "tinggal") continue;
		const spend = clamp(t.cash * .06 + 4e4 * f, 4e4 * f, 26e4 * f);
		total += spend * mult * (.85 + .15 * state.market.demandIndex) * (.88 + .12 * t.payReliability);
	}
	const multNorth = state.world.unlockedNorth ? NORTH_WARUNG_MULT : 1;
	return Math.round(total * multNorth / 1e3) * 1e3;
}
/** Kepuasan penghuni dari adanya warung di kost. */
function warungSatisfaction(state, t) {
	const lv = WARUNG_LEVELS[state.warung.level - 1];
	return lv ? lv.sat * (t.traits.includes("hemat") ? .6 : 1) : 0;
}
function upgrade(state) {
	const cost = warungNextCost(state);
	if (cost === null) return fail("err.maxed");
	if (!gateOpen(state.progress.xp, "warung")) return fail("err.need_level");
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: `warung_${state.warung.level + 1}`,
		capex: true
	});
	state.warung.level += 1;
	state.warung.stock = 100;
	return OK;
}
const buildWarung = (state) => state.warung.level > 0 ? fail("err.already_has") : upgrade(state);
const upgradeWarung = (state) => state.warung.level === 0 ? fail("err.no_warung") : upgrade(state);
const warungSystem = {
	id: "warung",
	onDay(state) {
		if (state.warung.level <= 0) return;
		const burn = warungDailyBurn(state);
		const cur = warungStock(state);
		state.warung.stock = clamp(round1$2(cur - burn), 0, 100);
		if (state.automation?.autoWarung && state.warung.stock < 30) {
			const cost = warungRestockCost(state);
			if (cost > 0 && state.finance.cash >= cost) {
				book(state, {
					kind: "expense",
					category: "bahan_warung",
					amount: cost,
					note: "auto_restock_warung"
				});
				state.warung.stock = 100;
			}
		}
	},
	onMonthStart(state) {
		const lv = WARUNG_LEVELS[state.warung.level - 1];
		if (!lv) {
			state.warung.lastProfit = 0;
			return;
		}
		const prev = prevPeriod(state.clock.date);
		const st = warungStock(state);
		const stockMult = st <= 0 ? .72 : st >= 40 && state.automation?.autoWarung ? 1.08 : 1;
		const gross = Math.round(revenue(state, lv.income) * stockMult / 1e3) * 1e3;
		const cost = Math.round(gross * WARUNG_COGS);
		book(state, {
			kind: "income",
			category: "warung",
			amount: gross,
			period: prev
		});
		book(state, {
			kind: "expense",
			category: "bahan_warung",
			amount: cost,
			period: prev
		});
		state.warung.lastProfit = gross - cost;
	}
};
// src/systems/supplies.ts
const round1$1 = (n) => Math.round(n * 10) / 10;
function dailyBurn(state) {
	const occ = allRooms(state).filter((r) => r.tenantId).length;
	const tenants = livingTenants(state).filter((t) => t.status === "tinggal").length;
	return {
		token: round1$1(1.2 + occ * .4),
		galon: round1$1(.8 + tenants * .55),
		gas: round1$1(.6 + (hasCommon(state, "dapur") ? .5 : 0) + state.warung.level * .6 + tenants * .2)
	};
}
function refillCost(state, kind) {
	const missing = Math.max(0, 100 - state.supplies[kind]);
	if (missing < 1) return 0;
	const def = SUPPLY_DEFS[kind];
	const raw = def.fullCost * (missing / 100) * inflationFactor(state.clock.elapsedDays);
	return Math.max(def.minCost, Math.round(raw / 5e3) * 5e3);
}
function refillAllCost(state) {
	return SUPPLY_KINDS.reduce((a, k) => a + refillCost(state, k), 0);
}
function supplySatisfaction(state) {
	const empty = SUPPLY_KINDS.filter((k) => state.supplies[k] <= 0).length;
	if (empty > 0) return -empty * 6;
	if (SUPPLY_KINDS.every((k) => state.supplies[k] >= 40)) return 2;
	return 0;
}
function refillSupply(state, kind) {
	const targets = kind === "all" ? SUPPLY_KINDS.filter((k) => state.supplies[k] < 99) : [kind];
	if (targets.length === 0 || targets.length === 1 && state.supplies[targets[0]] >= 99) return fail("err.supply_full");
	const cost = targets.reduce((a, k) => a + refillCost(state, k), 0);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "stok",
		amount: cost,
		note: kind
	});
	for (const k of targets) {
		state.supplies[k] = 100;
		state.supplies.warned[k] = false;
	}
	return OK;
}
const suppliesSystem = {
	id: "supplies",
	onDay(state, ctx) {
		const burn = dailyBurn(state);
		const hasManager = hasStaff(state, "pengelola");
		const smart = !!state.world?.smartAssist;
		const autoOn = !!state.automation?.autoSupply;
		for (const k of SUPPLY_KINDS) {
			state.supplies[k] = clamp(round1$1(state.supplies[k] - burn[k]), 0, 100);
			const threshold = smart ? 35 : 25;
			if (autoOn && state.supplies[k] < threshold || hasManager && state.supplies[k] < 15) {
				const rawCost = refillCost(state, k);
				const disc = Math.max(.75, 1 - (autoOn && hasManager ? .1 : 0) - (smart ? .15 : 0));
				const cost = disc < 1 ? Math.max(5e3, Math.round(rawCost * disc / 5e3) * 5e3) : rawCost;
				if (cost > 0 && state.finance.cash >= cost) {
					book(state, {
						kind: "expense",
						category: "stok",
						amount: cost,
						note: `auto_${k}`
					});
					state.supplies[k] = 100;
					state.supplies.warned[k] = false;
					continue;
				}
			}
			if (state.supplies[k] < 20 && !state.supplies.warned[k]) {
				state.supplies.warned[k] = true;
				pushMessage(state, ctx, {
					from: "Stok Kost",
					kind: "info",
					textKey: "msg.supply_low",
					params: { item: `supply.${k}` }
				});
			}
		}
	}
};
// src/systems/wellbeing.ts
/**
* Kost yang bereputasi baik boleh menaruh harga sedikit lebih tinggi dan penghuni menganggapnya wajar;
* reputasi buruk menekan harga yang bisa diterima. Reputasi 50 = netral (×1,0), 100 = ×1,1, 0 = ×0,9.
*/
const reputationPremium = (state) => .9 + .2 * (state.reputation / 100);
/** Harga pasar wajar untuk sebuah kamar saat ini (maksimal `MAX_ROOM_RENT` = Rp 4.000.000). */
function marketRentFor(state, sizeM2, inside, facilities = [], painted = false) {
	const raw = ECONOMY.marketRent * reputationPremium(state) * inflationFactor(state.clock.elapsedDays) * state.market.rentIndex * cityOf(state).rentMult * (state.world.unlockedNorth ? NORTH_RENT_MULT : 1) * landmarkMultipliers(state).rentMult * (1 + (sizeM2 - 9) * .04) * (inside ? 1.3 : 1) * (1 + facilityPremium(facilities) + (painted ? .03 : 0)) * (1 + buildingRentPremium(state));
	return Math.min(MAX_ROOM_RENT, raw);
}
/** Pengaruh harga sewa ke mood: negatif bila lebih mahal dari pasaran, positif bila diskon (maks. +10, min. −18). */
const priceMood = (ratio, hemat = false) => clamp((1 - ratio) * 30 * (hemat ? 1.5 : 1), -18, 10);
/** Rincian faktor kepuasan dan targetnya (0-100). */
function satisfactionFactors(state, t) {
	const room = t.roomId ? findRoom(state, t.roomId) : void 0;
	const f = [];
	if (room) {
		const cleanSens = t.traits.includes("rapi") ? 1.5 : t.traits.includes("jorok") ? .5 : 1;
		f.push({
			key: "sat.clean",
			value: (room.cleanliness - 60) * .15 * cleanSens
		});
		f.push({
			key: "sat.condition",
			value: (room.condition - 60) * .12
		});
		const fac = room.facilities.reduce((a, x) => a + (FACILITY_VALUE[x] ?? 0), 0);
		f.push({
			key: "sat.facilities",
			value: clamp((fac - 7) * .8, -4, 8) + (room.bathroom === "dalam" ? 4 : 0) + themeSatisfaction(room, t.traits)
		});
		const ratio = t.rent / marketRentFor(state, room.sizeM2, room.bathroom === "dalam", room.facilities, !!room.painted);
		f.push({
			key: "sat.price",
			value: priceMood(ratio, t.traits.includes("hemat"))
		});
	}
	f.push({
		key: "sat.noise",
		value: -(t.noiseHeard * .25)
	});
	f.push({
		key: "sat.stress",
		value: t.stress > 30 ? -(t.stress - 30) * .12 : 0
	});
	f.push({
		key: "sat.sick",
		value: t.sickUntil ? -8 : 0
	});
	f.push({
		key: "sat.bond",
		value: clamp((bondOf(t, state.clock.date) - 50) * .3, -12, 12)
	});
	const chafe = habitConflicts(t, state.rules).reduce((a, c) => a + (c.level === 2 ? 5 : 2.5), 0);
	const calm = t.traits.includes("pendiam") || t.traits.includes("religius") || t.traits.includes("rapi") ? Math.min(4, totalStrictness(state.rules) * .7) : 0;
	const guestsOk = t.traits.includes("ramah") ? -ruleLevel(state.rules, "tamu") * 1.5 : 0;
	f.push({
		key: "sat.rules",
		value: calm - chafe + guestsOk
	});
	const open = livingTenants(state).reduce((a, x) => a + (x.id !== t.id && x.status === "tinggal" ? x.openViolations.length : 0), 0);
	f.push({
		key: "sat.order",
		value: -Math.min(5, open * 1.5) * (t.traits.includes("rapi") || t.traits.includes("religius") ? 1.4 : 1)
	});
	f.push({
		key: "sat.common",
		value: commonSatisfaction(state, t)
	});
	f.push({
		key: "sat.staff",
		value: staffSatisfaction(state)
	});
	f.push({
		key: "sat.warung",
		value: warungSatisfaction(state, t)
	});
	const lotBonus = lotSatisfactionBonus(state);
	if (lotBonus > 0) f.push({
		key: "sat.lot_business",
		value: lotBonus
	});
	f.push({
		key: "sat.decor",
		value: decorSatisfaction(state, t)
	});
	f.push({
		key: "sat.social",
		value: socialFactor(state, t)
	});
	f.push({
		key: "sat.supplies",
		value: supplySatisfaction(state)
	});
	f.push({
		key: "sat.personality",
		value: t.traits.includes("ramah") ? 4 : t.traits.includes("pemarah") ? -4 : 0
	});
	return {
		target: clamp(57 + f.reduce((a, x) => a + x.value, 0), 0, 100),
		factors: f
	};
}
function stressTarget(state, t) {
	let s = 25;
	s += t.noiseHeard * .2;
	if (t.cash < t.rent * .3) s += 15;
	if (t.pendingIncome) s += 8;
	if (t.sickUntil) s += 10;
	const room = t.roomId ? findRoom(state, t.roomId) : void 0;
	if (room && room.cleanliness < 40) s += 8;
	if (t.traits.includes("ramah")) s -= 5;
	if (t.traits.includes("religius")) s -= 3;
	return clamp(s, 0, 100);
}
const isRainySeason = (m) => m >= 11 || m <= 3;
const UNHAPPY_KEY = {
	"sat.clean": "msg.unhappy.clean",
	"sat.condition": "msg.unhappy.condition",
	"sat.facilities": "msg.unhappy.generic",
	"sat.price": "msg.unhappy.price",
	"sat.noise": "msg.unhappy.noise",
	"sat.stress": "msg.unhappy.generic",
	"sat.sick": "msg.unhappy.generic",
	"sat.bond": "msg.unhappy.bond",
	"sat.personality": "msg.unhappy.generic",
	"sat.rules": "msg.unhappy.generic",
	"sat.social": "msg.unhappy.social",
	"sat.common": "msg.unhappy.generic",
	"sat.staff": "msg.unhappy.generic",
	"sat.warung": "msg.unhappy.generic",
	"sat.decor": "msg.unhappy.generic",
	"sat.supplies": "msg.unhappy.supplies",
	"sat.order": "msg.unhappy.order"
};
const wellbeingSystem = {
	id: "wellbeing",
	onDay(state, ctx) {
		const date = state.clock.date;
		for (const t of livingTenants(state)) {
			if (t.sickUntil) {
				if (compareDate(date, t.sickUntil) >= 0) t.sickUntil = null;
			} else {
				const room = t.roomId ? findRoom(state, t.roomId) : void 0;
				const p = .0025 * (isRainySeason(date.m) ? 2.5 : 1) * (room && room.cleanliness < 40 ? 2 : 1) * (t.stress > 60 ? 1.5 : 1);
				if (ctx.rng.chance(p)) {
					t.sickUntil = addDays(date, ctx.rng.int(3, 7));
					if (ctx.rng.chance(.5)) pushMessage(state, ctx, {
						from: t.name,
						kind: "tenant",
						textKey: "msg.sick",
						params: {
							name: t.name,
							bu: playerTitle(state),
							sorry: REGION_BY_ID[t.region].sorry
						},
						ref: {
							type: "tenant",
							id: t.id
						}
					});
				}
			}
			t.health = t.sickUntil ? Math.max(35, t.health - 8) : Math.min(100, t.health + 5);
			t.stress += (stressTarget(state, t) - t.stress) * .05;
			const { target } = satisfactionFactors(state, t);
			const rate = .02 + (100 - t.patience) / 100 * .03;
			t.satisfaction = clamp(t.satisfaction + (target - t.satisfaction) * rate, 0, 100);
		}
	},
	onMonthStart(state, ctx) {
		for (const t of livingTenants(state)) {
			if (t.status !== "tinggal" || t.satisfaction >= 45) continue;
			if (!ctx.rng.chance(.5)) continue;
			const { factors } = satisfactionFactors(state, t);
			const worst = [...factors].sort((a, b) => a.value - b.value)[0];
			pushMessage(state, ctx, {
				from: t.name,
				kind: "tenant",
				textKey: UNHAPPY_KEY[worst?.key ?? ""] ?? "msg.unhappy.generic",
				params: {
					name: t.name,
					bu: playerTitle(state),
					sorry: REGION_BY_ID[t.region].sorry
				},
				ref: {
					type: "tenant",
					id: t.id
				}
			});
		}
	}
};
// src/systems/reputation.ts
/** Rata-rata bintang dari ulasan terbaru; null bila belum ada. */
function reviewAverage(state, last = 10) {
	const rs = state.reviews.slice(-last);
	return rs.length ? rs.reduce((a, r) => a + r.stars, 0) / rs.length : null;
}
/** Skor kamar 0-100 dari kebersihan dan kondisi, rata-rata semua kamar. */
function roomScore(state) {
	const rooms = allRooms(state);
	if (rooms.length === 0) return 0;
	return rooms.reduce((a, r) => a + (r.cleanliness + r.condition) / 2, 0) / rooms.length;
}
/** Penyusun reputasi: target jangka panjang (0-100) dan rinciannya. Murni, tanpa RNG. */
function reputationFactors(state) {
	const f = [];
	const living = livingTenants(state).filter((t) => t.status === "tinggal");
	if (living.length > 0) {
		const avg = living.reduce((a, t) => a + t.satisfaction, 0) / living.length;
		f.push({
			key: "rep.satisfaction",
			value: (avg - 65) * .4
		});
	}
	f.push({
		key: "rep.rooms",
		value: (roomScore(state) - 60) * .25
	});
	const stars = reviewAverage(state);
	if (stars !== null) f.push({
		key: "rep.reviews",
		value: (stars - 3.5) * 8
	});
	const rooms = allRooms(state);
	if (rooms.length > 0) {
		const avgRent = rooms.reduce((a, r) => a + r.rent, 0) / rooms.length;
		const market = rooms.reduce((a, r) => a + marketRentFor(state, r.sizeM2, r.bathroom === "dalam", r.facilities), 0) / rooms.length / reputationPremium(state);
		f.push({
			key: "rep.price",
			value: clamp((1 - avgRent / market) * 10, -6, 6)
		});
	}
	const open = living.reduce((a, t) => a + t.openViolations.length, 0);
	const appeal = appealTotal(state);
	if (appeal > 0) f.push({
		key: "rep.facilities",
		value: Math.min(6, appeal * .7)
	});
	if (living.length >= 2) f.push({
		key: "rep.social",
		value: clamp(averageAffinity(state) * .12, -5, 5)
	});
	const empty = SUPPLY_KINDS.filter((k) => state.supplies[k] <= 0).length;
	if (empty > 0) f.push({
		key: "rep.supplies",
		value: -Math.min(12, empty * 4)
	});
	f.push({
		key: "rep.order",
		value: -Math.min(8, open * 2)
	});
	return {
		target: clamp(50 + f.reduce((a, x) => a + x.value, 0), 0, 100),
		factors: f
	};
}
const starsFor = (sat) => sat >= 85 ? 5 : sat >= 70 ? 4 : sat >= 55 ? 3 : sat >= 40 ? 2 : 1;
/** Ulasan dari penghuni yang pindah; yang kabur tidak sempat menulis. */
function addReview(state, ctx, t, reason) {
	if (reason === "kabur") return null;
	let stars = starsFor(t.satisfaction);
	if (reason === "diusir") stars = Math.min(stars, 2);
	const review = {
		date: { ...state.clock.date },
		name: t.name,
		stars,
		textKey: `review.${stars}.${ctx.rng.int(1, 2)}`
	};
	state.reviews.push(review);
	if (state.reviews.length > 30) state.reviews.shift();
	return review;
}
const reputationSystem = {
	id: "reputation",
	onMonthStart(state) {
		const { target } = reputationFactors(state);
		state.reputation = clamp(state.reputation + (target - state.reputation) * .15, 0, 100);
	}
};
// src/systems/economy.ts
const REGIME_TARGET = {
	normal: {
		rent: 1,
		demand: 1
	},
	boom: {
		rent: 1.12,
		demand: 1.22
	},
	resesi: {
		rent: .9,
		demand: .74
	}
};
const NEXT_WEIGHTS = {
	normal: [
		["normal", 50],
		["boom", 25],
		["resesi", 25]
	],
	boom: [["normal", 70], ["resesi", 30]],
	resesi: [["normal", 70], ["boom", 30]]
};
/** Harga sewa pasar rata-rata sebuah kamar standar saat ini. */
const marketAverageRent = (state) => ECONOMY.marketRent * inflationFactor(state.clock.elapsedDays) * state.market.rentIndex * cityOf(state).rentMult;
/** Pengali penghasilan penghuni: resesi menggerus, boom menambah. */
const incomeMult = (state) => state.market.regime === "boom" ? 1.03 : state.market.regime === "resesi" ? .94 : 1;
/** Pengali peluang uang masuk telat. */
const delayMult = (state) => state.market.regime === "resesi" ? 1.4 : 1;
/** Daya tarik sebuah kost (0-100): reputasi, kualitas, dan kewajaran harga. */
function attractiveness(reputation, quality, rent, market) {
	const value = clamp(60 - (rent / market - 1) * 120, 0, 100);
	return .4 * reputation + .35 * quality + .25 * value;
}
function playerQuality(state) {
	return clamp(roomScore(state) + appealTotal(state) * 3, 0, 100);
}
function playerAvgRent(state) {
	const rooms = allRooms(state);
	return rooms.length ? rooms.reduce((a, r) => a + r.rent, 0) / rooms.length : 0;
}
const playerAttractiveness = (state) => attractiveness(state.reputation, playerQuality(state), playerAvgRent(state) || marketAverageRent(state), marketAverageRent(state));
function rivalRent(state, r) {
	return r.promoUntilDay > state.clock.elapsedDays ? r.rent * .85 : r.rent;
}
const rivalAttractiveness = (state, r) => attractiveness(r.reputation, r.quality, rivalRent(state, r), marketAverageRent(state));
/** Pengali kedatangan calon penghuni dari persaingan: lebih menarik dari rata-rata = lebih banyak calon. */
function competitionMult(state) {
	if (state.rivals.length === 0) return 1;
	const mine = playerAttractiveness(state);
	const all = [mine, ...state.rivals.map((r) => rivalAttractiveness(state, r))];
	const mean = all.reduce((a, b) => a + b, 0) / all.length;
	return clamp(Math.pow(mine / Math.max(1, mean), 1.3), .6, 1.5);
}
/** Peringkat kost di kawasan, dari yang paling menarik. */
function ranking(state) {
	const rooms = allRooms(state);
	const occ = rooms.length ? rooms.filter((r) => r.tenantId).length / rooms.length : 0;
	return [{
		id: "me",
		name: state.properties[0]?.name ?? "",
		player: true,
		score: playerAttractiveness(state),
		reputation: state.reputation,
		quality: playerQuality(state),
		rent: playerAvgRent(state),
		occupancy: occ
	}, ...state.rivals.map((r) => ({
		id: r.id,
		name: r.name,
		player: false,
		score: rivalAttractiveness(state, r),
		reputation: r.reputation,
		quality: r.quality,
		rent: rivalRent(state, r),
		occupancy: r.occupancy
	}))].sort((a, b) => b.score - a.score);
}
const economySystem = {
	id: "economy",
	onMonthStart(state, ctx) {
		const day = state.clock.elapsedDays;
		const m = state.market;
		if (day >= m.regimeUntilDay) {
			const next = ctx.rng.weighted(NEXT_WEIGHTS[m.regime]);
			if (next !== m.regime) pushMessage(state, ctx, {
				from: "Kabar Kost",
				kind: "info",
				textKey: `msg.economy.${next}`,
				params: {}
			});
			m.regime = next;
			m.regimeUntilDay = day + ctx.rng.int(4, 10) * 30;
		}
		const target = REGIME_TARGET[m.regime];
		m.rentIndex = clamp(m.rentIndex + (target.rent - m.rentIndex) * .25 + ctx.rng.float(-.01, .01), .8, 1.25);
		m.demandIndex = clamp(m.demandIndex + (target.demand - m.demandIndex) * .25 + ctx.rng.float(-.03, .03), .6, 1.4);
		m.history.push({
			period: prevPeriod(state.clock.date),
			rentIndex: Math.round(m.rentIndex * 1e3) / 1e3,
			regime: m.regime
		});
		if (m.history.length > 36) m.history.shift();
		const market = marketAverageRent(state);
		const mine = playerAttractiveness(state);
		for (const r of state.rivals) {
			const goal = market * STRATEGY_RENT[r.strategy] * (.9 + .2 * (r.quality / 100));
			r.rent = Math.round((r.rent + (goal - r.rent) * .3 + ctx.rng.float(-15e3, 15e3)) / 1e4) * 1e4;
			if (r.quality < 98 && ctx.rng.chance(r.strategy === "mewah" ? .6 : .45)) r.quality = clamp(r.quality + ctx.rng.int(1, 3), 0, 98);
			const a = rivalAttractiveness(state, r);
			const all = [mine, ...state.rivals.map((x) => rivalAttractiveness(state, x))];
			const occTarget = clamp(.55 + .45 * (a / (all.reduce((s, v) => s + v, 0) / all.length) - .8) + (m.demandIndex - 1) * .3, .3, 1);
			r.occupancy = clamp(r.occupancy + (occTarget - r.occupancy) * .4, .25, 1);
			r.reputation = clamp(r.reputation + (.6 * r.quality + .4 * r.occupancy * 100 - r.reputation) * .1, 0, 100);
			if (r.promoUntilDay <= day && r.occupancy < .6 && ctx.rng.chance(.25)) {
				r.promoUntilDay = day + 30;
				pushMessage(state, ctx, {
					from: "Bu Sri (tetangga)",
					kind: "info",
					textKey: "msg.rival_promo",
					params: { rival: r.name }
				});
			}
		}
		const best = state.rivals.reduce((b, r) => !b || rivalAttractiveness(state, r) > rivalAttractiveness(state, b) ? r : b, null);
		if (!best) return;
		const gap = rivalAttractiveness(state, best) - mine;
		for (const t of livingTenants(state)) {
			if (t.status !== "tinggal" || t.satisfaction >= 50) continue;
			const p = .12 * clamp(gap / 30 + .5, 0, 1.5);
			if (!ctx.rng.chance(p)) continue;
			t.status = "pamit";
			t.leaveReason = "pindah_saingan";
			t.leaveOn = {
				...state.clock.date,
				d: Math.min(28, state.clock.date.d + 7)
			};
			pushMessage(state, ctx, {
				from: t.name,
				kind: "tenant",
				textKey: "msg.poached",
				params: {
					name: t.name,
					rival: best.name,
					bu: state.player.gender === "ibu" ? "Bu" : "Pak"
				},
				ref: {
					type: "tenant",
					id: t.id
				}
			});
		}
	}
};
// src/systems/cityEconomy.ts
const MABA = {
	id: "maba",
	kost: 1.3,
	kinds: {
		burjo: 1.25,
		angkringan: 1.25,
		laundry: 1.2,
		fotokopi: 1.1,
		kafe: 1.1,
		rental_motor: .95,
		homestay: .9
	}
};
const KULIAH = {
	id: "kuliah",
	kost: 1,
	kinds: {
		fotokopi: 1.15,
		burjo: 1.05,
		angkringan: 1.05
	}
};
const LIBUR_AKHIR = {
	id: "libur_akhir",
	kost: .85,
	kinds: {
		burjo: .8,
		angkringan: .85,
		fotokopi: .7,
		laundry: .85,
		kafe: 1.15,
		rental_motor: 1.35,
		homestay: 1.45
	}
};
const GENAP = {
	id: "genap",
	kost: 1.15,
	kinds: {
		burjo: 1.1,
		angkringan: 1.1,
		laundry: 1.1,
		fotokopi: 1
	}
};
const UJIAN = {
	id: "ujian",
	kost: 1,
	kinds: {
		fotokopi: 1.45,
		burjo: 1.1,
		kafe: 1.1,
		angkringan: 1.05
	}
};
const LIBUR_PANJANG = {
	id: "libur_panjang",
	kost: .7,
	kinds: {
		burjo: .75,
		angkringan: .85,
		fotokopi: .9,
		laundry: .8,
		kafe: 1.1,
		rental_motor: 1.4,
		homestay: 1.4
	}
};
/** Bulan 1-12 -> musim Yogyakarta: ganjil mulai Agustus, libur akhir tahun, genap mulai Februari, ujian Mei, libur panjang Juni-Juli. */
const YOGYA_BY_MONTH = {
	1: LIBUR_AKHIR,
	2: GENAP,
	3: KULIAH,
	4: KULIAH,
	5: UJIAN,
	6: LIBUR_PANJANG,
	7: LIBUR_PANJANG,
	8: MABA,
	9: MABA,
	10: KULIAH,
	11: KULIAH,
	12: LIBUR_AKHIR
};
function seasonOf(cityId, month) {
	return cityId === "yogyakarta" ? YOGYA_BY_MONTH[month] ?? null : null;
}
const kostSeasonMult = (cityId, month) => seasonOf(cityId, month)?.kost ?? 1;
const kindSeasonMult = (cityId, month, kind) => seasonOf(cityId, month)?.kinds[kind] ?? 1;
/** Peluang persaingan usaha bergantung kota: modal kecil di Yogyakarta membuat pesaing lebih cepat datang (angkringan paling gampang ditiru). */
function rivalRateMult(cityId, kind) {
	if (cityId !== "yogyakarta") return 1;
	return kind === "angkringan" ? 1.6 : kind === "burjo" || kind === "fotokopi" ? 1.3 : kind === "homestay" ? .8 : 1.15;
}
// src/data/branchOps.ts
/** Pengali harga pasar tiap jenis kamar pondok. */
const BRANCH_KIND_MULT = {
	bilik: .75,
	ac: 1,
	paviliun: 1.4
};
/** Susunan 8 kamar pondok cabang: nama, jenis. */
const BRANCH_LAYOUT = [
	{
		name: "Bilik Melati",
		kind: "bilik"
	},
	{
		name: "Bilik Mawar",
		kind: "bilik"
	},
	{
		name: "Bilik Kenanga",
		kind: "bilik"
	},
	{
		name: "Bilik Cempaka",
		kind: "bilik"
	},
	{
		name: "Kamar Sekar",
		kind: "ac"
	},
	{
		name: "Kamar Arum",
		kind: "ac"
	},
	{
		name: "Kamar Kinanti",
		kind: "ac"
	},
	{
		name: "Paviliun Joglo",
		kind: "paviliun"
	}
];
/** Asal daerah penghuni dan bauran pekerjaan khas tiap kota (Yogyakarta = kota pelajar). */
const CITY_PROFILE = {
	yogyakarta: {
		regions: ["jawa"],
		jobs: [
			["mahasiswa", 70],
			["karyawan", 8],
			["freelancer", 8],
			["ojol", 4],
			["guru_honorer", 5],
			["perawat", 5]
		]
	},
	bandung: {
		regions: ["sunda"],
		jobs: [
			["mahasiswa", 38],
			["karyawan", 24],
			["freelancer", 16],
			["pekerja_pabrik", 10],
			["ojol", 6],
			["perawat", 6]
		]
	},
	surabaya: {
		regions: ["jawa", "madura"],
		jobs: [
			["karyawan", 32],
			["pekerja_pabrik", 24],
			["mahasiswa", 20],
			["ojol", 10],
			["freelancer", 8],
			["perawat", 6]
		]
	}
};
/** Kegiatan pondok: kebersamaan khas anak kost. */
const BRANCH_ACTIVITIES = [
	{
		id: "ngangkring",
		cost: 15e4,
		cooldownDays: 3,
		mood: 6,
		clean: 0,
		rep: .5
	},
	{
		id: "kerja_bakti",
		cost: 0,
		cooldownDays: 7,
		mood: 3,
		clean: 25,
		rep: .3
	},
	{
		id: "selamatan",
		cost: 45e4,
		cooldownDays: 30,
		mood: 12,
		clean: 0,
		rep: 1.5
	}
];
// src/systems/branchOps.ts
const roundK$4 = (n) => Math.round(n / 1e3) * 1e3;
const stayOf = (ctx, occ) => {
	const [lo, hi] = OCCUPATION_BY_ID[occ].stayMonths;
	return Math.max(3, Math.round(ctx.rng.int(lo, hi) * .6));
};
const round25 = (n) => Math.round(n / 25e3) * 25e3;
const UPKEEP = 25e4;
const UTILITIES_PER_ROOM = 12e4;
/** Harga pasar kamar standar (AC) di kota itu sekarang. */
function branchMarketRent(state, cityId) {
	const city = CITY_BY_ID[cityId];
	return round25(ECONOMY.marketRent * inflationFactor(state.clock.elapsedDays) * state.market.rentIndex * city.rentMult);
}
const branchRoomSuggested = (state, cityId, kind) => round25(branchMarketRent(state, cityId) * BRANCH_KIND_MULT[kind]);
function newId(state, ops, prefix, cityId) {
	ops.seq += 1;
	return `${cityId}_${prefix}${ops.seq}`;
}
function makeProfile(ctx, cityId) {
	const prof = CITY_PROFILE[cityId];
	const occupation = prof ? ctx.rng.weighted(prof.jobs) : ctx.rng.weighted([
		["mahasiswa", 40],
		["karyawan", 40],
		["freelancer", 20]
	]);
	const regionId = prof ? ctx.rng.pick(prof.regions) : "jawa";
	const region = REGION_BY_ID[regionId] ?? REGION_BY_ID.jawa;
	const gender = ctx.rng.chance(.5) ? "L" : "P";
	const name = `${ctx.rng.pick(region.first[gender])} ${ctx.rng.pick(region.last)}`;
	const [lo, hi] = OCCUPATION_BY_ID[occupation].income;
	return {
		name,
		gender,
		occupation,
		income: ctx.rng.int(lo, hi)
	};
}
/** Rencana awal: delapan kamar pondok dengan harga sesuai pasar kota. Cabang lama (≥ 30 hari) diisi beberapa penghuni awal. */
function ensureOps(state, b, ctx) {
	if (b.ops) return b.ops;
	const ops = {
		rooms: [],
		tenants: [],
		prospects: [],
		reputation: clamp(45 + state.reputation * .15, 30, 70),
		seq: 0
	};
	BRANCH_LAYOUT.forEach((l, i) => {
		ops.rooms.push({
			id: `${b.cityId}_r${i + 1}`,
			name: l.name,
			kind: l.kind,
			rent: branchRoomSuggested(state, b.cityId, l.kind),
			cleanliness: 80,
			tenantId: null
		});
	});
	b.ops = ops;
	const age = state.clock.elapsedDays - b.openedDay;
	{
		const seed = age < 30 ? 3 : Math.min(5, 2 + Math.floor(age / 90));
		for (let i = 0; i < seed; i++) {
			const room = ops.rooms.find((r) => !r.tenantId && r.kind !== "paviliun");
			if (!room) break;
			const p = makeProfile(ctx, b.cityId);
			moveIn(state, b, room, {
				name: p.name,
				gender: p.gender,
				occupation: p.occupation,
				budget: Math.max(room.rent, round25(p.income * .35)),
				stayMonths: stayOf(ctx, p.occupation)
			});
		}
	}
	return ops;
}
function moveIn(state, b, room, p) {
	const ops = b.ops;
	const t = {
		id: newId(state, ops, "t", b.cityId),
		name: p.name,
		gender: p.gender,
		occupation: p.occupation,
		roomId: room.id,
		budget: p.budget,
		sinceDay: state.clock.elapsedDays,
		stayMonths: p.stayMonths,
		mood: 62,
		arrears: 0
	};
	ops.tenants.push(t);
	room.tenantId = t.id;
	ops.moveIns = (ops.moveIns ?? 0) + 1;
	return t;
}
function moveOut(ops, t) {
	const room = ops.rooms.find((r) => r.id === t.roomId);
	if (room) room.tenantId = null;
	ops.tenants = ops.tenants.filter((x) => x.id !== t.id);
	ops.moveOuts = (ops.moveOuts ?? 0) + 1;
}
/** Daya tarik pondok untuk calon penghuni (≈ 0–1,5). */
function branchDemand(state, b) {
	const ops = b.ops;
	const city = CITY_BY_ID[b.cityId];
	const season = kostSeasonMult(b.cityId, state.clock.date.m);
	const boost = 1 + cityBusinessBoost(state, b.cityId);
	const quality = 1 + BRANCH_LEVEL_BONUS * (b.level ?? 0);
	const rep = .6 + ops.reputation / 100 * .8;
	return clamp(.32 * season * boost * quality * rep * city.demandMult * state.market.demandIndex, 0, 1.6);
}
/** Calon yang cocok menempati kamar itu: harga kamar tidak melebihi anggaran × 1,1 dan jenis kamar sesuai keinginan. */
const prospectFits = (p, room) => !room.tenantId && room.rent <= p.budget * 1.1 && (!p.wants || p.wants === room.kind);
function tenantMoodTarget(state, b, t, room) {
	const ops = b.ops;
	const fairness = clamp((t.budget - room.rent) / Math.max(1, t.budget) * 40, -25, 20);
	const market = branchRoomSuggested(state, b.cityId, room.kind);
	const value = clamp((market - room.rent) / Math.max(1, market) * 25, -15, 15);
	return clamp(52 + (room.cleanliness - 60) * .3 + fairness * .6 + value * .5 + (ops.reputation - 50) * .12 + (b.manager ? 4 : 0) + (b.level ?? 0) * 2, 5, 95);
}
function dailyBranch(state, b, ctx) {
	const ops = ensureOps(state, b, ctx);
	const day = state.clock.elapsedDays;
	ops.prospects = ops.prospects.filter((p) => p.expiresDay >= day);
	for (const r of ops.rooms) if (r.tenantId) r.cleanliness = clamp(r.cleanliness - .6 + (b.manager ? 1 : 0), 0, 100);
	else if (b.manager) r.cleanliness = clamp(r.cleanliness + 1, 0, 90);
	for (const t of ops.tenants) {
		const room = ops.rooms.find((r) => r.id === t.roomId);
		if (room) t.mood = clamp(t.mood + (tenantMoodTarget(state, b, t, room) - t.mood) * .08, 0, 100);
	}
	const vacant = ops.rooms.filter((r) => !r.tenantId).length;
	if (vacant > 0 && ops.prospects.length < Math.min(6, vacant + 2)) {
		const demand = branchDemand(state, b);
		const n = (ctx.rng.chance(Math.min(1, demand)) ? 1 : 0) + (demand > 1 && ctx.rng.chance(demand - 1) ? 1 : 0);
		for (let i = 0; i < n && ops.prospects.length < 6; i++) {
			const p = makeProfile(ctx, b.cityId);
			const share = p.occupation === "mahasiswa" ? .3 : .36;
			const budget = Math.max(35e4, round25(p.income * share * ctx.rng.float(.9, 1.15)));
			const wants = ctx.rng.chance(.4) ? ctx.rng.pick([
				"bilik",
				"ac",
				"paviliun"
			]) : void 0;
			ops.prospects.push({
				id: newId(state, ops, "p", b.cityId),
				name: p.name,
				gender: p.gender,
				occupation: p.occupation,
				budget,
				...wants ? { wants } : {},
				stayMonths: stayOf(ctx, p.occupation),
				expiresDay: day + ctx.rng.int(3, 6)
			});
		}
	}
	if (b.manager && ops.prospects.length > 0 && ctx.rng.chance(.7)) {
		const p = ops.prospects[0];
		const room = ops.rooms.filter((r) => prospectFits(p, r)).sort((x, y) => y.rent - x.rent)[0];
		if (room) {
			moveIn(state, b, room, p);
			ops.prospects = ops.prospects.filter((x) => x.id !== p.id);
		}
	}
}
/** Penutupan bulan sebuah pondok: tarik sewa, penghuni pindah, hitung biaya. Mengembalikan pendapatan dan biaya bulan lalu. */
function settleBranchMonth(state, b, ctx) {
	const ops = ensureOps(state, b, ctx);
	const f = inflationFactor(state.clock.elapsedDays);
	let revenue = 0;
	for (const t of [...ops.tenants]) {
		const room = ops.rooms.find((r) => r.id === t.roomId);
		if (!room) {
			moveOut(ops, t);
			continue;
		}
		if (t.mood >= 25 || ctx.rng.chance(.55)) {
			revenue += room.rent;
			t.arrears = 0;
		} else t.arrears += 1;
		const tenureMonths = (state.clock.elapsedDays - t.sinceDay) / 30;
		if (t.arrears >= 2) {
			moveOut(ops, t);
			ops.reputation = clamp(ops.reputation - 1, 0, 100);
			continue;
		}
		if (t.mood < 28) {
			moveOut(ops, t);
			ops.reputation = clamp(ops.reputation - 3, 0, 100);
			continue;
		}
		if (room.rent > t.budget * 1.25) {
			moveOut(ops, t);
			continue;
		}
		if (tenureMonths >= t.stayMonths) {
			moveOut(ops, t);
			continue;
		}
	}
	const occupied = ops.tenants.length;
	const avgMood = occupied ? ops.tenants.reduce((a, t) => a + t.mood, 0) / occupied : 55;
	ops.reputation = clamp(ops.reputation + (avgMood - 55) * .06, 0, 100);
	const cost = roundK$4(UPKEEP * f + UTILITIES_PER_ROOM * f * occupied);
	revenue = roundK$4(revenue);
	ops.report = {
		revenue,
		cost,
		occupied,
		moveIns: ops.moveIns ?? 0,
		moveOuts: ops.moveOuts ?? 0
	};
	ops.moveIns = 0;
	ops.moveOuts = 0;
	return {
		revenue,
		cost
	};
}
const branchOpsSystem = {
	id: "branchOps",
	onDay(state, ctx) {
		for (const b of state.branches) dailyBranch(state, b, ctx);
	}
};
function getOps(state, cityId) {
	const b = branchOf(state, cityId);
	if (!b) return fail("err.branch_none");
	if (!b.ops) return fail("err.branch_not_ready");
	return {
		b,
		ops: b.ops
	};
}
const isErr = (x) => "ok" in x;
function acceptBranchProspect(state, cityId, prospectId, roomId) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	const { b, ops } = r;
	const p = ops.prospects.find((x) => x.id === prospectId);
	if (!p) return fail("err.no_prospect");
	const room = ops.rooms.find((x) => x.id === roomId);
	if (!room) return fail("err.no_room");
	if (room.tenantId) return fail("err.room_occupied");
	if (room.rent > p.budget * 1.1) return fail("err.over_budget");
	moveIn(state, b, room, p);
	ops.prospects = ops.prospects.filter((x) => x.id !== p.id);
	return OK;
}
function rejectBranchProspect(state, cityId, prospectId) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	if (!r.ops.prospects.some((x) => x.id === prospectId)) return fail("err.no_prospect");
	r.ops.prospects = r.ops.prospects.filter((x) => x.id !== prospectId);
	return OK;
}
function setBranchRoomRent(state, cityId, roomId, rent) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	const room = r.ops.rooms.find((x) => x.id === roomId);
	if (!room) return fail("err.no_room");
	const v = Math.round(rent / 25e3) * 25e3;
	if (!Number.isFinite(v) || v < 2e5 || v > 8e6) return fail("err.bad_rent");
	if (v === room.rent) return fail("err.no_change");
	room.rent = v;
	return OK;
}
const branchCleanCost = (state) => roundK$4(4e4 * inflationFactor(state.clock.elapsedDays));
function cleanBranchRoom(state, cityId, roomId) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	const room = r.ops.rooms.find((x) => x.id === roomId);
	if (!room) return fail("err.no_room");
	if (room.cleanliness >= 95) return fail("err.no_change");
	const cost = branchCleanCost(state);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "perawatan",
		amount: cost,
		note: `pondok_${cityId}_bersih`
	});
	room.cleanliness = 100;
	return OK;
}
function evictBranchTenant(state, cityId, roomId) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	const t = r.ops.tenants.find((x) => x.roomId === roomId);
	if (!t) return fail("err.no_tenant");
	moveOut(r.ops, t);
	r.ops.reputation = clamp(r.ops.reputation - 1, 0, 100);
	return OK;
}
const branchActivityCost = (state, id) => roundK$4((BRANCH_ACTIVITIES.find((a) => a.id === id)?.cost ?? 0) * inflationFactor(state.clock.elapsedDays));
function branchActivityReady(state, b, id) {
	const def = BRANCH_ACTIVITIES.find((a) => a.id === id);
	const last = b.ops?.activityDay?.[id];
	if (!def || last === void 0) return 0;
	return Math.max(0, last + def.cooldownDays - state.clock.elapsedDays);
}
function doBranchActivity(state, cityId, id) {
	const r = getOps(state, cityId);
	if (isErr(r)) return r;
	const def = BRANCH_ACTIVITIES.find((a) => a.id === id);
	if (!def) return fail("err.bad_activity");
	if (r.ops.tenants.length === 0) return fail("err.no_tenant");
	if (branchActivityReady(state, r.b, id) > 0) return fail("err.cooldown");
	const cost = branchActivityCost(state, id);
	if (state.finance.cash < cost) return fail("err.no_cash");
	if (cost > 0) book(state, {
		kind: "expense",
		category: "perawatan",
		amount: cost,
		note: `pondok_${cityId}_${id}`
	});
	for (const t of r.ops.tenants) t.mood = clamp(t.mood + def.mood, 0, 100);
	if (def.clean) for (const room of r.ops.rooms) room.cleanliness = clamp(room.cleanliness + def.clean, 0, 100);
	r.ops.reputation = clamp(r.ops.reputation + def.rep, 0, 100);
	(r.ops.activityDay ??= {})[id] = state.clock.elapsedDays;
	return OK;
}
const BRANCH_LEVEL_BONUS = .08;
const UPGRADE_SHARE = [
	.25,
	.4,
	.6
];
const MANAGER_WAGE = 25e5;
const BRANCH_UPKEEP = 25e4;
const roundK$3 = (n) => Math.round(n / 1e3) * 1e3;
const branchOf = (state, cityId) => state.branches.find((b) => b.cityId === cityId);
/** Harga dasar cabang: cabang yang sudah dimiliki memakai harga saat dibuka (cabang lama = harga lama), yang belum dibuka memakai harga sekarang. */
const branchBase = (state, cityId) => {
	const b = branchOf(state, cityId);
	return b ? b.base ?? LEGACY_BRANCH_COST[cityId] : BRANCH_COST[cityId];
};
const branchCost = (state, cityId) => roundK$3(branchBase(state, cityId) * inflationFactor(state.clock.elapsedDays));
/** Nilai buku cabang (dipakai kekayaan bersih): modal awal + akumulasi renovasi tingkat (Lv 0-3). */
function branchBookValue(state, cityId) {
	const b = branchOf(state, cityId);
	const lv = Math.max(0, Math.min(3, b?.level ?? 0));
	let upShare = 0;
	for (let i = 0; i < lv; i++) upShare += UPGRADE_SHARE[i] ?? 0;
	return roundK$3(branchCost(state, cityId) * (1 + upShare) * BUILDING_RESALE);
}
const totalBranchValue = (state) => state.branches.reduce((a, b) => a + branchBookValue(state, b.cityId), 0);
/** Usaha kavling milik pemain di kota itu menarik penghuni cabang: tiap poin bonus kepuasan usaha menambah 1% pendapatan cabang, maks. +10%. */
function cityBusinessBoost(state, cityId) {
	let pts = 0;
	for (const h of state.holdings) {
		if (!h.building || lotCityId(h.lotId) !== cityId) continue;
		pts += (BUILDING_BY_ID[h.building]?.satBonus ?? 0) + Math.max(0, (h.level ?? 1) - 1);
	}
	return Math.min(.1, pts * .01);
}
/** Pendapatan bulanan sebuah cabang pada kondisi sekarang. `noise` (-0,05…0,08) menggeser hunian; 0 untuk perkiraan. */
function branchIncome(state, cityId, noise = 0) {
	const city = CITY_BY_ID[cityId];
	const f = inflationFactor(state.clock.elapsedDays);
	const rent = ECONOMY.marketRent * f * state.market.rentIndex * city.rentMult;
	const occ = clamp(.55 + (state.reputation / 100 - .5) * .4 + (state.market.demandIndex - 1) * .3 + (city.demandMult - 1) * .5 + noise, .35, .95);
	const b = branchOf(state, cityId);
	const manager = b?.manager || hasStaff(state, "pengelola") ? 1 : .6;
	const quality = 1 + BRANCH_LEVEL_BONUS * (b?.level ?? 0);
	const season = kostSeasonMult(cityId, state.clock.date.m);
	const revenue = roundK$3(8 * rent * .95 * occ * manager * quality * season * (1 + cityBusinessBoost(state, cityId)));
	return {
		revenue,
		cost: roundK$3(revenue * .3 + BRANCH_UPKEEP * f)
	};
}
/** Alasan cabang belum bisa dibuka (kunci i18n), atau null. */
function branchBlocker(state, cityId) {
	if (!BRANCH_ORDER.includes(cityId)) return "err.bad_city";
	if (cityId === state.meta.cityId) return "err.branch_home";
	if (branchOf(state, cityId)) return "err.branch_owned";
	const need = branchUnlockLevel(state.meta.cityId, cityId);
	if (need === null || levelOf$1(state.progress.xp) < need) return "err.need_level";
	return null;
}
function openBranch(state, cityId) {
	const blocked = branchBlocker(state, cityId);
	if (blocked) return fail(blocked);
	const cost = branchCost(state, cityId);
	if (state.finance.cash < cost) return fail("err.no_cash");
	state.finance.cash -= cost;
	state.branches.push({
		cityId,
		openedDay: state.clock.elapsedDays,
		paid: cost,
		base: BRANCH_COST[cityId],
		lastIncome: 0,
		manager: false,
		level: 0
	});
	ensureOps(state, state.branches[state.branches.length - 1], {
		rng: new Rng(state.rng),
		out: []
	});
	addJournal(state, {
		kind: "bangunan",
		textKey: "journal.open_branch",
		params: { city: `city.${cityId}` }
	});
	return OK;
}
/** Gaji manajer cabang per bulan (mengikuti inflasi). */
const managerWage = (state) => roundK$3(MANAGER_WAGE * inflationFactor(state.clock.elapsedDays));
/** Biaya renovasi ke tingkat berikutnya; null bila sudah maksimal. */
function branchUpgradeCost(state, cityId) {
	const b = branchOf(state, cityId);
	const lv = b?.level ?? 0;
	if (!b || lv >= 3) return null;
	return roundK$3(branchCost(state, cityId) * UPGRADE_SHARE[lv]);
}
function upgradeBranch(state, cityId) {
	const b = branchOf(state, cityId);
	if (!b) return fail("err.branch_none");
	const cost = branchUpgradeCost(state, cityId);
	if (cost === null) return fail("err.maxed");
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "renovasi",
		amount: cost,
		note: `cabang_${cityId}_lv${(b.level ?? 0) + 1}`
	});
	b.level = (b.level ?? 0) + 1;
	return OK;
}
/** Tunjuk atau berhentikan manajer cabang. */
function setBranchManager(state, cityId, hire) {
	const b = branchOf(state, cityId);
	if (!b) return fail("err.branch_none");
	if (!!b.manager === hire) return fail("err.no_change");
	b.manager = hire;
	return OK;
}
const branchesSystem = {
	id: "branches",
	onMonthStart(state, ctx) {
		const prev = prevPeriod(state.clock.date);
		for (const b of state.branches) {
			const { revenue, cost } = b.ops ? settleBranchMonth(state, b, ctx) : branchIncome(state, b.cityId, ctx.rng.float(-.05, .08));
			book(state, {
				kind: "income",
				category: "sewa_investasi",
				amount: revenue,
				period: prev,
				note: `cabang_${b.cityId}`
			});
			book(state, {
				kind: "expense",
				category: "biaya_investasi",
				amount: cost,
				period: prev,
				note: `cabang_${b.cityId}`
			});
			b.lastIncome = revenue - cost;
			if (b.manager) {
				const wage = managerWage(state);
				book(state, {
					kind: "expense",
					category: "gaji",
					amount: wage,
					period: prev,
					note: `manajer_${b.cityId}`
				});
				b.lastIncome -= wage;
			}
			if (ctx.rng.chance(.25)) {
				const pick = ctx.rng.int(0, 2);
				const base = Math.max(3e5, revenue - cost);
				if (pick === 0) {
					const amount = roundK$3(base * ctx.rng.float(.3, .9));
					book(state, {
						kind: "expense",
						category: "perawatan",
						amount,
						period: prev,
						note: `cabang_${b.cityId}_perbaikan`
					});
					pushMessage(state, ctx, {
						from: "Kabar Cabang",
						kind: "info",
						textKey: "msg.branch_event.repair",
						params: {
							city: `city.${b.cityId}`,
							amount
						}
					});
				} else if (pick === 1) {
					const amount = roundK$3(base * ctx.rng.float(.2, .6));
					book(state, {
						kind: "income",
						category: "sewa_investasi",
						amount,
						period: prev,
						note: `cabang_${b.cityId}_ramai`
					});
					pushMessage(state, ctx, {
						from: "Kabar Cabang",
						kind: "info",
						textKey: "msg.branch_event.busy",
						params: {
							city: `city.${b.cityId}`,
							amount
						}
					});
				} else if (!b.manager && !hasStaff(state, "pengelola")) {
					state.reputation = clamp(state.reputation - 1, 0, 100);
					pushMessage(state, ctx, {
						from: "Kabar Cabang",
						kind: "info",
						textKey: "msg.branch_event.complaint",
						params: { city: `city.${b.cityId}` }
					});
				}
			}
		}
	}
};
/** Usaha baru dibiarkan tenang dulu sebelum pesaing mulai berdatangan. */
const GRACE_DAYS = 45;
const RIVAL_NAMES = {
	kontrakan: [
		"Kontrakan Pak Haji",
		"Kontrakan Griya Asri",
		"Rumah Sewa Bu Wati",
		"Kontrakan Mekar Jaya"
	],
	laundry: [
		"Laundry Kilat Wangi",
		"Laundry Bersih Kinclong",
		"Laundry Koin 24 Jam",
		"Laundry Mbak Dewi"
	],
	minimarket: [
		"Minimart Sinar Jaya",
		"Warung Modern 24 Jam",
		"Toko Berkah Mart",
		"Mini Mart Sumber Rejeki"
	],
	kafe: [
		"Kafe Senja",
		"Kopi Tetangga",
		"Warkop Kekinian",
		"Kedai Kopi Anak Kost"
	],
	cabang: [
		"Kost Pesaing Mewah",
		"Kost Eksklusif Putri",
		"Kost Murah Dekat Kampus",
		"Residence Pak Rudi"
	],
	angkringan: [
		"Angkringan Kopi Joss",
		"Angkringan Lik Min",
		"Angkringan Tugu Lesehan",
		"Angkringan Mbah Ngatiyem"
	],
	burjo: [
		"Burjo Kuningan",
		"Warung Burjo Mas Ujang",
		"Burjo Mahasiswa 24 Jam",
		"Burjo Sederhana"
	],
	fotokopi: [
		"Fotokopi Skripsi Kilat",
		"Print & Jilid Mahasiswa",
		"ATK Pogung Jaya",
		"Fotokopi Berkah"
	],
	rental_motor: [
		"Rental Motor Malioboro",
		"Sewa Motor Jogja Murah",
		"Rental Sepeda & Motor Kota",
		"Sewa Motor Pak Slamet"
	],
	homestay: [
		"Homestay Joglo Asri",
		"Guesthouse Prawirotaman",
		"Penginapan Kaliurang",
		"Villa Mini Sleman"
	]
};
const levelOf = (h) => Math.max(1, Math.min(3, h.level ?? 1));
const stockOf = (h) => h.stock === void 0 ? 100 : clamp(h.stock, 0, 100);
const roundK$2 = (n) => Math.round(n / 1e3) * 1e3;
const promoActive = (state, h) => (h.promoUntilDay ?? 0) > state.clock.elapsedDays;
/** Kekuatan usahamu: tingkat bangunan, stok terjaga, reputasi kost, dan promo yang sedang berjalan. */
function playerStrength(state, h) {
	const st = stockOf(h);
	const stockBonus = st >= 60 ? 8 : st <= 0 ? -12 : st < 30 ? -5 : 0;
	return Math.max(10, 36 + 12 * (levelOf(h) - 1) + stockBonus + state.reputation / 10 + (promoActive(state, h) ? 15 : 0));
}
const rivalPower = (state, r) => r.strength * ((r.promoUntilDay ?? 0) > state.clock.elapsedDays ? 1.25 : 1);
function bizCompetition(state, h) {
	const rivals = h.rivals ?? [];
	const playerPower = playerStrength(state, h);
	const rivalTotal = rivals.reduce((a, r) => a + rivalPower(state, r), 0);
	const share = rivals.length === 0 ? 1 : playerPower / (playerPower + rivalTotal);
	return {
		rivals,
		playerPower,
		rivalTotal,
		share,
		mult: clamp(.6 + .4 * share, .6, 1)
	};
}
/** Biaya promo sebulan: sekitar 40% pendapatan dasar bulanan usaha itu. */
function bizPromoCost(state, h) {
	if (!h.building) return 0;
	const def = BUILDING_BY_ID[h.building];
	const base = h.building === "cabang" ? 3e6 : def.income;
	return Math.max(15e4, roundK$2(base * inflationFactor(state.clock.elapsedDays) * .4 * (1 + .45 * (levelOf(h) - 1))));
}
function runBizPromo(state, lotId) {
	const h = state.holdings.find((x) => x.lotId === lotId);
	if (!h || !h.building) return fail("err.bad_building");
	if (promoActive(state, h)) return fail("err.promo_active");
	const cost = bizPromoCost(state, h);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "biaya_investasi",
		amount: cost,
		note: `promo_${h.building}`
	});
	h.promoUntilDay = state.clock.elapsedDays + 30;
	return OK;
}
const lotName = (lotId) => LOTS.find((l) => l.id === lotId)?.name ?? lotId;
/**
* Peristiwa persaingan bulanan (deterministik lewat ctx.rng): pesaing baru buka (lebih sering saat usahamu untung dan
* ekonomi boom), pesaing gencar promo, dan pesaing tutup (lebih sering saat resesi atau bila usahamu unggul).
*/
function tickCompetition(state, ctx) {
	const day = state.clock.elapsedDays;
	for (const h of state.holdings) {
		if (!h.building || h.builtDay === null || day - h.builtDay < GRACE_DAYS) continue;
		const kind = h.building;
		const def = BUILDING_BY_ID[kind];
		const rivals = h.rivals ??= [];
		const biz = `building.${kind}`;
		const where = lotName(h.lotId);
		for (const r of [...rivals]) {
			const comp = bizCompetition(state, h);
			const pClose = .05 + (state.market.regime === "resesi" ? .08 : 0) + (comp.share > .6 ? .06 : 0);
			if (ctx.rng.chance(pClose)) {
				rivals.splice(rivals.indexOf(r), 1);
				pushMessage(state, ctx, {
					from: "Kabar Usaha",
					kind: "info",
					textKey: "msg.biz_rival_close",
					params: {
						rival: r.name,
						biz,
						where
					}
				});
			} else if ((r.promoUntilDay ?? 0) <= day && ctx.rng.chance(.1)) {
				r.promoUntilDay = day + 30;
				pushMessage(state, ctx, {
					from: "Kabar Usaha",
					kind: "info",
					textKey: "msg.biz_rival_promo",
					params: {
						rival: r.name,
						biz,
						where
					}
				});
			}
		}
		const pOpen = (.09 + (h.lastIncome > (kind === "cabang" ? 15e5 : def.income * .5) * inflationFactor(day) * .6 ? .07 : 0) + (state.market.regime === "boom" ? .05 : 0) - (state.market.regime === "resesi" ? .04 : 0)) * rivalRateMult(lotCityId(h.lotId), kind);
		if (rivals.length < 3 && ctx.rng.chance(pOpen)) {
			const names = RIVAL_NAMES[kind].filter((n) => !rivals.some((r) => r.name === n));
			const name = names[ctx.rng.int(0, Math.max(0, names.length - 1))] ?? RIVAL_NAMES[kind][0];
			rivals.push({
				id: `bz_${day}_${rivals.length}`,
				name,
				strength: ctx.rng.int(24, 58),
				sinceDay: day
			});
			pushMessage(state, ctx, {
				from: "Kabar Usaha",
				kind: "info",
				textKey: "msg.biz_rival_open",
				params: {
					rival: name,
					biz,
					where
				}
			});
		}
	}
}
// src/systems/invest.ts
const roundK$1 = (n) => Math.round(n / 1e3) * 1e3;
/** Kavling dicari di semua kota (kavling Yogyakarta tetap dikenali saat peta yang aktif Jakarta, dan sebaliknya). */
const lotById = (id) => allLots().find((l) => l.id === id);
const holdingOf = (state, lotId) => state.holdings.find((h) => h.lotId === lotId);
/** Nilai lahan sekarang: mengikuti inflasi dan harga pasar. */
function lotValue(state, lot) {
	return roundK$1(lot.price * inflationFactor(state.clock.elapsedDays) * (.85 + .3 * state.market.rentIndex));
}
const buildingCost = (state, kind) => roundK$1(BUILDING_BY_ID[kind].cost * inflationFactor(state.clock.elapsedDays));
const lotLevelOf = (h) => Math.max(1, Math.min(3, h.level ?? 1));
const buildingBookValue = (state, kind, level = 1) => roundK$1(buildingCost(state, kind) * (1 + .45 * (Math.max(1, level) - 1)) * BUILDING_RESALE);
/** Nilai satu aset (lahan + bangunan + tingkatnya bila ada). */
function holdingValue(state, h) {
	const lot = lotById(h.lotId);
	return (lot ? lotValue(state, lot) : 0) + (h.building ? buildingBookValue(state, h.building, lotLevelOf(h)) : 0);
}
function lotUpgradeCost(state, h) {
	if (!h.building) return 0;
	const factor = lotLevelOf(h) === 1 ? .55 : .9;
	return roundK$1(buildingCost(state, h.building) * factor);
}
function upgradeLotBuilding(state, lotId) {
	const h = holdingOf(state, lotId);
	if (!h) return fail("err.not_owned");
	if (!h.building) return fail("err.bad_building");
	const lv = lotLevelOf(h);
	if (lv >= 3) return fail("err.maxed");
	const cost = lotUpgradeCost(state, h);
	if (state.finance.cash < cost) return fail("err.no_cash");
	state.finance.cash -= cost;
	h.level = lv + 1;
	return OK;
}
/** Bonus kepuasan penghuni dari usaha kavling sekitar (laundry, minimarket, kafe), maksimal +10. */
function lotSatisfactionBonus(state) {
	let sum = 0;
	const seen = /* @__PURE__ */ new Set();
	for (const h of state.holdings) {
		if (!h.building || lotCityId(h.lotId) !== "jakarta") continue;
		const bonus = BUILDING_BY_ID[h.building]?.satBonus ?? 0;
		if (bonus <= 0) continue;
		const lvBonus = (lotLevelOf(h) - 1) * 1;
		sum += (seen.has(h.building) ? Math.round(bonus * .5) : bonus) + lvBonus;
		seen.add(h.building);
	}
	return Math.min(10, sum);
}
/** Porsi modal kost (kamar, lantai, perabot, fasilitas, warung, landmark) yang dihitung sebagai aset: sisanya dianggap susut. */
const CAPEX_BOOK_RATIO = .75;
/** Nilai dasar properti kost awal (tanah + 2 kamar awal warisan) yang ikut mengapresiasi bersama inflasi & harga sewa kota. */
function kostBaseValue(state) {
	const mult = cityOf(state).rentMult;
	return roundK$1(125e5 * mult * inflationFactor(state.clock.elapsedDays) * (.9 + .2 * state.market.rentIndex));
}
/** Rincian lengkap seluruh aset & kekayaan bersih juragan. */
function assetBreakdown(state) {
	const capex = state.finance.capex ?? 0;
	const landmarkSpend = LANDMARK_IDS.reduce((sum, id) => sum + (hasLandmark(state, id) ? CITY_PROJECTS[id].cost : 0), 0);
	const landmarkCapex = Math.min(capex, landmarkSpend);
	const landmarks = Math.round(landmarkCapex * CAPEX_BOOK_RATIO);
	const kostCapex = Math.round(Math.max(0, capex - landmarkCapex) * CAPEX_BOOK_RATIO);
	const kostProperty = kostBaseValue(state) + kostCapex;
	const lots = state.holdings.reduce((a, h) => a + holdingValue(state, h), 0);
	const branches = totalBranchValue(state);
	const assets = kostProperty + lots + branches + landmarks;
	const cash = state.finance.cash;
	const debt = state.loans.reduce((a, l) => a + l.remaining, 0);
	return {
		kostProperty,
		lots,
		branches,
		landmarks,
		totalAssets: assets,
		cash,
		debt,
		netWorth: cash + assets - debt
	};
}
/** Kekayaan bersih: kas + total aset − utang (digunakan sebagai skor Peringkat Paling Kaya). */
function netWorth(state) {
	return assetBreakdown(state).netWorth;
}
function buyLot(state, lotId) {
	if (!gateOpen(state.progress.xp, "investasi")) return fail("err.need_level");
	const lot = lotById(lotId);
	if (!lot) return fail("err.bad_lot");
	if (lot.requiresNorth && !state.world?.unlockedNorth) return fail("err.need_north");
	const lotCity = lotCityId(lotId);
	if (lotCity !== "jakarta" && !branchOf(state, lotCity)) return fail("err.need_branch");
	if (holdingOf(state, lotId)) return fail("err.lot_owned");
	const price = lotValue(state, lot);
	if (state.finance.cash < price) return fail("err.no_cash");
	state.finance.cash -= price;
	state.holdings.push({
		id: nextId(state, "hld"),
		lotId,
		boughtDay: state.clock.elapsedDays,
		paid: price,
		building: null,
		builtDay: null,
		lastIncome: 0
	});
	return OK;
}
function sellLot(state, lotId) {
	const i = state.holdings.findIndex((h) => h.lotId === lotId);
	const h = state.holdings[i];
	if (!h) return fail("err.not_owned");
	const gross = holdingValue(state, h);
	const fee = Math.round(gross * SELL_FEE);
	state.finance.cash += gross - fee;
	state.holdings.splice(i, 1);
	return OK;
}
function buildOnLot(state, lotId, kind) {
	const def = BUILDING_BY_ID[kind];
	if (!def) return fail("err.bad_building");
	const h = holdingOf(state, lotId);
	if (!h) return fail("err.not_owned");
	if (h.building) return fail("err.already_built");
	if (!catalogOf(lotCityId(lotId)).some((b) => b.id === kind)) return fail("err.bad_building");
	if (kind === "cabang" && !gateOpen(state.progress.xp, "cabang")) return fail("err.need_level");
	if (state.reputation < def.minRep) return fail("err.need_rep");
	if (def.needsManager && !hasStaff(state, "pengelola")) return fail("err.need_manager");
	const cost = buildingCost(state, kind);
	if (state.finance.cash < cost) return fail("err.no_cash");
	state.finance.cash -= cost;
	h.building = kind;
	h.level = 1;
	h.stock = 100;
	h.builtDay = state.clock.elapsedDays;
	return OK;
}
const round1 = (n) => Math.round(n * 10) / 10;
/** Stok/kesiapan operasional usaha kavling (0–100; default 100). */
const businessStock = (h) => h.stock === void 0 ? 100 : clamp(h.stock, 0, 100);
/** Pemakaian stok harian usaha kavling (usaha ritel seperti minimarket/kafe/laundry lebih cepat habis). */
function businessDailyBurn(h) {
	if (!h.building) return 0;
	const lv = lotLevelOf(h);
	const retail = h.building === "minimarket" || h.building === "kafe" || h.building === "laundry" || h.building === "burjo" || h.building === "angkringan" || h.building === "fotokopi";
	return round1((retail ? 1.8 : 1) + (lv - 1) * .4);
}
/** Biaya restok penuh 1 usaha kavling ke 100%. */
function businessRestockCost(state, h) {
	if (!h.building) return 0;
	const missing = Math.max(0, 100 - businessStock(h));
	if (missing < 1) return 0;
	const def = BUILDING_BY_ID[h.building];
	const lv = lotLevelOf(h);
	const raw = Math.max(9e4, Math.round(def.upkeep * .35) * lv) * (missing / 100) * inflationFactor(state.clock.elapsedDays);
	return Math.max(2e4, Math.round(raw / 5e3) * 5e3);
}
/** Total biaya restok seluruh usaha kavling yang stoknya < 99%. */
function restockAllBusinessesCost(state) {
	return state.holdings.reduce((a, h) => a + businessRestockCost(state, h), 0);
}
/** Restok 1 usaha kavling kembali ke 100%. */
function restockBusiness(state, lotId) {
	const h = holdingOf(state, lotId);
	if (!h || !h.building) return fail("err.bad_building");
	const cost = businessRestockCost(state, h);
	if (cost <= 0) return fail("err.supply_full");
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "biaya_investasi",
		amount: cost,
		note: `restock_${h.building}`
	});
	h.stock = 100;
	return OK;
}
/** Restok seluruh usaha kavling sekaligus. */
function restockAllBusinesses(state) {
	const targets = state.holdings.filter((h) => h.building && businessRestockCost(state, h) > 0);
	if (targets.length === 0) return fail("err.supply_full");
	const total = targets.reduce((a, h) => a + businessRestockCost(state, h), 0);
	if (state.finance.cash < total) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "biaya_investasi",
		amount: total,
		note: "restock_all_businesses"
	});
	for (const h of targets) h.stock = 100;
	return OK;
}
/** Pendapatan bersih bulanan bangunan (tanpa derau acak; `noise` -0,05…0,08 menggeser hunian; level 1–3 meningkatkan hasil). */
function buildingIncome(state, kind, noise = 0, level = 1, holding) {
	const base = buildingIncomeBase(state, kind, noise, level);
	if (!holding) return base;
	const season = kindSeasonMult(lotCityId(holding.lotId), state.clock.date.m, kind);
	return {
		revenue: roundK$1(base.revenue * season * bizCompetition(state, holding).mult),
		cost: base.cost
	};
}
function buildingIncomeBase(state, kind, noise, level) {
	const def = BUILDING_BY_ID[kind];
	const f = inflationFactor(state.clock.elapsedDays);
	const demand = state.market.demandIndex;
	const lvMult = 1 + .45 * (Math.max(1, level) - 1);
	const upkeepMult = 1 + .25 * (Math.max(1, level) - 1);
	if (kind !== "cabang") {
		const occ = clamp(.8 * demand + noise, .5, 1.05);
		return {
			revenue: roundK$1(def.income * f * state.market.rentIndex * occ * lvMult),
			cost: roundK$1(def.upkeep * f * upkeepMult)
		};
	}
	const occ = clamp(.5 + (competitionMult(state) - .6) * .35 + (demand - 1) * .3 + noise, .35, .95);
	const manager = hasStaff(state, "pengelola") ? 1 : .6;
	const rooms = allRooms(state).length || 6;
	const revenue = roundK$1(rooms * (playerAvgRent(state) || ECONOMY.marketRent * f) * .95 * occ * manager * lvMult);
	return {
		revenue,
		cost: roundK$1(revenue * .3 + def.upkeep * f * upkeepMult)
	};
}
const investSystem = {
	id: "invest",
	onDay(state) {
		const autoOn = !!state.automation?.autoBusinesses;
		for (const h of state.holdings) {
			if (!h.building) continue;
			const cur = businessStock(h);
			const next = clamp(round1(cur - businessDailyBurn(h)), 0, 100);
			h.stock = next;
			if (autoOn && next < 30) {
				const cost = businessRestockCost(state, h);
				if (cost > 0 && state.finance.cash >= cost) {
					book(state, {
						kind: "expense",
						category: "biaya_investasi",
						amount: cost,
						note: `auto_restock_${h.building}`
					});
					h.stock = 100;
				}
			}
		}
	},
	onMonthStart(state, ctx) {
		tickCompetition(state, ctx);
		const prev = prevPeriod(state.clock.date);
		const autoOn = !!state.automation?.autoBusinesses;
		for (const h of state.holdings) {
			if (!h.building) {
				h.lastIncome = 0;
				continue;
			}
			const { revenue, cost } = buildingIncome(state, h.building, ctx.rng.float(-.05, .08), lotLevelOf(h), h);
			const st = businessStock(h);
			const adjRev = roundK$1(revenue * (st <= 0 ? .75 : st >= 40 && autoOn ? 1.08 : 1));
			book(state, {
				kind: "income",
				category: "sewa_investasi",
				amount: adjRev,
				period: prev,
				note: h.building
			});
			book(state, {
				kind: "expense",
				category: "biaya_investasi",
				amount: cost,
				period: prev,
				note: h.building
			});
			h.lastIncome = adjRev - cost;
		}
		const f = inflationFactor(state.clock.elapsedDays);
		for (const id of LANDMARK_IDS) {
			if (!hasLandmark(state, id)) continue;
			book(state, {
				kind: "income",
				category: "sewa_investasi",
				amount: roundK$1(CITY_PROJECTS[id].monthlyIncome * f * state.market.demandIndex),
				period: prev,
				note: `landmark_${id}`
			});
		}
	}
};
// src/systems/automation.ts
const AUTOMATION_KEYS = [
	"autoSupply",
	"autoWarung",
	"autoBusinesses",
	"autoCare",
	"autoCollect"
];
/** Aktifkan/matikan satu otomasi atau semua sekaligus. */
function setAutomation(state, key, on) {
	const cur = { ...state.automation ?? {} };
	if (key === "all") for (const k of AUTOMATION_KEYS) cur[k] = on;
	else cur[key] = on;
	state.automation = cur;
	return OK;
}
/** Total biaya restok seluruh stok kost + warung + semua usaha kavling sekaligus. */
function restockEverythingCost(state) {
	return refillAllCost(state) + warungRestockCost(state) + restockAllBusinessesCost(state);
}
/** Restok semua stok kost, warung, dan seluruh usaha kavling dalam satu ketukan. */
function restockEverything(state) {
	const total = restockEverythingCost(state);
	if (total <= 0) return fail("err.supply_full");
	if (state.finance.cash < total) return fail("err.no_cash");
	if (refillAllCost(state) > 0) refillSupply(state, "all");
	if (warungRestockCost(state) > 0) restockWarung(state);
	if (restockAllBusinessesCost(state) > 0) restockAllBusinesses(state);
	return OK;
}
/** Sistem otomasi harian: auto rawat kamar (< 50%) & auto tagih sewa jatuh tempo. */
const automationSystem = {
	id: "automation",
	onDay(state, ctx) {
		const auto = state.automation;
		if (!auto) return;
		if (auto.autoCare) {
			const limit = state.world?.smartAssist ? 65 : 50;
			if (allRooms(state).some((r) => r.cleanliness < limit || r.condition < limit)) {
				const sum = careSummary(state);
				if (sum.rooms.length > 0 && state.finance.cash >= sum.cost) careAll(state);
			}
		}
		if (auto.autoCollect) {
			const due = state.invoices.filter((i) => i.status === "open" && compareDate(i.due, state.clock.date) <= 0);
			for (const inv of due) collectInvoice(state, ctx, inv.id);
		}
	}
};
// src/systems/cityEvents.ts
const roundK = (n) => Math.round(n / 1e3) * 1e3;
/** Kota tempat pemain punya cabang atau usaha kavling (selain kost utama). */
function activeCities(state) {
	const out = /* @__PURE__ */ new Set();
	for (const b of state.branches) out.add(b.cityId);
	for (const h of state.holdings) {
		const c = lotCityId(h.lotId);
		if (c !== "jakarta") out.add(c);
	}
	return [...out];
}
/**
* Kabar dan peristiwa khas kota yang membuat ekonomi kota terasa hidup: pergantian musim (kalender kampus & wisata)
* dan kejadian lokal (wisuda, Sekaten, abu Merapi). Hanya berlaku untuk kota tempat pemain punya sesuatu.
*/
const cityEventsSystem = {
	id: "cityEvents",
	onMonthStart(state, ctx) {
		const m = state.clock.date.m;
		const prevM = m === 1 ? 12 : m - 1;
		const prev = prevPeriod(state.clock.date);
		for (const city of activeCities(state)) {
			const season = seasonOf(city, m);
			if (!season) continue;
			if (seasonOf(city, prevM)?.id !== season.id) pushMessage(state, ctx, {
				from: "Kabar Kota",
				kind: "info",
				textKey: `msg.season.${season.id}`,
				params: { city: `city.${city}` }
			});
			const b = branchOf(state, city);
			const busyBase = b ? Math.max(5e5, branchIncome(state, city).revenue - branchIncome(state, city).cost) : 0;
			if (city === "yogyakarta" && b && [
				2,
				5,
				8,
				11
			].includes(m) && ctx.rng.chance(.7)) {
				const amount = roundK(busyBase * ctx.rng.float(.25, .5));
				book(state, {
					kind: "income",
					category: "sewa_investasi",
					amount,
					period: prev,
					note: `cabang_${city}_wisuda`
				});
				pushMessage(state, ctx, {
					from: "Kabar Kota",
					kind: "info",
					textKey: "msg.city_event.wisuda",
					params: {
						city: `city.${city}`,
						amount
					}
				});
			}
			if (city === "yogyakarta" && m === 10 && (b || state.holdings.some((h) => h.building && lotCityId(h.lotId) === city)) && ctx.rng.chance(.8)) {
				const amount = roundK(Math.max(6e5, busyBase * .4));
				book(state, {
					kind: "income",
					category: "sewa_investasi",
					amount,
					period: prev,
					note: `${city}_sekaten`
				});
				pushMessage(state, ctx, {
					from: "Kabar Kota",
					kind: "info",
					textKey: "msg.city_event.sekaten",
					params: {
						city: `city.${city}`,
						amount
					}
				});
			}
			if (city === "yogyakarta" && ctx.rng.chance(.04)) {
				const n = (b ? 1 : 0) + state.holdings.filter((h) => h.building && lotCityId(h.lotId) === city).length;
				if (n > 0) {
					const amount = roundK(ctx.rng.int(18e4, 42e4) * n);
					book(state, {
						kind: "expense",
						category: "perawatan",
						amount,
						period: prev,
						note: `${city}_abu_merapi`
					});
					pushMessage(state, ctx, {
						from: "Kabar Kota",
						kind: "info",
						textKey: "msg.city_event.abu_merapi",
						params: {
							city: `city.${city}`,
							amount
						}
					});
				}
			}
		}
	}
};
// src/i18n/index.ts
const dictionaries = { id: {
	"app.title": "Nge Kost",
	"app.tagline": "Jadi juragan kost itu nggak gampang, lho.",
	"start.new": "Mulai Kost Baru",
	"start.continue": "Lanjutkan",
	"start.you_are": "Kamu jadi",
	"start.name": "Nama panggilan",
	"start.kost_name": "Nama kost",
	"start.kost_type": "Jenis kost",
	"start.mode": "Mode permainan",
	"start.seed": "Seed (bagikan ke teman supaya kondisi awalnya sama)",
	"start.seed_random": "Acak",
	"start.go": "Buka Kost!",
	"start.no_saves": "Belum ada save tersimpan.",
	"player.ibu": "Ibu Kost",
	"player.bapak": "Bapak Kost",
	"roomtype.putra": "Putra",
	"roomtype.putri": "Putri",
	"roomtype.campur": "Campur",
	"mode.cerita": "Cerita",
	"mode.bebas": "Bebas",
	"difficulty.mudah": "Mudah",
	"difficulty.normal": "Normal",
	"difficulty.sulit": "Sulit",
	"top.cash": "Kas kost",
	"top.speed": "Kecepatan waktu",
	"top.day": "Hari",
	"top.week": "Minggu",
	"tab.kost": "Kost",
	"tab.penghuni": "Penghuni",
	"tab.keuangan": "Keuangan",
	"tab.pesan": "Pesan",
	"tab.simpan": "Simpan",
	"room.floor": "Lantai {n}",
	"room.vacant": "Kosong",
	"room.clean": "Bersih",
	"room.condition": "Kondisi",
	"room.bath.dalam": "KM dalam",
	"room.bath.luar": "KM luar",
	"room.rent_up": "Naikkan sewa",
	"room.rent_down": "Turunkan sewa",
	"room.clean_btn": "Bersihkan ({cost|rp})",
	"tenants.search": "Cari penghuni...",
	"tenants.alumni": "Mantan anak kost",
	"tenants.none": "Belum ada penghuni di daftar ini.",
	"tenants.years": "th",
	"tenants.room": "Kamar",
	"tenants.rent": "Sewa",
	"tenants.since": "Masuk",
	"tenants.satisfaction": "Kepuasan",
	"tenants.owed": "Tunggakan",
	"tenants.leaves": "Pindah",
	"tenants.evict": "Usir",
	"tenants.evict_confirm": "Yakin mau mengusir {name}? Reputasi kost bisa turun.",
	"status.tinggal": "Tinggal",
	"status.pamit": "Pamit",
	"status.pindah": "Sudah pindah",
	"reason.lulus": "lulus",
	"reason.pindah_kerja": "pindah kerja",
	"reason.menikah": "menikah",
	"reason.pulang_kampung": "pulang kampung",
	"reason.tidak_betah": "tidak betah",
	"reason.diusir": "diusir",
	"reason.kabur": "kabur",
	"fin.this_month": "Bulan ini",
	"fin.income": "Pemasukan",
	"fin.expense": "Pengeluaran",
	"fin.net": "Bersih",
	"fin.invoices": "Tagihan sewa",
	"fin.no_invoices": "Tidak ada tagihan yang menunggu.",
	"fin.late": "Telat sejak",
	"fin.due": "Jatuh tempo",
	"fin.collect": "Tagih",
	"fin.defer": "Tunda 7 hari",
	"fin.relief": "Keringanan 50%",
	"fin.history": "Riwayat bulanan",
	"fin.no_reports": "Laporan pertama muncul awal bulan depan.",
	"fin.period": "Bulan",
	"fin.occupancy": "Hunian",
	"inbox.title": "Pesan",
	"inbox.read_all": "Tandai terbaca",
	"inbox.empty": "Belum ada pesan.",
	"inbox.accept": "Terima",
	"inbox.reject": "Tolak",
	"save.title": "Simpan & Muat",
	"save.seed_info": "Seed permainan ini: {seed}",
	"save.save": "Simpan",
	"save.load": "Muat",
	"save.delete": "Hapus",
	"save.export": "Ekspor ke berkas",
	"save.import": "Impor berkas save",
	"save.empty": "Kosong",
	"save.saved": "Tersimpan.",
	"save.deleted": "Slot dihapus.",
	"save.quit": "Kembali ke menu",
	"save.quit_confirm": "Kembali ke menu? Progres yang belum disimpan hilang (autosave tiap awal bulan).",
	"slot.auto": "Autosave",
	"slot.1": "Slot {n}",
	"slot.2": "Slot {n}",
	"slot.3": "Slot {n}",
	"slot.4": "Slot {n}",
	"slot.5": "Slot {n}",
	"date.day.0": "Minggu",
	"date.day.1": "Senin",
	"date.day.2": "Selasa",
	"date.day.3": "Rabu",
	"date.day.4": "Kamis",
	"date.day.5": "Jumat",
	"date.day.6": "Sabtu",
	"date.month.1": "Januari",
	"date.month.2": "Februari",
	"date.month.3": "Maret",
	"date.month.4": "April",
	"date.month.5": "Mei",
	"date.month.6": "Juni",
	"date.month.7": "Juli",
	"date.month.8": "Agustus",
	"date.month.9": "September",
	"date.month.10": "Oktober",
	"date.month.11": "November",
	"date.month.12": "Desember",
	"holiday.tahun_baru": "Tahun Baru",
	"holiday.hari_buruh": "Hari Buruh",
	"holiday.pancasila": "Hari Lahir Pancasila",
	"holiday.kemerdekaan": "HUT Kemerdekaan RI",
	"holiday.natal": "Hari Natal",
	"region.jawa": "Jawa",
	"region.sunda": "Sunda",
	"region.batak": "Batak",
	"region.minang": "Minang",
	"region.betawi": "Betawi",
	"region.bugis": "Bugis",
	"region.manado": "Manado",
	"region.bali": "Bali",
	"region.papua": "Papua",
	"region.madura": "Madura",
	"religion.islam": "Islam",
	"religion.kristen": "Kristen",
	"religion.katolik": "Katolik",
	"religion.hindu": "Hindu",
	"religion.buddha": "Buddha",
	"religion.konghucu": "Konghucu",
	"occupation.mahasiswa": "mahasiswa",
	"occupation.karyawan": "karyawan kantoran",
	"occupation.pekerja_pabrik": "pekerja pabrik",
	"occupation.freelancer": "freelancer",
	"occupation.ojol": "driver ojol",
	"occupation.guru_honorer": "guru honorer",
	"occupation.perawat": "perawat",
	"trait.rapi": "Rapi",
	"trait.jorok": "Jorok",
	"trait.pendiam": "Pendiam",
	"trait.ramah": "Ramah",
	"trait.tukang_ghibah": "Tukang ghibah",
	"trait.hemat": "Hemat",
	"trait.boros": "Boros",
	"trait.pemarah": "Pemarah",
	"trait.religius": "Religius",
	"trait.nokturnal": "Nokturnal",
	"habit.bangun_siang": "Bangun siang",
	"habit.masak_di_kamar": "Masak di kamar",
	"habit.bawa_tamu": "Sering bawa tamu",
	"habit.kucing_diam_diam": "Pelihara kucing diam-diam",
	"habit.merokok": "Merokok",
	"habit.main_gitar_malam": "Main gitar malam-malam",
	"habit.kerja_online": "Kerja online (WiFi dan listrik boros)",
	"habit.musik_keras": "Suka musik keras",
	"schedule.kuliah_pagi": "Kuliah pagi",
	"schedule.kuliah_siang": "Kuliah siang",
	"schedule.kantor": "Kerja kantoran",
	"schedule.shift_pagi": "Shift pagi",
	"schedule.shift_malam": "Shift malam",
	"schedule.ojol": "Narik ojol",
	"schedule.wfh": "Kerja dari rumah",
	"schedule.guru": "Mengajar",
	"schedule.nokturnal": "Begadang (siang tidur)",
	"daypart.0": "Pagi",
	"daypart.1": "Siang",
	"daypart.2": "Sore",
	"daypart.3": "Malam",
	"slotstatus.home": "Di kost",
	"slotstatus.out": "Keluar",
	"slotstatus.sleep": "Tidur",
	"sat.clean": "Kebersihan kamar",
	"sat.condition": "Kondisi kamar",
	"sat.facilities": "Fasilitas",
	"sat.price": "Harga sewa",
	"sat.noise": "Kebisingan",
	"sat.stress": "Stres",
	"sat.sick": "Sakit",
	"sat.bond": "Hubungan dengan juragan",
	"sat.personality": "Watak",
	"tenants.detail": "Detail",
	"tenants.traits": "Sifat",
	"tenants.habits": "Kebiasaan",
	"tenants.no_habits": "Belum ada kebiasaan yang kamu ketahui.",
	"tenants.schedule": "Jadwal",
	"tenants.weekday": "Hari kerja",
	"tenants.weekend": "Akhir pekan",
	"tenants.stress": "Stres",
	"tenants.health": "Kesehatan",
	"tenants.sick": "Lagi sakit",
	"tenants.bond": "Kedekatan",
	"tenants.patience": "Kesabaran",
	"tenants.compliance": "Patuh aturan",
	"tenants.sociability": "Mudah bergaul",
	"tenants.cash": "Uang di tangan",
	"tenants.income": "Penghasilan",
	"tenants.income_late": "Uang bulanannya telat masuk",
	"tenants.record": "Rekam bayar: {onTime}× tepat waktu, {late}× telat",
	"tenants.factors": "Penyebab kepuasan",
	"tenants.target": "Menuju",
	"room.kwh": "⚡ {kwh} kWh bulan lalu",
	"scene.vacant": "KOSONG",
	"scene.aria": "Penampang bangunan {name}",
	"scene.sign": "TERIMA KOST {type}",
	"scene.warung": "WARUNG",
	"ui.close": "Tutup",
	"hud.reputation": "Reputasi {n}/100",
	"hud.income": "{v}/bln",
	"hud.bills": "{v}/bln",
	"hp.title": "HP Juragan",
	"hp.short": "HP",
	"hp.rank": "Peringkat",
	"hp.daily": "Absen",
	"building.angkringan": "Angkringan Lesehan",
	"building.burjo": "Warung Burjo 24 Jam",
	"building.fotokopi": "Fotokopi & Cetak Skripsi",
	"building.rental_motor": "Rental Motor & Sepeda",
	"building.homestay": "Homestay Joglo",
	"buildingdesc.angkringan": "Angkringan murah meriah tempat mahasiswa nongkrong malam. Modal kecil, ramai saat semester berjalan, tetapi gampang ditiru pesaing. Menambah kepuasan penghuni sekitar (+2).",
	"buildingdesc.burjo": "Warung burjo buka 24 jam, andalan anak kost lapar tengah malam. Ramai saat mahasiswa baru datang. Menambah kepuasan penghuni sekitar (+3).",
	"buildingdesc.fotokopi": "Fotokopi, print, dan jilid skripsi dekat kampus. Pendapatan melonjak di musim ujian dan skripsi, sepi saat libur. Menambah kepuasan penghuni (+1).",
	"buildingdesc.rental_motor": "Sewa motor dan sepeda untuk wisatawan dan mahasiswa. Sangat ramai saat libur panjang dan akhir tahun.",
	"buildingdesc.homestay": "Homestay bergaya joglo untuk turis dan keluarga mahasiswa. Laba besar, terutama di musim libur, tetapi butuh pengelola.",
	"err.need_branch": "Buka kost cabang di kota ini dulu sebelum membeli kavling di sana.",
	"err.branch_not_ready": "Pondok belum siap. Lanjutkan waktu satu hari.",
	"err.no_prospect": "Lamaran itu sudah tidak berlaku.",
	"err.room_occupied": "Bilik itu sudah terisi.",
	"err.bad_rent": "Sewa harus antara Rp 200 ribu dan Rp 8 juta.",
	"err.bad_activity": "Kegiatan tidak dikenal.",
	"err.cooldown": "Kegiatan itu baru saja dilakukan.",
	"season.name.maba": "Musim mahasiswa baru",
	"season.name.kuliah": "Perkuliahan normal",
	"season.name.libur_akhir": "Libur semester",
	"season.name.genap": "Semester genap",
	"season.name.ujian": "Musim ujian",
	"season.name.libur_panjang": "Libur panjang",
	"msg.season.maba": "Musim mahasiswa baru di {city|t}! Hunian kost, burjo, angkringan, dan laundry ramai.",
	"msg.season.kuliah": "Perkuliahan berjalan normal di {city|t}. Fotokopi dan warung mahasiswa stabil.",
	"msg.season.libur_akhir": "Libur semester dan akhir tahun di {city|t}: kost lebih sepi, tetapi wisatawan memadati rental motor dan homestay.",
	"msg.season.genap": "Semester genap dimulai di {city|t}. Mahasiswa kembali dan hunian kost naik.",
	"msg.season.ujian": "Musim ujian dan skripsi di {city|t}: fotokopi dan kafe kebanjiran pelanggan.",
	"msg.season.libur_panjang": "Libur panjang di {city|t}: banyak mahasiswa pulang kampung dan kost sepi, namun wisata ramai.",
	"msg.city_event.wisuda": "Wisuda kampus di {city|t}! Orang tua wisudawan menginap, cabangmu mendapat tambahan {amount|rp}.",
	"msg.city_event.sekaten": "Sekaten dan pasar malam di {city|t} ramai pengunjung. Usahamu mendapat tambahan {amount|rp}.",
	"msg.city_event.abu_merapi": "Hujan abu Merapi di {city|t}. Biaya bersih-bersih {amount|rp}.",
	"biz.promo_hint": "Promo 30 hari: menambah kekuatan usahamu melawan pesaing.",
	"msg.biz_rival_open": "{rival} baru buka dekat {biz|t} milikmu di {where}. Pendapatanmu bisa tergerus: jaga stok, naikkan tingkat usaha, atau jalankan promo.",
	"msg.biz_rival_promo": "{rival} sedang gencar promo dan menarik pelanggan {biz|t} di {where}. Balas dengan promo atau perkuat usahamu.",
	"msg.biz_rival_close": "{rival} di dekat {biz|t} milikmu di {where} tutup. Pelangganmu bertambah!",
	"err.promo_active": "Promo masih berjalan.",
	"err.grant_invalid": "Hadiah tidak valid.",
	"toast.banned": "Akun ini diblokir oleh admin. Hubungi pengembang lewat Kotak Masukan bila merasa ini keliru.",
	"toast.new_event": "📩 Ada kabar baru di Pesan. Dibiarkan menunggu agar tidak mengganggu yang sedang kamu buka.",
	"hp.redeem": "Kode",
	"hp.diamonds": "Berlian",
	"hp.news": "Yang Baru",
	"hp.settings": "Pengaturan",
	"starter.title": "Langkah awal {n}/{total}",
	"starter.penghuni": "Terima penyewa pertamamu →",
	"starter.perabot": "Pasang satu perabot di kamar →",
	"starter.iklan": "Pasang iklan agar calon berdatangan →",
	"starter.misi": "Ambil hadiah misi pertama →",
	"starter.hide": "Sembunyikan langkah awal",
	"hp.contrast": "Kontras tinggi",
	"hp.text": "Ukuran teks",
	"hp.text_normal": "Normal",
	"hp.text_besar": "Besar",
	"hp.text_sangat_besar": "Sangat besar",
	"hp.vol_amb": "Musik latar",
	"hp.vol_sfx": "Efek suara",
	"hp.vol_test": "Tes efek suara",
	"hp.gfx": "Kualitas grafis",
	"hp.gfx_auto": "Otomatis",
	"hp.gfx_high": "Tinggi",
	"hp.gfx_low": "Hemat",
	"hp.gfx_note": "Otomatis menurunkan hiasan bila HP terasa berat. Pilih Hemat bila geser peta masih tersendat.",
	"hp.sound": "Suara",
	"hp.ambience": "Suasana kota",
	"hp.on": "Nyala",
	"hp.off": "Mati",
	"hp.back": "Kembali",
	"hp.close": "Tutup HP",
	"hud.collect": "Tagih",
	"collect.title": "Penagihan",
	"collect.now": "Bisa ditagih sekarang",
	"collect.none_now": "Belum ada yang jatuh tempo. Penghuni yang andal membayar sendiri tepat waktu; tombol Tagih dipakai untuk yang terlambat.",
	"collect.collect_all": "Tagih semua ({cost|rp})",
	"collect.late": "terlambat {n} hari",
	"collect.due_today": "jatuh tempo hari ini",
	"collect.promised": "Sudah berjanji bayar",
	"collect.pays": "bayar",
	"collect.upcoming": "Uang sewa berikutnya",
	"collect.due": "jatuh tempo",
	"collect.today": "hari ini",
	"collect.in_days": "{n} hari lagi",
	"collect.in_short": "{n} hr",
	"collect.no_tenants": "Belum ada penghuni.",
	"collect.tip": "Tips: penghuni dengan referensi bayar baik melunasi tepat waktu. Pekerjakan pengelola agar keterlambatan lebih singkat, atau percepat waktu untuk menunggu.",
	"hud.collect_none": "Belum ada tagihan yang jatuh tempo. Tagihan terbit tiap tanggal bayar penghuni; tombol ini menagih sekaligus semuanya.",
	"hud.collect_all": "Tagih semua yang sudah jatuh tempo",
	"hud.nav": "Menu utama",
	"side.misi": "Misi",
	"side.toko": "Toko",
	"side.hias": "Hias kost",
	"side.juragan": "Juragan",
	"side.menu": "Menu",
	"side.pesan": "Pesan",
	"side.stok": "Stok",
	"side.warung": "Warung",
	"side.pinjaman": "Pinjaman",
	"side.investasi": "Investasi",
	"side.usaha": "Usaha",
	"fin.tab_cash": "Kas & Tagihan",
	"fin.tab_loans": "Pinjaman",
	"fin.tab_invest": "Investasi",
	"usaha.tab_stok": "Stok",
	"usaha.tab_warung": "Warung",
	"nav.kos": "Kost",
	"nav.calon": "Calon penghuni",
	"nav.penghuni": "Penghuni",
	"nav.fasilitas": "Fasilitas",
	"nav.keuangan": "Keuangan",
	"prospect.none": "Belum ada calon penghuni. Pasang harga yang wajar, pasang iklan, atau percepat waktu sambil menunggu.",
	"prospect.list_price": "Harga pasang",
	"prospect.offer": "Tawaran",
	"prospect.until": "Berlaku sampai",
	"sheet.room": "Kamar",
	"room.list_price": "Harga pasang",
	"room.vacant_hint": "Kamar ini kosong. Atur harga dan jaga kebersihan supaya menarik calon penghuni.",
	"juragan.reputation": "Reputasi",
	"juragan.days": "Hari berjalan",
	"juragan.rooms": "Kamar terisi",
	"juragan.tenants": "Penghuni",
	"juragan.alumni": "Mantan anak kost",
	"juragan.cash": "Kas",
	"world.aria": "Peta kawasan, geser untuk menjelajah dan cubit untuk memperbesar",
	"world.care": "KAMAR BUTUH PERAWATAN ({n})",
	"world.care_hint": "Ketuk untuk membersihkan atau memperbaiki",
	"world.care_staff": "Karyawan akan mengerjakan pelan-pelan; ketuk untuk mempercepat",
	"world.guard_empty": "POS SATPAM (KOSONG)",
	"world.guard_hint": "Ketuk untuk merekrut satpam",
	"world.builders_busy": "TUKANG BEKERJA",
	"world.floor_locked": "TERKUNCI · LANTAI {floor}",
	"world.floor_build": "BANGUN LANTAI {floor}",
	"world.floor_build_sub": "{cost|rp} · {days} hari",
	"world.kost_main": "BLOK A • {name}",
	"world.parking": "LAHAN PARKIR • KOSONG",
	"world.parking_hint": "Ketuk untuk membangun",
	"world.zoom_in": "Perbesar",
	"world.zoom_out": "Perkecil",
	"world.center": "Kembali ke kost",
	"world.enter": "Masuk kost",
	"world.lot_title": "Lahan dijual",
	"world.lot_price": "Harga",
	"world.lot_buy": "Beli lahan",
	"world.lot_area": "Luas ± {m2} m²",
	"world.parking_title": "Lahan parkir",
	"world.parking_text": "Lahan ini milik kost. Parkir yang lebih luas bikin anak kost yang bawa motor atau mobil lebih betah, terutama ojol dan karyawan.",
	"world.name.house": "Rumah warga",
	"world.name.locked": "Kawasan baru",
	"world.name.bridge": "Jembatan",
	"world.name.campus": "Kampus",
	"world.name.school": "Sekolah",
	"world.name.cinema": "Hiburan",
	"world.name.shop": "Warung",
	"world.name.rival": "Kost saingan",
	"world.name.ruko": "Ruko",
	"world.name.kolonial": "Gedung bersejarah",
	"world.type.ruko": "Rumah toko tiga lantai di tepi jalan raya. Lantai bawah berjualan, lantai atas hunian atau kantor kecil.",
	"world.type.kolonial": "Bangunan kolonial peninggalan lama dengan jendela berlengkung dan jam di puncaknya. Jadi ikon kawasan.",
	"world.type.joglo": "Pendopo joglo beratap limasan tumpang dengan tiang kayu jati terbuka. Tempat kumpul warga, latihan karawitan, dan rapat kampung.",
	"world.type.angkringan": "Sentra angkringan khas Jogja lengkap dengan gerobak pikul, ceret kopi joss di atas anglo arang, dan tikar lesehan tempat mahasiswa nongkrong sampai dini hari.",
	"world.effect_title": "Pengaruh ke kostmu",
	"world.effect_line": "Calon {occ|t} +{pct}%",
	"world.name.tower": "Gedung perkantoran",
	"world.name.flat": "Rusun",
	"world.name.mall": "Pusat perbelanjaan",
	"world.name.mrt": "Stasiun MRT",
	"world.name.halte": "Halte Transjakarta",
	"world.name.masjid": "Masjid",
	"world.name.monumen": "Tugu",
	"world.name.jpo": "JPO",
	"world.name.billboard": "Papan reklame",
	"world.type.tower": "Gedung perkantoran kaca di kawasan bisnis. Banyak karyawan mencari kost dekat kantor dan stasiun, tapi tarif sewa sekitar tinggi.",
	"world.type.flat": "Rusun padat penghuni. Harga sewanya murah, jadi calon penghuni berhemat bisa memilih kost yang lebih murah dari kamu.",
	"world.type.mall": "Mal dan pusat belanja. Daya tarik kawasan: anak kost betah nongkrong, kuliner dan hiburan dekat.",
	"world.type.mrt": "Stasiun MRT. Akses cepat ke kantor di seluruh kota: kost di dekat stasiun lebih diminati pekerja kantoran.",
	"world.type.halte": "Halte Transjakarta di tengah jalan raya. Naik bus khusus ke mana-mana tanpa macet.",
	"world.type.masjid": "Masjid lingkungan. Azan subuh dan pengajian memengaruhi suasana gang, penghuni religius merasa betah.",
	"world.type.monumen": "Tugu kebanggaan kawasan di tengah taman kota. Sering jadi titik temu dan tempat foto.",
	"world.type.jpo": "Jembatan penyeberangan orang di atas jalan raya yang padat. Menyeberang aman menuju halte dan stasiun.",
	"world.type.billboard": "Papan reklame besar di tepi jalan raya.",
	"world.type.house": "Rumah warga di sekitar kost. Tetangga ikut memengaruhi: tegur sapa, keluhan, dan gosip.",
	"world.type.campus": "Kampus besar. Kost di dekat kampus ramai pendaftar tiap tahun ajaran baru (Juli–Agustus).",
	"world.type.school": "Sekolah dasar negeri. Pagi hari gang jadi ramai antar-jemput.",
	"world.type.cinema": "Pusat hiburan dan jajanan. Kawasan ini menarik karyawan muda dan anak kuliah.",
	"world.type.shop": "Warung langganan anak kost: nasi, gorengan, dan isi ulang galon.",
	"world.type.rival": "Kost saingan di dekatmu. Mereka akan bergerak sendiri: menurunkan harga, renovasi, dan merebut penghuni (M7).",
	"world.type.locked": "Kawasan ini masih tertutup kabut. Bisa dibuka saat Level 7 & reputasi ≥ 65 untuk memperluas pasar kost.",
	"world.type.bridge": "Jembatan penghubung ke kawasan seberang danau. Dibuka di tahap akhir permainan.",
	"tips.title": "Saran",
	"tips.pill": "Saran",
	"tip.substandard": "{n} kamar kosong belum dilirik calon penghuni karena terlalu kotor atau rusak. Bersihkan dan perbaiki dulu.",
	"tip.cash_negative": "Kas kost minus! Tagih sewa yang tertunggak dan tunda pengeluaran. Hati-hati, pinjaman gampang bikin masalah makin besar.",
	"tip.overdue": "Ada {n} tagihan yang sudah lewat jatuh tempo. Buka Keuangan: tagih, tunda, atau beri keringanan, dan tiap pilihan diingat penghuni.",
	"tip.prospect": "Ada {n} calon penghuni menunggu jawabanmu di menu Calon penghuni. Jangan kelamaan, nanti mereka cari kost lain.",
	"tip.unhappy": "{name} kelihatannya kurang betah. Buka detailnya dan lihat apa penyebab terbesarnya sebelum dia pamit.",
	"tip.vacant": "Ada {n} kamar kosong. Jaga kamar tetap bersih dan harga wajar supaya calon penghuni mau datang.",
	"tip.default.1": "Ketuk jendela kamar di peta untuk melihat penghuninya. Zoom lebih dekat untuk melihat harga dan kegiatan mereka.",
	"tip.default.2": "Sewa murah bikin cepat penuh tapi untung tipis; sewa mahal bikin sepi. Tidak ada harga yang selalu menang.",
	"tip.default.3": "Ketuk papan nama kost untuk masuk dan melihat kegiatan di tiap kamar. Penghuni punya jadwal: kuliah, kerja, atau begadang.",
	"nav.peta": "Peta",
	"hud.stars": "Peringkat {n} dari 5 bintang",
	"err.no_game": "Belum ada permainan berjalan.",
	"err.prospect_gone": "Calon penghuni itu sudah pergi.",
	"err.room_taken": "Kamarnya sudah terisi.",
	"err.room_type": "Jenis kamar ini tidak cocok untuk calon tersebut.",
	"err.room_reserved": "Kamar itu sudah dipesan calon lain.",
	"err.over_budget": "Harga kamar itu melebihi anggaran calon.",
	"err.no_tenant": "Penghuni tidak ditemukan.",
	"err.invoice_gone": "Tagihan sudah selesai.",
	"err.invoice_partial": "Tagihan sudah dicicil, tidak bisa dikasih keringanan.",
	"err.no_room": "Kamar tidak ditemukan.",
	"err.no_message": "Pesan tidak ditemukan.",
	"err.event_gone": "Kejadian ini sudah lewat.",
	"err.event_choice": "Pilihan tidak valid.",
	"err.cash_short": "Kas kost tidak cukup untuk pilihan ini.",
	"msg.welcome": "Selamat ya, {bu}! Kost {kost} akhirnya buka juga. Jangan lupa lapor ke Pak RT, terus siap-siap iuran keamanan tiap bulan. Semangat, {bu}!",
	"msg.prospect.ok.1": "Permisi {bu}, saya {name}, {occupation|t}. {room} masih kosong? Harga {rent|rp} sebulan cocok buat saya. Boleh saya ngekos di sini?",
	"msg.prospect.ok.2": "Halo {bu}, {sorry} ganggu. Saya {name}, lagi cari kost. {room} masih ada? {rent|rp} saya ambil deh.",
	"msg.prospect.nego.1": "{sorry} {bu}, saya {name}, {occupation|t}. {room} di {rent|rp} agak berat buat saya. Bisa {offer|rp} aja nggak?",
	"msg.prospect.nego.2": "Permisi {bu}. Saya {name}. Boleh nawar nggak buat {room}? Budget saya cuma {offer|rp}, tolong dong {bu} wkwk.",
	"msg.late.1": "{sorry} {bu}, saya telat bayar kost {amount|rp}. Nanti secepatnya ya, {bu}.",
	"msg.late.2": "{bu}, ini {name}. Duit belum masuk nih, sewa {amount|rp} nyusul ya... maaf banget.",
	"msg.late.3": "{bu}, tolong dikasih waktu dikit ya buat sewa {amount|rp}. Gajinya belum cair.",
	"msg.deferred.1": "Waduh {bu}, belum ada duit nih. {days} hari lagi ya, janji.",
	"msg.deferred.2": "{sorry} {bu}, saldo lagi tipis. Kasih saya {days} hari ya, nanti saya transfer.",
	"msg.thanks_defer.1": "Makasih banyak {bu}, udah dikasih waktu {days} hari. Baik banget deh!",
	"msg.thanks_defer.2": "Makasih ya {bu}, saya usahain lunas secepatnya, janji!",
	"msg.thanks_relief.1": "Serius, {bu}?! Makasih banyak keringanannya, saya nggak bakal lupa kebaikan {bu}.",
	"msg.thanks_relief.2": "Wah, makasih {bu}. Kalau ada yang perlu dibantu di kost, bilang aja ya.",
	"msg.moved_in": "Makasih {bu}, saya {name} mulai nempatin {room} ya. Mohon bimbingannya!",
	"msg.moved_out": "{name} sudah pindah dari kost. Deposit dikembalikan: {refund|rp}.",
	"msg.evicted": "{bu}, kok saya diusir sih... ya sudah, 3 hari lagi saya angkat kaki.",
	"msg.kabur": "{name} sudah nggak ada di kamarnya. Barang-barangnya dibawa, tunggakannya belum lunas. Kabur diam-diam, {bu}.",
	"msg.notice.lulus": "{bu}, saya sudah lulus! Tanggal {date|date} saya pamit ya. Makasih udah jadi orang tua kedua selama di sini.",
	"msg.notice.pindah_kerja": "{sorry} {bu}, saya pindah kerja ke luar kota. Tanggal {date|date} saya pindahan ya.",
	"msg.notice.menikah": "{bu}, doain ya, saya mau menikah! Tanggal {date|date} saya pamit dari kost.",
	"msg.notice.pulang_kampung": "{bu}, saya mau pulang kampung. Tanggal {date|date} saya pindahan ya. Makasih banyak.",
	"msg.notice.tidak_betah": "{sorry} {bu}, saya kurang betah di sini. Tanggal {date|date} saya pindah.",
	"msg.report": "Laporan {period|period}: laba bersih {net|rp}, hunian rata-rata {occupancy}%.",
	"msg.cash_negative": "Awas, kas kost minus ({cash|rp})! Segera cari pemasukan atau tunda pengeluaran.",
	"msg.sick": "{sorry} {bu}, saya lagi kurang enak badan, kayaknya demam. Mau istirahat dulu di kamar ya.",
	"msg.discover.kucing_diam_diam": "{bu}, kayaknya {name} di {room} pelihara kucing diam-diam deh. Tiap malam kedengeran ngeong.",
	"msg.discover.merokok": "{bu}, ada bau rokok dari {room}. Kayaknya {name} ngerokok di dalam kamar. Baunya sampai ke kamar saya.",
	"msg.complaint_noise": "{bu}, tolong dong tegur {noisy}. Tiap malam berisik banget, saya jadi susah tidur.",
	"msg.unhappy.clean": "{bu}, kamar saya kotor banget, tolong dong kebersihannya diperhatiin.",
	"msg.unhappy.condition": "{sorry} {bu}, kondisi kamar saya makin rusak. Kapan bisa diperbaiki ya?",
	"msg.unhappy.price": "{bu}, jujur sewa di sini agak mahal dibanding fasilitasnya. Bisa dipertimbangkan nggak?",
	"msg.unhappy.noise": "{bu}, malam-malam berisik terus. Saya nggak betah kalau begini.",
	"msg.unhappy.bond": "{bu}, saya ngerasa kurang diperhatiin sebagai penghuni di sini. Kadang cuma ditagih doang.",
	"msg.unhappy.generic": "{sorry} {bu}, belakangan saya lagi kurang betah di kost. Banyak hal yang bikin kepikiran.",
	"msg.promise_broken": "{bu}, katanya {room} mau diperbaiki, tapi sampai sekarang belum ada kabar. Saya jadi nggak enak nagih terus, {bu}...",
	"event.reply": "Balas",
	"event.from_you": "Kamu",
	"event.cost": "Rp {cost|rp}",
	"event.expires": "Dijawab dalam {days} hari",
	"event.expires_today": "Dijawab hari ini",
	"event.close": "Tutup",
	"event.result": "Hasil",
	"event.gone": "Kejadian ini sudah lewat.",
	"event.ignored": "Dibiarkan",
	"tip.event": "Ada {n} kejadian yang menunggu jawabanmu di Pesan. Kalau dibiarkan, biasanya akibatnya lebih buruk.",
	"room.repair_btn": "Perbaiki ({cost|rp})",
	"err.bad_rule": "Aturan itu tidak dikenal.",
	"err.no_violation": "Penghuni ini tidak sedang melanggar aturan.",
	"err.bad_channel": "Saluran iklan tidak dikenal.",
	"err.campaign_active": "Iklan itu masih berjalan.",
	"err.no_cash": "Kas tidak cukup.",
	"err.no_campaign": "Iklan itu sudah berakhir.",
	"err.already_screened": "Calon ini sudah kamu tanyai.",
	"err.bad_pct": "Besaran kenaikan tidak valid.",
	"err.rent_notice_pending": "Pemberitahuan kenaikan sewa untuk penghuni ini masih berjalan.",
	"err.rent_too_soon": "Sewa penghuni ini baru dinaikkan atau baru masuk; tunggu minimal 6 bulan.",
	"tab.calon": "Calon",
	"tab.iklan": "Pemasaran",
	"tab.reputasi": "Reputasi",
	"tab.aturan": "Aturan",
	"rule.tamu": "Tamu",
	"rule.jam_malam": "Jam malam",
	"rule.rokok": "Merokok",
	"rule.hewan": "Hewan peliharaan",
	"rule.masak": "Masak di kamar",
	"ruledesc.tamu": "Soal teman, pacar, dan keluarga yang berkunjung.",
	"ruledesc.jam_malam": "Batas suara berisik (gitar, musik) di malam hari.",
	"ruledesc.rokok": "Soal asap rokok di kamar dan area kost.",
	"ruledesc.hewan": "Kucing dan hewan lain yang dipelihara penghuni.",
	"ruledesc.masak": "Kompor listrik dan rice cooker di kamar menambah listrik dan bau.",
	"ruleopt.tamu.bebas": "Bebas",
	"ruleopt.tamu.batas_jam": "Sampai jam 22.00",
	"ruleopt.tamu.dilarang_menginap": "Dilarang menginap",
	"ruleopt.jam_malam.tidak": "Tidak ada",
	"ruleopt.jam_malam.jam_23": "Tenang jam 23.00",
	"ruleopt.jam_malam.jam_22": "Tenang jam 22.00",
	"ruleopt.rokok.bebas": "Bebas",
	"ruleopt.rokok.di_luar": "Hanya di luar",
	"ruleopt.rokok.dilarang": "Dilarang total",
	"ruleopt.hewan.kucing_ok": "Kucing boleh",
	"ruleopt.hewan.dilarang": "Dilarang",
	"ruleopt.masak.bebas": "Bebas",
	"ruleopt.masak.dilarang": "Dilarang di kamar",
	"rules.intro": "Aturan longgar mendatangkan lebih banyak calon, tapi penghuni pendiam, religius, dan rapi jadi kurang betah. Aturan ketat membuat kost tertib, tapi calon berkurang dan penghuni yang kebiasaannya dilarang jadi kesal atau melanggar diam-diam.",
	"rules.multiplier": "Pengaruh ke jumlah calon penghuni: ×{m}",
	"rules.violations": "Pelanggaran belum ditegur",
	"rules.none": "Tidak ada pelanggaran yang menunggu.",
	"rules.warn": "Tegur",
	"rules.level.0": "longgar",
	"rules.level.1": "sedang",
	"rules.level.2": "ketat",
	"msg.violation.tamu": "{bu}, {name} bawa tamu menginap lagi semalam. Katanya aturan tamu di sini jelas, tapi kok dilanggar terus?",
	"msg.violation.jam_malam": "{bu}, {name} masih berisik lewat jam tenang. Tolong ditegur ya, kasihan yang mau tidur.",
	"msg.violation.rokok": "{bu}, {name} ngerokok di tempat yang dilarang. Asapnya sampai ke kamar sebelah.",
	"msg.violation.hewan": "{bu}, kayaknya {name} masih nyimpen hewan peliharaan padahal dilarang di kost ini.",
	"msg.violation.masak": "{bu}, {name} masak di kamar lagi, baunya ke mana-mana. Padahal kan nggak boleh.",
	"msg.unhappy.order": "{bu}, banyak penghuni yang seenaknya melanggar aturan tapi nggak ditegur. Saya jadi nggak betah.",
	"sat.rules": "Aturan kost",
	"sat.order": "Ketertiban",
	"market.intro": "Iklan mendatangkan lebih banyak calon penghuni selama masa berlakunya. Biaya dibayar di muka dan tidak bisa dikembalikan.",
	"market.total": "Total pengaruh iklan: ×{m}",
	"market.none_active": "Belum ada iklan yang berjalan.",
	"market.active": "Berjalan",
	"market.days_left": "{n} hari lagi",
	"market.start": "Pasang ({cost|rp})",
	"market.stop": "Hentikan",
	"market.duration": "{n} hari",
	"market.effect": "×{m} calon",
	"market.quality": "Efektivitas {pct}% (tergantung kebersihan, kondisi kamar, dan ulasan)",
	"channel.spanduk": "Spanduk \"Terima Kost\"",
	"channel.vip_berlian": "Iklan VIP Berlian",
	"channel.brosur_kampus": "Brosur di kampus",
	"channel.grup_kerja": "Info di grup kerja",
	"channel.marketplace": "Iklan di aplikasi kost",
	"channeldesc.spanduk": "Dipasang di depan gang. Murah dan menjangkau semua orang di sekitar.",
	"channeldesc.brosur_kampus": "Brosur di papan pengumuman kampus. Banyak mahasiswa yang datang.",
	"channeldesc.grup_kerja": "Disebar di grup WhatsApp kantor, pabrik, dan rumah sakit. Menarik pekerja.",
	"channeldesc.marketplace": "Foto kamar dipajang di aplikasi. Paling ampuh, tapi hasilnya ikut kondisi kamar dan ulasan.",
	"prospect.screen": "Tanya-tanya",
	"prospect.screen_hint": "Minta KTP, tanya pekerjaan dan kebiasaan. Calon yang tak sabar bisa tersinggung lalu batal.",
	"prospect.screened": "Hasil tanya-tanya",
	"prospect.traits": "Sifat",
	"prospect.habits": "Kebiasaan",
	"prospect.unknown": "Belum diketahui",
	"prospect.days_left": "sisa {n} hari",
	"prospect.pick_room": "Tempatkan di kamar",
	"prospect.accept_room": "Terima di {room}",
	"prospect.sum_vacant": "kamar kosong",
	"prospect.sum_waiting": "menunggu jawaban",
	"prospect.sum_rate": "calon datang per hari",
	"prospect.close_reg": "Tutup pendaftaran",
	"prospect.open_reg": "Buka pendaftaran",
	"prospect.reject_all": "Tolak semua",
	"prospect.reg_open_hint": "Tutup pendaftaran bila kamar sudah penuh atau kamu tak mau menerima pelamar baru.",
	"prospect.reg_closed_hint": "Pendaftaran ditutup: tidak ada calon baru datang sampai kamu membukanya lagi.",
	"prospect.budget": "Anggaran sewa",
	"prospect.hassle": "Kerepotan",
	"prospect.hassle.ringan": "Ringan",
	"prospect.hassle.sedang": "Sedang",
	"prospect.hassle.repot": "Repot",
	"prospect.reliability": "Referensi bayar",
	"prospect.reliability.baik": "Baik, tepat waktu",
	"prospect.reliability.sedang": "Cukup",
	"prospect.reliability.ragu": "Meragukan",
	"prospect.source": "Tahu kost dari",
	"prospect.source.organik": "Lewat orang lain",
	"prospect.breaks_rule": "Bertentangan dengan aturanmu",
	"msg.prospect.offended": "{name}: {sorry} {bu}, pertanyaannya kok kayak interogasi ya. Nggak jadi, saya cari kost lain aja.",
	"rep.title": "Reputasi kost",
	"rep.target": "Arah reputasi",
	"rep.hint": "Reputasi pelan-pelan bergerak ke arah ini tiap bulan. Kejadian hanya memberi dorongan sementara.",
	"rep.satisfaction": "Kepuasan penghuni",
	"rep.rooms": "Kebersihan dan kondisi kamar",
	"rep.reviews": "Ulasan mantan penghuni",
	"rep.price": "Harga sewa vs pasar",
	"rep.supplies": "Stok habis (listrik/air/gas)",
	"rep.order": "Ketertiban",
	"rep.reviews_title": "Ulasan terbaru",
	"rep.no_reviews": "Belum ada ulasan. Ulasan muncul saat penghuni pindah.",
	"rep.avg": "Rata-rata {n} dari 5",
	"rep.level.0": "Kost baru dikenal",
	"rep.level.1": "Dikenal sekitar gang",
	"rep.level.2": "Lumayan terkenal",
	"rep.level.3": "Banyak yang rekomendasi",
	"rep.level.4": "Kost idola kampung",
	"tenants.raise": "Naikkan sewa",
	"tenants.raise_pct": "+{pct}%",
	"tenants.raise_notice": "Sewa naik jadi {rent|rp} mulai {date|date}",
	"tenants.raise_hint": "Pemberitahuan 30 hari. Penghuni tidak suka, apalagi kalau sewa melewati kemampuannya.",
	"tenants.violations": "Melanggar: {rules}",
	"tenants.warn": "Tegur",
	"tip.no_ads": "Ada {n} kamar kosong dan belum ada iklan. Coba pasang iklan di tab Calon → Pemasaran.",
	"tip.violation": "{name} melanggar aturan kost. Tegur dia di tab Penghuni sebelum penghuni lain jengkel.",
	"review.1.1": "Kamarnya kotor dan pengelolanya susah dihubungi. Nggak saya rekomendasikan.",
	"review.1.2": "Sewa mahal tapi perawatan minim. Pindah karena nggak betah.",
	"review.2.1": "Lumayan buat sementara, tapi banyak yang perlu dibenahi.",
	"review.2.2": "Biasa aja. Kamar standar, pengelolanya kurang responsif.",
	"review.3.1": "Cukup nyaman buat anak rantau. Harganya sepadan.",
	"review.3.2": "Tempatnya oke, tetangga ramah. Ada kurang-kurangnya tapi masih wajar.",
	"review.4.1": "Pengelolanya perhatian dan kamar terawat. Betah banget di sini.",
	"review.4.2": "Kostnya bersih, aturannya jelas, sewa wajar. Recommended!",
	"review.5.1": "Rasanya seperti tinggal di rumah sendiri. Ibu/Bapak Kostnya baik banget, pasti saya rekomendasikan!",
	"review.5.2": "Kost terbaik yang pernah saya tempati. Tertib, bersih, dan penghuninya akrab.",
	"err.bad_gathering": "Acara itu tidak dikenal.",
	"err.gathering_few": "Penghuninya belum cukup untuk acara ini.",
	"err.gathering_cooldown": "Acara ini baru saja diadakan. Tunggu beberapa hari lagi.",
	"err.room_mismatch": "Kamar itu tidak cocok untuk penghuni ini (jenis kamar putra/putri).",
	"msg.rivalry": "{bu}, {name} dan {other} kayaknya lagi perang dingin. Nggak pernah saling sapa, dan penghuni lain jadi sungkan. Mungkin perlu ditengahi.",
	"msg.friend_left": "{bu}, {name} jadi sepi banget sejak {friend} pindah. Dulu mereka selalu bareng. Mungkin butuh teman ngobrol.",
	"msg.friend_follow": "{bu}, sejak {friend} pindah, saya jadi nggak semangat di sini. Saya mau ikut pindah juga, maaf ya.",
	"msg.unhappy.social": "{bu}, hubungan sama penghuni lain lagi nggak enak. Saya jadi males keluar kamar.",
	"msg.gathering.seru": "Acaranya seru! {n} dari {total} penghuni ikut, ngobrol dan ketawa bareng. Kost jadi lebih akrab.",
	"msg.gathering.cekcok": "{n} dari {total} penghuni ikut, tapi ada {clashes} pasangan yang malah cekcok karena disatukan. Yang lain lumayan akrab.",
	"msg.gathering.sepi": "Cuma {n} dari {total} penghuni yang datang. Acaranya sepi dan nggak banyak efeknya.",
	"sat.social": "Pergaulan di kost",
	"rep.social": "Keakraban antar penghuni",
	"tab.daftar": "Penghuni",
	"tab.hubungan": "Hubungan",
	"tab.acara": "Acara",
	"gathering.makan_bersama": "Makan bersama",
	"gathering.arisan": "Arisan kost",
	"gathering.nonton_bareng": "Nonton bareng",
	"gathering.kerja_bakti": "Kerja bakti",
	"gathering.pengajian": "Pengajian bersama",
	"gatheringdesc.makan_bersama": "Nasi tumpeng atau nasi goreng bersama. Paling ampuh mendekatkan penghuni.",
	"gatheringdesc.arisan": "Iuran kecil dan ngobrol santai. Butuh minimal 4 penghuni.",
	"gatheringdesc.nonton_bareng": "Nobar bola atau film di ruang tamu. Murah dan cepat bisa diulang.",
	"gatheringdesc.kerja_bakti": "Bersih-bersih kost bersama: semua kamar lebih bersih dan reputasi naik, tapi penghuni jorok malas ikut.",
	"gatheringdesc.pengajian": "Doa dan pengajian. Yang religius antusias, yang lain jarang ikut.",
	"social.intro": "Kedekatan antar penghuni tumbuh dari kecocokan, jarak kamar, dan kebisingan. Sahabat bikin betah; musuh serumah menyiksa dan bisa membuat penghuni pergi.",
	"social.avg": "Rata-rata kedekatan: {n}",
	"social.none": "Belum ada hubungan yang berarti. Dibutuhkan minimal dua penghuni.",
	"social.friends": "Akrab",
	"social.rivals": "Renggang",
	"social.neutral": "Hubungan lainnya",
	"rel.sahabat": "Sahabat",
	"rel.akrab": "Akrab",
	"rel.biasa": "Biasa saja",
	"rel.renggang": "Renggang",
	"rel.musuh": "Bermusuhan",
	"acara.intro": "Acara bersama mendekatkan penghuni. Tidak semua datang, dan dua orang yang bermusuhan bisa malah cekcok kalau disatukan.",
	"acara.cost": "Biaya {cost|rp}",
	"acara.cooldown": "Bisa lagi {n} hari",
	"acara.hold": "Adakan",
	"acara.need": "Butuh minimal {n} penghuni",
	"acara.last": "Hasil acara terakhir",
	"tenants.relations": "Hubungan dengan penghuni lain",
	"tenants.no_relations": "Belum ada hubungan yang berarti.",
	"tenants.move": "Pindah kamar",
	"tenants.move_hint": "Pindahkan ke kamar kosong yang cocok. Penghuni sedikit repot, jadi kepuasannya turun tipis.",
	"tenants.move_none": "Tidak ada kamar kosong yang cocok.",
	"tenants.move_go": "Pindahkan ke {room}",
	"tip.feud": "{name} dan {other} bermusuhan. Tengahi, adakan acara bersama, atau pindahkan salah satunya ke kamar yang jauh.",
	"tip.gathering": "Sudah lama belum ada acara bersama. Coba adakan makan bersama atau nobar di tab Penghuni → Acara supaya anak kost lebih akrab.",
	"err.no_candidate": "Calon karyawan itu sudah tidak ada.",
	"err.role_filled": "Posisi itu sudah terisi.",
	"err.no_staff": "Karyawan tidak ditemukan.",
	"err.bad_upgrade": "Peningkatan itu tidak dikenal.",
	"err.already_has": "Sudah terpasang.",
	"err.upgrade_na": "Peningkatan ini tidak cocok untuk kamar tersebut.",
	"err.room_renovating": "Kamar sedang direnovasi.",
	"err.bad_common": "Fasilitas itu tidak dikenal.",
	"msg.renovation_done": "Renovasi {room} selesai: {what|t}. Tukang membereskan sisa material dan pulang.",
	"msg.staff_quit": "{name} ({role|t}): {bu}, mohon maaf, saya mau berhenti. Gajinya kurang sepadan dengan kerjaan saya.",
	"sat.common": "Fasilitas bersama",
	"sat.staff": "Karyawan kost",
	"rep.facilities": "Fasilitas dan tampilan kost",
	"tab.karyawan": "Karyawan",
	"facility.kasur": "Kasur",
	"facility.lemari": "Lemari",
	"facility.ac": "AC",
	"facility.kipas": "Kipas",
	"facility.meja": "Meja",
	"facility.jendela": "Jendela",
	"facility.ventilasi": "Ventilasi",
	"facility.water_heater": "Pemanas air",
	"facility.led": "Lampu LED",
	"facility.keran_hemat": "Keran hemat air",
	"upgrade.kipas": "Kipas angin",
	"upgrade.ac": "AC",
	"upgrade.meja": "Meja belajar",
	"upgrade.lemari": "Lemari",
	"upgrade.jendela": "Jendela",
	"upgrade.ventilasi": "Ventilasi",
	"upgrade.water_heater": "Pemanas air",
	"upgrade.led": "Lampu LED",
	"upgrade.keran_hemat": "Keran hemat air",
	"upgrade.kamar_mandi_dalam": "Kamar mandi dalam",
	"upgrade.cat_ulang": "Cat ulang",
	"upgrade.renovasi_total": "Renovasi total",
	"upgradedesc.kipas": "Murah, bikin gerah berkurang tanpa menambah banyak listrik.",
	"upgradedesc.ac": "Paling dihargai penghuni, dan harga sewa wajar naik. Tagihan listrik juga naik saat penghuni di kamar.",
	"upgradedesc.meja": "Tempat belajar dan kerja. Murah dan lumayan menambah nilai kamar.",
	"upgradedesc.lemari": "Tempat baju yang lebih rapi.",
	"upgradedesc.jendela": "Cahaya dan udara masuk. Pemasangan 2 hari.",
	"upgradedesc.ventilasi": "Sirkulasi udara lebih baik untuk kamar pengap. Pemasangan 1 hari.",
	"upgradedesc.water_heater": "Mandi air hangat, terutama dihargai di musim hujan. Hanya untuk kamar mandi dalam. Listrik sedikit naik.",
	"upgradedesc.led": "Pemakaian listrik kamar turun sekitar 12%.",
	"upgradedesc.keran_hemat": "Pemakaian air kamar turun 25%.",
	"upgradedesc.kamar_mandi_dalam": "Mengubah kamar mandi luar jadi dalam. Mahal dan lama, tapi sewa wajar naik jauh. Air sedikit naik.",
	"upgradedesc.cat_ulang": "Dinding segar (1× per kamar): kamar langsung bersih 100%, kondisi naik, dan nilai sewa meningkat.",
	"upgradedesc.renovasi_total": "Kondisi dan kebersihan kamar penuh kembali. Pengerjaan 10 hari, penghuni terganggu selama itu.",
	"common.dapur_bersama": "Dapur bersama",
	"common.mesin_cuci": "Mesin cuci",
	"common.cctv": "CCTV",
	"common.wifi_cepat": "Wifi cepat",
	"common.parkir": "Parkir kost",
	"common.jemuran": "Jemuran atap",
	"common.taman": "Taman kecil",
	"nav.aset": "Aset",
	"aset.title": "Aset & fasilitas",
	"aset.tab.aset": "🏢 Aset",
	"aset.tab.kamar": "🛏️ Kamar",
	"aset.tab.rawat": "🧹 Rawat kamar",
	"aset.tab.massal": "⬆️ Upgrade massal",
	"aset.tab.warung": "🏪 Warung",
	"aset.tab.fasilitas": "🛠️ Fasilitas bersama",
	"aset.tab.pegawai": "👥 Pegawai",
	"aset.section.bangunan": "Bangunan & tanah",
	"aset.count": "{owned} dari {total} sudah dibeli. Kamu Level {lv}.",
	"aset.filter.semua": "Semua",
	"aset.filter.dibeli": "Sudah dibeli",
	"aset.filter.belum": "Belum dibeli",
	"aset.group.gedung": "Gedung utama",
	"aset.group.tanah": "Tanah & lahan",
	"aset.group.cabang": "Cabang kost",
	"aset.owned": "Sudah dibeli",
	"aset.available": "Bisa dibeli",
	"aset.locked_level": "Terkunci · Buka di Level {n}",
	"aset.locked_floor": "Terkunci · Beli Lantai {n} dulu",
	"aset.locked_tier": "Terkunci · Naikkan tingkat sebelumnya dulu",
	"aset.on_map": "Lihat di peta",
	"aset.floor": "Lantai {n}",
	"aset.tier": "Tingkat {name}",
	"aset.empty": "Tidak ada yang cocok dengan filter ini.",
	"aset.build": "Bangun",
	"aset.buy": "Beli",
	"aset.more": "Tambah kamar & detail pembangunan",
	"aset.care.title": "Rawat semua kamar",
	"aset.care.sub": "{n} kamar perlu dirawat · rata-rata kondisi {avg} · {cost|rp}",
	"aset.care.btn": "Rawat semua",
	"aset.care.none": "Semua kamar sudah prima. Tidak ada yang perlu dirawat.",
	"aset.care.room": "Kebersihan {clean}% · Kondisi {cond}%",
	"aset.care.clean": "Bersihkan",
	"aset.care.repair": "Perbaiki",
	"aset.common.title": "Fasilitas bersama",
	"aset.bulk.title": "Upgrade perabot banyak kamar",
	"aset.bulk.intro": "Pilih peningkatan, lalu pasang di semua kamar yang belum punya sekaligus. Harga sewa ikut naik otomatis.",
	"aset.bulk.line": "{rooms} kamar · {cost|rp}",
	"aset.bulk.all": "Pilih semua",
	"aset.bulk.apply": "Pasang di semua kamar · {cost|rp}",
	"aset.bulk.none": "Semua kamar sudah memiliki peningkatan yang bisa dipasang.",
	"aset.common.lv": "Lv {n}",
	"aset.common.buy": "Beli · {cost|rp}",
	"aset.common.up": "Naik Lv {n} · {cost|rp}",
	"aset.common.max": "Level maksimal",
	"aset.common.locked_floors": "Terkunci · Butuh gedung minimal {n} lantai",
	"aset.common.effect_new": "Pasang → sewa semua kamar +{rent}% · daya tarik +{appeal} · biaya {upkeep|rp}/bln",
	"aset.common.effect_up": "Naik Lv {n} → sewa semua kamar +{rent}% · daya tarik +{appeal} · biaya tambahan {upkeep|rp}/bln",
	"aset.common.where": "Nanti muncul di {where}",
	"aset.common.where_built": "Ada di {where}",
	"commonloc.dapur_bersama": "pendopo dapur di halaman kiri",
	"commonloc.mesin_cuci": "pojok cuci di halaman kiri",
	"commonloc.cctv": "tiang kamera di depan gedung",
	"commonloc.wifi_cepat": "antena di atap gedung",
	"commonloc.parkir": "lahan parkir di depan",
	"commonloc.jemuran": "atap gedung",
	"commonloc.taman": "taman di halaman kiri",
	"commonloc.ruang_tamu": "taman nongkrong di halaman kiri",
	"commonloc.gym": "pojok gym di halaman kiri",
	"commonloc.mushola": "mushola di halaman kiri",
	"commonloc.lift": "lift di tengah gedung utama",
	"commonloc.rooftop": "atap gedung",
	"err.need_floors": "Gedung belum cukup tinggi untuk fasilitas ini.",
	"err.max_level": "Sudah level maksimal.",
	"err.nothing_to_do": "Tidak ada yang perlu dikerjakan.",
	"common.ruang_tamu": "Ruang tamu",
	"common.gym": "Pojok gym",
	"common.mushola": "Mushola",
	"common.lift": "Lift",
	"common.rooftop": "Rooftop",
	"commondesc.ruang_tamu": "Tempat nongkrong bersama: penghuni yang ramah dapat bonus dan hubungan antarpenghuni lebih mudah akrab.",
	"commondesc.gym": "Barbel dan treadmill di teras depan. Anak kost jadi rajin olahraga.",
	"commondesc.mushola": "Tempat ibadah kecil di pojok parkiran. Penghuni religius sangat senang dan reputasi kost naik di mata orang tua.",
	"commondesc.lift": "Penghuni lantai atas tidak capek naik tangga dan harga sewa semua kamar naik. Baru berguna bila gedung minimal 2 lantai.",
	"commondesc.rooftop": "Atap gedung jadi tempat jemuran, taman, dan nongkrong sore. Butuh gedung minimal 2 lantai.",
	"commondesc.dapur_bersama": "Yang masak di kamar jadi berkurang listrik dan berantakannya. Penghuni hemat suka.",
	"commondesc.mesin_cuci": "Penghuni pekerja sangat terbantu. Menambah listrik dan air.",
	"commondesc.cctv": "Kejadian keamanan lebih jarang, dan penghuni (terutama yang pulang malam) merasa aman.",
	"commondesc.wifi_cepat": "Mahasiswa dan pekerja online senang, calon penghuni sedikit lebih banyak. Biaya bulanan tinggi.",
	"commondesc.parkir": "Anak kost bermotor, terutama ojol, jauh lebih betah.",
	"commondesc.jemuran": "Menjemur lebih mudah, apalagi di musim hujan.",
	"commondesc.taman": "Kost tampak asri. Menaikkan daya tarik dan reputasi.",
	"role.kebersihan": "Petugas kebersihan",
	"role.tukang": "Tukang serbaguna",
	"role.satpam": "Satpam",
	"role.pengelola": "Pengelola",
	"roledesc.kebersihan": "Membersihkan semua kamar tiap hari. Menggantikan jasa kebersihan bulanan.",
	"roledesc.tukang": "Menjaga kondisi kamar naik pelan-pelan dan memangkas biaya perbaikan.",
	"roledesc.satpam": "Kejadian keamanan dan penghuni kabur berkurang, penghuni merasa aman.",
	"roledesc.pengelola": "Mengingatkan tagihan: telat bayar berkurang. Penghuni merasa dilayani.",
	"toko.intro": "Tingkatkan kamar dan bangun fasilitas bersama. Fasilitas menaikkan kepuasan, harga sewa wajar, dan daya tarik kost, tapi menambah listrik, air, dan biaya perawatan.",
	"toko.tab_rooms": "Kamar",
	"toko.tab_common": "Bersama",
	"toko.pick_room": "Pilih kamar",
	"toko.facilities": "Fasilitas kamar",
	"toko.none": "Belum ada fasilitas.",
	"toko.buy": "Beli ({cost|rp})",
	"toko.build": "Bangun ({cost|rp})",
	"toko.built": "Sudah ada",
	"toko.days": "{n} hari pengerjaan",
	"toko.upkeep": "Perawatan {cost|rp}/bulan",
	"toko.renovating": "Sedang direnovasi: {what|t}, selesai {n} hari lagi.",
	"toko.auto_rent": "Harga sewa ikut naik otomatis setelah upgrade",
	"toko.auto_rent_hint": "Harga pasang kamar naik sebanding peningkatan kualitas. Penghuni lama diberi pemberitahuan 30 hari; yang anggarannya tidak cukup tidak dinaikkan.",
	"toko.gain": "≈ +{gain|rp}/bln · balik modal ±{n} bln",
	"toko.gain_none": "Tidak menaikkan harga, tetapi menambah kenyamanan.",
	"toko.gain_manual": "Harga otomatis mati: naikkan harga sendiri agar balik modal.",
	"toko.common_gain": "Harga wajar semua kamar naik ≈ {pct}%. Harga pasang ikut naik otomatis.",
	"toast.reprice_one": "{room}: harga naik jadi {to|rp}",
	"toast.reprice_n": "Harga {n} kamar naik mengikuti upgrade",
	"invest.capex": "Modal upgrade kost",
	"invest.capex_hint": "{value|rp} dihitung sebagai aset (75% dari modal yang ditanam).",
	"invest.payback": "Balik modal seluruh upgrade ±{n} bulan dari laba bersih saat ini.",
	"invest.payback_none": "Laba bersih bulanan belum positif, jadi balik modal belum bisa diperkirakan.",
	"toko.occupied_warn": "Kamar berpenghuni: pengerjaan lebih dari 1 hari mengganggu penghuni.",
	"staffeffect.clean": "+{n} poin kebersihan tiap kamar tiap hari",
	"staffeffect.repair_cost": "Biaya perbaikan kamar turun {pct}%",
	"staffeffect.condition": "+{n} poin kondisi kamar tiap hari (di bawah 85)",
	"staffeffect.builder": "+1 proyek bangun bisa berjalan bersamaan",
	"staffeffect.sat": "+{n} poin kepuasan penghuni",
	"staffeffect.runaway": "Penghuni penunggak {pct}% lebih jarang kabur",
	"staffeffect.late": "Keterlambatan bayar {pct}% lebih singkat",
	"staff.intro": "Karyawan memangkas pekerjaan rutin dan memengaruhi simulasi, tapi digaji tiap bulan. Gaji yang kurang sepadan membuat mereka berhenti.",
	"staff.hired": "Karyawan kost",
	"staff.none": "Belum ada karyawan.",
	"staff.candidates": "Calon karyawan",
	"staff.no_candidates": "Tidak ada calon untuk posisi yang kosong; tunggu awal bulan depan.",
	"staff.wage": "Gaji {wage|rp}/bln",
	"staff.skill": "Kecakapan {n}",
	"staff.loyalty": "Kesetiaan",
	"staff.since": "sejak hari ke-{n}",
	"staff.hire": "Rekrut",
	"staff.fire": "Berhentikan",
	"staff.raise": "Naikkan gaji 10%",
	"staff.payroll": "Total gaji: {n|rp}/bulan",
	"staff.fire_confirm": "Yakin memberhentikan {name}?",
	"util.title": "Listrik dan air bulan lalu",
	"util.room": "Kamar",
	"util.kwh": "Listrik",
	"util.water": "Air",
	"util.tarif": "Tarif: listrik {kwh|rp}/kWh, air {m3|rp}/m³.",
	"util.top": "Paling boros: {name} ({room}).",
	"util.none": "Belum ada data pemakaian; muncul setelah bulan pertama.",
	"util.hint": "AC dan pemanas air paling boros listrik; LED dan keran hemat memangkas pemakaian.",
	"world.parking_built": "PARKIR KOST",
	"world.parking_built_hint": "Parkir milik kost",
	"world.parking_build": "Bangun parkir ({cost|rp})",
	"world.parking_has": "Parkir sudah dibangun dan dirawat.",
	"room.renovating": "Sedang renovasi",
	"room.facilities": "Fasilitas",
	"tip.no_staff": "Kas sudah longgar. Pertimbangkan merekrut karyawan (Juragan → Karyawan) supaya kost lebih terurus.",
	"reason.pindah_saingan": "pindah ke kost saingan",
	"msg.economy.boom": "Ekonomi kawasan lagi bagus: banyak pendatang baru, harga sewa merangkak naik, dan orang lebih royal. Peluang untuk ngisi kamar dan menaikkan harga.",
	"msg.economy.resesi": "Ekonomi lagi seret: PHK di mana-mana, orang menahan belanja, dan penghuni lebih sering telat bayar. Calon penghuni berkurang dan harga sewa tertekan.",
	"msg.economy.normal": "Ekonomi kawasan kembali normal. Harga sewa dan minat mencari kost mulai stabil.",
	"msg.rival_promo": "{rival} lagi pasang promo diskon sewa. Calon penghuni bisa lari ke sana kalau harga kost kamu kurang bersaing.",
	"msg.poached": "{name}: {bu}, maaf, saya pindah ke {rival}. Fasilitasnya lebih sepadan dengan yang saya rasakan di sini.",
	"msg.loan_paid": "Pinjaman ({kind|t}) lunas. Skor kredit naik.",
	"msg.loan_missed": "Cicilan pinjaman ({kind|t}) {due|rp} tidak terbayar karena kas kurang. Kena denda dan skor kredit turun.",
	"msg.pinjol_teror": "Penagih pinjol datang ke depan kost, teriak-teriak dan nempel stiker di pagar. Penghuni resah dan tetangga mulai ngomongin.",
	"msg.loan_default": "Pinjaman ({kind|t}) macet 3 bulan berturut-turut. Utang membengkak, skor kredit hancur, dan kabar buruknya menyebar ke penghuni.",
	"err.bad_loan": "Jenis pinjaman tidak dikenal.",
	"err.bad_term": "Tenor itu tidak tersedia.",
	"err.bad_amount": "Jumlah tidak valid (kelipatan Rp500.000).",
	"err.loan_denied": "Belum memenuhi syarat pinjaman ini.",
	"err.over_limit": "Melebihi batas pinjaman.",
	"err.no_loan": "Pinjaman tidak ditemukan.",
	"err.bad_lot": "Lahan itu tidak dikenal.",
	"err.need_north": "Buka Kawasan Utara terlebih dahulu untuk membeli kavling ini.",
	"err.moment_claimed": "Momen kota hari ini sudah diambil.",
	"err.no_diamonds": "Berlian tidak mencukupi.",
	"err.no_projects": "Belum ada proyek tukang yang sedang berjalan.",
	"err.no_vacant_room": "Belum ada kamar kosong yang tersedia.",
	"err.bad_item": "Item Toko Berlian tidak dikenal.",
	"err.diamond_only": "Item eksklusif ini hanya dapat dibuka di Toko Berlian (💎).",
	"err.preset_locked": "Buka Slot Preset Tema di Toko Berlian (💎) terlebih dahulu.",
	"err.no_preset": "Slot preset ini masih kosong.",
	"err.anti_sial_max": "Perlindungan Anti-Sial sudah maksimal (hingga 90 hari ke depan).",
	"err.lot_owned": "Lahan itu sudah kamu miliki.",
	"err.not_owned": "Lahan itu bukan milikmu.",
	"err.bad_building": "Jenis bangunan tidak dikenal.",
	"err.already_built": "Lahan itu sudah ada bangunannya.",
	"err.need_rep": "Reputasi kost belum cukup.",
	"err.need_manager": "Butuh pengelola (karyawan) untuk mengurus cabang.",
	"loan.bank": "KUR bank",
	"loan.koperasi": "Koperasi simpan pinjam",
	"loan.pinjol": "Pinjol (cepat cair)",
	"loandesc.bank": "Bunga rendah, tenor panjang, batas besar. Butuh skor kredit dan reputasi yang baik; biaya admin 1%.",
	"loandesc.koperasi": "Syarat lebih mudah, bunga menengah. Batas kecil sampai sedang.",
	"loandesc.pinjol": "Cair seketika tanpa syarat, tapi bunga 25% sebulan. Telat sekali saja, penagih datang ke kost.",
	"loan.need_credit": "Skor kredit belum cukup",
	"loan.need_rep": "Reputasi belum cukup",
	"loan.limit_used": "Batas pinjaman sudah terpakai",
	"loan.title": "Pinjaman",
	"loan.credit": "Skor kredit",
	"loan.debt": "Total utang",
	"loan.none": "Tidak ada pinjaman berjalan.",
	"loan.intro": "Pinjaman bisa menopang renovasi dan investasi, tapi cicilan ditagih tiap awal bulan dari kas. Kas kurang = denda, skor kredit turun, dan pinjaman bisa macet.",
	"loan.limit": "Batas tersedia: {n|rp}",
	"loan.amount": "Jumlah",
	"loan.term": "Tenor",
	"loan.term_n": "{n} bulan",
	"loan.take": "Ajukan",
	"loan.rate": "Bunga {pct}% /bulan",
	"loan.installment": "Cicilan {n|rp}/bln",
	"loan.remaining": "Sisa {n|rp}",
	"loan.left": "{n} bulan lagi",
	"loan.missed": "Terlewat {n}×",
	"loan.repay_all": "Lunasi",
	"loan.repay_part": "Bayar {n|rp}",
	"loan.offers": "Ajukan pinjaman",
	"loan.est": "Cicilan ≈ {n|rp}/bln",
	"invest.title": "Investasi",
	"invest.tab_assets": "Aset",
	"invest.tab_market": "Pasar",
	"invest.tab_rank": "Saingan Sekitar",
	"invest.networth": "Kekayaan bersih",
	"invest.cash": "Kas",
	"invest.assets": "Nilai aset",
	"invest.debt": "Utang",
	"invest.intro": "Beli lahan di peta, lalu bangun kontrakan (pemasukan pasif) atau cabang kost (butuh reputasi 60 dan pengelola). Harga lahan dan pemasukan mengikuti kondisi pasar.",
	"invest.price": "Harga sekarang",
	"invest.owned": "Milikmu",
	"invest.buy": "Beli ({n|rp})",
	"invest.sell": "Jual (nilai {n|rp}, potong 3%)",
	"invest.build": "Bangun {kind|t} ({n|rp})",
	"invest.empty": "Lahan kosong",
	"invest.income": "Laba bersih bulan lalu: {n|rp}",
	"invest.est": "Perkiraan laba bersih: {n|rp}/bln",
	"invest.paid": "Dibeli seharga {n|rp}",
	"invest.gain": "Selisih nilai: {n|rp}",
	"building.kontrakan": "Kontrakan",
	"building.cabang": "Kost cabang",
	"buildingdesc.kontrakan": "Beberapa unit kontrakan yang disewakan. Pemasukan pasif, ikut naik-turun dengan pasar.",
	"buildingdesc.cabang": "Cabang kost yang dikelola pengelolamu. Pemasukannya mengikuti daya tarik kost dan pasar; tanpa pengelola, hasilnya jatuh.",
	"market.title": "Kondisi pasar",
	"market.regime": "Rezim ekonomi",
	"market.rent_index": "Harga sewa pasar: ×{n}",
	"market.demand_index": "Minat mencari kost: ×{n}",
	"market.avg_rent": "Sewa kamar standar sekarang: {n|rp}",
	"market.competition": "Pengaruh persaingan ke calon penghuni: ×{n}",
	"market.history": "Riwayat harga sewa pasar",
	"market.no_history": "Riwayat muncul setelah bulan pertama.",
	"regime.normal": "Normal",
	"regime.boom": "Boom",
	"regime.resesi": "Resesi",
	"regimedesc.normal": "Pasar stabil.",
	"regimedesc.boom": "Calon penghuni melimpah dan harga merangkak naik.",
	"regimedesc.resesi": "Calon berkurang, penghuni lebih sering telat bayar, harga tertekan.",
	"rank.title": "Saingan kost di sekitar",
	"rank.you": "Kamu",
	"rank.score": "Daya tarik",
	"rank.rep": "Reputasi",
	"rank.quality": "Kualitas",
	"rank.rent": "Sewa rata-rata",
	"rank.occ": "Hunian",
	"rank.hint": "Daya tarik = reputasi, kualitas kamar dan fasilitas, serta kewajaran harga. Kost yang lebih menarik dari rata-rata mendapat lebih banyak calon penghuni, dan bisa membajak penghuni yang tidak puas.",
	"juragan.networth": "Kekayaan bersih",
	"world.owned": "MILIK KAMU",
	"world.owned_empty": "LAHAN KOSONG",
	"world.lot_value": "Nilai sekarang",
	"err.need_level": "Level kost belum cukup untuk membuka fitur ini.",
	"err.bad_decor": "Hiasan itu tidak dikenal.",
	"err.maxed": "Sudah level tertinggi.",
	"err.no_warung": "Warung belum dibangun.",
	"err.bad_mission": "Misi tidak dikenal.",
	"err.already_claimed": "Hadiah misi ini sudah diambil.",
	"err.mission_open": "Misi ini belum tercapai.",
	"gate.hias": "Hias kost",
	"gate.warung": "Warung",
	"gate.investasi": "Investasi lahan",
	"gate.cabang": "Kost cabang",
	"gate.none": "Terus kembangkan kost-mu!",
	"msg.level_up": "Naik ke Level {level}! Kost-mu makin dikenal.",
	"msg.level_up_unlock": "Naik ke Level {level}! Terbuka: {feature|t}.",
	"msg.mission_done": "Misi tercapai: {mission|t}. Buka Misi untuk mengambil hadiahnya.",
	"sat.warung": "Warung kost",
	"sat.decor": "Hiasan kost",
	"level.title": "Level {n}",
	"level.xp": "{into} / {need} XP",
	"level.max": "Level tertinggi",
	"level.locked": "Terbuka di Level {n}",
	"level.intro": "XP didapat dari mengelola kost dengan baik: terisi penuh, untung, menerima penghuni, membangun, dan menyelesaikan misi. Level membuka fitur baru.",
	"mission.title": "Misi",
	"mission.intro": "Selesaikan tujuan ini untuk hadiah uang dan XP.",
	"mission.reward": "Hadiah {cash|rp} + {xp} XP",
	"mission.claim": "Ambil hadiah",
	"mission.claimed": "Sudah diambil",
	"mission.open": "Sedang berjalan",
	"mission.ready": "Siap diambil",
	"mission.progress": "{v} / {g}",
	"mission.isi_kamar": "Penuhi semua kamar",
	"missiondesc.isi_kamar": "Semua kamar terisi penghuni.",
	"mission.pasang_iklan": "Pasang iklan pertama",
	"missiondesc.pasang_iklan": "Pasang satu iklan di tab Pemasaran.",
	"mission.tanya_calon": "Tanyai 3 calon penghuni",
	"missiondesc.tanya_calon": "Gunakan Tanya-tanya pada tiga calon penghuni.",
	"mission.acara_pertama": "Adakan acara bersama",
	"missiondesc.acara_pertama": "Adakan satu acara di tab Penghuni → Acara.",
	"mission.fasilitas_pertama": "Pasang fasilitas pertama",
	"missiondesc.fasilitas_pertama": "Beli satu peningkatan kamar atau fasilitas bersama di Toko.",
	"mission.hias_pertama": "Hias kost",
	"missiondesc.hias_pertama": "Beli satu hiasan, atau ganti cat dan papan nama.",
	"mission.rekrut_karyawan": "Rekrut karyawan pertama",
	"missiondesc.rekrut_karyawan": "Rekrut satu karyawan di Juragan → Karyawan.",
	"mission.tiga_untung": "Untung 3 bulan berturut-turut",
	"missiondesc.tiga_untung": "Laba bersih positif tiga bulan beruntun.",
	"mission.rep_60": "Reputasi 60",
	"missiondesc.rep_60": "Naikkan reputasi kost sampai 60.",
	"mission.puas_80": "Penghuni betah",
	"missiondesc.puas_80": "Rata-rata kepuasan penghuni mencapai 80.",
	"missiondesc.bangun_warung": "Bangun warung kost (butuh Level 3).",
	"mission.kas_30jt": "Kas Rp30 juta",
	"missiondesc.kas_30jt": "Kumpulkan kas sampai Rp30.000.000.",
	"mission.setahun": "Bertahan setahun",
	"missiondesc.setahun": "Kelola kost selama 365 hari.",
	"mission.lahan_pertama": "Beli lahan pertama",
	"missiondesc.lahan_pertama": "Beli satu lahan di peta (butuh Level 5).",
	"mission.peringkat_1": "Kost nomor satu",
	"missiondesc.peringkat_1": "Capai peringkat 1 di kawasan.",
	"mission.rep_80": "Reputasi 80",
	"missiondesc.rep_80": "Naikkan reputasi kost sampai 80.",
	"mission.kekayaan_100jt": "Kekayaan Rp100 juta",
	"missiondesc.kekayaan_100jt": "Kekayaan bersih mencapai Rp100.000.000.",
	"warung.title": "Warung kost",
	"warung.intro": "Warung kecil di depan kost: penghuni belanja di sini, kamu untung, dan mereka makin betah. Penghuni yang lagi bokek biasanya ngutang dulu.",
	"warung.none": "Belum ada warung.",
	"warung.build": "Bangun warung ({cost|rp})",
	"warung.upgrade": "Tingkatkan ({cost|rp})",
	"warung.maxed": "Sudah level tertinggi",
	"warung.level": "Level warung: {n}",
	"warung.profit": "Laba bersih bulan lalu: {n|rp}",
	"warung.forecast": "Perkiraan laba bersih: {n|rp}/bulan",
	"warung.sat": "Kepuasan penghuni +{n}",
	"warungl.1": "Warung kecil",
	"warungl.2": "Warung + laundry dan galon",
	"warungl.3": "Warung + katering anak kost",
	"warungld.1": "Gorengan, mi instan, kopi sachet, dan kebutuhan harian.",
	"warungld.2": "Tambah layanan laundry kiloan dan isi ulang galon: pemasukan naik.",
	"warungld.3": "Katering harian untuk anak kost: pemasukan dan kepuasan paling tinggi.",
	"decor.title": "Hias kost",
	"decor.intro": "Hiasan membuat kost lebih menarik, dan sebagian memberi manfaat tambahan. Ganti cat dan papan nama kapan saja.",
	"decor.facade": "Warna cat kost",
	"decor.sign": "Gaya papan nama",
	"decor.owned": "Terpasang",
	"decor.buy": "Beli ({cost|rp})",
	"decor.change": "Pilih ({cost|rp})",
	"decor.current": "Dipakai",
	"decoritem.poster_aturan": "Poster peraturan",
	"decoritem.pot_tanaman": "Pot tanaman",
	"decoritem.lampu_taman": "Lampu taman",
	"decoritem.mural": "Mural dinding",
	"decoritem.air_mancur_sultan": "Air Mancur Halaman Sultan",
	"decoritem.patung_juragan": "Patung Maskot Juragan Emas",
	"decoritem.kucing_oren": "Kucing Oren Juragan",
	"decoritem.kolam_koi": "Kolam Ikan Koi Hidup",
	"decoritem.vespa_klasik": "Vespa Klasik Juragan",
	"decoritem.mobil_sport": "Mobil Sport Juragan",
	"decoritem.rooftop_taman": "Taman Gantung Rooftop",
	"decoritem.helipad_sultan": "Helipad Mini Sultan",
	"decoritem.lampu_gantung": "Lampu Gantung String Lights",
	"decordesc.poster_aturan": "Penghuni lebih patuh (kepatuhan +5) dan pelanggaran berkurang.",
	"decordesc.pot_tanaman": "Kost tampak asri, penghuni sedikit lebih betah.",
	"decordesc.lampu_taman": "Terang di malam hari: lebih aman dan lebih menarik.",
	"decordesc.mural": "Dinding berseni, daya tarik kost naik cukup besar.",
	"decordesc.air_mancur_sultan": "Eksklusif 💎 · Air mancur mewah di halaman kost (+4,5 daya tarik, +1,4 kepuasan, +7% calon).",
	"decordesc.patung_juragan": "Eksklusif 💎 · Monumen emas maskot juragan (+5,5 daya tarik, +1,5 kepuasan, +10% calon).",
	"decordesc.kucing_oren": "Eksklusif 💎 · Kucing oren lucu yang mondar-mandir di halaman kost (+4 daya tarik, +1,5 kepuasan).",
	"decordesc.kolam_koi": "Eksklusif 💎 · Kolam koi beranimasi di pekarangan kost (+4,5 daya tarik, +1,6 kepuasan).",
	"decordesc.vespa_klasik": "Eksklusif 💎 · Vespa klasik ikonik terparkir di depan gerbang kost (+3,5 daya tarik, +5% calon).",
	"decordesc.mobil_sport": "Eksklusif 💎 · Mobil sport merah mewah terparkir gagah di depan kost (+6 daya tarik, +10% calon).",
	"decordesc.rooftop_taman": "Eksklusif 💎 · Taman gantung tropis asri di puncak gedung kost (+5 daya tarik, +1,8 kepuasan).",
	"decordesc.helipad_sultan": "Eksklusif 💎 · Helipad mini berikon H di atap kost sultan (+7 daya tarik, +12% calon).",
	"decordesc.lampu_gantung": "Eksklusif 💎 · Deretan lampu gantung hangat yang menyala indah saat malam (+3,5 daya tarik, lebih aman).",
	"facade.mint": "Hijau mint",
	"facade.krem": "Krem",
	"facade.biru": "Biru langit",
	"facade.bata": "Bata",
	"facade.kuning": "Kuning",
	"facade.sage": "Hijau sage estetik",
	"facade.monokrom": "Abu semen modern",
	"facade.terracotta": "Terakota hangat",
	"facade.lavender": "Lavender pastel",
	"facade.garis_biru": "Garis biru modern",
	"facade.bata_ekspos": "Bata ekspos",
	"facade.kayu_hangat": "Papan kayu hangat",
	"facade.marmer": "Marmer Mewah",
	"facade.cyber": "Cyber Midnight",
	"facade.sultan": "Emas Sultan",
	"tier.sederhana": "Sederhana",
	"tier.nyaman": "Nyaman",
	"tier.premium": "Premium",
	"tier.title": "Tingkat bangunan",
	"tier.now": "Sekarang: {tier}",
	"tier.desc": "Naik tingkat membuat tampilan kost lebih bagus dan menambah daya tarik, minat calon, dan kepuasan penghuni.",
	"tier.upgrade": "Naikkan ke {tier} ({cost|rp})",
	"tier.maxed": "Tingkat tertinggi tercapai",
	"tier.need": "Butuh Level {n}",
	"err.max_tier": "Bangunan sudah di tingkat tertinggi.",
	"journal.reprice": "Harga {room} naik otomatis dari {from|rp} jadi {to|rp} setelah upgrade.",
	"journal.reprice_all": "Harga {n} kamar naik sekitar {pct}% mengikuti peningkatan kualitas kost.",
	"journal.upgrade_building": "Bangunan kost naik tingkat menjadi {tier|t}.",
	"theme.title": "Tema kamar",
	"theme.hint": "Wallpaper dan sprei. Penghuni yang sifatnya cocok lebih puas ({cost|rp} per kamar).",
	"theme.polos": "Polos",
	"theme.hangat": "Hangat",
	"theme.laut": "Laut",
	"theme.hijau": "Hijau",
	"theme.ungu": "Ungu",
	"theme.japandi": "Japandi Estetik",
	"theme.suite_hotel": "Suite Hotel VIP",
	"theme.gaming_rgb": "Gaming Room RGB",
	"theme.villa_bali": "Villa Bali Tropis",
	"theme.loft_industrial": "Loft Industrial",
	"sign.klasik": "Klasik",
	"sign.modern": "Modern",
	"sign.kayu": "Kayu ukir",
	"sign.neon": "Neon gemerlap",
	"sign.akrilik": "Akrilik bening",
	"sign.emas_elite": "Plat kuningan emas",
	"sign.neon_sultan": "Neon Sultan",
	"sign.marmer_emas": "Marmer Emas",
	"decor.rename_title": "Papan Nama Kosan",
	"decor.rename_desc": "Sesuaikan nama kosan yang terpampang di plang atas bangunan dan papan peringkat.",
	"decor.rename_btn": "Pasang Plang Baru",
	"decor.rename_cost": "Biaya pembuatan plang: {cost}",
	"decor.preview": "Pratinjau Plang Atap",
	"hud.level": "Level {n}: {into}/{need} XP",
	"mission.bangun_warung": "Buka warung",
	"tab.medali": "Medali",
	"tab.cerita": "Cerita",
	"tab.catatan": "Catatan",
	"tier.perunggu": "Perunggu",
	"tier.perak": "Perak",
	"tier.emas": "Emas",
	"tier.legenda": "Legenda",
	"ach.juragan_jogja": "Juragan Jogja",
	"achdesc.juragan_jogja": "Buka kost cabang di Yogyakarta.",
	"ach.raja_angkringan": "Raja Angkringan",
	"achdesc.raja_angkringan": "Bangun angkringan di kavling Yogyakarta.",
	"ach.juragan_kampus": "Juragan Kampus",
	"achdesc.juragan_kampus": "Punya kost cabang dan minimal 4 usaha di sekitar kampus Yogyakarta.",
	"ach.warga_aktif": "Warga Aktif",
	"achdesc.warga_aktif": "Capai reputasi lingkungan 20 lewat momen kota dan festival kampung.",
	"ach.tokoh_kampung": "Tokoh Kampung",
	"achdesc.tokoh_kampung": "Capai reputasi lingkungan 60: warga RT menganggapmu panutan.",
	"ach.pemburu_momen": "Pemburu Momen",
	"achdesc.pemburu_momen": "Ambil 15 momen kota di peta.",
	"ach.summary": "Medali terbuka: {done} / {total}",
	"ach.intro": "Prestasi seumur hidup mengelola kost. Tiap medali memberi bonus XP; medali Legenda adalah target jangka panjang setelah Juragan Legenda.",
	"ach.xp": "+{xp} XP",
	"ach.locked": "Terkunci",
	"ach.penuh_pertama": "Rumah Penuh",
	"achdesc.penuh_pertama": "Semua kamar terisi penghuni pada saat bersamaan.",
	"ach.tuan_rumah_hangat": "Tuan Rumah Hangat",
	"achdesc.tuan_rumah_hangat": "Adakan 5 kali acara bersama anak kost.",
	"ach.bebas_utang": "Bebas Utang",
	"achdesc.bebas_utang": "Lunasi pinjaman dengan skor kredit minimal 60.",
	"ach.juragan_ramah": "Juragan Idaman",
	"achdesc.juragan_ramah": "Punya minimal 4 penghuni dengan rata-rata kepuasan 85.",
	"ach.bebas_tunggakan": "Tertib Bayar",
	"achdesc.bebas_tunggakan": "Catat 15 pembayaran tepat waktu tanpa ada tagihan telat.",
	"ach.lulus_bareng": "Lepas dengan Senyum",
	"achdesc.lulus_bareng": "Tiga penghuni pindah karena lulus atau menikah.",
	"ach.serba_lengkap": "Kost Serba Ada",
	"achdesc.serba_lengkap": "Bangun minimal 4 fasilitas bersama di kost.",
	"ach.tim_solid": "Tim Lengkap",
	"achdesc.tim_solid": "Pekerjakan keempat peran karyawan sekaligus.",
	"ach.warung_laris": "Warung Laris",
	"achdesc.warung_laris": "Tingkatkan warung kost sampai Level 3.",
	"ach.tahan_badai": "Tahan Badai",
	"achdesc.tahan_badai": "Catat laba bulanan positif di tengah masa resesi.",
	"ach.raja_gang": "Juragan Besar",
	"achdesc.raja_gang": "Miliki minimal 3 lahan dengan salah satunya kost cabang.",
	"ach.tanpa_kabur": "Tahun Tanpa Drama",
	"achdesc.tanpa_kabur": "Bertahan setahun dengan reputasi ≥ 70 tanpa ada yang kabur atau diusir.",
	"ach.penulis_cerita": "Penjaga Kisah",
	"achdesc.penulis_cerita": "Selesaikan 2 alur cerita jangka panjang.",
	"ach.legenda_kost": "Legenda Anak Kost",
	"achdesc.legenda_kost": "Capai Level 10, kekayaan bersih Rp150 juta, dan reputasi 85.",
	"ach.miliarder": "Miliarder Kost",
	"achdesc.miliarder": "Kekayaan bersih mencapai Rp1 miliar.",
	"ach.taipan": "Taipan Properti",
	"achdesc.taipan": "Kekayaan bersih mencapai Rp5 miliar.",
	"ach.lima_tahun": "Lima Tahun Setia",
	"achdesc.lima_tahun": "Kelola kost selama 5 tahun dengan reputasi minimal 80.",
	"ach.cabang_tiga": "Raja Cabang",
	"achdesc.cabang_tiga": "Miliki 3 kost cabang sekaligus.",
	"ach.gedung_penuh": "Gedung Penuh Sesak",
	"achdesc.gedung_penuh": "Isi seluruh 20 kamar dengan penghuni sekaligus.",
	"ach.kost_sempurna": "Kost Sempurna",
	"achdesc.kost_sempurna": "Minimal 10 kamar, 8 penghuni, kepuasan rata-rata 90, dan reputasi 90.",
	"ach.mandiri_kaya": "Kaya Tanpa Utang",
	"achdesc.mandiri_kaya": "Kekayaan Rp500 juta, bebas utang, skor kredit minimal 80.",
	"story.summary": "Kisah tuntas: {done} / {total}",
	"story.intro": "Kisah berseri yang berkembang lewat keputusanmu selama mengelola kost.",
	"story.ending_label": "Akhir kisah",
	"story.status.belum": "Belum dimulai",
	"story.status.berjalan": "Bab {n}/{total}",
	"story.status.selesai": "Selesai",
	"story.status.terputus": "Terputus",
	"story.skripsi_larut": "Lampu Kamar Tengah Malam",
	"storydesc.skripsi_larut": "Perjuangan seorang mahasiswa mengejar skripsi hingga hari sidang.",
	"storyend.skripsi_larut.syukuran": "Syukuran hangat bersama seluruh penghuni kost.",
	"storyend.skripsi_larut.hangat": "Lulus dengan kenangan manis dan persahabatan erat.",
	"storyend.skripsi_larut.formal": "Lulus tertib dan resmi berpamitan.",
	"storyend.skripsi_larut.lewat": "Perjuangan akhir skripsinya terlewati tanpa banyak pendampingan.",
	"story.penggusuran_gang": "Proyek di Ujung Gang",
	"storydesc.penggusuran_gang": "Pembangunan ruko di dekat gang menguji ketenangan warga dan kost.",
	"storyend.penggusuran_gang.bangkit": "Gang makin rapi, terang, dan ramai pendatang baru.",
	"storyend.penggusuran_gang.mandiri": "Saluran dan akses kost aman tanpa biaya berlebih.",
	"storyend.penggusuran_gang.tenang": "Proyek berlalu dan suasana gang kembali tenang.",
	"storyend.penggusuran_gang.lewat": "Warga berhadapan dengan debu proyek tanpa banyak peran dari kost.",
	"story.liputan_media": "Sorotan Media Kota",
	"storydesc.liputan_media": "Wartawan lokal tertarik meliput keseharian hangat di kostmu.",
	"storyend.liputan_media.privat": "Kamu menjaga ketenangan dan privasi anak kost.",
	"storyend.liputan_media.reuni": "Liputan berbuah temu alumni yang mengharukan.",
	"storyend.liputan_media.terkenal": "Nama kost harum dan makin dikenal pencari kamar.",
	"storyend.liputan_media.sederhana": "Liputan berlalu hangat dan kost kembali berjalan tenang.",
	"storyend.liputan_media.lewat": "Kesempatan liputan berhenti di tengah jalan.",
	"story.paguyuban_juragan": "Paguyuban Juragan",
	"storydesc.paguyuban_juragan": "Ajakan para pemilik kost di kawasan untuk saling bekerja sama.",
	"storyend.paguyuban_juragan.mandiri": "Kamu memilih tetap mandiri mengelola kost sesuai prinsip sendiri.",
	"storyend.paguyuban_juragan.ketua": "Dipercaya menjadi koordinator paguyuban juragan kawasan.",
	"storyend.paguyuban_juragan.aktif": "Menjaga silaturahmi sehat sebagai anggota aktif paguyuban.",
	"storyend.paguyuban_juragan.ringan": "Tetap menjaga hubungan secukupnya dengan juragan lain.",
	"storyend.paguyuban_juragan.lewat": "Keterlibatan di paguyuban merenggang di tengah rapat.",
	"journal.summary_title": "Ringkasan perjalanan",
	"journal.total_tenants": "Total penghuni",
	"journal.good_leaves": "Lulus / menikah",
	"journal.bad_leaves": "Pergi tak baik",
	"journal.longest": "Terlama tinggal",
	"journal.months": "bulan",
	"journal.best_month": "Laba bulan terbaik",
	"journal.tab_kronik": "Kronik",
	"journal.tab_alumni": "Alumni",
	"journal.empty": "Belum ada catatan penting.",
	"journal.no_alumni": "Belum ada mantan penghuni.",
	"jkind.penghuni": "Penghuni",
	"jkind.keuangan": "Keuangan",
	"jkind.bangunan": "Bangunan",
	"jkind.cerita": "Kisah",
	"jkind.prestasi": "Prestasi",
	"journal.opened": "{kost} mulai beroperasi.",
	"journal.tenant_left_good": "{name} berpamitan dengan baik ({reason|t}).",
	"journal.tenant_left_bad": "{name} meninggalkan kost ({reason|t}).",
	"journal.buy_lot": "Membeli lahan investasi: {lot}.",
	"journal.city_moment": "Momen kota: {title}.",
	"journal.redeem_diamond": "Menukar {cost} Berlian untuk {item}.",
	"journal.build_on_lot": "Membangun {kind|t} di {lot}.",
	"journal.build_warung": "Membuka warung kost untuk kebutuhan penghuni.",
	"journal.upgrade_warung": "Meningkatkan warung kost ke Level {level}.",
	"journal.story_start": "Kisah dimulai: {story|t}.",
	"journal.story_end": "Kisah selesai ({story|t}): {ending|t}",
	"journal.achievement": "Meraih medali: {name|t}.",
	"juragan.style_title": "Gaya mengelola kost",
	"juragan.style_warmth": "Kehangatan",
	"juragan.style_discipline": "Ketegasan",
	"juragan.style_business": "Naluri bisnis",
	"style.perintis": "Juragan Perintis",
	"styledesc.perintis": "Masih menimbang keseimbangan antara aturan, kehangatan, dan laba.",
	"style.pelindung_anak_kost": "Pelindung Anak Kost",
	"styledesc.pelindung_anak_kost": "Kost terasa seperti rumah kedua; penghuni betah dan akrab.",
	"style.juragan_tegas": "Juragan Tegas",
	"styledesc.juragan_tegas": "Tertib aturan adalah kunci; kost rapi dan terkendali.",
	"style.pebisnis_ulung": "Pebisnis Ulung",
	"styledesc.pebisnis_ulung": "Jeli membaca peluang warung, lahan, dan pertumbuhan aset.",
	"style.juragan_rakyat": "Juragan Merakyat",
	"styledesc.juragan_rakyat": "Harga bersahabat dengan hunian ramai sepanjang bulan.",
	"msg.achievement_unlocked": "Medali baru terbuka: {name|t} (+{xp} XP).",
	"msg.story_done": "Kisah tuntas: {story|t}. Lihat ringkasannya di Misi → Cerita.",
	"hud.mute": "Matikan suara",
	"hud.unmute": "Nyalakan suara",
	"guide.title": "Panduan awal juragan",
	"guide.intro": "Lima langkah pertama untuk memulai kost yang sehat:",
	"guide.done": "Semua langkah dasar selesai! Terus kembangkan kostmu.",
	"guide.step.1": "Periksa kamar: bersihkan atau atur harga sewa di tab Kost.",
	"guide.step.2": "Saring atau terima calon penghuni pertama di tab Calon.",
	"guide.step.3": "Pasang satu iklan di tab Calon → Pemasaran.",
	"guide.step.4": "Atur peraturan kost di Juragan → Aturan.",
	"guide.step.5": "Ambil hadiah misi pertama di tombol Misi.",
	"toast.cleaned": "Kamar bersih mengilap!",
	"toast.repaired": "Perbaikan kamar selesai!",
	"toast.built": "Fasilitas berhasil dipasang!",
	"toast.room_added": "Tukang mulai membangun kamar baru.",
	"toast.floor_added": "Tukang mulai membangun lantai baru.",
	"toast.north_unlocked": "Kawasan baru resmi dibuka!",
	"toast.supply_refilled": "Stok operasional diisi ulang!",
	"toast.staff_trained": "Kecakapan karyawan meningkat!",
	"toast.thr_paid": "THR karyawan berhasil dibagikan!",
	"fin.chart_title": "Tren laba bersih bulanan",
	"market.chart_title": "Tren indeks sewa pasar",
	"gate.ekspansi": "Bangun kamar",
	"gate.kawasan": "Buka Kawasan Baru",
	"err.bad_floor": "Lantai itu tidak ditemukan.",
	"err.floor_full": "Lantai ini sudah penuh (maksimal 5 kamar).",
	"err.max_floors": "Jumlah lantai sudah mencapai batas maksimal (3 lantai).",
	"err.already_unlocked": "Kawasan baru ini sudah terbuka.",
	"err.supply_full": "Stok sudah penuh.",
	"err.train_cooldown": "Karyawan baru saja ikut pelatihan; tunggu 30 hari lagi.",
	"err.thr_not_season": "THR hanya dibagikan saat musim Ramadan atau Lebaran.",
	"err.thr_done": "Semua karyawan sudah menerima THR tahun ini.",
	"toko.tab_expand": "Bangun",
	"expand.locked": "Ekspansi kamar terbuka di Level {level}",
	"expand.locked_hint": "Kelola kost lebih dulu untuk membuka pembangunan kamar baru.",
	"expand.floor_title": "Lantai {floor}",
	"expand.floor_count": "{cur} / {max} kamar",
	"expand.floor_full": "Lantai ini sudah penuh (5 kamar).",
	"expand.room_hint": "Tambah kamar kosong; tukang mengerjakannya 2 hari, lalu kamar siap huni.",
	"expand.add_std": "+ Kamar Standar ({cost|rp})",
	"expand.add_dlx": "+ Kamar KM Dalam ({cost|rp})",
	"expand.new_floor_title": "Upgrade Lantai {floor}",
	"expand.floor_done": "Semua {floor} Lantai Terbuka",
	"expand.floor_desc": "Buka Lantai {floor} beserta 2 kamar awal (1 standar + 1 KM dalam) & 3 slot kamar terkunci. Pengerjaan {days} hari.",
	"expand.add_floor": "Beli & Buka Lantai {floor} ({cost|rp})",
	"expand.builders": "Tukang: {busy} dari {cap} proyek berjalan",
	"expand.builders_free": "Tersedia",
	"expand.builders_working": "Sibuk",
	"expand.builders_hint": "Mempekerjakan karyawan tukang menambah satu proyek yang bisa berjalan bersamaan.",
	"expand.project_room": "Kamar baru di lantai {floor}",
	"expand.project_floor": "Lantai {floor}",
	"expand.project_left": "selesai {left} hari lagi",
	"world.north_open_pill": "KAWASAN BARU • RAMAI",
	"world.north_open_title": "Kawasan Utara (Terbuka)",
	"world.north_open_badge": "Aktif",
	"world.north_locked_badge": "Terkunci",
	"world.north_open_desc": "Akses ke kawasan utara sudah terbuka. Pendatang dan pekerja baru ramai melirik kost di Gang Mawar.",
	"world.north_locked_desc": "Buka akses jalan ke kawasan perkantoran & pusat niaga utara untuk memperluas pasar kostmu.",
	"world.north_perk_1": "Minat calon penghuni naik +18%",
	"world.north_perk_2": "Harga sewa pasar wajar naik +6%",
	"world.north_perk_3": "Omzet warung kost naik +15%",
	"world.north_req_lv": "Level {need} (sekarang Lv {cur})",
	"world.north_req_rep": "Reputasi ≥ {need} (sekarang {cur})",
	"world.north_req_cash": "Biaya proyek {cost|rp}",
	"world.north_unlock_btn": "Buka Kawasan Baru ({cost})",
	"msg.build_room_done": "Tukang selesai: {room} siap dipakai.",
	"msg.build_floor_done": "Tukang selesai membuka Lantai {floor}. Dua kamar awal siap disewakan, dan sisa slot kamar bisa dibeli kapan saja.",
	"err.builders_busy": "Tukang masih mengerjakan proyek lain. Tunggu selesai atau pekerjakan tukang.",
	"msg.north_unlocked": "Kawasan utara kini resmi terhubung dengan Gang Mawar! Minat calon penghuni dan nilai sewa kawasan ikut terdongkrak.",
	"journal.unlock_north": "Membuka akses Kawasan Utara untuk memperluas pasar kost.",
	"journal.add_room": "Membeli & membangun {room} baru di Lantai {floor}.",
	"journal.add_floor": "Membeli & membuka Lantai {floor} beserta 2 kamar awal.",
	"journal.pay_thr": "Membagikan THR Lebaran ke {count} karyawan ({total|rp}).",
	"supply.token": "Token Listrik PLN",
	"supply.galon": "Stok Galon Air",
	"supply.gas": "Gas Elpiji",
	"supplydesc.token": "Mengaliri lampu koridor, pompa air, dan listrik dasar kost.",
	"supplydesc.galon": "Air minum bersama di dispenser agar penghuni selalu nyaman.",
	"supplydesc.gas": "Kebutuhan dapur bersama dan operasional harian kost.",
	"stok.intro": "Pantau stok kebutuhan harian kost. Stok yang habis membuat penghuni tidak betah; stok terjaga memberi nilai tambah.",
	"stok.auto_on": "Pengelola aktif: stok di bawah 15% otomatis diisi ulang jika kas mencukupi.",
	"stok.auto_off": "Tip: Rekrut Pengelola untuk pengisian ulang stok otomatis saat menipis.",
	"stok.days_left": "Perkiraan cukup ± {n} hari",
	"stok.refill": "Isi ulang ({cost|rp})",
	"stok.full": "Stok penuh",
	"stok.refill_all": "Isi semua stok ({cost|rp})",
	"sat.supplies": "Stok & token kost",
	"msg.unhappy.supplies": "{sorry}, air galon atau token listrik kost sering habis nih, {bu}. Tolong dicek ya.",
	"msg.supply_low": "{item|t} hampir habis! Segera isi ulang di menu Stok agar penghuni tetap betah.",
	"tip.low_supply": "{n} kebutuhan pokok (token/galon/gas) hampir habis. Segera isi di menu Stok.",
	"mission.monthly_title": "Misi bulanan",
	"mission.seasonal_title": "Misi musim: {season}",
	"seasonal.moveIns": "Terima {goal} penghuni baru selama musim ini.",
	"seasonal.gatherings": "Adakan {goal} acara bersama penghuni selama musim ini.",
	"seasonal.suppliesRefilled": "Isi ulang stok kebutuhan {goal} kali selama musim ini.",
	"seasonal.roomManaged": "Bersihkan atau perbaiki kamar {goal} kali selama musim ini.",
	"mission.weekly_title": "Misi mingguan",
	"mission.go": "Kerjakan",
	"level.next_unlock": "Level {n} membuka: {feature}.",
	"level.sources_title": "Sumber XP utama",
	"xp.accept_prospect": "Terima penghuni baru",
	"xp.buy_upgrade": "Pasang perabot/fasilitas kamar",
	"xp.build_common": "Bangun fasilitas bersama",
	"xp.add_room": "Bangun kamar baru",
	"xp.add_floor": "Bangun lantai baru",
	"xp.open_branch": "Buka kost cabang",
	"xp.misc": "Juga dari misi, kejadian, dan tutup buku bulanan yang untung.",
	"monthly.profit": "Catat laba bulan ini minimal {goal|rp}.",
	"monthly.avg_sat": "Jaga rata-rata kepuasan penghuni minimal {goal}.",
	"monthly.clean_rooms": "Pertahankan rata-rata kebersihan kamar minimal {goal}.",
	"monthly.care_actions": "Lakukan {goal} aksi perawatan (bersihkan kamar, upgrade, acara, atau isi stok).",
	"monthly.occupancy": "Capai tingkat hunian kamar minimal {goal}%.",
	"staff.thr_title": "THR Lebaran Karyawan",
	"staff.thr_due": "Musim Lebaran",
	"staff.thr_paid": "Sudah dibagikan",
	"staff.thr_desc": "Musim Ramadan/Lebaran tiba! Bagikan THR untuk menjaga semangat dan kesetiaan karyawan.",
	"staff.thr_btn": "Bagikan THR ({cost|rp})",
	"staff.train": "Latih +0,15 ({cost|rp})",
	"staff.train_max": "Kecakapan maksimal",
	"staff.train_cd": "Latih lagi ({days}h)",
	"msg.thr_missed": "{bu}, {name} agak kecewa karena belum menerima THR Lebaran kemarin.",
	"start.city": "Pilih kota kost",
	"city.bandung": "Bandung",
	"city.yogyakarta": "Yogyakarta",
	"city.jakarta": "Jakarta",
	"city.surabaya": "Surabaya",
	"citydesc.bandung": "Seimbang dan bersahabat untuk pemula; campuran mahasiswa & pekerja kantor.",
	"citydesc.yogyakarta": "Kota pelajar: sewa lebih miring tapi calon mahasiswa sangat ramai dan persaingan lebih longgar.",
	"citydesc.jakarta": "Pasar metropolitan: tarif sewa +35% dan penghuni kantoran lebih banyak, tapi saingan lebih ketat.",
	"citydesc.surabaya": "Kota niaga & industri: tarif sewa +10% dengan banyak pekerja pabrik, karyawan, dan perawat.",
	"hud.ambience_on": "Nyalakan suara suasana (siang/malam/hujan)",
	"hud.ambience_off": "Matikan suara suasana",
	"pwa.install": "Pasang Aplikasi (Offline)",
	"pwa.installed": "Terpasang — siap dimainkan offline.",
	"pwa.offline_ready": "Mendukung mode offline (PWA) & simpan lokal di peramban.",
	"online.title": "Online & Peringkat",
	"online.open_btn": "Akun, Cloud & Peringkat",
	"online.tab_lb": "Peringkat",
	"online.tab_cloud": "Cloud Save",
	"online.tab_auth": "Akun",
	"online.mode_cloud": "Mode Online (Supabase + Vercel)",
	"online.mode_local": "Mode Demo Lokal (siap sambung ke Supabase)",
	"online.loading": "Memuat data...",
	"online.go_auth": "Masuk / Daftar di tab Akun",
	"auth.not_logged_in": "Belum masuk",
	"auth.hero_title": "Selamat datang, juragan kos!",
	"auth.hero_subtitle": "Masuk dengan Google atau Email supaya progres aman di Cloud Save dan bisa lanjut di HP lain.",
	"auth.btn_google": "Masuk dengan Google",
	"auth.btn_code": "Login pakai kode / email",
	"auth.btn_guest": "Main sebagai tamu",
	"auth.about_desc": "adalah game simulasi juragan kos-kosan gratis buatan Indonesia. Bangun kos, terima penghuni, hadapi drama & pungli, buka usaha, dan naik peringkat.",
	"auth.about_link": "Tentang Nge Kost",
	"auth.privacy_link": "Kebijakan privasi",
	"auth.browse_lb": "Lihat papan peringkat tanpa masuk",
	"auth.guest_browsing": "Kamu sedang melihat peringkat sebagai pengunjung.",
	"auth.guest_warning_title": "Amankan progresmu",
	"auth.guest_warning_desc": "Akun tamu hanya tersimpan di HP ini. Masuk dengan Google agar progres & peringkatmu bisa dibuka di perangkat lain!",
	"auth.link_google": "Tautkan Akun Google",
	"auth.back": "Kembali",
	"auth.login": "Masuk",
	"auth.register": "Daftar",
	"auth.username": "Nama Juragan",
	"auth.email": "Email",
	"auth.password": "Kata sandi (min. 6 karakter)",
	"auth.login_btn": "Masuk ke Akun",
	"auth.register_btn": "Buat Akun Juragan",
	"auth.logout": "Keluar dari Akun",
	"auth.edit_profile": "Ubah Profil",
	"auth.profile_saved": "Profil berhasil diperbarui!",
	"auth.confirm_email": "Akun dibuat! Cek email kamu untuk konfirmasi, lalu masuk.",
	"start.overwrite_cloud": "Simpanan Cloud lama akan tertimpa kost baru ini. Lanjutkan?",
	"toast.session_expired": "Sesi login habis. Simpanan Cloud berhenti; masuk lagi agar progres aman.",
	"hud.relogin": "Masuk lagi",
	"err.no_change": "Tidak ada yang berubah.",
	"start.city_fixed": "Mulai di {city}",
	"start.city_more": "Kota lain bisa dibuka sebagai cabang di dalam permainan.",
	"start.fact_cash": "Modal",
	"start.fact_tenants": "Penghuni awal",
	"branch.map_soon": "Peta kota segera hadir",
	"branch.map_soon_hint": "Cabang sudah bisa dibuka dan menghasilkan pendapatan. Peta kota ini (jalan, gedung, dan kehidupannya) menyusul di pembaruan berikutnya.",
	"branch.manager_hire": "Tunjuk manajer ({wage|rp}/bln)",
	"branch.manager_fire": "Berhentikan manajer",
	"branch.manager_on": "Manajer aktif",
	"branch.manager_off": "Tanpa manajer (60%)",
	"branch.upgrade": "Renovasi ke Lv {n} ({cost|rp})",
	"branch.level": "Renovasi Lv {n}/{max}",
	"branch.maxed": "Renovasi maksimal",
	"err.branch_none": "Cabang di kota ini belum dibuka.",
	"msg.branch_event.repair": "Cabang {city|t}: ada perbaikan mendadak, biaya {amount|rp}.",
	"msg.branch_event.busy": "Cabang {city|t}: bulan yang ramai, tambahan pendapatan {amount|rp}.",
	"msg.branch_event.complaint": "Cabang {city|t} dikeluhkan karena tak ada yang mengurus. Tunjuk manajer agar reputasi tak turun.",
	"branch.title": "Kost cabang antar kota",
	"branch.intro": "Buka kost cabang di kota lain. Setiap kota punya pasar sendiri; pendapatan bersih masuk tiap awal bulan. Punya pengelola membuat cabang berjalan penuh, tanpa itu hanya 60%.",
	"branch.home": "Kota asal",
	"branch.open": "Buka cabang",
	"branch.opened": "Cabang aktif",
	"branch.need_level": "Butuh Level {n}",
	"branch.cost": "Modal",
	"branch.forecast": "Perkiraan bersih/bln",
	"branch.last": "Bulan lalu",
	"invest.tab_cities": "Kota",
	"journal.open_branch": "Membuka kost cabang di {city|t}.",
	"toast.branch_opened": "Kost cabang dibuka!",
	"err.bad_city": "Kota tidak dikenal.",
	"err.branch_home": "Itu kota asal kost kamu.",
	"err.branch_owned": "Cabang di kota ini sudah dibuka.",
	"cat.acara": "Acara bersama",
	"cat.air": "Air",
	"cat.bahan_warung": "Bahan warung",
	"cat.biaya_investasi": "Biaya investasi",
	"cat.biaya_pinjaman": "Biaya pinjaman",
	"cat.bunga": "Bunga pinjaman",
	"cat.denda_pinjaman": "Denda pinjaman",
	"cat.deposit_kembali": "Deposit dikembalikan",
	"cat.deposit": "Deposit penghuni",
	"cat.ekspansi": "Ekspansi",
	"cat.gaji": "Gaji karyawan",
	"cat.hias": "Hias kost",
	"cat.iuran_rt": "Iuran RT dan keamanan",
	"cat.kebersihan": "Kebersihan",
	"cat.kejadian": "Kejadian",
	"cat.lain": "Lain-lain",
	"cat.lainnya": "Hadiah & lainnya",
	"cat.cicilan": "Cicilan pinjaman",
	"cat.sewa_kavling": "Usaha kavling",
	"cat.sewa_cabang": "Cabang kota lain",
	"cat.sewa_landmark": "Landmark kota",
	"cat.listrik": "Listrik",
	"cat.misi": "Misi",
	"cat.net_worth": "Kekayaan",
	"cat.pbb": "PBB",
	"cat.pelatihan": "Pelatihan",
	"cat.pemasaran": "Pemasaran",
	"cat.perawatan": "Perawatan",
	"cat.perbaikan": "Perbaikan",
	"cat.renovasi": "Renovasi",
	"cat.sewa_investasi": "Pendapatan investasi dan cabang",
	"cat.sewa": "Sewa kamar",
	"cat.stok": "Stok operasional",
	"cat.thr": "THR karyawan",
	"cat.warung": "Warung",
	"cat.wifi": "WiFi",
	"fin.tab_summary": "Ringkasan",
	"sum.title": "Ringkasan 7 hari terakhir",
	"sum.intro": "Arus kas, hunian, dan suasana kost selama seminggu permainan terakhir, lengkap dengan saran.",
	"sum.cash_in": "Uang masuk",
	"sum.cash_out": "Uang keluar",
	"sum.net": "Bersih",
	"sum.cash": "Perubahan kas",
	"sum.occupancy": "Hunian",
	"sum.reputation": "Reputasi",
	"sum.satisfaction": "Kepuasan rata-rata",
	"sum.networth": "Kekayaan bersih",
	"sum.new_tenants": "Penghuni baru",
	"sum.events": "Kejadian ditangani",
	"sum.overdue": "Tagihan telat",
	"sum.top_in": "Pemasukan terbesar",
	"sum.top_out": "Pengeluaran terbesar",
	"sum.advice": "Saran minggu ini",
	"sum.none": "Belum ada data. Mainkan beberapa hari dulu.",
	"sum.adv.loss": "Minggu ini rugi {amount|rp}. Periksa pengeluaran terbesar dan tagih sewa yang tertunda.",
	"sum.adv.vacant": "{n} kamar masih kosong. Pasang iklan, turunkan harga sedikit, atau rapikan kamarnya.",
	"sum.adv.sat_down": "Kepuasan penghuni turun {n} poin. Cek kebersihan, kondisi kamar, stok, dan keluhan di Pesan.",
	"sum.adv.overdue": "{n} tagihan telat. Tagih atau negosiasi sebelum menumpuk.",
	"sum.adv.supply": "Stok listrik, air, atau gas hampir habis. Isi ulang di Usaha agar reputasi tidak turun.",
	"sum.adv.big_expense": "Lebih dari separuh pengeluaran minggu ini dari {cat|t}. Cari cara menghematnya.",
	"sum.adv.good": "Semua terlihat sehat. Pertimbangkan menabung untuk ekspansi atau membuka cabang.",
	"toko.bundle_title": "Lengkapi {n} perabot dasar sekaligus",
	"toko.bundle_btn": "Pasang semua ({cost|rp})",
	"rent.market": "Harga pasaran wajar {price|rp}",
	"rent.ratio": "harga kamu {pct}% dari pasaran",
	"rent.mood": "pengaruh ke mood {n}",
	"rent.preset_market": "Pasaran 100%",
	"rent.preset_disc": "Diskon −{pct}% ({mood} mood)",
	"season.title": "Musim dan kabar kawasan",
	"season.prospect": "Minat calon ×{mult}",
	"season.none": "Tidak ada musim khusus saat ini.",
	"season.hujan": "Musim hujan",
	"seasondesc.hujan": "Hujan sering turun: kamar lebih lembap, atap bisa bocor, dan jalan berisiko banjir.",
	"season.kemarau": "Musim kemarau",
	"seasondesc.kemarau": "Cuaca panas dan kering: kipas dan AC lebih sering dipakai, tagihan listrik cenderung naik.",
	"season.ramadan": "Ramadan",
	"seasondesc.ramadan": "Penghuni menjalankan puasa; minat calon sedikit turun, dan THR karyawan bisa dibagikan.",
	"season.lebaran": "Lebaran",
	"seasondesc.lebaran": "Banyak penghuni mudik dan calon sepi; THR karyawan jatuh tempo.",
	"season.idul_adha": "Idul Adha",
	"seasondesc.idul_adha": "Hari raya kurban: suasana kost lebih guyub, ada kejadian khas hari raya.",
	"season.tahun_ajaran": "Tahun ajaran baru",
	"seasondesc.tahun_ajaran": "Mahasiswa dan pekerja baru berburu kamar: calon penghuni datang berlipat.",
	"season.ujian": "Musim ujian",
	"seasondesc.ujian": "Penghuni belajar sampai larut: kebutuhan tenang dan listrik meningkat.",
	"season.natal": "Natal",
	"seasondesc.natal": "Suasana akhir tahun; ada kejadian dan acara khas Natal.",
	"season.imlek": "Imlek",
	"seasondesc.imlek": "Tahun baru Imlek: ada kejadian dan pernak-pernik khas.",
	"season.nyepi": "Nyepi",
	"seasondesc.nyepi": "Hari raya Nyepi: kawasan lebih sunyi.",
	"season.agustusan": "Agustusan",
	"seasondesc.agustusan": "Perayaan Kemerdekaan: lomba dan pernak-pernik merah putih di kawasan.",
	"season.akhir_tahun": "Akhir tahun",
	"seasondesc.akhir_tahun": "Banyak yang pulang kampung; calon penghuni menurun.",
	"ann.close": "Tutup pengumuman",
	"err.banned": "Akun ini diblokir dari peringkat.",
	"report.msg_ph": "Ceritakan apa yang terjadi (opsional)…",
	"report.send": "Kirim ke pengelola",
	"report.sent": "Laporan terkirim. Terima kasih!",
	"report.send_fail": "Gagal mengirim laporan. Coba lagi, atau salin info masalah dan kirim manual.",
	"report.title": "Lapor masalah",
	"report.hint": "Ada yang aneh atau macet? Salin info ini dan kirim ke pengelola game bersama penjelasan singkat apa yang terjadi.",
	"report.copy": "Salin info masalah",
	"report.copied": "Info masalah tersalin.",
	"report.privacy": "Kebijakan privasi",
	"report.terms": "Ketentuan",
	"hp.feedback": "Masukan",
	"msg.admin": "{text}",
	"ending.title": "Kamu Juragan Legenda!",
	"ending.body": "Dari kost kecil, {kost} tumbuh jadi legenda kawasan. Ini perjalananmu sejauh ini.",
	"ending.time": "Waktu bermain",
	"ending.time_val": "{years} tahun ({days} hari)",
	"ending.networth": "Kekayaan bersih",
	"ending.rooms": "Jumlah kamar",
	"ending.branches": "Kost cabang",
	"ending.reputation": "Reputasi",
	"ending.tenants": "Penghuni yang pernah tinggal",
	"ending.continue": "Lanjut main",
	"code.title": "Kode simpan lintas perangkat",
	"code.hint": "Salin kode untuk cadangan atau pindah perangkat, lalu tempel di perangkat lain dan muat. Kode memuat seluruh progres, jadi simpan baik-baik.",
	"code.make": "Buat & salin kode",
	"code.load": "Muat dari kode",
	"code.copied": "Kode tersalin ke papan klip.",
	"code.made": "Kode dibuat; salin dari kotak di atas.",
	"code.confirm": "Muat kost {kost} (hari ke-{days}) dari kode? Permainan yang sedang berjalan akan diganti.",
	"toast.offline": "Selama kamu pergi, {days} hari berlalu. Kas berubah {delta|rp}.",
	"toast.weekly_ready": "Ringkasan mingguan siap di Keuangan → Ringkasan.",
	"career.pemula": "Juragan Pemula",
	"career.mapan": "Juragan Mapan",
	"career.kota": "Juragan Kota",
	"career.taipan": "Taipan Kos",
	"career.legenda": "Legenda Kos Jakarta",
	"career.title": "Jenjang karier",
	"career.intro": "Tujuan jangka panjang: dari kost kecil sampai legenda kota. Tiap jenjang memberi hadiah.",
	"career.current": "Sekarang",
	"career.next": "Berikutnya",
	"career.done": "Puncak karier tercapai!",
	"career.req.level": "Level juragan",
	"career.req.netWorth": "Kekayaan bersih",
	"career.req.reputation": "Reputasi",
	"career.req.branches": "Kost cabang",
	"career.req.days": "Hari bertahan",
	"career.reached": "Hari ke-{day}",
	"career.reward": "Hadiah: {cash|rp} + {xp} XP",
	"journal.career": "Naik jenjang karier menjadi {tier|t}.",
	"msg.career_up": "Selamat! Kamu kini {tier|t}. Hadiah {cash|rp} dan {xp} XP masuk.",
	"msg.career_legend": "Luar biasa! Kamu menjadi {tier|t}, puncak karier juragan. Hadiah {cash|rp} dan {xp} XP. Permainan boleh terus dilanjutkan untuk memecahkan rekormu sendiri.",
	"tut.aria": "Panduan bermain",
	"tut.step": "Langkah {n} dari {total}",
	"tut.next": "Lanjut",
	"tut.prev": "Kembali",
	"tut.skip": "Lewati",
	"tut.done": "Mulai main",
	"tut.hud.title": "Kas, tanggal, dan jam",
	"tut.hud.body": "Ini kas, tanggal, dan jam kost kamu. Waktu terus berjalan: pada 1× satu hari permainan = 1 menit nyata, jadi satu bulan ≈ 30 menit.",
	"tut.speed.title": "Kecepatan waktu",
	"tut.speed.body": "Pilih 1×, 2×, atau 8×. Waktu terus berjalan walau panel atau pesan sedang dibuka. Pakai 8× untuk menunggu tagihan, calon, atau proyek tukang.",
	"tut.calon.title": "Tujuan pertama: isi kamar",
	"tut.calon.body": "Tujuan pertamamu: terima penyewa pertama. Ketuk Calon penghuni; calon datang tiap beberapa hari dan menunggu di depan kost. Terima yang cocok supaya kamar terisi dan uang sewa mengalir.",
	"tut.pesan.title": "Pesan",
	"tut.pesan.body": "Pesan memuat kejadian yang perlu kamu jawab: keluhan, permintaan, dan kabar baik. Jawab sebelum waktunya habis; pilihanmu memengaruhi kepuasan dan reputasi.",
	"tut.tagih.title": "Tagih sewa",
	"tut.tagih.body": "Tombol ini menagih semua sewa yang sudah jatuh tempo sekaligus. Kebanyakan penghuni membayar sendiri; tombol ini untuk yang terlambat.",
	"tut.hp.title": "HP juragan",
	"tut.hp.body": "HP berisi Misi, Toko, Hias kost, Usaha, Juragan, Peringkat, Absen harian, Pengaturan, dan Menu. Buka Misi dulu untuk hadiah awal.",
	"tut.peta.title": "Peta kota",
	"tut.peta.body": "Geser dan cubit peta untuk menjelajah Setiabudi. Ketuk penghuni yang berjalan untuk melihat profilnya, atau ketuk bangunan untuk melihat pengaruhnya ke kostmu.",
	"hp.guide": "Panduan",
	"err.cloud_conflict": "Simpanan Cloud diubah dari perangkat lain.",
	"conflict.title": "Simpanan Cloud berbeda",
	"conflict.body": "Simpanan Cloud di slot ini baru diubah dari perangkat lain ({kost}, hari ke-{days}, kekayaan {nw|rp}). Kalau kamu menimpa, kemajuan di perangkat lain hilang; kalau memuat, kemajuan di perangkat ini hilang.",
	"conflict.use_cloud": "Pakai simpanan Cloud",
	"conflict.use_local": "Timpa dengan perangkat ini",
	"conflict.later": "Nanti saja (Cloud berhenti menyimpan)",
	"auth.welcome": "Selamat datang, {name}!",
	"auth.logged_out": "Sudah keluar dari akun.",
	"auth.forgot_pwd": "Lupa kata sandi?",
	"auth.forgot_title": "Atur Ulang Kata Sandi",
	"auth.forgot_desc": "Masukkan email akunmu. Tautan untuk mengatur ulang kata sandi akan dikirim ke email.",
	"auth.forgot_btn": "Kirim Tautan Atur Ulang",
	"auth.forgot_sent": "Tautan atur ulang kata sandi telah dikirim ke email kamu.",
	"auth.reset_title": "Buat Kata Sandi Baru",
	"auth.new_password": "Kata sandi baru (min. 6 karakter)",
	"auth.reset_btn": "Simpan Kata Sandi Baru",
	"auth.reset_success": "Kata sandi berhasil diperbarui! Silakan masuk kembali.",
	"auth.back_to_login": "Kembali ke Masuk",
	"auth.google_btn": "Masuk dengan Google",
	"auth.or_divider": "— atau gunakan email —",
	"auth.guest_tag": "Tamu",
	"auth.guest_title": "Masuk Cepat sebagai Tamu",
	"auth.guest_desc": "Langsung coba lihat papan peringkat. Buat akun penuh untuk menyimpan ke Cloud Save antar perangkat.",
	"auth.guest_btn": "Masuk Tamu",
	"auth.guest_mode_note": "Mode Tamu (hanya sesi lokal).",
	"cloud.need_account": "Masuk dengan akun email terlebih dahulu untuk menyinkronkan save ke Cloud.",
	"cloud.upload_title": "Simpan progres kost saat ini ke Cloud",
	"cloud.save_slot": "Unggah ke {slot}",
	"cloud.uploaded": "Tersimpan ke Cloud ({slot})!",
	"cloud.empty": "Belum ada save tersimpan di Cloud.",
	"cloud.quick_sync": "Sinkron ke Cloud",
	"lb.cat.net_worth": "Paling Kaya",
	"lb.filter_city": "Saring kota",
	"lb.all_cities": "Semua kota",
	"lb.submit_btn": "Kirim Skor Kost Ini",
	"lb.login_to_submit": "Masuk di tab Akun untuk kirim skor",
	"lb.submitted": "Skor berhasil tercatat di peringkat!",
	"lb.submitted_verified": "Skor terverifikasi replay & masuk ke peringkat! ✓",
	"lb.verified_hint": "Terverifikasi simulasi deterministik",
	"lb.empty": "Belum ada entri peringkat di kategori ini.",
	"lb.days": "{n} hari",
	"lb.pts": "{n} poin",
	"err.auth_invalid": "Email tidak valid atau kata sandi kurang dari 6 karakter.",
	"err.auth_username": "Nama juragan harus 2–24 karakter.",
	"err.auth_exists": "Email atau nama juragan sudah terdaftar.",
	"err.auth_username_taken": "Nama juragan ini sudah dipakai pemain lain. Silakan pilih nama lain.",
	"err.auth_profanity": "Nama tidak boleh mengandung kata-kata yang tidak pantas atau kasar.",
	"err.auth_wrong": "Email atau kata sandi salah.",
	"err.auth_required": "Masuk dengan akun terlebih dahulu untuk aksi ini.",
	"err.rate_limit": "Terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa detik.",
	"err.cloud_missing": "Slot save Cloud tidak ditemukan.",
	"err.cloud_corrupt": "Data save Cloud rusak atau tidak valid.",
	"err.network": "Gagal terhubung ke server. Periksa koneksi internetmu.",
	"err.online_unconfigured": "Server online belum dikonfigurasi (cek env Supabase).",
	"err.cheat_invalid_payload": "Data pengiriman skor tidak valid.",
	"err.cheat_sanity": "Skor ditolak oleh validasi kewajaran server.",
	"err.cheat_requirement": "Belum memenuhi syarat kategori peringkat ini.",
	"err.replay_mismatch": "Hasil simulasi replay tidak cocok dengan skor yang dikirim.",
	"hud.utilities": "Pengaturan cepat",
	"inbox.unread": "{n} pesan belum dibaca",
	"inbox.all_read": "Semua pesan sudah dibaca",
	"world.rival_promo": "PROMO • DISKON SEWA!",
	"err.already_clean": "Kamar ini sudah bersih.",
	"err.already_good": "Kondisi kamar ini masih bagus.",
	"err.already_promised": "Penghuni ini sudah berjanji akan bayar. Tunggu sampai janjinya jatuh tempo.",
	"err.defer_limit": "Tagihan ini sudah ditunda dua kali. Tidak bisa ditunda lagi.",
	"err.already_relieved": "Tagihan ini sudah pernah diberi keringanan.",
	"err.negotiate_cooldown": "Baru saja bernegosiasi soal tagihan ini. Beri waktu beberapa hari.",
	"room.clean_done": "Sudah bersih",
	"room.repair_done": "Kondisi bagus",
	"inbox.tab.aksi": "Perlu tindakan",
	"inbox.tab.semua": "Semua",
	"inbox.tab.penghuni": "Penghuni",
	"inbox.tab.uang": "Keuangan",
	"inbox.tab.info": "Info",
	"inbox.today": "Hari ini",
	"inbox.yesterday": "Kemarin",
	"inbox.pinned": "Menunggu tindakanmu",
	"inbox.no_action": "Tidak ada yang perlu kamu putuskan sekarang.",
	"inbox.clear": "Bersihkan selesai ({n})",
	"inbox.clear_hint": "Hapus pesan yang sudah dibaca dan urusannya selesai",
	"inbox.done": "Sudah selesai",
	"err.already_leaving": "Penghuni ini sudah akan pindah.",
	"err.profanity": "Nama tidak boleh mengandung kata yang tidak pantas. Gunakan nama yang santun.",
	"err.name_length": "Panjang nama tidak sesuai (nama panggilan 2–20 huruf, nama kost 3–30 huruf).",
	"building.laundry": "Laundry Kiloan",
	"building.minimarket": "Minimarket 24 Jam",
	"building.kafe": "Kafe & Coworking",
	"buildingdesc.laundry": "Usaha cuci setrika harian di kavling sendiri. Menghasilkan laba stabil dan menambah kepuasan penghuni (+3).",
	"buildingdesc.minimarket": "Toko serba ada 24 jam dekat kost. Pemasukan pasif tinggi serta menaikkan kenyamanan penghuni (+4).",
	"buildingdesc.kafe": "Tempat nongkrong dan kerja untuk mahasiswa & freelancer. Laba besar dan mendongkrak kepuasan (+5).",
	"invest.lot_level": "Level {n}/{max}",
	"invest.upgrade_lot": "Tingkatkan Lv {next} ({n|rp})",
	"invest.landmarks_title": "Proyek Landmark Kota",
	"invest.landmarks_intro": "Danai atau akuisisi ikon kawasan untuk pendapatan pasif bulanan besar, lonjakan permintaan sewa, dan reputasi kota.",
	"world.landmark_owned": "Dimiliki Juragan",
	"world.landmark_btn_bioskop": "Akuisisi Bioskop",
	"world.landmark_btn_jembatan": "Danai Revitalisasi Jembatan",
	"world.landmark_btn_embung": "Revitalisasi Embung Wisata",
	"msg.landmark_acquired": "Proyek {name} resmi dikelola olehmu! Pendapatan pasif {income|rp}/bln dan daya tarik kawasan meningkat pesat.",
	"journal.landmark_acquired": "Mengakuisisi proyek landmark {name}.",
	"sat.lot_business": "Usaha kavling sekitar",
	"hp.music_lofi": "🎵 Musik Lo-fi Santai"
} };
/** Tambah kamus (mis. teks kejadian dari berkas data). Kunci yang sama ditimpa. */
function addMessages(locale, messages) {
	dictionaries[locale] = {
		...dictionaries[locale] ?? {},
		...messages
	};
}
// src/engine/events/define.ts
/**
* Daftarkan kumpulan kejadian: semua teks dipindah ke kamus i18n (bahasa Indonesia)
* dengan kunci `ev.<id>.text`, `ev.<id>.c<i>`, `ev.<id>.c<i>.o<j>`, `ev.<id>.ignore`.
* Bahasa lain cukup menyediakan kamus dengan kunci yang sama.
*/
function defineEvents(defs) {
	const dict = {};
	const out = defs.map((def) => {
		const textKey = `ev.${def.id}.text`;
		dict[textKey] = def.text;
		const choiceKeys = def.choices.map((c, i) => {
			const label = `ev.${def.id}.c${i}`;
			dict[label] = c.label;
			return {
				label,
				outcomes: c.outcomes.map((o, j) => {
					const k = `ev.${def.id}.c${i}.o${j}`;
					dict[k] = o.result;
					return k;
				})
			};
		});
		const ignoreKey = `ev.${def.id}.ignore`;
		dict[ignoreKey] = def.ignore.result;
		return {
			...def,
			textKey,
			choiceKeys,
			ignoreKey
		};
	});
	addMessages("id", dict);
	return out;
}
// src/data/events/alam.ts
/** Kejadian alam: cuaca, bencana kecil, dan gangguan lingkungan yang menimpa seisi kost. */
var alam_default = defineEvents([
	{
		id: "gempa_kecil_dini_hari",
		cat: "alam",
		weight: 3,
		cooldown: 120,
		expire: 1,
		world: { minTenants: 2 },
		from: "system",
		text: "Dini hari, lantai tiba-tiba bergoyang dan lemari berderit. Gempa lumayan terasa, 4-5 detik. Anak-anak berhamburan keluar kamar sambil bawa HP dan bantal.",
		choices: [
			{
				label: "Kumpulkan semua di teras, cek retak dinding",
				outcomes: [{
					w: 3,
					result: "Semua aman, cuma ada retak rambut di tembok lorong. Kamu cek satu-satu dan penghuni merasa tenang.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "sigap_gempa"
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: -2
						}
					]
				}, {
					w: 1,
					result: "Ada retak agak lebar di dinding lantai dua. Ada tukang bakal dipanggil nanti.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 1
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: -5
						},
						{
							t: "chain",
							id: "gempa_kecil_dini_hari_lanjut",
							days: 4
						}
					]
				}]
			},
			{
				label: "Suruh tidur lagi, paling cuma getaran biasa",
				outcomes: [{
					result: "Banyak yang tak bisa tidur lagi karena trauma. Pagi harinya mereka ngobrol soal ke-nyantai-an juragan.",
					fx: [
						{
							t: "stress",
							to: "all",
							v: 5
						},
						{
							t: "sat",
							to: "all",
							v: -3
						},
						{
							t: "chain",
							id: "gempa_kecil_dini_hari_lanjut",
							days: 5
						}
					]
				}]
			},
			{
				label: "Bagikan teh hangat dan kasih info BMKG",
				cost: 4e4,
				outcomes: [{
					result: "Teh manis hangat dan info BMKG dari kamu bikin penghuni tenang. Mereka bilang jarang ada juragan yang perhatian begini.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 5
						},
						{
							t: "stress",
							to: "all",
							v: -3
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "teh_pasca_gempa"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Semua panik sendiri, tak ada yang memimpin. Ada yang nekat tidur di motor di gang.",
			fx: [
				{
					t: "stress",
					to: "all",
					v: 7
				},
				{
					t: "sat",
					to: "all",
					v: -5
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "gempa_kecil_dini_hari_lanjut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 4,
		from: "system",
		text: "Retak di dinding pasca gempa kemarin makin kelihatan. Beberapa penghuni mulai nanya apakah bangunan ini aman. Perlu keputusan soal perbaikan.",
		choices: [{
			label: "Panggil tukang bangunan untuk plester dan periksa kolom",
			cost: 12e5,
			outcomes: [{
				result: "Tukang bilang struktur masih aman, retak cuma di plesteran. Diperbaiki, penghuni lega.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 10
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}, {
			label: "Cukup dempul dan cat sendiri",
			cost: 1e5,
			outcomes: [{
				w: 3,
				result: "Retak tertutup rapi. Penghuni tak mempermasalahkan lagi.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 1
				}]
			}, {
				w: 1,
				result: "Retak muncul lagi di tempat yang sama. Beberapa penghuni mulai berbisik soal pindah.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: -5
					},
					{
						t: "rep",
						v: -1
					},
					{
						t: "stress",
						to: "all",
						v: 3
					}
				]
			}]
		}],
		ignore: {
			result: "Retaknya makin panjang, dan ada penghuni yang foto dan share ke grup keluarganya.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "rep",
					v: -1
				},
				{
					t: "room",
					to: "all",
					field: "condition",
					v: -4
				}
			]
		}
	},
	{
		id: "badai_petir_malam_hari",
		cat: "alam",
		weight: 7,
		cooldown: 40,
		expire: 1,
		world: {
			season: "hujan",
			minTenants: 2
		},
		from: "system",
		text: "Hujan badai dan petir menyambar sekitar kost. Suara guntur memekakkan dan lampu berkedip. Penghuni mulai khawatir laptop dan chargernya.",
		choices: [
			{
				label: "Matikan MCB utama dan minta semua cabut colokan",
				outcomes: [{
					w: 3,
					result: "Semua cabut kabel dan menunggu di ruang tengah sambil ngopi. Petir menyambar tiang listrik tapi kost aman.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}, {
						t: "bond",
						to: "all",
						v: 3,
						kind: "petir_bareng"
					}]
				}, {
					w: 1,
					result: "Tiang di gang kena petir dan PLN padam sejam. Kost gelap tapi tak ada alat rusak.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -3
						},
						{
							t: "flag",
							key: "mati_listrik",
							days: 1
						},
						{
							t: "chain",
							id: "badai_petir_malam_hari_lanjut",
							days: 2
						}
					]
				}]
			},
			{
				label: "Biarkan saja, petir kan sebentar",
				outcomes: [{
					w: 2,
					result: "Hujan reda tanpa kejadian. Padahal deg-degan seluruh lorong.",
					fx: [{
						t: "stress",
						to: "all",
						v: 3
					}]
				}, {
					w: 2,
					result: "Petir menyambar dekat dan colokan korslet. Satu dua alat elektronik penghuni mati dan mereka menyalahkan listrik kost.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -7
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: -4
						},
						{
							t: "chain",
							id: "badai_petir_malam_hari_lanjut",
							days: 2
						}
					]
				}]
			},
			{
				label: "Traktir mi rebus ramai-ramai di ruang tengah",
				cost: 6e4,
				outcomes: [{
					result: "Mi rebus telur, hujan di seng, dan cerita seram. Badai jadi malam yang hangat dan penuh tawa.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 5
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "mi_rebus_hujan"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 5
						}
					]
				}]
			}
		],
		ignore: {
			result: "Penghuni bertahan sendiri-sendiri di kamar, sebagian panik. Suasana sepi dan tegang.",
			fx: [{
				t: "stress",
				to: "all",
				v: 5
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "badai_petir_malam_hari_lanjut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 3,
		from: "system",
		text: "Pagi setelah badai, ada dua penghuni mengeluh charger dan router terbakar, katanya kena lonjakan listrik. Mereka minta kost bertanggung jawab.",
		choices: [{
			label: "Ganti rugi sebagian, pasang stabilizer dan penangkal",
			cost: 7e5,
			outcomes: [{
				result: "Kamu urus kompensasi dan pasang stabilizer. Penghuni tersentuh karena juragannya tanggung jawab.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "rep",
						v: 1
					},
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 3
					}
				]
			}]
		}, {
			label: "Tolak, itu murni bencana alam",
			outcomes: [{
				w: 3,
				result: "Penghuni terpaksa menerima walau kecewa. Suasana jadi dingin sesaat.",
				fx: [{
					t: "sat",
					to: "all",
					v: -4
				}, {
					t: "bond",
					to: "all",
					v: -3,
					kind: "kompensasi_ditolak"
				}]
			}, {
				w: 1,
				result: "Mereka lapor ke grup RT dan nama kost jadi sorotan.",
				fx: [{
					t: "rep",
					v: -2
				}, {
					t: "sat",
					to: "all",
					v: -6
				}]
			}]
		}],
		ignore: {
			result: "Keluhan menggantung dan beredar di chat penghuni. Rasa percaya perlahan luntur.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "kemarau_air_krisis_sumur",
		cat: "alam",
		weight: 5,
		cooldown: 90,
		world: {
			season: "kemarau",
			minTenants: 2,
			noFlag: "air_krisis"
		},
		from: "system",
		text: "Kemarau panjang bikin air sumur dan PDAM seret. Air keluar kecil-kecil tiap pagi, apalagi lantai dua. Jam mandi pagi jadi bikin repot karena kran cuma menetes.",
		choices: [
			{
				label: "Pesan tangki air tambahan seminggu sekali",
				cost: 4e5,
				outcomes: [{
					result: "Tangki air tiba tiap Sabtu pagi. Air tak lagi jadi rebutan, penghuni mengacungkan jempol.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "flag",
							key: "air_krisis",
							days: 7
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "chain",
							id: "kemarau_air_krisis_sumur_lanjut",
							days: 8
						}
					]
				}]
			},
			{
				label: "Terapkan aturan giliran hemat air pagi",
				outcomes: [{
					w: 3,
					result: "Aturan giliran hemat air ditempel di papan pengumuman. Awalnya ngedumel tapi lama-lama penghuni disiplin dan kompak.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -2
						},
						{
							t: "flag",
							key: "air_krisis",
							days: 14
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "hemat_air_bareng"
						},
						{
							t: "chain",
							id: "kemarau_air_krisis_sumur_lanjut",
							days: 10
						}
					]
				}, {
					w: 2,
					result: "Aturan nggak ditaati, ada yang boros pakai air pagi-pagi. Cekcok mulai muncul di lorong.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -5
						},
						{
							t: "flag",
							key: "air_krisis",
							days: 14
						},
						{
							t: "flag",
							key: "kost_tegang",
							days: 5
						},
						{
							t: "chain",
							id: "kemarau_air_krisis_sumur_lanjut",
							days: 9
						}
					]
				}]
			},
			{
				label: "Bor sumur baru lebih dalam",
				cost: 3e6,
				outcomes: [{
					w: 2,
					result: "Air jernih keluar dari kedalaman baru. Penghuni dan tetangga takjub, kost jadi buah bibir di gang.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 7
						},
						{
							t: "rep",
							v: 2
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 3
						}
					]
				}, {
					w: 1,
					result: "Setelah bor, airnya keruh berbau besi. Sumur butuh disaring dulu, dana sudah keluar.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 1
						},
						{
							t: "flag",
							key: "air_krisis",
							days: 5
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Air menetes seadanya, penghuni mandi di tempat teman dan numpang cuci di warung.",
			fx: [
				{
					t: "flag",
					key: "air_krisis",
					days: 12
				},
				{
					t: "sat",
					to: "all",
					v: -8
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "kemarau_air_krisis_sumur_lanjut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 3,
		from: "system",
		text: "Kemarau masih berlanjut. Warga gang mulai berebut air dan tetangga curiga soal tangki kost yang rutin datang. Ada isu kost kita boros air.",
		choices: [{
			label: "Bagi sebagian air tangki ke tetangga",
			cost: 25e4,
			outcomes: [{
				result: "Tetangga terharu dan mengirim buah-buahan. Kost jadi disayang warga gang.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 2
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "air_dibagi"
					}
				]
			}]
		}, {
			label: "Pakai air buat penghuni dulu, tetangga cari sendiri",
			outcomes: [{
				w: 3,
				result: "Air kost aman, tapi ada tetangga yang memalingkan muka saat papasan di gang.",
				fx: [{
					t: "rep",
					v: -1
				}]
			}, {
				w: 1,
				result: "Ketua RT datang menegur soal pembagian air. Penghuni malu dan kamu terpaksa minta maaf.",
				fx: [{
					t: "rep",
					v: -2
				}, {
					t: "sat",
					to: "all",
					v: -3
				}]
			}]
		}],
		ignore: {
			result: "Gosip soal kost yang pelit air makin liar di warung.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "angin_kencang_seng_terbang",
		cat: "alam",
		weight: 6,
		cooldown: 50,
		expire: 1,
		world: {
			minTenants: 1,
			roomCondBelow: 75
		},
		subject: {
			tenant: true,
			room: { floor: 2 }
		},
		boost: [{
			world: { roomCondBelow: 50 },
			mult: 1.6
		}],
		text: "Angin kencang bikin seng di atas {room} gemerencang dan ada yang lepas! Suaranya kayak mau terbang. {name} berteriak minta bantuan dari bawah.",
		choices: [
			{
				label: "Panggil tukang, pasang ulang dan ikat kuat",
				cost: 35e4,
				outcomes: [{
					result: "Tukang datang sambil menembus angin. Seng terpasang lagi dengan paku payung baru. Aman, {name} makasih.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 9
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "seng_aman"
						}
					]
				}]
			},
			{
				label: "Ganjal pakai balok dan batu bata dari bawah",
				cost: 3e4,
				outcomes: [{
					w: 2,
					result: "Seng berhenti goyang. Balok dan batu bata jadi pahlawan malam ini.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 2
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}, {
					w: 2,
					result: "Angin makin kencang, seng terlepas dan jatuh ke gang. Untung tak ada yang kena, tapi tetangga marah.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -8
						},
						{
							t: "rep",
							v: -2
						},
						{
							t: "money",
							v: -3e5
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						}
					]
				}]
			},
			{
				label: "Ajak {name} dan tetangga mengungsi ke kamar bawah",
				outcomes: [{
					result: "Kamu dan {name} mengungsi ke lantai bawah, ngopi sambil dengar seng berdentang. Aman, lumayan akrab.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "mengungsi_bareng"
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -4
						}
					]
				}]
			}
		],
		ignore: {
			result: "Seng akhirnya terlepas dan mendarat di atap tetangga. Kost malu, uang ganti rugi pun meminta.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -12
				},
				{
					t: "money",
					v: -25e4
				},
				{
					t: "rep",
					v: -2
				},
				{
					t: "sat",
					to: "subject",
					v: -7
				}
			]
		}
	},
	{
		id: "kabut_asap_polusi_pagi",
		cat: "alam",
		weight: 4,
		cooldown: 100,
		world: {
			season: "kemarau",
			minTenants: 2,
			noFlag: "polusi"
		},
		from: "system",
		text: "Pagi ini langit gang kelabu dan pedih di mata. Kabut asap dan polusi udara menyelimuti, AQI di aplikasi merah. Penghuni batuk-batuk dari balik pintu.",
		choices: [
			{
				label: "Bagikan masker N95 dan tutup jendela rapat",
				cost: 15e4,
				outcomes: [{
					result: "Masker dibagi satu per satu. Penghuni memuji kepedulianmu, walau udara tetap tak enak.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "flag",
							key: "polusi",
							days: 6
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "masker_dibagi"
						}
					]
				}]
			},
			{
				label: "Beli air purifier ruang tengah",
				cost: 15e5,
				outcomes: [{
					result: "Purifier menyala di ruang tengah, penghuni nongkrong di sana sambil kerja. Udara sedikit membaik dan semua kompak.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "stress",
							to: "all",
							v: -3
						},
						{
							t: "flag",
							key: "polusi",
							days: 5
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Suruh penghuni bertahan di kamar saja",
				outcomes: [{
					w: 2,
					result: "Penghuni lebih banyak rebahan. Kesehatan masih oke, tapi mood agak turun.",
					fx: [{
						t: "flag",
						key: "polusi",
						days: 8
					}, {
						t: "sat",
						to: "all",
						v: -3
					}]
				}, {
					w: 2,
					result: "Beberapa penghuni mulai batuk dan sesak. Mereka merasa tak dihiraukan.",
					fx: [
						{
							t: "flag",
							key: "polusi",
							days: 8
						},
						{
							t: "sick",
							to: "all",
							days: 3
						},
						{
							t: "sat",
							to: "all",
							v: -6
						}
					]
				}]
			}
		],
		ignore: {
			result: "Asap makin pekat. Kost bau gosong dan banyak yang mengeluh sakit tenggorokan.",
			fx: [
				{
					t: "flag",
					key: "polusi",
					days: 10
				},
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "sick",
					to: "all",
					days: 2
				}
			]
		}
	},
	{
		id: "pohon_tumbang_gang_depan",
		cat: "alam",
		weight: 4,
		cooldown: 90,
		expire: 1,
		world: {
			season: "hujan",
			minTenants: 1
		},
		from: "system",
		text: "Pohon mangga tetangga tumbang kena angin dan menutup gang depan kost. Dahan menimpa pagar dan kabel. Warga ribut, motor penghuni terjebak di dalam.",
		choices: [
			{
				label: "Ajak warga gotong royong, kamu patungan konsumsi",
				cost: 2e5,
				outcomes: [{
					result: "Tiga jam kerja bakti dengan gergaji tetangga. Gang bersih, kamu dapat sorakan dan buah mangga gratis.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "kerja_bakti_pohon"
						},
						{
							t: "sat",
							to: "all",
							v: 2
						}
					]
				}]
			},
			{
				label: "Sewa tukang potong pohon",
				cost: 6e5,
				outcomes: [{
					result: "Tukang datang dengan chainsaw, gang lancar dalam sejam. Praktis, tapi biaya mulai terasa.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 1
						}
					]
				}]
			},
			{
				label: "Tunggu RT dan pemilik pohon bertindak",
				outcomes: [{
					w: 2,
					result: "RT sigap dan beres tengah hari. Kamu santai, penghuni gerah menunggu.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}, {
					w: 2,
					result: "Tak ada yang gerak sampai sore. Motor penghuni terkurung dan banyak yang bolos.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -7
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "stress",
							to: "all",
							v: 5
						},
						{
							t: "chain",
							id: "pohon_tumbang_gang_depan_lanjut",
							days: 3
						}
					]
				}]
			}
		],
		ignore: {
			result: "Pohon dibiarkan dan listrik dari kabel yang tersangkut padam. Penghuni bolak-balik lewat gang tetangga.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -8
				},
				{
					t: "rep",
					v: -1
				},
				{
					t: "chain",
					id: "pohon_tumbang_gang_depan_lanjut",
					days: 3
				}
			]
		}
	},
	{
		id: "pohon_tumbang_gang_depan_lanjut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 3,
		from: "system",
		text: "Dahan pohon yang tersisa menimpa pagar depan kost dan retak. Pemilik pohon bilang bukan salahnya dan balik ngotot. Urusan ini mulai panas.",
		choices: [{
			label: "Bayar perbaikan pagar sendiri, damai",
			cost: 5e5,
			outcomes: [{
				result: "Pagar diperbaiki dan hubungan dengan tetangga adem. Dompet tipis, tapi gang tetap guyub.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 4
					},
					{
						t: "rep",
						v: 1
					},
					{
						t: "sat",
						to: "all",
						v: 1
					}
				]
			}]
		}, {
			label: "Tuntut ganti rugi lewat Ketua RT",
			outcomes: [{
				w: 2,
				result: "RT menengahi dan pemilik pohon urunan. Kamu tak keluar uang dan kamu dianggap tegas.",
				fx: [{
					t: "money",
					v: 3e5
				}, {
					t: "rep",
					v: 1
				}]
			}, {
				w: 2,
				result: "Rapat RT bikin suasana makin runyam. Kamu dapat uang separuh tapi hubungan dengan tetangga dingin.",
				fx: [
					{
						t: "money",
						v: 15e4
					},
					{
						t: "rep",
						v: -2
					},
					{
						t: "sat",
						to: "all",
						v: -2
					}
				]
			}]
		}],
		ignore: {
			result: "Pagar rusak dibiarkan dan makin miring. Tetangga ikut mencibir.",
			fx: [{
				t: "room",
				to: "all",
				field: "condition",
				v: -4
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "mati_pln_pemadaman_siang",
		cat: "alam",
		weight: 6,
		cooldown: 50,
		expire: 1,
		world: {
			minTenants: 2,
			noFlag: "mati_listrik"
		},
		from: "system",
		text: "Listrik padam serempak se-RT. Katanya ada pemeliharaan jaringan PLN, tapi pengumumannya baru muncul setelah mati. Penghuni kerja online dan nge-charge HP panik.",
		choices: [
			{
				label: "Sewa genset kecil dan bagi giliran colokan",
				cost: 25e4,
				outcomes: [{
					result: "Genset dengan kabel rol membuat lorong riuh tapi semua kebagian charge. Penghuni lumayan puas.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "genset_bareng"
						},
						{
							t: "flag",
							key: "mati_listrik",
							days: 1
						}
					]
				}]
			},
			{
				label: "Bilang ke semua tahan dulu, tunggu nyala",
				outcomes: [{
					w: 3,
					result: "Padam empat jam, lalu normal. Semua gerah dan nggak nyaman, tapi yah begitulah.",
					fx: [
						{
							t: "flag",
							key: "mati_listrik",
							days: 1
						},
						{
							t: "sat",
							to: "all",
							v: -4
						},
						{
							t: "stress",
							to: "all",
							v: 3
						}
					]
				}, {
					w: 1,
					result: "Padam seharian sampai malam. Lilin dipakai, makanan kulkas basi, grup chat penuh keluhan.",
					fx: [
						{
							t: "flag",
							key: "mati_listrik",
							days: 2
						},
						{
							t: "sat",
							to: "all",
							v: -8
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "chain",
							id: "mati_pln_pemadaman_siang_lanjut",
							days: 2
						}
					]
				}]
			},
			{
				label: "Ajak ngadem di warung kopi, kamu traktir",
				cost: 12e4,
				outcomes: [{
					result: "Warung kopi penuh anak kost dengan laptop dan power bank. Kamu jadi pahlawan hari itu.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "ngopi_pas_mati_listrik"
						},
						{
							t: "flag",
							key: "mati_listrik",
							days: 1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Gerah dan panik. Beberapa penghuni pergi ke tempat lain dan membandingkan kost ini dengan yang lebih baik.",
			fx: [
				{
					t: "flag",
					key: "mati_listrik",
					days: 2
				},
				{
					t: "sat",
					to: "all",
					v: -8
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "mati_pln_pemadaman_siang_lanjut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 3,
		from: "system",
		text: "Listrik sudah menyala, tapi beberapa penghuni mengeluh stok makanan basi dan alat elektronik error. Mereka menunggu kejelasan dari kamu.",
		choices: [{
			label: "Ganti rugi makanan, kirim voucher sarapan",
			cost: 3e5,
			outcomes: [{
				result: "Voucher bubur ayam bikin senyum penghuni. Dukungan yang tulus dari juragan.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "bond",
						to: "all",
						v: 4,
						kind: "diganti_rugi_padam"
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}, {
			label: "Katakan itu bukan tanggung jawab kost",
			outcomes: [{
				result: "Penghuni terdiam tapi kecewa. Chat grup jadi sepi dan dingin.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: -5
					},
					{
						t: "bond",
						to: "all",
						v: -3,
						kind: "ganti_rugi_ditolak"
					},
					{
						t: "flag",
						key: "kost_tegang",
						days: 4
					}
				]
			}]
		}],
		ignore: {
			result: "Keluhan terus muncul di grup tanpa jawaban. Suasana kost menjadi dingin.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "panas_ekstrem_gerah_siang",
		cat: "alam",
		weight: 6,
		cooldown: 45,
		world: {
			season: "kemarau",
			minTenants: 2
		},
		boost: [{
			world: { roomCondBelow: 50 },
			mult: 1.3
		}],
		from: "system",
		text: "Siang terik 36 derajat, kamar atas panas bak oven. Kipas angin cuma muter angin panas. Anak-anak kost pada rebahan di lantai dengan baju minimalis.",
		choices: [
			{
				label: "Bagikan es batu dan semangka",
				cost: 8e4,
				outcomes: [{
					result: "Semangka dingin dan es batu dibagi. Mereka berkumpul di teras bawah, panas terasa nggak sepanas itu.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "stress",
							to: "all",
							v: -3
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "semangka_siang"
						}
					]
				}]
			},
			{
				label: "Pasang kipas tambahan dan tirai di lorong",
				cost: 3e5,
				outcomes: [{
					result: "Kipas dan tirai bikin lorong lebih sejuk. Penghuni lega dan tenang.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 1
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Biarkan saja, namanya juga musim kemarau",
				outcomes: [{
					w: 3,
					result: "Panas berlalu, semua bertahan. Gerah tapi nggak ada yang ngamuk.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "stress",
						to: "all",
						v: 4
					}]
				}, {
					w: 1,
					result: "Ada yang dehidrasi dan pusing. Teman-temannya panik antar ke klinik dekat gang.",
					fx: [
						{
							t: "sick",
							to: "all",
							days: 2
						},
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Panas tak tertahankan, banyak yang tidur di teras dan nyamuk berpesta. Penghuni mengeluh keras.",
			fx: [{
				t: "sat",
				to: "all",
				v: -7
			}, {
				t: "stress",
				to: "all",
				v: 6
			}]
		}
	},
	{
		id: "pancaroba_flu_menular",
		cat: "alam",
		weight: 5,
		cooldown: 60,
		world: {
			months: [
				3,
				4,
				10,
				11
			],
			minTenants: 3
		},
		subject: { tenant: true },
		text: "{sorry}, {bu}, saya meriang, tenggorokan perih dan idung mampet. Pancaroba emang gini ya. Saya takut nular ke penghuni lain, {bu}.",
		choices: [
			{
				label: "Antar ke puskesmas, tanggung biaya obat",
				cost: 1e5,
				outcomes: [{
					result: "Dokter bilang flu biasa dan kasih obat. {name} terharu karena kamu mau repot.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 2
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "diantar_berobat"
						}
					]
				}]
			},
			{
				label: "Kasih jahe, madu, dan suruh istirahat",
				cost: 25e3,
				outcomes: [{
					w: 3,
					result: "Wedang jahe dan tidur seharian bikin {name} pulih dua hari.",
					fx: [{
						t: "sick",
						to: "subject",
						days: 3
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}, {
					w: 1,
					result: "Flu menular ke tetangga kamar. Dua orang bersin berjamaah dan kesal.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 4
						},
						{
							t: "sick",
							to: "neighbors",
							days: 3
						},
						{
							t: "sat",
							to: "neighbors",
							v: -4
						}
					]
				}]
			},
			{
				label: "Suruh periksa sendiri dan jaga jarak",
				outcomes: [{
					result: "{name} pergi sendiri dengan wajah lesu, merasa diabaikan. Penularan tak terjadi, tapi hati {name} jauh.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 5
						},
						{
							t: "sat",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: -4,
							kind: "tak_dipedulikan"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} tetap batuk-batuk di lorong dan flu menjalar ke beberapa kamar. Suasana kost lesu.",
			fx: [
				{
					t: "sick",
					to: "subject",
					days: 6
				},
				{
					t: "sick",
					to: "neighbors",
					days: 3
				},
				{
					t: "sat",
					to: "all",
					v: -4
				}
			]
		}
	}
]);
// src/data/events/aturan.ts
var aturan_default = defineEvents([
	{
		id: "atr_tamu_keluarga_menginap",
		cat: "sosial",
		weight: 4,
		world: {
			rule: {
				id: "tamu",
				minLevel: 2
			},
			minTenants: 1
		},
		subject: { tenant: true },
		text: "{bu}, {sorry}... sepupu {name} baru turun dari kereta malam dan pengin numpang tidur semalam di {room}, tapi aturan tamu kita melarang menginap.",
		choices: [{
			label: "Beri izin khusus semalam asal lapor KTP",
			outcomes: [{
				result: "{name} lega dan mencatat data sepupunya di buku tamu.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "izin_tamu_darurat"
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}, {
			label: "Tolak sesuai aturan, sarankan penginapan dekat stasiun",
			outcomes: [{
				result: "{name} agak kecewa tapi menerima keputusan {bu} demi ketertiban.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Sepupu {name} menunggu di teras sampai subuh karena tak ada kepastian.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -5
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "atr_tamu_ramai_teras",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "tamu",
				maxLevel: 0
			},
			minTenants: 2
		},
		subject: {
			tenant: { habit: "bawa_tamu" },
			neighbor: true
		},
		text: "{bu}, {other} mengeluh ruang depan penuh teman-teman {name} sampai malam karena aturan tamu bebas. Suara ketawa masuk ke kamar.",
		choices: [{
			label: "Minta {name} membatasi jumlah tamu malam ini",
			outcomes: [{
				result: "Sebagian tamu pulang lebih awal. {other} berterima kasih.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}, {
			label: "Biarkan selama masih wajar dan sopan",
			outcomes: [{
				result: "{name} senang bebas menerima kawan, tapi {other} makin kesal.",
				fx: [
					{
						t: "sat",
						to: "subject",
						v: 3
					},
					{
						t: "rift",
						v: -6
					},
					{
						t: "chain",
						id: "atr_tamu_ramai_lanjut",
						days: 5
					}
				]
			}]
		}],
		ignore: {
			result: "Tamu bubar sendiri tengah malam, meninggalkan sampah gelas plastik di teras.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -4
			}, {
				t: "rift",
				v: -5
			}]
		}
	},
	{
		id: "atr_tamu_ramai_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, soal tamu kemarin, {other} merasa {name} keterlaluan karena sandal tamu berserakan di depan pintunya lagi.",
		choices: [{
			label: "Pasang rak sandal bersama dan ajak keduanya bereskan",
			cost: 75e3,
			outcomes: [{
				result: "Teras jadi rapi dan keduanya berhenti saling sindir.",
				fx: [{
					t: "rift",
					v: 6
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tegur {name} agar tamunya menaruh sandal di dalam",
			outcomes: [{
				result: "{name} menurut meski agak cemberut.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -3
				}, {
					t: "sat",
					to: "other",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Sandal makin menumpuk dan hubungan keduanya tetap dingin.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "sat",
				to: "other",
				v: -3
			}]
		}
	},
	{
		id: "atr_tamu_kerja_kelompok",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "tamu",
				minLevel: 1
			},
			minTenants: 1
		},
		subject: { tenant: { occupation: ["mahasiswa"] } },
		text: "{bu}, {name} minta izin bawa tiga teman kuliah untuk kerja kelompok di ruang tengah sore ini.",
		choices: [{
			label: "Izinkan sampai jam 8 malam dengan batas suara wajar",
			outcomes: [{
				result: "Kerja kelompok berjalan tertib, {name} mengucap terima kasih.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 4,
					kind: "izin_belajar"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}, {
			label: "Arahkan mereka ke kafe terdekat saja",
			outcomes: [{
				result: "{name} harus keluar biaya tambahan di luar tapi aturan tetap utuh.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -3
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "{name} batal mengajak temannya dan mengerjakan tugas sendirian.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "atr_jam_malam_lembur",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "jam_malam",
				minLevel: 2
			},
			minTenants: 1
		},
		subject: { tenant: { occupation: [
			"karyawan",
			"pekerja_pabrik",
			"perawat"
		] } },
		text: "{bu}, {sorry}... {name} kena lembur mendadak dan baru bisa sampai {kost} lewat jam malam. Pintu gerbang sudah dikunci.",
		choices: [{
			label: "Bangun bukakan gerbang dan titip kunci duplikat sementara",
			outcomes: [{
				result: "{name} sangat berterima kasih tidak harus tidur di kantor.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 7,
					kind: "buka_gerbang"
				}, {
					t: "sat",
					to: "subject",
					v: 5
				}]
			}]
		}, {
			label: "Buka sekali ini tapi beri peringatan keras",
			outcomes: [{
				result: "{name} masuk dengan terburu-buru dan agak tertekan.",
				fx: [{
					t: "stress",
					to: "subject",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "{name} terpaksa menunggu di pos ronda sampai pagi dengan kondisi lelah.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -9
			}, {
				t: "stress",
				to: "subject",
				v: 7
			}]
		}
	},
	{
		id: "atr_jam_malam_ketat_protes",
		cat: "sosial",
		weight: 4,
		world: {
			rule: {
				id: "jam_malam",
				minLevel: 2
			},
			minTenants: 2
		},
		subject: { tenant: true },
		text: "Beberapa penghuni termasuk {name} merasa jam malam terlalu kaku untuk akhir pekan. Mereka minta kelonggaran satu jam di malam Minggu.",
		choices: [{
			label: "Longgarkan khusus malam Minggu asal tidak berisik",
			outcomes: [{
				result: "Anak kost bersorak senang dan berjanji tetap menjaga ketenangan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "kompromi_aturan"
				}]
			}]
		}, {
			label: "Pertahankan aturan demi keamanan semua penghuni",
			outcomes: [{
				result: "Penghuni yang pendiam setuju, tapi yang sering keluar agak kecewa.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "subject",
					v: -4
				}]
			}]
		}],
		ignore: {
			result: "Permintaan tak terjawab, suasana kost agak kaku beberapa hari.",
			fx: [{
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "atr_jam_malam_longgar_knalpot",
		cat: "keamanan",
		weight: 4,
		world: {
			rule: {
				id: "jam_malam",
				maxLevel: 0
			},
			minTenants: 2
		},
		subject: {
			tenant: true,
			neighbor: true
		},
		text: "{bu}, karena tak ada jam malam, hampir tiap dini hari ada motor pulang dengan suara knalpot keras membangunkan {other}.",
		choices: [{
			label: "Wajibkan tuntun motor dari depan gang setelah jam 10 malam",
			outcomes: [{
				result: "Semua sepakat menuntun motor saat larut. Tidur malam jauh lebih nyenyak.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "stress",
					to: "neighbors",
					v: -3
				}]
			}]
		}, {
			label: "Pasang papan imbauan di gerbang saja",
			outcomes: [{
				result: "Sebagian patuh, sebagian masih lupa kalau sedang buru-buru.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: 1
				}, {
					t: "chain",
					id: "atr_jam_malam_lanjut",
					days: 7
				}]
			}]
		}],
		ignore: {
			result: "Suara knalpot dini hari terus berulang, {other} mulai kurang tidur.",
			fx: [{
				t: "stress",
				to: "neighbors",
				v: 5
			}, {
				t: "sat",
				to: "neighbors",
				v: -4
			}]
		}
	},
	{
		id: "atr_jam_malam_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, malam tadi motor {name} digeber lagi waktu masuk gerbang. {other} keluar kamar dan hampir cekcok.",
		choices: [{
			label: "Mediasi keduanya dan wajibkan parkir di luar kalau pulang lewat tengah malam",
			outcomes: [{
				result: "{name} minta maaf dan berjanji lebih hati-hati.",
				fx: [{
					t: "rift",
					v: 5
				}, {
					t: "sat",
					to: "other",
					v: 3
				}]
			}]
		}, {
			label: "Pasang peredam karet di gerbang biar tak berisik",
			cost: 9e4,
			outcomes: [{
				result: "Gerbang tak lagi berderit keras dan suasana mereda.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Keduanya saling buang muka di lorong setiap pagi.",
			fx: [{
				t: "rift",
				v: -8
			}, {
				t: "sat",
				to: "other",
				v: -4
			}]
		}
	},
	{
		id: "atr_rokok_ketat_balkon",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "rokok",
				minLevel: 2
			},
			minTenants: 1
		},
		subject: { tenant: { habit: "merokok" } },
		text: "{bu}, tetangga mencium bau asap rokok dari area jemuran malam tadi. Diduga {name} merokok diam-diam di sana.",
		choices: [{
			label: "Panggil {name} baik-baik dan ingatkan larangan merokok",
			outcomes: [{
				result: "{name} mengakui dan berjanji merokok di luar area kost saja.",
				fx: [
					{
						t: "habit",
						to: "subject",
						habit: "merokok"
					},
					{
						t: "sat",
						to: "subject",
						v: -3
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}, {
			label: "Pasang detektor asap mini di lorong",
			cost: 22e4,
			outcomes: [{
				result: "Lorong makin aman dan tidak ada lagi asap sembunyi-sembunyi.",
				fx: [{
					t: "habit",
					to: "subject",
					habit: "merokok"
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Bau asap rokok masih sesekali tercium di dekat jemuran pakaian.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -4
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "atr_rokok_longgar_asbak",
		cat: "perbaikan",
		weight: 4,
		world: {
			rule: {
				id: "rokok",
				maxLevel: 0
			},
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, karena merokok dibebaskan, banyak puntung berserakan di pot tanaman dan selokan depan kamar {name}.",
		choices: [{
			label: "Sediakan asbak pasir khusus di sudut teras",
			cost: 6e4,
			outcomes: [{
				result: "Teras jauh lebih bersih dari puntung rokok.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Minta perokok bergiliran menyapu teras tiap pagi",
			outcomes: [{
				result: "Penghuni sepakat ikut menjaga kebersihan teras bersama.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 3
				}, {
					t: "sat",
					to: "subject",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Selokan mampet sedikit oleh puntung rokok dan tisu.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}]
		}
	},
	{
		id: "atr_rokok_area_khusus",
		cat: "sosial",
		weight: 4,
		world: {
			rule: {
				id: "rokok",
				minLevel: 1,
				maxLevel: 1
			},
			minTenants: 2
		},
		subject: { tenant: { habit: "merokok" } },
		text: "{bu}, {name} mengusulkan sudut kecil dekat parkiran diberi bangku agar area merokok tidak mengganggu jemuran.",
		choices: [{
			label: "Setuju, pasang bangku kayu kecil di dekat parkiran",
			cost: 15e4,
			outcomes: [{
				result: "Area merokok rapi dan asap tak lagi masuk ke jemuran atau kamar.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "area_rokok"
				}]
			}]
		}, {
			label: "Tetap pakai area yang sekarang, cukup geser sedikit",
			outcomes: [{
				result: "{name} menurut dan berusaha berdiri agak jauh dari jemuran.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Kadang asap masih terbawa angin ke arah kamar depan.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -2
			}]
		}
	},
	{
		id: "atr_hewan_kucing_nyasar",
		cat: "langka",
		weight: 4,
		world: {
			rule: {
				id: "hewan",
				minLevel: 2
			},
			minTenants: 1
		},
		subject: { tenant: true },
		text: "{bu}, {name} menemukan anak kucing kehujanan di depan gerbang dan memohon izin merawatnya sementara walau kost melarang hewan.",
		choices: [{
			label: "Beri waktu 3 hari di kotak kardus teras sambil cari pengadopsi",
			cost: 4e4,
			outcomes: [{
				result: "Anak kucing hangat dan akhirnya diadopsi tetangga sebelah.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 7,
					kind: "tolong_kucing"
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tolak tegas dan antar ke shelter hewan terdekat",
			outcomes: [{
				result: "Aturan kost tetap terjaga dan kucing mendapat tempat layak.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Anak kucing terus mengeong di luar gerbang sampai malam sebelum pergi sendiri.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -4
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "atr_hewan_longgar_bulu",
		cat: "perbaikan",
		weight: 4,
		world: {
			rule: {
				id: "hewan",
				maxLevel: 0
			},
			minTenants: 2
		},
		subject: {
			tenant: { habit: "kucing_diam_diam" },
			neighbor: true
		},
		text: "{bu}, karena boleh pelihara hewan, kucing {name} sering masuk ke teras kamar {other} dan meninggalkan bulu di keset.",
		choices: [{
			label: "Minta {name} memandikan dan menyisir kucing lebih rutin",
			outcomes: [{
				result: "{name} menurut dan membelikan keset baru untuk {other}.",
				fx: [{
					t: "rift",
					v: 3
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}]
			}]
		}, {
			label: "Pasang pembatas kawat kecil di lorong",
			cost: 12e4,
			outcomes: [{
				result: "Kucing tetap bisa bermain di area {name} tanpa masuk kamar tetangga.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Bulu kucing menumpuk dan {other} mulai bersin-bersin.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "sat",
				to: "neighbors",
				v: -4
			}]
		}
	},
	{
		id: "atr_hewan_kandang_bau",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "hewan",
				maxLevel: 1
			},
			minTenants: 1
		},
		subject: { tenant: { habit: "kucing_diam_diam" } },
		text: "{bu}, pasir kotak kucing milik {name} sudah tiga hari belum diganti dan baunya mulai tercium dari koridor.",
		choices: [{
			label: "Tegur lembut dan bantu belikan pasir wangi sekali ini",
			cost: 45e3,
			outcomes: [{
				result: "{name} langsung membersihkan kotak pasirnya dan merasa tertolong.",
				fx: [{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: 10
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "pasir_kucing"
				}]
			}]
		}, {
			label: "Beri batas waktu 2 jam untuk membersihkan",
			outcomes: [{
				result: "Kotak pasir langsung dibersihkan dengan cepat.",
				fx: [{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: 8
				}, {
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Bau menyengat bertahan dua hari dan tetangga mengomel.",
			fx: [{
				t: "room",
				to: "subject",
				field: "cleanliness",
				v: -10
			}, {
				t: "sat",
				to: "neighbors",
				v: -5
			}]
		}
	},
	{
		id: "atr_masak_dilarang_ricecooker",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "masak",
				minLevel: 1
			},
			minTenants: 1
		},
		subject: { tenant: { habit: "masak_di_kamar" } },
		text: "{bu}, tercium aroma tumis bawang dari {room} milik {name}, padahal memasak di kamar dilarang keras.",
		choices: [{
			label: "Ingatkan aturan dan tawarkan piring kalau mau makan di ruang tengah",
			outcomes: [{
				result: "{name} agak malu dan berjanji memakai dapur umum atau beli di luar.",
				fx: [
					{
						t: "habit",
						to: "subject",
						habit: "masak_di_kamar"
					},
					{
						t: "sat",
						to: "subject",
						v: -2
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}, {
			label: "Cek colokan listrik {room} supaya aman dari korsleting",
			outcomes: [{
				result: "Colokan aman, {name} mengerti risiko kebakaran kalau masak di kamar.",
				fx: [{
					t: "habit",
					to: "subject",
					habit: "masak_di_kamar"
				}, {
					t: "room",
					to: "subject",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Dinding dekat colokan {room} mulai agak menghitam oleh uap minyak.",
			fx: [{
				t: "room",
				to: "subject",
				field: "cleanliness",
				v: -6
			}, {
				t: "room",
				to: "subject",
				field: "condition",
				v: -3
			}]
		}
	},
	{
		id: "atr_masak_bebas_tagihan_gas",
		cat: "ekonomi",
		weight: 4,
		world: {
			rule: {
				id: "masak",
				maxLevel: 0
			},
			minTenants: 2
		},
		subject: { tenant: { habit: "masak_di_kamar" } },
		text: "{bu}, karena boleh masak bebas, pemakaian kompor listrik di kamar {name} dan lainnya bikin token bulan ini boros sekali.",
		choices: [{
			label: "Ajak patungan ringan atau dorong masak bersama di dapur",
			outcomes: [{
				result: "Penghuni setuju berbagi lauk supaya tidak semua menyalakan kompor sendiri.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "chain",
					id: "atr_masak_lanjut",
					days: 8
				}]
			}]
		}, {
			label: "Pasang poster hemat listrik di tiap pintu kamar",
			cost: 5e4,
			outcomes: [{
				result: "Pemakaian kompor listrik agak berkurang minggu ini.",
				fx: [{
					t: "money",
					v: 8e4
				}, {
					t: "sat",
					to: "all",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Tagihan listrik membengkak tanpa penghematan berarti.",
			fx: [{
				t: "flag",
				key: "listrik_naik",
				days: 15
			}]
		}
	},
	{
		id: "atr_masak_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "{bu}, ide masak bareng yang {bu} bilang kemarin ternyata seru! {name} dan penghuni lain mau bikin acara masak sayur lodeh sore ini.",
		choices: [{
			label: "Sumbang kerupuk dan sambal biar makin meriah",
			cost: 6e4,
			outcomes: [{
				result: "Semua makan lahap di teras, suasana kost terasa seperti keluarga.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "all",
					v: 4,
					kind: "masak_bareng"
				}]
			}]
		}, {
			label: "Titip pesan agar dapur dibersihkan setelah selesai",
			outcomes: [{
				result: "Acara berjalan lancar dan dapur kembali kinclong sebelum malam.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Mereka tetap masak bareng dengan heboh dan sisa minyak agak belepotan.",
			fx: [{
				t: "sat",
				to: "all",
				v: 2
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -3
			}]
		}
	},
	{
		id: "atr_masak_asap_goreng_ikan",
		cat: "penghuni",
		weight: 4,
		world: {
			rule: {
				id: "masak",
				maxLevel: 1
			},
			minTenants: 2
		},
		subject: {
			tenant: { habit: "masak_di_kamar" },
			neighbor: true
		},
		text: "{bu}, {name} menggoreng ikan asin di kamar dan asapnya masuk ke {room} sebelah. {other} protes bajunya yang dijemur jadi bau!",
		choices: [{
			label: "Minta {name} buka jendela dan nyalakan kipas ke arah luar",
			outcomes: [{
				result: "Asap cepat hilang dan {name} minta maaf ke {other}.",
				fx: [{
					t: "rift",
					v: 2
				}, {
					t: "sat",
					to: "neighbors",
					v: 2
				}]
			}]
		}, {
			label: "Pasang exhaust fan kecil di lorong",
			cost: 28e4,
			outcomes: [{
				result: "Sirkulasi udara jauh lebih baik, bau masakan cepat terbuang.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Bau ikan asin menempel di tirai koridor sampai besok.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -4
			}]
		}
	},
	{
		id: "atr_aturan_rapat_evaluasi",
		cat: "sosial",
		weight: 4,
		world: {
			minTenants: 3,
			minDay: 30
		},
		subject: { tenant: true },
		text: "{bu}, penghuni mengusulkan rapat singkat evaluasi aturan {kost} bulan ini supaya semuanya merasa adil dan nyaman.",
		choices: [{
			label: "Dengarkan masukan mereka sambil suguhkan teh hangat",
			cost: 7e4,
			outcomes: [{
				result: "Diskusi berjalan hangat dan semua lebih memahami alasan tiap aturan.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "rep",
						v: 2
					},
					{
						t: "chain",
						id: "atr_aturan_rapat_lanjut",
						days: 10
					}
				]
			}]
		}, {
			label: "Jelaskan aturan berlaku demi kebaikan bersama lewat pesan grup",
			outcomes: [{
				result: "Penghuni membaca penjelasan {bu} dan diskusi selesai cepat.",
				fx: [{
					t: "sat",
					to: "all",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Rencana rapat tertunda, sebagian penghuni menganggap masukan mereka diabaikan.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "atr_aturan_rapat_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "Setelah rapat kemarin, {name} sukarela merapikan papan tata tertib di depan agar terlihat lebih rapi dan ramah.",
		choices: [{
			label: "Berikan apresiasi kecil dan pasang papan di dekat pintu masuk",
			cost: 5e4,
			outcomes: [{
				result: "Papan tata tertib baru terlihat cantik dan dipatuhi anak kost.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "apresiasi_aturan"
				}]
			}]
		}, {
			label: "Ucapkan terima kasih di depan penghuni lain",
			outcomes: [{
				result: "{name} tersenyum bangga dan suasana kost terasa makin guyub.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Kertas tata tertib masih tersimpan di meja depan.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -1
			}]
		}
	}
]);
// src/data/events/cerita.ts
var cerita_default = defineEvents([
	{
		id: "cerita_skripsi_1",
		cat: "penghuni",
		weight: 6,
		once: true,
		world: { minDay: 40 },
		subject: { tenant: { occupation: ["mahasiswa"] } },
		text: "{bu}, {sorry}... akhir-akhir ini lampu kamar {name} nyala sampai jam tiga pagi terus. Katanya lagi kejar revisi skripsi, tapi kelihatan stres berat dan sering telat makan.",
		choices: [
			{
				label: "Antarkan kopi dan mi hangat sambil dengarkan keluhannya",
				cost: 35e3,
				outcomes: [{
					result: "{name} terharu sampai matanya berkaca-kaca. Dia cerita dosen pembimbingnya galak tapi janji bakal berjuang.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "cerita_skripsi_hibur"
						},
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "flag",
							key: "x_story_skripsi_hangat",
							days: 60
						},
						{
							t: "chain",
							id: "cerita_skripsi_2",
							days: 14
						}
					]
				}]
			},
			{
				label: "Pinjami meja lipat dan beri pesan penyemangat",
				outcomes: [{
					result: "{name} berterima kasih atas perhatian {bu} dan langsung menata bahan skripsinya dengan rapi.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "cerita_skripsi_semangat"
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "chain",
							id: "cerita_skripsi_2",
							days: 14
						}
					]
				}]
			},
			{
				label: "Ingatkan aturan jam istirahat dan hemat listrik",
				outcomes: [{
					result: "{name} mengangguk pelan dan mengecilkan lampu meja. Dia tetap lanjut begadang dengan tenang.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "sat",
							to: "subject",
							v: -2
						},
						{
							t: "chain",
							id: "cerita_skripsi_2",
							days: 14
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} berjuang sendirian di kamar sampai laptopnya nyaris tak pernah mati.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 4
			}, {
				t: "chain",
				id: "cerita_skripsi_2",
				days: 14
			}]
		}
	},
	{
		id: "cerita_skripsi_2",
		cat: "penghuni",
		weight: 5,
		chain: true,
		subject: { tenant: true },
		text: "{bu}, {name} mengetuk pintu dengan wajah pucat. Besok jadwal sidang skripsinya, tapi print-an draft-nya berantakan dan dia panik kehabisan ongkos jilid.",
		choices: [
			{
				label: "Bantu ongkos cetak dan jilid, lalu doakan lancar",
				cost: 12e4,
				outcomes: [{
					result: "{name} langsung berangkat ke fotokopian. Malamnya dia tidur lebih tenang sebelum sidang.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "cerita_skripsi_bantu"
						},
						{
							t: "stress",
							to: "subject",
							v: -8
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "chain",
							id: "cerita_skripsi_3",
							days: 14
						}
					]
				}]
			},
			{
				label: "Ajak penghuni lain memberi tepuk tangan penyemangat",
				outcomes: [{
					result: "Anak kost ikut menyemangati {name} di ruang tengah. Suasana jadi hangat dan penuh tawa.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "stress",
							to: "subject",
							v: -4
						},
						{
							t: "chain",
							id: "cerita_skripsi_3",
							days: 14
						}
					]
				}]
			},
			{
				label: "Beri nasihat singkat agar tetap tenang besok pagi",
				outcomes: [{
					result: "{name} menarik napas panjang dan kembali ke kamar untuk berlatih presentasi.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 2,
						kind: "cerita_skripsi_nasihat"
					}, {
						t: "chain",
						id: "cerita_skripsi_3",
						days: 14
					}]
				}]
			}
		],
		ignore: {
			result: "{name} kelabakan cari pinjaman tengah malam sebelum akhirnya pasrah mencetak seadanya.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 5
			}, {
				t: "flag",
				key: "x_story_skripsi_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_skripsi_3",
		cat: "penghuni",
		weight: 5,
		chain: true,
		subject: { tenant: true },
		text: "{bu}, kabar gembira! {name} baru saja lulus sidang dengan nilai memuaskan. Dia membawa bingkisan kecil sebagai ucapan terima kasih selama tinggal di {kost}.",
		choices: [
			{
				label: "Adakan syukuran kecil bersama anak kost",
				cost: 2e5,
				outcomes: [{
					result: "Tumpeng mini dan gorengan dinikmati ramai-ramai. {name} berjanji merekomendasikan {kost} ke adik tingkatnya.",
					fx: [
						{
							t: "rep",
							v: 3
						},
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "cerita_skripsi_syukuran"
						},
						{
							t: "flag",
							key: "x_story_skripsi_end_syukuran",
							days: -1
						}
					]
				}]
			},
			{
				label: "Terima bingkisan dan beri pelukan hangat",
				outcomes: [{
					result: "{name} tersenyum lega. Hubungan baik dengannya meninggalkan kenangan manis di {kost}.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "cerita_skripsi_lulus"
						},
						{
							t: "flag",
							key: "x_story_skripsi_end_hangat",
							days: -1
						}
					]
				}]
			},
			{
				label: "Ucapkan selamat dan ingatkan urusan administrasi",
				outcomes: [{
					result: "{name} berterima kasih dengan sopan lalu mulai merapikan berkas kelulusannya.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "flag",
						key: "x_story_skripsi_end_formal",
						days: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Bingkisan diletakkan di meja depan dengan kartu ucapan singkat dari {name}.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}, {
				t: "flag",
				key: "x_story_skripsi_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_pengembang_1",
		cat: "sosial",
		weight: 6,
		once: true,
		world: {
			minDay: 90,
			minTenants: 2
		},
		from: "Pak RT",
		text: "Selamat sore {bu}. Di ujung gang sebelah ada rencana pembebasan lahan untuk proyek ruko bertingkat. Warga mulai resah soal bising dan akses jalan ke {kost}.",
		choices: [{
			label: "Hadir rapat warga dan usulkan jam kerja proyek",
			cost: 15e4,
			outcomes: [{
				result: "Usulan {bu} disambut baik warga. Panitia warga terbentuk untuk mengawal proyek.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 2
					},
					{
						t: "flag",
						key: "x_story_gang_aktif",
						days: 60
					},
					{
						t: "chain",
						id: "cerita_pengembang_2",
						days: 20
					}
				]
			}]
		}, {
			label: "Pantau dulu bersama pengurus RT",
			outcomes: [{
				result: "Pak RT mencatat masukan {bu}. Warga masih menunggu kejelasan dari pihak pengembang.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "chain",
					id: "cerita_pengembang_2",
					days: 20
				}]
			}]
		}],
		ignore: {
			result: "Warga mengeluhkan kurangnya suara pemilik usaha di gang saat rapat perdana.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "chain",
				id: "cerita_pengembang_2",
				days: 20
			}]
		}
	},
	{
		id: "cerita_pengembang_2",
		cat: "sosial",
		weight: 5,
		chain: true,
		from: "Warga Gang",
		text: "{bu}, alat berat mulai masuk gang. Debu beterbangan dan truk material sempat menutup jalan keluar {kost} pagi tadi. Anak kost mulai mengeluh.",
		choices: [
			{
				label: "Pasang tirai penahan debu dan tuntut kompensasi jalan",
				cost: 4e5,
				outcomes: [{
					result: "Tirai terpasang dan mandor proyek berjanji menyiram jalan dua kali sehari. Penghuni lega.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 4
						},
						{
							t: "chain",
							id: "cerita_pengembang_3",
							days: 20
						}
					]
				}]
			},
			{
				label: "Beri masker gratis dan minta penghuni bersabar",
				cost: 1e5,
				outcomes: [{
					result: "Anak kost menghargai perhatian {bu} meski debu masih sesekali masuk ke teras.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 1
						},
						{
							t: "stress",
							to: "all",
							v: 2
						},
						{
							t: "chain",
							id: "cerita_pengembang_3",
							days: 20
						}
					]
				}]
			},
			{
				label: "Laporkan langsung ke kelurahan agar akses gang dibuka",
				outcomes: [{
					result: "Petugas kelurahan turun menegur proyek. Jalan kembali terbuka, meski mandor agak cemberut.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "stress",
							to: "all",
							v: -2
						},
						{
							t: "chain",
							id: "cerita_pengembang_3",
							days: 20
						}
					]
				}]
			}
		],
		ignore: {
			result: "Debu proyek menumpuk di lorong {kost} dan membuat beberapa penghuni kesal.",
			fx: [
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -8
				},
				{
					t: "sat",
					to: "all",
					v: -4
				},
				{
					t: "flag",
					key: "x_story_gang_end_lewat",
					days: -1
				}
			]
		}
	},
	{
		id: "cerita_pengembang_3",
		cat: "sosial",
		weight: 5,
		chain: true,
		from: "Pak RT",
		text: "{bu}, proyek ruko akhirnya rampung dan jalan gang mau diaspal ulang! Pengembang menawarkan kerja sama penataan gang dengan warga sekitar.",
		choices: [{
			label: "Ikut patungan penghijauan dan lampu gang baru",
			cost: 5e5,
			outcomes: [{
				result: "Gang {kost} kini terang, bersih, dan ramai pekerja ruko yang butuh tempat tinggal dekat!",
				fx: [
					{
						t: "rep",
						v: 4
					},
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "flag",
						key: "promo",
						days: 30
					},
					{
						t: "flag",
						key: "x_story_gang_end_bangkit",
						days: -1
					}
				]
			}]
		}, {
			label: "Cukup pastikan saluran air depan {kost} beres",
			outcomes: [{
				result: "Saluran air lancar tanpa biaya besar. Gang kembali nyaman bagi penghuni {kost}.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "flag",
						key: "x_story_gang_end_mandiri",
						days: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Pengaspalan gang selesai tanpa keterlibatan {kost}, suasana berangsur normal.",
			fx: [{
				t: "rep",
				v: 1
			}, {
				t: "flag",
				key: "x_story_gang_end_tenang",
				days: -1
			}]
		}
	},
	{
		id: "cerita_liputan_1",
		cat: "sosial",
		weight: 6,
		once: true,
		world: {
			minDay: 150,
			minRep: 55,
			minTenants: 2
		},
		from: "Wartawan Lokal",
		text: "Permisi {bu}, saya dari media kota. Banyak pembaca penasaran soal kehidupan anak kost di gang ramah seperti {kost}. Boleh kami buat liputan berseri?",
		choices: [
			{
				label: "Boleh, silakan wawancarai saya dan penghuni yang bersedia",
				outcomes: [{
					result: "Wartawan senang dan langsung membuat janji pemotretan minggu depan.",
					fx: [
						{
							t: "rep",
							v: 1
						},
						{
							t: "flag",
							key: "x_story_liputan_setuju",
							days: 45
						},
						{
							t: "chain",
							id: "cerita_liputan_2",
							days: 16
						}
					]
				}]
			},
			{
				label: "Boleh, asal fokus ke kisah kebersamaan tanpa sebut nama",
				outcomes: [{
					result: "Wartawan menghormati privasi penghuni {kost} dan menjadwalkan kunjungan singkat.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}, {
						t: "chain",
						id: "cerita_liputan_2",
						days: 16
					}]
				}]
			},
			{
				label: "Maaf, kami lebih suka menjaga ketenangan dan privasi",
				outcomes: [{
					result: "Wartawan pamit sopan. Anak kost merasa tenang karena privasi mereka dijaga.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "flag",
						key: "x_story_liputan_end_privat",
						days: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Wartawan tidak mendapat balasan dan pindah meliput tempat lain.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "flag",
				key: "x_story_liputan_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_liputan_2",
		cat: "sosial",
		weight: 5,
		chain: true,
		from: "Wartawan Lokal",
		text: "Artikel pertama tentang {kost} ramai dibaca warganet! Sekarang tim video mereka ingin menyorot kegiatan sore di {kost} untuk edisi akhir pekan.",
		choices: [{
			label: "Siapkan suguhan sederhana dan rapikan teras untuk syuting",
			cost: 25e4,
			outcomes: [{
				result: "Syuting berjalan lancar! Suasana {kost} yang bersih dan akrab terlihat sangat memikat di kamera.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "flag",
						key: "viral",
						days: 14
					},
					{
						t: "chain",
						id: "cerita_liputan_3",
						days: 16
					}
				]
			}]
		}, {
			label: "Biarkan terekam apa adanya sesuai keseharian anak kost",
			outcomes: [{
				result: "Video dokumenter singkat terasa jujur dan hangat. Penghuni ikut bangga.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 2
					},
					{
						t: "chain",
						id: "cerita_liputan_3",
						days: 16
					}
				]
			}]
		}],
		ignore: {
			result: "Jadwal syuting batal karena tak ada konfirmasi, liputan berhenti di artikel pertama.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "flag",
				key: "x_story_liputan_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_liputan_3",
		cat: "sosial",
		weight: 5,
		chain: true,
		from: "Wartawan Lokal",
		text: "Liputan {kost} masuk daftar kisah inspiratif bulan ini! Banyak mantan penghuni ikut berkomentar hangat, dan ada tawaran acara temu alumni.",
		choices: [{
			label: "Sambut dengan acara temu hangat dan buka pintu untuk alumni",
			cost: 3e5,
			outcomes: [{
				result: "Reuni kecil penuh cerita lama dan tawa. Nama {kost} kian harum di kota.",
				fx: [
					{
						t: "rep",
						v: 4
					},
					{
						t: "sat",
						to: "all",
						v: 6
					},
					{
						t: "flag",
						key: "promo",
						days: 30
					},
					{
						t: "flag",
						key: "x_story_liputan_end_reuni",
						days: -1
					}
				]
			}]
		}, {
			label: "Ucapkan terima kasih lewat balasan resmi di media",
			outcomes: [{
				result: "Artikel ditutup dengan kesan positif. Banyak calon penghuni baru melirik {kost}.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "flag",
						key: "promo",
						days: 20
					},
					{
						t: "flag",
						key: "x_story_liputan_end_terkenal",
						days: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Sorotan media perlahan mereda dan {kost} kembali berjalan tenang seperti biasa.",
			fx: [{
				t: "rep",
				v: 1
			}, {
				t: "flag",
				key: "x_story_liputan_end_sederhana",
				days: -1
			}]
		}
	},
	{
		id: "cerita_paguyuban_1",
		cat: "ekonomi",
		weight: 6,
		once: true,
		world: {
			minDay: 220,
			minTenants: 2
		},
		from: "Pak Joko (Kost Sebelah)",
		text: "Selamat pagi {bu}. Saya dan beberapa pemilik kost di kawasan mau membentuk paguyuban untuk berbagi info tukang, keamanan, dan standar harga. Minat gabung?",
		choices: [
			{
				label: "Gabung dan ikut iuran awal pembentukan paguyuban",
				cost: 2e5,
				outcomes: [{
					result: "Pak Joko menyambut antusias. Hubungan antar pemilik kost di kawasan jadi lebih cair.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "flag",
							key: "x_story_paguyuban_aktif",
							days: 60
						},
						{
							t: "chain",
							id: "cerita_paguyuban_2",
							days: 20
						}
					]
				}]
			},
			{
				label: "Ikut hadir pertemuan dulu sebelum memutuskan",
				outcomes: [{
					result: "Pertemuan berlangsung akrab, banyak keluhan dan tips pengelolaan kost saling dibagikan.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "chain",
						id: "cerita_paguyuban_2",
						days: 20
					}]
				}]
			},
			{
				label: "Tolak halus, pilih mengelola {kost} secara mandiri",
				outcomes: [{
					result: "Pak Joko menghargai keputusan {bu}. {kost} tetap berjalan dengan prinsip sendiri.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}, {
						t: "flag",
						key: "x_story_paguyuban_end_mandiri",
						days: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Undangan paguyuban terlewat begitu saja, pemilik kost lain berjalan tanpa {kost}.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "flag",
				key: "x_story_paguyuban_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_paguyuban_2",
		cat: "ekonomi",
		weight: 5,
		chain: true,
		from: "Paguyuban Juragan",
		text: "{bu}, di rapat paguyuban ada usul kontroversial: menaikkan harga sewa serentak dan saling lempar calon yang rewel. Bagaimana sikap {bu}?",
		choices: [{
			label: "Tolak kartel harga, usulkan fokus ke kualitas dan keamanan bersama",
			outcomes: [{
				result: "Usulan {bu} membuka mata banyak juragan. Fokus rapat beralih ke ronda dan tukang bersama.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "flag",
						key: "x_story_paguyuban_prinsip",
						days: 60
					},
					{
						t: "chain",
						id: "cerita_paguyuban_3",
						days: 20
					}
				]
			}]
		}, {
			label: "Dukung kerja sama tukang langganan dan info keamanan saja",
			cost: 15e4,
			outcomes: [{
				result: "Daftar tukang andal dan pos ronda gabungan disepakati bersama.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 4
					},
					{
						t: "chain",
						id: "cerita_paguyuban_3",
						days: 20
					}
				]
			}]
		}],
		ignore: {
			result: "Rapat paguyuban berlangsung tanpa suara {bu}, sebagian anggota memilih jalan masing-masing.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "flag",
				key: "x_story_paguyuban_end_lewat",
				days: -1
			}]
		}
	},
	{
		id: "cerita_paguyuban_3",
		cat: "ekonomi",
		weight: 5,
		chain: true,
		from: "Paguyuban Juragan",
		text: "Paguyuban juragan resmi berjalan mantap! Berkat sikap {bu} selama ini, para anggota memercayakan peran penting di kawasan.",
		choices: [{
			label: "Terima amanah menjadi koordinator paguyuban",
			cost: 3e5,
			outcomes: [{
				result: "{kost} jadi rujukan di kawasan! Calon penghuni dari kost penuh sering diarahkan ke sini.",
				fx: [
					{
						t: "rep",
						v: 5
					},
					{
						t: "flag",
						key: "promo",
						days: 45
					},
					{
						t: "flag",
						key: "x_story_paguyuban_end_ketua",
						days: -1
					}
				]
			}]
		}, {
			label: "Cukup jadi anggota aktif dan jaga silaturahmi",
			outcomes: [{
				result: "Komunikasi antar pemilik kost berjalan sehat tanpa membebani waktu mengurus {kost}.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "flag",
						key: "x_story_paguyuban_end_aktif",
						days: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Paguyuban tetap berdiri dengan pengurus lain sementara {kost} menjaga hubungan secukupnya.",
			fx: [{
				t: "rep",
				v: 1
			}, {
				t: "flag",
				key: "x_story_paguyuban_end_ringan",
				days: -1
			}]
		}
	}
]);
// src/data/events/ekonomi.ts
/** Kejadian ekonomi: tarif, pajak, tawaran, saingan, dan tagihan. */
var ekonomi_default = defineEvents([
	{
		id: "eko_tarif_listrik_naik",
		cat: "ekonomi",
		weight: 4,
		cooldown: 120,
		world: {
			noFlag: "listrik_naik",
			minDay: 15
		},
		from: "PLN",
		text: "Pemberitahuan: tarif dasar listrik golongan rumah tangga mengalami penyesuaian per bulan ini. Token dan tagihan akan terasa lebih mahal.",
		choices: [
			{
				label: "Naikkan uang sewa Rp50 ribu per kamar",
				outcomes: [{
					w: 2,
					result: "Penghuni bersungut tapi paham, tarif listrik memang naik semua. Kas tertolong.",
					fx: [
						{
							t: "money",
							v: 3e5
						},
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "flag",
							key: "listrik_naik",
							days: 60
						}
					]
				}, {
					w: 1,
					result: "Ada yang protes keras dan mengancam pindah ke kost murah di sebelah.",
					fx: [
						{
							t: "money",
							v: 3e5
						},
						{
							t: "sat",
							to: "all",
							v: -10
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "flag",
							key: "listrik_naik",
							days: 60
						}
					]
				}]
			},
			{
				label: "Tanggung sendiri dulu, jangan naikkan sewa",
				outcomes: [{
					result: "Penghuni lega dan memuji. Tapi kas bulanan jadi lebih tipis.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "flag",
						key: "listrik_naik",
						days: 60
					}]
				}]
			},
			{
				label: "Ajak penghuni hemat listrik, pasang lampu LED",
				cost: 25e4,
				outcomes: [{
					result: "Lampu LED terpasang dan anak kost mulai matikan kipas saat keluar. Tagihan sedikit ketolong.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -1
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "hemat_listrik_bareng"
						},
						{
							t: "flag",
							key: "listrik_naik",
							days: 45
						}
					]
				}]
			}
		],
		ignore: {
			result: "Kamu tidak sempat menanggapi. Tagihan bulan itu mengejutkan dan kas tergerus.",
			fx: [{
				t: "money",
				v: -25e4
			}, {
				t: "flag",
				key: "listrik_naik",
				days: 60
			}]
		}
	},
	{
		id: "eko_pemadaman_bergilir",
		cat: "ekonomi",
		weight: 3,
		cooldown: 90,
		expire: 1,
		world: {
			noFlag: "mati_listrik",
			season: [
				"kemarau",
				"ramadan",
				"lebaran"
			]
		},
		from: "PLN",
		text: "Pemberitahuan: pemadaman bergilir wilayah gang kalian karena perbaikan gardu. Perkiraan padam 6 jam, mulai pukul 10 pagi.",
		choices: [
			{
				label: "Sewa genset kecil untuk kost",
				cost: 3e5,
				outcomes: [{
					result: "Genset berdengung seharian tapi lampu dan kipas tetap hidup. Anak kost bersorak.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Bagikan senter dan lilin, minta anak kost nongkrong di luar",
				cost: 4e4,
				outcomes: [{
					w: 2,
					result: "Anak kost nongkrong di teras sambil ngopi dan main kartu. Malah jadi akrab.",
					fx: [{
						t: "bond",
						to: "all",
						v: 4,
						kind: "mati_lampu_akrab"
					}, {
						t: "sat",
						to: "all",
						v: -1
					}]
				}, {
					w: 1,
					result: "Gerah banget dan lilin hampir bikin kebakaran kecil. Ada yang marah.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "stress",
							to: "all",
							v: 4
						},
						{
							t: "flag",
							key: "mati_listrik",
							days: 1
						}
					]
				}]
			},
			{
				label: "Biarkan saja, nanti juga nyala lagi",
				outcomes: [{
					result: "Anak kost kepanasan dan HP lowbatt. Ada yang pindah kerja ke kafe.",
					fx: [{
						t: "sat",
						to: "all",
						v: -6
					}, {
						t: "flag",
						key: "mati_listrik",
						days: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Listrik padam seharian dan tak ada yang siap. Penghuni mengeluh keras ke pengurus kost.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -7
				},
				{
					t: "flag",
					key: "mati_listrik",
					days: 2
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "eko_pajak_pbb_tahunan",
		cat: "ekonomi",
		weight: 5,
		cooldown: 200,
		world: { months: [
			8,
			9,
			10
		] },
		from: "Bapenda (via Pak RT)",
		text: "Surat tagihan PBB tahun ini sudah turun dari kelurahan. Jatuh tempo akhir bulan. Nilainya naik karena NJOP dinilai ulang.",
		choices: [
			{
				label: "Lunasi sekarang, dapat potongan",
				cost: 28e5,
				outcomes: [{
					result: "Lunas di loket, ada potongan kecil. Selembar bukti masuk map, tenang sudah.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Bayar mepet jatuh tempo, nunggu uang sewa masuk",
				outcomes: [{
					w: 2,
					result: "Terbayar dua hari sebelum deadline sambil deg-degan. Kas sempat tipis banget.",
					fx: [{
						t: "money",
						v: -3e6
					}]
				}, {
					w: 1,
					result: "Kelewat tanggal dan kena denda Rp200 ribu. Petugas menegur sopan.",
					fx: [{
						t: "money",
						v: -32e5
					}, {
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Ajukan keberatan karena dianggap naiknya tak wajar",
				outcomes: [{
					w: 1,
					result: "Keberatan diterima dan nilai diturunkan lumayan. Tapi urusan birokrasinya lama.",
					fx: [{
						t: "money",
						v: -22e5
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}, {
					w: 2,
					result: "Keberatan ditolak, kamu tetap membayar penuh plus ongkos ngurus.",
					fx: [{
						t: "money",
						v: -31e5
					}]
				}]
			}
		],
		ignore: {
			result: "Surat PBB tertimbun di laci. Denda ikut membengkak sebelum kamu sadar.",
			fx: [{
				t: "money",
				v: -35e5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "eko_tagihan_pdam_membengkak",
		cat: "ekonomi",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 3 },
		boost: [{
			world: { season: "kemarau" },
			mult: 1.5
		}],
		from: "PDAM",
		text: "Tagihan air kost bulan ini membengkak hampir dua kali lipat dari biasanya. Meteran terbaca di atas 60 kubik. Mohon dicek kemungkinan kebocoran.",
		choices: [
			{
				label: "Panggil tukang cek pipa dan meteran",
				cost: 2e5,
				outcomes: [{
					w: 2,
					result: "Ketemu pipa bocor di bawah lantai. Diperbaiki, tagihan bulan depan akan normal.",
					fx: [{
						t: "room",
						to: "all",
						field: "condition",
						v: 4
					}, {
						t: "money",
						v: -3e5
					}]
				}, {
					w: 1,
					result: "Pipa aman. Ternyata anak kost cuci motor dan baju pakai air kost terus. Kamu perlu menegur.",
					fx: [{
						t: "money",
						v: -45e4
					}, {
						t: "sat",
						to: "all",
						v: -3
					}]
				}]
			},
			{
				label: "Pasang aturan hemat air dan tempel pengumuman",
				outcomes: [{
					result: "Anak kost dengar-dengar saja. Sebagian patuh, sebagian cuek. Tagihan turun sedikit.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "money",
						v: -35e4
					}]
				}]
			},
			{
				label: "Bayar saja dan anggap biaya operasional",
				outcomes: [{
					result: "Tagihan dilunasi tanpa banyak tanya. Kas menipis tapi urusan cepat selesai.",
					fx: [{
						t: "money",
						v: -7e5
					}]
				}]
			}
		],
		ignore: {
			result: "Tagihan menumpuk dan kena denda. PDAM mengirim surat peringatan.",
			fx: [{
				t: "money",
				v: -9e5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "eko_investor_tawar_kerjasama",
		cat: "ekonomi",
		weight: 3,
		cooldown: 120,
		world: {
			minDay: 30,
			minRep: 40,
			minTenants: 3
		},
		from: "Pak Hendra (investor properti)",
		text: "Selamat siang {bu}. Saya lihat kost Anda kelolaannya bagus. Saya mau ajak kerja sama renovasi lantai atas jadi 3 kamar tambahan, bagi hasil 60:40. Berminat?",
		choices: [
			{
				label: "Tanda tangan kerja sama, siapkan modal awal Rp5 juta",
				cost: 5e6,
				outcomes: [{
					result: "Kontrak diteken. Pak Hendra janji mulai kerja minggu depan, tapi proyek akan mengubah suasana kost.",
					fx: [{
						t: "stress",
						to: "all",
						v: 4
					}, {
						t: "chain",
						id: "eko_investor_proyek_berjalan",
						days: 10
					}]
				}]
			},
			{
				label: "Minta waktu baca kontrak dulu, konsultasi ke kenalan",
				outcomes: [{
					w: 2,
					result: "Pak Hendra bersedia menunggu. Kenalanmu menemukan beberapa pasal merugikan dan kontrak direvisi.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "chain",
						id: "eko_investor_tawar_ulang",
						days: 8
					}]
				}, {
					w: 1,
					result: "Pak Hendra tersinggung dan hilang tanpa kabar.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Tolak, kost ini mau dikelola sendiri",
				outcomes: [{
					result: "Pak Hendra pamit sopan. Hidup berjalan seperti biasa tanpa risiko.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Tawaran tak dijawab. Pak Hendra mencatat bahwa kamu bukan orang yang responsif.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "eko_investor_proyek_berjalan",
		cat: "ekonomi",
		chain: true,
		weight: 1,
		from: "Pak Hendra (investor properti)",
		text: "Proyek lantai atas sudah berjalan, tapi anggaran meleset: butuh tambahan Rp3 juta untuk plafon dan instalasi listrik. Penghuni juga mulai ngeluh debu.",
		choices: [{
			label: "Tambah modal Rp3 juta supaya rampung cepat",
			cost: 3e6,
			outcomes: [{
				result: "Proyek selesai tepat waktu dan tiga kamar baru cakep. Bagi hasil pertama masuk dan penghuni lega.",
				fx: [
					{
						t: "money",
						v: 25e5
					},
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 3
					}
				]
			}]
		}, {
			label: "Minta pengembangnya menanggung sebagian",
			outcomes: [{
				w: 1,
				result: "Pak Hendra setuju menanggung setengah. Proyek jalan, tapi bagi hasilmu dipotong.",
				fx: [{
					t: "money",
					v: -15e5
				}, {
					t: "rep",
					v: 1
				}]
			}, {
				w: 1,
				result: "Terjadi cekcok dan proyek mandek berminggu-minggu. Debu dan bising bikin penghuni kesal.",
				fx: [{
					t: "sat",
					to: "all",
					v: -8
				}, {
					t: "rep",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Proyek terhenti dan puing menumpuk di lantai atas. Penghuni protes.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -8
				},
				{
					t: "rep",
					v: -2
				},
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -12
				}
			]
		}
	},
	{
		id: "eko_investor_tawar_ulang",
		cat: "ekonomi",
		chain: true,
		weight: 1,
		from: "Pak Hendra (investor properti)",
		text: "Pak Hendra datang lagi dengan tawaran revisi: bagi hasil 50:50, dengan jaminan pembelian ulang kamar. Katanya itu penawaran terakhir.",
		choices: [{
			label: "Terima kontrak revisi, bayar Rp4 juta",
			cost: 4e6,
			outcomes: [{
				result: "Kontrak diteken dengan pasal lebih aman. Renovasi dimulai minggu depan.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "stress",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tetap tolak",
			outcomes: [{
				result: "Pak Hendra mengangguk dan pergi. Kamu sedikit ragu apa kesempatan ini terlewat.",
				fx: [{
					t: "sat",
					to: "all",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Tawaran basi begitu saja. Pak Hendra mencari kost lain untuk diajak kerja sama.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "eko_tawaran_beli_kost_makelar",
		cat: "ekonomi",
		weight: 2,
		cooldown: 150,
		world: { minDay: 60 },
		from: "Makelar tanah (Pak Bambang)",
		text: "{bu}, ada klien yang mau beli tanah dan bangunan kost ini. Dia kasih harga Rp1,2 miliar tunai. Jarang-jarang lho tawaran segini di gang sepadat ini.",
		choices: [
			{
				label: "Minta waktu mikir, tanya tetangga tentang harga pasar",
				outcomes: [{
					w: 2,
					result: "Ternyata harga pasar jauh lebih tinggi. Makelar itu hanya ingin untung besar. Kamu tidak jadi jual.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}, {
					w: 1,
					result: "Harga memang wajar, tapi kamu belum siap. Kamu menolak sopan.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}]
				}]
			},
			{
				label: "Tolak, kost ini sumber penghasilan utama",
				outcomes: [{
					result: "Makelar menghela napas. Penghuni lega saat tahu kost tidak dijual.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Sebar kabar kalau kamu menimbang jual, biar ada penawar lain",
				outcomes: [{
					w: 1,
					result: "Datang penawar baru dan harga naik sedikit. Tapi penghuni resah mengira kost akan tutup.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -8
						},
						{
							t: "stress",
							to: "all",
							v: 6
						},
						{
							t: "money",
							v: 5e5
						}
					]
				}, {
					w: 2,
					result: "Kabar jual tersebar dan beberapa penghuni langsung cari kost lain.",
					fx: [{
						t: "sat",
						to: "all",
						v: -10
					}, {
						t: "rep",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Makelar menunggu dan akhirnya menjual penawaran ke kost sebelah. Tak ada akibat langsung.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "eko_harga_bahan_bangunan_naik",
		cat: "ekonomi",
		weight: 5,
		cooldown: 90,
		world: { roomCondBelow: 70 },
		from: "Toko bangunan Pak Haji",
		text: "{bu}, mohon info: harga semen, cat, dan pipa PVC naik minggu ini. Kalau mau perbaikan kost, mending beli sekarang sebelum naik lagi.",
		choices: [
			{
				label: "Belanja banyak sekarang buat stok perbaikan",
				cost: 12e5,
				outcomes: [{
					result: "Stok semen dan cat ditimbun di gudang. Perbaikan berikutnya jadi lebih murah dan cepat.",
					fx: [{
						t: "room",
						to: "all",
						field: "condition",
						v: 8
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Beli seperlunya saja untuk kerusakan paling parah",
				cost: 35e4,
				outcomes: [{
					result: "Kerusakan terparah ditutup. Sisanya menunggu harga turun.",
					fx: [{
						t: "room",
						to: "all",
						field: "condition",
						v: 4
					}]
				}]
			},
			{
				label: "Tunda semua perbaikan sampai harga turun",
				outcomes: [{
					w: 1,
					result: "Harga memang turun sebulan kemudian. Kamu untung.",
					fx: [{
						t: "sat",
						to: "all",
						v: -2
					}, {
						t: "money",
						v: 2e5
					}]
				}, {
					w: 2,
					result: "Harga justru naik lagi dan kerusakan makin parah.",
					fx: [{
						t: "room",
						to: "all",
						field: "condition",
						v: -6
					}, {
						t: "sat",
						to: "all",
						v: -4
					}]
				}]
			}
		],
		ignore: {
			result: "Info tak dibalas. Harga makin naik dan perbaikan nanti lebih mahal.",
			fx: [{
				t: "money",
				v: -2e5
			}]
		}
	},
	{
		id: "eko_saingan_banting_harga",
		cat: "ekonomi",
		weight: 5,
		cooldown: 90,
		world: {
			noFlag: "saingan_diskon",
			minOccupancy: .2
		},
		from: "system",
		text: "Kost saingan di ujung gang pasang spanduk besar: \"Diskon sewa 20% bulan ini, gratis WiFi!\". Calon penghuni mulai bertanya apakah kost ini bisa menyamai.",
		choices: [
			{
				label: "Ikut kasih diskon sewa 10% untuk penghuni baru",
				outcomes: [{
					result: "Calon penghuni tetap ada, tapi pemasukan per kamar turun. Penghuni lama iri dengan harga baru.",
					fx: [
						{
							t: "money",
							v: -4e5
						},
						{
							t: "sat",
							to: "all",
							v: -3
						},
						{
							t: "flag",
							key: "x_saingan_diskon_ikut",
							days: 30
						}
					]
				}]
			},
			{
				label: "Pertahankan harga, tonjolkan kualitas dan keamanan kost",
				outcomes: [{
					w: 2,
					result: "Penghuni lama setia. Prospek baru sedikit turun, tapi kualitas jadi andalan.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "flag",
						key: "saingan_diskon",
						days: 21
					}]
				}, {
					w: 1,
					result: "Calon penghuni banyak lari ke saingan. Sepi cukup lama.",
					fx: [{
						t: "flag",
						key: "saingan_diskon",
						days: 30
					}, {
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Kirim penghuni terbaik untuk tanya-tanya ke kost saingan",
				outcomes: [{
					result: "Ternyata saingan cuma diskon untuk satu kamar kecil. Kamu tak jadi panik, tapi sedikit malu menyuruh-nyuruh penghuni.",
					fx: [{
						t: "bond",
						to: "all",
						v: 3,
						kind: "jadi_mata_mata"
					}, {
						t: "sat",
						to: "all",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Kamu terlambat bereaksi dan calon penghuni lari ke saingan.",
			fx: [{
				t: "flag",
				key: "saingan_diskon",
				days: 30
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "eko_tukang_galon_naik_harga",
		cat: "ekonomi",
		weight: 6,
		cooldown: 80,
		world: { minTenants: 2 },
		from: "Bang Udin (tukang galon)",
		text: "Maaf {bu}, harga galon naik jadi Rp22 ribu per galon karena agen juga naik. Saya nggak enak, tapi terpaksa. Mau lanjut langganan?",
		choices: [
			{
				label: "Terima harga baru, tetap langganan Bang Udin",
				outcomes: [{
					result: "Bang Udin berterima kasih dan janji antar tepat waktu. Penghuni kaget harganya, tapi air selalu tersedia.",
					fx: [{
						t: "money",
						v: -15e4
					}, {
						t: "bond",
						to: "all",
						v: 2,
						kind: "galon_langganan"
					}]
				}]
			},
			{
				label: "Cari agen galon lain yang lebih murah",
				outcomes: [{
					w: 2,
					result: "Dapat agen lain Rp19 ribu. Hemat, tapi antarnya sering telat dan dua kali galon bocor.",
					fx: [{
						t: "money",
						v: 1e5
					}, {
						t: "sat",
						to: "all",
						v: -4
					}]
				}, {
					w: 1,
					result: "Agen lain ternyata galonnya isi ulang abal-abal. Dua penghuni diare.",
					fx: [{
						t: "sick",
						to: "all",
						days: 2
					}, {
						t: "rep",
						v: -2
					}]
				}]
			},
			{
				label: "Pasang dispenser besar dan beli air isi ulang bersama",
				cost: 35e4,
				outcomes: [{
					result: "Penghuni patungan beli isi ulang. Hemat jangka panjang, tapi sering ribut siapa yang giliran angkat.",
					fx: [{
						t: "sat",
						to: "all",
						v: -1
					}, {
						t: "bond",
						to: "all",
						v: 2,
						kind: "patungan_air"
					}]
				}]
			}
		],
		ignore: {
			result: "Tak ada jawaban. Bang Udin tetap antar galon dengan harga baru dan kamu baru sadar saat tagihan datang.",
			fx: [{
				t: "money",
				v: -2e5
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "eko_tawaran_kredit_bank_kur",
		cat: "ekonomi",
		weight: 4,
		cooldown: 120,
		world: {
			minDay: 45,
			minTenants: 3,
			minRep: 30
		},
		from: "Bank (Mbak Dewi, marketing KUR)",
		text: "Selamat siang {bu}, kami dari bank. Kost Anda layak untuk KUR plafon Rp25 juta, bunga 6% setahun. Bisa dipakai renovasi atau tambah kamar. Mau survei?",
		choices: [
			{
				label: "Ambil KUR untuk renovasi kamar",
				outcomes: [{
					w: 2,
					result: "Pinjaman cair setelah survei. Modal renovasi aman, tapi angsuran bulanan menunggu.",
					fx: [{
						t: "loan",
						v: 25e6,
						months: 24,
						rate: .005
					}, {
						t: "stress",
						to: "all",
						v: 2
					}]
				}, {
					w: 1,
					result: "Survei lama dan syarat bertambah. Cairnya telat sebulan, tapi akhirnya ada.",
					fx: [{
						t: "loan",
						v: 2e7,
						months: 24,
						rate: .005
					}]
				}]
			},
			{
				label: "Ambil KUR kecil Rp10 juta saja",
				outcomes: [{
					result: "Cair dalam seminggu dan angsuran ringan. Cukup untuk perbaikan penting.",
					fx: [{
						t: "loan",
						v: 1e7,
						months: 12,
						rate: .005
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Tolak, nggak mau berutang",
				outcomes: [{
					result: "Mbak Dewi pamit sopan. Kamu tenang karena tak ada beban cicilan.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}, {
						t: "rep",
						v: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Tawaran lewat begitu saja. Mbak Dewi menutup berkasmu.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "eko_promo_wifi_provider",
		cat: "ekonomi",
		weight: 6,
		cooldown: 90,
		world: { minTenants: 3 },
		from: "Sales provider WiFi (Mas Rendi)",
		text: "Permisi {bu}, kami lagi promo pasang WiFi fiber 50 Mbps khusus kost: Rp300 ribu per bulan, gratis instalasi bulan ini. Penghuni pasti suka.",
		choices: [
			{
				label: "Pasang WiFi fiber untuk seluruh kost",
				cost: 3e5,
				outcomes: [{
					w: 3,
					result: "Internet ngebut dan penghuni senang. Prospek kamar kosong naik karena WiFi jadi nilai jual.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 7
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "flag",
							key: "promo",
							days: 14
						}
					]
				}, {
					w: 1,
					result: "Pasangnya molor dan sinyal ujung kamar putus-putus. Penghuni tetap protes.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Tawarkan penghuni patungan WiFi",
				outcomes: [{
					result: "Sebagian setuju, sebagian tidak. Yang setuju senang, yang menolak iri. Ada gesekan kecil.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}, {
						t: "bond",
						to: "all",
						v: -2,
						kind: "patungan_wifi_ribut"
					}]
				}]
			},
			{
				label: "Tolak, penghuni bisa pakai kuota masing-masing",
				outcomes: [{
					result: "Penghuni kerja online agak keberatan, tapi hemat bagimu.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Promo habis, sales pindah ke kost lain. Penghuni masih ngeluh sinyal lemot.",
			fx: [{
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "eko_koperasi_keliling_penagih",
		cat: "ekonomi",
		weight: 4,
		cooldown: 90,
		world: { minTenants: 2 },
		subject: { tenant: { maxCash: 6e5 } },
		from: "Koperasi Keliling (Bu Heni)",
		text: "Selamat siang {bu}. Saya dari koperasi simpan pinjam keliling. {name} punya cicilan yang belum dibayar dan katanya rumahnya di sini. Boleh bertemu?",
		choices: [
			{
				label: "Antar ke {name} dan biarkan mereka bicara empat mata",
				outcomes: [{
					w: 2,
					result: "{name} cicil sebagian dan janji sisanya minggu depan. Bu Heni sopan dan pergi.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 4
					}, {
						t: "tenantCash",
						to: "subject",
						v: -2e5
					}]
				}, {
					w: 1,
					result: "{name} malu dan marah karena dibawa ke depan penghuni lain.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "dibuka_utangnya"
					}]
				}]
			},
			{
				label: "Bilang {name} sedang keluar dan titip pesan",
				outcomes: [{
					result: "Bu Heni mengangguk. {name} berterima kasih karena tidak dipermalukan, tapi utang tetap harus dibayar.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "melindungi_privasi"
					}, {
						t: "stress",
						to: "subject",
						v: 2
					}]
				}]
			},
			{
				label: "Tegaskan kost bukan tempat menagih utang",
				outcomes: [{
					result: "Bu Heni pergi tanpa bantahan. Penghuni lega kost tak dijadikan sarang penagih.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Bu Heni menunggu di pagar dan menyapa semua yang lewat. {name} jadi malu, keluar kamar pun ogah.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 7
			}, {
				t: "sat",
				to: "subject",
				v: -5
			}]
		}
	}
]);
// src/data/events/ekspansi.ts
var ekspansi_default = defineEvents([
	{
		id: "ekp_token_bunyi_malam",
		cat: "ekonomi",
		weight: 5,
		world: {
			lowSupply: true,
			minTenants: 1
		},
		subject: { tenant: true },
		text: "Jam dua pagi, {bu}! {name} kirim pesan gara-gara meteran token koridor bunyi \"tit-tit-tit\" terus sampai susah tidur di {room}.",
		choices: [{
			label: "Langsung belikan pulsa token listrik malam ini",
			cost: 1e5,
			outcomes: [{
				result: "Alarm meteran langsung diam. {name} berterima kasih dan bisa tidur nyenyak.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "sigap_token"
				}]
			}]
		}, {
			label: "Minta {name} tekan tombol senyap dulu sampai pagi",
			outcomes: [{
				result: "Bunyi berhenti sementara, meski penghuni sempat khawatir listrik padam.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -3
				}, {
					t: "stress",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Meteran terus berbunyi sampai subuh dan membangunkan penghuni lain.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "ekp_token_darurat_patungan",
		cat: "ekonomi",
		weight: 4,
		world: {
			lowSupply: true,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, listrik pompa air mendadak melemah karena token utama menipis. {name} mengusulkan pakai promo e-wallet yang lagi diskon.",
		choices: [{
			label: "Transfer uang ke {name} biar sekalian isi nominal besar",
			cost: 18e4,
			outcomes: [{
				result: "Token masuk cepat ditambah cashback kecil yang bikin semua senang.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "bantu_token"
				}]
			}]
		}, {
			label: "Pakai cara biasa lewat minimarket besok pagi",
			outcomes: [{
				result: "Pompa air agak pelan malam ini tapi besok kembali normal.",
				fx: [{
					t: "sat",
					to: "all",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Pompa air sempat mati dan penghuni mengeluh bak mandi kosong.",
			fx: [{
				t: "sat",
				to: "all",
				v: -6
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ekp_galon_habis_tengah_malam",
		cat: "penghuni",
		weight: 5,
		world: {
			lowSupply: true,
			minTenants: 1
		},
		subject: { tenant: true },
		text: "{bu}, {sorry} banget, {name} baru pulang lembur dan dispenser air minum sudah kosong total. Warung langganan sudah tutup.",
		choices: [{
			label: "Kirim air kemasan botolan dari stok pribadi sementara",
			cost: 4e4,
			outcomes: [{
				result: "{name} lega bisa minum hangat sebelum tidur.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 6,
					kind: "kirim_air"
				}]
			}]
		}, {
			label: "Arahkan beli di minimarket 24 jam ujung jalan",
			outcomes: [{
				result: "{name} agak capek jalan lagi keluar kost tengah malam.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -4
				}, {
					t: "stress",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "{name} harus merebus air keran tengah malam dan merasa kost kurang terurus.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ekp_galon_borongan_murah",
		cat: "ekonomi",
		weight: 4,
		world: { minTenants: 2 },
		from: "Depo Air Bersih",
		text: "Depo air dekat {kost} menawarkan paket isi ulang 6 galon sekaligus dengan harga miring plus gratis cuci dispenser.",
		choices: [{
			label: "Ambil paket borongan sekalian bersihkan dispenser",
			cost: 9e4,
			outcomes: [{
				result: "Air terasa lebih segar dan area pantry jadi lebih bersih.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}, {
			label: "Cukup pesan rutin seperti biasa",
			outcomes: [{
				result: "Pengiriman berjalan normal tanpa tambahan biaya.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Penawaran lewat begitu saja dan harga depo kembali normal.",
			fx: [{
				t: "stress",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "ekp_gas_elpiji_langka",
		cat: "ekonomi",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, pangkalan gas sekitar lagi antre panjang sampai siang. {name} bilang kompor dapur bersama hampir kehabisan gas.",
		choices: [{
			label: "Beli tabung cadangan di agen agak jauh walau selisih sedikit",
			cost: 75e3,
			outcomes: [{
				result: "Dapur tetap menyala dan anak kost bisa sarapan hangat seperti biasa.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Sediakan sarapan nasi bungkus pagi ini sambil tunggu kiriman",
			cost: 6e4,
			outcomes: [{
				result: "Penghuni malah senang dapat traktiran sarapan dari {bu}.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "bond",
					to: "all",
					v: 4,
					kind: "sarapan_gratis"
				}]
			}]
		}],
		ignore: {
			result: "Pagi hari penghuni tidak bisa masak air dan memilih jajan di luar.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "ekp_regulator_gas_bocor",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}, {name} mencium bau gas samar dekat kompor dapur bersama. Karet selang regulatornya kelihatan sudah getas.",
		choices: [{
			label: "Segera ganti regulator SNI dan selang baru hari ini",
			cost: 12e4,
			outcomes: [{
				result: "Bau gas hilang tuntas. Penghuni merasa aman tinggal di {kost}.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Ganti karet seal-nya saja dan pantau semalaman",
			cost: 25e3,
			outcomes: [{
				result: "Bau berkurang, meski sebagian penghuni tetap waswas.",
				fx: [{
					t: "stress",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Dapur terpaksa dimatikan seharian karena tidak ada yang berani menyalakan kompor.",
			fx: [{
				t: "sat",
				to: "all",
				v: -6
			}, {
				t: "stress",
				to: "all",
				v: 6
			}]
		}
	},
	{
		id: "ekp_kurir_galon_salah",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "Kurir galon baru salah taruh 3 galon penuh di depan {room}. {name} bingung menanyakan apakah {bu} memang pesan tambahan.",
		choices: [{
			label: "Beli sekalian sebagai stok ekstra mumpung sudah diantar",
			cost: 6e4,
			outcomes: [{
				result: "Kurir lega tidak kena tegur, stok air kost jadi makin aman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Kembalikan baik-baik karena alamatnya keliru ke gang sebelah",
			outcomes: [{
				result: "Kurir mengucap terima kasih atas kejujuran {bu} dan {name}.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 3,
					kind: "jujur_galon"
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Galon dibiarkan di teras sampai kurir balik mencarinya sore hari.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}]
		}
	},
	{
		id: "ekp_lampu_koridor_kedip",
		cat: "perbaikan",
		weight: 5,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}, lampu koridor dekat tangga mulai berkedip-kedip seperti film horor. {name} bilang jadi agak ngeri lewat malam-malam.",
		choices: [{
			label: "Ganti dengan lampu LED terang dan cek saklarnya",
			cost: 65e3,
			outcomes: [{
				result: "Koridor kembali terang benderang dan hemat listrik.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}, {
			label: "Kencangkan fiting lampunya dulu sementara",
			outcomes: [{
				result: "Kedipan sempat reda beberapa hari sebelum perlu diganti lagi.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Lampu akhirnya mati total dan selasar menjadi gelap.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 3
			}]
		}
	},
	{
		id: "ekp_dispenser_kerak",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, {name} melihat penampung air di dispenser bersama mulai berlumut tipis karena jarang dikuras menyeluruh.",
		choices: [{
			label: "Kuras, sikat bersih, dan sterilkan dispenser hari ini",
			cost: 35e3,
			outcomes: [{
				result: "Air minum kembali higienis. Anak kost tenang menggunakannya.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 3
				}]
			}]
		}, {
			label: "Ajak penghuni bersih-bersih bareng akhir pekan ini",
			outcomes: [{
				result: "Pekerjaan cepat beres sambil ngobrol santai di teras.",
				fx: [{
					t: "bond",
					to: "all",
					v: 3,
					kind: "gotong_royong_dispenser"
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Penghuni enggan memakai air dispenser dan memilih beli air sendiri.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "ekp_kompor_meletup",
		cat: "perbaikan",
		weight: 3,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}, tungku kiri kompor dapur susah menyala dan sempat meletup kecil saat {name} mau goreng telur.",
		choices: [{
			label: "Panggil teknisi servis kompor bersihkan spuyernya",
			cost: 85e3,
			outcomes: [{
				result: "Api kompor kembali biru merata dan aman dipakai.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}]
			}]
		}, {
			label: "Pasang catatan pakai tungku kanan dulu untuk sementara",
			outcomes: [{
				result: "Penghuni harus bergantian lebih lama saat jam makan.",
				fx: [{
					t: "sat",
					to: "all",
					v: -3
				}, {
					t: "stress",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Tungku kanan ikut tersumbat jelaga karena dipakai terus-menerus.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ekp_proyek_debu_tetangga",
		cat: "sosial",
		weight: 4,
		world: {
			minRooms: 7,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "Sejak kamar tambahan di {kost} dibangun, tetangga sebelah menyapa soal debu semen tipis yang sempat terbang ke halaman mereka.",
		choices: [{
			label: "Kirim bingkisan kue dan suruh tukang sapu halaman mereka",
			cost: 12e4,
			outcomes: [{
				result: "Tetangga tersenyum lebar dan ikut memuji keramahan {bu}.",
				fx: [{
					t: "rep",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Pasang jaring penahan debu tambahan di sisi kost",
			cost: 16e4,
			outcomes: [{
				result: "Debu berkurang drastis dan halaman kost ikut rapi.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Tetangga agak cemberut melihat debu semen di pot tanaman mereka.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "ekp_pasir_tumpah_gang",
		cat: "perbaikan",
		weight: 4,
		world: {
			minRooms: 7,
			minTenants: 1
		},
		subject: { tenant: true },
		text: "Sisa material kerikil proyek kamar kemarin masih agak memakan bahu jalan gang, {name} hampir terpeleset saat keluar bawa motor.",
		choices: [{
			label: "Bayar tenaga harian angkut bersih semua sisa material",
			cost: 11e4,
			outcomes: [{
				result: "Jalan depan {kost} kembali mulus dan aman dilalui motor.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Ratakan dulu ke sudut lahan parkir supaya tidak menghalangi",
			outcomes: [{
				result: "Akses jalan aman, meski sudut halaman agak berpasir.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -2
				}, {
					t: "sat",
					to: "subject",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Ketua RT menegur soal sisa pasir di pinggir saluran air.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "ekp_sisa_keramik_diskon",
		cat: "ekonomi",
		weight: 4,
		world: {
			minRooms: 7,
			minTenants: 1
		},
		from: "Toko Bangunan",
		text: "Toko bangunan langganan menawarkan sisa cat pelapis anti-bocor dan keramik cadangan dengan diskon 40% buat perawatan kamar baru.",
		choices: [{
			label: "Borong cat anti-bocor dan lapisi dinding kost",
			cost: 35e4,
			outcomes: [{
				result: "Semua kamar jadi lebih tahan lembap dan kondisinya naik.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 8
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Simpan saja kontaknya untuk perbaikan mendatang",
			outcomes: [{
				result: "Kas kost tetap utuh untuk kebutuhan bulanan.",
				fx: [{
					t: "stress",
					to: "all",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Promo habis diambil kontraktor perumahan lain.",
			fx: [{
				t: "rep",
				v: 0
			}]
		}
	},
	{
		id: "ekp_rebutan_kamar_baru",
		cat: "penghuni",
		weight: 5,
		world: {
			minRooms: 7,
			minTenants: 2
		},
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, kamar baru yang catnya masih segar bikin {name} dan {other} sama-sama nanya apakah mereka boleh pindah ke sana duluan.",
		choices: [{
			label: "Dahulukan {name} karena sudah lebih lama nge-kost di sini",
			outcomes: [{
				result: "{name} senang dihargai kesetiaannya, {other} mengerti meski agak iri.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "prioritas_kamar"
				}, {
					t: "sat",
					to: "other",
					v: -3
				}]
			}]
		}, {
			label: "Adakan undian adil di depan semua penghuni",
			outcomes: [{
				result: "Keduanya menerima hasil undian dengan sportif.",
				fx: [{
					t: "rift",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Kamar baru akhirnya diisi pendaftar baru dan keduanya sama-sama diam.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}, {
				t: "sat",
				to: "other",
				v: -2
			}]
		}
	},
	{
		id: "ekp_tumpengan_kamar_anyar",
		cat: "sosial",
		weight: 4,
		world: {
			minRooms: 9,
			minTenants: 3
		},
		from: "Warga Gang",
		text: "Kamar kost kini makin banyak dan megah! Beberapa penghuni lama mengusulkan bikin selamatan kecil potong tumpeng untuk lantai baru.",
		choices: [{
			label: "Sponsori tumpengan bareng anak kost dan tetangga dekat",
			cost: 25e4,
			outcomes: [{
				result: "Suasana kost hangat sekali! Tetangga ikut mendoakan kost makin berkah.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 8
					},
					{
						t: "rep",
						v: 4
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 14
					}
				]
			}]
		}, {
			label: "Bagikan nasi kotak praktis saja ke seluruh penghuni",
			cost: 12e4,
			outcomes: [{
				result: "Semua penghuni senang menikmati makan malam gratis.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "selamatan_kecil"
				}]
			}]
		}],
		ignore: {
			result: "Pembangunan selesai tanpa acara, berjalan seperti hari biasa.",
			fx: [{
				t: "rep",
				v: 0
			}]
		}
	},
	{
		id: "ekp_tangga_lantai3_licin",
		cat: "perbaikan",
		weight: 5,
		world: {
			minRooms: 10,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, setelah musim lembap, anak tangga menuju lantai atas terasa agak licin saat dipakai sandal karet. {name} hampir kepleset tadi pagi.",
		choices: [{
			label: "Pasang karet anti-selip di setiap anak tangga",
			cost: 18e4,
			outcomes: [{
				result: "Tangga kini kesat dan aman naik-turun bahkan saat hujan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Sikat bersih lumut dan beri keset di ujung tangga",
			cost: 5e4,
			outcomes: [{
				result: "Tangga lebih aman, meski tetap perlu berhati-hati saat basah.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Penghuni lantai atas harus jalan ekstra pelan setiap turun tangga.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "ekp_tekanan_air_atas",
		cat: "perbaikan",
		weight: 5,
		world: {
			minRooms: 10,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, saat jam mandi pagi bareng-bareng, kucuran keran di lantai atas agak mengecil kata {name}.",
		choices: [{
			label: "Tambah pompa pendorong (booster) khusus lantai atas",
			cost: 65e4,
			outcomes: [{
				result: "Air langsung deras di semua lantai! Penghuni lantai atas puas.",
				fx: [{
					t: "sat",
					to: "all",
					v: 8
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 5
				}]
			}]
		}, {
			label: "Bersihkan saringan keran dan cek pipa tandon atas",
			cost: 9e4,
			outcomes: [{
				result: "Aliran air lumayan membaik untuk kebutuhan harian.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Air tetap kecil di jam sibuk dan memicu keluhan penghuni lantai atas.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ekp_salah_cat_tukang",
		cat: "perbaikan",
		weight: 3,
		world: {
			minRooms: 7,
			minTenants: 1
		},
		from: "Mandor Tukang",
		text: "{bu}, tukang baru salah campur kaleng cat sentuhan koridor sehingga ada satu sudut tembok yang belang sedikit.",
		choices: [{
			label: "Beli satu kaleng cat baru yang persis sama biar mulus",
			cost: 14e4,
			outcomes: [{
				result: "Koridor kembali seragam mulus tanpa belang sama sekali.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Tutup saja dengan papan mading pengumuman yang estetik",
			cost: 6e4,
			outcomes: [{
				result: "Malah jadi sudut informasi kost yang rapi dan berguna.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Sudut belang itu dibiarkan begitu saja dan sering dikomentari tamu.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ekp_tukang_lembur_malam",
		cat: "sosial",
		weight: 4,
		world: {
			minRooms: 7,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, suara bor pengerjaan kamar masih terdengar sampai lewat magrib. {name} butuh ketenangan buat rapat daring.",
		choices: [{
			label: "Hentikan kerja berisik tepat pukul lima sore",
			outcomes: [{
				result: "Rapat {name} berjalan mulus tanpa gangguan suara bor.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "stop_lembur"
				}]
			}]
		}, {
			label: "Pinjamkan kafe sekitar dengan voucher kopi buat {name}",
			cost: 5e4,
			outcomes: [{
				result: "Tukang tetap kelar target dan {name} tetap senang kerja di kafe.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 4
				}, {
					t: "stress",
					to: "subject",
					v: -3
				}]
			}]
		}],
		ignore: {
			result: "Suara bor baru selesai jam sembilan malam dan bikin penghuni jengkel.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "stress",
				to: "all",
				v: 5
			}]
		}
	},
	{
		id: "ekp_pemandangan_lantai3",
		cat: "penghuni",
		weight: 4,
		world: {
			minRooms: 10,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, sejak lantai 3 berdiri, balkon atas jadi tempat favorit {name} buat lihat matahari terbenam sambil minum teh sore.",
		choices: [{
			label: "Taruh dua kursi lipat nyaman dan pot tanaman di balkon atas",
			cost: 175e3,
			outcomes: [{
				result: "Balkon lantai 3 jadi spot santai idaman seluruh penghuni!",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Pasang tali jemuran lipat yang rapi biar tidak menghalangi pemandangan",
			cost: 7e4,
			outcomes: [{
				result: "Balkon tetap lega, bersih, dan fungsional.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Penghuni tetap suka duduk santai dengan alas seadanya.",
			fx: [{
				t: "sat",
				to: "subject",
				v: 1
			}]
		}
	},
	{
		id: "ekp_rombongan_kantor_utara",
		cat: "ekonomi",
		weight: 5,
		world: {
			unlockedNorth: true,
			minTenants: 1
		},
		from: "HRD Perusahaan Utara",
		text: "Sejak akses kawasan utara terbuka, kantor konsultan di sana mencari rekomendasi kost nyaman untuk pegawai barunya bulan depan.",
		choices: [{
			label: "Kirim brosur profil {kost} lengkap plus promo bulan pertama",
			cost: 15e4,
			outcomes: [{
				result: "Kantor langsung menempel brosur {kost} di papan info pegawai baru!",
				fx: [{
					t: "flag",
					key: "promo",
					days: 20
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Cukup titip kartu nama dan info kamar kosong",
			outcomes: [{
				result: "HRD mencatat kontak {kost} di daftar rujukan mereka.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Kesempatan promosi ke kantor utara terlewat begitu saja.",
			fx: [{
				t: "rep",
				v: 0
			}]
		}
	},
	{
		id: "ekp_kafe_hits_utara",
		cat: "sosial",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "Ada kedai kopi baru buka di perbatasan kawasan utara! {name} dan penghuni lain bilang penghuni yang kerja remote jadi makin betah di sini.",
		choices: [{
			label: "Ajak kerja sama voucher diskon minuman khusus anak {kost}",
			cost: 1e5,
			outcomes: [{
				result: "Penghuni bangga tinggal di {kost} dan betah makin lama.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Ikut mampir ngopi bareng anak kost sore ini",
			cost: 8e4,
			outcomes: [{
				result: "Suasana makin akrab dan santai antara {bu} dan penghuni.",
				fx: [{
					t: "bond",
					to: "all",
					v: 4,
					kind: "ngopi_utara"
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Penghuni nongkrong sendiri-sendiri di kedai baru itu.",
			fx: [{
				t: "sat",
				to: "subject",
				v: 2
			}]
		}
	},
	{
		id: "ekp_jalan_pintas_ojol",
		cat: "penghuni",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 1
		},
		subject: { tenant: true },
		text: "{bu}, gara-gara jalan tembus kawasan utara dibuka, pesan-antar makanan dan ojol masuk gang jauh lebih cepat kata {name}.",
		choices: [{
			label: "Sediakan meja kecil khusus titip paket & makanan di teras depan",
			cost: 95e3,
			outcomes: [{
				result: "Paket tak lagi tercecer dan gerbang kost tertata rapi.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}, {
			label: "Pasang papan penunjuk nomor kost yang lebih jelas dari jalan utara",
			cost: 55e3,
			outcomes: [{
				result: "Kurir tidak bingung cari alamat lagi.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Kurir masih sering menelpon penghuni untuk menanyakan patokan pagar.",
			fx: [{
				t: "stress",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "ekp_magang_perusahaan_utara",
		cat: "ekonomi",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 1
		},
		from: "Koordinator Magang",
		text: "Sekelompok peserta magang jangka pendek di kawasan utara mencari tempat tinggal sementara atau titipan referensi sekitar sini.",
		choices: [{
			label: "Bantu promosikan lewat jaringan alumni dan jaga kualitas kamar",
			cost: 12e4,
			outcomes: [{
				result: "Nama {kost} jadi buah bibir positif di kalangan anak magang utara.",
				fx: [{
					t: "flag",
					key: "viral",
					days: 10
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Terima secara reguler lewat proses pendaftaran biasa",
			outcomes: [{
				result: "Pendaftar baru tetap datang mengalir lewat saluran biasa.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Peserta magang memilih kost lain di blok seberang.",
			fx: [{
				t: "rep",
				v: 0
			}]
		}
	},
	{
		id: "ekp_macet_perempatan_utara",
		cat: "alam",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, sejak distrik utara ramai, suara klakson dari perempatan jam pulang kantor kadang terdengar sampai kamar depan {name}.",
		choices: [{
			label: "Tambahkan tanaman rimbun dan karet peredam di jendela depan",
			cost: 22e4,
			outcomes: [{
				result: "Suara klakson jauh lebih teredam dan teras tampak hijau.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "stress",
					to: "all",
					v: -4
				}]
			}]
		}, {
			label: "Bagikan penutup telinga busa untuk penghuni yang peka suara",
			cost: 45e3,
			outcomes: [{
				result: "Perhatian kecil {bu} bikin {name} tersenyum.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 5,
					kind: "peredam_suara"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Klakson sore hari membuat penghuni kamar depan sedikit lebih tegang.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "ekp_bazar_umkm_utara",
		cat: "sosial",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 2
		},
		from: "Panitia Bazar Utara",
		text: "Taman perbatasan kawasan utara mengadakan bazar kuliner UMKM akhir pekan ini dan mengajak warga Gang Mawar ikut meramaikan.",
		choices: [{
			label: "Ikut buka stan kecil & bagi kupon jajan ke penghuni",
			cost: 18e4,
			outcomes: [{
				result: "Stan laris manis! Kost makin dikenal hangat di kawasan.",
				fx: [
					{
						t: "money",
						v: 26e4
					},
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "rep",
						v: 3
					}
				]
			}]
		}, {
			label: "Datang meramaikan dan dukung acara warga",
			outcomes: [{
				result: "Silaturahmi dengan warga distrik utara terjalin akrab.",
				fx: [{
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Bazar berlalu meriah tanpa partisipasi dari {kost}.",
			fx: [{
				t: "sat",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "ekp_harga_tanah_naik",
		cat: "ekonomi",
		weight: 4,
		world: {
			unlockedNorth: true,
			minTenants: 1
		},
		from: "Notaris Kawasan",
		text: "Seiring terbukanya kawasan utara, taksiran nilai sewa komersial dan properti sekitar Gang Mawar ikut terkerek naik.",
		choices: [{
			label: "Rapikan papan nama depan & cat pagar biar makin berkelas",
			cost: 24e4,
			outcomes: [{
				result: "Penampilan {kost} langsung setara dengan gedung modern utara.",
				fx: [{
					t: "rep",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 4
				}]
			}]
		}, {
			label: "Fokus jaga kenyamanan penghuni lama agar tidak pindah",
			outcomes: [{
				result: "Penghuni merasa aman tak takut digusur harga mahal.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "jaga_harga"
				}]
			}]
		}],
		ignore: {
			result: "Kabar pasar berlalu begitu saja tanpa langkah khusus.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "ekp_pekerja_proyek_utara",
		cat: "keamanan",
		weight: 3,
		world: {
			unlockedNorth: true,
			minTenants: 1
		},
		subject: { tenant: true },
		text: "Malam hari mulai banyak lalu-lalang pekerja shift dari kawasan utara lewat gang. {name} merasa gerbang perlu penerangan ekstra.",
		choices: [{
			label: "Pasang lampu sensor gerak di atas gerbang utama",
			cost: 16e4,
			outcomes: [{
				result: "Setiap ada yang mendekat, teras langsung terang otomatis.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Nyalakan terus lampu teras sepanjang malam",
			outcomes: [{
				result: "Gerbang tetap terang dengan sedikit tambahan beban listrik.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "flag",
					key: "listrik_naik",
					days: 10
				}]
			}]
		}],
		ignore: {
			result: "Bagian depan gerbang agak temaram dan bikin penghuni pulang malam waspada.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ekp_staf_usul_kursus",
		cat: "ekonomi",
		weight: 5,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Karyawan Kost",
		text: "Karyawanmu mengusulkan ikut bengkel singkat manajemen kebersihan & layanan penghuni supaya kerja di {kost} makin cekatan.",
		choices: [{
			label: "Biayai pelatihan singkat akhir pekan ini",
			cost: 22e4,
			outcomes: [{
				result: "Karyawan pulang dengan teknik kerja baru dan semangat tinggi.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 8
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "rep",
						v: 2
					}
				]
			}]
		}, {
			label: "Ajak diskusi santai sambil berbagi tips langsung dari {bu}",
			cost: 4e4,
			outcomes: [{
				result: "Karyawan merasa dibimbing langsung dengan akrab.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Pekerjaan berjalan dengan pola lama seperti biasa.",
			fx: [{
				t: "rep",
				v: 0
			}]
		}
	},
	{
		id: "ekp_bagi_kue_lebaran",
		cat: "musiman",
		weight: 6,
		world: {
			season: ["ramadan", "lebaran"],
			minStaff: 1,
			minTenants: 1
		},
		from: "Karyawan Kost",
		text: "Menjelang Lebaran, karyawanmu membawa dua toples nastar buatan keluarganya untuk ditaruh di meja ruang tamu bagi semua penghuni yang belum mudik.",
		choices: [{
			label: "Balas dengan bingkisan sembako kecil untuk keluarga karyawan",
			cost: 15e4,
			outcomes: [{
				result: "Karyawan terharu dan anak kost riang menyantap nastar bareng.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Ucapkan terima kasih hangat dan nikmati bareng sore ini",
			outcomes: [{
				result: "Ruang tamu terasa hangat penuh kekeluargaan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 4,
					kind: "kue_lebaran"
				}]
			}]
		}],
		ignore: {
			result: "Kue diletakkan di meja dan pelan-pelan habis dimakan penghuni.",
			fx: [{
				t: "sat",
				to: "all",
				v: 2
			}]
		}
	},
	{
		id: "ekp_satpam_tangkap_maling",
		cat: "keamanan",
		weight: 4,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Penjaga Malam",
		text: "Dini hari tadi karyawan kost memergoki orang mencurigakan mengintip deretan motor di teras dan langsung mengusirnya sebelum sempat beraksi!",
		choices: [{
			label: "Beri uang apresiasi ekstra atas kesigapan malam itu",
			cost: 15e4,
			outcomes: [{
				result: "Karyawan makin waspada dan seluruh penghuni merasa sangat terlindungi.",
				fx: [{
					t: "sat",
					to: "all",
					v: 7
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Tambahkan gembok rantai cadangan di teras motor",
			cost: 8e4,
			outcomes: [{
				result: "Keamanan kendaraan penghuni meningkat signifikan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Berita sempat bikin penghuni deg-degan dan mengunci pintu ganda.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "ekp_tukang_sigap_bocor",
		cat: "perbaikan",
		weight: 4,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Petugas Perawatan",
		text: "Saat cek rutin pagi ini, karyawanmu langsung mendeteksi rembesan halus di sambungan pipa tandon sebelum sempat menetes ke plafon.",
		choices: [{
			label: "Sediakan lem pipa dan seal berkualitas agar langsung tuntas",
			cost: 7e4,
			outcomes: [{
				result: "Plafon selamat dari rembesan dan kondisi kost tetap prima.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 6
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Minta ditambal darurat dulu dan dipantau minggu ini",
			outcomes: [{
				result: "Kebocoran tertahan sementara waktu.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Rembesan dibiarkan dan mulai meninggalkan bercak tipis di plafon.",
			fx: [{
				t: "room",
				to: "all",
				field: "condition",
				v: -5
			}]
		}
	},
	{
		id: "ekp_kebersihan_vakum",
		cat: "perbaikan",
		weight: 4,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Petugas Kebersihan",
		text: "Petugas di {kost} mengusulkan beli penyedot debu portabel kecil biar bersih-bersih kolong kasur dan tirai jauh lebih cepat.",
		choices: [{
			label: "Belikan penyedot debu portabel untuk operasional kost",
			cost: 32e4,
			outcomes: [{
				result: "Semua sudut kamar bebas debu! Penghuni alergi debu sangat terbantu.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 10
				}, {
					t: "sat",
					to: "all",
					v: 5
				}]
			}]
		}, {
			label: "Belikan kemoceng panjang dan sapu baru dulu",
			cost: 55e3,
			outcomes: [{
				result: "Alat kebersihan lebih segar dengan biaya ringan.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Pembersihan tetap dilakukan dengan sapu lama yang sudah agak tipis.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -2
			}]
		}
	},
	{
		id: "ekp_pengelola_hemat_stok",
		cat: "ekonomi",
		weight: 4,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Staf Administrasi",
		text: "Karyawan kost rajin mencatat pemasok paling hemat untuk kebutuhan bulanan {kost} sehingga ada selisih anggaran belanja.",
		choices: [{
			label: "Catat sebagai efisiensi kas dan traktir es teh bareng tim",
			cost: 3e4,
			outcomes: [{
				result: "Kas kost tertolong efisiensi belanja dan tim makin kompak.",
				fx: [{
					t: "money",
					v: 18e4
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Alokasikan selisihnya untuk menambah cadangan perawatan",
			outcomes: [{
				result: "Kamar mendapat sentuhan perawatan ekstra tanpa menguras kas.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Catatan tersimpan di meja tanpa tindak lanjut berarti.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "ekp_staf_minta_cuti_mudik",
		cat: "musiman",
		weight: 5,
		world: {
			season: "lebaran",
			minStaff: 1,
			minTenants: 1
		},
		from: "Karyawan Kost",
		text: "{bu}, karyawanmu izin pulang kampung tiga hari saat Lebaran. Ia sudah menyiapkan jadwal beres-beres lebih dulu sebelum berangkat.",
		choices: [{
			label: "Izinkan mudik dengan tenang dan titip salam untuk keluarga",
			outcomes: [{
				result: "Karyawan berangkat senang dan penghuni mengerti suasana Lebaran.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Minta tetap siaga 1 hari lagi dengan tambahan uang lembur",
			cost: 15e4,
			outcomes: [{
				result: "Kost tetap terjaga penuh di puncak arus mudik.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Karyawan tetap berangkat mudik sesuai jadwal kampungnya dengan perasaan canggung.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -3
			}]
		}
	},
	{
		id: "ekp_pujian_tetangga_staf",
		cat: "sosial",
		weight: 4,
		world: {
			minStaff: 1,
			minTenants: 1
		},
		from: "Ketua RT",
		text: "Ketua RT mampir dan memuji karyawan {kost} yang ramah serta ikut menjaga selokan depan gang tetap bersih tiap pagi.",
		choices: [{
			label: "Sampaikan pujian itu dan beri bonus makan siang spesial",
			cost: 6e4,
			outcomes: [{
				result: "Karyawan tersenyum bangga dan nama {kost} makin harum di kampung.",
				fx: [{
					t: "rep",
					v: 4
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Ucapkan terima kasih ke Pak RT dan pertahankan kebiasaan baik",
			outcomes: [{
				result: "Hubungan baik dengan warga kampung tetap terjaga erat.",
				fx: [{
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Ketua RT berlalu setelah menitipkan salam untuk seluruh warga kost.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	}
]);
// src/data/events/harian_a.ts
var harian_a_default = defineEvents([
	{
		id: "ha_engsel_gerbang_seret",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 1 },
		from: "system",
		text: "{bu}, engsel gerbang depan {kost} mulai berkarat dan bunyi berderit keras tiap kali dibuka pagi atau malam.",
		choices: [{
			label: "Panggil tukang las untuk bersihkan dan beri pelumas",
			cost: 12e4,
			outcomes: [{
				result: "Gerbang kembali mulus dan senyap saat dibuka tutup.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Oleskan oli bekas seadanya dulu",
			outcomes: [{
				result: "Bunyi agak berkurang meski sesekali masih terasa seret.",
				fx: [{
					t: "sat",
					to: "all",
					v: 1
				}, {
					t: "chain",
					id: "ha_engsel_gerbang_lanjut",
					days: 12
				}]
			}]
		}],
		ignore: {
			result: "Engsel makin seret sampai penghuni harus mengangkat gerbang saat mengunci.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}, {
				t: "room",
				to: "all",
				field: "condition",
				v: -2
			}]
		}
	},
	{
		id: "ha_engsel_gerbang_lanjut",
		cat: "perbaikan",
		weight: 1,
		chain: true,
		from: "system",
		text: "Gerbang depan {kost} akhirnya macet total di rel bawah dan susah digeser keluar masuk motor.",
		choices: [{
			label: "Ganti roda rel gerbang sekalian biar awet",
			cost: 25e4,
			outcomes: [{
				result: "Roda rel baru terpasang kuat. Motor keluar masuk tanpa hambatan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}]
			}]
		}, {
			label: "Paksa betulkan dengan palu bersama warga",
			outcomes: [{
				result: "Gerbang bisa bergerak lagi meski agak miring sedikit.",
				fx: [{
					t: "sat",
					to: "all",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Gerbang dibiarkan terbuka separuh karena tak bisa ditutup rapat.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "ha_keran_teras_netes",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 1 },
		from: "system",
		text: "{bu}, keran cuci tangan di teras {kost} menetes terus dari kemarin malam. Kalau dibiarkan, tagihan PDAM bisa bengkak.",
		choices: [{
			label: "Beli keran kuningan baru dan ganti langsung",
			cost: 85e3,
			outcomes: [{
				result: "Keran baru terpasang rapat, tak ada lagi air terbuang.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Lilit drat pakai seal tape seadanya",
			outcomes: [{
				w: 2,
				result: "Tetesan berhenti sementara.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 1
				}]
			}, {
				w: 1,
				result: "Masih merembes pelan dan membasahi lantai teras.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Air terus menetes sepanjang minggu dan lantai teras jadi licin berlumut.",
			fx: [{
				t: "money",
				v: -6e4
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -4
			}]
		}
	},
	{
		id: "ha_lampu_lorong_kedip",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}, lampu lorong lantai dua depan {room} berkedip-kedip seperti film horor kata {name}. Penghuni agak risi keluar kamar malam.",
		choices: [{
			label: "Ganti dengan lampu LED terang dan cek sakelarnya",
			cost: 75e3,
			outcomes: [{
				result: "Lorong kembali terang benderang dan nyaman dilewati malam hari.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "ganti_lampu"
				}]
			}]
		}, {
			label: "Coba kencangkan fitting lampunya dulu",
			outcomes: [{
				result: "Kedipan sempat berhenti, meski cahayanya agak redup.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Lampu akhirnya mati total dan lorong lantai dua gelap gulita.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "ha_talang_mampet_daun",
		cat: "perbaikan",
		weight: 4,
		world: { minDay: 15 },
		from: "system",
		text: "Talang air di atas teras {kost} penuh daun kering dan mulai meluap ke dinding setiap disiram atau hujan turun.",
		choices: [{
			label: "Panggil orang bersih-bersih untuk kuras talang atap",
			cost: 13e4,
			outcomes: [{
				result: "Talang bersih tuntas dan dinding tak lagi lembap.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 3
				}]
			}]
		}, {
			label: "Sodok pakai galah panjang dari bawah",
			outcomes: [{
				result: "Sebagian daun jatuh ke teras, aliran talang agak membaik.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Air meluap merembes ke plafon teras dan meninggalkan bercak kuning.",
			fx: [{
				t: "room",
				to: "all",
				field: "condition",
				v: -4
			}]
		}
	},
	{
		id: "ha_kunci_kamar_nyangkut",
		cat: "perbaikan",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, kunci pintu {room} nyangkut dan hampir patah di dalam! {name} buru-buru mau berangkat tapi pintu belum bisa dikunci.",
		choices: [{
			label: "Panggil tukang kunci ganti silinder kunci baru",
			cost: 16e4,
			outcomes: [{
				result: "Kunci baru mulus sekali putar. {name} berangkat dengan tenang.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "ganti_kunci"
				}]
			}]
		}, {
			label: "Semprot pelumas dan beri gembok cadangan sementara",
			cost: 4e4,
			outcomes: [{
				result: "Pintu bisa dikunci dengan gembok luar untuk sementara.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -1
				}, {
					t: "promise",
					days: 7
				}]
			}]
		}],
		ignore: {
			result: "{name} terpaksa membiarkan kamar tidak terkunci rapat dan cemas seharian.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "sat",
				to: "subject",
				v: -5
			}]
		}
	},
	{
		id: "ha_saluran_jemuran_bocor",
		cat: "perbaikan",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, pipa pembuangan dari mesin cuci atau bak cuci di belakang merembes ke jalan setapak dekat {room}. {name} hampir terpeleset.",
		choices: [{
			label: "Panggil tukang tambal sambungan pipa dengan lem PVC",
			cost: 14e4,
			outcomes: [{
				result: "Sambungan pipa kering dan jalan setapak kembali aman.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Letakkan keset karet tebal sambil tunggu tukang akhir pekan",
			cost: 55e3,
			outcomes: [{
				result: "Tak ada yang terpeleset meski rembesan masih perlu dibereskan.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 1
				}, {
					t: "promise",
					days: 7
				}]
			}]
		}],
		ignore: {
			result: "Genangan air sabun bikin lumut tumbuh di jalan setapak.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -5
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ha_cat_koridor_mengelupas",
		cat: "perbaikan",
		weight: 3,
		world: { roomCondBelow: 75 },
		from: "system",
		text: "Cat tembok di koridor utama {kost} mulai mengelupas terkena gesekan tas dan setang sepeda penghuni.",
		choices: [{
			label: "Cat ulang bagian bawah dengan cat tembok tahan kotor",
			cost: 35e4,
			outcomes: [{
				result: "Koridor tampak segar kembali dan lebih mudah dilap.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 6
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Tempel pelindung sudut karet saja biar tak makin parah",
			cost: 95e3,
			outcomes: [{
				result: "Gesekan berkurang dan tampilan cukup rapi.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Tembok makin belang dan meninggalkan kesan kurang terawat bagi tamu.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "room",
				to: "all",
				field: "condition",
				v: -2
			}]
		}
	},
	{
		id: "ha_tandon_kotor_berpasir",
		cat: "perbaikan",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, air keran di {room} keluar agak keruh dan berpasir pagi ini. Sepertinya tandon atas sudah waktunya dikuras.",
		choices: [{
			label: "Sewa jasa kuras tandon profesional sekalian cek filter",
			cost: 22e4,
			outcomes: [{
				result: "Tandon bersih mengilap dan air kembali jernih untuk semua kamar.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}]
			}]
		}, {
			label: "Pasang saringan kain di keran dan kuras akhir bulan",
			outcomes: [{
				result: "Air agak lebih jernih meski alirannya melambat sedikit.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -1
				}, {
					t: "chain",
					id: "ha_tandon_lanjut",
					days: 10
				}]
			}]
		}],
		ignore: {
			result: "Endapan lumpur masuk ke bak mandi kamar dan bikin penghuni kesal.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -7
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "ha_tandon_lanjut",
		cat: "perbaikan",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "{bu}, saringan keran di {room} sudah penuh lumpur halus dari tandon. {name} minta tandonnya benar-benar dikuras hari ini.",
		choices: [{
			label: "Kuras tandon tuntas sekarang juga",
			cost: 2e5,
			outcomes: [{
				result: "Air kembali jernih dan {name} lega bisa mencuci baju putih lagi.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}, {
			label: "Beri diskon air galon sementara ke {name}",
			cost: 6e4,
			outcomes: [{
				result: "{name} agak terbantu tapi tetap berharap tandon segera dikuras.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Beberapa penghuni terpaksa mandi memakai air galon karena air keran keruh.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "stress",
				to: "all",
				v: 3
			}]
		}
	},
	{
		id: "ha_sakelar_longgar_percik",
		cat: "perbaikan",
		weight: 4,
		subject: {
			tenant: true,
			room: { occupied: true }
		},
		text: "{bu}, sakelar lampu di {room} agak longgar dan sempat keluar bunyi kecil saat ditekan {name}.",
		choices: [{
			label: "Panggil tukang listrik ganti sakelar baru yang berstandar SNI",
			cost: 11e4,
			outcomes: [{
				result: "Sakelar diganti aman, {name} tidak lagi khawatir soal listrik.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "sakelar_aman"
				}]
			}]
		}, {
			label: "Matikan MCB sebentar dan kencangkan sekrupnya",
			outcomes: [{
				result: "Sakelar kembali rapat, meski model lamanya agak keras ditekan.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Sakelar mati total dan kamar harus memakai lampu meja colokan.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -5
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "ha_pintu_kamar_mandi_rapuh",
		cat: "perbaikan",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, bagian bawah pintu kamar mandi {room} mulai keropos kena cipratan air setiap hari.",
		choices: [{
			label: "Ganti dengan pintu PVC tahan air",
			cost: 38e4,
			outcomes: [{
				result: "Pintu PVC rapi, ringan, dan bebas lapuk.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 8
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tambal dengan pelat aluminium tipis di bagian bawah",
			cost: 9e4,
			outcomes: [{
				result: "Bagian bawah terlindungi cukup baik untuk beberapa bulan ke depan.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Pintu makin susah ditutup rapat karena engsel bawah ikut miring.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -4
			}, {
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "ha_angin_kencang_jemuran",
		cat: "alam",
		weight: 4,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "Angin sore bertiup kencang sekali! Jemuran baju milik {name} dan penghuni lain beterbangan dari tali di halaman.",
		choices: [{
			label: "Segera bantu punguti dan pasang penjepit baju tambahan",
			cost: 4e4,
			outcomes: [{
				result: "Semua pakaian selamat sebelum kotor ke tanah. Anak kost berterima kasih.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "selamat_jemuran"
				}]
			}]
		}, {
			label: "Teriak mengingatkan penghuni dari teras bawah",
			outcomes: [{
				result: "Beberapa penghuni keluar cepat memunguti baju masing-masing.",
				fx: [{
					t: "sat",
					to: "all",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Sebagian pakaian jatuh ke tanah becek dan harus dicuci ulang.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "ha_nyamuk_musim_hujan",
		cat: "alam",
		weight: 5,
		world: {
			season: "hujan",
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, nyamuk makin banyak di {kost} sejak hujan tiap sore. {name} dan penghuni lain khawatir demam berdarah.",
		choices: [{
			label: "Ikut fogging bersama RT dan bagikan bubuk abate ke bak mandi",
			cost: 16e4,
			outcomes: [{
				result: "Nyamuk berkurang drastis dan warga memuji kepedulian {kost}.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 5
				}]
			}]
		}, {
			label: "Beli obat nyamuk semprot untuk koridor dan teras",
			cost: 65e3,
			outcomes: [{
				result: "Teras cukup nyaman di sore hari meski di luar masih ada nyamuk.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Banyak penghuni terganggu tidurnya oleh dengung nyamuk semalaman.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "sick",
				to: "subject",
				days: 3
			}]
		}
	},
	{
		id: "ha_hujan_deras_rembes",
		cat: "alam",
		weight: 4,
		world: {
			season: "hujan",
			minTenants: 1
		},
		subject: { tenant: true },
		text: "{bu}, hujan deras disertai angin malam ini bikin air tampias masuk lewat celah jendela {room}. Kasur {name} hampir basah!",
		choices: [{
			label: "Pasang karet penahan tampias dan berikan lap pel ekstra",
			cost: 95e3,
			outcomes: [{
				result: "Celah jendela tertutup rapat, {name} bisa tidur tenang lagi.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}, {
			label: "Geser kasur {name} menjauh dari jendela malam ini",
			outcomes: [{
				result: "Kasur selamat, tinggal mengelap genangan kecil dekat kusen.",
				fx: [{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -2
				}, {
					t: "promise",
					days: 7
				}]
			}]
		}],
		ignore: {
			result: "Air menggenang di lantai {room} sampai pagi dan bikin lembap.",
			fx: [{
				t: "room",
				to: "subject",
				field: "cleanliness",
				v: -8
			}, {
				t: "sat",
				to: "subject",
				v: -5
			}]
		}
	},
	{
		id: "ha_kemarau_debu_jalanan",
		cat: "alam",
		weight: 4,
		world: {
			season: "kemarau",
			minTenants: 1
		},
		from: "system",
		text: "Musim kemarau panjang bikin debu dari jalan depan mudah sekali masuk ke teras dan lantai kamar depan {kost}.",
		choices: [{
			label: "Siram halaman pagi-sore dan tambah keset serap debu",
			cost: 8e4,
			outcomes: [{
				result: "Teras tetap sejuk dan debu tak banyak terbawa ke dalam.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tutup tirai bambu depan di siang hari",
			outcomes: [{
				result: "Debu tertahan lumayan baik, teras juga lebih teduh.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Lantai kamar cepat berpasir dan penghuni harus menyapu berkali-kali.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -5
			}]
		}
	},
	{
		id: "ha_listrik_drop_senja",
		cat: "alam",
		weight: 4,
		world: { minTenants: 2 },
		from: "system",
		text: "Tegangan listrik komplek turun drastis jam 6 sore saat semua AC dan pompa air menyala. Lampu di {kost} meredup.",
		choices: [{
			label: "Matikan pompa air sebentar dan imbau hemat beban puncak",
			outcomes: [{
				result: "Tegangan stabil kembali dalam setengah jam tanpa MCB turun.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Panggil teknisi cek pembagian daya per lantai",
			cost: 18e4,
			outcomes: [{
				result: "Pembagian fase listrik dirapikan, tak lagi gampang turun.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "MCB utama jeglek tengah makan malam dan seluruh kost gelap 20 menit.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 3
			}]
		}
	},
	{
		id: "ha_semut_gula_dapur",
		cat: "alam",
		weight: 4,
		world: { minTenants: 1 },
		from: "system",
		text: "Gerombolan semut merah menyerbu rak bumbu dan meja makan bersama setelah ada sisa sirup tumpah semalam.",
		choices: [{
			label: "Bersihkan tuntas dan pasang kapur serta wadah tertutup",
			cost: 55e3,
			outcomes: [{
				result: "Meja makan kinclong kembali dan semut hilang tanpa sisa.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Lap meja pakai air sabun dan ingatkan tutup toples",
			outcomes: [{
				result: "Semut berkurang banyak meski beberapa masih muncul di sudut.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Semut makin ramai sampai penghuni takut menaruh makanan di meja.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ha_pohon_tetangga_ranting",
		cat: "alam",
		weight: 3,
		world: { minTenants: 1 },
		from: "Bu Sri (tetangga)",
		text: "Permisi {bu}, dahan pohon mangga di perbatasan halaman sudah menjulur dekat kabel listrik dan atap {kost}. Mau dirapikan bareng?",
		choices: [{
			label: "Patungan tukang pangkas dahan demi keamanan kabel",
			cost: 15e4,
			outcomes: [{
				result: "Dahan rapi, atap aman dari daun gugur, dan Bu Sri sangat senang.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 2
					},
					{
						t: "chain",
						id: "ha_pohon_mangga_lanjut",
						days: 14
					}
				]
			}]
		}, {
			label: "Bantu potong ranting kecil yang dekat atap saja",
			outcomes: [{
				result: "Kabel listrik cukup aman dan hubungan bertetangga tetap baik.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Daun mangga terus menumpuk di talang dan ranting menggesek seng saat angin.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -3
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ha_pohon_mangga_lanjut",
		cat: "alam",
		weight: 1,
		chain: true,
		from: "Bu Sri (tetangga)",
		text: "{bu}, pohon mangga yang dipangkas kemarin berbuah lebat! Saya kirim sekantong mangga muda buat anak-anak {kost}.",
		choices: [{
			label: "Bikin rujak bareng anak kost sore ini",
			cost: 45e3,
			outcomes: [{
				result: "Semua lahap makan rujak di teras. Suasana kost makin ceria.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "all",
					v: 4,
					kind: "rujak_mangga"
				}]
			}]
		}, {
			label: "Bagikan rata ke tiap kamar dengan ucapan terima kasih ke Bu Sri",
			outcomes: [{
				result: "Anak kost senang dapat buah segar gratis dan Bu Sri merasa dihargai.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Mangga dibiarkan di meja depan sampai sebagian mulai terlalu matang.",
			fx: [{
				t: "sat",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "ha_paket_kurir_nyasar",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, ada orang tak dikenal mengaku kurir mencari {name} sambil mengintip deretan motor di teras tanpa membawa paket jelas.",
		choices: [{
			label: "Temui di depan gerbang dan minta tunggu di luar sambil panggil {name}",
			outcomes: [{
				result: "Orang itu buru-buru pergi saat ditanya resinya. Anak kost merasa aman.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}, {
			label: "Pasang papan titik taruh paket di dekat gerbang saja",
			cost: 8e4,
			outcomes: [{
				result: "Kurir resmi maupun orang luar tak perlu lagi masuk ke area parkiran.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "stress",
					to: "all",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Orang itu sempat mondar-mandir di parkiran sebelum pergi, bikin penghuni was-was.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "ha_kunci_gerbang_lupa",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "Pagi tadi gerbang {kost} ditemukan tidak digembok sama sekali! Sepertinya {name} yang terakhir pulang lupa mengunci.",
		choices: [{
			label: "Ingatkan baik-baik dan pasang stiker pengingat di gerbang",
			cost: 25e3,
			outcomes: [{
				result: "{name} minta maaf dan anak kost lebih rajin mengecek gembok malam.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Ganti gembok model otomatis klik biar lebih praktis dikunci",
			cost: 12e4,
			outcomes: [{
				result: "Sekarang mengunci gerbang cukup ditekan tanpa repot memutar anak kunci.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Penghuni saling tuduh siapa yang lupa mengunci gerbang semalam.",
			fx: [{
				t: "stress",
				to: "all",
				v: 3
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ha_helm_tertukar_hilang",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, helm full-face milik {name} yang ditaruh di spion motor semalam hilang dari parkiran!",
		choices: [{
			label: "Pasang rak helm di dalam teras dan ingatkan selalu bawa masuk",
			cost: 14e4,
			outcomes: [{
				result: "{name} masih sedih tapi menghargai langkah cepat {bu} amankan parkiran.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "rak_helm"
				}]
			}]
		}, {
			label: "Bantu patungan beli helm standar buat {name} berangkat kerja",
			cost: 18e4,
			outcomes: [{
				result: "{name} terharu sekali dengan kebaikan {bu}.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 8,
					kind: "bantu_helm"
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "{name} kesal dan penghuni lain ikut memindahkan barang mereka ke dalam kamar.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "ha_lampu_teras_mati_gelap",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 1 },
		from: "system",
		text: "Lampu sorot halaman depan {kost} mati malam ini. Area parkir motor jadi gelap dan susah terlihat dari dalam.",
		choices: [{
			label: "Pasang lampu sensor gerak otomatis yang terang",
			cost: 175e3,
			outcomes: [{
				result: "Setiap ada langkah di halaman, lampu langsung menyala terang.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Ganti bohlam biasa dulu dari stok rumah",
			cost: 4e4,
			outcomes: [{
				result: "Halaman kembali terang seperti semula.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Parkiran gelap selama beberapa malam dan bikin penghuni ragu pulang malam.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ha_orang_asing_tanya_kamar",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 2 },
		from: "Pak RT",
		text: "Malam {bu}, tadi ada dua orang asing mondar-mandir di ujung gang mengaku cari alamat teman di {kost}, tapi gerak-geriknya mencurigakan.",
		choices: [{
			label: "Ikut ronda sebentar dan cek gerbang serta jendela depan",
			cost: 5e4,
			outcomes: [{
				result: "Lingkungan aman terkendali, Pak RT mengapresiasi kesigapan {bu}.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "chain",
						id: "ha_ronda_apresiasi",
						days: 10
					}
				]
			}]
		}, {
			label: "Kunci gerbang lebih awal dan beri tahu grup penghuni",
			outcomes: [{
				result: "Penghuni waspada dan semuanya berada di kamar dengan aman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Kabar orang mencurigakan beredar di grup warga dan bikin anak kost cemas.",
			fx: [{
				t: "stress",
				to: "all",
				v: 5
			}]
		}
	},
	{
		id: "ha_ronda_apresiasi",
		cat: "keamanan",
		weight: 1,
		chain: true,
		from: "Pak RT",
		text: "{bu}, warga berterima kasih kemarin ikut bantu awasi gang. Pengurus RT mau menyumbang satu cermin cembung di tikungan depan {kost}.",
		choices: [{
			label: "Bantu pasang cermin dan suguhkan kopi untuk petugas ronda",
			cost: 65e3,
			outcomes: [{
				result: "Tikungan gang kini lebih aman bagi motor keluar masuk {kost}.",
				fx: [{
					t: "rep",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Izinkan pasang tiang cermin di pagar sudut {kost}",
			outcomes: [{
				result: "Pemasangan lancar dan jarak pandang keluar gang jadi luas.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Cermin cembung akhirnya dipasang di tiang agak jauh dari tikungan.",
			fx: [{
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "ha_bau_gas_dapur_luar",
		cat: "keamanan",
		weight: 4,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}! {name} mencium bau gas elpiji agak menyengat dari dekat meja kompor umum.",
		choices: [{
			label: "Buka semua ventilasi, lepas regulator, dan ganti karet seal baru",
			cost: 6e4,
			outcomes: [{
				result: "Kebocoran kecil di seal regulator langsung teratasi dengan aman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "cek_gas"
				}]
			}]
		}, {
			label: "Panggil tukang antar galon-gas untuk periksa selang sekalian",
			cost: 12e4,
			outcomes: [{
				result: "Selang dan regulator diganti baru, dapur kembali aman dipakai.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 5
				}]
			}]
		}],
		ignore: {
			result: "Bau gas baru hilang setelah tabung dikosongkan dan kompor tak dipakai dua hari.",
			fx: [{
				t: "stress",
				to: "all",
				v: 7
			}, {
				t: "sat",
				to: "all",
				v: -5
			}]
		}
	},
	{
		id: "ha_promo_internet_fiber",
		cat: "ekonomi",
		weight: 4,
		world: { minDay: 20 },
		from: "system",
		text: "Sales provider internet datang menawarkan peningkatan kecepatan Wi-Fi {kost} dengan diskon pemasangan awal.",
		choices: [{
			label: "Ambil paket lebih kencang buat tarik peminat kerja online",
			cost: 28e4,
			outcomes: [{
				result: "Wi-Fi {kost} makin ngebut! Penghuni yang kerja dan kuliah online senang.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "flag",
					key: "promo",
					days: 21
				}]
			}]
		}, {
			label: "Minta cek router lama saja biar sinyal merata tanpa naik paket",
			outcomes: [{
				result: "Router dipindahkan ke tengah lorong, sinyal lantai atas membaik.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Sales pulang, kecepatan Wi-Fi tetap seperti biasa.",
			fx: [{
				t: "sat",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "ha_iuran_sampah_naik",
		cat: "ekonomi",
		weight: 4,
		world: { minDay: 30 },
		from: "Pak RT",
		text: "Selamat pagi {bu}. Karena harga solar dan biaya TPA naik, iuran angkut sampah RT bulan ini minta tambahan sementara.",
		choices: [{
			label: "Bayar penuh sesuai kesepakatan warga",
			cost: 1e5,
			outcomes: [{
				result: "Pengangkutan sampah tetap rutin tiap dua hari dan warga rukun.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 3
				}]
			}]
		}, {
			label: "Usulkan pemilahan botol plastik agar mengurangi biaya angkut",
			cost: 4e4,
			outcomes: [{
				result: "Botol plastik dikumpulkan di karung terpisah dan laku dijual ke pengepul.",
				fx: [{
					t: "money",
					v: 6e4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Gerobak sampah sempat melewatkan {kost} dua hari sampai iuran disusulkan.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -5
			}, {
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "ha_diskon_cat_toko_bangunan",
		cat: "ekonomi",
		weight: 4,
		world: { minCash: 5e5 },
		from: "system",
		text: "Toko bangunan langganan di jalan besar lagi cuci gudang cat tembok dan perlengkapan kamar mandi dengan diskon 40%.",
		choices: [{
			label: "Borong cat dan keran cadangan untuk stok perawatan",
			cost: 35e4,
			outcomes: [{
				result: "Beberapa bagian kost langsung dirapikan dengan bahan baru.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 7
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Beli secukupnya untuk tambal dinding lorong",
			cost: 12e4,
			outcomes: [{
				result: "Bagian dinding yang lecet kembali rapi dengan biaya hemat.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Promo berakhir akhir pekan tanpa sempat ke toko bangunan.",
			fx: [{
				t: "room",
				to: "all",
				field: "condition",
				v: -1
			}]
		}
	},
	{
		id: "ha_penawaran_loker_paket",
		cat: "ekonomi",
		weight: 4,
		world: {
			minTenants: 2,
			minDay: 45
		},
		from: "system",
		text: "Perusahaan kurir menawarkan pemasangan rak loker paket kecil di teras depan {kost} dengan komisi sewa tempat per bulan.",
		choices: [{
			label: "Terima kerja sama di sudut pagar depan",
			outcomes: [{
				result: "Kurir tak lagi bingung titip paket, dan {kost} dapat pemasukan tambahan.",
				fx: [
					{
						t: "money",
						v: 25e4
					},
					{
						t: "sat",
						to: "all",
						v: 2
					},
					{
						t: "chain",
						id: "ha_loker_paket_lanjut",
						days: 18
					}
				]
			}]
		}, {
			label: "Tolak halus, halaman depan lebih nyaman untuk parkir motor",
			outcomes: [{
				result: "Parkiran tetap lega dan penghuni puas dengan ruang gerak motor.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Penawaran lewat begitu saja dan pihak kurir memasangnya di gang sebelah.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ha_loker_paket_lanjut",
		cat: "ekonomi",
		weight: 1,
		chain: true,
		from: "system",
		text: "Loker paket di depan {kost} ramai dipakai warga sekitar. Pihak kurir mau memperpanjang dan menambah stiker penanda lokasi kost.",
		choices: [{
			label: "Perpanjang kerja sama dan pasang sekalian info kamar kosong",
			outcomes: [{
				result: "Orang lewat jadi sering melihat papan nama {kost} saat ambil paket.",
				fx: [{
					t: "money",
					v: 3e5
				}, {
					t: "flag",
					key: "promo",
					days: 20
				}]
			}]
		}, {
			label: "Perpanjang tanpa pasang iklan tambahan agar teras tetap tenang",
			outcomes: [{
				result: "Pemasukan tambahan lancar tanpa ramai pengunjung luar.",
				fx: [{
					t: "money",
					v: 3e5
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Loker tetap berjalan dengan kontrak standar bulan ke bulan.",
			fx: [{
				t: "money",
				v: 15e4
			}]
		}
	},
	{
		id: "ha_vendor_laundry_promo",
		cat: "ekonomi",
		weight: 4,
		world: { minTenants: 2 },
		from: "system",
		text: "Usaha laundry kiloan di depan gang menawarkan sistem antar-jemput khusus penghuni {kost} dengan komisi untuk pengelola.",
		choices: [{
			label: "Sediakan keranjang titipan di teras dan ambil komisi kecil",
			outcomes: [{
				result: "Anak kost yang sibuk kerja terbantu sekali, {kost} dapat komisi rutin.",
				fx: [{
					t: "money",
					v: 15e4
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Izinkan taruh brosur di papan pengumuman saja tanpa komisi",
			outcomes: [{
				result: "Laundry beri tarif lebih murah ke penghuni {kost}.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Penawaran laundry ditolak, anak kost mencuci seperti biasa.",
			fx: [{
				t: "sat",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "ha_tagihan_sampah_tambahan",
		cat: "ekonomi",
		weight: 3,
		world: { minTenants: 3 },
		from: "system",
		text: "Banyak kardus belanja daring menumpuk di pojok teras {kost} hingga petugas sampah meminta ongkos angkut tambahan.",
		choices: [{
			label: "Ikat rapi dan jual kardus bekas ke tukang rongsok keliling",
			outcomes: [{
				result: "Teras bersih lagi dan malah dapat uang jajan dari kardus bekas!",
				fx: [{
					t: "money",
					v: 75e3
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}, {
			label: "Beri tip petugas sampah supaya langsung diangkut bersih",
			cost: 5e4,
			outcomes: [{
				result: "Pojok teras langsung lapang kembali dan petugas senang.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Tumpukan kardus basah kena tampias hujan dan jadi sarang kecoak.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}]
		}
	},
	{
		id: "ha_ramadan_sahur_bangun",
		cat: "musiman",
		weight: 5,
		world: {
			season: "ramadan",
			minTenants: 2
		},
		subject: { tenant: { religion: ["islam"] } },
		text: "{bu}, di bulan Ramadan ini {name} dan beberapa teman sempat telat bangun sahur. Mereka usul ada alarm ketok pintu pelan jam setengah empat.",
		choices: [{
			label: "Bantu bangunkan lewat ketokan ramah dan sediakan teh hangat",
			cost: 6e4,
			outcomes: [{
				result: "Penghuni yang puasa sangat terbantu, suasana sahur penuh kehangatan.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 7,
					kind: "bangun_sahur"
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}, {
			label: "Pinjami jam weker meja untuk ruang tengah",
			outcomes: [{
				result: "Alarm ruang tengah membantu mereka bangun tepat waktu tanpa mengganggu yang lain.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Beberapa kali {name} kesiangan sahur dan hanya sempat minum air putih.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "ha_tahun_ajaran_maba_titip",
		cat: "musiman",
		weight: 5,
		world: {
			season: "tahun_ajaran",
			minVacant: 1
		},
		from: "Pak RT",
		text: "{bu}, mahasiswa baru lagi ramai cari kamar minggu ini. Ada kenalan keluarga Pak RT menanyakan kamar di {kost} untuk keponakannya.",
		choices: [{
			label: "Sambut ramah dan bersihkan kamar kosong biar siap dilihat",
			cost: 5e4,
			outcomes: [{
				result: "Calon penghuni terkesan melihat kamar rapi dan kabar baik menyebar.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 4
					},
					{
						t: "flag",
						key: "promo",
						days: 14
					},
					{
						t: "rep",
						v: 2
					}
				]
			}]
		}, {
			label: "Kirim foto kamar dan daftar aturan lewat pesan saja",
			outcomes: [{
				result: "Keluarga calon penghuni mengerti kondisinya dan berminat mampir.",
				fx: [{
					t: "flag",
					key: "promo",
					days: 10
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Keluarga itu memilih kost di gang sebelah karena responnya lebih cepat.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "ha_ujian_tenang_malam",
		cat: "musiman",
		weight: 5,
		world: {
			season: "ujian",
			minTenants: 2
		},
		subject: { tenant: { occupation: ["mahasiswa"] } },
		text: "{bu}, minggu ujian kampus dimulai! {name} minta ruang tengah dijaga tenang terutama malam hari untuk belajar.",
		choices: [{
			label: "Buat pengumuman pekan tenang dan suguhkan kacang hijau hangat",
			cost: 7e4,
			outcomes: [{
				result: "Penghuni lain kompak menjaga suara dan mahasiswa makin semangat belajar.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "stress",
					to: "subject",
					v: -5
				}]
			}]
		}, {
			label: "Pasang tulisan pekan tenang di ruang tengah",
			outcomes: [{
				result: "Penghuni menghormati pekan ujian dan suara di lorong lebih pelan.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}, {
					t: "stress",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Suara obrolan dari teras bikin {name} susah konsentrasi menghafal.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 5
			}, {
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "ha_agustusan_bendera_gang",
		cat: "musiman",
		weight: 5,
		world: {
			season: "agustusan",
			minTenants: 1
		},
		from: "Pak RT",
		text: "Merdeka {bu}! Menjelang 17 Agustus, tiap rumah di gang diminta pasang bendera merah putih dan umbul-umbul.",
		choices: [{
			label: "Pasang bendera baru dan hias pagar dengan lampu kecil",
			cost: 11e4,
			outcomes: [{
				result: "{kost} tampak semarak merah putih dan dipuji warga gang!",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "chain",
						id: "ha_agustusan_lanjut",
						days: 6
					}
				]
			}]
		}, {
			label: "Pasang bendera yang sudah ada dengan tiang rapi",
			outcomes: [{
				result: "Bendera berkibar rapi di depan {kost} menyambut kemerdekaan.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Hanya {kost} yang belum pasang bendera sampai ditegur halus pengurus RT.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "ha_agustusan_lanjut",
		cat: "musiman",
		weight: 1,
		chain: true,
		from: "Pak RT",
		text: "{bu}, panitia lomba 17-an gang mengajak penghuni {kost} ikut lomba tarik tambang dan balap karung melawan gang sebelah!",
		choices: [{
			label: "Dukung penuh dan belikan kaus seragam sederhana",
			cost: 15e4,
			outcomes: [{
				result: "Tim {kost} menang juara dua! Suasana gang dan kost akrab sekali.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: 6
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 14
					}
				]
			}]
		}, {
			label: "Datang meramaikan dan jadi suporter di pinggir lapangan",
			outcomes: [{
				result: "Anak kost semangat berlomba meski kalah tipis di final.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Anak kost hanya menonton sebentar dari teras depan.",
			fx: [{
				t: "sat",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "ha_natal_tukar_kado",
		cat: "musiman",
		weight: 5,
		world: {
			season: "natal",
			minTenants: 2
		},
		subject: { tenant: { religion: ["kristen", "katolik"] } },
		text: "{bu}, menjelang Natal, {name} mengajak penghuni yang ingin ikut acara tukar kado kecil di ruang tengah.",
		choices: [{
			label: "Ikut meriahkan dengan kue kering dan hadiah kecil",
			cost: 12e4,
			outcomes: [{
				result: "Acara tukar kado berlangsung hangat dan penuh tawa lintas daerah.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 6,
					kind: "tukar_kado_natal"
				}]
			}]
		}, {
			label: "Izinkan pakai ruang tengah sampai jam 9 malam",
			outcomes: [{
				result: "{name} dan teman-teman merayakan dengan tertib dan penuh sukacita.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "{name} merayakan Natal sederhana di gereja lalu istirahat di kamar.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}]
		}
	}
]);
// src/data/events/harian_b.ts
var harian_b_default = defineEvents([
	{
		id: "hb_kiriman_paket_makanan",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, {name} baru dapat kiriman oleh-oleh keripik dan sambal dari kampung halaman dan mau berbagi ke anak kost serta {bu}!",
		choices: [{
			label: "Ajak kumpul sebentar di ruang tengah sambil bikin teh manis",
			cost: 35e3,
			outcomes: [{
				result: "Penghuni ngobrol santai menikmati oleh-oleh. Kost terasa makin hangat.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 5,
					kind: "berbagi_oleh_oleh"
				}]
			}]
		}, {
			label: "Ucapkan terima kasih dan simpan sebagian untuk yang pulang malam",
			outcomes: [{
				result: "Semua kebagian bagian oleh-oleh meski tak bertemu langsung.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "terima_oleh_oleh"
				}]
			}]
		}],
		ignore: {
			result: "Sebagian makanan tetap dibagikan {name} ke tetangga kamar terdekat.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: 2
			}]
		}
	},
	{
		id: "hb_kunci_tertinggal_dalam",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, {sorry}! {name} habis ambil handuk di jemuran dan pintu {room} kebanting ketutup angin, sementara kunci tertinggal di dalam!",
		choices: [{
			label: "Ambilkan kunci cadangan dan bantu buka pintunya",
			outcomes: [{
				result: "Pintu langsung terbuka. {name} lega sekali tak perlu panggil tukang.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 5,
					kind: "kunci_cadangan"
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}, {
			label: "Panggil tukang kunci keliling karena kunci cadangan terselip",
			cost: 8e4,
			outcomes: [{
				result: "Tukang kunci membuka pintu dalam sepuluh menit tanpa merusak daun pintu.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 2
				}, {
					t: "room",
					to: "subject",
					field: "condition",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "{name} terpaksa mencongkel jendela dengan penggaris dan hampir terlambat.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "hb_alarm_pagi_bunyi_terus",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			neighbor: true
		},
		text: "{bu}, HP {name} berbunyi alarm keras sejak jam lima pagi tapi orangnya sudah berangkat lebih dulu! {other} di kamar sebelah pusing mendengarnya.",
		choices: [{
			label: "Hubungi {name} minta izin masuk matikan alarmnya",
			outcomes: [{
				result: "{name} mengizinkan lewat chat dan alarm langsung dimatikan. {other} lega.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: 4
				}, {
					t: "rift",
					v: 2
				}]
			}]
		}, {
			label: "Tunggu sampai alarm berhenti sendiri sambil minta {other} sabar",
			outcomes: [{
				result: "Alarm akhirnya mati setelah setengah jam, meski {other} sudah keburu bangun.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: -3
				}, {
					t: "stress",
					to: "neighbors",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Suara alarm berulang sampai baterai HP habis dan bikin lorong ribut.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "sat",
				to: "neighbors",
				v: -5
			}]
		}
	},
	{
		id: "hb_motor_mogok_pagi",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: { occupation: [
			"ojol",
			"karyawan",
			"pekerja_pabrik"
		] } },
		text: "{bu}, motor {name} tidak mau distarter pagi ini padahal dia harus kejar absen. Wajahnya panik di parkiran.",
		choices: [{
			label: "Bantu dorong bersama atau talangi ongkos ojek darurat",
			cost: 5e4,
			outcomes: [{
				result: "{name} berhasil sampai tepat waktu dan berterima kasih tak henti-henti.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 8,
					kind: "tolong_berangkat"
				}, {
					t: "sat",
					to: "subject",
					v: 5
				}]
			}]
		}, {
			label: "Pinjami kabel jumper atau obeng dari kotak perkakas",
			outcomes: [{
				result: "Setelah utak-atik sepuluh menit, motor mau menyala pelan.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 4,
					kind: "pinjam_alat"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "{name} terlambat kerja dan kena tegur atasan karena bingung cari tumpangan.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "hb_pinjam_setrika_rusak",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, {sorry}... setrika bersama di {kost} kabelnya terkelupas saat dipakai {name} pagi ini.",
		choices: [{
			label: "Beli setrika baru yang aman dengan pemutus otomatis",
			cost: 16e4,
			outcomes: [{
				result: "Anak kost senang pakai setrika baru yang cepat panas dan aman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "setrika_baru"
				}]
			}]
		}, {
			label: "Ganti kabelnya di tukang servis elektronik dekat gang",
			cost: 45e3,
			outcomes: [{
				result: "Setrika kembali berfungsi aman tanpa keluar banyak biaya.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Setrika tak bisa dipakai dan anak kost berangkat dengan baju agak kusut.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "hb_lembur_shift_malam_lelah",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: { occupation: ["perawat", "pekerja_pabrik"] } },
		text: "{name} baru pulang shift malam dengan muka pucat dan hampir ketiduran di kursi teras {kost}.",
		choices: [{
			label: "Buatkan teh manis hangat dan ingatkan istirahat di kamar",
			cost: 2e4,
			outcomes: [{
				result: "{name} tersenyum tulus lalu masuk kamar untuk istirahat nyenyak.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "perhatian_shift"
				}, {
					t: "stress",
					to: "subject",
					v: -5
				}]
			}]
		}, {
			label: "Tepuk bahunya pelan agar tidak masuk angin di teras",
			outcomes: [{
				result: "{name} terbangun, mengucap terima kasih, lalu langsung ke kamar.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 3,
					kind: "sapa_shift"
				}, {
					t: "sat",
					to: "subject",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "{name} tertidur sejam di teras yang dingin dan bangun dengan badan pegal.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 4
			}, {
				t: "sick",
				to: "subject",
				days: 2
			}]
		}
	},
	{
		id: "hb_kamar_bau_apek_lembap",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 1 },
		subject: {
			tenant: true,
			room: { cleanBelow: 65 }
		},
		text: "{bu}, dari {room} milik {name} tercium bau lembap apek karena handuk basah sering digantung di dalam kamar tanpa dijemur.",
		choices: [{
			label: "Berikan kapur serap lembap dan ingatkan jemur di luar",
			cost: 4e4,
			outcomes: [{
				result: "{room} langsung lebih segar dan {name} mulai rajin menjemur handuk.",
				fx: [{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: 12
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}, {
			label: "Minta {name} buka jendela kamar setiap pagi selama dua jam",
			outcomes: [{
				result: "Udara kamar bertukar dan bau apek berangsur hilang.",
				fx: [{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: 6
				}]
			}]
		}],
		ignore: {
			result: "Jamur tipis mulai muncul di sudut dinding {room}.",
			fx: [{
				t: "room",
				to: "subject",
				field: "cleanliness",
				v: -8
			}, {
				t: "room",
				to: "subject",
				field: "condition",
				v: -3
			}]
		}
	},
	{
		id: "hb_naksir_baru_awal",
		cat: "penghuni",
		weight: 3,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { min: 15 }
		},
		text: "Belakangan {name} dan {other} sering kelihatan ngobrol lama di teras sambil tertawa kecil. Anak kost lain mulai goda-godain.",
		choices: [{
			label: "Senyum saja dan biarkan mereka akrab secara wajar",
			outcomes: [{
				result: "Suasana di {kost} jadi ceria melihat keduanya makin dekat.",
				fx: [
					{
						t: "rift",
						v: 8
					},
					{
						t: "sat",
						to: "subject",
						v: 3
					},
					{
						t: "chain",
						id: "hb_naksir_lanjut",
						days: 12
					}
				]
			}]
		}, {
			label: "Ingatkan halus agar tetap menjaga batas ruang tamu dan jam malam",
			outcomes: [{
				result: "Keduanya mengangguk sopan dan tetap akrab tanpa melanggar aturan.",
				fx: [{
					t: "rift",
					v: 4
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Mereka tetap sering mengobrol berdua setiap sore di bangku teras.",
			fx: [{
				t: "rift",
				v: 5
			}]
		}
	},
	{
		id: "hb_naksir_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, {name} dan {other} rupanya resmi jadian! Mereka bawa martabak manis buat syukuran kecil ke ruang tengah.",
		choices: [{
			label: "Doakan langgeng dan nikmati martabak bareng anak kost",
			outcomes: [{
				result: "Semua makan martabak gembira, suasana kost hangat sekali.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "rift",
					v: 6
				}]
			}]
		}, {
			label: "Ucapkan selamat sambil titip pesan jaga ketertiban kost",
			outcomes: [{
				result: "Keduanya tersipu dan berjanji selalu jaga sikap di lingkungan kost.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Martabak dimakan ramai-ramai penghuni lain dengan penuh canda.",
			fx: [{
				t: "sat",
				to: "all",
				v: 3
			}]
		}
	},
	{
		id: "hb_freelancer_deadline_listrik",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: { occupation: ["freelancer"] } },
		text: "{bu}, {name} lagi kejar deadline klien luar negeri dan khawatir koneksi Wi-Fi putus atau colokan tidak stabil.",
		choices: [{
			label: "Restart router supaya segar dan beri perpanjangan kabel bagus",
			cost: 65e3,
			outcomes: [{
				result: "Koneksi lancar jaya sampai presentasi selesai. {name} sangat berterima kasih.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "dukung_kerja"
				}, {
					t: "sat",
					to: "subject",
					v: 5
				}]
			}]
		}, {
			label: "Tawarkan duduk di dekat router di ruang tengah sementara",
			outcomes: [{
				result: "Sinyal penuh! Pekerjaan {name} selesai tepat waktu.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 3,
					kind: "pinjam_ruang"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Koneksi sempat melambat saat rapat online dan bikin {name} stres.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 5
			}, {
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "hb_anak_kost_ultah_sederhana",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "Hari ini ternyata ulang tahun {name}, tapi dia jauh dari keluarga dan hanya beli roti tawar di kamar.",
		choices: [{
			label: "Belikan kue sederhana dan ajak penghuni ucapkan selamat",
			cost: 9e4,
			outcomes: [{
				result: "{name} terharu sampai lupa rasa rindu kampungnya malam ini.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 9,
					kind: "ultah_kost"
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}, {
			label: "Kirim pesan selamat hangat dan sebut di grup kost",
			outcomes: [{
				result: "Anak kost ramai mengucapkan selamat di grup dan {name} tersenyum senang.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 4,
					kind: "ucap_ultah"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "{name} merayakan ulang tahunnya dalam diam sambil menelepon ibu di kampung.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "hb_lupa_matikan_kran_bak",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, {name} lupa menutup keran bak mandi sebelum keluar, air meluap membasahi lantai hingga meluber ke lorong!",
		choices: [{
			label: "Segera tutup keran, pel bareng, dan ingatkan pakai nada ramah",
			outcomes: [{
				result: "{name} langsung minta maaf dan ikut mengepel sampai kering.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}, {
					t: "sat",
					to: "subject",
					v: 1
				}]
			}]
		}, {
			label: "Pasang pelampung otomatis di bak mandi biar tak luber lagi",
			cost: 12e4,
			outcomes: [{
				result: "Bak mandi kini otomatis berhenti kalau penuh, aman dari lupa.",
				fx: [{
					t: "room",
					to: "all",
					field: "condition",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Air menggenang luas hingga merembes ke depan dua kamar lain.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -7
			}, {
				t: "sat",
				to: "neighbors",
				v: -4
			}]
		}
	},
	{
		id: "hb_pinjam_uang_pulang_kampung",
		cat: "penghuni",
		weight: 3,
		world: { minCash: 4e5 },
		subject: { tenant: { minLivedMonths: 2 } },
		text: "{bu}, {sorry}... ada urusan keluarga mendadak di kampung. {name} butuh pinjam ongkos tiket Rp300 ribu dan janji ganti pas gajian.",
		choices: [{
			label: "Pinjami Rp300 ribu tanpa bunga, doakan urusan keluarga lancar",
			cost: 3e5,
			outcomes: [{
				result: "{name} sangat berterima kasih dan berjanji tak akan lupa kebaikan {bu}.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 10,
					kind: "pinjam_tiket"
				}, {
					t: "chain",
					id: "hb_bayar_tiket_lanjut",
					days: 15
				}]
			}]
		}, {
			label: "Tolak halus karena kas kost juga pas-pasan",
			outcomes: [{
				result: "{name} mengerti dan mencoba cari pinjaman ke kerabatnya.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "{name} terpaksa meminjam lewat aplikasi daring dengan bunga tinggi.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}]
		}
	},
	{
		id: "hb_bayar_tiket_lanjut",
		cat: "penghuni",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "{bu}, {name} baru kembali dari kampung dan langsung menyerahkan uang pinjaman Rp300 ribu kemarin beserta sekotak kue oleh-oleh.",
		choices: [{
			label: "Terima uangnya dan bagikan kuenya ke anak kost",
			outcomes: [{
				result: "Kepercayaan antara {bu} dan {name} makin kuat. Anak kost ikut ceria.",
				fx: [
					{
						t: "money",
						v: 3e5
					},
					{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "tepati_janji"
					},
					{
						t: "sat",
						to: "all",
						v: 3
					}
				]
			}]
		}, {
			label: "Terima pelunasannya dan tanyakan kabar keluarga di kampung",
			outcomes: [{
				result: "{name} senang bercerita bahwa keluarganya sudah baik-baik saja.",
				fx: [{
					t: "money",
					v: 3e5
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "{name} menitipkan amplop pelunasan di bawah pintu meja depan.",
			fx: [{
				t: "money",
				v: 3e5
			}]
		}
	},
	{
		id: "hb_ketinggalan_dompet_ojol",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, pesanan makanan {name} sudah tiba di depan gerbang, tapi dia lagi di kamar mandi dan belum bayar tunai!",
		choices: [{
			label: "Talangi dulu ke abang ojolnya supaya makanan tidak dingin",
			cost: 4e4,
			outcomes: [{
				result: "Sepuluh menit kemudian {name} mengganti uangnya sambil tertawa malu.",
				fx: [
					{
						t: "money",
						v: 4e4
					},
					{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "talangi_ojol"
					},
					{
						t: "sat",
						to: "subject",
						v: 3
					}
				]
			}]
		}, {
			label: "Minta abang ojol tunggu lima menit di kursi teras",
			outcomes: [{
				result: "{name} keluar buru-buru membayar sendiri, abang ojol mengerti.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Abang ojol menunggu lama dan kesal memberi rating rendah ke alamat kost.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hb_gitar_sore_akrab",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: { habit: "main_gitar_malam" } },
		text: "Sore cerah ini {name} main gitar akustik pelan di teras. Beberapa penghuni malah ikut duduk menyanyi santai.",
		choices: [{
			label: "Sajikan teh hangat dan kacang rebus biar makin akrab",
			cost: 45e3,
			outcomes: [{
				result: "Sore yang syahdu! Anak kost bercanda dan hubungan antar penghuni makin dekat.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "gitaran_sore"
				}]
			}]
		}, {
			label: "Nikmati dari teras sambil ingatkan berhenti sebelum magrib",
			outcomes: [{
				result: "Mereka patuh berhenti saat azan magrib berkumandang.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Mereka bernyanyi sampai senja lalu masuk kamar masing-masing.",
			fx: [{
				t: "sat",
				to: "all",
				v: 2
			}]
		}
	},
	{
		id: "hb_sepatu_hujan_basah_lorong",
		cat: "penghuni",
		weight: 4,
		world: {
			season: "hujan",
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, sepatu basah {name} ditinggal di depan pintu lorong sampai air lumpurnya mengotori keset bersama.",
		choices: [{
			label: "Sediakan rak sepatu bertingkat dengan tatakan air di teras",
			cost: 11e4,
			outcomes: [{
				result: "Semua sepatu basah tertata rapi di rak dan lorong tetap bersih.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Minta {name} taruh sepatunya di koran bekas di sudut luar",
			outcomes: [{
				result: "{name} langsung memindahkan sepatunya dan mengepel noda lumpur.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Jejak lumpur terbawa ke sepanjang lorong dan kamar mandi.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}]
		}
	},
	{
		id: "hb_laptop_tertinggal_ruang_tengah",
		cat: "penghuni",
		weight: 3,
		subject: { tenant: true },
		text: "Malam sudah larut, tapi laptop dan dompet {name} tertinggal di meja ruang tengah tanpa ada orang di sana.",
		choices: [{
			label: "Amankan ke dalam rumah dan kirim pesan ke {name}",
			outcomes: [{
				result: "Paginya {name} datang gugup dan lega barangnya aman di tangan {bu}.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 7,
					kind: "amankan_laptop"
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Ketuk {room} sekarang juga untuk mengembalikannya langsung",
			outcomes: [{
				result: "{name} kaget baru sadar ketiduran dan sangat berterima kasih.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "ketuk_laptop"
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Untungnya tak ada orang luar masuk, tapi {name} panik setengah mati waktu bangun.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}]
		}
	},
	{
		id: "hb_kulkas_penuh_makanan_basi",
		cat: "penghuni",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, rak dapur atau kotak simpan di ruang tengah berbau asam. Ternyata ada sisa sayur milik {name} yang lupa dibuang berminggu-minggu.",
		choices: [{
			label: "Ajak kerja bakti bersihkan area makan sambil beri label tanggal",
			cost: 3e4,
			outcomes: [{
				result: "Area makan kembali wangi dan anak kost sepakat rutin cek makanan tiap minggu.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 7
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Minta {name} langsung membuang wadahnya dan mencuci bersih",
			outcomes: [{
				result: "{name} malu dan langsung membereskannya dalam sepuluh menit.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}, {
					t: "sat",
					to: "subject",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Bau asam bertahan berhari-hari sampai lalat buah berdatangan.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -8
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "hb_penghuni_demam_sendirian",
		cat: "penghuni",
		weight: 4,
		subject: { tenant: true },
		text: "{bu}, {name} tidak keluar kamar seharian. Waktu dicek, badannya demam tinggi dan dia kehabisan obat serta makan.",
		choices: [{
			label: "Belikan bubur hangat, parasetamol, dan air minum",
			cost: 6e4,
			outcomes: [{
				result: "{name} terharu sampai bilang {bu} sudah seperti orang tuanya sendiri.",
				fx: [
					{
						t: "bond",
						to: "subject",
						v: 10,
						kind: "rawat_demam"
					},
					{
						t: "sat",
						to: "subject",
						v: 6
					},
					{
						t: "sick",
						to: "subject",
						days: 2
					}
				]
			}]
		}, {
			label: "Antarkan air hangat dan minta tetangga kamar ikut memantau",
			outcomes: [{
				result: "Teman sebelah ikut menengok sehingga {name} tak merasa sendirian.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 5,
					kind: "pantau_sakit"
				}, {
					t: "sick",
					to: "subject",
					days: 3
				}]
			}]
		}],
		ignore: {
			result: "{name} menggigil sendirian sampai besok pagi sebelum sempat ke klinik.",
			fx: [{
				t: "sick",
				to: "subject",
				days: 5
			}, {
				t: "sat",
				to: "subject",
				v: -6
			}]
		}
	},
	{
		id: "hb_lomba_masak_mie_tengah_malam",
		cat: "penghuni",
		weight: 1,
		chain: true,
		subject: {
			tenant: true,
			other: true
		},
		text: "Gara-gara kerja bakti beres-beres kemarin, {name} dan {other} malah jadi akrab dan bikin \"kompetisi mi instan paling enak\" di dapur!",
		choices: [{
			label: "Jadi juri dan traktir telur serta sawi buat semua peserta",
			cost: 5e4,
			outcomes: [{
				result: "Semua ketawa ngakak mencicipi kreasi mi masing-masing. Akrab sekali!",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "rift",
					v: 8
				}]
			}]
		}, {
			label: "Ikut mencicipi sedikit dan ingatkan cuci wajan setelah selesai",
			outcomes: [{
				result: "Keduanya semangat memasak lalu mencuci bersih semua alat dapur.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "rift",
					v: 5
				}]
			}]
		}],
		ignore: {
			result: "Mereka seru sendiri sambil makan mi berdua dan tertawa pelan.",
			fx: [{
				t: "rift",
				v: 4
			}, {
				t: "sat",
				to: "subject",
				v: 2
			}]
		}
	},
	{
		id: "hb_konflik_parkir_mepet",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { max: -15 }
		},
		text: "{bu}, {name} dan {other} adu mulut di parkiran! Motor {other} katanya selalu diparkir mepet sampai spion {name} tergores.",
		choices: [{
			label: "Buat garis cat batas parkir tiap motor biar adil dan rapi",
			cost: 7e4,
			outcomes: [{
				result: "Garis parkir rapi sekali, keduanya berhenti bertengkar soal ruang motor.",
				fx: [{
					t: "rift",
					v: 8
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Tukar posisi parkir mereka dan ingatkan saling tenggang rasa",
			outcomes: [{
				result: "Keduanya menurut meski masih agak dingin satu sama lain.",
				fx: [{
					t: "rift",
					v: 3
				}, {
					t: "sat",
					to: "subject",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Motor mereka saling berhimpitan lagi besoknya dan cekcok makin panas.",
			fx: [{
				t: "rift",
				v: -8
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "hb_arisan_ibu_rt_di_kost",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		from: "Bu Sri (tetangga)",
		text: "Permisi {bu}, arisan ibu-ibu RT minggu ini kebagian giliran rumah dekat sini. Boleh numpang pakai teras depan {kost}?",
		choices: [{
			label: "Boleh banget! Siapkan teh dan kue pasar buat ibu-ibu",
			cost: 12e4,
			outcomes: [{
				result: "Ibu-ibu RT senang melihat {kost} bersih dan asri. Banyak yang memuji!",
				fx: [{
					t: "rep",
					v: 3
				}, {
					t: "flag",
					key: "promo",
					days: 14
				}]
			}]
		}, {
			label: "Boleh pakai teras, cukup sediakan kursi dan air minum",
			outcomes: [{
				result: "Arisan berjalan lancar dan hubungan dengan warga makin baik.",
				fx: [{
					t: "rep",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Arisan dipindah ke balai RT karena tidak ada jawaban.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hb_gosip_grup_wa_panas",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true,
			relation: { max: -15 }
		},
		text: "{bu}, grup WhatsApp anak {kost} lagi memanas karena sindiran soal jadwal piket antara {name} dan {other}.",
		choices: [{
			label: "Tengahi di grup dan ajak bahas santai sambil ngopi sore",
			cost: 55e3,
			outcomes: [{
				result: "Salah paham terurai saat ketemu langsung. Piket kembali berjalan.",
				fx: [{
					t: "rift",
					v: 7
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Ambil alih penjadwalan piket mingguan agar adil untuk semua",
			outcomes: [{
				result: "Jadwal jelas membuat perdebatan di grup langsung berhenti.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "rift",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Grup chat jadi sepi canggung dan penghuni terpecah dua kubu.",
			fx: [{
				t: "flag",
				key: "kost_tegang",
				days: 10
			}, {
				t: "rift",
				v: -6
			}]
		}
	},
	{
		id: "hb_akrab_kerja_bakti_kecil",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { min: 10 }
		},
		text: "{bu}, mumpung libur, {name} dan {other} berinisiatif menyapu halaman dan merapikan pot tanaman depan {kost}.",
		choices: [{
			label: "Ikut bantu dan belikan es kelapa muda buat mereka",
			cost: 5e4,
			outcomes: [{
				result: "Halaman mengilap bersih dan semuanya tertawa senang.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 8
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "chain",
						id: "hb_lomba_masak_mie_tengah_malam",
						days: 5
					}
				]
			}]
		}, {
			label: "Apresiasi penuh dan sediakan sapu lidi baru",
			cost: 25e3,
			outcomes: [{
				result: "Halaman cepat bersih dan mereka senang inisiatifnya dihargai.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 6
				}, {
					t: "rift",
					v: 5
				}]
			}]
		}],
		ignore: {
			result: "Mereka tetap merapikan halaman berdua sambil ngobrol santai.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: 4
			}, {
				t: "rift",
				v: 3
			}]
		}
	},
	{
		id: "hb_buka_puasa_bersama_warga",
		cat: "sosial",
		weight: 3,
		world: {
			season: "ramadan",
			minTenants: 2
		},
		from: "Pak RT",
		text: "Assalamualaikum {bu}, pengurus masjid dan warga gang mau mengadakan buka bersama di jalan gang. Anak {kost} diundang ikut!",
		choices: [{
			label: "Sumbang dua dus gorengan dan ajak anak kost hadir",
			cost: 13e4,
			outcomes: [{
				result: "Suasana buka bersama akrab sekali antara warga gang dan penghuni {kost}.",
				fx: [
					{
						t: "rep",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 14
					}
				]
			}]
		}, {
			label: "Teruskan undangannya ke semua penghuni yang mau datang",
			outcomes: [{
				result: "Beberapa anak kost hadir dan berkenalan akrab dengan tetangga gang.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Hanya satu dua penghuni yang sempat mampir ke acara gang.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hb_tukang_bakso_langganan",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "Mang Bakso langganan lewat sore-sore sambil membunyikan mangkuk. {name} dan penghuni lain keluar teras pengin jajan!",
		choices: [{
			label: "Traktir anak kost semangkuk seorang biar makin betah!",
			cost: 12e4,
			outcomes: [{
				result: "Anak kost bersorak girang! Momen sederhana tapi bikin mereka betah sekali.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "bond",
					to: "all",
					v: 5,
					kind: "traktir_bakso"
				}]
			}]
		}, {
			label: "Ikut pesan semangkuk dan ngobrol bareng anak kost di teras",
			cost: 2e4,
			outcomes: [{
				result: "Obrolan sore mengalir santai, {name} senang {bu} mau membaur.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "ngobrol_bakso"
				}]
			}]
		}],
		ignore: {
			result: "Penghuni jajan masing-masing lalu masuk kembali ke kamar.",
			fx: [{
				t: "sat",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "hb_sumbangan_pernikahan_tetangga",
		cat: "sosial",
		weight: 3,
		world: { minDay: 40 },
		from: "Bu Sri (tetangga)",
		text: "{bu}, minggu depan anak tetangga sebelah di gang mau menikah dan mengundang keluarga {kost} ke syukuran.",
		choices: [{
			label: "Kirim bingkisan dan amplop atas nama {kost}",
			cost: 15e4,
			outcomes: [{
				result: "Tetangga sangat menghargai perhatian {kost}, hubungan warga makin erat.",
				fx: [{
					t: "rep",
					v: 3
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Titipkan ucapan selamat dan hadir sebentar di pagi hari",
			cost: 5e4,
			outcomes: [{
				result: "Silaturahmi tetap terjaga dengan baik tanpa keluar biaya besar.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Tetangga sempat menanyakan apakah {bu} sedang ke luar kota.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hb_bantuan_pindahan_teman",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { min: 20 }
		},
		text: "{name} mau memindahkan lemari kecil di kamarnya dan {other} langsung turun tangan ikut membantu angkat barang.",
		choices: [{
			label: "Sajikan minuman dingin dan cemilan buat keduanya",
			cost: 3e4,
			outcomes: [{
				result: "Kamar tertata rapi dan persahabatan mereka makin solid.",
				fx: [
					{
						t: "rift",
						v: 6
					},
					{
						t: "sat",
						to: "subject",
						v: 3
					},
					{
						t: "sat",
						to: "other",
						v: 3
					}
				]
			}]
		}, {
			label: "Pinjami troli kecil agar lantai tidak tergores",
			outcomes: [{
				result: "Lemari bergeser mulus tanpa goresan di lantai keramik.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 2
				}, {
					t: "rift",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Mereka berhasil menggeser lemari berdua sambil tertawa kelelahan.",
			fx: [{
				t: "rift",
				v: 3
			}]
		}
	},
	{
		id: "hb_pinjam_charger_hilang",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, {name} panik mencari charger laptopnya yang sempat dipinjamkan ke {other}, tapi {other} lupa menaruhnya di mana.",
		choices: [{
			label: "Bantu cari bersama di ruang tengah dan rak meja",
			outcomes: [{
				result: "Ketemu terselip di tas ransel dekat sofa! Keduanya lega dan tertawa.",
				fx: [{
					t: "rift",
					v: 4
				}, {
					t: "stress",
					to: "subject",
					v: -3
				}]
			}]
		}, {
			label: "Minta {other} tanggung jawab pinjami charger cadangan sementara",
			outcomes: [{
				result: "{other} meminjamkan cadangannya sampai ketemu besoknya.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 1
				}, {
					t: "rift",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Charger baru ketemu lusa dan {name} sempat tidak bisa pakai laptop.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 5
			}]
		}
	},
	{
		id: "hb_acara_nonton_timnas",
		cat: "sosial",
		weight: 4,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "Malam ini ada pertandingan timnas! {name} dan beberapa penghuni pengin nonton bareng di ruang tengah {kost}.",
		choices: [{
			label: "Pasang layar lebih besar dan belikan kacang serta teh hangat",
			cost: 8e4,
			outcomes: [{
				result: "Gol penentu bikin seisi kost bersorak bareng! Momen kebersamaan luar biasa.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 10
					},
					{
						t: "chain",
						id: "hb_nobar_lanjut",
						days: 7
					}
				]
			}]
		}, {
			label: "Izinkan nobar asal volume TV dijaga setelah jam 10",
			outcomes: [{
				result: "Anak kost tetap seru menonton dengan suara teriakan ditahan bantal.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Penghuni menonton sendiri-sendiri dari HP di kamar masing-masing.",
			fx: [{
				t: "sat",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "hb_nobar_lanjut",
		cat: "sosial",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "Sejak acara nobar kemarin, {name} mengusulkan bikin daftar putar film akhir pekan sebulan sekali di ruang tengah.",
		choices: [{
			label: "Setuju, jadikan agenda santai kost setiap akhir bulan",
			outcomes: [{
				result: "Anak kost semangat menulis daftar film pilihan mereka di papan tulis.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 4,
					kind: "usul_film"
				}]
			}]
		}, {
			label: "Boleh sesekali kalau tidak bentrok dengan pekan ujian",
			outcomes: [{
				result: "Penghuni setuju mengatur jadwal agar tetap seimbang antara belajar dan santai.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Usulan daftar film tenggelam oleh kesibukan kerja dan kuliah.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -1
			}]
		}
	},
	{
		id: "hb_surat_domisili_rt",
		cat: "sosial",
		weight: 3,
		subject: { tenant: true },
		text: "{bu}, {name} butuh surat pengantar domisili dari Pak RT untuk mengurus perpanjangan SIM atau rekening bank.",
		choices: [{
			label: "Bantu antar fotokopi KTP ke rumah Pak RT sore ini",
			outcomes: [{
				result: "Surat beres dalam sehari! {name} senang mengurus administrasi tanpa ribet.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 6,
					kind: "bantu_domisili"
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}, {
			label: "Berikan surat keterangan tinggal kost untuk dibawa sendiri ke Pak RT",
			outcomes: [{
				result: "{name} mengurus sendiri dengan lancar bermodal surat dari {bu}.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 3,
					kind: "surat_kost"
				}]
			}]
		}],
		ignore: {
			result: "{name} kebingungan menanyakan alamat rumah Pak RT ke tetangga.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "hb_syuting_iklan_gang",
		cat: "langka",
		weight: 2,
		world: {
			minDay: 60,
			minRep: 55
		},
		from: "system",
		text: "Kru iklan kopi keliling tertarik memakai teras depan {kost} yang asri untuk pengambilan gambar selama dua jam pagi ini!",
		choices: [{
			label: "Izinkan dengan biaya sewa lokasi dan pastikan tidak ganggu kamar",
			outcomes: [{
				result: "Syuting berjalan cepat dan tertib. Anak kost dapat suguhan kopi gratis pula!",
				fx: [
					{
						t: "money",
						v: 6e5
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "rep",
						v: 2
					}
				]
			}]
		}, {
			label: "Tolak halus demi ketenangan penghuni yang kerja shift malam",
			outcomes: [{
				result: "Penghuni yang istirahat di siang hari sangat berterima kasih atas pengertiannya.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Kru iklan pindah mencari lokasi sudut gang lain.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hb_kucing_kampung_melahirkan",
		cat: "langka",
		weight: 2,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}! Ada kucing belang melahirkan empat anak di gudang belakang dekat jemuran. {name} nemu mereka meringkuk di kardus bekas.",
		choices: [{
			label: "Siapkan selimut bekas dan makanan induknya selama menyusui",
			cost: 8e4,
			outcomes: [{
				result: "Anak-anak kucing tumbuh sehat dan anak kost sering menengok gemas.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 5
					},
					{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "rawat_kucing"
					},
					{
						t: "chain",
						id: "hb_kucing_melahirkan_lanjut",
						days: 21
					}
				]
			}]
		}, {
			label: "Pindahkan ke kotak aman di taman depan supaya tak mengotori jemuran",
			cost: 35e3,
			outcomes: [{
				result: "Jemuran bersih dan induk kucing tenang merawat anak-anaknya di sudut taman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Induk kucing memindahkan sendiri anak-anaknya ke kolong rumah tetangga.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}]
		}
	},
	{
		id: "hb_kucing_melahirkan_lanjut",
		cat: "langka",
		weight: 1,
		chain: true,
		subject: { tenant: true },
		text: "Anak-anak kucing di taman sudah mulai lincah bermain! Tetangga sekitar banyak yang datang melirik ingin mengadopsi.",
		choices: [{
			label: "Carikan pengadopsi penyayang lewat warga dan penghuni",
			outcomes: [{
				result: "Keempat anak kucing mendapat rumah baru yang hangat, satu tetap main di halaman.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "rep",
					v: 2
				}]
			}]
		}, {
			label: "Biarkan jadi maskot halaman {kost} dan patungan pakan ringan",
			cost: 1e5,
			outcomes: [{
				result: "Halaman {kost} makin hidup dan bebas tikus!",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Sebagian anak kucing diadopsi sendiri oleh anak-anak warga gang.",
			fx: [{
				t: "sat",
				to: "all",
				v: 2
			}]
		}
	},
	{
		id: "hb_alumni_sukses_kirim_bingkisan",
		cat: "langka",
		weight: 2,
		world: {
			minDay: 90,
			minRep: 60
		},
		from: "system",
		text: "Paket besar datang ke {kost}! Ternyata dari mantan penghuni tahun lalu yang sekarang sudah sukses bekerja dan mengirim pembuat kopi untuk ruang tengah.",
		choices: [{
			label: "Pasang di dapur bersama dan kirim foto terima kasih ke alumni itu",
			outcomes: [{
				result: "Penghuni sekarang senang menikmati kopi pagi gratis dan bangga tinggal di {kost}.",
				fx: [{
					t: "sat",
					to: "all",
					v: 6
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Simpan di meja depan untuk dipakai saat acara kumpul kost",
			outcomes: [{
				result: "Alat kopi jadi kebanggaan baru saat menjamu tamu dan acara bersama.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}],
		ignore: {
			result: "Kardus paket baru dibuka beberapa hari kemudian oleh penghuni.",
			fx: [{
				t: "sat",
				to: "all",
				v: 2
			}]
		}
	},
	{
		id: "hb_kesasar_turis_tanya_jalan",
		cat: "langka",
		weight: 2,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "Dua pelancong bersepeda kesasar masuk gang {kost} karena salah baca peta digital. {name} bantu menerjemahkan tapi mereka kehabisan air.",
		choices: [{
			label: "Isikan botol minum mereka, tunjukkan rute keluar, dan beri pisang",
			cost: 25e3,
			outcomes: [{
				result: "Mereka sangat terkesan dengan keramahan warga dan mengunggah ulasan positif tentang gang ini!",
				fx: [{
					t: "rep",
					v: 3
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}, {
			label: "Tunjukkan arah jalan raya terdekat lewat peta",
			outcomes: [{
				result: "Pelancong mengucap terima kasih dan melanjutkan perjalanan.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Mereka memutar balik sendiri setelah bertanya di ujung gang.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -1
			}]
		}
	},
	{
		id: "hb_penemuan_uang_di_mesin_cuci",
		cat: "langka",
		weight: 2,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, waktu membersihkan saringan area cuci, ditemukan uang Rp200 ribu terlipat rapi tanpa ada yang mengaku punya siapa.",
		choices: [{
			label: "Umumkan di grup kost dan tunggu pemiliknya menyebutkan ciri lipatan",
			outcomes: [{
				result: "Ternyata milik {name} yang lupa dikeluarkan dari saku celana! Kejujuran {bu} dipuji semua.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 8,
					kind: "kembalikan_uang"
				}, {
					t: "rep",
					v: 3
				}]
			}]
		}, {
			label: "Masukkan ke kas kebersihan kost setelah seminggu tak ada yang klaim",
			outcomes: [{
				result: "Seminggu berlalu tanpa klaim, uang dipakai beli sabun dan pewangi bersama.",
				fx: [{
					t: "money",
					v: 2e5
				}, {
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Uang ditaruh di stoples meja depan sampai akhirnya diambil pemiliknya.",
			fx: [{
				t: "sat",
				to: "all",
				v: 1
			}]
		}
	},
	{
		id: "hb_listrik_token_bonus_pln",
		cat: "langka",
		weight: 2,
		world: { minDay: 60 },
		from: "system",
		text: "Ada program promo isi ulang token listrik dari aplikasi bank dengan potongan biaya admin dan cashback lumayan.",
		choices: [{
			label: "Isi stok token lebih awal untuk menghemat tagihan bulan ini",
			cost: 2e5,
			outcomes: [{
				result: "Dapat potongan tagihan dan cashback langsung masuk saldo kas!",
				fx: [{
					t: "money",
					v: 28e4
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Bagikan info promonya ke anak kost yang pakai token pribadi",
			outcomes: [{
				result: "Anak kost berterima kasih atas info hematnya.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "rep",
					v: 1
				}]
			}]
		}],
		ignore: {
			result: "Masa promo berakhir sore ini tanpa sempat dipakai.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	}
]);
// src/data/events/hubungan.ts
/**
* Kejadian hubungan antar penghuni. Dipilih berdasarkan graf hubungan:
* konflik muncul di antara yang renggang, kejadian hangat di antara yang akrab.
*/
var hubungan_default = defineEvents([
	{
		id: "hub_cekcok_lorong",
		cat: "sosial",
		weight: 7,
		cooldown: 25,
		expire: 2,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { max: -20 }
		},
		text: "{bu}, {name} dan {other} adu mulut di lorong sampai ditonton penghuni lain. Awalnya soal sepele, tapi nadanya sudah sama-sama tinggi dan keduanya nggak mau mengalah.",
		choices: [
			{
				label: "Panggil keduanya dan damaikan di ruang tamu",
				outcomes: [{
					w: 3,
					result: "Dengan teh hangat dan nada tenang, kamu bikin mereka saling mendengar. Belum akrab, tapi sudah bisa saling sapa.",
					fx: [
						{
							t: "rift",
							v: 12
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "sat",
							to: "other",
							v: 2
						}
					]
				}, {
					w: 2,
					result: "Masing-masing merasa kamu berpihak ke yang lain. Mereka bubar dengan wajah masam.",
					fx: [
						{
							t: "rift",
							v: -3
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "stress",
							to: "other",
							v: 3
						}
					]
				}]
			},
			{
				label: "Pindahkan {other} ke kamar yang jauh dari {name}",
				outcomes: [{
					result: "{other} agak kesal karena harus pindah, tapi jarak membuat suasana jauh lebih tenang.",
					fx: [
						{
							t: "relocate",
							to: "other"
						},
						{
							t: "rift",
							v: 6
						},
						{
							t: "sat",
							to: "other",
							v: -3
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						}
					]
				}]
			},
			{
				label: "Biarkan mereka selesaikan sendiri",
				outcomes: [{
					w: 1,
					result: "Setelah dua hari saling diam, mereka melunak sendiri.",
					fx: [{
						t: "rift",
						v: 4
					}]
				}, {
					w: 2,
					result: "Tidak ada yang mau minta maaf duluan. Lorong jadi tegang dan penghuni lain ikut nggak nyaman.",
					fx: [{
						t: "rift",
						v: -8
					}, {
						t: "sat",
						to: "all",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Pertengkaran berlanjut tiap malam. Penghuni lain mulai membicarakannya di belakang.",
			fx: [
				{
					t: "rift",
					v: -10
				},
				{
					t: "sat",
					to: "all",
					v: -3
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "hub_gosip_tukang_ghibah",
		cat: "sosial",
		weight: 5,
		cooldown: 40,
		world: { minTenants: 3 },
		subject: {
			tenant: { trait: "tukang_ghibah" },
			other: true
		},
		boost: [{
			world: { maxRep: 45 },
			mult: 1.4
		}],
		from: "other",
		text: "{bu}, {other} ini. Katanya {name} suka ngomongin saya ke penghuni lain: soal pekerjaan, soal pacar, semuanya. Saya jadi nggak enak jalan di lorong.",
		choices: [
			{
				label: "Tegur {name} empat mata, tanpa mempermalukan",
				outcomes: [{
					w: 3,
					result: "{name} malu dan berjanji jaga omongan. Gosipnya mereda.",
					fx: [{
						t: "rift",
						v: 6
					}, {
						t: "bond",
						to: "subject",
						v: 2,
						kind: "ditegur_halus"
					}]
				}, {
					w: 1,
					result: "{name} menyangkal dan malah ngambek karena merasa dituduh.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "rift",
						v: -3
					}]
				}]
			},
			{
				label: "Kumpulkan semua penghuni dan bahas etika bertetangga",
				cost: 3e4,
				outcomes: [{
					result: "Sambil makan gorengan, kamu bahas aturan main bersama tanpa menyebut nama. Suasana lebih cair.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "flag",
						key: "kost_akrab",
						days: 14
					}]
				}]
			},
			{
				label: "Ini urusan mereka, bukan urusanku",
				outcomes: [{
					result: "{other} merasa nggak dibela dan makin menjauh dari {name}.",
					fx: [{
						t: "rift",
						v: -7
					}, {
						t: "bond",
						to: "other",
						v: -3,
						kind: "keluhan_diabaikan"
					}]
				}]
			}
		],
		ignore: {
			result: "Gosip makin liar sampai {other} berhenti makan di ruang tengah.",
			fx: [{
				t: "rift",
				v: -9
			}, {
				t: "stress",
				to: "other",
				v: 5
			}]
		}
	},
	{
		id: "hub_pinjam_barang_tak_balik",
		cat: "sosial",
		weight: 5,
		cooldown: 35,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true
		},
		from: "other",
		text: "{bu}, sebulan lalu {name} pinjam rice cooker saya dan sampai sekarang nggak dibalikin. Saya udah tagih halus, katanya \"iya nanti\". Saya nggak enak ribut, tapi masa begini terus?",
		choices: [
			{
				label: "Tagihkan ke {name} dengan sopan",
				outcomes: [{
					w: 3,
					result: "{name} kaget, buru-buru mengembalikannya sambil minta maaf.",
					fx: [{
						t: "rift",
						v: 3
					}, {
						t: "bond",
						to: "other",
						v: 2,
						kind: "dibantu_tagih"
					}]
				}, {
					w: 1,
					result: "Ternyata rice cooker-nya sudah rusak dan {name} takut bilang. Suasana canggung.",
					fx: [{
						t: "rift",
						v: -4
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Beli rice cooker baru untuk {other} dari kas kost",
				cost: 25e4,
				outcomes: [{
					result: "{other} terharu dan {name} lega karena nggak jadi diributkan. Kedua-duanya berutang budi.",
					fx: [
						{
							t: "bond",
							to: "other",
							v: 4,
							kind: "diganti_barang"
						},
						{
							t: "bond",
							to: "subject",
							v: 2,
							kind: "diselamatkan_malu"
						},
						{
							t: "rift",
							v: 5
						}
					]
				}]
			},
			{
				label: "Suruh mereka bicara sendiri",
				outcomes: [{
					result: "Mereka sama-sama gengsi. Masalah kecil itu jadi duri di antara keduanya.",
					fx: [{
						t: "rift",
						v: -6
					}]
				}]
			}
		],
		ignore: {
			result: "Rice cooker itu tak pernah kembali, dan {other} berhenti menyapa {name}.",
			fx: [{
				t: "rift",
				v: -8
			}, {
				t: "sat",
				to: "other",
				v: -3
			}]
		}
	},
	{
		id: "hub_tuduhan_kehilangan",
		cat: "sosial",
		weight: 4,
		cooldown: 60,
		expire: 2,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			other: true,
			relation: { max: -15 }
		},
		text: "{bu}, uang Rp50.000 di lemari saya hilang. {name} yakin yang ambil {other}, karena cuma dia yang sering lewat depan kamar. Tapi nggak ada bukti, {bu}.",
		choices: [
			{
				label: "Periksa kejadiannya dengan adil, tanpa menuduh",
				outcomes: [{
					w: 2,
					result: "Ternyata uangnya terselip di saku jaket {name}. Dia malu besar dan minta maaf ke {other}.",
					fx: [
						{
							t: "rift",
							v: 10
						},
						{
							t: "sat",
							to: "other",
							v: 4
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "dibela_adil"
						}
					]
				}, {
					w: 1,
					result: "Tidak ketemu apa-apa. Kamu menyarankan pasang gembok, dan semua jadi lebih waspada.",
					fx: [{
						t: "rift",
						v: -2
					}, {
						t: "stress",
						to: "subject",
						v: 2
					}]
				}]
			},
			{
				label: "Bilang pada keduanya: jangan saling tuduh tanpa bukti",
				outcomes: [{
					result: "Tegas tapi netral. {other} lega, {name} agak tersinggung tapi mengerti.",
					fx: [
						{
							t: "rift",
							v: 3
						},
						{
							t: "sat",
							to: "other",
							v: 2
						},
						{
							t: "sat",
							to: "subject",
							v: -2
						}
					]
				}]
			},
			{
				label: "Percaya {name} dan tegur {other}",
				outcomes: [{
					result: "{other} dibuat malu di depan banyak orang padahal belum tentu bersalah. Dia sakit hati.",
					fx: [
						{
							t: "rift",
							v: -12
						},
						{
							t: "sat",
							to: "other",
							v: -9
						},
						{
							t: "bond",
							to: "other",
							v: -8,
							kind: "dituduh_tanpa_bukti"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Tuduhan itu menyebar dari mulut ke mulut. Hubungan mereka retak parah.",
			fx: [{
				t: "rift",
				v: -12
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "hub_bantu_teman_sakit",
		cat: "sosial",
		weight: 5,
		cooldown: 30,
		world: { minTenants: 2 },
		subject: {
			tenant: { sick: true },
			other: true,
			relation: { min: 20 }
		},
		from: "other",
		text: "{bu}, {name} lagi demam dan nggak kuat turun beli makan. Saya bolak-balik anterin bubur dan obat dari warung. Boleh nggak saya pakai dapur belakang buat masakin dia sup?",
		choices: [
			{
				label: "Silakan, sekalian pakai bahan dapur kost",
				cost: 4e4,
				outcomes: [{
					result: "Sup hangat dan perhatian membuat {name} cepat pulih. Ikatan mereka makin erat.",
					fx: [
						{
							t: "rift",
							v: 6
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "stress",
							to: "subject",
							v: -5
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "didukung_merawat"
						}
					]
				}]
			},
			{
				label: "Boleh, tapi dapurnya harus dibereskan setelahnya",
				outcomes: [{
					result: "{other} mengangguk patuh. Dapur bersih dan {name} terbantu.",
					fx: [{
						t: "rift",
						v: 4
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Sebaiknya {name} dibawa ke klinik saja",
				cost: 8e4,
				outcomes: [{
					result: "Kamu antar {name} ke klinik bareng {other}. Hasilnya cepat, dan keduanya berterima kasih padamu.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "diantar_ke_klinik"
						},
						{
							t: "rift",
							v: 3
						}
					]
				}]
			}
		],
		ignore: {
			result: "{other} merawat {name} seadanya, tanpa dukungan dari kost. Mereka tetap akrab, tapi merasa sendiri.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}]
		}
	},
	{
		id: "hub_belajar_bareng",
		cat: "sosial",
		weight: 4,
		cooldown: 40,
		world: { minTenants: 2 },
		subject: {
			tenant: { occupation: ["mahasiswa"] },
			other: { occupation: ["mahasiswa"] },
			relation: { min: 10 }
		},
		text: "{bu}, saya sama {other} mau belajar bareng buat ujian, tapi kamar sempit banget. Boleh nggak kami pakai ruang tamu sampai agak malam? Janji nggak berisik.",
		choices: [
			{
				label: "Boleh, sekalian siapkan teh dan camilan",
				cost: 25e3,
				outcomes: [{
					result: "Mereka belajar semalaman dan lulus ujian dengan nilai bagus. Kost jadi terasa seperti rumah.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "sat",
							to: "other",
							v: 5
						},
						{
							t: "rift",
							v: 5
						},
						{
							t: "stress",
							to: "subject",
							v: -4
						}
					]
				}]
			},
			{
				label: "Boleh sampai jam 10 malam saja",
				outcomes: [{
					w: 3,
					result: "Mereka menepati jam dan belajar tenang.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 2
					}, {
						t: "rift",
						v: 3
					}]
				}, {
					w: 1,
					result: "Jam 10 tepat mereka diusir padahal belum selesai. Mereka kesal tapi menurut.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Tidak boleh, ruang tamu bukan tempat belajar",
				outcomes: [{
					result: "Mereka belajar di warung kopi sampai larut. Sedikit kecewa, tapi tidak ada drama.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "sat",
						to: "other",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Tanpa jawaban, mereka belajar di lorong. Penghuni lain sempat terganggu.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -2
			}]
		}
	},
	{
		id: "hub_geng_nongkrong_malam",
		cat: "sosial",
		weight: 4,
		cooldown: 40,
		world: { minTenants: 3 },
		subject: {
			tenant: { noTrait: "pendiam" },
			other: { noTrait: "pendiam" },
			relation: { min: 25 }
		},
		text: "{bu}, {name} dan {other} nongkrong di teras sampai lewat tengah malam, ketawa-ketiwi sambil nyalain musik. Mereka asyik banget, tapi kamar sebelah mulai terganggu.",
		choices: [
			{
				label: "Gabung sebentar, lalu ingatkan jam tenang dengan halus",
				outcomes: [{
					w: 3,
					result: "Kamu ikut ketawa dulu, baru bilang \"jam 11 ya\". Mereka paham dan malah senang kamu hangat.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "diajak_nongkrong"
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "diajak_nongkrong"
						},
						{
							t: "sat",
							to: "neighbors",
							v: 2
						}
					]
				}, {
					w: 1,
					result: "Mereka merasa kamu ikut campur di waktu santai. Suasana sedikit dingin.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -2
					}]
				}]
			},
			{
				label: "Tegur keras lewat chat grup",
				outcomes: [{
					result: "Teras sepi seketika, tapi dua penghuni itu merasa dipermalukan di depan semua orang.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "sat",
							to: "other",
							v: -5
						},
						{
							t: "sat",
							to: "neighbors",
							v: 3
						}
					]
				}]
			},
			{
				label: "Biarkan, anak muda wajar",
				outcomes: [{
					result: "Mereka makin akrab, tapi tetangga kamar mulai jengkel diam-diam.",
					fx: [{
						t: "rift",
						v: 4
					}, {
						t: "sat",
						to: "neighbors",
						v: -5
					}]
				}]
			}
		],
		ignore: {
			result: "Teras jadi markas nongkrong tiap malam. Penghuni sebelah mengeluh ke penghuni lain.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -6
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "hub_naksir_sesama_penghuni",
		cat: "sosial",
		weight: 3,
		cooldown: 90,
		once: true,
		world: {
			minTenants: 3,
			kostType: "campur"
		},
		subject: {
			tenant: {
				minAge: 20,
				maxAge: 35
			},
			other: {
				minAge: 20,
				maxAge: 35
			},
			relation: { min: 40 }
		},
		text: "{bu}, kayaknya {name} dan {other} lagi dekat banget. Sering berduaan di teras, pulang bareng, dan saling jemput. Penghuni lain mulai ngomongin.",
		choices: [
			{
				label: "Biarkan saja, asal tahu aturan kost",
				outcomes: [{
					result: "Mereka berterima kasih karena nggak dihakimi. Kabar manis atau pahit nanti kita lihat.",
					fx: [{
						t: "rift",
						v: 6
					}, {
						t: "chain",
						id: "hub_pacaran_putus_atau_lanjut",
						days: 25
					}]
				}]
			},
			{
				label: "Ingatkan soal aturan tamu dan batasan kamar",
				outcomes: [{
					w: 2,
					result: "Mereka mengangguk dan menjaga sikap. Gosipnya perlahan padam.",
					fx: [{
						t: "chain",
						id: "hub_pacaran_putus_atau_lanjut",
						days: 25
					}]
				}, {
					w: 1,
					result: "Mereka merasa dikekang dan jadi lebih sembunyi-sembunyi.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "sat",
							to: "other",
							v: -3
						},
						{
							t: "chain",
							id: "hub_pacaran_putus_atau_lanjut",
							days: 20
						}
					]
				}]
			},
			{
				label: "Godain mereka biar penghuni lain berhenti bisik-bisik",
				outcomes: [{
					result: "Suasana mencair, tawa terdengar di mana-mana. Mereka malu tapi senang.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 4
						},
						{
							t: "chain",
							id: "hub_pacaran_putus_atau_lanjut",
							days: 25
						}
					]
				}]
			}
		],
		ignore: {
			result: "Gosip makin kencang dan dua orang itu jadi canggung di depan penghuni lain.",
			fx: [{
				t: "rift",
				v: -3
			}, {
				t: "chain",
				id: "hub_pacaran_putus_atau_lanjut",
				days: 25
			}]
		}
	},
	{
		id: "hub_pacaran_putus_atau_lanjut",
		cat: "sosial",
		chain: true,
		weight: 3,
		expire: 4,
		from: "other",
		text: "{bu}, soal saya dan {name}... ternyata kami nggak cocok dan sudah putus. Tapi kamar kami bersebelahan, tiap hari ketemu. Saya jadi nggak nyaman di sini.",
		choices: [
			{
				label: "Pindahkan {other} ke kamar lain yang jauh",
				outcomes: [{
					result: "Jarak membantu. Mereka bisa bernapas lega dan pelan-pelan berdamai.",
					fx: [
						{
							t: "relocate",
							to: "other"
						},
						{
							t: "rift",
							v: 5
						},
						{
							t: "stress",
							to: "other",
							v: -5
						}
					]
				}]
			},
			{
				label: "Ajak mereka bicara dewasa soal berbagi lorong",
				outcomes: [{
					w: 1,
					result: "Mereka sepakat saling menghormati. Tidak akrab, tapi tidak lagi saling menghindar.",
					fx: [{
						t: "rift",
						v: 8
					}, {
						t: "sat",
						to: "other",
						v: 3
					}]
				}, {
					w: 1,
					result: "Pembicaraan berujung air mata. Mereka tetap saling menghindar.",
					fx: [{
						t: "stress",
						to: "other",
						v: 5
					}, {
						t: "stress",
						to: "subject",
						v: 5
					}]
				}]
			},
			{
				label: "Itu urusan pribadi mereka",
				outcomes: [{
					result: "Salah satunya akhirnya mulai mencari kost lain.",
					fx: [
						{
							t: "sat",
							to: "other",
							v: -7
						},
						{
							t: "rift",
							v: -6
						},
						{
							t: "leave",
							to: "other",
							reason: "tidak_betah"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Keduanya saling menghindar, makan di waktu berbeda, dan satu per satu mulai murung.",
			fx: [
				{
					t: "stress",
					to: "other",
					v: 6
				},
				{
					t: "stress",
					to: "subject",
					v: 6
				},
				{
					t: "rift",
					v: -5
				}
			]
		}
	},
	{
		id: "hub_kubu_grup_chat",
		cat: "sosial",
		weight: 4,
		cooldown: 60,
		world: { minTenants: 4 },
		text: "{bu}, grup WhatsApp kost lagi panas. Gara-gara jadwal bersih-bersih lorong dan patungan fasilitas bersama, penghuni terbelah jadi dua kubu. Ada yang sudah keluar dari grup.",
		choices: [
			{
				label: "Adakan rapat kecil sambil makan malam",
				cost: 6e4,
				outcomes: [{
					w: 3,
					result: "Sepiring nasi goreng melumerkan ketegangan. Aturan baru disepakati bersama.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "flag",
						key: "kost_akrab",
						days: 21
					}]
				}, {
					w: 1,
					result: "Rapat malah jadi ajang saling sindir. Kamu menyudahinya sebelum makin panas.",
					fx: [{
						t: "sat",
						to: "all",
						v: -2
					}, {
						t: "flag",
						key: "kost_tegang",
						days: 10
					}]
				}]
			},
			{
				label: "Tetapkan jadwal dan aturan sepihak",
				outcomes: [{
					result: "Jadwal jelas, tapi ada yang merasa nggak dimintai pendapat. Mereka patuh sambil menggerutu.",
					fx: [{
						t: "sat",
						to: "all",
						v: -1
					}, {
						t: "stress",
						to: "all",
						v: -2
					}]
				}]
			},
			{
				label: "Jangan ikut campur grup anak kost",
				outcomes: [{
					result: "Perang dingin berlanjut seminggu. Penghuni makin jarang ngobrol.",
					fx: [{
						t: "flag",
						key: "kost_tegang",
						days: 14
					}, {
						t: "sat",
						to: "all",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Grup bubar dan penghuni jadi saling menghindar di lorong.",
			fx: [{
				t: "flag",
				key: "kost_tegang",
				days: 14
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "hub_kejutan_ulang_tahun",
		cat: "sosial",
		weight: 4,
		cooldown: 50,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true,
			relation: { min: 30 }
		},
		from: "other",
		text: "{bu}, {name} ulang tahun besok dan saya mau bikin kejutan kecil di ruang tamu. Boleh pinjam ruangannya? Kalau {bu} mau ikut bantu urunan kue, kami senang banget.",
		choices: [
			{
				label: "Bantu belikan kue dan ikut merayakan",
				cost: 6e4,
				outcomes: [{
					result: "Lagu selamat ulang tahun terdengar sampai gang. {name} menangis haru, dan seluruh kost ikut senang.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "sat",
							to: "all",
							v: 2
						},
						{
							t: "rift",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "dikejutkan_ulang_tahun"
						},
						{
							t: "rep",
							v: .5
						}
					]
				}]
			},
			{
				label: "Izinkan pakai ruang tamu saja",
				outcomes: [{
					result: "Kejutan sederhana tapi manis. {name} bahagia dan makin akrab dengan {other}.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 4
					}, {
						t: "rift",
						v: 5
					}]
				}]
			},
			{
				label: "Tolak, lagi capek dan ruang tamu mau dibersihkan",
				outcomes: [{
					result: "{other} kecewa tapi paham. Mereka merayakan di luar, dan terasa agak jauh dari kost.",
					fx: [{
						t: "sat",
						to: "other",
						v: -3
					}, {
						t: "bond",
						to: "other",
						v: -2,
						kind: "ditolak_ruang_tamu"
					}]
				}]
			}
		],
		ignore: {
			result: "Tanpa jawabanmu, mereka merayakan seadanya di kamar. Sedikit sepi.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -1
			}]
		}
	}
]);
// src/data/events/inti.ts
/**
* Kejadian contoh/inti. Jadi acuan gaya penulisan untuk berkas konten lain:
* pilihan yang sama-sama punya untung dan rugi, hasil yang bisa berantai, dan teks yang
* terdengar seperti orang Indonesia sungguhan.
*/
var inti_default = defineEvents([
	{
		id: "ac_bocor",
		cat: "perbaikan",
		weight: 6,
		cooldown: 70,
		world: { minTenants: 1 },
		subject: {
			tenant: true,
			room: { facility: "ac" }
		},
		boost: [{
			world: { season: "hujan" },
			mult: 1.5
		}],
		text: "{bu}, AC di {room} bocor nih, airnya netes ke kasur. Saya udah taruh ember tapi tetep becek. Gimana ya, {bu}?",
		choices: [
			{
				label: "Panggil tukang AC hari ini",
				cost: 25e4,
				outcomes: [{
					result: "Tukang AC langganan datang sore itu, ternyata cuma selang buangnya mampet. Beres, {name} lega banget.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 6
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "perbaikan_cepat"
						}
					]
				}]
			},
			{
				label: "Suruh tunggu, minggu depan baru dibenerin",
				outcomes: [{
					result: "\"Iya deh {bu}, saya tahan dulu,\" kata {name}, tapi mukanya kelihatan kecut.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "promise",
						days: 7
					}]
				}]
			},
			{
				label: "Coba bersihin sendiri bareng penjaga",
				cost: 4e4,
				outcomes: [{
					w: 3,
					result: "Selang buangnya berhasil dibersihin, AC kering lagi. Hemat!",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 4
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 2,
					result: "Malah salah pasang, airnya nyembur ke mana-mana. Akhirnya tetap harus panggil tukang besok.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -4
						},
						{
							t: "money",
							v: -25e4
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 5
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} akhirnya ngepel sendiri tiap pagi. Dia nggak bilang apa-apa, tapi jelas nggak senang.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -8
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "laporan_diabaikan"
			}]
		}
	},
	{
		id: "token_habis_malam",
		cat: "perbaikan",
		weight: 5,
		cooldown: 60,
		expire: 1,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, listrik di kost padam, kayaknya token habis. Udah jam 11 malam, gelap banget. Gimana, {bu}?",
		choices: [{
			label: "Isi token sekarang lewat aplikasi",
			cost: 1e5,
			outcomes: [{
				result: "Lampu nyala lagi dalam semenit. Anak-anak kost bersorak dari kamar masing-masing.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}, {
			label: "Besok pagi aja, tidur dulu",
			outcomes: [{
				result: "Semalaman gerah tanpa kipas. Paginya {name} cerita ke teman-temannya kalau kost ini sering lalai.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: -6
					},
					{
						t: "stress",
						to: "all",
						v: 5
					},
					{
						t: "rep",
						v: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Listrik padam sampai pagi dan semua orang kesal. Ada yang pindah tidur ke teras.",
			fx: [{
				t: "sat",
				to: "all",
				v: -8
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "banjir",
		cat: "alam",
		weight: 3,
		cooldown: 120,
		expire: 1,
		world: {
			season: "hujan",
			minDay: 20
		},
		boost: [{
			world: { roomCleanBelow: 40 },
			mult: 1.5
		}],
		from: "system",
		text: "Hujan deras seharian, selokan di gang meluap. Air mulai masuk sampai teras kost dan masih naik. Kamar lantai bawah terancam!",
		choices: [{
			label: "Sedot air pakai pompa sewaan, siagakan karung pasir",
			cost: 3e5,
			outcomes: [{
				w: 3,
				result: "Pompa dan karung pasir menahan air. Cuma teras yang tergenang dan tiga jam kemudian surut.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -8
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "sigap_banjir"
					},
					{
						t: "chain",
						id: "banjir_surut",
						days: 1
					}
				]
			}, {
				w: 1,
				result: "Air naik terlalu cepat, dua kamar bawah tetap kemasukan. Semua orang bantu mengungsikan barang.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "condition",
						v: -6
					},
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -15
					},
					{
						t: "flag",
						key: "banjir",
						days: 3
					},
					{
						t: "chain",
						id: "banjir_surut",
						days: 2
					}
				]
			}]
		}, {
			label: "Suruh semua naikkan barang ke atas, tunggu surut",
			outcomes: [{
				result: "Air sempat masuk kamar bawah. Barang selamat, lantai penuh lumpur, dan bau lembap menyengat.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -18
					},
					{
						t: "room",
						to: "all",
						field: "condition",
						v: -4
					},
					{
						t: "sat",
						to: "all",
						v: -5
					},
					{
						t: "flag",
						key: "banjir",
						days: 3
					},
					{
						t: "chain",
						id: "banjir_surut",
						days: 2
					}
				]
			}]
		}],
		ignore: {
			result: "Air masuk kemana-mana saat semua orang panik. Kerusakan lebih parah dan ada yang kehilangan barang.",
			fx: [
				{
					t: "room",
					to: "all",
					field: "condition",
					v: -10
				},
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -25
				},
				{
					t: "sat",
					to: "all",
					v: -12
				},
				{
					t: "rep",
					v: -2
				},
				{
					t: "flag",
					key: "banjir",
					days: 4
				}
			]
		}
	},
	{
		id: "banjir_surut",
		cat: "alam",
		chain: true,
		weight: 1,
		expire: 3,
		from: "system",
		text: "Air banjir sudah surut. Tinggal lumpur dan bau lembap di mana-mana. Penghuni menunggu keputusanmu soal bersih-bersih.",
		choices: [{
			label: "Sewa jasa bersih-bersih profesional",
			cost: 6e5,
			outcomes: [{
				result: "Dua orang tukang datang bawa selang dan disinfektan. Sore harinya kost wangi lagi.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 35
					},
					{
						t: "sat",
						to: "all",
						v: 6
					},
					{
						t: "flag",
						key: "x_banjir_bersih",
						days: 30
					}
				]
			}]
		}, {
			label: "Kerja bakti bersama anak kost",
			outcomes: [{
				result: "Seharian kerja bakti sambil ketawa-ketiwi dan makan gorengan. Capek, tapi kost jadi lebih akrab.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 22
					},
					{
						t: "stress",
						to: "all",
						v: 4
					},
					{
						t: "bond",
						to: "all",
						v: 4,
						kind: "kerja_bakti_bareng"
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 14
					}
				]
			}]
		}],
		ignore: {
			result: "Lumpur mengering jadi kerak, bau makin parah. Banyak yang mulai kepikiran cari kost lain.",
			fx: [
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -10
				},
				{
					t: "sat",
					to: "all",
					v: -8
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	}
]);
// src/data/events/keamanan.ts
/** Kejadian keamanan: maling, orang asing, pagar, dan penagih nyasar. */
var keamanan_default = defineEvents([
	{
		id: "aman_maling_motor_parkiran",
		cat: "keamanan",
		weight: 4,
		cooldown: 80,
		world: { minTenants: 3 },
		subject: { tenant: true },
		from: "subject",
		text: "{bu}, motor saya hilang dari parkiran! Tadi malam masih ada, pagi ini tinggal bekas rantai. Gimana ini, {bu}?",
		choices: [
			{
				label: "Laporkan ke polisi dan temani {name} bikin laporan",
				outcomes: [{
					result: "Berjam-jam di kantor polisi, laporan dibuat. {name} terharu karena ditemani, meski motornya belum tentu kembali.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "ditemani_lapor"
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "chain",
							id: "aman_maling_motor_kabar_polisi",
							days: 6
						}
					]
				}]
			},
			{
				label: "Tanya warga dan cek rekaman CCTV warung depan",
				outcomes: [{
					w: 2,
					result: "Penjaga warung menemukan rekaman samar. Pelaku pakai jaket hitam, belum terlihat jelas.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 3,
						kind: "cari_pelaku"
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}, {
					w: 1,
					result: "Warga malah saling curiga dan gang jadi tegang.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "stress",
						to: "all",
						v: 4
					}]
				}]
			},
			{
				label: "Bilang itu risiko pribadi, kost tidak bertanggung jawab",
				outcomes: [{
					result: "{name} kecewa berat. Penghuni lain ikut khawatir kalau motor mereka bernasib sama.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -10
						},
						{
							t: "sat",
							to: "all",
							v: -3
						},
						{
							t: "rep",
							v: -2
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} lapor sendiri ke polisi dan merasa tidak dibela. Anak kost lain jadi parno parkir di sini.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -5
				},
				{
					t: "bond",
					to: "subject",
					v: -8,
					kind: "kemalingan_diabaikan"
				},
				{
					t: "rep",
					v: -2
				}
			]
		}
	},
	{
		id: "aman_maling_motor_kabar_polisi",
		cat: "keamanan",
		chain: true,
		weight: 1,
		from: "system",
		text: "Polisi menghubungi: motor {name} ditemukan di bengkel bekas, tinggal sebagian. Pelaku masih diburu. Butuh keputusan soal pengamanan parkiran.",
		choices: [
			{
				label: "Pasang kunci ganda dan gembok rantai bersama untuk semua motor",
				cost: 4e5,
				outcomes: [{
					result: "Parkiran kini berantai ganda dan {name} lega. Anak kost merasa lebih aman.",
					fx: [{
						t: "sat",
						to: "all",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 4,
						kind: "parkiran_aman"
					}]
				}]
			},
			{
				label: "Ganti ongkos sebagian motor {name}",
				cost: 15e5,
				outcomes: [{
					result: "{name} terharu dan bilang tidak akan pindah kost ini. Kamu dikenal juragan yang bertanggung jawab.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 12,
						kind: "diganti_rugi"
					}, {
						t: "rep",
						v: 2
					}]
				}]
			},
			{
				label: "Biarkan proses hukum berjalan",
				outcomes: [{
					result: "Kasus mandek tanpa kabar. {name} kecewa dan anak kost lain mulai ragu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Tidak ada tindak lanjut. Parkiran masih rawan dan penghuni waswas.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "aman_maling_jemuran",
		cat: "keamanan",
		weight: 6,
		cooldown: 50,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, jemuran saya hilang di atap! Dua kaos dan satu celana dalam raib. Kayaknya ada yang masuk lewat tembok samping.",
		choices: [
			{
				label: "Pasang kawat berduri di tembok dan kunci pintu atap malam hari",
				cost: 3e5,
				outcomes: [{
					result: "Akses ke atap tertutup rapat. Tidak ada lagi barang hilang, meski jemuran jadi agak ribet diambil.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Ganti rugi Rp100 ribu ke {name}",
				cost: 1e5,
				outcomes: [{
					result: "{name} lega dan merasa dihargai. Tapi tembok samping masih terbuka.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "diganti_jemuran"
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Suruh jemur di dalam kamar saja",
				outcomes: [{
					result: "Aman dari maling, tapi kamar jadi lembap dan bau apek. Anak kost bersungut-sungut.",
					fx: [{
						t: "sat",
						to: "all",
						v: -4
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -6
					}]
				}]
			}
		],
		ignore: {
			result: "{name} cuma menghela napas dan beli baju baru dari uang sendiri.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -5
			}, {
				t: "tenantCash",
				to: "subject",
				v: -8e4
			}]
		}
	},
	{
		id: "aman_orang_asing_numpang",
		cat: "keamanan",
		weight: 5,
		cooldown: 60,
		expire: 1,
		world: { minTenants: 2 },
		from: "Penjaga kost (Pak Slamet)",
		text: "Bu... ada orang nggak dikenal tidur di teras, bawa tas besar. Katanya cuma numpang semalam karena ketinggalan bus. Gimana?",
		choices: [
			{
				label: "Kasih numpang di teras, pinjami selimut dan segelas teh",
				outcomes: [{
					w: 3,
					result: "Orang itu berterima kasih, pagi-pagi pergi tanpa masalah. Pak Slamet bilang \"kasihan juga ya\".",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}, {
					w: 1,
					result: "Pagi harinya ada barang kecil hilang dari teras dan sandal anak kost.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "sat",
						to: "all",
						v: -4
					}]
				}]
			},
			{
				label: "Suruh pergi dan bantu pesan ojol ke terminal",
				cost: 4e4,
				outcomes: [{
					result: "Orang itu pergi dengan ojol. Tidak ada masalah, anak kost tenang.",
					fx: [{
						t: "stress",
						to: "all",
						v: -2
					}]
				}]
			},
			{
				label: "Telepon Pak RT dan minta bantuan petugas",
				outcomes: [{
					result: "Petugas datang dan mengantar orang itu ke terminal. Aman, tapi anak kost agak kaget dengan keramaian.",
					fx: [{
						t: "stress",
						to: "all",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Orang itu pergi sendiri pagi hari. Anak kost bangun dengan perasaan tak nyaman karena ada orang asing di teras.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "aman_cctv_rekam_sesuatu",
		cat: "keamanan",
		weight: 4,
		cooldown: 70,
		world: { minTenants: 3 },
		boost: [{
			world: { minRep: 50 },
			mult: 1.3
		}],
		subject: { tenant: true },
		text: "{bu}, saya iseng cek rekaman CCTV. Ada orang nggak dikenal mondar-mandir di depan kamar {room} jam 2 pagi. Mukanya kelihatan lumayan jelas.",
		choices: [
			{
				label: "Kirim rekaman ke Pak RT dan polisi",
				outcomes: [{
					result: "Rekaman diteruskan, polisi mencatat ciri pelaku. Penghuni merasa dilindungi.",
					fx: [
						{
							t: "rep",
							v: 1
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "chain",
							id: "aman_cctv_pelaku_dikenali",
							days: 5
						}
					]
				}]
			},
			{
				label: "Sebar foto pelaku di grup WA warga",
				outcomes: [{
					w: 2,
					result: "Tetangga mengenali orang itu: preman yang suka nongkrong. Warga jadi waspada.",
					fx: [
						{
							t: "rep",
							v: 1
						},
						{
							t: "stress",
							to: "all",
							v: 3
						},
						{
							t: "chain",
							id: "aman_cctv_pelaku_dikenali",
							days: 3
						}
					]
				}, {
					w: 1,
					result: "Ternyata orang itu keponakan tetangga yang cuma salah rumah. Kost dikecam karena menuduh sembarangan.",
					fx: [{
						t: "rep",
						v: -3
					}]
				}]
			},
			{
				label: "Simpan saja rekaman, nanti kalau ada kejadian",
				outcomes: [{
					result: "Tidak ada kejadian berikutnya, tapi {name} merasa kurang aman karena tak ada tindakan.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Rekaman tidak ditinjau. Orang asing itu kembali dan mencoba kunci pintu kamar kosong.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "aman_cctv_pelaku_dikenali",
		cat: "keamanan",
		chain: true,
		weight: 1,
		from: "Pak RT",
		text: "Pelaku di rekaman CCTV kost sudah dikenali, anak dari gang sebelah yang lagi bermasalah. Keluarganya minta kita jangan terlalu keras.",
		choices: [{
			label: "Berikan kesempatan, minta pelaku minta maaf langsung",
			outcomes: [{
				result: "Pelaku datang dengan ayahnya dan minta maaf. Warga memuji kebijaksanaan {bu}.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Teruskan ke polisi",
			outcomes: [{
				result: "Pelaku ditangkap. Keluarga menggerutu tapi warga lain merasa lebih aman.",
				fx: [
					{
						t: "rep",
						v: 1
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "stress",
						to: "all",
						v: -3
					}
				]
			}]
		}],
		ignore: {
			result: "Kasus menggantung dan pelaku berkeliaran lagi. Anak kost resah.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}]
		}
	},
	{
		id: "aman_gerbang_pagar_rusak",
		cat: "keamanan",
		weight: 5,
		cooldown: 80,
		world: { roomCondBelow: 70 },
		from: "Penjaga kost (Pak Slamet)",
		text: "Pagar depan kost engselnya patah, nggak bisa dikunci. Anak kost pada was-was kalau malam. Tukang las ada yang bisa hari ini.",
		choices: [
			{
				label: "Panggil tukang las, ganti engsel dan gembok baru",
				cost: 45e4,
				outcomes: [{
					result: "Pagar kokoh lagi dan bunyi \"klik\" gembok bikin tenang. Anak kost memuji gerak cepat.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Ikat pakai rantai bekas dan gembok seadanya",
				cost: 5e4,
				outcomes: [{
					w: 2,
					result: "Cukup buat sementara, tapi pagar tampak kurang rapi.",
					fx: [{
						t: "sat",
						to: "all",
						v: -1
					}]
				}, {
					w: 1,
					result: "Rantai dipotong orang iseng malam itu dan satu motor hampir dicuri.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "stress",
							to: "all",
							v: 5
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			},
			{
				label: "Tunggu gajian dulu baru betulkan",
				outcomes: [{
					result: "Pagar tetap miring beberapa minggu. Penghuni sering komentar sambil ngeluh.",
					fx: [{
						t: "sat",
						to: "all",
						v: -5
					}]
				}]
			}
		],
		ignore: {
			result: "Pagar tidak ditangani. Anak kost menyusun bangku sebagai pengganjal dan merasa tidak aman.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "stress",
					to: "all",
					v: 4
				},
				{
					t: "room",
					to: "all",
					field: "condition",
					v: -3
				}
			]
		}
	},
	{
		id: "aman_penghuni_lupa_kunci_pagar",
		cat: "keamanan",
		weight: 6,
		cooldown: 40,
		expire: 1,
		world: { minTenants: 2 },
		subject: { tenant: true },
		boost: [{
			tenant: { habit: "bangun_siang" },
			mult: 1.3
		}],
		text: "{bu}, maaf {name} lupa bawa kunci pagar. Sekarang jam 1 pagi dan saya di luar. Bisa tolong bukakan?",
		choices: [
			{
				label: "Turun dan bukakan pagar sambil menasihati",
				outcomes: [{
					w: 2,
					result: "{name} minta maaf berkali-kali dan janji bikin kunci cadangan. Hubungan sedikit canggung tapi baik.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 3,
						kind: "dibukakan_malam"
					}, {
						t: "stress",
						to: "subject",
						v: -3
					}]
				}, {
					w: 1,
					result: "Kamu mengantuk dan jengkel, nada bicara agak ketus. {name} jadi tidak enak.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}]
				}]
			},
			{
				label: "Suruh penghuni lain yang bukakan",
				outcomes: [{
					result: "Penghuni sebelah mengomel tapi membukakan. Ada rasa kurang enak di antara mereka.",
					fx: [{
						t: "rift",
						v: -6
					}, {
						t: "sat",
						to: "neighbors",
						v: -4
					}]
				}]
			},
			{
				label: "Bilang tidur di warung saja sampai subuh",
				outcomes: [{
					result: "{name} tidur di warung kopi 24 jam dengan wajah kusut. Besoknya dia dingin padamu.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -9
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "ditinggal_di_luar"
						},
						{
							t: "sick",
							to: "subject",
							days: 2
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} manjat pagar sendiri dan kakinya tergores. Paginya dia pasang muka sebal.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "aman_kemalingan_kamar",
		cat: "keamanan",
		weight: 3,
		cooldown: 100,
		world: { minTenants: 3 },
		subject: { tenant: true },
		boost: [{
			tenant: { maxCash: 5e5 },
			mult: .7
		}],
		text: "{bu}, kamar {room} kemasukan maling pas saya ke warung. Laptop dan dompet hilang! Pintu nggak dibobol, kayaknya pakai kunci duplikat.",
		choices: [
			{
				label: "Ganti semua kunci kamar dan lapor polisi",
				cost: 6e5,
				outcomes: [{
					result: "Kunci diganti, laporan masuk. {name} sedih tapi merasa didukung.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 7,
						kind: "didukung_kemalingan"
					}, {
						t: "sat",
						to: "all",
						v: 3
					}]
				}]
			},
			{
				label: "Ganti uang tunai Rp300 ribu ke {name} sebagai bantuan",
				cost: 3e5,
				outcomes: [{
					result: "{name} berterima kasih, tapi kehilangan laptop tetap berat.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "bantuan_uang"
					}, {
						t: "tenantCash",
						to: "subject",
						v: 3e5
					}]
				}]
			},
			{
				label: "Bilang penghuni wajib kunci dan jaga barangnya sendiri",
				outcomes: [{
					w: 1,
					result: "{name} terdiam, lalu pamit pindah. Kost jadi bahan obrolan di gang.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "tidak_betah"
					}, {
						t: "rep",
						v: -3
					}]
				}, {
					w: 2,
					result: "{name} tidak membantah, tapi kecewa dan jarang menyapa lagi.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -9
					}, {
						t: "rep",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Tanpa respons, {name} meminta bantuan Pak RT. Kejadian jadi bisik-bisik warga dan penghuni lain resah.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "rep",
					v: -3
				},
				{
					t: "stress",
					to: "subject",
					v: 8
				}
			]
		}
	},
	{
		id: "aman_anjing_kucing_liar_masuk",
		cat: "keamanan",
		weight: 5,
		cooldown: 45,
		world: { minTenants: 2 },
		text: "Ada anjing liar dan beberapa kucing masuk lewat celah pagar, ngacak-ngacak tempat sampah dan menggonggong ke penghuni. Ada yang takut, ada yang kasihan.",
		from: "Penjaga kost (Pak Slamet)",
		choices: [
			{
				label: "Panggil petugas hewan, tangani dengan aman",
				cost: 25e4,
				outcomes: [{
					result: "Hewan dibawa pergi tanpa melukai. Penghuni tenang dan area bersih lagi.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 8
					}]
				}]
			},
			{
				label: "Beri makan dan adopsi kucing, tutup celah pagar",
				cost: 12e4,
				outcomes: [{
					w: 2,
					result: "Kucing jadi penghuni tak resmi dan anak kost gemas. Celah pagar ditutup, tempat sampah aman.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "bond",
						to: "all",
						v: 3,
						kind: "kucing_kost"
					}]
				}, {
					w: 1,
					result: "Ada yang alergi bulu kucing dan mulai bersin-bersin tak berhenti.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "sick",
						to: "all",
						days: 2
					}]
				}]
			},
			{
				label: "Usir pakai sapu dan teriakan",
				outcomes: [{
					result: "Berhasil mengusir sementara, tapi hewan kembali lagi dan ribut.",
					fx: [{
						t: "stress",
						to: "all",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "Sampah berserakan dan anak kost takut keluar kamar malam hari.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -10
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "aman_penagih_pinjol_nyasar",
		cat: "keamanan",
		weight: 4,
		cooldown: 80,
		world: { minTenants: 3 },
		subject: { tenant: true },
		from: "Penagih (nomor tak dikenal)",
		text: "Selamat sore. Kami dari aplikasi pinjaman online mencari {name} yang menunggak. Tolong sampaikan, kami tunggu di depan kost sekarang.",
		choices: [
			{
				label: "Usir penagih dan ancam lapor polisi",
				outcomes: [{
					w: 2,
					result: "Penagih mundur setelah gertakanmu. {name} berterima kasih tapi tampak syok.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "dilindungi_pinjol"
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "chain",
							id: "aman_pinjol_penagih_balik",
							days: 5
						}
					]
				}, {
					w: 1,
					result: "Penagih ngotot dan bikin keributan di depan pagar. Warga lihat dan mulai bergunjing.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "stress",
						to: "all",
						v: 4
					}]
				}]
			},
			{
				label: "Panggil {name} dan suruh selesaikan sendiri",
				outcomes: [{
					result: "{name} turun dengan wajah pucat dan menegosiasi. Kost tidak ikut campur, tapi {name} merasa kamu menyerahkannya begitu saja.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 6
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "dibiarkan_pinjol"
					}]
				}]
			},
			{
				label: "Bilang tidak kenal orangnya dan tutup pagar",
				outcomes: [{
					result: "Penagih pergi, tapi malah bikin catatan lokasi kost dan menyebar ke grup. {name} bisa dikira buron.",
					fx: [
						{
							t: "rep",
							v: -1
						},
						{
							t: "stress",
							to: "all",
							v: 3
						},
						{
							t: "chain",
							id: "aman_pinjol_penagih_balik",
							days: 4
						}
					]
				}]
			}
		],
		ignore: {
			result: "Penagih menunggu lama dan akhirnya masuk menanyakan kamar {name}. Penghuni lain ikut panik.",
			fx: [
				{
					t: "stress",
					to: "all",
					v: 6
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "rep",
					v: -2
				}
			]
		}
	},
	{
		id: "aman_pinjol_penagih_balik",
		cat: "keamanan",
		chain: true,
		weight: 1,
		from: "system",
		text: "Penagih pinjol itu datang lagi, kali ini bawa teman dan mengancam akan menempel selebaran di sekitar gang. {name} bersembunyi di kamar.",
		choices: [{
			label: "Bantu {name} lunasi sebagian utang (Rp500 ribu)",
			cost: 5e5,
			outcomes: [{
				result: "Penagih mundur setelah dapat uang. {name} berjanji mengganti dan makin hormat padamu.",
				fx: [{
					t: "bond",
					to: "subject",
					v: 12,
					kind: "bantu_utang"
				}, {
					t: "stress",
					to: "subject",
					v: -6
				}]
			}]
		}, {
			label: "Panggil Pak RT dan Babinsa untuk mediasi",
			outcomes: [{
				result: "Mediasi berjalan alot. Penagih akhirnya mundur, {name} dapat keringanan, dan warga paham situasinya.",
				fx: [
					{
						t: "rep",
						v: 1
					},
					{
						t: "stress",
						to: "subject",
						v: -3
					},
					{
						t: "sat",
						to: "subject",
						v: 3
					}
				]
			}]
		}],
		ignore: {
			result: "Selebaran ditempel di gang dan nama {name} jadi pembicaraan. Dia mulai kemas barang.",
			fx: [{
				t: "leave",
				to: "subject",
				reason: "tidak_betah"
			}, {
				t: "rep",
				v: -2
			}]
		}
	}
]);
// src/data/events/langka.ts
/** Kejadian langka dan lucu: peristiwa aneh yang jarang muncul. */
var langka_default = defineEvents([
	{
		id: "langka_ular_piton_peliharaan",
		cat: "langka",
		weight: 2,
		cooldown: 400,
		once: true,
		world: { minTenants: 3 },
		subject: { tenant: { noTrait: "pendiam" } },
		text: "{bu}, {sorry}... ada yang lapor lihat ular besar di kamar {room}. Ternyata itu piton peliharaan {name}, namanya \"Bambang\". {name} bilang jinak kok.",
		choices: [
			{
				label: "Larang keras, minta dititipkan ke komunitas reptil",
				cost: 1e5,
				outcomes: [{
					result: "{name} sedih tapi menurut. Bambang pindah ke rumah komunitas dan penghuni lain bernapas lega.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 5
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "hewan_dilarang"
						}
					]
				}]
			},
			{
				label: "Izinkan asal kandang dikunci dan ada jaminan",
				outcomes: [{
					w: 2,
					result: "{name} menandatangani surat jaminan. Bambang tetap di kamar dan jadi kebanggaan {name}. Penghuni lain was-was.",
					fx: [
						{
							t: "money",
							v: 3e5
						},
						{
							t: "sat",
							to: "neighbors",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "hewan_diizinkan"
						}
					]
				}, {
					w: 1,
					result: "Bambang kabur lewat ventilasi dan ketemu nyangkut di jemuran. Satu kost heboh.",
					fx: [
						{
							t: "stress",
							to: "all",
							v: 8
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "chain",
							id: "langka_ular_piton_kabur",
							days: 2
						}
					]
				}]
			},
			{
				label: "Biarkan, tapi pura-pura nggak tahu",
				outcomes: [{
					result: "Kamu memilih nggak mau tahu. Seminggu kemudian, ada yang pindah karena ketakutan.",
					fx: [{
						t: "chain",
						id: "langka_ular_piton_kabur",
						days: 5
					}, {
						t: "sat",
						to: "neighbors",
						v: -4
					}]
				}]
			}
		],
		ignore: {
			result: "Kabar soal ular menyebar ke seluruh kost. Penghuni makin was-was.",
			fx: [{
				t: "stress",
				to: "all",
				v: 6
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "langka_ular_piton_kabur",
		cat: "langka",
		chain: true,
		weight: 1,
		expire: 1,
		from: "system",
		text: "Teriakan terdengar dari lantai dua! Bambang si piton lagi melingkar di atas plafon lorong dan nggak mau turun. Semua penghuni mengungsi ke teras.",
		choices: [{
			label: "Panggil damkar atau pawang ular",
			cost: 3e5,
			outcomes: [{
				result: "Petugas datang, ular diturunkan dengan aman. Warga yang menonton ramai-ramai, kost jadi viral sebentar.",
				fx: [
					{
						t: "stress",
						to: "all",
						v: -4
					},
					{
						t: "rep",
						v: 1
					},
					{
						t: "flag",
						key: "viral",
						days: 3
					}
				]
			}]
		}, {
			label: "Biar {name} yang bujuk turun",
			outcomes: [{
				w: 2,
				result: "{name} memanggil Bambang pakai tikus mainan. Ular turun dengan sendirinya. Semua tepuk tangan, setengah takut.",
				fx: [{
					t: "stress",
					to: "all",
					v: -2
				}, {
					t: "bond",
					to: "subject",
					v: 3,
					kind: "ular_pulang"
				}]
			}, {
				w: 1,
				result: "Ular malah masuk ke kamar penghuni lain. Jeritan makin kencang dan satu orang pingsan.",
				fx: [{
					t: "sat",
					to: "all",
					v: -8
				}, {
					t: "rep",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Ular menghilang dan nggak ada yang tahu ke mana. Seisi kost tidur tak nyenyak berminggu-minggu.",
			fx: [{
				t: "stress",
				to: "all",
				v: 8
			}, {
				t: "sat",
				to: "all",
				v: -6
			}]
		}
	},
	{
		id: "langka_paket_menumpuk_usaha_online",
		cat: "langka",
		weight: 3,
		cooldown: 240,
		world: { minTenants: 3 },
		subject: { tenant: { habit: "kerja_online" } },
		text: "{bu}, {sorry}, ketahuan nih: paket di depan kamar {room} numpuk setinggi pinggang. Ternyata {name} lagi dropship dan thrifting baju. Kurir keluar-masuk tiap jam.",
		choices: [
			{
				label: "Izinkan asal paket nggak menutup lorong, tarif tambahan Rp100 ribu",
				outcomes: [{
					result: "{name} setuju bayar tambahan dan nata paket di rak. Kost kamu mulai terkenal sebagai tempat para pebisnis kecil.",
					fx: [
						{
							t: "money",
							v: 1e5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "usaha_diizinkan"
						},
						{
							t: "chain",
							id: "langka_paket_menumpuk_laris",
							days: 14
						}
					]
				}]
			},
			{
				label: "Larang usaha di kamar, boleh asal di tempat lain",
				outcomes: [{
					result: "{name} menurut dan menyewa gudang kecil. Lorong bersih lagi, tapi dia cuek seminggu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 8
					}]
				}]
			},
			{
				label: "Bantu terima paket dan minta fee per paket",
				outcomes: [{
					w: 2,
					result: "Kamu dan penjaga kebanjiran paket, tapi fee Rp1.000 per paket lumayan. Penjaga sampai minta bonus.",
					fx: [{
						t: "money",
						v: 25e4
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}, {
					w: 1,
					result: "Ada paket hilang dan {name} menuduh kost lalai. Ribut kecil.",
					fx: [{
						t: "money",
						v: -15e4
					}, {
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Paket makin menumpuk dan menutup tangga. Penghuni lain nyenggol-nyenggol dan ngomel.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -8
			}]
		}
	},
	{
		id: "langka_paket_menumpuk_laris",
		cat: "langka",
		chain: true,
		weight: 1,
		expire: 3,
		text: "{name} datang girang: usahanya laris manis! Bahkan dia mau ngontrak satu kamar lagi buat gudang. Tapi lorong makin penuh dan kurir makin sering lalu-lalang.",
		choices: [{
			label: "Sewakan satu kamar kosong buat gudang",
			outcomes: [{
				result: "Kas bertambah, {name} makin loyal. Tapi kost jadi seperti ruko kecil dan beberapa penghuni mengeluh.",
				fx: [
					{
						t: "money",
						v: 8e5
					},
					{
						t: "sat",
						to: "all",
						v: -3
					},
					{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "gudang_disewa"
					}
				]
			}]
		}, {
			label: "Tolak, kost bukan tempat usaha",
			outcomes: [{
				result: "{name} akhirnya pindah ke ruko. Lorong bersih lagi dan penghuni lain lega.",
				fx: [{
					t: "leave",
					to: "subject",
					reason: "pindah_kerja"
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Paket numpuk tanpa aturan. Kurir sampai nyasar ke kamar orang.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}]
		}
	},
	{
		id: "langka_tamu_menginap_berminggu",
		cat: "langka",
		weight: 3,
		cooldown: 240,
		world: { minTenants: 3 },
		subject: { tenant: { habit: "bawa_tamu" } },
		text: "{bu}, {sorry}, ada yang laporan: teman {name} udah nginep tiga minggu di kamar {room}. Pagi-pagi sering mondar-mandir berisik di lorong, dan pemakaian listrik serta air jadi boros. Gimana, {bu}?",
		choices: [
			{
				label: "Tegur halus, minta tamu bayar kontribusi",
				outcomes: [{
					w: 2,
					result: "Tamu patungan Rp300 ribu dan {name} lega nggak ketahuan menolak. Kamu juga tenang.",
					fx: [{
						t: "money",
						v: 3e5
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}, {
					w: 1,
					result: "Tamu tersinggung dan pergi dengan nada sinis. {name} jadi dingin ke kamu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}]
				}]
			},
			{
				label: "Suruh tamu pulang hari ini juga",
				outcomes: [{
					result: "Tamu pergi ngomel-ngomel. {name} marah tapi nggak bisa berkelit, dan lorong kembali tenang.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -6
						},
						{
							t: "sat",
							to: "neighbors",
							v: 4
						},
						{
							t: "bond",
							to: "subject",
							v: -4,
							kind: "tamu_diusir"
						}
					]
				}]
			},
			{
				label: "Biarkan, kasihan mungkin lagi kesulitan",
				outcomes: [{
					result: "Tamu betah dan makin tahu isi kulkas penghuni lain. Dua minggu kemudian, makin banyak yang protes.",
					fx: [{
						t: "sat",
						to: "neighbors",
						v: -6
					}, {
						t: "stress",
						to: "neighbors",
						v: 4
					}]
				}]
			}
		],
		ignore: {
			result: "Tamu menginap sebulan lebih. Token listrik dan air jadi boros dan penghuni mulai mogok bicara.",
			fx: [{
				t: "money",
				v: -25e4
			}, {
				t: "sat",
				to: "neighbors",
				v: -6
			}]
		}
	},
	{
		id: "langka_kost_viral_tiktok",
		cat: "langka",
		weight: 1,
		cooldown: 400,
		once: true,
		world: {
			minTenants: 3,
			noFlag: "viral",
			minDay: 30
		},
		subject: { tenant: { maxAge: 28 } },
		text: "{bu}! Video {name} lagi curhat soal \"kost paling hangat di gang\" masuk FYP TikTok! Udah ratusan ribu views dan DM penuh orang nanya kamar kosong.",
		choices: [
			{
				label: "Manfaatkan: pasang promo dan balas semua DM",
				cost: 1e5,
				outcomes: [{
					result: "Kost dibanjiri calon penghuni. Telepon nggak berhenti bunyi, dan beberapa komentar nyinyir ikut muncul.",
					fx: [
						{
							t: "flag",
							key: "viral",
							days: 14
						},
						{
							t: "rep",
							v: 3
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						}
					]
				}]
			},
			{
				label: "Biarkan mengalir tanpa campur tangan",
				outcomes: [{
					result: "Viral beberapa hari, lalu tenggelam. Kamu tetap tenang.",
					fx: [{
						t: "flag",
						key: "viral",
						days: 6
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Minta {name} turunkan video, privasi dulu",
				outcomes: [{
					result: "{name} menurut tapi kecewa karena sempat senang jadi pusat perhatian.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}, {
						t: "bond",
						to: "subject",
						v: -3,
						kind: "video_diturunkan"
					}]
				}]
			}
		],
		ignore: {
			result: "Viral dengan sendirinya, sayang kamu telat memanfaatkan. Pendaftar sempat ramai lalu hilang.",
			fx: [{
				t: "flag",
				key: "viral",
				days: 3
			}, {
				t: "rep",
				v: 1
			}]
		}
	},
	{
		id: "langka_youtuber_liputan_kost",
		cat: "langka",
		weight: 2,
		cooldown: 300,
		world: {
			minRep: 40,
			minTenants: 3
		},
		from: "Mas Dion (YouTuber)",
		text: "Halo {bu}, saya Dion dari kanal \"Jalan-jalan Kost\". Boleh liputan 20 menit di kost Bapak/Ibu? Nanti tur kamar dan wawancara penghuni.",
		choices: [
			{
				label: "Boleh, rapikan semua dan siapkan penghuni",
				cost: 15e4,
				outcomes: [{
					w: 3,
					result: "Video tayang dan dapat puluhan ribu views. Pujian ke kost kamu banyak, DM penuh pertanyaan.",
					fx: [{
						t: "rep",
						v: 3
					}, {
						t: "flag",
						key: "promo",
						days: 10
					}]
				}, {
					w: 1,
					result: "Dion nanya hal-hal julid soal kamar mandi. Videonya bikin kost kamu agak malu.",
					fx: [{
						t: "rep",
						v: -2
					}]
				}]
			},
			{
				label: "Boleh asal wajah penghuni disensor",
				outcomes: [{
					result: "Video tayang dengan sensor di sana-sini. Aman, tapi kurang menarik.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Tolak, nggak mau ribet",
				outcomes: [{
					result: "Dion berterima kasih dan pergi cari kost lain. Penghuni lega.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Dion nggak dibalas dan meliput kost tetangga yang lebih ramah.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "langka_kucing_beranak_kolong",
		cat: "langka",
		weight: 3,
		cooldown: 240,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, ada kucing kampung beranak di kolong tangga! Empat anak kecil, imut banget. {name} udah kasih susu tiap pagi. Boleh dipelihara?",
		choices: [
			{
				label: "Boleh, jadi maskot kost, beli pasir dan makanan",
				cost: 12e4,
				outcomes: [{
					result: "Anak kucing jadi bintang gang. Anak-anak kost berebut mainin dan stres turun drastis.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 5
						},
						{
							t: "stress",
							to: "all",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "kucing_maskot"
						},
						{
							t: "chain",
							id: "langka_kucing_beranak_adopsi",
							days: 14
						}
					]
				}]
			},
			{
				label: "Cari yang mau adopsi lewat grup",
				outcomes: [{
					w: 2,
					result: "Tiga ekor diadopsi mahasiswa kampus sebelah dan satu ikut {name}. Selesai dengan bahagia.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "adopsi_kucing"
					}, {
						t: "rep",
						v: 1
					}]
				}, {
					w: 1,
					result: "Nggak ada yang mau. Induk dan anaknya masih berkeliaran di teras.",
					fx: [{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -6
					}]
				}]
			},
			{
				label: "Suruh pindahkan, bulunya bikin alergi",
				outcomes: [{
					result: "{name} memindahkan kucing ke depan gang sambil menangis. Suasana hening.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -7
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "kucing_diusir"
					}]
				}]
			}
		],
		ignore: {
			result: "Anak kucing mengeong siang malam. Penghuni lain bingung harus ngapain.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -4
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -5
			}]
		}
	},
	{
		id: "langka_kucing_beranak_adopsi",
		cat: "langka",
		chain: true,
		weight: 1,
		expire: 4,
		text: "Anak-anak kucing sudah besar dan lincah. {name} bilang: \"Tinggal satu ekor yang belum punya majikan, {bu}. Dia nempel banget sama kamu.\"",
		choices: [{
			label: "Adopsi sendiri jadi kucing kost",
			cost: 8e4,
			outcomes: [{
				result: "Si belang kini tidur di meja penjaga. Penghuni sering mampir sekadar ngelus-ngelus.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "kucing_kost"
				}]
			}]
		}, {
			label: "Titipkan ke teman {name}",
			outcomes: [{
				result: "Kucing dapat rumah baru. {name} sedih sebentar, tapi lega.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 2
				}, {
					t: "stress",
					to: "subject",
					v: -3
				}]
			}]
		}],
		ignore: {
			result: "Si kucing dibiarkan keliaran, kadang masuk kamar orang dan bikin kaget.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "langka_penampakan_kost_angker",
		cat: "langka",
		weight: 2,
		cooldown: 300,
		world: { minTenants: 3 },
		subject: { tenant: { noTrait: "pemarah" } },
		text: "{bu}, semalam jam 2 saya lihat bayangan putih di ujung lorong lantai dua. Terus ada suara ketukan di kamar {room}. {name} sampai nggak berani tidur. Apa kost ini angker?",
		choices: [
			{
				label: "Undang ustadz atau pemuka agama untuk doa bersama",
				cost: 2e5,
				outcomes: [{
					result: "Doa dipimpin bersama penghuni lintas agama. Lorong terasa lebih tenang dan {name} bisa tidur lagi.",
					fx: [
						{
							t: "stress",
							to: "all",
							v: -6
						},
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "doa_bersama"
						}
					]
				}]
			},
			{
				label: "Cek dulu rasional: kabel, tikus, pipa bocor",
				cost: 6e4,
				outcomes: [{
					w: 2,
					result: "Ternyata ada tikus di plafon dan bendera putih jatuh kena angin. Misteri selesai, semua tertawa.",
					fx: [{
						t: "stress",
						to: "all",
						v: -4
					}, {
						t: "room",
						to: "subject",
						field: "condition",
						v: 4
					}]
				}, {
					w: 1,
					result: "Nggak ketemu apa-apa dan ketukan masih muncul malam berikutnya. Penghuni makin merinding.",
					fx: [{
						t: "stress",
						to: "all",
						v: 5
					}, {
						t: "chain",
						id: "langka_penampakan_lanjutan",
						days: 4
					}]
				}]
			},
			{
				label: "Santai aja, itu cuma halusinasi",
				outcomes: [{
					result: "{name} merasa nggak dipercaya dan cerita ke teman sekampus. Kabar kost angker mulai tersebar.",
					fx: [
						{
							t: "rep",
							v: -2
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "chain",
							id: "langka_penampakan_lanjutan",
							days: 5
						}
					]
				}]
			}
		],
		ignore: {
			result: "Gosip penampakan menyebar dan beberapa penghuni mulai tidur bersama di satu kamar.",
			fx: [{
				t: "stress",
				to: "all",
				v: 6
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "langka_penampakan_lanjutan",
		cat: "langka",
		chain: true,
		weight: 1,
		expire: 2,
		from: "system",
		text: "Gosip kost angker sudah sampai ke grup WA RT. Ada pendaftar yang batal survei dan penghuni lain minta kejelasan. Beberapa malah bikin konten horor di teras.",
		choices: [{
			label: "Bikin klarifikasi di grup RT dan jemput warga untuk ronda bareng",
			outcomes: [{
				result: "Warga ikut ronda dan malah akrab sama penghuni. Gosip mereda, reputasi pulih pelan-pelan.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "ronda_bareng"
					},
					{
						t: "stress",
						to: "all",
						v: -3
					}
				]
			}]
		}, {
			label: "Manfaatkan, bikin tur horor berbayar",
			outcomes: [{
				w: 2,
				result: "Tur dikunjungi puluhan orang dan kost jadi tontonan. Duitnya lumayan tapi penghuni risih.",
				fx: [
					{
						t: "money",
						v: 1e6
					},
					{
						t: "sat",
						to: "all",
						v: -5
					},
					{
						t: "flag",
						key: "viral",
						days: 5
					}
				]
			}, {
				w: 1,
				result: "Warga marah dan melaporkan ke RT karena rame sampai tengah malam.",
				fx: [{
					t: "rep",
					v: -3
				}, {
					t: "sat",
					to: "all",
					v: -4
				}]
			}]
		}],
		ignore: {
			result: "Beberapa penghuni menyerah dan memilih cari kost baru yang katanya lebih adem.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "sat",
				to: "all",
				v: -5
			}]
		}
	},
	{
		id: "langka_tukang_bakso_ngutang",
		cat: "langka",
		weight: 3,
		cooldown: 240,
		world: { minTenants: 3 },
		from: "Mang Ujang (tukang bakso)",
		text: "{bu}, {sorry}, anak-anak kost langganan bakso saya tiap malam tapi catatan kasbonnya udah Rp480 ribu. Saya bukan nagih, tapi anak saya lagi mau bayar SPP. Boleh dibantu?",
		choices: [
			{
				label: "Lunasi dulu dari kas, tagih pelan-pelan ke penghuni",
				cost: 48e4,
				outcomes: [{
					result: "Mang Ujang terharu dan janji kasih porsi ekstra. Penghuni mengganti pelan-pelan.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Umumkan ke penghuni agar bayar sendiri",
				outcomes: [{
					w: 2,
					result: "Semua nyicil dan utang lunas dalam seminggu. Mang Ujang senang dan kost bebas malu.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}, {
						t: "stress",
						to: "all",
						v: 2
					}]
				}, {
					w: 1,
					result: "Ada yang tersinggung diumumkan di grup dan merasa dipermalukan.",
					fx: [{
						t: "sat",
						to: "all",
						v: -4
					}, {
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Bilang itu urusan anak kost, bukan urusan kost",
				outcomes: [{
					result: "Mang Ujang pamit dengan wajah murung. Besoknya dia nggak lewat gang kost lagi.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "sat",
						to: "all",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Mang Ujang menyerah dan berhenti jualan lewat gang kost. Anak-anak ngomel nggak ada bakso malam-malam.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "langka_lomba_kost_terbersih_rw",
		cat: "langka",
		weight: 2,
		cooldown: 360,
		world: { minTenants: 3 },
		boost: [{
			world: { minRep: 60 },
			mult: 1.5
		}],
		from: "Pak RW",
		text: "Pak/Bu, RW lagi adakan lomba kost terbersih tingkat RW. Juri keliling hari Minggu. Hadiah Rp1 juta plus piala. Mau ikutan?",
		choices: [
			{
				label: "Ikut, kerja bakti bersih-bersih total",
				cost: 15e4,
				outcomes: [{
					w: 2,
					result: "Kost jadi kinclong dan menang juara dua! Piala dipajang di ruang tamu dan semua bangga.",
					fx: [
						{
							t: "money",
							v: 1e6
						},
						{
							t: "rep",
							v: 3
						},
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 25
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "juara_rw"
						}
					]
				}, {
					w: 1,
					result: "Kalah karena dapur dianggap kurang rapi, tapi kost tetap bersih dan penghuni senang.",
					fx: [{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 20
					}, {
						t: "sat",
						to: "all",
						v: 3
					}]
				}]
			},
			{
				label: "Ikut seadanya aja, tanpa persiapan khusus",
				outcomes: [{
					result: "Kost kebagian nilai biasa-biasa saja. Nggak menang tapi juga nggak malu.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Nggak ikut, waktu lebih berharga",
				outcomes: [{
					result: "Pak RW kecewa dan menyebut kost tetangga lebih kompak.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Pendaftaran terlewat dan kost nggak masuk daftar peserta.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "langka_selebgram_ngekos_sebentar",
		cat: "langka",
		weight: 1,
		cooldown: 400,
		once: true,
		world: {
			minVacant: 1,
			minRep: 50
		},
		from: "Nadya (selebgram)",
		text: "Halo {bu}, aku Nadya. Boleh ngekos seminggu? Lagi syuting konten di kota ini dan butuh tempat tenang. Aku bayar cash dua kali lipat, tapi mungkin ada beberapa yang ngintip.",
		choices: [
			{
				label: "Terima, siapkan kamar rapi dan jelaskan aturan",
				outcomes: [{
					w: 3,
					result: "Nadya ramah dan sopan. Dia tag kost kamu di story dan pengikutnya melonjak.",
					fx: [
						{
							t: "money",
							v: 12e5
						},
						{
							t: "rep",
							v: 3
						},
						{
							t: "flag",
							key: "promo",
							days: 10
						}
					]
				}, {
					w: 1,
					result: "Fans nongkrong di depan gerbang sampai larut dan bikin berisik. Penghuni lain kesal.",
					fx: [
						{
							t: "money",
							v: 12e5
						},
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Terima, tapi minta privasi penghuni dijaga",
				outcomes: [{
					result: "Nadya setuju. Seminggu berlalu tenang dan dia menulis ulasan manis.",
					fx: [{
						t: "money",
						v: 9e5
					}, {
						t: "rep",
						v: 2
					}]
				}]
			},
			{
				label: "Tolak halus, takut ribet",
				outcomes: [{
					result: "Nadya mengangguk dan pergi mencari tempat lain. Kost tetap tenang.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Chat Nadya tenggelam dan dia menginap di kost sebelah. Ada yang bilang kamu melewatkan kesempatan.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "langka_ayam_tetangga_masuk_kamar",
		cat: "langka",
		weight: 3,
		cooldown: 200,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			room: { floor: 1 }
		},
		text: "{bu}, ada ayam jago tetangga masuk kamar {room}! Naik ke kasur {name} terus berkokok jam 4 pagi. {name} lompat kaget.",
		choices: [
			{
				label: "Antar ayam balik ke tetangga dengan sopan",
				outcomes: [{
					result: "Tetangga minta maaf sambil kasih telur sebagai oleh-oleh. {name} masih agak syok tapi akhirnya ketawa.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Tegur tetangga biar kandangnya diperbaiki",
				outcomes: [{
					w: 2,
					result: "Tetangga mengerti dan memperbaiki kandang. Ayam nggak muncul lagi.",
					fx: [{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 5
					}, {
						t: "sat",
						to: "subject",
						v: 4
					}]
				}, {
					w: 1,
					result: "Tetangga tersinggung dan kamu dicap sombong. Ayam tetap datang.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Tertawain aja, itu rezeki alarm gratis",
				outcomes: [{
					result: "{name} nggak terima dijadiin bahan lelucon, apalagi bulu ayam bertebaran di kasur.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: -10
					}]
				}]
			}
		],
		ignore: {
			result: "Ayam tetap kembali tiap pagi dan {name} terpaksa bangun sebelum subuh.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -4
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "langka_penghuni_menemukan_dompet",
		cat: "langka",
		weight: 3,
		cooldown: 200,
		world: { minTenants: 2 },
		subject: { tenant: { minReliability: 50 } },
		text: "{bu}, tadi {name} nemu dompet tebal di depan gerbang. Isinya KTP, kartu ATM, dan uang Rp2 juta. {name} bingung mau diapain.",
		choices: [
			{
				label: "Kembalikan lewat alamat di KTP, ajak {name} ikut",
				outcomes: [{
					w: 3,
					result: "Pemiliknya terharu dan memberi uang terima kasih ke {name}. Kost dipuji seantero RT.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: 2e5
						},
						{
							t: "rep",
							v: 2
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "kejujuran_dompet"
						}
					]
				}, {
					w: 1,
					result: "Alamat di KTP sudah nggak berlaku. Butuh waktu lama sampai akhirnya ketemu pemiliknya.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Titip ke Pak RT untuk diumumkan",
				outcomes: [{
					result: "Pak RT mengumumkan lewat toa musala. Besok pemiliknya datang menjemput dan mengucap terima kasih.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}]
			},
			{
				label: "Bilang ambil saja uangnya, KTP dibuang",
				outcomes: [{
					result: "{name} ragu dan memutuskan tetap mengembalikan diam-diam. Kamu dianggap agak kurang bermoral.",
					fx: [{
						t: "bond",
						to: "subject",
						v: -5,
						kind: "saran_tidak_jujur"
					}, {
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Dompet dibiarkan di meja dan nggak ada yang urus. Entah ke mana akhirnya.",
			fx: [{
				t: "bond",
				to: "subject",
				v: -3,
				kind: "dompet_dicuekin"
			}]
		}
	}
]);
// src/data/events/musiman.ts
/** Kejadian musiman: Ramadan, Lebaran, Idul Adha, tahun ajaran, ujian, hari raya, 17-an, akhir tahun, hujan/kemarau. */
var musiman_default = defineEvents([
	{
		id: "ramadan_sahur_keliling_ribut",
		cat: "musiman",
		weight: 6,
		cooldown: 200,
		world: {
			season: "ramadan",
			minTenants: 2
		},
		subject: { tenant: true },
		text: "{bu}, jam 3 pagi ada rombongan anak muda sahur on the road lewat gang, teriak-teriak sambil pukul galon. {name} kebangun dan nggak bisa tidur lagi. Gimana ya, {bu}?",
		choices: [
			{
				label: "Temui ketua pemuda gang, minta keliling lebih pelan",
				outcomes: [{
					w: 3,
					result: "Ketua pemuda ngerti dan janji bawa kentongan kecil aja, nggak teriak. Gang jadi lebih adem.",
					fx: [{
						t: "sat",
						to: "all",
						v: 4
					}, {
						t: "bond",
						to: "subject",
						v: 4,
						kind: "dibela_soal_berisik"
					}]
				}, {
					w: 1,
					result: "Mereka tersinggung dibilang berisik di bulan puasa. Besoknya malah makin kencang, dan kamu jadi omongan gang.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Bagikan penutup telinga dan bilang ini cuma sebulan",
				cost: 6e4,
				outcomes: [{
					result: "Penutup telinga lumayan membantu. {name} tertawa, \"Ya udah {bu}, namanya juga Ramadan.\"",
					fx: [{
						t: "sat",
						to: "subject",
						v: 2
					}, {
						t: "stress",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Ikut gabung sahur bareng mereka sekali-sekali",
				outcomes: [{
					result: "Kamu ikut sahur keliling sambil bawa termos teh. Capek, tapi anak gang jadi segan dan makin akrab sama kost.",
					fx: [
						{
							t: "rep",
							v: 1
						},
						{
							t: "stress",
							to: "all",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "sahur_bareng_gang"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} kurang tidur berhari-hari dan jadi gampang marah di kantor atau kampus.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 7
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "ramadan_buka_bersama_kost",
		cat: "musiman",
		weight: 6,
		cooldown: 220,
		world: {
			season: "ramadan",
			minTenants: 3
		},
		from: "system",
		text: "Anak-anak kost lagi bahas buka bersama di teras. Ada yang usul patungan, ada yang nunggu kamu ikut menyumbang takjil. Menurutmu gimana?",
		choices: [
			{
				label: "Traktir takjil dan nasi kotak buat semua",
				cost: 35e4,
				outcomes: [{
					result: "Teras penuh, es buah habis dalam sepuluh menit. Yang non-Muslim pun ikut nimbrung dengan senang hati.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 7
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "buka_bersama_kost"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 10
						},
						{
							t: "chain",
							id: "ramadan_buka_bersama_kost_takjil",
							days: 4
						}
					]
				}]
			},
			{
				label: "Patungan, kamu cuma sediakan tikar dan galon",
				cost: 4e4,
				outcomes: [{
					result: "Menu seadanya tapi seru. Ada yang bawa gorengan, ada yang bawa kolak buatan ibunya.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "bond",
						to: "all",
						v: 3,
						kind: "buka_patungan"
					}]
				}]
			},
			{
				label: "Biarin mereka urus sendiri",
				outcomes: [{
					result: "Mereka tetap jadi, tapi ada yang bisik-bisik, \"Juragan kita nggak ikut ya.\"",
					fx: [{
						t: "sat",
						to: "all",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Rencana bubar karena nggak ada yang pegang. Masing-masing buka puasa sendirian di kamar.",
			fx: [{
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ramadan_buka_bersama_kost_takjil",
		cat: "musiman",
		chain: true,
		weight: 1,
		expire: 2,
		from: "system",
		text: "Sisa takjil banyak banget, dan anak-anak gang mulai ngintip dari pagar. Ibu-ibu sekitar juga ikut penasaran.",
		choices: [{
			label: "Bagi-bagi takjil gratis ke warga gang",
			cost: 12e4,
			outcomes: [{
				result: "Warga berterima kasih, Bu RT sampai mampir bilang kost ini \"peduli lingkungan\".",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 3
				}]
			}]
		}, {
			label: "Simpan buat sahur anak kost",
			outcomes: [{
				result: "Anak kost senang dapat sahur gratis. Warga sekitar sih biasa saja.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 2,
					kind: "sahur_gratis"
				}]
			}]
		}],
		ignore: {
			result: "Takjil basi di dapur. Sayang banget, dan baunya ke mana-mana.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "ramadan_tarawih_pulang_larut",
		cat: "musiman",
		weight: 5,
		cooldown: 220,
		world: {
			season: "ramadan",
			minTenants: 1
		},
		subject: { tenant: { religion: ["islam"] } },
		text: "{bu}, {sorry}, boleh nggak pintu gerbang jangan digembok jam 10 malam? Kadang tadarusan di musala sampai larut, {name} nggak enak kalau harus ketuk-ketuk.",
		choices: [
			{
				label: "Longgarkan jam malam selama Ramadan",
				outcomes: [{
					result: "Gerbang baru dikunci setelah jam 11.30. {name} lega, tapi ada penghuni lain yang agak waswas soal keamanan.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "jam_malam_diperlonggar"
						},
						{
							t: "stress",
							to: "neighbors",
							v: 2
						}
					]
				}]
			},
			{
				label: "Kasih kunci duplikat gerbang ke {name}",
				outcomes: [{
					w: 3,
					result: "{name} amanah, gerbang selalu dikunci lagi. Praktis semua.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 5,
						kind: "dipercaya_kunci"
					}]
				}, {
					w: 1,
					result: "Kunci sempat ketinggalan di musala dan gerbang terbuka semalaman. Untung nggak ada apa-apa.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}]
			},
			{
				label: "Tetap jam 10, aturan ya aturan",
				outcomes: [{
					result: "{name} mengangguk, tapi tarawihnya jadi pindah ke musala yang lebih dekat dan jarang ngobrol sama kamu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}, {
						t: "bond",
						to: "subject",
						v: -3,
						kind: "aturan_kaku"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} akhirnya manjat pagar. Kamu baru tahu dari CCTV warung sebelah.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "lebaran_izin_mudik_keringanan",
		cat: "musiman",
		weight: 7,
		cooldown: 220,
		world: {
			season: "lebaran",
			minTenants: 2
		},
		subject: { tenant: { minLivedMonths: 1 } },
		text: "{bu}, {sorry}, {name} mau mudik dua minggu, kamar kosong. Boleh nggak sewa bulan ini dikurangi? Tiket udah mahal banget soalnya.",
		choices: [
			{
				label: "Kasih diskon 50% bulan ini",
				cost: 4e5,
				outcomes: [{
					result: "{name} terharu. \"Nanti saya bawain oleh-oleh dari kampung ya, {bu}.\"",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 9
						},
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "keringanan_mudik"
						},
						{
							t: "chain",
							id: "lebaran_izin_mudik_oleh_oleh",
							days: 12
						}
					]
				}]
			},
			{
				label: "Bayar penuh, tapi boleh dicicil dua kali",
				outcomes: [{
					result: "{name} setuju dan mencicil dengan tertib. Kas aman, tapi nggak ada kejutan manis.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 1
					}, {
						t: "money",
						v: 2e5
					}]
				}]
			},
			{
				label: "Tolak, kamar tetap dihitung penuh",
				outcomes: [{
					w: 2,
					result: "{name} cemberut tapi tetap bayar. Dia jadi lebih pendiam setelahnya.",
					fx: [{
						t: "money",
						v: 4e5
					}, {
						t: "sat",
						to: "subject",
						v: -6
					}]
				}, {
					w: 1,
					result: "{name} bilang mau cari kost yang lebih murah setelah balik dari kampung.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -8
					}, {
						t: "leave",
						to: "subject",
						reason: "tidak_betah"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} pergi mudik tanpa kejelasan. Tagihan bulan ini jadi serba nggak enak ditagih.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "money",
				v: -1e5
			}]
		}
	},
	{
		id: "lebaran_izin_mudik_oleh_oleh",
		cat: "musiman",
		chain: true,
		weight: 1,
		expire: 3,
		text: "{name} sudah balik dari kampung dan bawa bungkusan besar: dodol, keripik, dan rendang buatan ibunya. \"Buat {bu}, {sorry} kalau cuma sedikit.\"",
		choices: [{
			label: "Terima dengan senang hati, ajak makan bareng",
			outcomes: [{
				result: "Satu kost kebagian rendang. Dapur ramai dan semua pada muji masakan ibunya {name}.",
				fx: [{
					t: "sat",
					to: "all",
					v: 5
				}, {
					t: "bond",
					to: "subject",
					v: 6,
					kind: "oleh_oleh_kampung"
				}]
			}]
		}, {
			label: "Simpan buat diri sendiri aja",
			outcomes: [{
				result: "Kamu makan sendirian. Enak sih, tapi ada yang melihat dan sedikit iri.",
				fx: [{
					t: "sat",
					to: "neighbors",
					v: -2
				}, {
					t: "bond",
					to: "subject",
					v: 2,
					kind: "oleh_oleh_diterima"
				}]
			}]
		}],
		ignore: {
			result: "Bungkusan ditaruh di meja dan nggak ada yang urus. Besoknya sudah apek.",
			fx: [{
				t: "bond",
				to: "subject",
				v: -3,
				kind: "oleh_oleh_cuek"
			}]
		}
	},
	{
		id: "lebaran_thr_penjaga_petugas",
		cat: "musiman",
		weight: 6,
		cooldown: 220,
		world: { season: "lebaran" },
		from: "Pak Slamet (tukang sampah)",
		text: "Assalamualaikum {bu}, {sorry} ganggu. Mau silaturahmi, sekalian kalau ada rezeki buat THR. Anak saya mau lebaran tahun ini.",
		choices: [
			{
				label: "Kasih amplop Rp200 ribu plus kue lebaran",
				cost: 2e5,
				outcomes: [{
					result: "Pak Slamet mendoakan kost ramai penghuni dan lancar rezeki. Lorong kost selalu bersih sepanjang tahun.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 10
					}]
				}]
			},
			{
				label: "Kasih Rp50 ribu aja, kas lagi mepet",
				cost: 5e4,
				outcomes: [{
					result: "Beliau tetap tersenyum dan berterima kasih, meski tampak berharap lebih.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}]
				}]
			},
			{
				label: "Minta anak kost patungan buat THR",
				outcomes: [{
					w: 2,
					result: "Anak kost patungan Rp10 ribu per kepala dan senang bisa ikut berbagi.",
					fx: [{
						t: "bond",
						to: "all",
						v: 3,
						kind: "patungan_thr"
					}]
				}, {
					w: 1,
					result: "Ada yang protes, \"Kok kita yang disuruh nanggung, juragan?\"",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}]
				}]
			}
		],
		ignore: {
			result: "Pak Slamet pulang tanpa banyak bicara. Pas lewat lagi, sampah kost agak telat diambil.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -8
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "lebaran_kost_kosong_maling",
		cat: "musiman",
		weight: 5,
		cooldown: 220,
		world: {
			season: "lebaran",
			minVacant: 2
		},
		from: "Pak RT",
		text: "Pak, hati-hati ya. Tiap Lebaran ada maling incar kost yang ditinggal mudik. Kemarin dua gang sebelah sudah kehilangan motor. Kost Bapak gimana jaganya?",
		choices: [
			{
				label: "Pasang gembok tambahan dan lampu sensor",
				cost: 3e5,
				outcomes: [{
					result: "Gerbang lebih kokoh dan lampu menyala otomatis tiap malam. Pak RT mengangguk puas.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Minta Pak RT atur ronda lebih sering",
				outcomes: [{
					w: 3,
					result: "Ronda ditambah, nggak ada kejadian aneh sepanjang libur Lebaran.",
					fx: [{
						t: "bond",
						to: "all",
						v: 2,
						kind: "ronda_gang"
					}, {
						t: "stress",
						to: "all",
						v: -2
					}]
				}, {
					w: 1,
					result: "Ronda ternyata cuma bertahan dua malam, lalu pos jaga kosong lagi.",
					fx: [{
						t: "stress",
						to: "all",
						v: 3
					}]
				}]
			},
			{
				label: "Alah, nggak ada apa-apa kok",
				outcomes: [{
					result: "Kamu nyantai, tapi diam-diam ada penghuni yang cek lagi gerbang sebelum pulang kampung.",
					fx: [{
						t: "chain",
						id: "lebaran_kost_kosong_maling_ketahuan",
						days: 5
					}]
				}]
			}
		],
		ignore: {
			result: "Beberapa penghuni pulang kampung dengan perasaan was-was soal kost kosong.",
			fx: [{
				t: "stress",
				to: "all",
				v: 4
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "lebaran_kost_kosong_maling_ketahuan",
		cat: "musiman",
		chain: true,
		weight: 1,
		expire: 1,
		from: "Pak RT",
		text: "Pak, subuh tadi ada orang tak dikenal manjat pagar kost. Untung warga yang lagi sahur sempat teriak dan dia kabur. Tolong dicek barang.",
		choices: [{
			label: "Lapor polisi dan pasang CCTV",
			cost: 5e5,
			outcomes: [{
				result: "Polisi cuma mencatat, tapi CCTV baru bikin penghuni merasa lebih aman.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}, {
			label: "Cukup gemboki ulang dan kasih tahu warga",
			cost: 8e4,
			outcomes: [{
				result: "Aman untuk sementara. Tapi ada yang bilang kost kurang serius soal keamanan.",
				fx: [{
					t: "sat",
					to: "all",
					v: -1
				}, {
					t: "rep",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Salah satu kamar kehilangan helm dan sepatu. Penghuni kecewa kamu lambat.",
			fx: [{
				t: "sat",
				to: "all",
				v: -6
			}, {
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "lebaran_titip_kucing_mudik",
		cat: "musiman",
		weight: 4,
		cooldown: 220,
		world: { season: "lebaran" },
		subject: { tenant: { habit: "kucing_diam_diam" } },
		text: "{bu}, {sorry}, saya ngaku... kucing saya selama ini ada di kamar {room}. Lebaran saya mau mudik seminggu. Boleh titip kucing sama {bu}? Nanti saya ganti uang pasirnya.",
		choices: [
			{
				label: "Boleh, titip aja, kamu yang kasih makan",
				outcomes: [{
					w: 3,
					result: "Si kucing manja banget dan jadi maskot gang. {name} terharu waktu pulang.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "titip_kucing"
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "stress",
							to: "all",
							v: -3
						}
					]
				}, {
					w: 1,
					result: "Kucingnya kabur dua hari lalu ketemu di warung sebelah. Panik semua.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 8
					}, {
						t: "bond",
						to: "subject",
						v: 2,
						kind: "titip_kucing"
					}]
				}]
			},
			{
				label: "Titip ke pet shop, kamu tanggung biaya",
				cost: 25e4,
				outcomes: [{
					result: "Kucing aman dan terawat. {name} berterima kasih tapi agak canggung karena ketahuan.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 4,
						kind: "pet_shop"
					}]
				}]
			},
			{
				label: "Tegaskan aturan: dilarang pelihara hewan",
				outcomes: [{
					result: "{name} akhirnya bawa kucing ikut mudik naik travel dan stres berat. Kamu dianggap kaku.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -7
					}, {
						t: "stress",
						to: "subject",
						v: 5
					}]
				}]
			}
		],
		ignore: {
			result: "Kucing itu mengeong semalaman di kamar kosong. Penghuni lain terganggu.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -5
			}, {
				t: "bond",
				to: "subject",
				v: -3,
				kind: "kucing_terlantar"
			}]
		}
	},
	{
		id: "idul_adha_daging_kurban",
		cat: "musiman",
		weight: 6,
		cooldown: 250,
		world: { season: "idul_adha" },
		from: "Pak RT",
		text: "Pak, panitia kurban gang kita sudah potong dua sapi. Kost Bapak kebagian daging buat penghuni. Mau diambil sekarang atau besok?",
		choices: [
			{
				label: "Ambil sendiri, bikin sate bareng anak kost",
				cost: 8e4,
				outcomes: [{
					result: "Satean di teras ramai banget. Yang nggak merayakan pun ikut makan dan ngobrol.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 7
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "sate_bareng"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 7
						}
					]
				}]
			},
			{
				label: "Bagi rata, tiap kamar dapat satu kantong",
				outcomes: [{
					result: "Semua dapat jatah dan senang, walau ada yang nggak tahu mau diapakan karena nggak punya kompor.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}]
				}]
			},
			{
				label: "Sumbang uang aja buat panitia kurban",
				cost: 15e4,
				outcomes: [{
					result: "Panitia berterima kasih. Warga makin hormat sama kost kamu.",
					fx: [{
						t: "rep",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Daging nggak jadi diambil dan jatah kost dibagikan ke gang sebelah.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "tahun_ajaran_rebutan_kamar",
		cat: "musiman",
		weight: 8,
		cooldown: 250,
		world: {
			season: "tahun_ajaran",
			minVacant: 1
		},
		from: "system",
		text: "Musim mahasiswa baru! Ada tiga calon penghuni berebut kamar kosong dan semuanya bawa DP sekaligus. Satu bilang dia dari luar kota, satu bawa orang tua, satu sudah kenal anak kost sini.",
		choices: [
			{
				label: "Naikkan harga dikit dan lelang siapa cepat bayar",
				outcomes: [{
					w: 3,
					result: "Satu calon langsung transfer. Pemasukan bagus, tapi dua calon lainnya pasang muka kecewa.",
					fx: [{
						t: "money",
						v: 15e5
					}, {
						t: "rep",
						v: -1
					}]
				}, {
					w: 1,
					result: "Mereka saling gontok-gontokan di grup WA dan kost kamu jadi bahan omongan.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "money",
						v: 1e6
					}]
				}]
			},
			{
				label: "Prioritaskan yang kenal penghuni lama",
				outcomes: [{
					result: "Penghuni lama senang, suasana kost makin guyub. Meski kamu kehilangan peluang harga lebih tinggi.",
					fx: [
						{
							t: "money",
							v: 8e5
						},
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "rekomendasi_teman"
						}
					]
				}]
			},
			{
				label: "Undi pakai kocokan secara terbuka",
				outcomes: [{
					result: "Adil dan disorot warganet kampus sebagai kost yang jujur. Reputasi naik.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "money",
						v: 9e5
					}]
				}]
			}
		],
		ignore: {
			result: "Ketiganya menyerah dan pindah ke kost lain yang lebih sigap.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "money",
				v: -2e5
			}]
		}
	},
	{
		id: "tahun_ajaran_ortu_survei",
		cat: "musiman",
		weight: 7,
		cooldown: 250,
		world: {
			season: "tahun_ajaran",
			minVacant: 1
		},
		from: "Bu Ratna (calon wali penghuni)",
		text: "Permisi, Bu/Pak. Anak saya diterima kuliah di sini. Boleh saya lihat kamarnya, dapur, dan toiletnya dulu? Saya agak khawatir lepas anak sendirian.",
		choices: [
			{
				label: "Antar keliling, jawab semua pertanyaan dengan sabar",
				outcomes: [{
					result: "Beliau lega dan langsung transfer DP. \"Saya titip anak ya, {bu}.\"",
					fx: [
						{
							t: "money",
							v: 8e5
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "chain",
							id: "tahun_ajaran_ortu_survei_titip",
							days: 9
						}
					]
				}]
			},
			{
				label: "Kasih brosur dan biarkan lihat-lihat sendiri",
				outcomes: [{
					result: "Beliau lihat-lihat sebentar, bilang \"nanti kami kabari,\" lalu pergi tanpa kepastian.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Tawarkan diskon pendaftaran supaya langsung deal",
				cost: 15e4,
				outcomes: [{
					w: 2,
					result: "Deal! Beliau senang dan merekomendasikan kost ke teman arisannya.",
					fx: [{
						t: "money",
						v: 1e6
					}, {
						t: "rep",
						v: 1
					}]
				}, {
					w: 1,
					result: "Beliau malah curiga, \"Kok murah banget, ada apanya?\" dan batal.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Pesan tak dijawab. Bu Ratna mencari kost lain di dekat kampus.",
			fx: [{
				t: "rep",
				v: -1
			}, {
				t: "money",
				v: -1e5
			}]
		}
	},
	{
		id: "tahun_ajaran_ortu_survei_titip",
		cat: "musiman",
		chain: true,
		weight: 1,
		expire: 3,
		from: "Bu Ratna (wali penghuni baru)",
		text: "Bu/Pak, anak saya sudah pindah kemarin. Saya kirim kardus kasur dan lemari kecil, boleh minta tolong penjaga bantu naikkan ke lantai dua? Nanti saya kasih uang rokok.",
		choices: [{
			label: "Bantu angkat bareng penghuni lain",
			outcomes: [{
				result: "Ibu itu terharu. Penghuni baru langsung merasa disambut dan cepat akrab.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "sambut_penghuni_baru"
				}]
			}]
		}, {
			label: "Tarif jasa angkat Rp100 ribu",
			outcomes: [{
				result: "Beliau bayar tanpa protes, tapi senyumnya agak kaku.",
				fx: [{
					t: "money",
					v: 1e5
				}, {
					t: "rep",
					v: -1
				}]
			}]
		}],
		ignore: {
			result: "Barang menumpuk di lorong dan jadi penghalang jalan berhari-hari.",
			fx: [{
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -6
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "ujian_begadang_minta_tenang",
		cat: "musiman",
		weight: 6,
		cooldown: 200,
		world: {
			season: "ujian",
			minTenants: 3
		},
		subject: {
			tenant: { occupation: ["mahasiswa"] },
			other: { habit: "musik_keras" },
			neighbor: true
		},
		text: "{bu}, {name} lagi UAS besok pagi, tapi {other} putar musik keras banget sampai tengah malam. Bisa tolong ditegur?",
		choices: [
			{
				label: "Ketuk pintu {other}, minta pelan sampai ujian selesai",
				outcomes: [{
					w: 3,
					result: "{other} minta maaf dan memakai headphone. {name} bisa belajar dengan tenang.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 6
					}, {
						t: "rift",
						v: 5
					}]
				}, {
					w: 1,
					result: "{other} merasa dipojokkan dan membalas dengan wajah masam. Suasana lorong jadi dingin.",
					fx: [{
						t: "sat",
						to: "other",
						v: -5
					}, {
						t: "rift",
						v: -8
					}]
				}]
			},
			{
				label: "Umumkan jam tenang 21.00-05.00 untuk semua",
				outcomes: [{
					result: "Aturan baru disambut baik oleh yang kuliah, tapi yang kerja shift malam agak sungut-sungut.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}, {
						t: "stress",
						to: "all",
						v: -2
					}]
				}]
			},
			{
				label: "Sarankan {name} belajar di perpustakaan kampus",
				outcomes: [{
					result: "{name} nurut, walau tampak agak kecewa karena merasa kamar sendiri nggak nyaman.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "{name} nggak tidur, ujian berantakan, dan dia curhat panjang ke teman soal kost yang berisik.",
			fx: [
				{
					t: "stress",
					to: "subject",
					v: 8
				},
				{
					t: "sat",
					to: "subject",
					v: -6
				},
				{
					t: "rift",
					v: -6
				}
			]
		}
	},
	{
		id: "natal_pohon_dan_ibadah",
		cat: "musiman",
		weight: 5,
		cooldown: 250,
		world: { season: "natal" },
		subject: { tenant: { religion: ["kristen", "katolik"] } },
		text: "{bu}, {sorry}, {name} mau pasang pohon Natal kecil di kamar dan tanggal 24 malam ada misa/ibadah di gereja. Boleh pulang agak malam? Nanti saya bawakan kue Natal buat anak kost.",
		choices: [
			{
				label: "Silakan, kasih izin pulang malam dan bantu dekor",
				cost: 6e4,
				outcomes: [{
					result: "Pohon kecil dengan lampu kelap-kelip bikin lorong lebih hangat. Penghuni lain ikut foto-foto.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 7
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "natal_dihargai"
						},
						{
							t: "sat",
							to: "all",
							v: 2
						}
					]
				}]
			},
			{
				label: "Izinkan, tapi tolong jangan bikin pesta di teras",
				outcomes: [{
					result: "{name} setuju. Perayaan sederhana, tenang, dan nggak ada yang terganggu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}, {
						t: "stress",
						to: "all",
						v: -2
					}]
				}]
			},
			{
				label: "Batasi lampu karena listrik naik",
				outcomes: [{
					result: "{name} paham dan memasang lampu hanya pas malam Natal. Dia nggak protes, tapi agak murung.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "money",
						v: 3e4
					}]
				}]
			}
		],
		ignore: {
			result: "{name} merayakan Natal diam-diam di kamar tanpa ada yang menyapa. Sepi banget.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -5
			}, {
				t: "bond",
				to: "subject",
				v: -3,
				kind: "natal_dicuekin"
			}]
		}
	},
	{
		id: "imlek_angpao_penghuni",
		cat: "musiman",
		weight: 4,
		cooldown: 250,
		world: { season: "imlek" },
		subject: { tenant: { religion: ["buddha", "konghucu"] } },
		text: "{bu}, Gong Xi Fa Cai! Keluarga {name} kirim banyak kue keranjang dan jeruk. Boleh dibagi ke satu kost? Katanya biar rezeki ikut mengalir.",
		choices: [
			{
				label: "Terima dan bagikan, balas dengan angpao kecil",
				cost: 1e5,
				outcomes: [{
					result: "Satu kost kebagian kue keranjang dan jeruk. {name} senang, anak-anak kost belajar soal tradisi Imlek.",
					fx: [{
						t: "sat",
						to: "all",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 7,
						kind: "imlek_berbagi"
					}]
				}]
			},
			{
				label: "Terima dan bagikan, tanpa angpao balasan",
				outcomes: [{
					result: "Semua senang kebagian, tapi {name} berharap sedikit lebih dari ucapan terima kasih.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "bond",
						to: "subject",
						v: 2,
						kind: "imlek_berbagi"
					}]
				}]
			},
			{
				label: "Tolak halus karena takut basi di dapur",
				outcomes: [{
					result: "{name} agak kaget dan sedikit tersinggung, walau berusaha memaklumi.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "hadiah_ditolak"
					}]
				}]
			}
		],
		ignore: {
			result: "Kue keranjang dibiarkan di ruang tamu dan mulai berjamur. {name} sedih melihatnya.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -4
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -4
			}]
		}
	},
	{
		id: "nyepi_hari_sunyi_bali",
		cat: "musiman",
		weight: 4,
		cooldown: 300,
		world: { season: "nyepi" },
		subject: { tenant: { religion: ["hindu"] } },
		text: "{bu}, {sorry}, besok Nyepi. {name} mau menjalankan catur brata penyepian: nggak nyalakan api atau lampu, nggak bepergian, dan nggak ribut seharian. Mohon pengertian ya.",
		choices: [
			{
				label: "Umumkan ke semua dan minta hormati, lampu lorong dimatikan",
				outcomes: [{
					result: "Kost hening seharian. Yang nggak merayakan pun ikut tenang. {name} terharu dengan penghormatanmu.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "nyepi_dihormati"
						},
						{
							t: "stress",
							to: "all",
							v: -4
						},
						{
							t: "money",
							v: 2e4
						}
					]
				}]
			},
			{
				label: "Izinkan, tapi penghuni lain tetap normal",
				outcomes: [{
					result: "{name} menjalankan Nyepi di kamarnya dengan tenang. Kost lain berjalan seperti biasa.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Bilang kalau listrik harus tetap nyala karena kost umum",
				outcomes: [{
					result: "{name} mengalah dan memakai penutup mata. Dia tidak komplain, tapi jelas kecewa.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "bond",
						to: "subject",
						v: -5,
						kind: "nyepi_tidak_dihargai"
					}]
				}]
			}
		],
		ignore: {
			result: "Tidak ada yang menyiapkan apa-apa. Malam hari, teras ramai dan {name} terganggu.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 5
			}]
		}
	},
	{
		id: "agustusan_lomba_dan_iuran",
		cat: "musiman",
		weight: 7,
		cooldown: 300,
		world: { season: "agustusan" },
		from: "Pak RT",
		text: "Pak, panitia 17-an butuh sumbangan buat hadiah lomba. Kost Bapak biasanya ikut dulu. Mau berapa? Lomba makan kerupuk sama balap karung udah ada pesertanya.",
		choices: [
			{
				label: "Sumbang Rp500 ribu dan kost ikut lomba",
				cost: 5e5,
				outcomes: [{
					result: "Anak kost ikut tarik tambang dan makan kerupuk, ketawa sampai sakit perut. Warga gang makin akrab.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "lomba_agustusan"
						},
						{
							t: "chain",
							id: "agustusan_panjat_pinang_final",
							days: 3
						}
					]
				}]
			},
			{
				label: "Sumbang Rp200 ribu, nonton aja dari teras",
				cost: 2e5,
				outcomes: [{
					result: "Aman dan sopan. Anak kost cuma bersorak sambil makan gorengan.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Bilang kas kost lagi tipis, minta maaf",
				outcomes: [{
					result: "Pak RT mengangguk, walau ada ibu-ibu yang bisik, \"Kost segede itu, masa nggak ikut?\"",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Panitia nggak dibalas dan kost nggak disebut di spanduk sponsor. Warga pada nyindir.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "agustusan_panjat_pinang_final",
		cat: "musiman",
		chain: true,
		weight: 1,
		expire: 2,
		from: "Pak RT",
		text: "Pak, besok final panjat pinang. Tim gang kita kurang satu orang. Bapak punya anak kost yang kuat dan mau gantian jadi pijakan?",
		choices: [{
			label: "Daftarkan tim anak kost, kasih mereka kaus seragam",
			cost: 2e5,
			outcomes: [{
				w: 2,
				result: "Tim kost menang hadiah sepeda dan jadi pahlawan gang. Foto kemenangan dipajang di pos ronda.",
				fx: [
					{
						t: "rep",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: 7
					},
					{
						t: "bond",
						to: "all",
						v: 6,
						kind: "menang_panjat_pinang"
					}
				]
			}, {
				w: 2,
				result: "Kalah, tapi semua tertawa sambil lumuran oli. Kost terkenal sebagai tim paling kocak.",
				fx: [
					{
						t: "rep",
						v: 1
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "bond",
						to: "all",
						v: 4,
						kind: "kalah_tapi_seru"
					}
				]
			}]
		}, {
			label: "Sampaikan saja, tapi biarkan anak kost memutuskan sendiri",
			outcomes: [{
				result: "Dua orang mau ikut. Meski nggak menang, mereka senang bisa ikut.",
				fx: [{
					t: "sat",
					to: "all",
					v: 2
				}]
			}]
		}],
		ignore: {
			result: "Tim gang jadi kekurangan orang dan kalah di babak awal. Warga agak kecewa.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "akhir_tahun_petasan_pesta",
		cat: "musiman",
		weight: 6,
		cooldown: 250,
		world: {
			season: "akhir_tahun",
			minTenants: 3
		},
		subject: { tenant: true },
		text: "{bu}, malam tahun baru {name} mau ngadain bakar-bakar jagung dan nyalain kembang api di teras. Boleh nggak? Janji cuma sampai jam 12.30.",
		choices: [
			{
				label: "Boleh, tapi pakai kembang api kecil dan bersih-bersih sendiri",
				outcomes: [{
					w: 3,
					result: "Pesta sederhana dan seru. Semua kebagian jagung bakar, teras bersih lagi pagi harinya.",
					fx: [{
						t: "sat",
						to: "all",
						v: 6
					}, {
						t: "bond",
						to: "all",
						v: 4,
						kind: "tahun_baru_bareng"
					}]
				}, {
					w: 1,
					result: "Percikan kembang api mengenai jemuran dan hampir bikin kebakaran kecil. Untung cepat disiram.",
					fx: [{
						t: "stress",
						to: "all",
						v: 6
					}, {
						t: "room",
						to: "all",
						field: "condition",
						v: -4
					}]
				}]
			},
			{
				label: "Larang petasan, ganti nobar countdown di ruang tengah",
				cost: 6e4,
				outcomes: [{
					result: "Aman, hangat, dan tenang. Beberapa orang kecewa karena nggak ada letupan seru.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "bond",
						to: "all",
						v: 3,
						kind: "countdown_bareng"
					}]
				}]
			},
			{
				label: "Tidak boleh sama sekali, ingat tetangga",
				outcomes: [{
					result: "{name} manyun dan malam tahun baru dihabiskan masing-masing di kamar. Tapi tetangga berterima kasih.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -5
					}, {
						t: "rep",
						v: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Tanpa izin, {name} tetap nyalain petasan dan tetangga ngamuk lewat grup RT.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	},
	{
		id: "hujan_nobar_gorengan_malam",
		cat: "musiman",
		weight: 7,
		cooldown: 120,
		world: {
			season: "hujan",
			minTenants: 3
		},
		from: "system",
		text: "Hujan deras bikin gang sepi dan semua pada ngumpul di ruang tengah. Ada yang usul beli gorengan dan nobar film. Kamu diajak, nggak?",
		choices: [
			{
				label: "Ikut gabung, traktir gorengan",
				cost: 9e4,
				outcomes: [{
					result: "Nobar sampai larut, ketawa-ketiwi. Hujan jadi ritual yang bikin satu kost makin dekat.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "stress",
							to: "all",
							v: -5
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "nobar_hujan"
						}
					]
				}]
			},
			{
				label: "Biarkan mereka, kamu istirahat di kamar",
				outcomes: [{
					result: "Mereka seru-seruan sendiri, nggak ada yang protes. Tapi nggak ada pula yang makin akrab denganmu.",
					fx: [{
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Ingatkan jangan berisik, banyak yang tidur",
				outcomes: [{
					result: "Mereka langsung hening dan bubar. Suasana jadi canggung.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "bond",
						to: "all",
						v: -2,
						kind: "acara_dibubarkan"
					}]
				}]
			}
		],
		ignore: {
			result: "Hujan reda dan semua balik ke kamar masing-masing. Sepi lagi.",
			fx: [{
				t: "sat",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "kemarau_gerah_beli_kipas",
		cat: "musiman",
		weight: 6,
		cooldown: 150,
		world: {
			season: "kemarau",
			minTenants: 2
		},
		subject: {
			tenant: true,
			room: { floor: 2 }
		},
		text: "{bu}, kamar {room} di lantai dua panas banget siang ini, kayak oven. {name} udah nggak tahan, kipas angin tua ngadat juga. Gimana?",
		choices: [
			{
				label: "Ganti kipas angin baru",
				cost: 18e4,
				outcomes: [{
					result: "Kipas baru bikin kamar lebih adem. {name} bilang, \"Mantap {bu}, rasanya hidup lagi.\"",
					fx: [{
						t: "sat",
						to: "subject",
						v: 6
					}, {
						t: "stress",
						to: "subject",
						v: -5
					}]
				}]
			},
			{
				label: "Pasang gorden tebal dan buka ventilasi",
				cost: 7e4,
				outcomes: [{
					w: 2,
					result: "Lumayan membantu. Suhu turun beberapa derajat dan {name} cukup puas.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}, {
						t: "room",
						to: "subject",
						field: "condition",
						v: 2
					}]
				}, {
					w: 1,
					result: "Ventilasi nggak banyak berpengaruh, {name} tetap gerah dan mulai ngomel.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Suruh sabar, ini kan cuma kemarau",
				outcomes: [{
					result: "{name} tidur di ruang tengah beberapa malam. Dia nggak menyindir tapi jelas nggak betah.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "stress",
						to: "subject",
						v: 5
					}]
				}]
			}
		],
		ignore: {
			result: "{name} jadi susah tidur dan sakit kepala karena kepanasan.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -7
			}, {
				t: "sick",
				to: "subject",
				days: 2
			}]
		}
	}
]);
// src/data/events/penghuni_a.ts
/**
* Kisah individu penghuni: sakit, kehilangan, patah hati, uang, karier, keluarga.
* Beberapa kejadian punya lanjutan (chain) yang bergantung pada keputusan awal.
*/
var penghuni_a_default = defineEvents([
	{
		id: "penghuni_sakit_demam_minta_obat",
		cat: "penghuni",
		weight: 6,
		cooldown: 50,
		world: { minTenants: 1 },
		subject: { tenant: true },
		boost: [{
			world: { season: "hujan" },
			mult: 2
		}, {
			tenant: { minStress: 60 },
			mult: 1.8
		}],
		text: "{bu}, {sorry}, saya demam dari semalam, badan menggigil terus. Mau keluar beli obat kok lemes banget. Ada obat atau tukang bubur lewat nggak ya?",
		choices: [
			{
				label: "Antar obat dan bubur ke kamar",
				cost: 45e3,
				outcomes: [{
					result: "{name} makan bubur pelan-pelan sambil bilang makasih berkali-kali. Besoknya demamnya turun.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 2
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "dirawat_saat_sakit"
						}
					]
				}]
			},
			{
				label: "Suruh ke klinik terdekat, ongkos ojek ditanggung",
				cost: 3e4,
				outcomes: [{
					w: 3,
					result: "Kata dokter cuma radang biasa. {name} pulang bawa obat dan istirahat tiga hari.",
					fx: [{
						t: "sick",
						to: "subject",
						days: 3
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}, {
					w: 1,
					result: "Ternyata tipus, harus rawat jalan seminggu. {name} sempat down tapi tetap berterima kasih sudah diantar.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 6
						},
						{
							t: "stress",
							to: "subject",
							v: 6
						},
						{
							t: "chain",
							id: "penghuni_sakit_demam_kambuh",
							days: 5
						}
					]
				}]
			},
			{
				label: "Bilang minum paracetamol dan tidur aja dulu",
				outcomes: [{
					result: "{name} menuruti, tapi malamnya demam makin tinggi dan sendirian di kamar. Pagi-pagi dia pucat banget.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 5
						},
						{
							t: "sat",
							to: "subject",
							v: -7
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "dibiarkan_sakit"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} akhirnya merangkak ke warung sendiri. Pulang-pulang muka pucat, dan jelas kecewa nggak ada yang nengok.",
			fx: [
				{
					t: "sick",
					to: "subject",
					days: 5
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "bond",
					to: "subject",
					v: -5,
					kind: "dibiarkan_sakit"
				}
			]
		}
	},
	{
		id: "penghuni_sakit_demam_kambuh",
		cat: "penghuni",
		chain: true,
		weight: 1,
		expire: 2,
		text: "{bu}, badan saya panas lagi, padahal obat dari klinik belum habis. Kata dokter harus kontrol, tapi uang saya nipis banget minggu ini...",
		choices: [{
			label: "Bayari kontrol dan tebus obat",
			cost: 18e4,
			outcomes: [{
				result: "{name} kontrol, obat diganti, dan seminggu kemudian sudah segar. Dia bilang {bu} sudah kayak orang tua kedua.",
				fx: [
					{
						t: "sat",
						to: "subject",
						v: 7
					},
					{
						t: "stress",
						to: "subject",
						v: -6
					},
					{
						t: "bond",
						to: "subject",
						v: 12,
						kind: "dibayari_berobat"
					}
				]
			}]
		}, {
			label: "Kasih pinjaman kecil, boleh dicicil",
			cost: 1e5,
			outcomes: [{
				result: "{name} berangkat kontrol dengan lega. Dia janji nyicil begitu gajian.",
				fx: [
					{
						t: "sat",
						to: "subject",
						v: 3
					},
					{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "dipinjami_uang"
					},
					{
						t: "tenantCash",
						to: "subject",
						v: -6e4
					}
				]
			}]
		}],
		ignore: {
			result: "{name} nggak jadi kontrol, cuma minum jamu dari warung. Sakitnya berkepanjangan dan semangatnya turun.",
			fx: [
				{
					t: "sick",
					to: "subject",
					days: 6
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "stress",
					to: "subject",
					v: 6
				}
			]
		}
	},
	{
		id: "penghuni_dompet_hilang_di_angkot",
		cat: "penghuni",
		weight: 5,
		cooldown: 80,
		subject: { tenant: true },
		boost: [{
			tenant: { maxCash: 5e5 },
			mult: 1.5
		}],
		text: "{bu}, dompet saya hilang di angkot tadi sore. KTP, ATM, sama uang makan seminggu ada di situ. Saya lemes banget...",
		choices: [
			{
				label: "Pinjami uang makan dulu Rp200.000",
				cost: 2e5,
				outcomes: [{
					result: "{name} hampir nangis saking leganya. Dia janji ganti begitu ATM-nya jadi.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "dipinjami_uang"
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						}
					]
				}]
			},
			{
				label: "Temani lapor polisi dan blokir kartu",
				outcomes: [{
					w: 2,
					result: "Kartu sempat diblokir sebelum ada transaksi aneh. Capek seharian, tapi {name} merasa ditemani.",
					fx: [{
						t: "stress",
						to: "subject",
						v: -3
					}, {
						t: "bond",
						to: "subject",
						v: 6,
						kind: "ditemani_lapor"
					}]
				}, {
					w: 1,
					result: "Terlambat, saldo sudah ditarik sebagian. {name} lunglai, tapi tetap berterima kasih sudah diurusin.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: -3e5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "ditemani_lapor"
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						}
					]
				}]
			},
			{
				label: "Bilang, \"Yang sabar ya, namanya musibah.\"",
				outcomes: [{
					result: "{name} mengangguk lesu. Jelas butuh lebih dari sekadar kata-kata, tapi dia nggak berani minta.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 6
					}, {
						t: "sat",
						to: "subject",
						v: -4
					}]
				}]
			}
		],
		ignore: {
			result: "{name} makan mi instan tiga hari dan nggak enak minta tolong lagi. Wajahnya makin kuyu.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 8
			}, {
				t: "sat",
				to: "subject",
				v: -6
			}]
		}
	},
	{
		id: "penghuni_hp_dicopet_ojol_kerja",
		cat: "penghuni",
		weight: 3,
		cooldown: 100,
		subject: { tenant: { occupation: ["ojol", "freelancer"] } },
		text: "{bu}, HP saya diambil orang pas lagi istirahat di warung. Padahal itu alat kerja saya, order masuk semua dari situ. Mau nangis rasanya, {bu}.",
		choices: [
			{
				label: "Pinjamkan HP lama untuk sementara",
				outcomes: [{
					result: "HP lamamu dipakai {name} buat narik lagi. Dia bilang pelan, \"Utang budi saya, {bu}.\"",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "dipinjami_hp"
						},
						{
							t: "stress",
							to: "subject",
							v: -5
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						}
					]
				}]
			},
			{
				label: "Bantu cicil HP baru Rp1.200.000",
				cost: 12e5,
				outcomes: [{
					result: "{name} langsung kerja lagi besoknya. Tiap bulan dia janji nyicil lewat potongan sewa.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 9
						},
						{
							t: "bond",
							to: "subject",
							v: 14,
							kind: "dibantu_beli_hp"
						},
						{
							t: "stress",
							to: "subject",
							v: -8
						}
					]
				}]
			},
			{
				label: "Sarankan lapor polisi dan tunggu klaim",
				outcomes: [{
					result: "Laporan dibuat, tapi tanpa HP {name} susah cari rejeki. Minggu itu penghasilannya anjlok.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: -4e5
						},
						{
							t: "stress",
							to: "subject",
							v: 7
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "dibiarkan_susah"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} pinjam HP teman satu-satu buat narik. Seminggu kemudian dia terlihat makin capek dan menjauh.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 8
			}, {
				t: "sat",
				to: "subject",
				v: -6
			}]
		}
	},
	{
		id: "penghuni_kunci_kamar_hilang",
		cat: "penghuni",
		weight: 7,
		cooldown: 45,
		expire: 1,
		subject: { tenant: true },
		boost: [{
			tenant: { trait: "boros" },
			mult: 1.3
		}, {
			tenant: { trait: "jorok" },
			mult: 1.3
		}],
		text: "Aduh {bu}, kunci kamar {room} nggak ketemu! Udah bongkar tas, kantong celana, sampai cek motor. Padahal harus berangkat sekarang...",
		choices: [
			{
				label: "Panggil tukang kunci, ganti gembok",
				cost: 15e4,
				outcomes: [{
					result: "Gembok diganti dan kunci cadangan diserahkan. {name} lega, kamarnya jadi lebih aman.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 4
					}, {
						t: "room",
						to: "subject",
						field: "condition",
						v: 3
					}]
				}]
			},
			{
				label: "Pakai kunci cadangan, tapi pasang denda Rp25.000",
				outcomes: [{
					result: "{name} mencibir sedikit lalu membayar denda. Besoknya kunci lama ditemukan di saku jaket.",
					fx: [
						{
							t: "money",
							v: 25e3
						},
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "tenantCash",
							to: "subject",
							v: -25e3
						}
					]
				}]
			},
			{
				label: "Pakai kunci cadangan, nggak usah dipikirin",
				outcomes: [{
					result: "Kunci lama nggak pernah ketemu, mungkin jatuh di jalan. Ada risiko disalahgunakan, tapi {name} merasa dimudahkan.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "dimaklumi"
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} bongkar jendela pakai kawat dan merusak engselnya. Kamar jadi lebih rawan.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -8
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "penghuni_putus_cinta_curhat",
		cat: "penghuni",
		weight: 5,
		cooldown: 80,
		subject: { tenant: {
			maxAge: 32,
			minLivedMonths: 1
		} },
		boost: [{
			tenant: { trait: "ramah" },
			mult: 1.5
		}, {
			tenant: { maxAge: 25 },
			mult: 1.3
		}],
		text: "{bu}, boleh curhat nggak? Saya baru diputusin pacar... lewat chat doang, {bu}. Tiga tahun, lho. Saya nggak tahu mesti ngapain malam ini.",
		choices: [
			{
				label: "Ajak ngobrol di teras, sambil teh hangat",
				outcomes: [{
					result: "{name} cerita panjang lebar sampai matanya sembab. Pulang ke kamar dengan napas lebih lega.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -8
						},
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "diterima_curhat"
						},
						{
							t: "chain",
							id: "penghuni_putus_cinta_membaik",
							days: 6
						}
					]
				}]
			},
			{
				label: "Bilang, \"Udah, move on aja. Banyak yang lain.\"",
				outcomes: [{
					result: "{name} tersenyum kaku. \"Iya, {bu},\" katanya, tapi jelas dia merasa nggak didengar.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: -4,
							kind: "curhat_diremehkan"
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "chain",
							id: "penghuni_putus_cinta_terpuruk",
							days: 5
						}
					]
				}]
			},
			{
				label: "Titip pesan lewat anak kost lain buat ngajak jalan",
				outcomes: [{
					result: "Anak-anak kost ngajak {name} makan mie ayam bareng. Lumayan terhibur, meski sorenya dia murung lagi.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -4
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "solidaritas_penghuni"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} mengurung diri dua hari dan nggak turun makan. Teman sekamar lorong sampai mengetuk pintunya.",
			fx: [
				{
					t: "stress",
					to: "subject",
					v: 10
				},
				{
					t: "sat",
					to: "subject",
					v: -6
				},
				{
					t: "bond",
					to: "subject",
					v: -3,
					kind: "curhat_tidak_dijawab"
				}
			]
		}
	},
	{
		id: "penghuni_putus_cinta_membaik",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}, saya mau bilang makasih ya soal malam itu. Sekarang udah mendingan, kemarin malah ketawa lagi sama anak-anak. Saya bawa gorengan nih buat {bu}.",
		choices: [{
			label: "Terima gorengannya, ajak makan bareng penghuni lain",
			outcomes: [{
				result: "Gorengan habis dalam lima menit. {name} kelihatan jauh lebih segar dan kost jadi hangat.",
				fx: [
					{
						t: "stress",
						to: "subject",
						v: -8
					},
					{
						t: "sat",
						to: "subject",
						v: 6
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "makan_bareng_gorengan"
					}
				]
			}]
		}, {
			label: "Terima aja, bilang bersyukur dia udah baik-baik",
			outcomes: [{
				result: "{name} tersenyum lebar. Hubungan kalian terasa lebih akrab.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 6,
					kind: "curhat_membuahkan_hasil"
				}]
			}]
		}],
		ignore: {
			result: "Gorengan ditaruh di meja depan dan nggak ada yang sempat membalas. {name} tetap baik-baik aja, cuma sedikit kecewa.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}, {
				t: "bond",
				to: "subject",
				v: -2,
				kind: "terima_kasih_diabaikan"
			}]
		}
	},
	{
		id: "penghuni_putus_cinta_terpuruk",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}... saya masih nggak bisa tidur. Tiap lihat foto dia rasanya sesak. Nilai/kerjaan saya mulai berantakan. Kayaknya saya mau pulang kampung aja dulu.",
		choices: [
			{
				label: "Tahan dia, tawarkan diskon sewa sebulan penuh",
				cost: 4e5,
				outcomes: [{
					result: "{name} terharu, kali ini benar-benar mau bertahan. Pelan-pelan dia kembali ke rutinitasnya.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 7
						},
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "dibantu_saat_terpuruk"
						}
					]
				}]
			},
			{
				label: "Izinkan pulang kampung dulu, kamar tetap dijaga",
				outcomes: [{
					result: "{name} pamit, berjanji kembali setelah pikirannya jernih. Kamar kosong sementara.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "pulang_kampung"
					}, {
						t: "bond",
						to: "subject",
						v: 5,
						kind: "dipahami"
					}]
				}]
			},
			{
				label: "Bilang, \"Jangan begitu terus, ayo hadapi.\"",
				outcomes: [{
					result: "{name} diam lama. Besoknya dia pergi tanpa banyak bicara, merasa nggak dipahami.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "tidak_betah"
					}, {
						t: "bond",
						to: "subject",
						v: -8,
						kind: "tidak_dipahami"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} makin terpuruk. Sampai seminggu kemudian dia muram tiap pagi dan jarang keluar kamar.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 10
			}, {
				t: "sat",
				to: "subject",
				v: -8
			}]
		}
	},
	{
		id: "penghuni_kucing_ketahuan_dibawa",
		cat: "penghuni",
		weight: 4,
		cooldown: 90,
		subject: { tenant: { habit: "kucing_diam_diam" } },
		text: "{bu}, {sorry}, saya ngaku... kucing yang suka mengeong di lorong itu punya saya. Dia ditinggal ibunya di got, saya nggak tega. Boleh dipelihara nggak?",
		choices: [
			{
				label: "Boleh, tapi tambah uang kebersihan Rp50.000/bulan",
				outcomes: [{
					result: "{name} lega dan langsung sepakat. Kucing itu bahkan sempat dielus penghuni lain.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "kucing_dibolehkan"
						},
						{
							t: "money",
							v: 5e4
						},
						{
							t: "sat",
							to: "neighbors",
							v: -2
						}
					]
				}]
			},
			{
				label: "Nggak boleh, harus dititipkan ke teman",
				outcomes: [{
					result: "{name} menahan air mata dan membawa kucingnya ke rumah temannya. Dia jadi lebih pendiam.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -9
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "kucing_ditolak"
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						}
					]
				}]
			},
			{
				label: "Pura-pura nggak tahu, asal nggak berisik",
				outcomes: [{
					w: 2,
					result: "Kucingnya tenang dan {name} makin sayang. Sayangnya bulu mulai bertebaran di lorong.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: -6
					}]
				}, {
					w: 1,
					result: "Pagi-pagi kucing masuk kamar tetangga dan bikin kaget. Tetangga komplain dan {name} merasa bersalah.",
					fx: [
						{
							t: "sat",
							to: "neighbors",
							v: -6
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Kucing itu terus mengeong tiap malam dan para tetangga mulai berbisik-bisik curiga.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -5
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "penghuni_nunggak_curhat_uang",
		cat: "penghuni",
		weight: 6,
		cooldown: 50,
		subject: { tenant: { overdue: true } },
		boost: [{
			tenant: { maxReliability: .45 },
			mult: 1.7
		}],
		text: "{bu}, {sorry}, saya tahu sewa saya telat lagi. Kemarin kena potong, adik juga minta uang sekolah. Saya malu banget sebenarnya mau ngomong...",
		choices: [
			{
				label: "Beri tenggat seminggu tanpa denda",
				outcomes: [{
					w: 3,
					result: "{name} mengangguk haru dan benar-benar melunasi di hari kelima.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "dikasih_tenggat"
						},
						{
							t: "stress",
							to: "subject",
							v: -5
						},
						{
							t: "settle",
							to: "subject"
						}
					]
				}, {
					w: 1,
					result: "Seminggu lewat, {name} minta tambah waktu lagi. Kamu mulai ragu apa kelonggaran ini ada batasnya.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 2,
						kind: "dikasih_tenggat"
					}, {
						t: "stress",
						to: "subject",
						v: -2
					}]
				}]
			},
			{
				label: "Tegas: bayar besok, atau kena denda 5%",
				outcomes: [{
					result: "{name} pinjam sana-sini dan menyetor besoknya. Bibirnya terkatup rapat.",
					fx: [
						{
							t: "settle",
							to: "subject"
						},
						{
							t: "money",
							v: 35e3
						},
						{
							t: "sat",
							to: "subject",
							v: -7
						},
						{
							t: "bond",
							to: "subject",
							v: -5,
							kind: "ditagih_keras"
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						}
					]
				}]
			},
			{
				label: "Tawarkan bantu kerja: bersihkan lorong tiap pagi",
				outcomes: [{
					result: "{name} setuju dan seminggu ini lorong kinclong. Hitungan tenaga dan sewa pun impas.",
					fx: [
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 15
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "bantu_kerja_ganti_sewa"
						},
						{
							t: "stress",
							to: "subject",
							v: 2
						}
					]
				}]
			}
		],
		ignore: {
			result: "Tunggakan {name} menggantung dan canggung tiap berpapasan. Dia mulai menghindari {bu} di lorong.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "tunggakan_dibiarkan"
			}]
		}
	},
	{
		id: "penghuni_pinjam_uang_darurat",
		cat: "penghuni",
		weight: 5,
		cooldown: 60,
		subject: { tenant: {
			maxCash: 3e5,
			minLivedMonths: 2
		} },
		boost: [{
			tenant: { trait: "boros" },
			mult: 1.6
		}],
		text: "{bu}, maaf ngerepotin... boleh pinjam uang Rp500.000? Buat bayar kontrakan keluarga di kampung, mereka kepepet. Saya ganti begitu gajian, janji.",
		choices: [
			{
				label: "Pinjamkan Rp500.000, tanpa bunga",
				cost: 5e5,
				outcomes: [{
					result: "{name} menjabat tanganmu erat. \"Insya Allah dua minggu lagi, {bu}.\"",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "dipinjami_uang"
						},
						{
							t: "stress",
							to: "subject",
							v: -7
						},
						{
							t: "chain",
							id: "penghuni_pinjam_uang_menagih",
							days: 12
						}
					]
				}]
			},
			{
				label: "Pinjamkan Rp250.000 saja, sisanya cari sendiri",
				cost: 25e4,
				outcomes: [{
					result: "{name} agak kecewa tapi tetap terima. \"Lumayan, {bu}. Terima kasih.\"",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "dipinjami_uang"
					}, {
						t: "stress",
						to: "subject",
						v: -2
					}]
				}]
			},
			{
				label: "Tolak halus, aturan nggak minjemin uang",
				outcomes: [{
					result: "{name} mengangguk, tersenyum dipaksakan. \"Nggak apa-apa, {bu}, ngerti kok.\"",
					fx: [{
						t: "bond",
						to: "subject",
						v: -5,
						kind: "permintaan_ditolak"
					}, {
						t: "stress",
						to: "subject",
						v: 4
					}]
				}]
			}
		],
		ignore: {
			result: "{name} nggak menunggu jawabanmu dan cari pinjaman online. Beberapa hari kemudian terdengar kesulitan bayar bunga.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 8
			}, {
				t: "bond",
				to: "subject",
				v: -3,
				kind: "pinjaman_tidak_dijawab"
			}]
		}
	},
	{
		id: "penghuni_pinjam_uang_menagih",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "Sore, {bu}. Soal pinjaman Rp500.000 kemarin... gaji saya belum cair. Boleh mundur dua minggu lagi? Saya nggak enak banget, {bu}.",
		choices: [
			{
				label: "Boleh, tapi kasih kabar tiap minggu",
				outcomes: [{
					w: 3,
					result: "Dua minggu kemudian {name} melunasi dan menyisipkan sebungkus oleh-oleh. Beres.",
					fx: [{
						t: "money",
						v: 5e5
					}, {
						t: "bond",
						to: "subject",
						v: 8,
						kind: "melunasi_pinjaman"
					}]
				}, {
					w: 1,
					result: "Dua minggu berlalu, {name} menghilang sebentar lalu mencicil seratus ribu. Sisanya belum jelas.",
					fx: [
						{
							t: "money",
							v: 1e5
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "pinjaman_macet"
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						}
					]
				}]
			},
			{
				label: "Potong dari sewa bulan depan",
				outcomes: [{
					result: "Rapi dan jelas. {name} nggak enak, tapi merasa tenang tanpa utang menggantung.",
					fx: [
						{
							t: "money",
							v: 5e5
						},
						{
							t: "sat",
							to: "subject",
							v: -2
						},
						{
							t: "bond",
							to: "subject",
							v: 2,
							kind: "pinjaman_dipotong_sewa"
						}
					]
				}]
			},
			{
				label: "Ikhlaskan aja, anggap bantuan",
				outcomes: [{
					result: "{name} menunduk lama, lalu bilang, \"Saya nggak akan lupa kebaikan {bu}.\"",
					fx: [{
						t: "bond",
						to: "subject",
						v: 14,
						kind: "utang_diikhlaskan"
					}, {
						t: "sat",
						to: "subject",
						v: 6
					}]
				}]
			}
		],
		ignore: {
			result: "Soal utang itu dilupakan begitu saja. {name} lega, tapi kini sungkan menatap mata {bu}.",
			fx: [{
				t: "bond",
				to: "subject",
				v: -3,
				kind: "pinjaman_terlupakan"
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "penghuni_dispensasi_kiriman_telat",
		cat: "penghuni",
		weight: 7,
		cooldown: 40,
		subject: { tenant: { occupation: ["mahasiswa", "freelancer"] } },
		boost: [{
			world: { hasUnpaid: true },
			mult: 1.5
		}, {
			tenant: { maxReliability: .5 },
			mult: 1.3
		}],
		text: "{bu}, {sorry}, kiriman dari orang tua belum masuk. Biasanya tanggal segini udah ada. Boleh nggak sewa saya mundur beberapa hari? Janji deh langsung bayar.",
		choices: [
			{
				label: "Boleh mundur 5 hari",
				outcomes: [{
					w: 3,
					result: "Kiriman datang di hari ketiga dan {name} langsung bayar. Hatinya lebih tenang.",
					fx: [
						{
							t: "settle",
							to: "subject"
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "dispensasi_sewa"
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						}
					]
				}, {
					w: 1,
					result: "Lima hari lewat, kiriman masih macet. {name} minta tambahan lagi dengan wajah memelas.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 1,
						kind: "dispensasi_sewa"
					}, {
						t: "stress",
						to: "subject",
						v: 4
					}]
				}]
			},
			{
				label: "Boleh, tapi ada denda ringan Rp30.000",
				outcomes: [{
					result: "{name} menerima, agak cemberut. Sewa masuk beberapa hari kemudian lengkap dengan denda.",
					fx: [
						{
							t: "settle",
							to: "subject"
						},
						{
							t: "money",
							v: 3e4
						},
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "bond",
							to: "subject",
							v: -1,
							kind: "dispensasi_berdenda"
						}
					]
				}]
			},
			{
				label: "Nggak bisa, sewa harus tepat waktu",
				outcomes: [{
					result: "{name} pinjam ke teman sana-sini dan akhirnya membayar. Raut mukanya masam seminggu penuh.",
					fx: [
						{
							t: "settle",
							to: "subject"
						},
						{
							t: "sat",
							to: "subject",
							v: -7
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "tidak_dipercaya"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} jadi menghindarimu dan sewa menggantung tanpa kabar. Ketegangan kecil menyelinap ke tiap sapaan.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "dispensasi_tidak_dijawab"
			}]
		}
	},
	{
		id: "penghuni_minta_diskon_sewa",
		cat: "penghuni",
		weight: 4,
		cooldown: 90,
		world: { minDay: 40 },
		subject: { tenant: { minLivedMonths: 4 } },
		boost: [{
			tenant: { trait: "hemat" },
			mult: 1.7
		}, {
			world: { flag: "saingan_diskon" },
			mult: 1.6
		}],
		text: "{bu}, saya udah hampir setahun ngekost di sini, tertib bayar. Boleh nggak minta keringanan harga? Di seberang ada kost baru lebih murah, tapi saya lebih betah di sini.",
		choices: [
			{
				label: "Turunkan Rp100.000 per bulan buat langganan lama",
				outcomes: [{
					result: "{name} sumringah dan janji lama di sini. Kas sedikit menyusut, tapi penghuni awet.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "dikasih_diskon"
						},
						{
							t: "money",
							v: -1e5
						}
					]
				}]
			},
			{
				label: "Kasih bonus: gratis galon sebulan",
				cost: 6e4,
				outcomes: [{
					result: "{name} senang kebagian gratisan dan nggak menawar lagi.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 4
					}, {
						t: "bond",
						to: "subject",
						v: 4,
						kind: "dikasih_bonus"
					}]
				}]
			},
			{
				label: "Tolak, fasilitas di sini lebih lengkap",
				outcomes: [{
					w: 2,
					result: "{name} terdiam, lalu bilang, \"Ya sudah, {bu}.\" Dia tetap tinggal, hanya agak dingin.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}, {
						t: "bond",
						to: "subject",
						v: -3,
						kind: "diskon_ditolak"
					}]
				}, {
					w: 1,
					result: "Seminggu kemudian {name} pamit karena menemukan yang lebih murah.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "tidak_betah"
					}, {
						t: "bond",
						to: "subject",
						v: -5,
						kind: "diskon_ditolak"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} menunggu jawaban sampai sore, lalu mengangkat bahu. Nggak ada obrolan lagi, tapi dia mulai cek harga kost lain.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -5
			}, {
				t: "bond",
				to: "subject",
				v: -2,
				kind: "diskon_diabaikan"
			}]
		}
	},
	{
		id: "penghuni_usaha_kecil_di_kamar",
		cat: "penghuni",
		weight: 4,
		cooldown: 100,
		subject: { tenant: { minLivedMonths: 2 } },
		boost: [{
			tenant: { occupation: ["mahasiswa", "freelancer"] },
			mult: 1.5
		}, {
			tenant: { habit: "masak_di_kamar" },
			mult: 1.5
		}],
		text: "{bu}, saya mau coba jualan kecil-kecilan dari kamar: kue kering sama es kopi susu botolan. Boleh nggak? Nanti packing-nya rapi, kok. Pembeli lewat ojol aja.",
		choices: [
			{
				label: "Boleh, asal rutin bersihkan dapur bersama",
				outcomes: [{
					result: "{name} langsung semangat bikin akun jualan. Aroma kue mulai menyebar ke lorong, bikin penghuni lain ngiler.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 7
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "usaha_dibolehkan"
						},
						{
							t: "chain",
							id: "penghuni_usaha_kecil_berkembang",
							days: 14
						}
					]
				}]
			},
			{
				label: "Boleh, tapi bagi hasil Rp100.000 per bulan",
				outcomes: [{
					result: "{name} setuju meski agak berat. Biar bagaimanapun, ruang tetap dipakai komersial.",
					fx: [
						{
							t: "money",
							v: 1e5
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "bond",
							to: "subject",
							v: 1,
							kind: "usaha_bagi_hasil"
						}
					]
				}]
			},
			{
				label: "Nggak boleh, kost bukan tempat usaha",
				outcomes: [{
					result: "{name} menghela napas dan menyimpan semua bahan di lemari. Semangatnya redup.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "usaha_ditolak"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} jualan diam-diam tanpa izin. Beberapa hari kemudian bau gosong tercium dan ada keluhan dari tetangga.",
			fx: [
				{
					t: "sat",
					to: "neighbors",
					v: -4
				},
				{
					t: "rep",
					v: -1
				},
				{
					t: "bond",
					to: "subject",
					v: -2,
					kind: "usaha_tanpa_izin"
				}
			]
		}
	},
	{
		id: "penghuni_usaha_kecil_berkembang",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}! Pesanan kue saya lagi banyak banget, sampai harus pakai dua oven. Listrik kamar jadi boros, tapi omzet naik. Kamu nggak keberatan kan?",
		choices: [
			{
				label: "Dukung, tambah iuran listrik Rp75.000 saja",
				outcomes: [{
					result: "{name} setuju dan bangga usahanya dihargai. Katanya bakal kasih kue ke seluruh penghuni.",
					fx: [
						{
							t: "money",
							v: 75e3
						},
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "bond",
							to: "subject",
							v: 8,
							kind: "usaha_didukung"
						}
					]
				}]
			},
			{
				label: "Minta berhenti dulu, MCB sering turun",
				outcomes: [{
					result: "{name} sedikit kesal tapi paham. Dia mengurangi produksi dan menjual lewat dapur teman.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "usaha_dibatasi"
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						}
					]
				}]
			},
			{
				label: "Bantu promosi ke kenalan di sekitar kost",
				outcomes: [{
					result: "Pesanan makin deras, dan sebagian pelanggan baru malah tertarik tanya kamar kosong.",
					fx: [
						{
							t: "rep",
							v: 2
						},
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "usaha_dipromosikan"
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						}
					]
				}]
			}
		],
		ignore: {
			result: "Pesanan menumpuk, listrik sempat jeglek dua kali. Tetangga mengeluh dan {name} jadi gelisah.",
			fx: [{
				t: "sat",
				to: "neighbors",
				v: -4
			}, {
				t: "stress",
				to: "subject",
				v: 5
			}]
		}
	},
	{
		id: "penghuni_curhat_rindu_rumah",
		cat: "penghuni",
		weight: 7,
		cooldown: 40,
		subject: { tenant: { maxLivedMonths: 8 } },
		boost: [{
			tenant: { minStress: 55 },
			mult: 1.6
		}, {
			world: { season: ["ramadan", "lebaran"] },
			mult: 1.5
		}],
		text: "{bu}, lagi ada waktu nggak? Saya tiba-tiba kangen rumah banget. Mama nelpon tadi dan saya nahan nangis. Rasanya sepi di kamar sendirian.",
		choices: [
			{
				label: "Ajak makan malam bareng di ruang tamu",
				cost: 6e4,
				outcomes: [{
					result: "{name} makan lahap dan cerita masa kecilnya. Makan malam berubah jadi acara kecil bersama penghuni lain.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -9
						},
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "ditemani_rindu_rumah"
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "makan_bersama"
						}
					]
				}]
			},
			{
				label: "Dengarkan lewat chat saja, kamu sedang sibuk",
				outcomes: [{
					result: "{name} membalas, \"Iya, makasih ya {bu},\" dengan emoji senyum yang terasa datar.",
					fx: [{
						t: "stress",
						to: "subject",
						v: -2
					}, {
						t: "bond",
						to: "subject",
						v: 2,
						kind: "curhat_lewat_chat"
					}]
				}]
			},
			{
				label: "Saranin pulang dulu akhir pekan ini",
				outcomes: [{
					result: "{name} pulang naik bus malam. Dua hari kemudian dia kembali dengan wajah cerah dan oleh-oleh.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -10
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "disarankan_pulang"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} makan sendirian di kamar dan nonton video rumah. Nggak ada yang tahu matanya sembab.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 7
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "penghuni_ulang_tahun_diam_diam",
		cat: "penghuni",
		weight: 6,
		cooldown: 60,
		subject: { tenant: { minLivedMonths: 2 } },
		boost: [{
			tenant: { trait: "pendiam" },
			mult: 1.4
		}],
		text: "{bu}, hari ini ulang tahun {name}... tapi dia nggak ngomong ke siapa-siapa. Saya tahu dari status WA-nya. Kayaknya dia sendirian banget hari ini.",
		from: "system",
		choices: [
			{
				label: "Beli kue kecil dan nyanyi bareng penghuni",
				cost: 85e3,
				outcomes: [{
					result: "{name} kaget, lalu ketawa sambil tutup muka. Lilin ditiup dan malam itu kost riuh oleh nyanyian.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 11
						},
						{
							t: "bond",
							to: "subject",
							v: 12,
							kind: "kejutan_ulang_tahun"
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "pesta_kecil_bareng"
						}
					]
				}]
			},
			{
				label: "Kirim ucapan lewat chat dan sebungkus mie goreng",
				cost: 2e4,
				outcomes: [{
					result: "{name} tersenyum membaca chatmu. Sederhana tapi cukup menghangatkan.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 5,
						kind: "ucapan_ulang_tahun"
					}]
				}]
			},
			{
				label: "Biarkan, mungkin dia memang ingin tenang",
				outcomes: [{
					result: "{name} menghabiskan hari di kamar. Besok dia kelihatan biasa saja, hanya sedikit murung.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "Hari berlalu tanpa ada yang menyapa {name}. Besoknya ia hanya menulis di status, \"Makasih buat yang ingat.\"",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "ulang_tahun_terlupa"
			}]
		}
	},
	{
		id: "penghuni_wisuda_lulus_pamit",
		cat: "penghuni",
		weight: 5,
		cooldown: 90,
		world: { season: [
			"tahun_ajaran",
			"ujian",
			"akhir_tahun"
		] },
		subject: { tenant: {
			occupation: ["mahasiswa"],
			minLivedMonths: 10
		} },
		text: "{bu}, alhamdulillah saya udah dinyatakan lulus! Wisuda bulan depan. Saya belum tahu mau lanjut kerja di mana, tapi saya mau pamit baik-baik sama {bu}.",
		choices: [
			{
				label: "Selamat, bikin syukuran kecil di kost",
				cost: 15e4,
				outcomes: [{
					result: "Tumpeng mini, es buah, dan foto bareng seisi kost. {name} menitikkan air mata sebelum pamit.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "lulus"
						},
						{
							t: "bond",
							to: "subject",
							v: 14,
							kind: "dirayakan_lulus"
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "syukuran_kelulusan"
						},
						{
							t: "rep",
							v: 2
						}
					]
				}]
			},
			{
				label: "Ucapkan selamat, minta bantu cari penghuni pengganti",
				outcomes: [{
					result: "{name} mengangguk antusias, janji nawarin kamar ke adik tingkat. Pamitnya tenang dan lancar.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "lulus"
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "kelulusan_dicatat"
						}
					]
				}]
			},
			{
				label: "Ajak tinggal sampai dapat kerja, sewa dikurangi",
				outcomes: [{
					result: "{name} kaget dan senang. Dia setuju menetap sementara sambil melamar kerja, dan beban hatinya mereda.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "money",
							v: -15e4
						},
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "ditahan_dengan_kebaikan"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} menunggu respons, akhirnya pamit lewat chat singkat tanpa ada acara apa-apa.",
			fx: [{
				t: "leave",
				to: "subject",
				reason: "lulus"
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "kelulusan_terabaikan"
			}]
		}
	},
	{
		id: "penghuni_skripsi_stres_sidang",
		cat: "penghuni",
		weight: 6,
		cooldown: 80,
		subject: { tenant: {
			occupation: ["mahasiswa"],
			minStress: 40
		} },
		boost: [{
			world: { season: "ujian" },
			mult: 2
		}, {
			tenant: { trait: "nokturnal" },
			mult: 1.3
		}],
		text: "{bu}, besok saya sidang skripsi. Udah tiga hari nggak tidur nyenyak, dosen penguji katanya killer. Saya takut banget... Boleh minta doa, {bu}?",
		choices: [
			{
				label: "Doa bareng, kasih semangat, siapkan sarapan pagi",
				cost: 3e4,
				outcomes: [{
					result: "{name} berangkat sidang dengan perut kenyang dan hati lebih ringan. Sorenya dia kirim foto toga mini sambil jejingkrakan.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -9
						},
						{
							t: "bond",
							to: "subject",
							v: 10,
							kind: "didoakan_sidang"
						},
						{
							t: "chain",
							id: "penghuni_skripsi_hasil_sidang",
							days: 2
						}
					]
				}]
			},
			{
				label: "Bilang, \"Santai aja, pasti lulus kok.\"",
				outcomes: [{
					result: "{name} tertawa canggung. Santai bagi {bu}, nggak sesantai buat dia.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -2
						},
						{
							t: "bond",
							to: "subject",
							v: 2,
							kind: "disemangati_sekadarnya"
						},
						{
							t: "chain",
							id: "penghuni_skripsi_hasil_sidang",
							days: 2
						}
					]
				}]
			},
			{
				label: "Minta penghuni lain jangan berisik malam ini",
				outcomes: [{
					result: "Kost hening, {name} bisa tidur cukup. Cuma ada penghuni lain yang menggerutu soal aturan dadakan.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "sat",
							to: "neighbors",
							v: -3
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "dijaga_jam_tenang"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} begadang sampai subuh sambil makan mi gelas. Pagi-pagi dia berangkat dengan mata merah.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 8
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "penghuni_skripsi_hasil_sidang",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}, hasil sidang keluar... saya lulus dengan revisi! Revisinya banyak sih, tapi lega banget. Mohon doa lagi ya buat tahap terakhirnya.",
		choices: [{
			label: "Traktir makan malam sebagai tanda syukur",
			cost: 12e4,
			outcomes: [{
				result: "Satu meja penuh nasi uduk dan ayam goreng. {name} dikelilingi tawa dan ucapan selamat.",
				fx: [
					{
						t: "sat",
						to: "subject",
						v: 9
					},
					{
						t: "stress",
						to: "subject",
						v: -9
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "merayakan_sidang"
					},
					{
						t: "bond",
						to: "subject",
						v: 8,
						kind: "dirayakan_sidang"
					}
				]
			}]
		}, {
			label: "Ucapkan selamat singkat, kamu sedang sibuk",
			outcomes: [{
				result: "{name} tersenyum sopan. Nggak ada pesta, tapi dia tetap berbunga-bunga.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}, {
					t: "stress",
					to: "subject",
					v: -5
				}]
			}]
		}],
		ignore: {
			result: "Pesan {name} nggak sempat terbalas. Dia tetap lulus, tapi merayakan sendirian dengan nasi bungkus.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -2
			}, {
				t: "bond",
				to: "subject",
				v: -2,
				kind: "kabar_baik_terabaikan"
			}]
		}
	},
	{
		id: "penghuni_diterima_kerja_pindah_kota",
		cat: "penghuni",
		weight: 4,
		cooldown: 90,
		subject: { tenant: {
			occupation: [
				"freelancer",
				"ojol",
				"guru_honorer",
				"mahasiswa"
			],
			minLivedMonths: 4
		} },
		text: "{bu}, kabar bagus! Saya diterima kerja di perusahaan di luar kota, gaji tetap. Tapi harus mulai bulan depan. Saya senang tapi berat ninggalin kost ini...",
		choices: [
			{
				label: "Beri selamat, lepas dengan baik, kembalikan deposit",
				cost: 3e5,
				outcomes: [{
					result: "{name} memeluk erat dan janji main ke kost kalau pulang. Reputasi baikmu ikut menyebar.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "pindah_kerja"
						},
						{
							t: "bond",
							to: "subject",
							v: 12,
							kind: "dilepas_dengan_baik"
						},
						{
							t: "rep",
							v: 2
						}
					]
				}]
			},
			{
				label: "Beri selamat, tapi deposit hangus karena mendadak",
				outcomes: [{
					result: "{name} menerimanya tanpa debat, namun wajahnya kecewa. Kost kembali kosong satu kamar.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "pindah_kerja"
						},
						{
							t: "money",
							v: 3e5
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "deposit_hangus"
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			},
			{
				label: "Tawarkan kamar dipertahankan, bayar setengah sewa",
				outcomes: [{
					result: "{name} tersentuh tapi menolak halus. Pamit tetap jalan, tapi ia mengenang kebaikanmu.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "pindah_kerja"
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "ditawari_pertahankan_kamar"
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} mengurus kepindahan sendiri dan pergi diam-diam di akhir bulan. Cuma meninggalkan kunci di meja.",
			fx: [{
				t: "leave",
				to: "subject",
				reason: "pindah_kerja"
			}, {
				t: "bond",
				to: "subject",
				v: -3,
				kind: "pamit_tanpa_sambutan"
			}]
		}
	},
	{
		id: "penghuni_dipecat_dari_pabrik",
		cat: "penghuni",
		weight: 3,
		cooldown: 120,
		subject: { tenant: {
			occupation: ["karyawan", "pekerja_pabrik"],
			minLivedMonths: 2
		} },
		boost: [{
			tenant: { minStress: 60 },
			mult: 1.5
		}],
		text: "{bu}, saya... baru dipecat. Perusahaan efisiensi, saya kena. Pesangon cuma sebulan. Saya nggak tahu bisa bayar sewa sampai kapan. Maaf banget, {bu}.",
		choices: [
			{
				label: "Kasih keringanan: sewa setengah selama dua bulan",
				outcomes: [{
					result: "{name} menunduk lama, lalu bilang, \"Saya janji cari kerja secepatnya, {bu}.\" Dia mulai sebar lamaran tiap hari.",
					fx: [
						{
							t: "money",
							v: -4e5
						},
						{
							t: "sat",
							to: "subject",
							v: 7
						},
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: 13,
							kind: "dibantu_saat_dipecat"
						}
					]
				}]
			},
			{
				label: "Beri waktu sebulan, setelah itu bayar penuh",
				outcomes: [{
					w: 2,
					result: "{name} berhasil dapat kerja baru di akhir bulan dan melunasi semuanya. Hormatnya padamu bertambah.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 7,
						kind: "diberi_waktu"
					}, {
						t: "stress",
						to: "subject",
						v: -3
					}]
				}, {
					w: 1,
					result: "Sebulan lewat dan {name} belum dapat kerja. Dia menunggak, makin tertekan.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: 8
						},
						{
							t: "tenantCash",
							to: "subject",
							v: -3e5
						},
						{
							t: "sat",
							to: "subject",
							v: -4
						}
					]
				}]
			},
			{
				label: "Bilang harus pindah kalau tidak bisa bayar",
				outcomes: [{
					result: "{name} mengangguk pasrah dan mulai mengemas barang dengan mata berkaca-kaca.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "pulang_kampung"
						},
						{
							t: "bond",
							to: "subject",
							v: -7,
							kind: "diusir_halus"
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} diam-diam menjual barang-barangnya demi menyambung hidup. Dia nggak berani bicara lagi.",
			fx: [
				{
					t: "stress",
					to: "subject",
					v: 10
				},
				{
					t: "sat",
					to: "subject",
					v: -7
				},
				{
					t: "bond",
					to: "subject",
					v: -4,
					kind: "kesulitan_dibiarkan"
				}
			]
		}
	},
	{
		id: "penghuni_ingin_menikah_pamit",
		cat: "penghuni",
		weight: 3,
		cooldown: 120,
		subject: { tenant: {
			occupation: [
				"karyawan",
				"guru_honorer",
				"perawat",
				"pekerja_pabrik"
			],
			minAge: 24,
			minLivedMonths: 6
		} },
		text: "{bu}, saya mau menikah bulan depan! Calon udah ketemu keluarga, tinggal akad. Saya mau pamit, tapi juga mau ngundang {bu} ke acaranya, kalau berkenan.",
		choices: [
			{
				label: "Datang ke akad, bawa amplop dan doa",
				cost: 2e5,
				outcomes: [{
					result: "Kamu duduk di barisan keluarga. {name} terharu sampai matanya basah. Kamu pulang dengan oleh-oleh besek.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "menikah"
						},
						{
							t: "bond",
							to: "subject",
							v: 14,
							kind: "hadir_di_pernikahan"
						},
						{
							t: "rep",
							v: 2
						}
					]
				}]
			},
			{
				label: "Titip amplop lewat penghuni lain, kamu berhalangan",
				cost: 1e5,
				outcomes: [{
					result: "{name} tetap bersyukur, meski ada sedikit kecewa kamu nggak hadir. Dia pamit dengan senyum.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "menikah"
					}, {
						t: "bond",
						to: "subject",
						v: 4,
						kind: "titip_amplop"
					}]
				}]
			},
			{
				label: "Ucapkan selamat, urus kepindahan sesuai aturan",
				outcomes: [{
					result: "Proses kepindahan lancar. {name} sedikit lesu karena respons yang formal, tapi paham.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "menikah"
					}, {
						t: "bond",
						to: "subject",
						v: -1,
						kind: "pamit_formal"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} menunggu balasan beberapa hari. Akhirnya dia berkemas dan pamit seadanya.",
			fx: [{
				t: "leave",
				to: "subject",
				reason: "menikah"
			}, {
				t: "bond",
				to: "subject",
				v: -5,
				kind: "kabar_bahagia_terabaikan"
			}]
		}
	},
	{
		id: "penghuni_ketahuan_bohong_soal_kerja",
		cat: "penghuni",
		weight: 4,
		cooldown: 90,
		subject: { tenant: {
			maxReliability: .6,
			minLivedMonths: 2
		} },
		text: "{bu}, jujur ya, saya bohong waktu bilang masih kerja di toko. Sebenarnya sudah dua bulan nganggur, takut diusir kalau telat bayar. Maaf banget, {bu}...",
		choices: [
			{
				label: "Hargai kejujuran, bantu cari info lowongan",
				outcomes: [{
					result: "{name} lega bukan kepalang. Besoknya dia membawa map lamaran ke banyak tempat dengan semangat baru.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 12,
							kind: "kejujuran_dihargai"
						},
						{
							t: "stress",
							to: "subject",
							v: -8
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						}
					]
				}]
			},
			{
				label: "Marah, dan minta jaminan KTP asli",
				outcomes: [{
					result: "{name} menyerahkan KTP sambil menunduk. Suasana kost kaku beberapa hari.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: -8,
							kind: "dimarahi_karena_bohong"
						},
						{
							t: "stress",
							to: "subject",
							v: 6
						},
						{
							t: "sat",
							to: "subject",
							v: -6
						}
					]
				}]
			},
			{
				label: "Pura-pura nggak ada masalah, tetap pantau pembayaran",
				outcomes: [{
					w: 2,
					result: "{name} sedikit bingung tapi lega. Dua minggu kemudian dia dapat kerja serabutan dan sewa kembali lancar.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "kebohongan_dimaafkan"
					}, {
						t: "stress",
						to: "subject",
						v: -3
					}]
				}, {
					w: 1,
					result: "Seminggu lewat, {name} kembali telat bayar dan makin ketakutan setiap ketemu kamu.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 7
					}, {
						t: "bond",
						to: "subject",
						v: -2,
						kind: "kebohongan_dibiarkan"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} menunggu balasan sampai malam. Pesannya dibaca, tapi nggak dibalas, dan dia makin cemas.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 7
			}, {
				t: "bond",
				to: "subject",
				v: -3,
				kind: "pengakuan_diabaikan"
			}]
		}
	},
	{
		id: "penghuni_minta_ganti_kamar",
		cat: "penghuni",
		weight: 5,
		cooldown: 60,
		world: { minVacant: 1 },
		subject: { tenant: { minLivedMonths: 2 } },
		boost: [{
			world: { roomCondBelow: 50 },
			mult: 1.6
		}, {
			tenant: { maxSat: 40 },
			mult: 1.6
		}],
		text: "{bu}, boleh pindah kamar nggak? {room} panas banget kalau siang, dan jendelanya langsung menghadap tembok. Ada kamar kosong yang lebih adem, kan?",
		choices: [
			{
				label: "Boleh pindah, bantu angkat barang",
				outcomes: [{
					result: "{name} pindah dan langsung betah. Kamar lamanya perlu dibersihkan dulu sebelum disewakan lagi.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "dipindahkan_kamar"
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: -10
						}
					]
				}]
			},
			{
				label: "Boleh, tapi ada biaya pindah Rp100.000",
				outcomes: [{
					result: "{name} membayar dengan berat hati. Kamar baru lumayan, tapi ia agak menggerutu.",
					fx: [
						{
							t: "money",
							v: 1e5
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "bond",
							to: "subject",
							v: -1,
							kind: "pindah_kamar_berbayar"
						}
					]
				}]
			},
			{
				label: "Tetap di kamar lama, pasang kipas tambahan",
				cost: 12e4,
				outcomes: [{
					result: "Kipas baru bikin kamar lebih nyaman. {name} menerima, meski masih mengincar kamar lain.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}, {
						t: "room",
						to: "subject",
						field: "condition",
						v: 4
					}]
				}]
			}
		],
		ignore: {
			result: "{name} merasa permintaannya dianggap angin lalu dan mulai membuka-buka iklan kost lain.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -7
			}, {
				t: "bond",
				to: "subject",
				v: -4,
				kind: "permintaan_diabaikan"
			}]
		}
	},
	{
		id: "penghuni_mau_pindah_tidak_betah",
		cat: "penghuni",
		weight: 5,
		cooldown: 70,
		subject: { tenant: {
			maxSat: 45,
			minLivedMonths: 3
		} },
		boost: [{
			tenant: { maxSat: 25 },
			mult: 2
		}],
		text: "{bu}, jujur ya, saya mulai nggak betah di sini. Banyak hal kecil numpuk, tapi saya sungkan ngomong. Kayaknya saya mau cari kost lain bulan depan.",
		choices: [
			{
				label: "Ajak ngobrol terbuka, tanya apa yang bikin nggak betah",
				outcomes: [{
					w: 3,
					result: "Setelah ngobrol panjang, ternyata masalahnya beberapa hal sepele yang bisa dibenahi. {name} mengurungkan niatnya.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 10
						},
						{
							t: "bond",
							to: "subject",
							v: 9,
							kind: "didengarkan_keluhan"
						},
						{
							t: "stress",
							to: "subject",
							v: -5
						}
					]
				}, {
					w: 1,
					result: "Obrolan jujur memang membantu, tapi {name} tetap merasa sudah saatnya pindah.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "tidak_betah"
					}, {
						t: "bond",
						to: "subject",
						v: 5,
						kind: "didengarkan_keluhan"
					}]
				}]
			},
			{
				label: "Tawarkan diskon sewa 10% tiga bulan",
				outcomes: [{
					result: "{name} menimbang lalu menerima. Dia lanjut tinggal, tapi ketidakpuasannya belum benar-benar hilang.",
					fx: [
						{
							t: "money",
							v: -24e4
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "bond",
							to: "subject",
							v: 2,
							kind: "dibujuk_diskon"
						}
					]
				}]
			},
			{
				label: "Silakan kalau mau pindah, kamu nggak keberatan",
				outcomes: [{
					result: "{name} sedikit terkejut, lalu mengangguk dan mulai berkemas.",
					fx: [
						{
							t: "leave",
							to: "subject",
							reason: "tidak_betah"
						},
						{
							t: "bond",
							to: "subject",
							v: -5,
							kind: "dilepas_begitu_saja"
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} merasa nggak ada yang peduli. Bulan depan dia pergi tanpa pamit panjang.",
			fx: [{
				t: "leave",
				to: "subject",
				reason: "tidak_betah"
			}, {
				t: "bond",
				to: "subject",
				v: -6,
				kind: "keluhan_diabaikan"
			}]
		}
	},
	{
		id: "penghuni_ortu_sakit_pulang_kampung",
		cat: "penghuni",
		weight: 3,
		cooldown: 120,
		expire: 1,
		subject: { tenant: { minLivedMonths: 2 } },
		text: "{bu}, bapak saya masuk rumah sakit di kampung, kata kakak parah. Saya harus pulang malam ini juga. Kamar saya nanti gimana, {bu}? Saya bingung...",
		choices: [
			{
				label: "Pulang dulu, kamar dijaga tanpa biaya seminggu",
				outcomes: [{
					result: "{name} menangis lega dan berangkat naik travel malam itu. Kamu menyimpan kuncinya baik-baik.",
					fx: [
						{
							t: "money",
							v: -2e5
						},
						{
							t: "stress",
							to: "subject",
							v: -4
						},
						{
							t: "bond",
							to: "subject",
							v: 14,
							kind: "dibantu_saat_ortu_sakit"
						}
					]
				}]
			},
			{
				label: "Pinjami ongkos pulang Rp400.000",
				cost: 4e5,
				outcomes: [{
					result: "{name} berangkat dengan wajah cemas tapi bersyukur. Kabar bapaknya membaik beberapa hari kemudian.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 11,
							kind: "dipinjami_ongkos_pulang"
						},
						{
							t: "stress",
							to: "subject",
							v: -3
						},
						{
							t: "tenantCash",
							to: "subject",
							v: 3e5
						}
					]
				}]
			},
			{
				label: "Pulang boleh, tapi sewa jalan terus seperti biasa",
				outcomes: [{
					result: "{name} mengiyakan dengan suara lirih. Hatinya makin berat memikirkan biaya.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "sewa_jalan_saat_ortu_sakit"
						},
						{
							t: "money",
							v: 1e5
						}
					]
				}]
			},
			{
				label: "Sarankan ia berhenti ngekost, pulang untuk waktu lama",
				outcomes: [{
					result: "{name} menerimanya sambil menangis. Ia mengemas barang malam itu juga.",
					fx: [{
						t: "leave",
						to: "subject",
						reason: "pulang_kampung"
					}, {
						t: "bond",
						to: "subject",
						v: -2,
						kind: "dibiarkan_pergi"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} menunggu jawabanmu sambil cemas, lalu pergi naik ojol tanpa kejelasan. Kamar ditinggal berantakan.",
			fx: [
				{
					t: "stress",
					to: "subject",
					v: 8
				},
				{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -10
				},
				{
					t: "bond",
					to: "subject",
					v: -5,
					kind: "darurat_diabaikan"
				}
			]
		}
	}
]);
// src/data/events/penghuni_b.ts
/**
* Hubungan antar penghuni dan kebiasaan bersama: gesekan kecil, konflik, gosip,
* tapi juga momen akrab. Ibu/Bapak Kost bisa jadi penengah, memihak, atau cuek.
*/
var penghuni_b_default = defineEvents([
	{
		id: "hubungan_kulkas_makanan_hilang",
		cat: "penghuni",
		weight: 8,
		cooldown: 35,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true
		},
		boost: [{
			tenant: { trait: "pemarah" },
			mult: 1.4
		}],
		text: "{bu}, ayam geprek saya di kulkas bersama raib padahal udah saya tulisin nama. Saya curiga {other}, soalnya kemarin dia mondar-mandir di dapur. Gimana ini, {bu}?",
		choices: [
			{
				label: "Kumpulkan keduanya, bicara baik-baik dan tengahi",
				outcomes: [{
					w: 3,
					result: "{other} ternyata salah ambil wadah yang mirip. Dia minta maaf dan traktir {name} nasi goreng. Selesai.",
					fx: [
						{
							t: "rift",
							v: 8
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "ditegur_dengan_adil"
						}
					]
				}, {
					w: 1,
					result: "{other} ngotot nggak tahu apa-apa dan tersinggung dituduh. Suasana jadi dingin walau sudah ditengahi.",
					fx: [
						{
							t: "rift",
							v: -6
						},
						{
							t: "sat",
							to: "other",
							v: -4
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						}
					]
				}]
			},
			{
				label: "Pasang lemari kecil bergembok di dapur, Rp180.000",
				cost: 18e4,
				outcomes: [{
					result: "Setiap penghuni dapat laci sendiri. Nggak ada yang disalahkan, dan masalah makanan hilang berhenti.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 3
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "solusi_kulkas"
						}
					]
				}]
			},
			{
				label: "Bela {name}, tegur {other} di depan umum",
				outcomes: [{
					result: "{other} merah padam dan berjanji nggak ngulang. {name} puas, tapi penghuni lain berbisik soal sikapmu.",
					fx: [
						{
							t: "rift",
							v: -10
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "sat",
							to: "other",
							v: -8
						},
						{
							t: "bond",
							to: "other",
							v: -8,
							kind: "dipermalukan_di_depan_umum"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} diam, tapi makanannya terus hilang. Dia mulai menyindir {other} lewat status WA.",
			fx: [
				{
					t: "rift",
					v: -8
				},
				{
					t: "stress",
					to: "subject",
					v: 4
				},
				{
					t: "sat",
					to: "subject",
					v: -4
				}
			]
		}
	},
	{
		id: "hubungan_utang_antar_penghuni",
		cat: "penghuni",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 2 },
		subject: {
			tenant: { maxCash: 4e5 },
			other: true
		},
		text: "{bu}, {sorry}, bukannya mau ngadu... {other} minjem Rp300.000 dari saya sebulan lalu, janjinya seminggu. Sekarang dia pura-pura nggak lihat tiap papasan. Saya jadi nggak enak.",
		choices: [
			{
				label: "Bantu tagihkan, secara halus ke {other}",
				outcomes: [{
					result: "{other} kaget dan buru-buru mengganti sebagian. Dia nggak suka ditagih lewat orang lain, tapi mengaku salah.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: 15e4
						},
						{
							t: "rift",
							v: 2
						},
						{
							t: "sat",
							to: "other",
							v: -3
						},
						{
							t: "chain",
							id: "hubungan_utang_ditagih_lagi",
							days: 7
						}
					]
				}]
			},
			{
				label: "Talangi dulu Rp300.000 dari kas, tagih {other} nanti",
				cost: 3e5,
				outcomes: [{
					result: "{name} lega, utang langsung beres. Soal {other}, urusannya kini langsung ke kamu.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: 3e5
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "utangnya_ditalangi"
						},
						{
							t: "rift",
							v: 6
						}
					]
				}]
			},
			{
				label: "Bilang, \"Urusan utang jangan bawa-bawa kost.\"",
				outcomes: [{
					result: "{name} terdiam kecewa. Hubungan dengan {other} makin kaku, dan dia merasa nggak ada yang membela.",
					fx: [
						{
							t: "rift",
							v: -8
						},
						{
							t: "bond",
							to: "subject",
							v: -5,
							kind: "utang_tidak_dibantu"
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						}
					]
				}]
			}
		],
		ignore: {
			result: "Soal utang itu menggantung, dan {name} makin menghindari {other}. Dapur bersama terasa tegang.",
			fx: [{
				t: "rift",
				v: -7
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "hubungan_utang_ditagih_lagi",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}, soal utang tadi... {other} bayar seratus lima puluh ribu aja, sisanya kasih alasan terus. Saya capek ngebahas, {bu}. Tolong bantu.",
		choices: [
			{
				label: "Panggil {other} dan minta kesepakatan cicilan tertulis",
				outcomes: [{
					result: "{other} setuju mencicil Rp50.000 per minggu. Catatan ditempel di papan pengumuman.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: 15e4
						},
						{
							t: "rift",
							v: 6
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "cicilan_disepakati"
						}
					]
				}]
			},
			{
				label: "Bilang ke {name} untuk ikhlaskan saja sisanya",
				outcomes: [{
					result: "{name} menghela napas dan bilang \"Ya udah deh.\" Utang selesai di atas kertas, tapi hatinya masih mengganjal.",
					fx: [
						{
							t: "rift",
							v: -3
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "disuruh_ikhlas"
						}
					]
				}]
			},
			{
				label: "Potong dari deposit {other} lalu serahkan ke {name}",
				outcomes: [{
					result: "{name} menerima uangnya dengan lega, sedangkan {other} kecewa karena depositnya dipotong tanpa tanya.",
					fx: [
						{
							t: "tenantCash",
							to: "subject",
							v: 15e4
						},
						{
							t: "sat",
							to: "other",
							v: -8
						},
						{
							t: "bond",
							to: "other",
							v: -7,
							kind: "deposit_dipotong"
						},
						{
							t: "rift",
							v: -5
						}
					]
				}]
			}
		],
		ignore: {
			result: "Nggak ada tindak lanjut. {name} berhenti menyapa {other}, dan lorong kost terasa makin sepi.",
			fx: [{
				t: "rift",
				v: -9
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "hubungan_tuduhan_uang_hilang",
		cat: "penghuni",
		weight: 4,
		cooldown: 90,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			neighbor: true
		},
		boost: [{
			world: { maxRep: 50 },
			mult: 1.3
		}],
		text: "{bu}, uang saya Rp400.000 di laci hilang! Cuma {other} sebelah kamar yang tahu kamar saya nggak dikunci kemarin. Saya mau lapor polisi, {bu}!",
		choices: [
			{
				label: "Periksa dulu bareng-bareng, tanpa menuduh siapa pun",
				outcomes: [{
					w: 2,
					result: "Uangnya ketemu terselip di buku catatan {name}. Malu berat, dia minta maaf ke {other} dengan membawa kue.",
					fx: [
						{
							t: "rift",
							v: 4
						},
						{
							t: "stress",
							to: "subject",
							v: -4
						},
						{
							t: "bond",
							to: "other",
							v: 5,
							kind: "tuduhan_dibersihkan"
						}
					]
				}, {
					w: 1,
					result: "Nggak ketemu apa-apa. {name} tetap curiga dan suasana kost jadi nggak nyaman.",
					fx: [
						{
							t: "rift",
							v: -6
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "stress",
							to: "other",
							v: 4
						},
						{
							t: "chain",
							id: "hubungan_tuduhan_uang_terungkap",
							days: 4
						}
					]
				}]
			},
			{
				label: "Pasang CCTV kecil di lorong, Rp350.000",
				cost: 35e4,
				outcomes: [{
					result: "CCTV memberi rasa aman, tapi sebagian penghuni merasa diawasi dan mulai berbisik.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "sat",
							to: "all",
							v: -2
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Percaya {name}, minta {other} mengembalikan",
				outcomes: [{
					result: "{other} tersinggung berat dan menolak mentah-mentah. Pertengkaran pecah di depan kamar.",
					fx: [
						{
							t: "rift",
							v: -16
						},
						{
							t: "sat",
							to: "other",
							v: -10
						},
						{
							t: "bond",
							to: "other",
							v: -10,
							kind: "dituduh_maling"
						},
						{
							t: "chain",
							id: "hubungan_tuduhan_uang_terungkap",
							days: 3
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} sebarkan kecurigaannya lewat grup, dan nama {other} jadi bahan omongan satu kost.",
			fx: [
				{
					t: "rift",
					v: -12
				},
				{
					t: "sat",
					to: "other",
					v: -8
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "hubungan_tuduhan_uang_terungkap",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}, soal uang yang hilang... kemarin saya nemu uangnya di saku celana lama. Maaf banget saya udah nuduh {other}. Gimana cara minta maaf yang bener?",
		choices: [
			{
				label: "Temani {name} minta maaf langsung ke {other}",
				outcomes: [{
					result: "{other} tadinya masih merengut, lalu luluh setelah {name} menunduk dalam-dalam. Mereka akhirnya salaman.",
					fx: [
						{
							t: "rift",
							v: 12
						},
						{
							t: "bond",
							to: "other",
							v: 5,
							kind: "dimintai_maaf"
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "didampingi_minta_maaf"
						}
					]
				}]
			},
			{
				label: "Umumkan di grup kost agar nama baik {other} pulih",
				outcomes: [{
					result: "Nama {other} bersih, tapi {name} malu setengah mati karena diumumkan terang-terangan.",
					fx: [
						{
							t: "rift",
							v: 5
						},
						{
							t: "sat",
							to: "other",
							v: 5
						},
						{
							t: "sat",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: -4,
							kind: "dipermalukan_di_grup"
						}
					]
				}]
			},
			{
				label: "Biarkan mereka selesaikan sendiri",
				outcomes: [{
					result: "Mereka saling cuek beberapa minggu. Nggak ada yang mau mulai duluan.",
					fx: [{
						t: "rift",
						v: -2
					}, {
						t: "stress",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Permintaan maaf itu nggak pernah sampai. Hubungan {name} dan {other} membeku.",
			fx: [{
				t: "rift",
				v: -8
			}, {
				t: "sat",
				to: "other",
				v: -4
			}]
		}
	},
	{
		id: "hubungan_rebutan_kamar_mandi_pagi",
		cat: "penghuni",
		weight: 9,
		cooldown: 30,
		world: {
			minTenants: 3,
			minSharedBathroom: 2
		},
		subject: {
			tenant: true,
			neighbor: true,
			room: { bathroom: "luar" },
			otherRoom: { bathroom: "luar" }
		},
		text: "{bu}, saya hampir telat kerja gara-gara {other} mandi hampir setengah jam! Gedor pintu nggak digubris. Besok kayak begini lagi, saya bisa kena omel bos.",
		choices: [
			{
				label: "Bikin jadwal mandi pagi yang ditempel di pintu",
				outcomes: [{
					result: "Jadwal tertempel dan semua kebagian waktu. Awalnya banyak protes, tapi seminggu kemudian orang-orang terbiasa.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "jadwal_adil"
						}
					]
				}]
			},
			{
				label: "Beli pemanas air dan rak, Rp300.000",
				cost: 3e5,
				outcomes: [{
					result: "Rak dan lampu baru membuat kamar mandi lebih tertib, dan mandi jadi lebih cepat dari sebelumnya.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "rift",
							v: 3
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 3
						}
					]
				}]
			},
			{
				label: "Tegur {other} langsung supaya lebih cepat",
				outcomes: [{
					result: "{other} cemberut dan bilang nggak tahu ada yang antre. Mulai besok dia mandi tengah malam.",
					fx: [
						{
							t: "rift",
							v: -5
						},
						{
							t: "sat",
							to: "other",
							v: -4
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} dan {other} sempat adu mulut di depan pintu kamar mandi sebelum subuh.",
			fx: [
				{
					t: "rift",
					v: -8
				},
				{
					t: "stress",
					to: "subject",
					v: 4
				},
				{
					t: "stress",
					to: "other",
					v: 4
				}
			]
		}
	},
	{
		id: "hubungan_rebutan_colokan_charger",
		cat: "penghuni",
		weight: 7,
		cooldown: 30,
		world: { minTenants: 3 },
		subject: {
			tenant: { occupation: [
				"mahasiswa",
				"freelancer",
				"ojol"
			] },
			other: true
		},
		text: "{bu}, colokan di ruang tengah satu-satunya, dan {other} selalu pakai buat ngecas laptop berjam-jam. HP saya tinggal tiga persen dan saya lagi nunggu order!",
		choices: [
			{
				label: "Beli stop kontak panjang buat ruang tengah",
				cost: 85e3,
				outcomes: [{
					result: "Stop kontak panjang bikin semua kebagian. {name} berterima kasih, {other} juga lega.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "rift",
						v: 5
					}]
				}]
			},
			{
				label: "Atur giliran pemakaian, maksimal satu jam",
				outcomes: [{
					result: "Aturan baru bikin tertib, walau {other} menggerutu karena merasa dibatasi.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 3
						},
						{
							t: "sat",
							to: "other",
							v: -3
						},
						{
							t: "rift",
							v: 2
						}
					]
				}]
			},
			{
				label: "Bilang, \"Saling ngertiin aja, jangan dipermasalahkan.\"",
				outcomes: [{
					result: "{name} mendengus. Besoknya dia cabut kabel {other} saat nggak ada yang lihat.",
					fx: [
						{
							t: "rift",
							v: -7
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "sat",
							to: "other",
							v: -3
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} akhirnya ngecas di warung seberang, sambil gerutu soal {other} dan kostan yang kurang colokan.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -4
			}, {
				t: "rift",
				v: -4
			}]
		}
	},
	{
		id: "hubungan_sandal_hilang_tertukar",
		cat: "penghuni",
		weight: 7,
		cooldown: 35,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, sandal jepit saya yang warna biru ilang dari depan kamar! Ternyata dipakai {other}, katanya ketuker. Tapi ini udah tiga kali lho, {bu}...",
		choices: [
			{
				label: "Beli rak sepatu dan label nama, Rp120.000",
				cost: 12e4,
				outcomes: [{
					result: "Rak ditempel nama masing-masing. Sandal berhenti tertukar dan lorong jadi lebih rapi.",
					fx: [
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 8
						},
						{
							t: "sat",
							to: "all",
							v: 2
						},
						{
							t: "rift",
							v: 4
						}
					]
				}]
			},
			{
				label: "Suruh {other} ganti sandalnya",
				outcomes: [{
					result: "{other} ganti dengan sandal baru yang murah. {name} nggak puas, tapi urusan selesai.",
					fx: [
						{
							t: "tenantCash",
							to: "other",
							v: -35e3
						},
						{
							t: "sat",
							to: "other",
							v: -3
						},
						{
							t: "rift",
							v: -2
						}
					]
				}]
			},
			{
				label: "Ketawain aja, anggap lelucon kost",
				outcomes: [{
					result: "Ledekan soal sandal jadi lelucon harian. {other} awalnya malu, tapi akhirnya ikut tertawa.",
					fx: [
						{
							t: "rift",
							v: 3
						},
						{
							t: "sat",
							to: "all",
							v: 2
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "lelucon_kost"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} terpaksa keluar kamar nyeker tiap pagi dan melemparkan sindiran ke {other}. Tidak ada yang berubah.",
			fx: [{
				t: "rift",
				v: -5
			}, {
				t: "sat",
				to: "subject",
				v: -3
			}]
		}
	},
	{
		id: "hubungan_rebutan_mesin_cuci_jemuran",
		cat: "penghuni",
		weight: 7,
		cooldown: 35,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true
		},
		boost: [{
			world: { season: "hujan" },
			mult: 1.8
		}],
		text: "{bu}, jemuran di atap penuh sama baju {other} dari tiga hari lalu dan belum diangkat. Hujan lagi, baju saya nggak bisa dijemur sama sekali. Mesin cuci juga dipakai terus!",
		choices: [
			{
				label: "Atur jadwal mesin cuci dan jemuran per kamar",
				outcomes: [{
					result: "Jadwal disepakati bersama. Awalnya ribut kecil, lalu semuanya tenang dan jemuran jadi tertata.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 5
						},
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 5
						}
					]
				}]
			},
			{
				label: "Beli tali jemuran dan tenda atap, Rp400.000",
				cost: 4e5,
				outcomes: [{
					result: "Atap jemuran baru bikin baju kering walau hujan. Semua orang senang dan kost jadi lebih bersih.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 5
						},
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 4
						},
						{
							t: "rift",
							v: 4
						}
					]
				}]
			},
			{
				label: "Singkirkan jemuran {other}, taruh di keranjang di depan kamarnya",
				outcomes: [{
					result: "{other} kaget baju basahnya dipindah sembarangan. Dia marah dan menuntut ganti rugi.",
					fx: [
						{
							t: "rift",
							v: -9
						},
						{
							t: "sat",
							to: "other",
							v: -7
						},
						{
							t: "bond",
							to: "other",
							v: -6,
							kind: "jemuran_disingkirkan"
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} cuci ulang bajunya yang bau apek, dan makin kesal ke {other}.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "hubungan_galon_patungan",
		cat: "penghuni",
		weight: 7,
		cooldown: 40,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: true
		},
		boost: [{
			tenant: { trait: "hemat" },
			mult: 1.3
		}],
		text: "{bu}, galon habis lagi dan patungan minggu ini belum lengkap. {other} nggak ikut iuran tapi tetap minum. Saya hitungnya mulai nggak adil, {bu}.",
		choices: [
			{
				label: "Kost yang tanggung galon seminggu ini",
				cost: 8e4,
				outcomes: [{
					result: "Galon baru terpasang dan semua lega. Setelah itu {other} lebih rajin ikut iuran karena nggak enak.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "galon_dari_kost"
						}
					]
				}]
			},
			{
				label: "Tegaskan, siapa nggak iuran nggak boleh minum",
				outcomes: [{
					result: "{other} malu tapi mulai ikut iuran. Sayangnya, kepercayaan antar penghuni sedikit berkurang.",
					fx: [
						{
							t: "rift",
							v: -4
						},
						{
							t: "sat",
							to: "other",
							v: -5
						},
						{
							t: "sat",
							to: "subject",
							v: 3
						}
					]
				}]
			},
			{
				label: "Sediakan kotak iuran sukarela di dekat dispenser",
				outcomes: [{
					w: 2,
					result: "Kotak iuran terisi dengan lumayan. Rasa tanggung jawab muncul tanpa harus saling tuduh.",
					fx: [
						{
							t: "rift",
							v: 4
						},
						{
							t: "sat",
							to: "all",
							v: 2
						},
						{
							t: "money",
							v: 4e4
						}
					]
				}, {
					w: 1,
					result: "Kotak itu nyaris kosong tiga hari, dan {name} masih jengkel sama {other}.",
					fx: [{
						t: "rift",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Galon kosong sampai besok. Penghuni saling tuding siapa yang harus beli duluan.",
			fx: [{
				t: "rift",
				v: -5
			}, {
				t: "sat",
				to: "all",
				v: -3
			}]
		}
	},
	{
		id: "hubungan_pacar_menginap",
		cat: "penghuni",
		weight: 6,
		cooldown: 40,
		world: { minTenants: 3 },
		subject: {
			tenant: { habit: "bawa_tamu" },
			neighbor: true
		},
		boost: [{
			tenant: { maxAge: 27 },
			mult: 1.3
		}],
		text: "{bu}, {sorry}, pacar {other} nginep di kamarnya sampai pagi, dan dia berisik banget. {bu} kan tahu aturan kost nggak boleh nginep lawan jenis. Kok dibiarin?",
		choices: [
			{
				label: "Tegur {other} dan ingatkan aturan kost",
				outcomes: [{
					result: "{other} menunduk dan minta maaf. Pacarnya nggak nginep lagi, walau {other} jelas tersinggung.",
					fx: [
						{
							t: "sat",
							to: "other",
							v: -6
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "bond",
							to: "other",
							v: -4,
							kind: "ditegur_soal_tamu"
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Beri kelonggaran sekali ini, asal tenang",
				outcomes: [{
					w: 2,
					result: "{other} berterima kasih dan malam berikutnya benar-benar tenang. Yang mengadu masih sedikit sebal.",
					fx: [
						{
							t: "bond",
							to: "other",
							v: 4,
							kind: "dikasih_kelonggaran"
						},
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "rift",
							v: -3
						}
					]
				}, {
					w: 1,
					result: "Besoknya pacar {other} datang lagi dan suaranya terdengar sampai ke lorong. Keluhan makin banyak.",
					fx: [
						{
							t: "sat",
							to: "neighbors",
							v: -6
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "rift",
							v: -6
						}
					]
				}]
			},
			{
				label: "Terapkan jam kunjungan: tamu pulang jam 10 malam",
				outcomes: [{
					result: "Aturan baru diumumkan ke semua. Tertib, walau beberapa penghuni mengeluh soal kebebasan.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -2
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "rift",
							v: 3
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} menyindir {other} lewat status WA yang segera viral di grup kost.",
			fx: [
				{
					t: "rift",
					v: -9
				},
				{
					t: "stress",
					to: "subject",
					v: 3
				},
				{
					t: "sat",
					to: "other",
					v: -3
				}
			]
		}
	},
	{
		id: "hubungan_pulang_mabuk_larut_malam",
		cat: "penghuni",
		weight: 5,
		cooldown: 50,
		world: { minTenants: 3 },
		subject: {
			tenant: { noTrait: "religius" },
			neighbor: true
		},
		boost: [{
			tenant: { trait: "nokturnal" },
			mult: 1.4
		}],
		text: "{bu}, tadi jam 2 malam {other} pulang mabuk, nabrak pot dan nyanyi di lorong. Saya kebangun dan takut. Ini bukan sekali dua kali, lho.",
		choices: [
			{
				label: "Tegur keras {other} besok pagi, tegaskan aturan",
				outcomes: [{
					result: "{other} kelihatan malu dan berjanji berhenti. Tapi nada tegasmu bikin dia agak menjaga jarak.",
					fx: [
						{
							t: "sat",
							to: "neighbors",
							v: 4
						},
						{
							t: "sat",
							to: "other",
							v: -6
						},
						{
							t: "bond",
							to: "other",
							v: -5,
							kind: "ditegur_mabuk"
						}
					]
				}]
			},
			{
				label: "Ngobrol baik-baik, tanyakan ada masalah apa",
				outcomes: [{
					w: 2,
					result: "{other} ternyata lagi tertekan soal kerjaan. Dia berterima kasih sudah didengarkan dan janji mengurangi.",
					fx: [
						{
							t: "stress",
							to: "other",
							v: -6
						},
						{
							t: "bond",
							to: "other",
							v: 8,
							kind: "didengarkan_saat_terpuruk"
						},
						{
							t: "sat",
							to: "neighbors",
							v: 1
						}
					]
				}, {
					w: 1,
					result: "{other} mengangguk, tapi dua hari kemudian pulang mabuk lagi. Tetangga makin hilang kesabaran.",
					fx: [
						{
							t: "sat",
							to: "neighbors",
							v: -6
						},
						{
							t: "rep",
							v: -1
						},
						{
							t: "bond",
							to: "other",
							v: 1,
							kind: "dimaklumi_berulang"
						}
					]
				}]
			},
			{
				label: "Beri surat peringatan terakhir",
				outcomes: [{
					result: "Surat resmi tertulis. {other} tersinggung tapi tertib selama berminggu-minggu karena takut diusir.",
					fx: [
						{
							t: "sat",
							to: "other",
							v: -8
						},
						{
							t: "sat",
							to: "neighbors",
							v: 5
						},
						{
							t: "bond",
							to: "other",
							v: -7,
							kind: "diberi_surat_peringatan"
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			}
		],
		ignore: {
			result: "{other} terus-terusan pulang dalam keadaan teler. {name} kurang tidur dan mulai pasang wajah masam setiap bertemu.",
			fx: [
				{
					t: "sat",
					to: "neighbors",
					v: -6
				},
				{
					t: "stress",
					to: "subject",
					v: 5
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "hubungan_main_game_teriak_malam",
		cat: "penghuni",
		weight: 6,
		cooldown: 35,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			neighbor: true
		},
		text: "{bu}, {other} mabar game sampai jam 1 malam, teriak-teriak \"push rank!\" nggak ada habisnya. Dinding tipis banget, saya besok ujian. Tolong, {bu}.",
		choices: [
			{
				label: "Tegur {other}, minta pakai headset",
				outcomes: [{
					w: 2,
					result: "{other} minta maaf dan memakai headset. Malam jadi tenang, {name} bisa tidur.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "rift",
							v: 4
						},
						{
							t: "bond",
							to: "other",
							v: 2,
							kind: "ditegur_dengan_baik"
						}
					]
				}, {
					w: 1,
					result: "{other} pakai headset, tapi suaranya masih keras karena terlalu semangat. Setengah masalah selesai.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 1
					}, {
						t: "rift",
						v: -2
					}]
				}]
			},
			{
				label: "Beli peredam busa dinding, Rp150.000",
				cost: 15e4,
				outcomes: [{
					result: "Peredam suara terpasang. Teriakan {other} jadi gumaman, dan {name} lega.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 4
						},
						{
							t: "rift",
							v: 3
						}
					]
				}]
			},
			{
				label: "Bela {other}, bilang masih jam wajar",
				outcomes: [{
					result: "{other} senang dibela, tapi {name} merasa nggak dihargai dan mulai mengeluh ke penghuni lain.",
					fx: [
						{
							t: "bond",
							to: "other",
							v: 5,
							kind: "dibela_soal_game"
						},
						{
							t: "sat",
							to: "subject",
							v: -8
						},
						{
							t: "rift",
							v: -6
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} menggedor tembok kamar {other} jam 2 pagi dan adu mulut lewat dinding.",
			fx: [
				{
					t: "rift",
					v: -10
				},
				{
					t: "stress",
					to: "subject",
					v: 6
				},
				{
					t: "sat",
					to: "neighbors",
					v: -4
				}
			]
		}
	},
	{
		id: "hubungan_gitar_malam_hari",
		cat: "penghuni",
		weight: 6,
		cooldown: 40,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			neighbor: true
		},
		boost: [{
			world: { weekend: true },
			mult: 1.3
		}],
		text: "{bu}, {other} main gitar tiap malam sampai larut. Lagunya sih enak, tapi saya baru pulang lembur dan butuh tidur. Boleh ditegur, {bu}?",
		choices: [
			{
				label: "Minta {other} main di ruang tengah sebelum jam 9",
				outcomes: [{
					result: "Ruang tengah malah jadi panggung kecil. Beberapa penghuni ikut nyanyi, dan {name} tersenyum tipis.",
					fx: [
						{
							t: "rift",
							v: 6
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "malam_musik_bersama"
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						}
					]
				}]
			},
			{
				label: "Beri batas jam 10 malam, mainnya diredam",
				outcomes: [{
					result: "{other} paham tapi agak kecewa karena kebebasannya dipangkas. Malam kembali tenang.",
					fx: [
						{
							t: "sat",
							to: "other",
							v: -4
						},
						{
							t: "sat",
							to: "subject",
							v: 4
						},
						{
							t: "rift",
							v: 1
						}
					]
				}]
			},
			{
				label: "Biarkan, ini bagian dari warna kost",
				outcomes: [{
					result: "{other} makin lega dan bangga. Tapi {name} makin mengeluh, dan wajahnya kusut karena kurang tidur.",
					fx: [
						{
							t: "sat",
							to: "other",
							v: 4
						},
						{
							t: "sat",
							to: "subject",
							v: -7
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						},
						{
							t: "rift",
							v: -7
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} mulai pakai earphone sambil menghela napas. Bisik-bisik soal {other} makin sering terdengar.",
			fx: [{
				t: "rift",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "hubungan_gosip_menyebar",
		cat: "penghuni",
		weight: 6,
		cooldown: 45,
		world: { minTenants: 3 },
		subject: {
			tenant: true,
			other: { trait: "tukang_ghibah" }
		},
		text: "{bu}, {other} nyebarin gosip kalau saya sering bawa pulang barang entah dari mana. Padahal itu paket belanjaan saya sendiri. Sekarang semua orang ngelihatin saya aneh, {bu}.",
		choices: [
			{
				label: "Kumpulkan semua, klarifikasi dan minta {other} meminta maaf",
				outcomes: [{
					w: 2,
					result: "Semua jelas, dan {other} terpaksa minta maaf. Walau malu, dia mengangguk dan lebih berhati-hati.",
					fx: [
						{
							t: "rift",
							v: 5
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "sat",
							to: "other",
							v: -5
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "nama_baik_dipulihkan"
						}
					]
				}, {
					w: 1,
					result: "{other} membela diri dan balik menuding. Pertemuan jadi riuh dan dua kubu terbentuk.",
					fx: [{
						t: "rift",
						v: -12
					}, {
						t: "flag",
						key: "kost_tegang",
						days: 7
					}]
				}]
			},
			{
				label: "Bicara empat mata ke {other}, tanpa menyalahkan",
				outcomes: [{
					result: "{other} mengaku kebablasan dan janji berhenti. Gosipnya perlahan mereda, tapi nggak sepenuhnya hilang.",
					fx: [
						{
							t: "rift",
							v: 3
						},
						{
							t: "bond",
							to: "other",
							v: 3,
							kind: "dinasihati_baik"
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "chain",
							id: "hubungan_gosip_klarifikasi",
							days: 6
						}
					]
				}]
			},
			{
				label: "Anggap angin lalu, gosip nanti hilang sendiri",
				outcomes: [{
					result: "Gosip tidak mereda. Penghuni makin canggung dan {name} makin tertekan.",
					fx: [
						{
							t: "rift",
							v: -9
						},
						{
							t: "stress",
							to: "subject",
							v: 7
						},
						{
							t: "sat",
							to: "subject",
							v: -6
						},
						{
							t: "bond",
							to: "subject",
							v: -5,
							kind: "gosip_dibiarkan"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Gosip makin meluas. {name} berhenti makan di ruang bersama, dan hubungan antar penghuni merenggang.",
			fx: [
				{
					t: "rift",
					v: -12
				},
				{
					t: "sat",
					to: "all",
					v: -3
				},
				{
					t: "flag",
					key: "kost_tegang",
					days: 5
				}
			]
		}
	},
	{
		id: "hubungan_gosip_klarifikasi",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}, {other} masih sesekali nyinyir di belakang saya walau udah janji. Atau saya yang terlalu sensitif ya? Soalnya kemarin ada yang lirik-lirik pas lewat.",
		choices: [{
			label: "Adakan makan malam bersama biar cair suasananya",
			cost: 1e5,
			outcomes: [{
				result: "Makan malam jadi ajang bersih-bersih salah paham. {name} dan {other} akhirnya bisa ketawa bareng.",
				fx: [
					{
						t: "rift",
						v: 10
					},
					{
						t: "bond",
						to: "all",
						v: 3,
						kind: "makan_malam_perdamaian"
					},
					{
						t: "flag",
						key: "kost_akrab",
						days: 7
					}
				]
			}]
		}, {
			label: "Bilang ke {name} untuk cuek dan fokus ke hal lain",
			outcomes: [{
				result: "{name} mengangguk, tapi masih merasa dicueki. Lama-lama dia memang nggak peduli lagi.",
				fx: [
					{
						t: "rift",
						v: -2
					},
					{
						t: "stress",
						to: "subject",
						v: 2
					},
					{
						t: "bond",
						to: "subject",
						v: -1,
						kind: "disuruh_cuek"
					}
				]
			}]
		}],
		ignore: {
			result: "Nggak ada tindak lanjut, dan {name} makin menjauh dari penghuni lain, dari pada ribut.",
			fx: [{
				t: "rift",
				v: -5
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "hubungan_dua_penghuni_jadian",
		cat: "penghuni",
		weight: 3,
		cooldown: 120,
		world: { minTenants: 3 },
		subject: {
			tenant: { maxAge: 32 },
			other: { maxAge: 32 }
		},
		text: "{bu}, mau ngabarin... saya sama {other} sekarang jadian! Maaf ya kalau jadi sering ngobrol di teras. Kami janji nggak ganggu penghuni lain, kok.",
		choices: [
			{
				label: "Selamat, tapi ingatkan batas kamar masing-masing",
				outcomes: [{
					result: "Mereka berdua cengengesan, malu-malu. Beberapa penghuni menggoda mereka tiap hari.",
					fx: [
						{
							t: "rift",
							v: 15
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "sat",
							to: "other",
							v: 5
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "direstui_jadian"
						},
						{
							t: "chain",
							id: "hubungan_jadian_ketahuan_putus",
							days: 20
						}
					]
				}]
			},
			{
				label: "Boleh, tapi larang menginap dan bikin aturan jelas",
				outcomes: [{
					result: "Mereka agak kecewa tapi manut. Hubungan mereka tetap berjalan baik.",
					fx: [
						{
							t: "rift",
							v: 8
						},
						{
							t: "sat",
							to: "subject",
							v: 1
						},
						{
							t: "bond",
							to: "subject",
							v: 1,
							kind: "aturan_jadian"
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Bilang kamu khawatir kalau mereka putus, kost jadi tegang",
				outcomes: [{
					result: "{name} tersinggung sedikit. \"Doain kami awet aja, {bu},\" katanya sambil menggandeng {other}.",
					fx: [
						{
							t: "rift",
							v: 4
						},
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "sat",
							to: "other",
							v: -3
						}
					]
				}]
			}
		],
		ignore: {
			result: "Mereka jalan terus tanpa restu atau teguran. Penghuni lain mulai bergumam soal pasangan baru itu.",
			fx: [{
				t: "rift",
				v: 8
			}, {
				t: "sat",
				to: "all",
				v: -1
			}]
		}
	},
	{
		id: "hubungan_jadian_ketahuan_putus",
		cat: "penghuni",
		chain: true,
		weight: 1,
		text: "{bu}... saya sama {other} putus. Kami masih satu kost, dan itu canggung banget. Saya nggak sanggup berpapasan tiap hari. Gimana ya, {bu}?",
		choices: [
			{
				label: "Pindahkan salah satu ke kamar yang berjauhan",
				outcomes: [{
					result: "{name} setuju pindah ke ujung lorong. Jarak membantu, dan suasana jadi lebih tenang.",
					fx: [
						{
							t: "rift",
							v: 5
						},
						{
							t: "stress",
							to: "subject",
							v: -6
						},
						{
							t: "stress",
							to: "other",
							v: -4
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "dibantu_saat_putus"
						}
					]
				}]
			},
			{
				label: "Bilang untuk bersikap dewasa dan profesional",
				outcomes: [{
					result: "Mereka berusaha saling cuek. Kost jadi agak sunyi dan canggung.",
					fx: [
						{
							t: "rift",
							v: -8
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "stress",
							to: "other",
							v: 4
						},
						{
							t: "flag",
							key: "kost_tegang",
							days: 7
						}
					]
				}]
			},
			{
				label: "Ajak mereka ngobrol bertiga supaya tetap berteman",
				outcomes: [{
					w: 2,
					result: "Obrolan jujur melegakan. Mereka sepakat tetap berteman meski masih canggung.",
					fx: [
						{
							t: "rift",
							v: 9
						},
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "ditengahi_putus"
						},
						{
							t: "bond",
							to: "other",
							v: 6,
							kind: "ditengahi_putus"
						}
					]
				}, {
					w: 1,
					result: "Obrolan berujung adu argumen, dan salah satu menangis. Kamu jadi merasa serba salah.",
					fx: [
						{
							t: "rift",
							v: -10
						},
						{
							t: "stress",
							to: "subject",
							v: 5
						},
						{
							t: "stress",
							to: "other",
							v: 5
						}
					]
				}]
			}
		],
		ignore: {
			result: "Keduanya menjaga jarak dan sama-sama diam. Lorong kost terasa kaku setiap sore.",
			fx: [{
				t: "rift",
				v: -8
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "hubungan_berantem_hebat_dua_penghuni",
		cat: "penghuni",
		weight: 4,
		cooldown: 70,
		world: { minTenants: 3 },
		subject: {
			tenant: { trait: "pemarah" },
			other: true
		},
		boost: [{
			world: { flag: "kost_tegang" },
			mult: 2
		}],
		from: "other",
		text: "{bu}!! {name} sama saya tadi ribut besar gara-gara kebisingan dan sampah. Dia mendorong saya, {bu}! Saya nggak mau tinggal bareng orang kayak gitu!",
		choices: [
			{
				label: "Pisahkan mereka, dengarkan masing-masing",
				outcomes: [{
					w: 2,
					result: "Kalian dengarkan dua sisi cerita. Keduanya diminta saling minta maaf dan keadaan mereda.",
					fx: [
						{
							t: "rift",
							v: 8
						},
						{
							t: "stress",
							to: "subject",
							v: -4
						},
						{
							t: "stress",
							to: "other",
							v: -4
						},
						{
							t: "chain",
							id: "hubungan_berantem_hebat_damai",
							days: 5
						}
					]
				}, {
					w: 1,
					result: "Setelah didengar, {name} dan {other} masih menyimpan dendam. Mereka menjaga jarak keras-keras.",
					fx: [
						{
							t: "rift",
							v: -8
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "chain",
							id: "hubungan_berantem_hebat_damai",
							days: 5
						}
					]
				}]
			},
			{
				label: "Pihak {name} bersalah, beri peringatan keras",
				outcomes: [{
					result: "{name} marah dan merasa dituduh sepihak. {other} merasa menang, tapi suasana kost tambah muram.",
					fx: [
						{
							t: "rift",
							v: -14
						},
						{
							t: "sat",
							to: "subject",
							v: -10
						},
						{
							t: "bond",
							to: "subject",
							v: -9,
							kind: "disalahkan_sepihak"
						},
						{
							t: "sat",
							to: "other",
							v: 3
						},
						{
							t: "flag",
							key: "kost_tegang",
							days: 6
						}
					]
				}]
			},
			{
				label: "Bela {other}, bilang {name} sudah keterlaluan",
				outcomes: [{
					result: "{name} marah dan mengancam pindah. {other} lega, tapi penghuni lain jadi hati-hati padamu.",
					fx: [
						{
							t: "rift",
							v: -10
						},
						{
							t: "sat",
							to: "subject",
							v: -9
						},
						{
							t: "bond",
							to: "other",
							v: 8,
							kind: "dibela_saat_berantem"
						},
						{
							t: "bond",
							to: "subject",
							v: -8,
							kind: "tidak_dibela"
						}
					]
				}]
			},
			{
				label: "Beri keduanya waktu dingin, jangan campur tangan dulu",
				outcomes: [{
					result: "Keduanya dingin dan saling cuek. Nggak ada pukul-pukulan lagi, tapi udara kost berat.",
					fx: [{
						t: "rift",
						v: -4
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "Perkelahian berlanjut dan penghuni lain terseret ikut-ikutan. Bahkan ada yang bilang mau pindah.",
			fx: [
				{
					t: "rift",
					v: -16
				},
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "rep",
					v: -1
				},
				{
					t: "flag",
					key: "kost_tegang",
					days: 7
				}
			]
		}
	},
	{
		id: "hubungan_berantem_hebat_damai",
		cat: "penghuni",
		chain: true,
		weight: 1,
		from: "system",
		text: "Beberapa hari berlalu sejak {name} dan {other} ribut. Mereka belum saling bicara, tapi keduanya sempat melirik satu sama lain di dapur.",
		choices: [{
			label: "Ajak mereka bikin kopi dan jajan bareng, kamu yang traktir",
			cost: 5e4,
			outcomes: [{
				w: 3,
				result: "Sambil menyeruput kopi, kebekuan pecah. Mereka bergantian minta maaf dan tertawa kecil.",
				fx: [
					{
						t: "rift",
						v: 15
					},
					{
						t: "sat",
						to: "subject",
						v: 4
					},
					{
						t: "sat",
						to: "other",
						v: 4
					},
					{
						t: "bond",
						to: "all",
						v: 4,
						kind: "ditengahi_dengan_kopi"
					}
				]
			}, {
				w: 1,
				result: "Mereka datang tapi diam dan cepat pamit. Upayamu setidaknya dihargai.",
				fx: [{
					t: "rift",
					v: 4
				}, {
					t: "bond",
					to: "subject",
					v: 2,
					kind: "upaya_damai"
				}]
			}]
		}, {
			label: "Tempel pengumuman aturan baru untuk menghindari keributan",
			outcomes: [{
				result: "Aturan baru diterima tanpa banyak komentar. Mereka lebih sopan, tapi tetap saling menghindar.",
				fx: [
					{
						t: "rift",
						v: 2
					},
					{
						t: "sat",
						to: "all",
						v: -1
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}],
		ignore: {
			result: "Dendam mereka mengendap. Sesekali masih terlihat saling melotot dari seberang lorong.",
			fx: [{
				t: "rift",
				v: -5
			}, {
				t: "sat",
				to: "all",
				v: -2
			}]
		}
	},
	{
		id: "hubungan_nobar_bola_bareng",
		cat: "penghuni",
		weight: 5,
		cooldown: 50,
		world: {
			minTenants: 3,
			weekend: true
		},
		subject: {
			tenant: true,
			other: true
		},
		text: "{bu}, malam ini ada pertandingan timnas! Saya sama {other} mau nobar di ruang tengah. Boleh pakai TV kost dan nyalain lampu? Kita beli kacang rebus sendiri.",
		choices: [
			{
				label: "Boleh, kamu yang sediakan gorengan dan minuman",
				cost: 9e4,
				outcomes: [{
					result: "Satu kost riuh teriak gol. {name} dan {other} merangkul bahu, dan beberapa tetangga ikut bergabung.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "rift",
							v: 8
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "nobar_bareng"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 10
						}
					]
				}]
			},
			{
				label: "Boleh, asal jam 11 sudah beres dan volume kecil",
				outcomes: [{
					result: "Nobar lancar dengan suara terkontrol. Sedikit mengurangi keseruan, tapi semua senang.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 4
						},
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "nobar_dibolehkan"
						}
					]
				}]
			},
			{
				label: "Nggak usah, takut berisik dan merusak TV",
				outcomes: [{
					result: "{name} dan {other} kecewa, akhirnya nonton di warung kopi. Besoknya mereka agak lesu.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "sat",
							to: "other",
							v: -4
						},
						{
							t: "bond",
							to: "subject",
							v: -3,
							kind: "nobar_ditolak"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} dan {other} nobar pakai HP kecil di teras, sambil dikerubuti nyamuk. Mereka agak kecewa.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "rift",
				v: 2
			}]
		}
	},
	{
		id: "hubungan_masak_bareng_akhir_pekan",
		cat: "penghuni",
		weight: 5,
		cooldown: 50,
		world: { minTenants: 3 },
		subject: {
			tenant: { trait: "ramah" },
			other: true
		},
		boost: [{
			world: { weekend: true },
			mult: 1.5
		}],
		text: "{bu}, saya sama {other} mau masak bareng hari Minggu, bikin soto ayam buat satu kost. Boleh pakai kompor dan dapur lama-lama? Nanti dibersihin, janji.",
		choices: [
			{
				label: "Boleh banget, kamu sumbang ayam dan bumbu",
				cost: 11e4,
				outcomes: [{
					result: "Aroma soto memenuhi lorong. Satu kost makan lahap dan obrolannya hangat sampai sore.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "rift",
							v: 7
						},
						{
							t: "bond",
							to: "all",
							v: 5,
							kind: "masak_bareng"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 10
						}
					]
				}]
			},
			{
				label: "Boleh, tapi dapur harus kinclong sehabis itu",
				outcomes: [{
					result: "{name} dan {other} masak dengan senang, lalu bersih-bersih tuntas. Dapur malah lebih bersih dari sebelumnya.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rift",
							v: 4
						},
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 8
						}
					]
				}]
			},
			{
				label: "Takut berantakan, suruh pesan saja",
				outcomes: [{
					result: "{name} mengangguk kecewa. Mereka akhirnya pesan online dan acara kebersamaan batal.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}, {
						t: "bond",
						to: "subject",
						v: -3,
						kind: "acara_dibatalkan"
					}]
				}]
			}
		],
		ignore: {
			result: "Rencana masak bareng nggak terlaksana. {name} dan {other} cuma makan mi instan sendiri-sendiri.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -3
			}, {
				t: "rift",
				v: -2
			}]
		}
	},
	{
		id: "hubungan_malam_keakraban_usul",
		cat: "penghuni",
		weight: 3,
		cooldown: 90,
		world: { minTenants: 4 },
		subject: {
			tenant: { trait: "ramah" },
			other: true
		},
		boost: [{
			world: { flag: "kost_tegang" },
			mult: 2
		}],
		text: "{bu}, saya sama {other} kepikiran bikin malam keakraban buat anak kost: main kartu, bakar jagung, curhat-curhat. Biar nggak sepi dan nggak saling cuek. {bu} setuju?",
		choices: [
			{
				label: "Setuju, kamu yang danai bakar-bakar",
				cost: 2e5,
				outcomes: [{
					w: 3,
					result: "Malam penuh canda, tawa, dan jagung bakar. Rasanya nggak ada sekat antar penghuni.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 8
						},
						{
							t: "stress",
							to: "all",
							v: -6
						},
						{
							t: "bond",
							to: "all",
							v: 6,
							kind: "malam_keakraban"
						},
						{
							t: "flag",
							key: "kost_akrab",
							days: 14
						},
						{
							t: "rep",
							v: 1
						}
					]
				}, {
					w: 1,
					result: "Seru, tapi ada yang mabuk drama dan ribut kecil. Meski begitu, kebanyakan orang pulang dengan senyum.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "malam_keakraban"
						},
						{
							t: "rift",
							v: -3
						}
					]
				}]
			},
			{
				label: "Boleh, tapi biaya patungan semua orang",
				outcomes: [{
					result: "Acara lancar dengan jajanan sederhana. Sebagian ikut dengan senang hati, sebagian cuma nonton.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 2,
							kind: "acara_patungan"
						},
						{
							t: "rift",
							v: 3
						}
					]
				}]
			},
			{
				label: "Tolak, takut berisik dan ada yang mabuk",
				outcomes: [{
					result: "{name} dan {other} saling pandang, lalu mengangguk lesu. Gagasan itu mereka kubur.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -4
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "usul_ditolak"
					}]
				}]
			}
		],
		ignore: {
			result: "Usul itu menguap begitu saja. {name} dan {other} merasa inisiatif mereka nggak penting.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -4
			}, {
				t: "bond",
				to: "subject",
				v: -2,
				kind: "usul_terabaikan"
			}]
		}
	}
]);
// src/data/events/perbaikan.ts
/** Kejadian perbaikan: kerusakan dan gangguan harian bangunan tua 6 kamar di gang padat. */
var perbaikan_default = defineEvents([
	{
		id: "genteng_bocor_hujan",
		cat: "perbaikan",
		weight: 7,
		cooldown: 50,
		world: { season: "hujan" },
		subject: {
			tenant: true,
			room: { floor: 2 }
		},
		boost: [{
			world: { roomCondBelow: 55 },
			mult: 1.6
		}],
		text: "{bu}, hujan semalam netes dari plafon pas di atas kasur saya. Ember udah penuh dua kali, {bu}. Kayaknya genteng di atas kamar {room} geser.",
		choices: [
			{
				label: "Panggil tukang, ganti genteng yang pecah",
				cost: 45e4,
				outcomes: [{
					result: "Tukang naik ke atap sambil bawa tangga bambu. Dua jam kelar, {name} bisa tidur nyenyak lagi.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 12
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "bond",
							to: "subject",
							v: 4,
							kind: "atap_dibenerin"
						}
					]
				}]
			},
			{
				label: "Tutup terpal dulu, tukangnya nunggu hujan reda",
				cost: 6e4,
				outcomes: [{
					w: 3,
					result: "Terpal plus bata bikin atap aman sementara. Hujan reda, {name} bilang cukup untuk sekarang.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 4
						},
						{
							t: "sat",
							to: "subject",
							v: 1
						},
						{
							t: "chain",
							id: "genteng_bocor_hujan_lanjut",
							days: 6
						}
					]
				}, {
					w: 2,
					result: "Terpal terbang ketiup angin tengah malam. {name} basah kuyup dan kesal.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -6
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -3
						},
						{
							t: "chain",
							id: "genteng_bocor_hujan_lanjut",
							days: 4
						}
					]
				}]
			},
			{
				label: "Suruh pindah kamar kosong dulu",
				outcomes: [{
					result: "{name} angkat kasur dan barang ke kamar lain sambil ngomel pelan. Repot, tapi tidurnya kering.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -2
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "promise",
							days: 10
						}
					]
				}]
			}
		],
		ignore: {
			result: "Bocor makin lebar, kasur {name} lembap dan berjamur. Tetangga kamar ikut dengar keluhannya.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -10
				},
				{
					t: "sat",
					to: "subject",
					v: -9
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "genteng_bocor_hujan_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 3,
		text: "{bu}, atap di {room} netes lagi. Tambalan terpal kemarin udah bergeser. Kalau tidak diganti genteng, tiap hujan pasti begini.",
		choices: [{
			label: "Ganti genteng sekalian satu deret",
			cost: 9e5,
			outcomes: [{
				result: "Tukang ganti genteng satu deret dan kasih lapisan lem anti bocor. Atap kuat sampai musim hujan depan.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 18
				}, {
					t: "sat",
					to: "subject",
					v: 7
				}]
			}]
		}, {
			label: "Tambal pakai aspal cair seadanya",
			cost: 12e4,
			outcomes: [{
				w: 2,
				result: "Tambalannya lumayan. Bocor berhenti, entah sampai kapan.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 6
				}, {
					t: "sat",
					to: "subject",
					v: 2
				}]
			}, {
				w: 2,
				result: "Pas hujan lebat air tembus lagi lewat sambungan. {name} geleng-geleng kepala.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -7
				}, {
					t: "bond",
					to: "subject",
					v: -4,
					kind: "janji_atap_ingkar"
				}]
			}]
		}],
		ignore: {
			result: "Plafon {room} mulai menggelembung dan berbintik jamur. {name} pasang payung kecil di atas kasur, wkwk tapi getir.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -12
			}, {
				t: "sat",
				to: "subject",
				v: -10
			}]
		}
	},
	{
		id: "pompa_air_mati",
		cat: "perbaikan",
		weight: 6,
		cooldown: 60,
		expire: 1,
		world: { minTenants: 2 },
		boost: [{
			world: { season: "kemarau" },
			mult: 1.3
		}],
		from: "system",
		text: "Bunyi dengung pompa air tiba-tiba berhenti. Kran di semua kamar cuma keluar angin. Anak-anak kost mulai ngantri minta air galon buat gosok gigi.",
		choices: [
			{
				label: "Panggil tukang servis pompa",
				cost: 35e4,
				outcomes: [{
					result: "Ternyata kapasitor jebol. Diganti, air mengalir lagi sebelum magrib.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "room",
						to: "all",
						field: "condition",
						v: 2
					}]
				}]
			},
			{
				label: "Cek dan utak-atik sendiri dulu",
				outcomes: [{
					w: 2,
					result: "Cuma kabelnya longgar. Dicolok ulang, pompa nyala. Hemat!",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}, {
						t: "rep",
						v: 1
					}]
				}, {
					w: 2,
					result: "Salah sambung, kabelnya meletup dan pompa tambah parah. Besok harus ganti pompa Rp1,2 juta.",
					fx: [
						{
							t: "money",
							v: -12e5
						},
						{
							t: "sat",
							to: "all",
							v: -6
						},
						{
							t: "stress",
							to: "all",
							v: 4
						}
					]
				}]
			},
			{
				label: "Beli air galon untuk semua penghuni dulu",
				cost: 9e4,
				outcomes: [{
					result: "Galon-galon bergulir ke tiap kamar. Mandi pakai gayung, rame kayak kemah. Pompa tetap harus dibenerin besok.",
					fx: [{
						t: "sat",
						to: "all",
						v: -1
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "Seharian tanpa air bersih. Ada yang mandi di masjid dekat gang, ada yang numpang di rumah teman.",
			fx: [
				{
					t: "sat",
					to: "all",
					v: -9
				},
				{
					t: "stress",
					to: "all",
					v: 6
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "mcb_turun_setrika",
		cat: "perbaikan",
		weight: 6,
		cooldown: 40,
		expire: 1,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "Duh {bu}, listrik di lorong ngejepret lagi gara-gara saya pakai pemanas air sama setrika barengan. MCB-nya turun. {sorry}, boleh dinaikkan lagi?",
		choices: [
			{
				label: "Naikkan MCB, tegur halus soal pemakaian",
				outcomes: [{
					result: "MCB dinaikkan, {name} janji nggak pakai tiga alat barengan lagi. Aman.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 3,
						kind: "ditegur_halus"
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}]
			},
			{
				label: "Ganti MCB lebih besar, tarik kabel baru",
				cost: 8e5,
				outcomes: [{
					result: "Teknisi tarik kabel baru dan pasang MCB 10 ampere. Instalasi lebih aman dan penghuni lega.",
					fx: [
						{
							t: "room",
							to: "all",
							field: "condition",
							v: 5
						},
						{
							t: "sat",
							to: "all",
							v: 3
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Larang total alat berdaya besar di kamar",
				outcomes: [{
					w: 3,
					result: "Aturan dibuat, listrik jarang turun. Tapi {name} dan beberapa lainnya ngedumel soal setrika.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}, {
					w: 1,
					result: "Aturan dilanggar diam-diam, MCB malah turun tengah malam. Anak-anak jadi curiga satu sama lain.",
					fx: [{
						t: "sat",
						to: "all",
						v: -5
					}, {
						t: "flag",
						key: "kost_tegang",
						days: 5
					}]
				}]
			}
		],
		ignore: {
			result: "Listrik gelap setengah jam sampai ada yang berani naikkan MCB sendiri. Lorong riuh.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 3
			}]
		}
	},
	{
		id: "pipa_mampet_kamar_mandi",
		cat: "perbaikan",
		weight: 6,
		cooldown: 55,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			room: { bathroom: "dalam" }
		},
		boost: [{
			world: { roomCleanBelow: 40 },
			mult: 1.5
		}],
		text: "Bu... eh {bu}, kamar mandi di {room} mampet. Air tergenang setinggi mata kaki, bau got naik. Saya udah pakai karet pel, tetap macet.",
		choices: [
			{
				label: "Panggil tukang pipa",
				cost: 25e4,
				outcomes: [{
					result: "Tukang sedot pakai kawat spiral, gumpalan rambut dan sabun keluar. Lancar jaya.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 8
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: 8
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						}
					]
				}]
			},
			{
				label: "Tuang kaustik soda dan air panas",
				cost: 25e3,
				outcomes: [{
					w: 3,
					result: "Sodanya ampuh, air langsung surut. Bau cairannya nyengat sejam doang.",
					fx: [{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 5
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 1,
					result: "Malah keras jadi sumbatan baru, pipa PVC retak. Perbaikan jadi Rp500 ribu.",
					fx: [
						{
							t: "money",
							v: -5e5
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -4
						}
					]
				}]
			},
			{
				label: "Suruh {name} nyoba dulu pakai pompa sedot manual",
				outcomes: [{
					result: "{name} berjuang setengah jam dan berhasil, tapi muka asam dan baju basah kuyup.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -4
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "bond",
							to: "subject",
							v: -2,
							kind: "disuruh_benerin_sendiri"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Air meluap ke kamar dan menetes ke bawah. Bau tidak sedap seharian.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -18
				},
				{
					t: "sat",
					to: "subject",
					v: -9
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "kecoa_dapur_bersama",
		cat: "perbaikan",
		weight: 7,
		cooldown: 45,
		world: {
			minTenants: 2,
			roomCleanBelow: 55
		},
		subject: {
			tenant: true,
			room: { cleanBelow: 55 }
		},
		boost: [{
			world: { roomCleanBelow: 35 },
			mult: 1.8
		}, {
			tenant: { trait: "jorok" },
			mult: 1.3
		}],
		text: "Aaaa! {bu}, ada kecoa terbang di kamar {room}! Segerombolan keluar dari bawah rak sepatu. Saya nggak berani masuk, {bu}.",
		choices: [
			{
				label: "Panggil jasa fogging dan pest control",
				cost: 4e5,
				outcomes: [{
					result: "Petugas semprot sampai pojok-pojok. Beberapa hari kamar bau obat tapi kecoa lenyap.",
					fx: [
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: 8
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Beli racun gel dan kapur ajaib sendiri",
				cost: 45e3,
				outcomes: [{
					w: 3,
					result: "Racun gelnya jitu, kecoa mulai langka. Tinggal rajin nyapu.",
					fx: [{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 8
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 2,
					result: "Kecoa cuma pindah ke kamar sebelah. Kost gaduh karena teriakan tetangga.",
					fx: [{
						t: "sat",
						to: "neighbors",
						v: -5
					}, {
						t: "sat",
						to: "subject",
						v: -2
					}]
				}]
			},
			{
				label: "Kerja bakti bersihkan kamar, buang tumpukan kardus",
				outcomes: [{
					result: "Kardus dan sampah lama dibuang. Capek, tapi kamar jadi lega dan {name} sadar pentingnya rapi.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: 18
						},
						{
							t: "stress",
							to: "subject",
							v: 3
						},
						{
							t: "bond",
							to: "subject",
							v: 2,
							kind: "bersih_bareng"
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} tidur pakai kaus kaki dan topi, kecoa dibiarkan beranak. Kamar makin kotor.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -12
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "stress",
					to: "subject",
					v: 5
				}
			]
		}
	},
	{
		id: "tikus_plafon_malam",
		cat: "perbaikan",
		weight: 6,
		cooldown: 50,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			room: { cleanBelow: 60 }
		},
		boost: [{
			world: { roomCleanBelow: 40 },
			mult: 1.6
		}, {
			tenant: { habit: "masak_di_kamar" },
			mult: 1.4
		}],
		text: "{bu}, tiap malam ada suara grusak-grusuk di plafon {room}, dan tadi pagi tikus lewat depan pintu. Roti saya digigit!",
		choices: [
			{
				label: "Pasang jebakan lem dan umpan",
				cost: 5e4,
				outcomes: [{
					w: 3,
					result: "Dua tikus got tertangkap. {name} jijik tapi lega, tinggal buang bangkainya.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: 4
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "chain",
							id: "tikus_plafon_malam_lanjut",
							days: 5
						}
					]
				}, {
					w: 2,
					result: "Tikusnya pintar, umpan habis jebakan kosong. Malam berikutnya masih ribut.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -4
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "chain",
							id: "tikus_plafon_malam_lanjut",
							days: 4
						}
					]
				}]
			},
			{
				label: "Panggil tukang untuk tutup lubang plafon dan pipa",
				cost: 5e5,
				outcomes: [{
					result: "Tukang tambal semua celah pakai semen dan kawat kasa. Sarang tikus ketahuan, bersih-bersih sekalian.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 8
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: 10
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						}
					]
				}]
			},
			{
				label: "Titip kucing tetangga warung buat patroli",
				outcomes: [{
					result: "Kucing oren dikasih sarden semalaman. Tikus kabur... tapi kucingnya betah nongkrong di kamar {name}.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 1
						},
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "kucing_pengusir_tikus"
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: -3
						}
					]
				}]
			}
		],
		ignore: {
			result: "Tikus pesta di plafon sampai kabel digigit. {name} nggak bisa tidur dan mulai ragu betah di sini.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -8
				},
				{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -10
				},
				{
					t: "sat",
					to: "subject",
					v: -10
				},
				{
					t: "stress",
					to: "subject",
					v: 6
				}
			]
		}
	},
	{
		id: "tikus_plafon_malam_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 2,
		text: "{bu}, tikusnya balik, malah bawa teman! Lampu di {room} tiba-tiba berkedip, kayaknya kabel plafon ada yang digigit.",
		choices: [{
			label: "Panggil tukang listrik, periksa kabel",
			cost: 35e4,
			outcomes: [{
				result: "Kabel yang rusak diganti dan dilindungi pipa. Aman dari korslet, {name} lega.",
				fx: [
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: 10
					},
					{
						t: "sat",
						to: "subject",
						v: 5
					},
					{
						t: "bond",
						to: "subject",
						v: 3,
						kind: "listrik_aman"
					}
				]
			}]
		}, {
			label: "Lakban dulu, besok baru dilihat",
			outcomes: [{
				w: 3,
				result: "Lakban bertahan, lampu normal. Rejeki nomplok kali ini.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: -2
				}, {
					t: "sat",
					to: "subject",
					v: -1
				}]
			}, {
				w: 1,
				result: "Percik api kecil muncul tengah malam, untung langsung dipadamkan. {name} ketakutan dan kesal banget.",
				fx: [
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: -12
					},
					{
						t: "sat",
						to: "subject",
						v: -12
					},
					{
						t: "stress",
						to: "subject",
						v: 10
					},
					{
						t: "rep",
						v: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Lampu mati total dan ada bau gosong. {name} tidur di teras malam itu.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -10
			}, {
				t: "sat",
				to: "subject",
				v: -10
			}]
		}
	},
	{
		id: "rayap_lemari_kamar",
		cat: "perbaikan",
		weight: 5,
		cooldown: 80,
		world: { roomCondBelow: 60 },
		subject: {
			tenant: true,
			room: { condBelow: 60 }
		},
		boost: [{
			world: { season: "hujan" },
			mult: 1.4
		}],
		text: "{bu}, lemari di {room} berserbuk halus di bawahnya, terus ada jalur tanah di dinding. Kayaknya rayap deh, {bu}.",
		choices: [
			{
				label: "Panggil jasa anti rayap, injeksi tanah dan kayu",
				cost: 15e5,
				outcomes: [{
					result: "Petugas bor dan injeksi cairan. Garansi setahun. Mahal, tapi kayu-kayu terselamatkan.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 15
						},
						{
							t: "sat",
							to: "subject",
							v: 5
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Semprot obat rayap eceran dan jemur kayu",
				cost: 15e4,
				outcomes: [{
					w: 2,
					result: "Rayap tampaknya hilang, lemari dijemur sehari penuh. Semoga tahan lama.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 5
					}, {
						t: "chain",
						id: "rayap_lemari_kamar_lanjut",
						days: 21
					}]
				}, {
					w: 2,
					result: "Koloni di tembok malah menyebar ke pintu dan kusen. Obat eceran tak sampai ke sarangnya.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -6
						},
						{
							t: "sat",
							to: "subject",
							v: -4
						},
						{
							t: "chain",
							id: "rayap_lemari_kamar_lanjut",
							days: 14
						}
					]
				}]
			},
			{
				label: "Ganti lemari kayu dengan lemari plastik murah",
				cost: 55e4,
				outcomes: [{
					result: "Lemari plastik diganti. Kamar jadi kinclong meski beda gaya. {name} oke-oke aja, yang penting aman.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 6
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Rayap makin ganas, pintu kamar sampai keropos. {name} mulai nggak percaya sama bangunan ini.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -15
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "rayap_lemari_kamar_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 4,
		text: "{bu}, rayapnya muncul lagi di {room}. Laron beterbangan tiap sore, bahkan masuk mi instan saya. Mohon ditangani serius.",
		choices: [{
			label: "Akhirnya panggil jasa rayap profesional",
			cost: 18e5,
			outcomes: [{
				result: "Kali ini langsung ke sarangnya. Rayap lenyap dan laron tidak muncul lagi.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 18
				}, {
					t: "sat",
					to: "subject",
					v: 6
				}]
			}]
		}, {
			label: "Beri diskon sewa sebulan sebagai maaf, tangani nanti",
			cost: 4e5,
			outcomes: [{
				result: "{name} setuju dengan syarat dibenerin bulan depan. Rayap tetap berkeliaran pelan-pelan.",
				fx: [
					{
						t: "sat",
						to: "subject",
						v: 3
					},
					{
						t: "promise",
						days: 14
					},
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: -4
					}
				]
			}]
		}],
		ignore: {
			result: "Rayap merambah ke kasur dan rangka tempat tidur. Kamar jadi tidak layak ditempati.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -20
				},
				{
					t: "sat",
					to: "subject",
					v: -12
				},
				{
					t: "leave",
					to: "subject",
					reason: "tidak_betah"
				}
			]
		}
	},
	{
		id: "tokek_di_langit_kamar",
		cat: "perbaikan",
		weight: 4,
		cooldown: 70,
		world: { minTenants: 1 },
		subject: { tenant: true },
		text: "{bu}, ada tokek besar banget di dinding kamar {room}! Suaranya bikin kaget tiap tengah malam. \"Tokek... tokek...\" Saya nggak bisa tidur.",
		choices: [
			{
				label: "Bantu usir pakai sapu dan tangga",
				outcomes: [{
					w: 3,
					result: "Tokek keluar lewat jendela setelah dikejar. {name} tertawa dan nonton sambil bawa gorengan.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "usir_tokek_bareng"
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}, {
					w: 1,
					result: "Tokeknya cabut ekor dan loncat ke baju {name}. Kamar riuh teriakan.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 6
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Biarkan, tokek itu pemakan nyamuk",
				outcomes: [{
					result: "Tokek tetap di dinding. Nyamuk berkurang, tapi {name} tak tenang dengan suara dari plafon.",
					fx: [{
						t: "stress",
						to: "subject",
						v: 4
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Ganti kamar sementara sampai tokek pergi",
				outcomes: [{
					result: "{name} bersyukur diberi tempat lain walau ribet pindahan barang dua kali.",
					fx: [
						{
							t: "stress",
							to: "subject",
							v: 1
						},
						{
							t: "sat",
							to: "subject",
							v: 2
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: -5
						}
					]
				}]
			}
		],
		ignore: {
			result: "{name} tidur pakai earphone volume penuh dan bangun dengan mata panda.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 5
			}, {
				t: "sat",
				to: "subject",
				v: -5
			}]
		}
	},
	{
		id: "lampu_lorong_kedip_mati",
		cat: "perbaikan",
		weight: 8,
		cooldown: 35,
		world: { minTenants: 1 },
		from: "system",
		text: "Lampu lorong lantai dua berkedip-kedip lalu mati total. Anak kost turun tangga sambil nyalain senter HP. Rawan kepeleset, {bu}.",
		choices: [{
			label: "Ganti lampu LED baru, beli satu kardus",
			cost: 12e4,
			outcomes: [{
				result: "Lampu baru terang benderang, lorong seperti lobi hotel melati. Penghuni tersenyum.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "room",
					to: "all",
					field: "condition",
					v: 2
				}]
			}]
		}, {
			label: "Pasang bohlam sisa dari gudang",
			outcomes: [{
				w: 3,
				result: "Bohlamnya redup kekuningan tapi cukup. Sedikit suram, wkwk.",
				fx: [{
					t: "sat",
					to: "all",
					v: 1
				}]
			}, {
				w: 1,
				result: "Bohlam lama pecah di tangan. Sedikit pecahan, tangga kotor dan malam makin gelap.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -4
				}, {
					t: "sat",
					to: "all",
					v: -3
				}]
			}]
		}],
		ignore: {
			result: "Lorong gelap sampai ada yang ketabrak jemuran. Banyak yang ngomel, tapi cuma bisa pasrah.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}, {
				t: "stress",
				to: "all",
				v: 2
			}]
		}
	},
	{
		id: "pintu_kamar_macet_lembap",
		cat: "perbaikan",
		weight: 6,
		cooldown: 50,
		world: { minTenants: 1 },
		subject: {
			tenant: true,
			room: { condBelow: 75 }
		},
		boost: [{
			world: { season: "hujan" },
			mult: 1.5
		}],
		text: "{bu}, pintu kamar {room} macet, nggak bisa dibuka kalau nggak ditendang. Kayunya mengembang. Tadi hampir telat kerja, {bu}.",
		choices: [{
			label: "Panggil tukang kayu, serut dan ganti engsel",
			cost: 2e5,
			outcomes: [{
				result: "Pintu diserut, engsel dilumasi. Buka tutup mulus lagi, {name} ketawa lega.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 8
				}, {
					t: "sat",
					to: "subject",
					v: 4
				}]
			}]
		}, {
			label: "Gosok pakai lilin dan ampelas sendiri",
			cost: 2e4,
			outcomes: [{
				w: 2,
				result: "Lumayan lancar, cuma agak berdecit. {name} bilang yang penting bisa dibuka.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 3
				}]
			}, {
				w: 2,
				result: "Kebablasan ampelas, pintu jadi ada celah besar. Angin malam masuk dan {name} nggak nyaman.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: -4
				}, {
					t: "sat",
					to: "subject",
					v: -4
				}]
			}]
		}],
		ignore: {
			result: "{name} terpaksa lompat lewat jendela sekali dua kali. Mood-nya amblas.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "room",
				to: "subject",
				field: "condition",
				v: -3
			}]
		}
	},
	{
		id: "kran_bocor_tetes_terus",
		cat: "perbaikan",
		weight: 7,
		cooldown: 40,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			room: { bathroom: "dalam" }
		},
		text: "{bu}, kran wastafel di {room} netes terus, tik tik tik dari semalam. Takutnya tagihan PDAM naik, {bu}. Mohon dicek.",
		choices: [
			{
				label: "Ganti kran baru, beli di toko bangunan",
				cost: 9e4,
				outcomes: [{
					result: "Kran diganti dalam lima belas menit. Tagihan air aman dan {name} apresiasi kecepatan.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 4
					}, {
						t: "sat",
						to: "subject",
						v: 3
					}]
				}]
			},
			{
				label: "Ganti karet sil sendiri",
				cost: 5e3,
				outcomes: [{
					w: 3,
					result: "Karet sil baru terpasang pas, tetesan berhenti. Murah meriah!",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 3
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}, {
					w: 1,
					result: "Ulirnya aus, air nyembur ke baju. Akhirnya tetap harus ganti kran.",
					fx: [{
						t: "money",
						v: -9e4
					}, {
						t: "sat",
						to: "subject",
						v: -2
					}]
				}]
			},
			{
				label: "Suruh {name} tutup rapat saja tiap habis pakai",
				outcomes: [{
					result: "Tetes air berkurang tapi masih ada. Tagihan membengkak pelan-pelan.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -3
					}, {
						t: "money",
						v: -6e4
					}]
				}]
			}
		],
		ignore: {
			result: "Tetes air terus, lantai licin berlumut. Tagihan PDAM naik sedikit.",
			fx: [{
				t: "money",
				v: -8e4
			}, {
				t: "sat",
				to: "subject",
				v: -4
			}]
		}
	},
	{
		id: "wifi_putus_ngejob",
		cat: "perbaikan",
		weight: 7,
		cooldown: 45,
		world: { minTenants: 2 },
		subject: { tenant: { habit: "kerja_online" } },
		boost: [{
			tenant: { occupation: ["freelancer"] },
			mult: 1.3
		}],
		text: "{bu}, WiFi mati dari subuh. Saya ada rapat online jam sembilan! Lampu modem merah semua, ISP juga susah dihubungi.",
		choices: [
			{
				label: "Telepon teknisi ISP, minta kunjungan hari ini",
				cost: 15e4,
				outcomes: [{
					result: "Teknisi datang siang, kabel fiber yang digigit tikus diganti. WiFi hidup, {name} lega banget.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "bond",
						to: "subject",
						v: 3,
						kind: "wifi_pulih"
					}]
				}]
			},
			{
				label: "Restart modem dan tunggu ISP sendiri",
				outcomes: [{
					w: 3,
					result: "Setelah restart tiga kali dan komplain, WiFi balik jam dua siang. {name} ngomel tapi selamat.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -2
					}, {
						t: "stress",
						to: "subject",
						v: 3
					}]
				}, {
					w: 2,
					result: "WiFi baru pulih besok. {name} ketinggalan rapat dan tampak sangat jengkel.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -8
						},
						{
							t: "stress",
							to: "subject",
							v: 6
						},
						{
							t: "chain",
							id: "wifi_putus_ngejob_lanjut",
							days: 5
						}
					]
				}]
			},
			{
				label: "Beri uang pulsa hotspot sebagai ganti",
				cost: 5e4,
				outcomes: [{
					result: "{name} tertolong pakai kuota. Santai dan senyum, tapi tetap minta WiFi cepat diperbaiki.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 2
					}, {
						t: "bond",
						to: "subject",
						v: 2,
						kind: "pulsa_darurat"
					}]
				}]
			}
		],
		ignore: {
			result: "{name} pindah kerja ke kafe sambil nulis ulasan jelek tentang WiFi kost di grup chat.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -7
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "wifi_putus_ngejob_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 3,
		text: "{bu}, WiFi udah dua kali mati bulan ini. Saya kerja remote, kalau begini terus saya nyari kost yang internetnya stabil.",
		choices: [{
			label: "Pasang paket WiFi lebih cepat dan router baru",
			cost: 5e5,
			outcomes: [{
				result: "Paket upgrade dan router mesh dipasang. Sinyal nyampe pojok kamar mandi. {name} puas.",
				fx: [
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "wifi_ditingkatkan"
					},
					{
						t: "rep",
						v: 1
					}
				]
			}]
		}, {
			label: "Minta {name} sabar, janji cek ISP",
			outcomes: [{
				result: "{name} setuju menunggu seminggu. Kalau meleset, dia nggak segan pindah.",
				fx: [{
					t: "sat",
					to: "subject",
					v: -3
				}, {
					t: "promise",
					days: 7
				}]
			}]
		}],
		ignore: {
			result: "{name} diam-diam sudah tanya-tanya kost lain yang WiFi-nya kencang.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -8
			}, {
				t: "leave",
				to: "subject",
				reason: "tidak_betah"
			}]
		}
	},
	{
		id: "kasur_kutu_busuk_gatal",
		cat: "perbaikan",
		weight: 4,
		cooldown: 90,
		world: { roomCleanBelow: 45 },
		subject: {
			tenant: true,
			room: { cleanBelow: 50 }
		},
		boost: [{
			tenant: { trait: "jorok" },
			mult: 1.5
		}],
		text: "{bu}, badan saya biduran semua gara-gara tidur di kasur {room}. Ada bintik darah di sprei dan kayaknya kutu busuk. Gatalnya nggak ketulungan.",
		choices: [
			{
				label: "Ganti kasur dan semprot pest control",
				cost: 9e5,
				outcomes: [{
					result: "Kasur lama diangkut, kamar disemprot. Dua hari bau obat, tapi bersih total.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 14
						},
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: 15
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						}
					]
				}]
			},
			{
				label: "Jemur kasur sehari penuh dan cuci sprei air panas",
				cost: 3e4,
				outcomes: [{
					w: 2,
					result: "Terik matahari bantu banget. Kutu-kutu mati dan gatalnya reda.",
					fx: [{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 8
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 2,
					result: "Hujan turun mendadak, kasur basah lagi dan bau apek. Kutu masih bersembunyi.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "cleanliness",
							v: -4
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "chain",
							id: "kasur_kutu_busuk_gatal_lanjut",
							days: 6
						}
					]
				}]
			},
			{
				label: "Tidur sementara di kursi ruang tamu, urus nanti",
				outcomes: [{
					result: "{name} tidur di sofa lorong dengan wajah muram. Gatalnya agak berkurang tapi rasa dihargainya juga.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "stress",
							to: "subject",
							v: 4
						},
						{
							t: "chain",
							id: "kasur_kutu_busuk_gatal_lanjut",
							days: 7
						}
					]
				}]
			}
		],
		ignore: {
			result: "Kutu menyebar ke kamar sebelah. Dua penghuni terpaksa dioles salep dan menggerutu.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -10
				},
				{
					t: "sat",
					to: "subject",
					v: -9
				},
				{
					t: "sat",
					to: "neighbors",
					v: -4
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "kasur_kutu_busuk_gatal_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 3,
		text: "{bu}, kutu busuknya balik. Badan saya merah-merah lagi, bahkan dua teman bilang kamar saya ketularan bau obat. Tolong tegas, {bu}.",
		choices: [{
			label: "Ganti kasur dan fumigasi lengkap sekarang",
			cost: 11e5,
			outcomes: [{
				result: "Kali ini tuntas. Kasur dibuang, kamar difumigasi dan ditutup sehari. {name} berterima kasih.",
				fx: [
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: 14
					},
					{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 20
					},
					{
						t: "sat",
						to: "subject",
						v: 8
					},
					{
						t: "bond",
						to: "subject",
						v: 5,
						kind: "masalah_kutu_tuntas"
					}
				]
			}]
		}, {
			label: "Tawarkan pindah kamar dan potong sewa seminggu",
			cost: 15e4,
			outcomes: [{
				result: "{name} setuju pindah. Masalah selesai buat dia, tapi kamar lama perlu dibereskan nanti.",
				fx: [{
					t: "sat",
					to: "subject",
					v: 3
				}, {
					t: "room",
					to: "subject",
					field: "cleanliness",
					v: -6
				}]
			}]
		}],
		ignore: {
			result: "{name} menahan gatal beberapa hari lalu bilang mau cari kost lain yang lebih higienis.",
			fx: [
				{
					t: "sat",
					to: "subject",
					v: -12
				},
				{
					t: "leave",
					to: "subject",
					reason: "tidak_betah"
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "jendela_pecah_kena_bola",
		cat: "perbaikan",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 1 },
		subject: {
			tenant: true,
			room: { floor: 1 }
		},
		text: "Prang! Kaca jendela {room} pecah kena bola anak-anak main di gang. Pecahan sampai ke kasur. Untung saya lagi nggak di kamar, {bu}.",
		choices: [
			{
				label: "Ganti kaca baru, tukang kaca langganan",
				cost: 35e4,
				outcomes: [{
					result: "Kaca baru dipasang dan dilapisi kaca film. {name} senang kamarnya makin adem.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 8
					}, {
						t: "sat",
						to: "subject",
						v: 4
					}]
				}]
			},
			{
				label: "Tempel plastik dan lakban dulu",
				cost: 3e4,
				outcomes: [{
					result: "Jendela tampak kumuh, nyamuk bebas masuk. {name} tidur pakai selimut tebal.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -3
						},
						{
							t: "sat",
							to: "subject",
							v: -5
						},
						{
							t: "promise",
							days: 7
						}
					]
				}]
			},
			{
				label: "Tagih ke orang tua anak-anak itu",
				outcomes: [{
					w: 2,
					result: "Orang tuanya minta maaf dan ganti separuh biaya sambil bawa gorengan. Tetangga akur lagi.",
					fx: [
						{
							t: "money",
							v: 175e3
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 5
						}
					]
				}, {
					w: 2,
					result: "Ibunya malah tersinggung dan gosip di warung soal kost kita yang galak. Anaknya takut main di sekitar sini.",
					fx: [{
						t: "rep",
						v: -1
					}, {
						t: "sat",
						to: "subject",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Kaca dibiarkan pecah dan angin hujan masuk kamar. {name} kesal setengah mati.",
			fx: [{
				t: "room",
				to: "subject",
				field: "condition",
				v: -6
			}, {
				t: "sat",
				to: "subject",
				v: -8
			}]
		}
	},
	{
		id: "plafon_jebol_jatuh",
		cat: "perbaikan",
		weight: 4,
		cooldown: 90,
		world: {
			season: "hujan",
			roomCondBelow: 50
		},
		subject: {
			tenant: true,
			room: { condBelow: 50 }
		},
		boost: [{
			world: { roomCondBelow: 35 },
			mult: 1.7
		}],
		text: "Bruk! Sebagian plafon {room} ambrol kena air hujan, debunya nyebar! Untung nggak kena kepala. {bu}, ini gawat!",
		choices: [
			{
				label: "Panggil tukang pasang plafon gipsum baru",
				cost: 18e5,
				outcomes: [{
					result: "Plafon diganti total dan dicat putih. Kamar tampak seperti baru, {name} jadi betah.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 25
						},
						{
							t: "sat",
							to: "subject",
							v: 8
						},
						{
							t: "bond",
							to: "subject",
							v: 5,
							kind: "plafon_diperbaiki"
						}
					]
				}]
			},
			{
				label: "Tambal triplek dan cat ulang",
				cost: 4e5,
				outcomes: [{
					w: 3,
					result: "Tambalan triplek cukup rapi dan kuat. Hemat dan beres.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: 10
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 1,
					result: "Triplek lembap kena rembesan, jebol lagi dua minggu kemudian.",
					fx: [{
						t: "room",
						to: "subject",
						field: "condition",
						v: -6
					}, {
						t: "sat",
						to: "subject",
						v: -6
					}]
				}]
			},
			{
				label: "Pindahkan {name} ke kamar kosong dulu",
				outcomes: [{
					result: "{name} pindah malam itu. Kamar lamanya dikunci sampai ada dana buat dibenerin.",
					fx: [
						{
							t: "sat",
							to: "subject",
							v: 1
						},
						{
							t: "promise",
							days: 12
						},
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: -2
						}
					]
				}]
			}
		],
		ignore: {
			result: "Puing plafon dibiarkan di lantai, {name} menyapu sendiri sambil mengumpat. Kamar makin hancur.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -14
				},
				{
					t: "sat",
					to: "subject",
					v: -10
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "lantai_kamar_mandi_licin_lumut",
		cat: "perbaikan",
		weight: 6,
		cooldown: 60,
		world: { minTenants: 2 },
		subject: {
			tenant: true,
			room: { bathroom: "dalam" }
		},
		boost: [{
			world: { roomCleanBelow: 50 },
			mult: 1.4
		}, {
			tenant: { minAge: 40 },
			mult: 1.5
		}],
		text: "{bu}, lantai kamar mandi {room} licin parah, berlumut hijau. Tadi saya sempat kepleset, untung tangan masih sempat pegang tembok.",
		choices: [
			{
				label: "Sikat lumut, pasang keset anti selip",
				cost: 1e5,
				outcomes: [{
					result: "Lantai bersih dan keset karet dipasang. {name} bilang makasih dan nggak khawatir lagi.",
					fx: [{
						t: "room",
						to: "subject",
						field: "cleanliness",
						v: 10
					}, {
						t: "sat",
						to: "subject",
						v: 4
					}]
				}]
			},
			{
				label: "Tutup lantai dengan keramik anti selip",
				cost: 75e4,
				outcomes: [{
					result: "Keramik baru dipasang. Tampilan kamar mandi naik kelas, tapi dana terkuras.",
					fx: [
						{
							t: "room",
							to: "subject",
							field: "condition",
							v: 12
						},
						{
							t: "sat",
							to: "subject",
							v: 6
						},
						{
							t: "rep",
							v: 1
						}
					]
				}]
			},
			{
				label: "Kasih saran saja, minta hati-hati",
				outcomes: [{
					w: 3,
					result: "{name} ikut hati-hati dan mengepel sendiri tiap hari. Tidak ada yang cedera.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -2
					}]
				}, {
					w: 1,
					result: "{name} terpeleset dan keseleo. Sakit beberapa hari dan kecewa karena merasa diabaikan.",
					fx: [
						{
							t: "sick",
							to: "subject",
							days: 4
						},
						{
							t: "sat",
							to: "subject",
							v: -10
						},
						{
							t: "bond",
							to: "subject",
							v: -6,
							kind: "cedera_licin"
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Kamar mandi tetap licin. {name} mandi sambil pegang dinding, tak enak dilihat.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -6
			}, {
				t: "stress",
				to: "subject",
				v: 3
			}]
		}
	},
	{
		id: "septic_tank_penuh_meluap",
		cat: "perbaikan",
		weight: 3,
		cooldown: 150,
		expire: 2,
		world: {
			minTenants: 3,
			minDay: 30
		},
		from: "system",
		text: "Bau menyengat dari halaman belakang, kloset di lantai bawah susah menyiram. Kayaknya septic tank penuh. Tetangga sebelah sudah melirik curiga.",
		choices: [{
			label: "Panggil mobil sedot WC",
			cost: 8e5,
			outcomes: [{
				result: "Truk sedot WC datang pagi. Bau menusuk sebentar, lalu hilang. Tetangga akhirnya tenang.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 6
					},
					{
						t: "sat",
						to: "all",
						v: 3
					},
					{
						t: "rep",
						v: 1
					},
					{
						t: "chain",
						id: "septic_tank_penuh_meluap_lanjut",
						days: 30
					}
				]
			}]
		}, {
			label: "Tawar-tawar ke jasa sedot keliling gang",
			cost: 5e5,
			outcomes: [{
				w: 2,
				result: "Dapat harga miring, kerja bersih. Penghuni terkesan juragannya jago nawar.",
				fx: [{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: 5
				}, {
					t: "sat",
					to: "all",
					v: 2
				}]
			}, {
				w: 2,
				result: "Sedotannya setengah-setengah, dua hari kemudian bau lagi. Kamu harus bayar tukang lain.",
				fx: [
					{
						t: "money",
						v: -6e5
					},
					{
						t: "sat",
						to: "all",
						v: -4
					},
					{
						t: "rep",
						v: -1
					}
				]
			}]
		}],
		ignore: {
			result: "Kotoran meluap ke selokan, RT datang menegur. Para penghuni malu dan jijik.",
			fx: [
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -20
				},
				{
					t: "sat",
					to: "all",
					v: -9
				},
				{
					t: "rep",
					v: -2
				}
			]
		}
	},
	{
		id: "septic_tank_penuh_meluap_lanjut",
		cat: "perbaikan",
		chain: true,
		weight: 1,
		expire: 5,
		from: "system",
		text: "Tukang sedot WC bilang tangki kost sudah lapuk dan sebaiknya direhab. Kalau terus ditunda bisa bocor ke tanah dan berimbas ke sumur tetangga.",
		choices: [{
			label: "Rehab septic tank sekarang",
			cost: 35e5,
			outcomes: [{
				result: "Septic tank baru, lebih besar dan rapat. Masalah bau mereda dan tetangga senang.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "condition",
						v: 8
					},
					{
						t: "sat",
						to: "all",
						v: 4
					},
					{
						t: "rep",
						v: 2
					}
				]
			}]
		}, {
			label: "Tunda, minggu depan atau bulan depan lagi",
			outcomes: [{
				w: 3,
				result: "Masih aman beberapa waktu, uang kas aman. Tapi masalahnya pasti balik.",
				fx: [{
					t: "stress",
					to: "all",
					v: 1
				}]
			}, {
				w: 1,
				result: "Retakan bocor ke selokan, RT datang menegur dan kamu didenda.",
				fx: [
					{
						t: "money",
						v: -7e5
					},
					{
						t: "rep",
						v: -2
					},
					{
						t: "sat",
						to: "all",
						v: -5
					}
				]
			}]
		}],
		ignore: {
			result: "Tangki tak diurus, makin lapuk. Tetangga mulai berbisik soal bau dari kost.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "sat",
				to: "all",
				v: -5
			}]
		}
	},
	{
		id: "dispenser_korslet_dapur",
		cat: "perbaikan",
		weight: 6,
		cooldown: 60,
		world: { minTenants: 2 },
		subject: { tenant: true },
		text: "{bu}, dispenser di dapur bersama nyetrum waktu saya mau ambil air panas! Hampir kejut. Tolong dicek sebelum ada korban, {bu}.",
		choices: [
			{
				label: "Beli dispenser baru",
				cost: 45e4,
				outcomes: [{
					result: "Dispenser baru dipasang, air panas dingin siap. Anak kost memuji juragannya perhatian.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "bond",
						to: "subject",
						v: 3,
						kind: "dispenser_diganti"
					}]
				}]
			},
			{
				label: "Servis di tukang elektronik",
				cost: 12e4,
				outcomes: [{
					w: 3,
					result: "Cuma kabel kupas. Dibereskan dan aman lagi.",
					fx: [{
						t: "sat",
						to: "all",
						v: 1
					}]
				}, {
					w: 1,
					result: "Ternyata elemennya sudah bocor dan nyetrum lagi minggu depan. Rejeki ketiban musibah.",
					fx: [{
						t: "money",
						v: -3e5
					}, {
						t: "sat",
						to: "subject",
						v: -4
					}]
				}]
			},
			{
				label: "Cabut saja, pakai air galon dan termos",
				outcomes: [{
					result: "Dispenser dicabut. Anak kost saling sindir soal air panas, tapi aman dari kejutan.",
					fx: [{
						t: "sat",
						to: "all",
						v: -3
					}, {
						t: "stress",
						to: "subject",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Tak ada yang berani pegang dispenser, tapi ada yang kena kejut ringan. Ngomel di grup.",
			fx: [{
				t: "sat",
				to: "all",
				v: -5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "mesin_cuci_mati_ngadat",
		cat: "perbaikan",
		weight: 6,
		cooldown: 60,
		world: { minTenants: 3 },
		subject: { tenant: true },
		boost: [{
			world: { season: "hujan" },
			mult: 1.3
		}],
		text: "{bu}, mesin cuci bersama mati tengah bilas, airnya nggak mau keluar, baju saya numpuk basah. Besok harus pakai seragam, {bu}!",
		choices: [
			{
				label: "Servis mesin cuci ke teknisi",
				cost: 25e4,
				outcomes: [{
					result: "Teknisi ganti pompa buang. Mesin menderu lagi, antrean cucian lancar.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "room",
						to: "all",
						field: "condition",
						v: 1
					}]
				}]
			},
			{
				label: "Beli mesin cuci baru, lebih awet",
				cost: 22e5,
				outcomes: [{
					result: "Mesin cuci baru dibongkar, penghuni berbaris mau coba. Penghuni bersorak, kas menjerit.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: 6
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "bond",
							to: "subject",
							v: 3,
							kind: "mesin_cuci_baru"
						}
					]
				}]
			},
			{
				label: "Saran ke laundry kiloan di gang sementara",
				outcomes: [{
					w: 3,
					result: "Laundry kiloan murah, cepat dan wangi. Penghuni oke-oke aja.",
					fx: [{
						t: "sat",
						to: "all",
						v: -1
					}, {
						t: "tenantCash",
						to: "subject",
						v: -25e3
					}]
				}, {
					w: 2,
					result: "Antrean panjang dan ada baju yang tertukar. {name} ngomel di grup.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -5
						},
						{
							t: "sat",
							to: "subject",
							v: -3
						},
						{
							t: "rep",
							v: -1
						}
					]
				}]
			}
		],
		ignore: {
			result: "Jemuran tak cukup menampung cucian tangan. Banyak yang kesal dan bau apek kecium di lorong.",
			fx: [{
				t: "sat",
				to: "all",
				v: -6
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -4
			}]
		}
	},
	{
		id: "colokan_korslet_percik",
		cat: "perbaikan",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 1 },
		subject: {
			tenant: true,
			room: { condBelow: 70 }
		},
		boost: [{
			world: { roomCondBelow: 45 },
			mult: 1.6
		}],
		text: "Tadi colokan di {room} berpercik dan bau gosong! Saya langsung cabut semua. Tolong periksa, {bu}, saya takut kebakaran.",
		choices: [{
			label: "Panggil tukang listrik, ganti stop kontak dan kabel",
			cost: 3e5,
			outcomes: [{
				result: "Tukang listrik ganti colokan dan cek instalasi seluruh kamar. {name} sangat lega.",
				fx: [
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: 10
					},
					{
						t: "sat",
						to: "subject",
						v: 6
					},
					{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "listrik_aman"
					}
				]
			}]
		}, {
			label: "Ganti steker sendiri pakai kabel roll",
			cost: 4e4,
			outcomes: [{
				w: 2,
				result: "Colokan baru bekerja baik. Selamat, juragan jago DIY.",
				fx: [{
					t: "room",
					to: "subject",
					field: "condition",
					v: 3
				}, {
					t: "sat",
					to: "subject",
					v: 1
				}]
			}, {
				w: 2,
				result: "Kabelnya kepanasan, MCB lagi-lagi turun. {name} makin takut.",
				fx: [
					{
						t: "room",
						to: "subject",
						field: "condition",
						v: -4
					},
					{
						t: "sat",
						to: "subject",
						v: -6
					},
					{
						t: "stress",
						to: "subject",
						v: 5
					}
				]
			}]
		}],
		ignore: {
			result: "Colokan dibiarkan, {name} pakai colokan di ruang tengah. Bau gosong masih tercium.",
			fx: [
				{
					t: "room",
					to: "subject",
					field: "condition",
					v: -6
				},
				{
					t: "sat",
					to: "subject",
					v: -8
				},
				{
					t: "stress",
					to: "subject",
					v: 5
				}
			]
		}
	},
	{
		id: "kunci_kamar_hilang_ketinggalan",
		cat: "perbaikan",
		weight: 7,
		cooldown: 35,
		expire: 1,
		world: { minTenants: 1 },
		subject: { tenant: true },
		boost: [{
			tenant: { trait: "boros" },
			mult: 1.2
		}],
		text: "{sorry}, {bu}, kunci kamar {room} saya hilang, kayaknya jatuh pas naik ojol. Dompet dan laptop ada di dalam, saya nggak bisa masuk!",
		choices: [
			{
				label: "Panggil tukang kunci, bongkar paksa",
				cost: 2e5,
				outcomes: [{
					result: "Tukang kunci membuka dan menggantinya. Prosesnya cepat, {name} lega tapi malu.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 3
					}, {
						t: "room",
						to: "subject",
						field: "condition",
						v: 3
					}]
				}]
			},
			{
				label: "Pakai kunci cadangan yang disimpan",
				outcomes: [{
					w: 3,
					result: "Kunci cadangan ada di laci. {name} sampai membungkuk berterima kasih.",
					fx: [{
						t: "bond",
						to: "subject",
						v: 4,
						kind: "kunci_cadangan"
					}, {
						t: "sat",
						to: "subject",
						v: 2
					}]
				}, {
					w: 1,
					result: "Kunci cadangan ternyata tertukar. Sudah buang waktu sejam, akhirnya panggil tukang kunci.",
					fx: [{
						t: "money",
						v: -2e5
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Biarkan {name} nunggu sampai ketemu",
				outcomes: [{
					result: "{name} menunggu di teras hingga malam dan akhirnya ketemu di jok ojol. Mukanya masam.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -6
					}, {
						t: "stress",
						to: "subject",
						v: 6
					}]
				}]
			}
		],
		ignore: {
			result: "{name} tidur di sofa lorong, laptop terkunci. Besok pagi ngomel tentang pelayanan.",
			fx: [{
				t: "sat",
				to: "subject",
				v: -8
			}, {
				t: "stress",
				to: "subject",
				v: 5
			}]
		}
	},
	{
		id: "got_meluap_bau_gang",
		cat: "perbaikan",
		weight: 7,
		cooldown: 50,
		world: { season: "hujan" },
		boost: [{
			world: { roomCleanBelow: 40 },
			mult: 1.3
		}],
		from: "system",
		text: "Got depan kost meluap, airnya hitam dan bau banget. Sampah plastik menyumbat, tetangga mulai saling tuding. Kita yang kena imbas langsung, {bu}.",
		choices: [{
			label: "Bayar petugas kebersihan RT, korek got",
			cost: 25e4,
			outcomes: [{
				result: "Got dikorek dan sampah diangkut. Air mengalir lancar, warga sekitar ikut berterima kasih.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 8
					},
					{
						t: "rep",
						v: 1
					},
					{
						t: "sat",
						to: "all",
						v: 3
					}
				]
			}]
		}, {
			label: "Ajak penghuni dan tetangga kerja bakti",
			outcomes: [{
				w: 3,
				result: "Kerja bakti rame, gorengan dan es teh dibagi. Gang jadi guyub, tetangga baik sama anak kost.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 10
					},
					{
						t: "bond",
						to: "all",
						v: 4,
						kind: "kerja_bakti_got"
					},
					{
						t: "stress",
						to: "all",
						v: 2
					}
				]
			}, {
				w: 1,
				result: "Cuma tiga orang yang datang. Got masih setengah tersumbat dan semua capek mengomel.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 3
					},
					{
						t: "sat",
						to: "all",
						v: -3
					},
					{
						t: "stress",
						to: "all",
						v: 3
					}
				]
			}]
		}],
		ignore: {
			result: "Got meluap makin parah masuk ke teras kost. Bau dan nyamuk jadi bahan pergunjingan.",
			fx: [
				{
					t: "room",
					to: "all",
					field: "cleanliness",
					v: -12
				},
				{
					t: "sat",
					to: "all",
					v: -6
				},
				{
					t: "rep",
					v: -1
				}
			]
		}
	},
	{
		id: "antena_tv_ruang_tengah_goyang",
		cat: "perbaikan",
		weight: 5,
		cooldown: 50,
		world: { minTenants: 3 },
		from: "system",
		text: "TV di ruang tengah semutan terus, gambarnya pecah. Anak-anak mau nonton bola malam ini. Kayaknya antena atap geser kena angin.",
		choices: [{
			label: "Panggil tukang antena, atur ulang parabola",
			cost: 2e5,
			outcomes: [{
				result: "Tukang antena naik atap dan menyetel arah. Gambar jernih, ruang tengah ramai nonton bareng.",
				fx: [{
					t: "sat",
					to: "all",
					v: 4
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "nobar"
				}]
			}]
		}, {
			label: "Suruh yang berani naik atap benerin sendiri",
			cost: 3e4,
			outcomes: [{
				w: 2,
				result: "Salah satu penghuni nekat naik atap dan berhasil. Disambut tepuk tangan dan sorakan.",
				fx: [{
					t: "sat",
					to: "all",
					v: 3
				}, {
					t: "bond",
					to: "all",
					v: 3,
					kind: "naik_atap_bareng"
				}]
			}, {
				w: 1,
				result: "Genteng pecah kena injak dan TV tetap burem. Wkwk tapi sia-sia.",
				fx: [
					{
						t: "room",
						to: "all",
						field: "condition",
						v: -3
					},
					{
						t: "sat",
						to: "all",
						v: -3
					},
					{
						t: "money",
						v: -15e4
					}
				]
			}]
		}],
		ignore: {
			result: "Nobar batal, anak-anak menggerutu dan pindah nonton di warung kopi.",
			fx: [{
				t: "sat",
				to: "all",
				v: -4
			}]
		}
	}
]);
// src/data/events/sosial.ts
/** Kejadian sosial: tetangga, RT/RW, kampung, dan preman gang. */
var sosial_default = defineEvents([
	{
		id: "sosial_tetangga_komplain_berisik",
		cat: "sosial",
		weight: 6,
		cooldown: 40,
		world: { minTenants: 2 },
		subject: { tenant: true },
		boost: [{
			tenant: { habit: "musik_keras" },
			mult: 2
		}, {
			tenant: { habit: "main_gitar_malam" },
			mult: 1.8
		}],
		from: "Bu Retno (rumah sebelah)",
		text: "{bu} {sorry}, tadi malam kamar {room} berisik banget sampai lewat jam 12. Cucu saya jadi nggak bisa tidur. Tolong ditegur ya.",
		choices: [
			{
				label: "Tegur {name} dengan tegas, kasih aturan jam tenang",
				outcomes: [{
					w: 3,
					result: "{name} minta maaf dan janji pakai headset. Bu Retno puas, tapi {name} agak merasa dihakimi.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "subject",
						v: -4
					}]
				}, {
					w: 1,
					result: "{name} malah ngambek: \"Kan saya bayar kost, {bu}.\" Suasana jadi dingin beberapa hari.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -8
					}, {
						t: "bond",
						to: "subject",
						v: -5,
						kind: "ditegur_keras"
					}]
				}]
			},
			{
				label: "Antar sepiring pisang goreng ke Bu Retno sambil minta maaf",
				cost: 25e3,
				outcomes: [{
					result: "Bu Retno luluh. \"Ya sudah, tapi diatur ya, {bu}.\" Hubungan baik dengan tetangga terjaga.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}]
			},
			{
				label: "Bilang \"Iya nanti dicek\" lalu lupa",
				outcomes: [{
					result: "Keluhan tak ditindaklanjuti. Bu Retno ngomel ke ibu-ibu lain dan nama kost ikut jelek.",
					fx: [{
						t: "rep",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Pesan Bu Retno cuma di-read. Besoknya dia ngadu ke Pak RT soal kost yang berisik.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "flag",
				key: "x_rt_catat_berisik",
				days: 30
			}]
		}
	},
	{
		id: "sosial_tetangga_komplain_sampah_jemuran",
		cat: "sosial",
		weight: 5,
		cooldown: 50,
		world: { minTenants: 2 },
		boost: [{
			world: { roomCleanBelow: 40 },
			mult: 1.8
		}],
		from: "Pak Darto (tetangga)",
		text: "{bu}, kantong sampah kost numpuk di depan pagar saya, terus jemuran anak kost nyampe ke pohon mangga saya. Tolong dirapikan ya.",
		choices: [
			{
				label: "Bikin tempat sampah dan tali jemur di atap",
				cost: 35e4,
				outcomes: [{
					result: "Tong sampah baru dipasang, jemuran pindah ke rooftop. Pak Darto sampai bilang terima kasih.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "room",
						to: "all",
						field: "cleanliness",
						v: 10
					}]
				}]
			},
			{
				label: "Minta anak kost buang sampah ke TPS tiap pagi",
				outcomes: [{
					w: 2,
					result: "Anak kost nurut, gang lebih bersih. Cuma ada yang nyeletuk \"emangnya saya petugas kebersihan\".",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: -3
					}]
				}, {
					w: 2,
					result: "Dua hari rajin, setelah itu balik lagi numpuk. Pak Darto mulai sinis.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Bilang itu tanggung jawab petugas kebersihan RT",
				outcomes: [{
					result: "Pak Darto diam tapi jelas tidak puas. Dia mulai cerita ke warga lain.",
					fx: [{
						t: "rep",
						v: -2
					}]
				}]
			}
		],
		ignore: {
			result: "Sampah makin menggunung, tikus mulai lewat. Warga gang ramai membicarakan kost.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "room",
				to: "all",
				field: "cleanliness",
				v: -8
			}]
		}
	},
	{
		id: "sosial_pak_rt_cek_ktp_iuran",
		cat: "sosial",
		weight: 6,
		cooldown: 60,
		world: { minTenants: 3 },
		from: "Pak RT",
		text: "{bu}, Pak RT mampir ya. Mau data ulang penghuni kost sama tagih iuran keamanan bulan ini. Fotokopi KTP anak-anak sudah lengkap belum?",
		choices: [
			{
				label: "Serahkan data lengkap dan bayar iuran",
				cost: 15e4,
				outcomes: [{
					result: "Pak RT senang karena administrasi kost rapi. \"Kost ini tertib,\" katanya sambil minum teh.",
					fx: [{
						t: "rep",
						v: 2
					}]
				}]
			},
			{
				label: "Kasih data, tapi iuran minta dicicil bulan depan",
				outcomes: [{
					w: 3,
					result: "Pak RT maklum, cuma dicatat dulu. Bulan depan harus dibayar dobel.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "money",
						v: -75e3
					}]
				}, {
					w: 1,
					result: "Pak RT agak kecut: \"Kost lain nggak pernah nunggak, lho.\" Nama kost sedikit tercoreng.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Bilang data penghuni itu privasi, nggak mau kasih",
				outcomes: [{
					result: "Pak RT tersinggung dan pulang tanpa banyak bicara. Penghuni ikut cemas dicurigai.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "stress",
						to: "all",
						v: 4
					}]
				}]
			}
		],
		ignore: {
			result: "Pak RT nunggu lama di depan pagar lalu pergi. Besoknya dia titip pesan lewat penjaga warung: \"Kost-nya kok susah ditemui.\"",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_sumbangan_agustusan",
		cat: "sosial",
		weight: 8,
		cooldown: 100,
		world: { season: "agustusan" },
		from: "Panitia 17-an (Mas Joko)",
		text: "Permisi {bu}, kami panitia lomba 17-an RW. Mohon partisipasinya buat hadiah lomba panjat pinang dan balap karung ya. Seikhlasnya.",
		choices: [
			{
				label: "Sumbang Rp500 ribu plus spanduk kost dipasang",
				cost: 5e5,
				outcomes: [{
					result: "Nama kost tertulis di spanduk panitia dan disebut di pengeras suara. Warga senyum ke anak kost.",
					fx: [{
						t: "rep",
						v: 3
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Sumbang Rp150 ribu saja",
				cost: 15e4,
				outcomes: [{
					result: "Panitia mencatat dengan sopan. Tidak ada yang komplain, tidak ada yang memuji.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Ikutkan anak kost jadi peserta lomba, tanpa sumbangan uang",
				outcomes: [{
					w: 2,
					result: "Anak kost ikut tarik tambang dan juara dua! Seru, kost jadi makin kompak.",
					fx: [{
						t: "bond",
						to: "all",
						v: 5,
						kind: "lomba_agustusan"
					}, {
						t: "sat",
						to: "all",
						v: 4
					}]
				}, {
					w: 1,
					result: "Cuma sedikit yang mau ikut, panitia menganggap kost pelit.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Panitia nggak dapat jawaban. Pas lomba, kost jadi bahan omongan \"yang nggak peduli kampung\".",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "sosial_giliran_ronda",
		cat: "sosial",
		weight: 6,
		cooldown: 45,
		world: { minTenants: 2 },
		from: "Pak Sunarto (koordinator ronda)",
		text: "Malam {bu}, giliran ronda malam Jumat jatah kost ya. Satu orang cukup, boleh ganti uang ronda Rp100 ribu kalau nggak sempat.",
		choices: [
			{
				label: "Ikut ronda sendiri semalaman",
				outcomes: [{
					w: 3,
					result: "Ngopi sama bapak-bapak sampai subuh. Capek, tapi warga jadi kenal dan hormat.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}, {
					w: 1,
					result: "Malah ketiduran di pos dan jadi bahan ledekan warga seminggu penuh.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "stress",
						to: "all",
						v: 3
					}]
				}]
			},
			{
				label: "Bayar uang ronda Rp100 ribu",
				cost: 1e5,
				outcomes: [{
					result: "Uang diterima tanpa komentar. Aman, tidak ada yang protes.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Suruh anak kost bergiliran ronda",
				outcomes: [{
					result: "Anak kost kaget dapat tugas dadakan. Ada yang mengomel, tapi pos ronda terisi.",
					fx: [
						{
							t: "sat",
							to: "all",
							v: -5
						},
						{
							t: "rep",
							v: 1
						},
						{
							t: "stress",
							to: "all",
							v: 4
						}
					]
				}]
			}
		],
		ignore: {
			result: "Pos ronda kosong dan ada kabar ayam tetangga hilang. Pak Sunarto mencatat kost tidak hadir.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "sosial_warga_tegur_tamu_lawan_jenis",
		cat: "sosial",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 2 },
		subject: { tenant: true },
		boost: [{
			tenant: { habit: "bawa_tamu" },
			mult: 3
		}],
		from: "Bu Haji Surti (warga)",
		text: "{bu}, saya lihat {name} sering bawa tamu lawan jenis sampai larut. Warga mulai membicarakan. Tolong diatur, ya.",
		choices: [
			{
				label: "Bicara baik-baik dengan {name} soal aturan jam bertamu",
				outcomes: [{
					w: 3,
					result: "{name} paham dan sepakat tamu hanya di ruang depan sampai jam 9. Bu Haji tenang.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}, {
					w: 1,
					result: "{name} sensi: \"Itu pacar saya, {bu}.\" Obrolan canggung, tapi aturan tetap berlaku.",
					fx: [{
						t: "sat",
						to: "subject",
						v: -7
					}, {
						t: "bond",
						to: "subject",
						v: -4,
						kind: "urusan_pribadi"
					}]
				}]
			},
			{
				label: "Bela {name}: \"Itu urusan pribadi penghuni, Bu\"",
				outcomes: [{
					result: "{name} lega dan makin loyal. Bu Haji pulang dengan wajah masam dan gosipnya jalan terus.",
					fx: [
						{
							t: "bond",
							to: "subject",
							v: 6,
							kind: "dibela_juragan"
						},
						{
							t: "rep",
							v: -2
						},
						{
							t: "chain",
							id: "sosial_tamu_gosip_menyebar",
							days: 6
						}
					]
				}]
			},
			{
				label: "Pasang aturan baru: tamu lawan jenis dilarang masuk kamar",
				outcomes: [{
					result: "Aturan ditempel di pintu. Warga puas, tapi beberapa penghuni mengeluh terlalu ketat.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "sat",
						to: "all",
						v: -6
					}]
				}]
			}
		],
		ignore: {
			result: "Tak ada tanggapan. Gosip tentang {name} menyebar di arisan dan {name} sendiri jadi canggung keluar kamar.",
			fx: [{
				t: "rep",
				v: -2
			}, {
				t: "stress",
				to: "subject",
				v: 5
			}]
		}
	},
	{
		id: "sosial_tamu_gosip_menyebar",
		cat: "sosial",
		chain: true,
		weight: 1,
		from: "Bu Haji Surti (warga)",
		text: "{bu}, ternyata gosip soal tamu {name} sudah ke mana-mana. Ada ibu-ibu yang bilang kost ini \"nggak bener\". Mau diapakan?",
		choices: [{
			label: "Undang Bu Haji ngopi dan jelaskan langsung",
			cost: 4e4,
			outcomes: [{
				result: "Setelah ngobrol sambil makan kue, Bu Haji berbalik meluruskan gosip ke ibu-ibu lain.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "subject",
					v: 3
				}]
			}]
		}, {
			label: "Biarkan, nanti juga reda",
			outcomes: [{
				w: 1,
				result: "Gosip reda sendiri setelah ada berita baru di gang.",
				fx: [{
					t: "rep",
					v: 1
				}]
			}, {
				w: 2,
				result: "Makin liar. {name} sampai pamit karena nggak nyaman.",
				fx: [{
					t: "rep",
					v: -2
				}, {
					t: "leave",
					to: "subject",
					reason: "tidak_betah"
				}]
			}]
		}],
		ignore: {
			result: "Gosip terus bergulir. {name} jadi pendiam dan jarang keluar kamar.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 6
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_preman_minta_uang_keamanan",
		cat: "sosial",
		weight: 4,
		cooldown: 70,
		world: { minTenants: 3 },
		from: "Bang Jago",
		text: "Selamat sore, {bu}. Saya yang jaga gang ini. Kost {bu} aman kan selama ini? Ya wajarlah ada uang keamanan Rp300 ribu sebulan.",
		choices: [
			{
				label: "Bayar saja biar tenang",
				cost: 3e5,
				outcomes: [{
					result: "Bang Jago tersenyum, menepuk bahu, lalu pergi. Dia pasti balik lagi.",
					fx: [{
						t: "stress",
						to: "all",
						v: 2
					}, {
						t: "chain",
						id: "sosial_preman_minta_uang_lagi",
						days: 10
					}]
				}]
			},
			{
				label: "Tolak dan lapor ke Pak RT",
				outcomes: [{
					w: 2,
					result: "Pak RT menegur Bang Jago. Dia mundur, tapi menatap tajam ke kost.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "chain",
						id: "sosial_preman_dendam_gang",
						days: 7
					}]
				}, {
					w: 1,
					result: "Pak RT cuma bilang \"sabar ya, kita bicarakan\". Anak kost jadi was-was.",
					fx: [{
						t: "stress",
						to: "all",
						v: 5
					}, {
						t: "chain",
						id: "sosial_preman_dendam_gang",
						days: 5
					}]
				}]
			},
			{
				label: "Tawar Rp100 ribu sambil kasih kopi",
				cost: 1e5,
				outcomes: [{
					w: 2,
					result: "Bang Jago ketawa dan setuju. \"Ya sudah, kita sahabat.\" Sementara aman.",
					fx: [{
						t: "stress",
						to: "all",
						v: 1
					}]
				}, {
					w: 1,
					result: "Bang Jago tersinggung ditawar. Dia ambil uangnya dan bilang bakal balik.",
					fx: [{
						t: "stress",
						to: "all",
						v: 4
					}, {
						t: "chain",
						id: "sosial_preman_minta_uang_lagi",
						days: 6
					}]
				}]
			}
		],
		ignore: {
			result: "Pesan tak dibalas. Bang Jago nongkrong di depan kost sore itu dan penghuni jadi resah.",
			fx: [{
				t: "stress",
				to: "all",
				v: 5
			}, {
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_preman_minta_uang_lagi",
		cat: "sosial",
		chain: true,
		weight: 1,
		from: "Bang Jago",
		text: "{bu}, ada keperluan mendadak nih. Tambahin Rp500 ribu ya buat \"kas keamanan khusus\". Kan kemarin udah akrab.",
		choices: [{
			label: "Bayar lagi, malas ribut",
			cost: 5e5,
			outcomes: [{
				result: "Uang pindah tangan. Bang Jago senang dan jadi makin sering mampir.",
				fx: [{
					t: "stress",
					to: "all",
					v: 3
				}, {
					t: "flag",
					key: "x_preman_langganan",
					days: 60
				}]
			}]
		}, {
			label: "Tolak, lapor Pak RT dan Babinsa",
			outcomes: [{
				result: "Babinsa datang ke gang dan Bang Jago tiba-tiba sopan. Anak kost menyalami {bu}.",
				fx: [{
					t: "rep",
					v: 2
				}, {
					t: "sat",
					to: "all",
					v: 4
				}]
			}]
		}],
		ignore: {
			result: "Bang Jago menunggu di warung depan, membuat anak kost nggak enak keluar masuk.",
			fx: [{
				t: "stress",
				to: "all",
				v: 5
			}]
		}
	},
	{
		id: "sosial_preman_dendam_gang",
		cat: "sosial",
		chain: true,
		weight: 1,
		from: "Penghuni kost (grup WA)",
		text: "Pak/Bu, tadi ada orang suruhan Bang Jago mondar-mandir sambil nendang pagar. Motor kami juga digeser-geser. Gimana nih?",
		choices: [{
			label: "Pasang lampu terang dan minta ronda perhatikan kost",
			cost: 25e4,
			outcomes: [{
				result: "Lampu sorot terpasang, ronda lewat tiap jam. Gangguan berhenti.",
				fx: [{
					t: "rep",
					v: 1
				}, {
					t: "stress",
					to: "all",
					v: -3
				}]
			}]
		}, {
			label: "Datangi Bang Jago, berdamai dengan Rp200 ribu",
			cost: 2e5,
			outcomes: [{
				result: "Bang Jago menerima dengan gengsi. Kost dibiarkan, tapi harga dirimu agak turun.",
				fx: [{
					t: "rep",
					v: -1
				}, {
					t: "stress",
					to: "all",
					v: -2
				}]
			}]
		}],
		ignore: {
			result: "Gangguan berlanjut seminggu. Anak kost pulang malam penuh cemas.",
			fx: [{
				t: "stress",
				to: "all",
				v: 6
			}, {
				t: "sat",
				to: "all",
				v: -5
			}]
		}
	},
	{
		id: "sosial_razia_ktp_satpol",
		cat: "sosial",
		weight: 4,
		cooldown: 80,
		world: { minTenants: 3 },
		from: "system",
		text: "Ada razia KTP dan pendataan penduduk pendatang di gang. Petugas Satpol PP dan Kelurahan keliling kost satu per satu.",
		choices: [
			{
				label: "Kumpulkan semua KTP, dampingi petugas",
				outcomes: [{
					w: 3,
					result: "Semua KTP lengkap, petugas mengangguk puas. Kost dinilai tertib.",
					fx: [{
						t: "rep",
						v: 2
					}]
				}, {
					w: 1,
					result: "Satu penghuni ternyata KTP-nya kadaluarsa dan kena teguran, meski kost aman.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "stress",
						to: "all",
						v: 4
					}]
				}]
			},
			{
				label: "Beri \"uang rokok\" supaya cepat selesai",
				cost: 2e5,
				outcomes: [{
					result: "Petugas pergi cepat. Penghuni lega, tapi ada yang melihat dan bisik-bisik soal kost.",
					fx: [{
						t: "stress",
						to: "all",
						v: -2
					}, {
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Bilang penghuni lagi pada keluar semua",
				outcomes: [{
					result: "Petugas meninggalkan surat panggilan dan mencatat kost. Besok harus ke kelurahan.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "money",
						v: -5e4
					}]
				}]
			}
		],
		ignore: {
			result: "Petugas masuk sendiri dan menemukan beberapa penghuni tanpa KTP. Kost didenda dan jadi omongan.",
			fx: [
				{
					t: "money",
					v: -3e5
				},
				{
					t: "rep",
					v: -2
				},
				{
					t: "stress",
					to: "all",
					v: 6
				}
			]
		}
	},
	{
		id: "sosial_bapak_rw_mampir",
		cat: "sosial",
		weight: 5,
		cooldown: 70,
		world: { minRep: 20 },
		from: "Pak RW",
		text: "Selamat siang {bu}. Saya Pak RW, kebetulan lewat. Boleh mampir lihat-lihat kost, sambil ngobrol soal program RW untuk kebersihan gang?",
		choices: [
			{
				label: "Persilakan masuk, suguhi teh dan gorengan",
				cost: 3e4,
				outcomes: [{
					result: "Pak RW puas dan cerita ke warga bahwa kost ini ramah. Ada yang titip tanya info kamar kosong.",
					fx: [{
						t: "rep",
						v: 2
					}]
				}]
			},
			{
				label: "Terima di teras saja, sambil minta bantuan lampu jalan",
				outcomes: [{
					w: 2,
					result: "Pak RW mencatat permintaan lampu jalan. Dua minggu kemudian gang jadi lebih terang.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}, {
					w: 1,
					result: "Pak RW malah minta {bu} jadi donatur tetap RW tiap bulan. Awkward.",
					fx: [{
						t: "money",
						v: -1e5
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Bilang sedang sibuk, minta datang lain kali",
				outcomes: [{
					result: "Pak RW mengangguk sopan, tapi catatan \"kurang ramah\" mungkin terselip di kepalanya.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Pak RW menunggu sebentar lalu pergi. Katanya ke tetangga, \"yang punya kost sulit dihubungi\".",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_ajakan_arisan_ibu_ibu",
		cat: "sosial",
		weight: 5,
		cooldown: 90,
		from: "Bu Marni (ketua arisan)",
		text: "{bu}, ikut arisan RT yuk! Iurannya Rp100 ribu per bulan, kocokan tiap tanggal 10. Sekalian kenalan sama warga biar kost makin dikenal.",
		choices: [
			{
				label: "Ikut arisan, siap setor tiap bulan",
				cost: 1e5,
				outcomes: [{
					w: 3,
					result: "Ikut kocokan pertama kena gorengan dan gosip hangat. Warga mulai akrab, orang tanya soal kost.",
					fx: [{
						t: "rep",
						v: 2
					}]
				}, {
					w: 1,
					result: "Ada anggota arisan yang lari bawa uang. Kamu ikut rugi.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "money",
						v: -2e5
					}]
				}]
			},
			{
				label: "Tolak halus, alasan nggak ada waktu",
				outcomes: [{
					result: "Bu Marni maklum. Tapi tiap ibu-ibu ketemu, kamu dianggap \"orang kost yang jarang gaul\".",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			},
			{
				label: "Titip anak kost yang rajin untuk mewakili",
				outcomes: [{
					result: "Anak kost senang diajak, tapi lama-lama jadi dekat ibu-ibu dan sering digoda soal jodoh.",
					fx: [{
						t: "bond",
						to: "all",
						v: 3,
						kind: "wakil_arisan"
					}, {
						t: "rep",
						v: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Ajakan arisan tidak dijawab. Bu Marni mencatat kamu bukan orang yang suka kumpul.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_kerja_bakti_kampung",
		cat: "sosial",
		weight: 6,
		cooldown: 60,
		world: {
			weekend: true,
			minTenants: 2
		},
		from: "Pak RT",
		text: "Minggu pagi ada kerja bakti bersihin selokan dan cat pos ronda. Warga diharapkan ikut, termasuk anak kost. Mulai jam 7 ya!",
		choices: [
			{
				label: "Ajak semua anak kost ikut kerja bakti",
				outcomes: [{
					w: 3,
					result: "Kerja bareng warga, ketawa-ketiwi, dapat nasi bungkus. Anak kost akrab dengan tetangga.",
					fx: [
						{
							t: "rep",
							v: 3
						},
						{
							t: "bond",
							to: "all",
							v: 4,
							kind: "kerja_bakti_kampung"
						},
						{
							t: "stress",
							to: "all",
							v: 3
						}
					]
				}, {
					w: 1,
					result: "Beberapa anak kost ngeluh capek dan malas, tapi tetap ikut. Warga tetap senang.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "sat",
						to: "all",
						v: -4
					}]
				}]
			},
			{
				label: "Kirim satu wakil dan titip konsumsi",
				cost: 8e4,
				outcomes: [{
					result: "Wakil kost ikut, konsumsi diterima dengan senang. Cukup untuk menjaga nama baik.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Bilang anak kost libur, mau istirahat",
				outcomes: [{
					result: "Warga lihat anak kost masih tidur saat mereka berkeringat. Komentar sinis beredar.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Tidak ada wakil kost. Warga mengira kost tidak peduli lingkungan.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "sosial_iuran_kematian_warga",
		cat: "sosial",
		weight: 4,
		cooldown: 75,
		from: "Pak RT",
		text: "Innalillahi, salah satu warga gang kita meninggal dunia. Ada iuran takziah seikhlasnya dan lelayu di rumah duka malam ini.",
		choices: [
			{
				label: "Beri Rp200 ribu dan datang melayat",
				cost: 2e5,
				outcomes: [{
					result: "Keluarga duka berterima kasih. Warga menilai kost punya empati dan kepedulian.",
					fx: [{
						t: "rep",
						v: 3
					}]
				}]
			},
			{
				label: "Sumbang Rp50 ribu dan titip pesan duka",
				cost: 5e4,
				outcomes: [{
					result: "Iuran diterima dengan baik. Cukup sopan meski tidak berkesan.",
					fx: [{
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Ajak anak kost bantu angkat kursi dan tenda",
				outcomes: [{
					result: "Anak kost bantu persiapan sampai tengah malam. Warga mengingat kebaikan itu lama.",
					fx: [
						{
							t: "rep",
							v: 3
						},
						{
							t: "stress",
							to: "all",
							v: 4
						},
						{
							t: "bond",
							to: "all",
							v: 3,
							kind: "bantu_duka"
						}
					]
				}]
			}
		],
		ignore: {
			result: "Kost tidak datang dan tidak menyumbang. Beberapa warga menggumam soal kost yang dingin.",
			fx: [{
				t: "rep",
				v: -3
			}]
		}
	},
	{
		id: "sosial_undangan_hajatan_warga",
		cat: "sosial",
		weight: 5,
		cooldown: 60,
		from: "Bu Yuli (warga)",
		text: "Saya mau mantu anak sulung Sabtu ini. {bu} dan anak-anak kost saya undang ya, kecil-kecilan saja di rumah, ada soto dan es buah.",
		choices: [
			{
				label: "Datang membawa amplop Rp150 ribu",
				cost: 15e4,
				outcomes: [{
					result: "Acara hangat, kenyang soto, kenal banyak warga. Bu Yuli senang sekali.",
					fx: [{
						t: "rep",
						v: 2
					}, {
						t: "stress",
						to: "all",
						v: -3
					}]
				}]
			},
			{
				label: "Titip kado dan salam saja lewat anak kost",
				cost: 5e4,
				outcomes: [{
					result: "Bu Yuli paham. Anak kost pulang bawa berkat nasi kotak dan senyum lebar.",
					fx: [{
						t: "sat",
						to: "all",
						v: 3
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Tidak datang, ada urusan lain",
				outcomes: [{
					result: "Bu Yuli kecewa, tapi tidak berkata apa-apa. Beberapa warga mencatat ketidakhadiran.",
					fx: [{
						t: "rep",
						v: -1
					}]
				}]
			}
		],
		ignore: {
			result: "Undangan tak dijawab. Di hari acara kost sepi, Bu Yuli mengira kalian tidak peduli.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	},
	{
		id: "sosial_pengajian_lingkungan_numpang",
		cat: "sosial",
		weight: 4,
		cooldown: 90,
		world: { minTenants: 2 },
		from: "Ustaz Salim (pengurus musala)",
		text: "{bu}, pengajian bulanan lingkungan mau pinjam teras dan ruang tamu kost karena musala renovasi. Sekitar 20 orang, mulai habis Isya.",
		choices: [
			{
				label: "Izinkan dan sediakan air mineral serta kipas tambahan",
				cost: 8e4,
				outcomes: [{
					result: "Pengajian berlangsung tertib. Warga berterima kasih dan memuji keramahan kost.",
					fx: [
						{
							t: "rep",
							v: 3
						},
						{
							t: "sat",
							to: "all",
							v: -2
						},
						{
							t: "room",
							to: "all",
							field: "cleanliness",
							v: -5
						}
					]
				}]
			},
			{
				label: "Izinkan hanya di teras, ruang dalam tertutup",
				outcomes: [{
					result: "Teras kepenuhan dan agak berisik, tapi privasi penghuni aman. Warga maklum.",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 1
					}]
				}]
			},
			{
				label: "Tolak halus karena penghuni perlu istirahat",
				outcomes: [{
					result: "Ustaz Salim paham, tapi ada ibu-ibu yang kecewa dan berkomentar di grup WA lingkungan.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			}
		],
		ignore: {
			result: "Tak ada jawaban, pengajian pindah ke rumah warga lain. Kost dicap kurang akrab.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_anak_tetangga_main_ke_kost",
		cat: "sosial",
		weight: 5,
		cooldown: 50,
		world: { minTenants: 2 },
		subject: { tenant: true },
		boost: [{
			tenant: { trait: "ramah" },
			mult: 1.8
		}],
		from: "Bu Tuti (tetangga)",
		text: "{bu}, anak saya si Dimas sering main ke kost, katanya betah di kamar {room}. Takut ganggu {name}. Boleh dibatasi atau gimana?",
		choices: [
			{
				label: "Biarkan, anak kecil seneng lihat anak kost",
				outcomes: [{
					w: 3,
					result: "{name} malah akrab, ajarin Dimas gambar. Bu Tuti titip makanan buat {name}.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 5
					}, {
						t: "rep",
						v: 1
					}]
				}, {
					w: 1,
					result: "Dimas mainan bola di lorong dan memecahkan pot. Bu Tuti minta maaf, tapi suasana kikuk.",
					fx: [{
						t: "room",
						to: "all",
						field: "condition",
						v: -3
					}, {
						t: "sat",
						to: "subject",
						v: -3
					}]
				}]
			},
			{
				label: "Atur jam main Dimas, hanya sore di teras",
				outcomes: [{
					result: "Bu Tuti setuju. Aturan jelas, Dimas senang, {name} tetap punya privasi.",
					fx: [{
						t: "sat",
						to: "subject",
						v: 2
					}, {
						t: "rep",
						v: 1
					}]
				}]
			},
			{
				label: "Larang Dimas masuk kost sama sekali",
				outcomes: [{
					result: "Bu Tuti tersinggung. \"Padahal cuma anak-anak,\" katanya, dan hubungan jadi renggang.",
					fx: [{
						t: "rep",
						v: -2
					}, {
						t: "sat",
						to: "subject",
						v: 1
					}]
				}]
			}
		],
		ignore: {
			result: "Tak ada keputusan. Dimas terus main, {name} sesekali pasrah tapi mulai lelah.",
			fx: [{
				t: "stress",
				to: "subject",
				v: 4
			}]
		}
	},
	{
		id: "sosial_pungli_ormas_sumbangan",
		cat: "sosial",
		weight: 5,
		cooldown: 60,
		world: { minTenants: 2 },
		from: "Pria Berseragam Loreng (Pagar Depan)",
		text: "{bu}, ada tiga pria berseragam ormas berdiri di depan pagar sambil bawa map tebal: \"Permisi bos, kami dari Forum Warga Peduli Wilayah mau silaturahmi & minta partisipasi uang keamanan bulanan Rp 150.000.\"",
		choices: [
			{
				label: "Beri uang damai Rp 100.000 + 2 bungkus rokok",
				cost: 135e3,
				outcomes: [{
					result: "Mereka tersenyum lebar dan menempelkan stiker ormas di pagar: \"Aman bos, kalau ada apa-apa kontak kita.\"",
					fx: [{
						t: "rep",
						v: 1
					}, {
						t: "sat",
						to: "all",
						v: 1
					}]
				}]
			},
			{
				label: "Ajak bicara tegas: \"Kami sudah bayar iuran resmi ke RT & Polsek\"",
				outcomes: [{
					w: 2,
					result: "Melihat juragan tidak gentar dan bawa nama aparat, mereka berpamitan sambil menggerutu pelan. Uang kas selamat!",
					fx: [{
						t: "rep",
						v: 2
					}]
				}, {
					w: 1,
					result: "Mereka mendengus sinis. Malamnya ada suara knalpot bising digeber di depan gang.",
					fx: [{
						t: "stress",
						to: "all",
						v: 4
					}]
				}]
			},
			{
				label: "Hubungi Babinsa / Bhabinkamtibmas setempat",
				outcomes: [{
					result: "Pak Babinsa datang naik motor trail. Oknum ormas langsung salim cium tangan dan bubar jalan. Reputasi kost naik!",
					fx: [{
						t: "rep",
						v: 3
					}, {
						t: "sat",
						to: "all",
						v: 3
					}]
				}]
			}
		],
		ignore: {
			result: "Pintu pagar ditutup tanpa jawaban. Mereka menendang kaleng di jalan sebelum pergi.",
			fx: [{
				t: "rep",
				v: -1
			}]
		}
	},
	{
		id: "sosial_razia_satpol_pp_tertib_kost",
		cat: "sosial",
		weight: 4,
		cooldown: 75,
		world: { minTenants: 3 },
		from: "Pak RT & Petugas Ketertiban",
		text: "{bu}, ada sidak gabungan penertiban administrasi kependudukan & ketertiban kost dari kelurahan. Mereka meminta data buku tamu dan memeriksa KTP seluruh penghuni.",
		choices: [
			{
				label: "Sambut hangat, hidangkan kopi, dan tunjukkan buku data penghuni",
				cost: 2e4,
				outcomes: [{
					result: "Petugas terkesan dengan kerapian administrasi kost {bu}. \"Kost ini jadi percontohan di RW kita,\" puji Pak RT.",
					fx: [{
						t: "rep",
						v: 4
					}, {
						t: "sat",
						to: "all",
						v: 2
					}]
				}]
			},
			{
				label: "Dampingi anak kost yang belum sempat lapor KTP & jamin ke petugas",
				outcomes: [{
					result: "Ada anak kost yang panik karena KTP ketinggalan di kampung, tapi {bu} pasang badan menjamin. Seluruh anak kost merasa sangat dilindungi!",
					fx: [{
						t: "sat",
						to: "all",
						v: 6
					}, {
						t: "rep",
						v: 2
					}]
				}]
			},
			{
				label: "Biarkan petugas keliling sendiri mengetuk tiap pintu kamar",
				outcomes: [{
					result: "Pemeriksaan selesai, tapi beberapa anak kost merasa kaget dan terganggu saat istirahat siang.",
					fx: [{
						t: "sat",
						to: "all",
						v: -4
					}]
				}]
			}
		],
		ignore: {
			result: "Pemeriksaan berjalan canggung dan petugas memberi catatan peringatan administratif ke kost.",
			fx: [{
				t: "rep",
				v: -2
			}]
		}
	}
]);
// src/data/events/index.ts
/** Semua kejadian. Tambah berkas konten baru dengan mengimpornya di sini. */
const ALL_EVENTS = [
	...inti_default,
	...perbaikan_default,
	...alam_default,
	...sosial_default,
	...keamanan_default,
	...ekonomi_default,
	...penghuni_a_default,
	...penghuni_b_default,
	...musiman_default,
	...langka_default,
	...hubungan_default,
	...cerita_default,
	...aturan_default,
	...harian_a_default,
	...harian_b_default,
	...ekspansi_default
];
const EVENT_BY_ID = Object.fromEntries(ALL_EVENTS.map((e) => [e.id, e]));
// src/data/flags.ts
const FLAGS = {
	banjir: {
		prospectMult: .3,
		cleanPerDay: -1.5,
		stressPerDay: .8
	},
	mati_listrik: {
		satPerDay: -1.5,
		stressPerDay: .8
	},
	air_krisis: {
		waterMult: 1.8,
		satPerDay: -.8
	},
	polusi: { stressPerDay: .6 },
	viral: { prospectMult: 2.5 },
	promo: { prospectMult: 1.5 },
	hoax_kost: { prospectMult: .5 },
	saingan_diskon: { prospectMult: .75 },
	listrik_naik: { electricityMult: 1.12 },
	kost_akrab: { satPerDay: .25 },
	kost_tegang: {
		satPerDay: -.25,
		stressPerDay: .3
	}
};
const LOAN_BY_ID = Object.fromEntries([
	{
		id: "bank",
		icon: "🏦",
		rate: .0092,
		terms: [
			12,
			24,
			36
		],
		fee: .01,
		minCredit: 40,
		minRep: 40,
		base: 1e7,
		perCredit: 12e5
	},
	{
		id: "koperasi",
		icon: "🤝",
		rate: .018,
		terms: [6, 12],
		fee: 0,
		minCredit: 20,
		minRep: 0,
		base: 8e6,
		perCredit: 24e4
	},
	{
		id: "pinjol",
		icon: "📲",
		rate: .25,
		terms: [1],
		fee: 0,
		minCredit: 0,
		minRep: 0,
		base: 5e6,
		perCredit: 0
	}
].map((l) => [l.id, l]));
/** Cicilan tetap (anuitas) per bulan. Untuk 1 bulan: pokok + bunga. */
function annuity(principal, rate, months) {
	if (months <= 1) return Math.round(principal * (1 + rate));
	const f = Math.pow(1 + rate, -months);
	return Math.round(principal * rate / (1 - f));
}
// src/systems/tenants.ts
function pickTraits(rng, allowNocturnal) {
	const count = rng.weighted([
		[1, 50],
		[2, 35],
		[3, 15]
	]);
	const chosen = [];
	for (let i = 0; i < count; i++) {
		const pool = Object.keys(TRAITS).filter((t) => (allowNocturnal || t !== "nokturnal") && !chosen.includes(t) && !chosen.some((c) => TRAITS[c].conflicts.includes(t) || TRAITS[t].conflicts.includes(c)));
		if (pool.length === 0) break;
		chosen.push(rng.weighted(pool.map((t) => [t, TRAITS[t].weight])));
	}
	return chosen;
}
/** Peluang tiap kebiasaan, dipengaruhi sifat dan pekerjaan. */
function pickHabits(rng, traits, occ, gender) {
	const has = (t) => traits.includes(t);
	const p = {
		bangun_siang: .15 + (has("nokturnal") ? .25 : 0),
		masak_di_kamar: .25 + (has("hemat") ? .1 : 0) + (occ === "mahasiswa" ? .1 : 0),
		bawa_tamu: .12 + (has("ramah") ? .15 : 0) - (has("pendiam") ? .08 : 0),
		kucing_diam_diam: .07,
		merokok: gender === "L" ? .22 : .05,
		main_gitar_malam: .06 + (has("nokturnal") ? .1 : 0),
		kerja_online: occ === "freelancer" ? .7 : occ === "karyawan" ? .12 : occ === "mahasiswa" ? .15 : .03,
		musik_keras: .1 - (has("pendiam") ? .06 : 0) - (has("religius") ? .04 : 0)
	};
	return Object.keys(p).filter((h) => rng.chance(Math.max(0, p[h])));
}
/** Bangun profil penghuni acak. Bila `targetRent` tinggi (≥ Rp 1,8 jt), pendapatan digeser ke segmen atas profesi agar sepadan dengan kelas kamar. */
function generateProfile(rng, state, occMult = {}, targetRent = 0) {
	const region = REGION_BY_ID[rng.weighted(REGIONS.map((r) => [r.id, r.weight]))];
	const occ = OCCUPATION_BY_ID[rng.weighted(OCCUPATIONS.map((o) => [o.id, o.weight * (occMult[o.id] ?? 1)]))];
	const gender = rng.chance(.5) ? "L" : "P";
	const first = rng.pick(region.first[gender]);
	const last = rng.chance(.85) ? ` ${rng.pick(region.last)}` : "";
	const cityIncomeScale = .75 + .25 * cityOf(state).rentMult;
	const loInc = targetRent >= 18e5 ? Math.min(occ.income[1], Math.max(occ.income[0], Math.round(targetRent * 2.25 / cityIncomeScale))) : occ.income[0];
	const income = Math.round(rng.float(loInc, occ.income[1]) * cityIncomeScale / 5e4) * 5e4;
	const diff = DIFFICULTY[state.meta.difficulty];
	const traits = pickTraits(rng, NOCTURNAL_OCCUPATIONS.includes(occ.id));
	const has = (t) => traits.includes(t);
	const schedule = has("nokturnal") ? "nokturnal" : rng.weighted(occ.schedules);
	const reliabilityShift = (has("hemat") ? .1 : 0) - (has("boros") ? .1 : 0);
	return {
		name: `${first}${last}`,
		gender,
		age: rng.int(occ.age[0], occ.age[1]),
		region: region.id,
		religion: rng.weighted(region.religions),
		occupation: occ.id,
		monthlyIncome: income,
		budget: Math.round(income * rng.float(.3, .44) / 1e4) * 1e4,
		payReliability: clamp(rng.float(.46, 1) + occ.reliabilityShift + diff.reliabilityShift + reliabilityShift, .08, 1),
		plannedStayMonths: rng.int(occ.stayMonths[0], occ.stayMonths[1]),
		traits,
		patience: clamp(Math.round(rng.float(25, 90) - (has("pemarah") ? 25 : 0) + (has("religius") ? 5 : 0)), 5, 100),
		compliance: clamp(Math.round(rng.float(35, 95) + (has("religius") ? 10 : 0) - (has("jorok") ? 10 : 0)), 5, 100),
		sociability: clamp(Math.round(rng.float(25, 80) + (has("ramah") ? 20 : 0) - (has("pendiam") ? 25 : 0)), 5, 100),
		habits: pickHabits(rng, traits, occ.id, gender),
		schedule,
		kwhBase: Math.round(rng.float(2.3, 4.3) * 10) / 10
	};
}
/** Anggaran sewa efektif calon penghuni saat ini (sudah disesuaikan inflasi dan reputasi kost). */
function prospectBudget(state, profile) {
	return profile.budget * inflationFactor(state.clock.elapsedDays) * reputationPremium(state);
}
/** Tawaran sewa calon untuk sebuah kamar: harga kamar bila terjangkau, selain itu sebesar anggarannya. */
const prospectOffer = (rent, budget) => rent <= budget ? rent : Math.round(budget / 1e4) * 1e4;
function roomFits(room, gender) {
	return room.type === "campur" || (room.type === "putra" ? gender === "L" : gender === "P");
}
/** Masukkan penghuni ke kamar. Deposit dan sewa bulan pertama dibayar di muka. */
function moveInTenant(state, rng, profile, room, rent, opts = {}) {
	const moveIn = opts.moveIn ?? { ...state.clock.date };
	const id = nextId(state, "ten");
	const tenant = {
		...profile,
		id,
		roomId: room.id,
		rent,
		deposit: rent * ECONOMY.depositMonths,
		cash: Math.max(Math.round(rent * .7), Math.round(profile.monthlyIncome * rng.float(.35, 1))),
		incomeDay: rng.int(1, 28),
		dueDay: Math.min(moveIn.d, 28),
		satisfaction: 70,
		moveIn,
		leaveOn: null,
		leaveReason: null,
		status: "tinggal",
		memories: [],
		revealedHabits: [],
		stress: 30,
		health: 100,
		sickUntil: null,
		pendingIncome: null,
		noiseHeard: 0,
		record: {
			onTime: 0,
			late: 0,
			violations: 0,
			complaints: 0
		},
		rentNotice: null,
		lastRaiseDay: opts.free ? -9999 : state.clock.elapsedDays,
		openViolations: []
	};
	state.tenants[id] = tenant;
	room.tenantId = id;
	if (!opts.free) {
		book(state, {
			kind: "income",
			category: "deposit",
			amount: tenant.deposit,
			note: tenant.name
		});
		book(state, {
			kind: "income",
			category: "sewa",
			amount: rent,
			note: tenant.name
		});
	}
	return tenant;
}
/** Penghuni pergi: lunasi tunggakan dari deposit, kembalikan sisa. */
function settleAndLeave(state, tenant, reason, refund) {
	let deposit = tenant.deposit;
	let writtenOff = 0;
	for (const inv of state.invoices) {
		if (inv.tenantId !== tenant.id || inv.status !== "open") continue;
		const remaining = inv.amount - inv.paid;
		const take = Math.min(deposit, remaining);
		deposit -= take;
		inv.paid += take;
		if (inv.paid >= inv.amount) inv.status = "paid";
		else {
			writtenOff += inv.amount - inv.paid;
			inv.status = "hapus";
		}
	}
	const refunded = refund ? deposit : 0;
	if (refunded > 0) book(state, {
		kind: "expense",
		category: "deposit_kembali",
		amount: refunded,
		note: tenant.name
	});
	const room = tenant.roomId ? findRoom(state, tenant.roomId) : void 0;
	if (room) room.tenantId = null;
	tenant.roomId = null;
	tenant.status = "pindah";
	tenant.leaveReason = reason;
	tenant.deposit = 0;
	return {
		refunded,
		writtenOff
	};
}
const spendRate = (t) => (.022 + (1 - t.payReliability) * .012) * (t.traits.includes("boros") ? 1.25 : t.traits.includes("hemat") ? .8 : 1);
const tenantsSystem = {
	id: "tenants",
	onDay(state, ctx) {
		const date = state.clock.date;
		for (const t of livingTenants(state)) {
			if (date.d === t.incomeDay) {
				const [p, maxDays] = OCCUPATION_BY_ID[t.occupation].incomeDelay;
				const pay = Math.round(t.monthlyIncome * incomeMult(state));
				if (ctx.rng.chance(p * delayMult(state))) t.pendingIncome = {
					amount: pay,
					on: addDays(date, ctx.rng.int(1, maxDays))
				};
				else t.cash += pay;
			}
			if (t.rentNotice && compareDate(date, t.rentNotice.on) >= 0) {
				t.rent = t.rentNotice.rent;
				t.rentNotice = null;
				t.lastRaiseDay = state.clock.elapsedDays;
			}
			if (t.pendingIncome && compareDate(date, t.pendingIncome.on) >= 0) {
				t.cash += t.pendingIncome.amount;
				t.pendingIncome = null;
			}
			const reserve = t.payReliability >= .6 ? t.rent : t.payReliability >= .4 ? Math.round(t.rent * .75) : 0;
			const spend = Math.min(t.monthlyIncome * spendRate(t), Math.max(0, t.cash - reserve));
			t.cash -= spend;
			if (t.status === "pamit" && t.leaveOn && compareDate(date, t.leaveOn) >= 0) {
				const reason = t.leaveReason ?? "pindah_kerja";
				const { refunded } = settleAndLeave(state, t, reason, reason !== "kabur");
				addReview(state, ctx, t, reason);
				onTenantLeft(state, ctx, t);
				pushMessage(state, ctx, {
					from: "Sistem",
					kind: "info",
					textKey: "msg.moved_out",
					params: {
						name: t.name,
						refund: refunded
					}
				});
				if (reason === "lulus" || reason === "menikah") addJournal(state, {
					kind: "penghuni",
					textKey: "journal.tenant_left_good",
					params: {
						name: t.name,
						reason: `reason.${reason}`
					}
				});
				else if (reason === "kabur" || reason === "diusir" || reason === "pindah_saingan") addJournal(state, {
					kind: "penghuni",
					textKey: "journal.tenant_left_bad",
					params: {
						name: t.name,
						reason: `reason.${reason}`
					}
				});
				if (reason === "lulus" || reason === "menikah") state.reputation = clamp(state.reputation + .5, 0, 100);
			}
		}
	},
	onMonthStart(state, ctx) {
		const date = state.clock.date;
		const bu = playerTitle(state);
		for (const t of livingTenants(state)) {
			if (t.status !== "tinggal") continue;
			const lived = monthsBetween(t.moveIn, date);
			if (state.invoices.filter((i) => i.tenantId === t.id && i.status === "open").length >= 2 && t.payReliability < .35 && ctx.rng.chance(.25 * (1 - .5 * staffSkill(state, "satpam")))) {
				t.status = "pamit";
				t.leaveReason = "kabur";
				t.leaveOn = { ...date };
				state.reputation = clamp(state.reputation - 2, 0, 100);
				pushMessage(state, ctx, {
					from: "Sistem",
					kind: "info",
					textKey: "msg.kabur",
					params: {
						name: t.name,
						bu
					}
				});
				continue;
			}
			const golden = !!t.goldenLeaseUntilDay && state.clock.elapsedDays < t.goldenLeaseUntilDay;
			if (golden && t.satisfaction < 68) t.satisfaction = 68;
			let reason = null;
			if (lived >= t.plannedStayMonths) reason = ctx.rng.pick(OCCUPATION_BY_ID[t.occupation].reasons);
			else if (!golden && t.satisfaction < 35 && ctx.rng.chance(.25)) reason = "tidak_betah";
			if (!reason) continue;
			t.status = "pamit";
			t.leaveReason = reason;
			t.leaveOn = addDays(date, ctx.rng.int(10, 24));
			pushMessage(state, ctx, {
				from: t.name,
				kind: "tenant",
				textKey: `msg.notice.${reason}`,
				params: {
					name: t.name,
					bu,
					sorry: REGION_BY_ID[t.region].sorry,
					date: leaveIso(t)
				},
				ref: {
					type: "tenant",
					id: t.id
				}
			});
		}
	}
};
function leaveIso(t) {
	const d = t.leaveOn;
	return d ? `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}` : "";
}
function acceptProspect(state, ctx, prospectId, roomId) {
	const idx = state.prospects.findIndex((p) => p.id === prospectId);
	const p = state.prospects[idx];
	if (!p) return fail("err.prospect_gone");
	if (roomId && roomId !== p.roomId) {
		const alt = findRoom(state, roomId);
		if (!alt || alt.tenantId || alt.renovation) return fail("err.room_taken");
		if (!roomFits(alt, p.profile.gender)) return fail("err.room_type");
		if (state.prospects.some((o) => o.id !== p.id && o.roomId === roomId)) return fail("err.room_reserved");
		const budget = prospectBudget(state, p.profile);
		if (alt.rent > budget * 1.25) return fail("err.over_budget");
		p.roomId = alt.id;
		p.offer = prospectOffer(alt.rent, budget);
	}
	const room = findRoom(state, p.roomId);
	if (!room || room.tenantId) {
		state.prospects.splice(idx, 1);
		return fail("err.room_taken");
	}
	if (room.renovation) return fail("err.room_renovating");
	state.prospects.splice(idx, 1);
	const tenant = moveInTenant(state, ctx.rng, p.profile, room, p.offer);
	pushMessage(state, ctx, {
		from: tenant.name,
		kind: "tenant",
		textKey: "msg.moved_in",
		params: {
			name: tenant.name,
			room: room.name,
			bu: playerTitle(state)
		},
		ref: {
			type: "tenant",
			id: tenant.id
		}
	});
	return OK;
}
function rejectProspect(state, prospectId) {
	const idx = state.prospects.findIndex((p) => p.id === prospectId);
	if (idx < 0) return fail("err.prospect_gone");
	state.prospects.splice(idx, 1);
	return OK;
}
function evictTenant(state, ctx, tenantId) {
	const t = state.tenants[tenantId];
	if (!t || t.status === "pindah") return fail("err.no_tenant");
	if (t.status === "pamit") return fail("err.already_leaving");
	t.status = "pamit";
	t.leaveReason = "diusir";
	t.leaveOn = addDays(state.clock.date, 3);
	state.reputation = clamp(state.reputation - 1, 0, 100);
	addMemory(t, state, "diusir", -10);
	pushMessage(state, ctx, {
		from: t.name,
		kind: "tenant",
		textKey: "msg.evicted",
		params: {
			name: t.name,
			bu: playerTitle(state)
		},
		ref: {
			type: "tenant",
			id: t.id
		}
	});
	return OK;
}
/** Hasil penyaringan penuh (dipakai Kacamata Detektif permanen dari Toko Berlian): seluruh sifat, kebiasaan, & keandalan langsung terlihat. */
function fullScreenOf(pr) {
	return {
		traits: [...pr.traits],
		habits: [...pr.habits],
		reliability: pr.payReliability >= .7 ? "baik" : pr.payReliability >= .45 ? "sedang" : "ragu"
	};
}
/**
* Saring calon penghuni: tanya-tanya, minta KTP dan referensi. Sifat dan kebiasaan bisa terungkap
* (kebiasaan tersembunyi lebih sulit), tapi calon yang tak sabar bisa tersinggung lalu batal.
*/
function screenProspect(state, ctx, prospectId) {
	const idx = state.prospects.findIndex((p) => p.id === prospectId);
	const p = state.prospects[idx];
	if (!p) return fail("err.prospect_gone");
	if (p.screened) return fail("err.already_screened");
	const pr = p.profile;
	if (ctx.rng.chance((1 - pr.patience / 100) * .15)) {
		state.prospects.splice(idx, 1);
		pushMessage(state, ctx, {
			from: pr.name,
			kind: "info",
			textKey: "msg.prospect.offended",
			params: {
				name: pr.name,
				bu: playerTitle(state),
				sorry: REGION_BY_ID[pr.region].sorry
			}
		});
		return OK;
	}
	p.screened = {
		traits: pr.traits.filter(() => ctx.rng.chance(.85)),
		habits: pr.habits.filter((h) => ctx.rng.chance(HABITS[h].hidden ? .45 : .88)),
		reliability: ctx.rng.chance(.88) ? pr.payReliability >= .7 ? "baik" : pr.payReliability >= .45 ? "sedang" : "ragu" : ctx.rng.pick([
			"baik",
			"sedang",
			"ragu"
		])
	};
	return OK;
}
/** Naikkan sewa penghuni lama dengan pemberitahuan 30 hari; jangan lebih sering dari 6 bulan sekali. */
function raiseRent(state, ctx, tenantId, pct) {
	const t = state.tenants[tenantId];
	if (!t || t.status !== "tinggal") return fail("err.no_tenant");
	if (![
		.05,
		.1,
		.15
	].includes(pct)) return fail("err.bad_pct");
	if (t.rentNotice) return fail("err.rent_notice_pending");
	if (state.clock.elapsedDays - t.lastRaiseDay < 180) return fail("err.rent_too_soon");
	const newRent = Math.min(MAX_ROOM_RENT, Math.round(t.rent * (1 + pct) / 1e4) * 1e4);
	if (newRent <= t.rent) return fail("err.no_change");
	const on = addDays(state.clock.date, 30);
	t.rentNotice = {
		rent: newRent,
		on
	};
	const frugal = t.traits.includes("hemat") ? 1.5 : 1;
	t.satisfaction = clamp(t.satisfaction - pct * 80 * frugal, 0, 100);
	addMemory(t, state, "sewa_naik", -pct * 30 * frugal);
	if (newRent > t.budget * inflationFactor(state.clock.elapsedDays) * 1.15 && ctx.rng.chance(.5)) {
		t.status = "pamit";
		t.leaveReason = "tidak_betah";
		t.leaveOn = on;
		t.rentNotice = null;
		pushMessage(state, ctx, {
			from: t.name,
			kind: "tenant",
			textKey: "msg.notice.tidak_betah",
			params: {
				name: t.name,
				bu: playerTitle(state),
				sorry: REGION_BY_ID[t.region].sorry,
				date: leaveIso(t)
			},
			ref: {
				type: "tenant",
				id: t.id
			}
		});
	}
	return OK;
}
/** Pindahkan penghuni ke kamar kosong lain (tagihan terbuka ikut pindah). */
function relocateTenant(state, t, room) {
	const from = t.roomId ? findRoom(state, t.roomId) : void 0;
	if (from) from.tenantId = null;
	room.tenantId = t.id;
	t.roomId = room.id;
	for (const inv of state.invoices) if (inv.tenantId === t.id && inv.status === "open") inv.roomId = room.id;
}
/** Perintah pemain: pindah kamar. Repot sedikit, jadi kepuasan turun tipis. */
function moveTenant(state, tenantId, roomId) {
	const t = state.tenants[tenantId];
	if (!t || t.status !== "tinggal") return fail("err.no_tenant");
	const room = findRoom(state, roomId);
	if (!room) return fail("err.no_room");
	if (room.tenantId) return fail("err.room_taken");
	if (room.renovation) return fail("err.room_renovating");
	if (!roomFits(room, t.gender)) return fail("err.room_mismatch");
	relocateTenant(state, t, room);
	t.satisfaction = clamp(t.satisfaction - 2, 0, 100);
	return OK;
}
/** Kamar kosong yang cocok untuk `t`, diutamakan yang tidak bersebelahan dengan `avoid`. */
function pickRelocationRoom(state, rng, t, avoid) {
	const vacant = state.properties.flatMap((p) => p.rooms).filter((r) => !r.tenantId && !r.renovation && roomFits(r, t.gender));
	if (vacant.length === 0) return void 0;
	const avoidRoom = avoid?.roomId ? findRoom(state, avoid.roomId) : void 0;
	const far = avoidRoom ? vacant.filter((r) => r.id !== avoidRoom.id && !avoidRoom.neighbors.includes(r.id)) : vacant;
	return rng.pick(far.length > 0 ? far : vacant);
}
// src/engine/events/effects.ts
function targets(state, who, s) {
	const get = (id) => id ? state.tenants[id] : void 0;
	const alive = (t) => !!t && t.status !== "pindah";
	switch (who) {
		case "subject": return [get(s.tenantId)].filter(alive);
		case "other": return [get(s.otherId)].filter(alive);
		case "all": return livingTenants(state).filter((t) => t.status === "tinggal");
		case "neighbors": return ((s.roomId ? findRoom(state, s.roomId) : void 0)?.neighbors ?? []).map((id) => findRoom(state, id)?.tenantId).map((id) => get(id ?? void 0)).filter(alive);
	}
}
function fulfillPromises(state, roomId) {
	state.events.promises = state.events.promises.filter((p) => p.roomId !== roomId);
}
const money = (state, v) => Math.round(v * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
function applyEffect(state, ctx, fx, s, note) {
	switch (fx.t) {
		case "money": {
			const v = money(state, fx.v);
			if (v > 0) book(state, {
				kind: "income",
				category: "kejadian",
				amount: v,
				note
			});
			else if (v < 0) book(state, {
				kind: "expense",
				category: "kejadian",
				amount: -v,
				note
			});
			return;
		}
		case "rep":
			state.reputation = clamp(state.reputation + fx.v, 0, 100);
			return;
		case "sat":
			for (const t of targets(state, fx.to, s)) t.satisfaction = clamp(t.satisfaction + fx.v, 0, 100);
			return;
		case "stress":
			for (const t of targets(state, fx.to, s)) t.stress = clamp(t.stress + fx.v, 0, 100);
			return;
		case "bond":
			for (const t of targets(state, fx.to, s)) addMemory(t, state, fx.kind, fx.v);
			return;
		case "room": {
			const rooms = fx.to === "all" ? allRooms(state) : [s.roomId ? findRoom(state, s.roomId) : void 0].filter((r) => !!r);
			for (const r of rooms) {
				r[fx.field] = clamp(r[fx.field] + fx.v, 0, 100);
				if (fx.field === "condition" && fx.v > 0 && fx.to === "subject") fulfillPromises(state, r.id);
			}
			return;
		}
		case "tenantCash":
			for (const t of targets(state, fx.to, s)) t.cash = Math.max(0, t.cash + fx.v);
			return;
		case "sick":
			for (const t of targets(state, fx.to, s)) {
				const until = addDays(state.clock.date, fx.days);
				if (!t.sickUntil || until.y * 372 + until.m * 31 + until.d > t.sickUntil.y * 372 + t.sickUntil.m * 31 + t.sickUntil.d) t.sickUntil = until;
			}
			return;
		case "leave":
			for (const t of targets(state, fx.to, s)) {
				if (t.status !== "tinggal") continue;
				t.status = "pamit";
				t.leaveReason = fx.reason;
				t.leaveOn = addDays(state.clock.date, ctx.rng.int(7, 14));
			}
			return;
		case "evict":
			for (const t of targets(state, fx.to, s)) evictTenant(state, ctx, t.id);
			return;
		case "flag":
			state.events.flags[fx.key] = fx.days === -1 ? -1 : state.clock.elapsedDays + fx.days;
			return;
		case "clearFlag":
			delete state.events.flags[fx.key];
			return;
		case "chain":
			state.events.queue.push({
				defId: fx.id,
				day: state.clock.elapsedDays + fx.days,
				subjectId: s.tenantId,
				otherId: s.otherId,
				roomId: s.roomId
			});
			return;
		case "promise":
			if (!s.tenantId || !s.roomId) return;
			fulfillPromises(state, s.roomId);
			state.events.promises.push({
				id: nextId(state, "jnj"),
				tenantId: s.tenantId,
				roomId: s.roomId,
				dueDay: state.clock.elapsedDays + fx.days
			});
			return;
		case "habit":
			for (const t of targets(state, fx.to, s)) {
				if (!t.habits.includes(fx.habit)) t.habits.push(fx.habit);
				if (!t.revealedHabits.includes(fx.habit)) t.revealedHabits.push(fx.habit);
			}
			return;
		case "rift": {
			const [a] = targets(state, "subject", s);
			if (!a) return;
			const [b] = targets(state, "other", s);
			const partners = b ? [b] : targets(state, "neighbors", s);
			for (const p of partners) adjustAffinity(state, a.id, p.id, fx.v * 1.5);
			return;
		}
		case "settle":
			for (const t of targets(state, fx.to, s)) settleOverdue(state, t.id);
			return;
		case "loan": {
			const principal = Math.round(fx.v);
			state.finance.cash += principal;
			state.loans.push({
				id: nextId(state, "loan"),
				kind: "bank",
				principal,
				remaining: principal,
				rate: fx.rate,
				termMonths: fx.months,
				monthsLeft: fx.months,
				installment: annuity(principal, fx.rate, fx.months),
				startDay: state.clock.elapsedDays,
				missed: 0
			});
			return;
		}
		case "relocate": {
			const [mover] = targets(state, fx.to, s);
			if (!mover || mover.status !== "tinggal") return;
			const [anchor] = targets(state, fx.to === "subject" ? "other" : "subject", s);
			const room = pickRelocationRoom(state, ctx.rng, mover, anchor);
			if (room) relocateTenant(state, mover, room);
			return;
		}
	}
}
function applyEffects(state, ctx, list, s, note) {
	for (const fx of list) applyEffect(state, ctx, fx, s, note);
}
// src/engine/events/runtime.ts
/** Rata-rata kejadian baru per hari (sebelum pengali kesulitan). */
const BASE_EVENT_RATE = .12;
const MAX_PENDING = 3;
const eventRate = {
	mudah: .8,
	normal: 1,
	sulit: 1.3
};
/** Cari penghuni/kamar yang memenuhi syarat kejadian. null = tidak ada yang cocok. */
function resolveSubjects(state, rng, def) {
	const sub = def.subject;
	if (!sub) return {};
	const tenants = livingTenants(state).filter((t) => t.status === "tinggal" && t.roomId);
	const out = {};
	let tenant;
	let room;
	/** Pihak lain yang cocok untuk `t` (syarat other, tetangga, dan hubungan). */
	const othersFor = (t) => {
		const r = roomOf(state, t);
		let pool = tenants.filter((x) => x.id !== t.id);
		if (sub.neighbor && r) pool = pool.filter((x) => r.neighbors.includes(x.roomId ?? ""));
		if (sub.other) pool = pool.filter((x) => tenantOk(state, x, sub.other));
		if (sub.otherRoom) pool = pool.filter((x) => {
			const xr = roomOf(state, x);
			return !!xr && roomOk(xr, sub.otherRoom);
		});
		if (sub.relation) {
			const { min = -100, max = 100 } = sub.relation;
			pool = pool.filter((x) => {
				const a = affinityOf(state, t.id, x.id);
				return a >= min && a <= max;
			});
		}
		return pool;
	};
	const needsOther = !!(sub.other || sub.neighbor);
	if (sub.tenant) {
		let cands = tenants.filter((t) => tenantOk(state, t, sub.tenant) && (!sub.room || roomOk(roomOf(state, t), sub.room)));
		if (needsOther) cands = cands.filter((t) => othersFor(t).length > 0);
		if (cands.length === 0) return null;
		tenant = rng.pick(cands);
		room = roomOf(state, tenant);
	} else if (sub.room) {
		const cond = {
			occupied: true,
			...sub.room
		};
		const rooms = allRooms(state).filter((r) => roomOk(r, cond));
		if (rooms.length === 0) return null;
		room = rng.pick(rooms);
		tenant = room.tenantId ? state.tenants[room.tenantId] : void 0;
	}
	out.tenantId = tenant?.id;
	out.roomId = room?.id;
	if (needsOther) {
		const pool = tenant ? othersFor(tenant) : [];
		if (pool.length === 0) return null;
		out.otherId = rng.pick(pool).id;
	}
	return out;
}
function eventParams(state, s) {
	const t = s.tenantId ? state.tenants[s.tenantId] : void 0;
	const o = s.otherId ? state.tenants[s.otherId] : void 0;
	const r = s.roomId ? findRoom(state, s.roomId) : void 0;
	return {
		name: t?.name ?? "",
		room: r?.name ?? "",
		other: o?.name ?? "",
		bu: playerTitle(state),
		sorry: t ? REGION_BY_ID[t.region].sorry : "Permisi",
		kost: state.properties[0]?.name ?? ""
	};
}
/** Biaya pilihan setelah inflasi (dibulatkan ribuan). */
function choiceCost(state, cost) {
	return cost ? Math.round(cost * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3 : 0;
}
/** Bobot akhir sebuah kejadian pada kondisi saat ini. */
function eventWeight(state, def, s) {
	let w = def.weight;
	if (def.world?.season) w *= seasonWeightMult([].concat(def.world.season));
	const tenant = s.tenantId ? state.tenants[s.tenantId] : void 0;
	for (const b of def.boost ?? []) {
		if (b.world && !worldOk(state, b.world)) continue;
		if (b.tenant && (!tenant || !tenantOk(state, tenant, b.tenant))) continue;
		w *= b.mult;
	}
	if (def.cat === "keamanan") w *= commonEffects(state).securityMult * (1 - .45 * staffSkill(state, "satpam"));
	w /= 1 + .2 * (state.events.seen[def.id] ?? 0);
	const recent = state.events.history.slice(-3).filter((h) => h.cat === def.cat).length;
	w *= Math.pow(.55, recent);
	return w;
}
function eligibleEvents(state, rng) {
	const day = state.clock.elapsedDays;
	const antiSial = flagActive(state, "anti_sial");
	const out = [];
	for (const def of ALL_EVENTS) {
		if (def.chain) continue;
		if (antiSial && (def.cat === "keamanan" || def.cat === "perbaikan")) continue;
		if (def.once && (state.events.seen[def.id] ?? 0) > 0) continue;
		if ((state.events.cooldowns[def.id] ?? 0) > day) continue;
		if (state.events.pending.some((p) => p.defId === def.id)) continue;
		if (!worldOk(state, def.world)) continue;
		const subjects = resolveSubjects(state, rng, def);
		if (!subjects) continue;
		out.push({
			def,
			subjects,
			weight: eventWeight(state, def, subjects)
		});
	}
	return out;
}
function senderOf(state, def, s) {
	const from = def.from ?? "subject";
	if (from === "subject") return s.tenantId && state.tenants[s.tenantId]?.name || "Kabar Kost";
	if (from === "other") return s.otherId && state.tenants[s.otherId]?.name || "Kabar Kost";
	if (from === "system") return "Kabar Kost";
	return from;
}
/** Munculkan kejadian sebagai pesan yang menunggu jawaban pemain. */
function fireEvent(state, ctx, def, s) {
	const id = nextId(state, "evt");
	const day = state.clock.elapsedDays;
	const msg = pushMessage(state, ctx, {
		from: senderOf(state, def, s),
		kind: "event",
		textKey: def.textKey,
		params: eventParams(state, s),
		ref: {
			type: "event",
			id
		}
	});
	const pending = {
		id,
		defId: def.id,
		...s.tenantId ? { subjectId: s.tenantId } : {},
		...s.otherId ? { otherId: s.otherId } : {},
		...s.roomId ? { roomId: s.roomId } : {},
		expiresDay: day + (def.expire ?? 10),
		msgId: msg.id
	};
	state.events.pending.push(pending);
	state.events.seen[def.id] = (state.events.seen[def.id] ?? 0) + 1;
	state.events.cooldowns[def.id] = day + (def.cooldown ?? 45);
	return pending;
}
/** Para pihak dari kejadian yang menunggu. Save lama menyimpan penghuni dengan nama `tenantId`; keduanya diterima. */
function subjectsOf(p) {
	const legacy = p.tenantId;
	return {
		tenantId: p.subjectId ?? legacy,
		otherId: p.otherId,
		roomId: p.roomId
	};
}
function pickOutcome(rng, outcomes) {
	const idx = rng.weighted(outcomes.map((o, i) => [i, o.w ?? 1]));
	return {
		outcome: outcomes[idx],
		index: idx
	};
}
function record(state, def, choice) {
	state.events.history.push({
		defId: def.id,
		day: state.clock.elapsedDays,
		choice,
		cat: def.cat
	});
	if (state.events.history.length > 100) state.events.history.shift();
}
function logResult(state, ctx, def, key, s) {
	return pushMessage(state, ctx, {
		from: "Kabar Kost",
		kind: "info",
		textKey: key,
		params: eventParams(state, s)
	});
}
/** Pemain memilih jawaban. */
function chooseEvent(state, ctx, pendingId, choiceIdx) {
	const pi = state.events.pending.findIndex((p) => p.id === pendingId);
	const pending = state.events.pending[pi];
	if (!pending) return fail("err.event_gone");
	const def = EVENT_BY_ID[pending.defId];
	const choice = def?.choices[choiceIdx];
	if (!def || !choice) return fail("err.event_choice");
	const cost = choiceCost(state, choice.cost);
	if (cost > 0 && state.finance.cash < cost) return fail("err.cash_short");
	const subjects = subjectsOf(pending);
	state.events.pending.splice(pi, 1);
	const { outcome, index } = pickOutcome(ctx.rng, choice.outcomes);
	if (cost > 0) applyEffects(state, ctx, [{
		t: "money",
		v: -choice.cost
	}], subjects, def.id);
	applyEffects(state, ctx, outcome.fx, subjects, def.id);
	record(state, def, choiceIdx);
	const key = def.choiceKeys[choiceIdx].outcomes[index];
	logResult(state, ctx, def, key, subjects);
	return {
		ok: true,
		text: {
			key,
			params: eventParams(state, subjects)
		}
	};
}
/** Dibiarkan sampai kedaluwarsa. */
function expirePending(state, ctx, pending) {
	const def = EVENT_BY_ID[pending.defId];
	state.events.pending = state.events.pending.filter((p) => p.id !== pending.id);
	if (!def) return;
	const subjects = subjectsOf(pending);
	applyEffects(state, ctx, def.ignore.fx, subjects, def.id);
	record(state, def, -1);
	logResult(state, ctx, def, def.ignoreKey, subjects);
}
/** Satu langkah harian sistem kejadian. */
function stepEvents(state, ctx) {
	const ev = state.events;
	const day = state.clock.elapsedDays;
	for (const k of Object.keys(ev.flags)) if (!flagActive(state, k)) delete ev.flags[k];
	for (const k of Object.keys(ev.flags)) {
		const f = FLAGS[k];
		if (!f) continue;
		for (const t of livingTenants(state)) {
			if (f.satPerDay) t.satisfaction = clamp(t.satisfaction + f.satPerDay, 0, 100);
			if (f.stressPerDay) t.stress = clamp(t.stress + f.stressPerDay, 0, 100);
		}
		if (f.cleanPerDay) for (const r of allRooms(state)) r.cleanliness = clamp(r.cleanliness + f.cleanPerDay, 0, 100);
	}
	for (const p of [...ev.promises]) {
		if (p.dueDay > day) continue;
		ev.promises = ev.promises.filter((x) => x.id !== p.id);
		const t = state.tenants[p.tenantId];
		if (!t || t.status === "pindah" || t.roomId !== p.roomId) continue;
		addMemory(t, state, "janji_ingkar", -14);
		t.satisfaction = clamp(t.satisfaction - 8, 0, 100);
		pushMessage(state, ctx, {
			from: t.name,
			kind: "tenant",
			textKey: "msg.promise_broken",
			params: {
				name: t.name,
				bu: playerTitle(state),
				room: findRoom(state, p.roomId)?.name ?? ""
			},
			ref: {
				type: "tenant",
				id: t.id
			}
		});
	}
	for (const p of [...ev.pending]) if (p.expiresDay < day) expirePending(state, ctx, p);
	const due = ev.queue.filter((q) => q.day <= day);
	ev.queue = ev.queue.filter((q) => q.day > day);
	for (const q of due) {
		const def = EVENT_BY_ID[q.defId];
		if (!def) continue;
		const t = q.subjectId ? state.tenants[q.subjectId] : void 0;
		if (q.subjectId && (!t || t.status === "pindah")) continue;
		fireEvent(state, ctx, def, {
			tenantId: q.subjectId,
			otherId: q.otherId,
			roomId: q.roomId
		});
	}
	if (ev.pending.length >= MAX_PENDING) return;
	const rate = BASE_EVENT_RATE * (eventRate[state.meta.difficulty] ?? 1);
	if (!ctx.rng.chance(rate)) return;
	const cands = eligibleEvents(state, ctx.rng);
	if (cands.length === 0) return;
	const chosen = cands[ctx.rng.weighted(cands.map((c, i) => [i, c.weight]))];
	fireEvent(state, ctx, chosen.def, chosen.subjects);
}
// src/systems/events.ts
const eventsSystem = {
	id: "events",
	onDay(state, ctx) {
		stepEvents(state, ctx);
	}
};
// src/engine/events/flags.ts
/** Kali semua pengali bendera yang aktif untuk satu jenis pengaruh. */
function flagMult(state, field) {
	let m = 1;
	for (const k of activeFlags(state)) m *= FLAGS[k]?.[field] ?? 1;
	return m;
}
// src/systems/finance.ts
/** Hitung tagihan bulanan untuk bulan yang baru lewat. */
function computeMonthlyBills(state) {
	const f = inflationFactor(state.clock.elapsedDays);
	const rooms = allRooms(state);
	const common = commonEffects(state);
	const kwh = ECONOMY.kwhCommon + common.kwh + rooms.reduce((a, r) => a + r.kwhMonth, 0);
	const m3 = ECONOMY.waterCommon + common.water + rooms.reduce((a, r) => a + r.waterMonth, 0);
	return [
		{
			category: "listrik",
			amount: kwh * ECONOMY.electricityPerKwh * f * flagMult(state, "electricityMult")
		},
		{
			category: "air",
			amount: (ECONOMY.waterBase + m3 * ECONOMY.waterPerM3) * f * flagMult(state, "waterMult")
		},
		{
			category: "wifi",
			amount: ECONOMY.wifi * f
		},
		{
			category: "iuran_rt",
			amount: (ECONOMY.sampahDanRT + ECONOMY.keamanan) * f
		},
		{
			category: "pbb",
			amount: ECONOMY.pbbMonthly * f
		},
		...hasStaff(state, "kebersihan") ? [] : [{
			category: "kebersihan",
			amount: rooms.length * 15e3 * f
		}],
		...common.upkeep > 0 ? [{
			category: "perawatan",
			amount: common.upkeep
		}] : [],
		...state.staff.length > 0 ? [{
			category: "gaji",
			amount: monthlyPayroll(state)
		}] : []
	].map((b) => ({
		...b,
		amount: Math.round(b.amount / 100) * 100
	}));
}
function buildReport(state, period) {
	const income = {};
	const expense = {};
	for (const e of state.finance.ledger) {
		if (e.period !== period) continue;
		const bucket = e.kind === "income" ? income : expense;
		bucket[e.category] = (bucket[e.category] ?? 0) + e.amount;
	}
	const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
	const { occupiedRoomDays, roomDays } = state.finance.accum;
	return {
		period,
		income,
		expense,
		totalIncome: sum(income),
		totalExpense: sum(expense),
		net: sum(income) - sum(expense),
		occupancyPct: roomDays ? Math.round(occupiedRoomDays / roomDays * 100) : 0,
		cashEnd: state.finance.cash
	};
}
const financeSystem = {
	id: "finance",
	onDay(state) {
		const rooms = allRooms(state);
		state.finance.accum.roomDays += rooms.length;
		state.finance.accum.occupiedRoomDays += rooms.filter((r) => r.tenantId).length;
	},
	onMonthStart(state, ctx) {
		const date = state.clock.date;
		const prev = prevPeriod(date);
		for (const b of computeMonthlyBills(state)) book(state, {
			kind: "expense",
			category: b.category,
			amount: b.amount,
			period: prev
		});
		for (const r of allRooms(state)) {
			r.kwhLast = Math.round(r.kwhMonth);
			r.kwhMonth = 0;
			r.waterLast = Math.round(r.waterMonth * 10) / 10;
			r.waterMonth = 0;
		}
		const report = buildReport(state, prev);
		state.finance.reports.push(report);
		if (state.finance.reports.length > 120) state.finance.reports.shift();
		state.finance.accum = {
			occupiedRoomDays: 0,
			roomDays: 0
		};
		const cur = periodOf(date);
		state.finance.ledger = state.finance.ledger.filter((e) => e.period === cur || e.period === prev);
		pushMessage(state, ctx, {
			from: "Sistem",
			kind: "info",
			textKey: "msg.report",
			params: {
				period: prev,
				net: report.net,
				occupancy: report.occupancyPct
			}
		});
		if (state.finance.cash < 0) pushMessage(state, ctx, {
			from: "Sistem",
			kind: "info",
			textKey: "msg.cash_negative",
			params: { cash: state.finance.cash }
		});
	}
};
// src/systems/loans.ts
const STEP = 5e5;
/** Sisa batas pinjaman untuk jenis tertentu; 0 bila belum memenuhi syarat. */
function loanLimit(state, kind) {
	const def = LOAN_BY_ID[kind];
	if (state.credit < def.minCredit || state.reputation < def.minRep) return 0;
	const cap = def.base + state.credit * def.perCredit;
	const used = state.loans.filter((l) => l.kind === kind).reduce((a, l) => a + l.remaining, 0);
	return Math.max(0, Math.floor((cap - used) / STEP) * STEP);
}
/** Alasan jenis pinjaman belum tersedia (kunci i18n), atau null. */
function loanBlocker(state, kind) {
	const def = LOAN_BY_ID[kind];
	if (state.credit < def.minCredit) return "loan.need_credit";
	if (state.reputation < def.minRep) return "loan.need_rep";
	if (loanLimit(state, kind) < 5e5) return "loan.limit_used";
	return null;
}
function takeLoan(state, kind, amount, months) {
	const def = LOAN_BY_ID[kind];
	if (!def) return fail("err.bad_loan");
	if (!def.terms.includes(months)) return fail("err.bad_term");
	if (amount < 5e5 || amount % 5e5 !== 0) return fail("err.bad_amount");
	if (loanBlocker(state, kind)) return fail("err.loan_denied");
	if (amount > loanLimit(state, kind)) return fail("err.over_limit");
	const fee = Math.round(amount * def.fee);
	state.finance.cash += amount;
	if (fee > 0) book(state, {
		kind: "expense",
		category: "biaya_pinjaman",
		amount: fee,
		note: kind
	});
	state.loans.push({
		id: nextId(state, "loan"),
		kind,
		principal: amount,
		remaining: amount,
		rate: def.rate,
		termMonths: months,
		monthsLeft: months,
		installment: annuity(amount, def.rate, months),
		startDay: state.clock.elapsedDays,
		missed: 0
	});
	return OK;
}
/** Bayar sebagian atau lunasi. */
function repayLoan(state, loanId, amount) {
	const i = state.loans.findIndex((l) => l.id === loanId);
	const loan = state.loans[i];
	if (!loan) return fail("err.no_loan");
	const pay = Math.min(Math.round(amount), loan.remaining);
	if (pay <= 0) return fail("err.bad_amount");
	if (state.finance.cash < pay) return fail("err.no_cash");
	state.finance.cash -= pay;
	loan.remaining -= pay;
	if (loan.remaining <= 0) {
		state.loans.splice(i, 1);
		if (state.clock.elapsedDays - loan.startDay >= 30) state.credit = clamp(state.credit + 5, 0, 100);
	} else if (loan.monthsLeft > 1) loan.installment = annuity(loan.remaining, loan.rate, loan.monthsLeft);
	return OK;
}
const loansSystem = {
	id: "loans",
	onMonthStart(state, ctx) {
		const prev = prevPeriod(state.clock.date);
		for (const loan of [...state.loans]) {
			const interest = Math.round(loan.remaining * loan.rate);
			const due = loan.monthsLeft <= 1 ? loan.remaining + interest : loan.installment;
			const principalPart = Math.min(loan.remaining, due - interest);
			if (state.finance.cash >= due) {
				book(state, {
					kind: "expense",
					category: "bunga",
					amount: interest,
					period: prev,
					note: loan.kind
				});
				state.finance.cash -= principalPart;
				loan.remaining -= principalPart;
				loan.monthsLeft = Math.max(0, loan.monthsLeft - 1);
				loan.missed = 0;
				state.credit = clamp(state.credit + 2, 0, 100);
				if (loan.remaining <= 0) {
					state.loans = state.loans.filter((l) => l.id !== loan.id);
					state.credit = clamp(state.credit + 5, 0, 100);
					pushMessage(state, ctx, {
						from: "Sistem",
						kind: "info",
						textKey: "msg.loan_paid",
						params: { kind: `loan.${loan.kind}` }
					});
				}
				continue;
			}
			loan.missed += 1;
			book(state, {
				kind: "expense",
				category: "denda_pinjaman",
				amount: Math.round(due * .02),
				period: prev,
				note: loan.kind
			});
			state.credit = clamp(state.credit - 8, 0, 100);
			pushMessage(state, ctx, {
				from: "Sistem",
				kind: "info",
				textKey: "msg.loan_missed",
				params: {
					kind: `loan.${loan.kind}`,
					due
				}
			});
			if (loan.kind === "pinjol") {
				loan.remaining = Math.round(loan.remaining * 1.2);
				loan.installment = annuity(loan.remaining, loan.rate, 1);
				loan.monthsLeft = 1;
				state.credit = clamp(state.credit - 7, 0, 100);
				state.reputation = clamp(state.reputation - 2, 0, 100);
				for (const t of livingTenants(state)) t.stress = clamp(t.stress + 6, 0, 100);
				pushMessage(state, ctx, {
					from: "Bu Sri (tetangga)",
					kind: "info",
					textKey: "msg.pinjol_teror",
					params: {}
				});
			} else if (loan.missed === 3) {
				loan.remaining = Math.round(loan.remaining * 1.15);
				state.credit = Math.min(state.credit, 5);
				state.reputation = clamp(state.reputation - 5, 0, 100);
				for (const t of livingTenants(state)) t.satisfaction = clamp(t.satisfaction - 4, 0, 100);
				pushMessage(state, ctx, {
					from: "Sistem",
					kind: "info",
					textKey: "msg.loan_default",
					params: { kind: `loan.${loan.kind}` }
				});
			}
		}
	}
};
const CHANNEL_BY_ID = Object.fromEntries([
	{
		id: "spanduk",
		icon: "🪧",
		cost: 2e5,
		days: 30,
		mult: 1.25
	},
	{
		id: "brosur_kampus",
		icon: "🎓",
		cost: 35e4,
		days: 14,
		mult: 1.15,
		occ: { mahasiswa: 3 }
	},
	{
		id: "grup_kerja",
		icon: "💼",
		cost: 12e4,
		days: 21,
		mult: 1.1,
		occ: {
			karyawan: 2.2,
			pekerja_pabrik: 2.2,
			perawat: 2,
			guru_honorer: 1.6
		}
	},
	{
		id: "marketplace",
		icon: "📱",
		cost: 6e5,
		days: 30,
		mult: 1.6,
		quality: true
	}
].map((c) => [c.id, c]));
/** Batas total pengali dari semua saluran, supaya iklan tidak menyelesaikan semua masalah. */
const MARKETING_CAP = 2.6;
// src/systems/marketing.ts
const channelCost = (state, ch) => Math.round(ch.cost * inflationFactor(state.clock.elapsedDays) / 1e3) * 1e3;
/** Efektivitas saluran 0.4-1.3: iklan di aplikasi bergantung pada kamar dan ulasan. */
function channelQuality(state, ch) {
	if (!ch.quality) return 1;
	const stars = reviewAverage(state) ?? 3.5;
	return clamp(.4 + roomScore(state) / 100 + (stars - 3) * .1, .4, 1.3);
}
/** Pengali kedatangan efektif satu saluran. */
const channelEffect = (state, ch) => 1 + (ch.mult - 1) * channelQuality(state, ch);
function activeCampaigns(state) {
	return state.campaigns.filter((c) => c.untilDay > state.clock.elapsedDays);
}
/** Pengali kedatangan calon penghuni dari semua iklan yang aktif. */
function marketingMult(state) {
	let m = 1;
	for (const c of activeCampaigns(state)) {
		const ch = CHANNEL_BY_ID[c.channel];
		if (ch) m *= channelEffect(state, ch);
	}
	return Math.min(MARKETING_CAP, m);
}
/** Pengali bobot pekerjaan dari iklan yang menyasar segmen tertentu. */
function occupationMults(state) {
	const out = {};
	for (const c of activeCampaigns(state)) for (const [occ, m] of Object.entries(CHANNEL_BY_ID[c.channel]?.occ ?? {})) out[occ] = (out[occ] ?? 1) * m;
	return out;
}
/** Sumber calon penghuni: saluran iklan sebanding dengan sumbangannya, atau datang sendiri (undefined). */
function pickSource(state, roll) {
	const act = activeCampaigns(state);
	if (act.length === 0) return void 0;
	const w = act.map((c) => [c.channel, Math.max(0, channelEffect(state, CHANNEL_BY_ID[c.channel]) - 1)]);
	let x = roll * (1 + w.reduce((a, [, v]) => a + v, 0));
	for (const [id, v] of w) {
		x -= v;
		if (x < 0) return id;
	}
}
const marketingSystem = {
	id: "marketing",
	onDay(state) {
		state.campaigns = state.campaigns.filter((c) => c.untilDay > state.clock.elapsedDays);
	}
};
function startCampaign(state, channel) {
	const ch = CHANNEL_BY_ID[channel];
	if (!ch) return fail("err.bad_channel");
	if (activeCampaigns(state).some((c) => c.channel === channel)) return fail("err.campaign_active");
	const cost = channelCost(state, ch);
	if (state.finance.cash < cost) return fail("err.no_cash");
	book(state, {
		kind: "expense",
		category: "pemasaran",
		amount: cost,
		note: channel
	});
	state.campaigns.push({
		id: nextId(state, "cmp"),
		channel,
		untilDay: state.clock.elapsedDays + ch.days
	});
	return OK;
}
function stopCampaign(state, id) {
	const i = state.campaigns.findIndex((c) => c.id === id);
	if (i < 0) return fail("err.no_campaign");
	state.campaigns.splice(i, 1);
	return OK;
}
// src/data/neighborhood.ts
/** Bangunan di sekitar memengaruhi jenis calon penghuni yang datang: stasiun menarik karyawan, kampus menarik mahasiswa, dst. */
const NEIGHBOR_EFFECTS = {
	mrt: [{
		occupation: "karyawan",
		max: .12,
		radius: 22
	}, {
		occupation: "perawat",
		max: .06,
		radius: 22
	}],
	mall: [{
		occupation: "freelancer",
		max: .08,
		radius: 22
	}, {
		occupation: "karyawan",
		max: .03,
		radius: 22
	}],
	campus: [{
		occupation: "mahasiswa",
		max: .15,
		radius: 26
	}],
	tower: [{
		occupation: "karyawan",
		max: .02,
		radius: 30
	}],
	school: [{
		occupation: "guru_honorer",
		max: .1,
		radius: 16
	}],
	halte: [{
		occupation: "pekerja_pabrik",
		max: .05,
		radius: 18
	}, {
		occupation: "ojol",
		max: .04,
		radius: 18
	}]
};
/** Batas pengali total per pekerjaan supaya keseimbangan permainan tidak bergeser jauh. */
const NEIGHBOR_CAP = 1.18;
const kostCenter = {
	x: KOST_SPOT.x + 1.5,
	y: KOST_SPOT.y + KOST_SPOT.d / 2
};
/** Seberapa kuat (0..1) sebuah bangunan memengaruhi kost, menurut jaraknya. */
function influence(b, radius) {
	const d = Math.hypot(b.x + b.w / 2 - kostCenter.x, b.y + b.d / 2 - kostCenter.y);
	return Math.max(0, 1 - d / radius);
}
let cache = null;
/** Pengali peluang tiap pekerjaan dari seluruh bangunan di sekitar kost (tetap sepanjang permainan). */
function neighborhoodMults() {
	if (cache) return cache;
	const out = {};
	for (const b of BUILDINGS) for (const e of NEIGHBOR_EFFECTS[b.type] ?? []) out[e.occupation] = (out[e.occupation] ?? 1) * (1 + e.max * influence(b, e.radius));
	for (const k of Object.keys(out)) out[k] = Math.min(NEIGHBOR_CAP, Math.round(out[k] * 1e3) / 1e3);
	cache = out;
	return out;
}
// src/systems/prospects.ts
/**
* Standar kelayakan kamar untuk disewakan (rata-rata kebersihan dan kondisi, 0-100). Naik pelan seiring waktu karena
* ekspektasi calon penghuni ikut naik: kamar yang dibiarkan kotor atau rusak tak laku lagi.
*/
const roomStandard = (state) => clamp(25 + state.clock.elapsedDays / 365 * 6, 25, 50);
const roomMeetsStandard = (state, r) => (r.cleanliness + r.condition) / 2 >= roomStandard(state);
/** Pengali kedatangan calon dari reputasi: 50 = ×1,0; di bawah itu turun tajam, di atas naik. */
const reputationDemand = (state) => clamp(.25 + 1.5 * (state.reputation / 100), .3, 1.6);
/** Kamar kosong yang bisa ditawarkan ke calon baru (layak, tak direnovasi, belum dipesan calon lain). */
function vacantForProspects(state) {
	const reserved = new Set(state.prospects.map((p) => p.roomId));
	return allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id) && roomMeetsStandard(state, r));
}
/** Peluang seorang calon datang pada satu hari: banyak kamar kosong, harga sepadan fasilitas, reputasi baik. */
function arrivalChance(state, vacant) {
	const avgRatio = vacant.reduce((a, r) => {
		const fair = Math.max(1e5, marketRentFor(state, r.sizeM2, r.bathroom === "dalam", r.facilities, !!r.painted));
		return a + r.rent / fair;
	}, 0) / vacant.length;
	const priceFactor = Math.pow(clamp(1 / avgRatio, .4, 1.65), 1.85);
	const city = cityOf(state);
	return (SUPPLY_KINDS.some((k) => state.supplies[k] <= 0) ? .65 : 1) * (.052 + .023 * Math.min(vacant.length, 5)) * DIFFICULTY[state.meta.difficulty].prospectMult * reputationDemand(state) * priceFactor * flagMult(state, "prospectMult") * seasonProspectMult(state.clock.date) * city.demandMult * marketingMult(state) * commonEffects(state).prospectMult * (state.world.unlockedNorth ? NORTH_PROSPECT_MULT : 1) * landmarkMultipliers(state).prospectMult * state.market.demandIndex * competitionMult(state) * ruleProspectMult(state.rules);
}
/**
* Pemain baru tak boleh menunggu lama untuk calon pertamanya: sebelum menerima penghuni pertama dan selama 8 hari
* pertama, peluang datang minimal 70% per hari (hari ke-3 dan seterusnya dijamin datang bila antrean kosong).
*/
function onboardingChance(state) {
	const day = state.clock.elapsedDays;
	if (day > 8 || (state.stats.moveIns ?? 0) >= 1 || state.prospects.length > 0) return 0;
	return day >= 3 ? 1 : .7;
}
const prospectsSystem = {
	id: "prospects",
	onDay(state, ctx) {
		const date = state.clock.date;
		const free = new Set(allRooms(state).filter((r) => !r.tenantId && !r.renovation).map((r) => r.id));
		state.prospects = state.prospects.filter((p) => compareDate(date, p.expires) <= 0 && free.has(p.roomId));
		if (state.registrationClosed) return;
		if (state.prospects.length >= 4) return;
		const vacant = vacantForProspects(state);
		if (vacant.length === 0) return;
		const p = Math.max(arrivalChance(state, vacant), onboardingChance(state));
		const city = cityOf(state);
		if (!ctx.rng.chance(p)) return;
		const targetRoom = Math.max(...vacant.map((r) => r.rent)) >= 18e5 ? ctx.rng.pick(vacant) : null;
		const targetRent = targetRoom?.rent ?? 0;
		const occMult = { ...occupationMults(state) };
		for (const [k, v] of Object.entries(city.occMult)) {
			const occKey = k;
			occMult[occKey] = (occMult[occKey] ?? 1) * (v ?? 1);
		}
		for (const [k, v] of Object.entries(neighborhoodMults())) {
			const occKey = k;
			occMult[occKey] = (occMult[occKey] ?? 1) * (v ?? 1);
		}
		if (targetRent >= 28e5) {
			occMult.karyawan = (occMult.karyawan ?? 1) * 3.8;
			occMult.freelancer = (occMult.freelancer ?? 1) * 3.2;
			occMult.perawat = (occMult.perawat ?? 1) * 2;
		} else if (targetRent >= 18e5) {
			occMult.karyawan = (occMult.karyawan ?? 1) * 2.4;
			occMult.freelancer = (occMult.freelancer ?? 1) * 2.2;
			occMult.perawat = (occMult.perawat ?? 1) * 1.6;
		}
		const maxTries = targetRent >= 18e5 ? 3 : 1;
		let profile = null;
		let budget = 0;
		let candidates = [];
		for (let tries = 0; tries < maxTries; tries++) {
			const cand = generateProfile(ctx.rng, state, occMult, targetRent);
			if (cand.habits.some((h) => !HABITS[h].hidden && rulesAgainst(state.rules, h).some((r) => r.level === 2)) && ctx.rng.chance(.5)) continue;
			const b = prospectBudget(state, cand);
			const fit = vacant.filter((r) => roomFits(r, cand.gender) && r.rent <= b * 1.25);
			if (fit.length > 0) {
				profile = cand;
				budget = b;
				candidates = fit;
				break;
			}
		}
		if (!profile || candidates.length === 0) return;
		const room = targetRoom && candidates.includes(targetRoom) ? targetRoom : ctx.rng.pick(candidates);
		const offer = prospectOffer(room.rent, budget);
		const id = nextId(state, "pro");
		const source = state.campaigns.length > 0 ? pickSource(state, ctx.rng.next()) : void 0;
		const autoScreened = state.world?.autoScreen ? { screened: fullScreenOf(profile) } : {};
		state.prospects.push({
			id,
			profile,
			roomId: room.id,
			offer,
			expires: addDays(date, 12),
			...source ? { source } : {},
			...autoScreened
		});
		pushMessage(state, ctx, {
			from: profile.name,
			kind: "prospect",
			textKey: variantKey(ctx.rng, offer < room.rent ? "msg.prospect.nego" : "msg.prospect.ok"),
			params: {
				name: profile.name,
				bu: playerTitle(state),
				sorry: REGION_BY_ID[profile.region].sorry,
				room: room.name,
				offer,
				rent: room.rent,
				occupation: `occupation.${OCCUPATION_BY_ID[profile.occupation].id}`
			},
			ref: {
				type: "prospect",
				id
			}
		});
	}
};
// src/systems/diamonds.ts
const WEEKLY_MISSION_DIAMONDS = .1;
const MONTHLY_MISSION_DIAMONDS = .3;
const SEASONAL_MISSION_DIAMONDS = .3;
const LEVEL_UP_DIAMONDS = .2;
const CITY_MOMENT_DIAMONDS = .1;
const DIAMOND_SHOP_BY_ID = Object.fromEntries([
	{
		id: "facade_marmer",
		category: "eksklusif",
		icon: "🏛️",
		name: "Cat Fasad Marmer Mewah",
		cost: 15,
		tag: "Fasad Eksklusif",
		desc: "Warna dinding marmer putih berbingkai emas — eksklusif Berlian, langsung terpasang & gratis gonta-ganti.",
		oneTime: true
	},
	{
		id: "facade_cyber",
		category: "eksklusif",
		icon: "🌃",
		name: "Cat Fasad Cyber Midnight",
		cost: 20,
		tag: "Fasad Eksklusif",
		desc: "Tampilan dinding biru malam modern beraksen neon cyan — mencolok di peta kota & kunjungan teman.",
		oneTime: true
	},
	{
		id: "facade_sultan",
		category: "eksklusif",
		icon: "✨",
		name: "Cat Fasad Emas Sultan",
		cost: 25,
		tag: "Fasad Sultan",
		desc: "Fasad bergaris elegan bernuansa emas kerajaan — simbol kost termewah di Jakarta.",
		oneTime: true
	},
	{
		id: "sign_neon_sultan",
		category: "eksklusif",
		icon: "⚡",
		name: "Papan Nama Neon Sultan",
		cost: 18,
		tag: "Papan Eksklusif",
		desc: "Papan nama hitam menyala dengan pendar neon emas & biru elektrik.",
		oneTime: true
	},
	{
		id: "sign_marmer_emas",
		category: "eksklusif",
		icon: "👑",
		name: "Papan Nama Marmer Emas",
		cost: 22,
		tag: "Papan Sultan",
		desc: "Papan nama marmer klasik berbingkai emas megah yang langsung mengangkat pamor kost.",
		oneTime: true
	},
	{
		id: "theme_japandi",
		category: "eksklusif",
		icon: "🎋",
		name: "Tema Kamar Japandi Estetik",
		cost: 15,
		tag: "Tema Kamar",
		desc: "Desain kamar kayu hangat minimalis — gratis dipasang di semua kamar & disukai banyak tipe penghuni.",
		oneTime: true
	},
	{
		id: "theme_suite_hotel",
		category: "eksklusif",
		icon: "🛎️",
		name: "Tema Kamar Suite Hotel VIP",
		cost: 25,
		tag: "Tema VIP",
		desc: "Wallpaper & sprei kelas hotel bintang lima — gratis dipasang di semua kamar kost.",
		oneTime: true
	},
	{
		id: "theme_gaming_rgb",
		category: "eksklusif",
		icon: "🎮",
		name: "Tema Kamar Gaming RGB",
		cost: 22,
		tag: "Tema Spesial",
		desc: "Nuansa neon ungu gelap favorit freelancer & penghuni nokturnal — gratis dipasang di semua kamar.",
		oneTime: true
	},
	{
		id: "theme_villa_bali",
		category: "eksklusif",
		icon: "🌴",
		name: "Tema Kamar Villa Bali Tropis",
		cost: 25,
		tag: "Tema Spesial",
		desc: "Suasana resor tropis kayu & hijau alami — disukai banyak profil penghuni kelas atas.",
		oneTime: true
	},
	{
		id: "theme_loft_industrial",
		category: "eksklusif",
		icon: "🧱",
		name: "Tema Kamar Loft Industrial",
		cost: 22,
		tag: "Tema Spesial",
		desc: "Gaya loft urban modern semen ekspos & aksen tembaga hangat — gratis pasang di semua kamar.",
		oneTime: true
	},
	{
		id: "decor_air_mancur",
		category: "eksklusif",
		icon: "⛲",
		name: "Air Mancur Halaman Sultan",
		cost: 30,
		tag: "Dekor Eksklusif",
		desc: "Air mancur mewah di depan kost (+4,5 daya tarik, +1,4 kepuasan, +7% calon penghuni).",
		oneTime: true
	},
	{
		id: "decor_patung",
		category: "eksklusif",
		icon: "🗽",
		name: "Patung Maskot Juragan Emas",
		cost: 40,
		tag: "Dekor Legenda",
		desc: "Monumen emas ikonik di pekarangan kost (+5,5 daya tarik, +1,5 kepuasan, +10% calon penghuni).",
		oneTime: true
	},
	{
		id: "decor_kucing_oren",
		category: "eksklusif",
		icon: "🐈",
		name: "Kucing Oren Juragan",
		cost: 35,
		tag: "Maskot Hidup",
		desc: "Kucing oren gemoy beranimasi yang santai di halaman kost — ikut tampil saat teman berkunjung!",
		oneTime: true
	},
	{
		id: "decor_kolam_koi",
		category: "eksklusif",
		icon: "🐟",
		name: "Kolam Ikan Koi Hidup",
		cost: 40,
		tag: "Maskot Hidup",
		desc: "Kolam batu alam dengan ikan koi berenang di halaman kost (+4,5 daya tarik, +1,6 kepuasan).",
		oneTime: true
	},
	{
		id: "decor_vespa_klasik",
		category: "eksklusif",
		icon: "🛵",
		name: "Vespa Klasik Juragan",
		cost: 30,
		tag: "Kendaraan",
		desc: "Skuter retro warna mint-krem terparkir manis di depan gerbang kost (+3,5 daya tarik, +5% calon).",
		oneTime: true
	},
	{
		id: "decor_mobil_sport",
		category: "eksklusif",
		icon: "🏎️",
		name: "Mobil Sport Juragan",
		cost: 45,
		tag: "Kendaraan Sultan",
		desc: "Mobil sport merah-emas gagah terparkir di depan kost — mencolok di Peta & kunjungan teman!",
		oneTime: true
	},
	{
		id: "decor_rooftop_taman",
		category: "eksklusif",
		icon: "🌿",
		name: "Taman Gantung Rooftop",
		cost: 40,
		tag: "Atap Eksklusif",
		desc: "Pergola hijau & tanaman tropis di puncak gedung kost (+5 daya tarik, +1,8 kepuasan).",
		oneTime: true
	},
	{
		id: "decor_helipad_sultan",
		category: "eksklusif",
		icon: "🚁",
		name: "Helipad Mini Sultan",
		cost: 60,
		tag: "Atap Legenda",
		desc: "Landasan helikopter mini berikon H di puncak gedung kost — simbol juragan paling ikonik!",
		oneTime: true
	},
	{
		id: "decor_lampu_gantung",
		category: "eksklusif",
		icon: "✨",
		name: "Lampu Gantung String Lights",
		cost: 28,
		tag: "Suasana Malam",
		desc: "Deretan lampu hangat bergelantungan di kost yang menyala syahdu saat malam (+3,5 daya tarik, lebih aman).",
		oneTime: true
	},
	{
		id: "sultan_badge",
		category: "eksklusif",
		icon: "👑",
		name: "Lencana Juragan Sultan",
		cost: 35,
		tag: "Lencana Profil",
		desc: "Tampilkan lencana eksklusif \"👑 Sultan\" di samping nama kostmu pada HUD & profil.",
		oneTime: true
	},
	{
		id: "golden_frame",
		category: "eksklusif",
		icon: "🌟",
		name: "Bingkai & Nama Berkilau Emas",
		cost: 30,
		tag: "Status Sosial",
		desc: "Bingkai emas berkilau untuk nama kost & profilmu di HUD, Papan Peringkat, serta kartu kunjungan teman.",
		oneTime: true
	},
	{
		id: "auto_screen",
		category: "qol",
		icon: "🕶️",
		name: "Kacamata Detektif (Auto-Screening)",
		cost: 25,
		tag: "QoL Permanen",
		desc: "Seluruh sifat, kebiasaan tersembunyi, & keandalan calon penghuni langsung terbongkar otomatis tanpa risiko tersinggung.",
		oneTime: true
	},
	{
		id: "smart_assist",
		category: "qol",
		icon: "🤖",
		name: "Asisten Pintar: Auto-Supply & Rawat",
		cost: 30,
		tag: "QoL Permanen",
		desc: "Otomatis isi stok (<35%) & rawat kamar (<65%) lebih cepat + diskon biaya isi ulang otomatis 15% (tetap bayar kas normal).",
		oneTime: true
	},
	{
		id: "decor_presets",
		category: "qol",
		icon: "🎨",
		name: "Slot Preset Tema Kost (3 Slot)",
		cost: 15,
		tag: "QoL Permanen",
		desc: "Simpan hingga 3 kombinasi Fasad + Papan Nama + Tema Kamar favorit, lalu ganti tampilan seluruh kost dalam 1 klik!",
		oneTime: true
	},
	{
		id: "builder_slot",
		category: "qol",
		icon: "👷",
		name: "+1 Slot Proyek Tukang",
		cost: 20,
		tag: "Permanen",
		desc: "Tambah permanen kapasitas proyek pembangunan bersamaan (maks. +2 slot tambahan)."
	},
	{
		id: "rush_projects",
		category: "utilitas",
		icon: "⚡",
		name: "Percepat Semua Tukang",
		cost: 8,
		tag: "Instan",
		desc: "Selesaikan seluruh proyek bangun kamar & lantai yang sedang berjalan saat ini juga."
	},
	{
		id: "vip_prospects",
		category: "utilitas",
		icon: "🌟",
		name: "Iklan VIP Instan",
		cost: 10,
		tag: "Calon Penghuni",
		desc: "Datangkan hingga 2 calon penghuni berkualitas tinggi (andal bayar & anggaran mantap) ke kamar kosong."
	},
	{
		id: "sparkle_kost",
		category: "utilitas",
		icon: "✨",
		name: "Perawatan Total + Pamor",
		cost: 12,
		tag: "Reputasi",
		desc: "Seluruh kamar langsung bersih & kondisi 100%, ditambah +5 Reputasi kost."
	},
	{
		id: "anti_sial_30d",
		category: "utilitas",
		icon: "🛡️",
		name: "Asuransi Anti-Sial 30 Hari",
		cost: 10,
		tag: "Perlindungan",
		desc: "Lindungi kost selama 30 hari in-game dari kejadian kerusakan mendadak & gangguan keamanan (bisa ditumpuk maks. 90 hari)."
	},
	{
		id: "golden_lease",
		category: "utilitas",
		icon: "📜",
		name: "Surat Kontrak Emas",
		cost: 12,
		tag: "Penghuni Setia",
		desc: "Ikat 1 penghuni pilihan jadi betah 6 bulan ke depan: tidak pamit mendadak, kepuasan melonjak, & keandalan bayar ≥95%."
	},
	{
		id: "rename_voucher",
		category: "utilitas",
		icon: "🏷️",
		name: "Voucher Ganti Nama Kost & Juragan",
		cost: 10,
		tag: "Identitas",
		desc: "Ubah nama kost dan/atau nama juragan kapan saja tanpa syarat level maupun potongan uang kas."
	}
].map((x) => [x.id, x]));
/** Bulatkan nilai berlian ke presisi 0,1 💎 agar bebas galat floating-point. */
const roundDiamonds = (n) => Math.max(0, Math.round((Number(n) || 0) * 10) / 10);
/** Saldo berlian pemain saat ini (presisi 0,1 💎; aman untuk simpanan lama yang belum punya field `diamonds`). */
const diamondsOf = (state) => roundDiamonds(state.diamonds ?? 0);
/** Tambah berlian ke akun pemain (mendukung pecahan 0,1 💎). */
function addDiamonds(state, amount) {
	const add = roundDiamonds(amount);
	if (add <= 0) return;
	state.diamonds = roundDiamonds(diamondsOf(state) + add);
}
/** Hitung hadiah berlian untuk tiap misi utama berdasarkan bobot XP/kasnya (0,1 sampai 1 💎). */
function missionDiamonds(def) {
	if (def.xp >= 140 || def.cash >= 5e6) return 1;
	if (def.xp >= 90 || def.cash >= 3e6) return .6;
	if (def.xp >= 60 || def.cash >= 2e6) return .4;
	if (def.xp >= 40 || def.cash >= 1e6) return .3;
	if (def.xp >= 25 || def.cash >= 5e5) return .2;
	return .1;
}
const DECOR_ITEM_MAP = {
	decor_air_mancur: "air_mancur_sultan",
	decor_patung: "patung_juragan",
	decor_kucing_oren: "kucing_oren",
	decor_kolam_koi: "kolam_koi",
	decor_vespa_klasik: "vespa_klasik",
	decor_mobil_sport: "mobil_sport",
	decor_rooftop_taman: "rooftop_taman",
	decor_helipad_sultan: "helipad_sultan",
	decor_lampu_gantung: "lampu_gantung"
};
/** Cek apakah item eksklusif satu-kali di Toko Berlian sudah dimiliki pemain. */
function ownsDiamondItem(state, itemId) {
	const decId = DECOR_ITEM_MAP[itemId];
	if (decId) return hasDecor(state, decId);
	switch (itemId) {
		case "facade_marmer": return hasFacade(state, "marmer");
		case "facade_cyber": return hasFacade(state, "cyber");
		case "facade_sultan": return hasFacade(state, "sultan");
		case "sign_neon_sultan": return hasSign(state, "neon_sultan");
		case "sign_marmer_emas": return hasSign(state, "marmer_emas");
		case "theme_japandi": return hasRoomTheme(state, "japandi");
		case "theme_suite_hotel": return hasRoomTheme(state, "suite_hotel");
		case "theme_gaming_rgb": return hasRoomTheme(state, "gaming_rgb");
		case "theme_villa_bali": return hasRoomTheme(state, "villa_bali");
		case "theme_loft_industrial": return hasRoomTheme(state, "loft_industrial");
		case "sultan_badge": return !!state.decor.supporterBadge;
		case "golden_frame": return !!state.decor.goldenFrame;
		case "auto_screen": return !!state.world?.autoScreen;
		case "smart_assist": return !!state.world?.smartAssist;
		case "decor_presets": return !!state.decor.presetsUnlocked;
		default: return false;
	}
}
function unlockFacade(state, id) {
	const prev = state.decor.facade;
	const list = state.decor.ownedFacades ??= ["mint"];
	if (!list.includes(prev)) list.push(prev);
	if (!list.includes(id)) list.push(id);
	state.decor.facade = id;
}
function unlockSign(state, id) {
	const prev = state.decor.sign;
	const list = state.decor.ownedSigns ??= ["klasik"];
	if (!list.includes(prev)) list.push(prev);
	if (!list.includes(id)) list.push(id);
	state.decor.sign = id;
}
function unlockTheme(state, id) {
	const list = state.decor.ownedThemes ??= ["polos"];
	if (!list.includes(id)) list.push(id);
}
/** Tukar Berlian (💎) di Toko Berlian — 100% eksklusif, deterministik & aman terhadap replay server. */
function redeemDiamond(state, ctx, itemId, opts) {
	const item = DIAMOND_SHOP_BY_ID[itemId];
	if (!item) return fail("err.bad_item");
	if (item.oneTime && ownsDiamondItem(state, itemId)) return fail("err.already_has");
	if (diamondsOf(state) < item.cost) return fail("err.no_diamonds");
	if (itemId === "facade_marmer" || itemId === "facade_cyber" || itemId === "facade_sultan") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		unlockFacade(state, itemId.slice(7));
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "sign_neon_sultan" || itemId === "sign_marmer_emas") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		unlockSign(state, itemId.slice(5));
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "theme_japandi" || itemId === "theme_suite_hotel" || itemId === "theme_gaming_rgb" || itemId === "theme_villa_bali" || itemId === "theme_loft_industrial") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		unlockTheme(state, itemId.slice(6));
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	const decId = DECOR_ITEM_MAP[itemId];
	if (decId) {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		if (!state.decor.owned.includes(decId)) state.decor.owned.push(decId);
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "sultan_badge") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.decor.supporterBadge = true;
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "golden_frame") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.decor.goldenFrame = true;
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "auto_screen") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.world.autoScreen = true;
		for (const p of state.prospects) p.screened = fullScreenOf(p.profile);
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "smart_assist") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.world.smartAssist = true;
		state.automation = {
			...state.automation ?? {},
			autoSupply: true,
			autoCare: true
		};
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "decor_presets") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.decor.presetsUnlocked = true;
		state.decor.presets ??= [
			null,
			null,
			null
		];
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "rush_projects") {
		if (state.projects.length === 0) return fail("err.no_projects");
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		rushAllProjects(state, ctx);
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "vip_prospects") {
		const reserved = new Set(state.prospects.map((p) => p.roomId));
		const vacant = allRooms(state).filter((r) => !r.tenantId && !r.renovation && !reserved.has(r.id));
		if (vacant.length === 0) return fail("err.no_vacant_room");
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		const count = Math.min(2, vacant.length);
		for (let i = 0; i < count; i++) {
			const room = vacant[i];
			const profile = generateProfile(ctx.rng, state, {
				karyawan: 2.2,
				freelancer: 1.6,
				perawat: 1.3
			}, room.rent);
			if (room.type === "putra") profile.gender = "L";
			else if (room.type === "putri") profile.gender = "P";
			profile.payReliability = clamp(Math.max(profile.payReliability, .82), .82, 1);
			const minIncome = Math.ceil(room.rent * 2.4 / 5e4) * 5e4;
			if (profile.monthlyIncome < minIncome) profile.monthlyIncome = minIncome;
			const minBudget = Math.ceil(room.rent / Math.max(.8, inflationFactor(state.clock.elapsedDays)) / 1e4) * 1e4;
			if (profile.budget < minBudget) profile.budget = minBudget;
			const budget = prospectBudget(state, profile);
			const offer = prospectOffer(room.rent, Math.max(budget, room.rent));
			const id = nextId(state, "pro");
			if (!roomFits(room, profile.gender)) continue;
			state.prospects.push({
				id,
				profile,
				roomId: room.id,
				offer,
				expires: addDays(state.clock.date, 14),
				source: "vip_berlian",
				...state.world?.autoScreen ? { screened: fullScreenOf(profile) } : {}
			});
			pushMessage(state, ctx, {
				from: profile.name,
				kind: "prospect",
				textKey: "msg.prospect.ok",
				params: {
					name: profile.name,
					bu: playerTitle(state),
					sorry: REGION_BY_ID[profile.region].sorry,
					room: room.name,
					offer,
					rent: room.rent,
					occupation: `occupation.${OCCUPATION_BY_ID[profile.occupation].id}`
				},
				ref: {
					type: "prospect",
					id
				}
			});
		}
		addJournal(state, {
			kind: "penghuni",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "sparkle_kost") {
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		for (const r of allRooms(state)) {
			r.cleanliness = 100;
			r.condition = 100;
		}
		state.reputation = clamp(state.reputation + 5, 0, 100);
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "builder_slot") {
		const cur = state.world.extraBuilderSlots ?? 0;
		if (cur >= 2) return fail("err.maxed");
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.world.extraBuilderSlots = cur + 1;
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "anti_sial_30d") {
		const now = state.clock.elapsedDays;
		const curUntil = state.events.flags.anti_sial ?? 0;
		const base = curUntil > now ? curUntil : now;
		if (base - now >= 90) return fail("err.anti_sial_max");
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		state.events.flags.anti_sial = Math.min(now + 90, base + 30);
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "golden_lease") {
		const active = livingTenants(state).filter((t) => t.status !== "pindah");
		if (active.length === 0) return fail("err.no_tenant");
		const target = (opts?.tenantId ? active.find((t) => t.id === opts.tenantId) : null) ?? [...active].sort((a, b) => a.satisfaction - b.satisfaction)[0];
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		target.goldenLeaseUntilDay = Math.max(target.goldenLeaseUntilDay ?? 0, state.clock.elapsedDays) + 180;
		target.payReliability = Math.max(target.payReliability, .95);
		target.satisfaction = Math.max(target.satisfaction, 88);
		target.plannedStayMonths += 6;
		if (target.status === "pamit" && target.leaveReason === "tidak_betah") {
			target.status = "tinggal";
			target.leaveOn = null;
			target.leaveReason = null;
		}
		addJournal(state, {
			kind: "penghuni",
			textKey: "journal.redeem_diamond",
			params: {
				item: `${item.name} (${target.name})`,
				cost: item.cost
			}
		});
		return OK;
	}
	if (itemId === "rename_voucher") {
		const prop = state.properties[0];
		if (!prop) return fail("err.generic");
		const cleanKost = opts?.kostName?.trim() ?? "";
		const cleanPlayer = opts?.playerName?.trim() ?? "";
		if (!cleanKost && !cleanPlayer) return fail("err.name_length");
		if (cleanKost && (cleanKost.length < 3 || cleanKost.length > 30)) return fail("err.name_length");
		if (cleanPlayer && (cleanPlayer.length < 2 || cleanPlayer.length > 24)) return fail("err.name_length");
		if (cleanKost && containsProfanity(cleanKost) || cleanPlayer && containsProfanity(cleanPlayer)) return fail("err.profanity");
		if ((!cleanKost || cleanKost === prop.name) && (!cleanPlayer || cleanPlayer === state.player.name)) return fail("err.already_has");
		state.diamonds = roundDiamonds(diamondsOf(state) - item.cost);
		if (cleanKost) prop.name = cleanKost;
		if (cleanPlayer) state.player.name = cleanPlayer;
		addJournal(state, {
			kind: "bangunan",
			textKey: "journal.redeem_diamond",
			params: {
				item: item.name,
				cost: item.cost
			}
		});
		return OK;
	}
	return fail("err.bad_item");
}
// src/systems/progress.ts
const bump = (state, key, n = 1) => {
	state.stats[key] = (state.stats[key] ?? 0) + n;
};
/** Tambah XP; naik level memunculkan pesan (dan pembukaan fitur bila ada). */
function addXp(state, ctx, n) {
	if (n <= 0) return;
	const before = levelOf$1(state.progress.xp);
	state.progress.xp += n;
	const after = levelOf$1(state.progress.xp);
	for (let lv = before + 1; lv <= after; lv++) {
		addDiamonds(state, LEVEL_UP_DIAMONDS);
		const unlocked = Object.keys(GATES).find((f) => GATES[f] === lv);
		pushMessage(state, ctx, {
			from: "Kabar Kost",
			kind: "info",
			textKey: unlocked ? "msg.level_up_unlock" : "msg.level_up",
			params: {
				level: lv,
				feature: unlocked ? `gate.${unlocked}` : "gate.none"
			}
		});
	}
}
const occupied = (s) => allRooms(s).filter((r) => r.tenantId).length;
const stat = (k) => (s) => s.stats[k] ?? 0;
const avgSat = (s) => {
	const ts = livingTenants(s).filter((t) => t.status === "tinggal");
	return ts.length ? ts.reduce((a, t) => a + t.satisfaction, 0) / ts.length : 0;
};
const profitStreak = (s) => {
	let n = 0;
	for (const r of [...s.finance.reports].reverse()) if (r.net > 0) n++;
	else break;
	return Math.min(n, 3);
};
const MISSIONS = [
	{
		id: "isi_kamar",
		cash: 5e5,
		xp: 30,
		goal: (s) => allRooms(s).length,
		value: occupied
	},
	{
		id: "pasang_iklan",
		cash: 2e5,
		xp: 15,
		goal: () => 1,
		value: stat("campaigns")
	},
	{
		id: "tanya_calon",
		cash: 15e4,
		xp: 15,
		goal: () => 3,
		value: stat("screens")
	},
	{
		id: "acara_pertama",
		cash: 2e5,
		xp: 20,
		goal: () => 1,
		value: stat("gatherings")
	},
	{
		id: "fasilitas_pertama",
		cash: 3e5,
		xp: 20,
		goal: () => 1,
		value: stat("upgrades")
	},
	{
		id: "hias_pertama",
		cash: 2e5,
		xp: 20,
		goal: () => 1,
		value: (s) => s.decor.owned.length + (s.decor.facade !== "mint" ? 1 : 0) + (s.decor.sign !== "klasik" ? 1 : 0)
	},
	{
		id: "rekrut_karyawan",
		cash: 3e5,
		xp: 25,
		goal: () => 1,
		value: stat("hires")
	},
	{
		id: "tiga_untung",
		cash: 1e6,
		xp: 40,
		goal: () => 3,
		value: profitStreak
	},
	{
		id: "rep_60",
		cash: 1e6,
		xp: 40,
		goal: () => 60,
		value: (s) => Math.round(s.reputation)
	},
	{
		id: "puas_80",
		cash: 8e5,
		xp: 40,
		goal: () => 80,
		value: (s) => Math.round(avgSat(s))
	},
	{
		id: "bangun_warung",
		cash: 5e5,
		xp: 40,
		goal: () => 1,
		value: (s) => s.warung.level
	},
	{
		id: "kas_30jt",
		cash: 15e5,
		xp: 50,
		goal: () => 3e7,
		value: (s) => Math.max(0, s.finance.cash)
	},
	{
		id: "setahun",
		cash: 15e5,
		xp: 80,
		goal: () => 365,
		value: (s) => s.clock.elapsedDays
	},
	{
		id: "lahan_pertama",
		cash: 2e6,
		xp: 60,
		goal: () => 1,
		value: (s) => s.holdings.length
	},
	{
		id: "peringkat_1",
		cash: 2e6,
		xp: 70,
		goal: () => 1,
		value: (s) => ranking(s)[0]?.player ? 1 : 0
	},
	{
		id: "rep_80",
		cash: 3e6,
		xp: 100,
		goal: () => 80,
		value: (s) => Math.round(s.reputation)
	},
	{
		id: "kekayaan_100jt",
		cash: 5e6,
		xp: 150,
		goal: () => 1e8,
		value: (s) => Math.max(0, netWorth(s))
	}
];
const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
function missionStatuses(state) {
	return MISSIONS.map((def) => {
		const goal = def.goal(state);
		const value = Math.min(def.value(state), goal);
		return {
			def,
			value,
			goal,
			done: value >= goal,
			claimed: state.missions.claimed.includes(def.id)
		};
	});
}
const MONTHLY_KINDS = [
	"profit",
	"avg_sat",
	"clean_rooms",
	"care_actions",
	"occupancy"
];
function hashMission(key) {
	let h = 2166136261;
	for (let i = 0; i < key.length; i++) {
		h ^= key.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
const careActionTotal = (s) => (s.stats.roomManaged ?? 0) + (s.stats.upgrades ?? 0) + (s.stats.gatherings ?? 0) + (s.stats.suppliesRefilled ?? 0);
/** Buat misi bulanan baru secara deterministik (tanpa menyentuh ctx.rng). */
function createMonthlyMission(state) {
	const period = periodOf(state.clock.date);
	const idx = hashMission(`${state.meta.seed}|${period}`) % MONTHLY_KINDS.length;
	const kind = MONTHLY_KINDS[idx];
	const rooms = allRooms(state).length || 6;
	switch (kind) {
		case "profit": return {
			period,
			kind,
			goal: Math.max(1e6, rooms * 3e5),
			baseline: 0,
			cash: 6e5,
			xp: 25,
			claimed: false
		};
		case "avg_sat": return {
			period,
			kind,
			goal: 75,
			baseline: 0,
			cash: 5e5,
			xp: 25,
			claimed: false
		};
		case "clean_rooms": return {
			period,
			kind,
			goal: 85,
			baseline: 0,
			cash: 45e4,
			xp: 20,
			claimed: false
		};
		case "care_actions": return {
			period,
			kind,
			goal: 3,
			baseline: careActionTotal(state),
			cash: 5e5,
			xp: 25,
			claimed: false
		};
		case "occupancy": return {
			period,
			kind,
			goal: 75,
			baseline: 0,
			cash: 65e4,
			xp: 30,
			claimed: false
		};
	}
}
const WEEKLY_KINDS = [
	"avg_sat",
	"clean_rooms",
	"care_actions",
	"occupancy"
];
/**
* Misi mingguan: berganti tiap 7 hari permainan (deterministik, tanpa ctx.rng). Targetnya relatif terhadap keadaan saat
* dibuat (naik sedikit dari sekarang), sehingga tak pernah langsung selesai begitu muncul.
*/
function createWeeklyMission(state) {
	const period = `w${Math.floor(state.clock.elapsedDays / 7)}`;
	const rooms = allRooms(state);
	const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
	const sat = Math.round(avgSat(state));
	const clean = rooms.length ? Math.round(rooms.reduce((a, r) => a + r.cleanliness, 0) / rooms.length) : 0;
	const occ = rooms.length ? Math.round(occupied(state) / rooms.length * 100) : 0;
	const kinds = WEEKLY_KINDS.filter((k) => k === "avg_sat" ? sat < 92 : k === "clean_rooms" ? clean < 94 : k === "occupancy" ? occ <= 85 : true);
	const kind = kinds[hashMission(`${state.meta.seed}|${period}`) % kinds.length];
	switch (kind) {
		case "avg_sat": return {
			period,
			kind,
			goal: clamp(sat + 5, 65, 96),
			baseline: 0,
			cash: 25e4,
			xp: 10,
			claimed: false
		};
		case "clean_rooms": return {
			period,
			kind,
			goal: clamp(clean + 6, 70, 98),
			baseline: 0,
			cash: 22e4,
			xp: 10,
			claimed: false
		};
		case "occupancy": return {
			period,
			kind,
			goal: clamp(occ + 12, 60, 100),
			baseline: 0,
			cash: 3e5,
			xp: 12,
			claimed: false
		};
		default: return {
			period,
			kind: "care_actions",
			goal: 2,
			baseline: careActionTotal(state),
			cash: 26e4,
			xp: 12,
			claimed: false
		};
	}
}
function monthlyMissionStatus(state) {
	return statusOfMission(state, state.missions.monthly);
}
function weeklyMissionStatus(state) {
	return statusOfMission(state, state.missions.weekly);
}
function statusOfMission(state, m) {
	if (!m) return null;
	let raw = 0;
	switch (m.kind) {
		case "profit": {
			const rep = state.finance.reports.find((r) => r.period === m.period);
			const net = rep ? rep.net : state.finance.ledger.filter((e) => e.period === m.period).reduce((a, e) => a + (e.kind === "income" ? e.amount : -e.amount), 0);
			raw = Math.max(0, net);
			break;
		}
		case "avg_sat":
			raw = Math.round(avgSat(state));
			break;
		case "clean_rooms": {
			const rooms = allRooms(state);
			raw = rooms.length ? Math.round(rooms.reduce((a, r) => a + r.cleanliness, 0) / rooms.length) : 0;
			break;
		}
		case "care_actions":
			raw = Math.max(0, careActionTotal(state) - m.baseline);
			break;
		case "occupancy": {
			const total = allRooms(state).length;
			raw = total ? Math.round(occupied(state) / total * 100) : 0;
			break;
		}
	}
	const value = Math.min(raw, m.goal);
	return {
		mission: m,
		value,
		goal: m.goal,
		done: value >= m.goal,
		claimed: m.claimed
	};
}
function claimMonthlyMission(state, ctx) {
	return claimPeriodMission(state, ctx, monthlyMissionStatus(state), MONTHLY_MISSION_DIAMONDS);
}
function claimWeeklyMission(state, ctx) {
	return claimPeriodMission(state, ctx, weeklyMissionStatus(state), WEEKLY_MISSION_DIAMONDS);
}
function claimPeriodMission(state, ctx, st, diamonds = 0) {
	if (!st) return fail("err.bad_mission");
	if (st.claimed) return fail("err.already_claimed");
	if (!st.done) return fail("err.mission_open");
	st.mission.claimed = true;
	state.finance.cash += st.mission.cash;
	state.finance.ledger.push({
		date: { ...state.clock.date },
		period: periodOf(state.clock.date),
		kind: "income",
		category: "misi",
		amount: st.mission.cash
	});
	addDiamonds(state, diamonds);
	addXp(state, ctx, st.mission.xp);
	return OK;
}
function claimMission(state, ctx, id) {
	const def = MISSION_BY_ID[id];
	if (!def) return fail("err.bad_mission");
	const st = missionStatuses(state).find((m) => m.def.id === id);
	if (st.claimed) return fail("err.already_claimed");
	if (!st.done) return fail("err.mission_open");
	state.missions.claimed.push(id);
	state.finance.cash += def.cash;
	state.finance.ledger.push({
		date: { ...state.clock.date },
		period: `${state.clock.date.y}-${String(state.clock.date.m).padStart(2, "0")}`,
		kind: "income",
		category: "misi",
		amount: def.cash
	});
	addDiamonds(state, missionDiamonds(def));
	addXp(state, ctx, def.xp);
	return OK;
}
const progressSystem = {
	id: "progress",
	onDay(state, ctx) {
		const want = wantedSeasonal(state);
		const cur = state.missions.seasonal;
		if (want && (!cur || cur.key !== want.key)) state.missions.seasonal = want;
		else if (!want && cur && (cur.claimed || (state.stats[cur.stat] ?? 0) - cur.baseline < cur.goal)) state.missions.seasonal = null;
		if (!state.missions.weekly || state.clock.elapsedDays % 7 === 0 && state.missions.weekly.period !== `w${Math.floor(state.clock.elapsedDays / 7)}`) state.missions.weekly = createWeeklyMission(state);
		for (const m of missionStatuses(state)) {
			const key = `notified_${m.def.id}`;
			if (m.done && !m.claimed && !state.stats[key]) {
				state.stats[key] = 1;
				pushMessage(state, ctx, {
					from: "Misi",
					kind: "info",
					textKey: "msg.mission_done",
					params: { mission: `mission.${m.def.id}` }
				});
			}
		}
	},
	onMonthStart(state, ctx) {
		const rooms = allRooms(state);
		const occ = rooms.length ? occupied(state) / rooms.length : 0;
		const last = state.finance.reports.at(-1);
		addXp(state, ctx, 25 + Math.round(occ * 25) + (last && last.net > 0 ? 15 : 0));
		state.missions.monthly = createMonthlyMission(state);
	}
};
/** Misi tiap musim: urutan = prioritas bila beberapa musim berlangsung bersamaan. */
const SEASON_MISSIONS = [
	{
		season: "tahun_ajaran",
		stat: "moveIns",
		goal: 2,
		cash: 7e5,
		xp: 25,
		renew: "year"
	},
	{
		season: "ramadan",
		stat: "gatherings",
		goal: 1,
		cash: 5e5,
		xp: 20,
		renew: "year"
	},
	{
		season: "agustusan",
		stat: "gatherings",
		goal: 1,
		cash: 4e5,
		xp: 20,
		renew: "year"
	},
	{
		season: "lebaran",
		stat: "suppliesRefilled",
		goal: 1,
		cash: 3e5,
		xp: 15,
		renew: "year"
	},
	{
		season: "natal",
		stat: "roomManaged",
		goal: 2,
		cash: 3e5,
		xp: 15,
		renew: "year"
	},
	{
		season: "imlek",
		stat: "roomManaged",
		goal: 2,
		cash: 3e5,
		xp: 15,
		renew: "year"
	},
	{
		season: "akhir_tahun",
		stat: "roomManaged",
		goal: 2,
		cash: 3e5,
		xp: 15,
		renew: "year"
	},
	{
		season: "hujan",
		stat: "roomManaged",
		goal: 4,
		cash: 35e4,
		xp: 15,
		renew: "month"
	}
];
/** Misi musiman yang seharusnya aktif hari ini (null bila tak ada musim bermisi). */
function wantedSeasonal(state) {
	const now = seasonsOn(state.clock.date);
	const def = SEASON_MISSIONS.find((m) => now.has(m.season));
	if (!def) return null;
	const d = state.clock.date;
	return {
		key: def.renew === "month" ? `${def.season}:${d.y}-${d.m}` : `${def.season}:${d.y}`,
		season: def.season,
		stat: def.stat,
		goal: def.goal,
		baseline: state.stats[def.stat] ?? 0,
		cash: def.cash,
		xp: def.xp,
		claimed: false
	};
}
function seasonalMissionStatus(state) {
	const m = state.missions.seasonal;
	if (!m) return null;
	const value = Math.min(m.goal, Math.max(0, (state.stats[m.stat] ?? 0) - m.baseline));
	return {
		mission: m,
		value,
		goal: m.goal,
		done: value >= m.goal,
		claimed: m.claimed
	};
}
function claimSeasonalMission(state, ctx) {
	const st = seasonalMissionStatus(state);
	if (!st) return fail("err.bad_mission");
	if (st.claimed) return fail("err.already_claimed");
	if (!st.done) return fail("err.mission_open");
	st.mission.claimed = true;
	state.finance.cash += st.mission.cash;
	state.finance.ledger.push({
		date: { ...state.clock.date },
		period: periodOf(state.clock.date),
		kind: "income",
		category: "misi",
		amount: st.mission.cash
	});
	addDiamonds(state, SEASONAL_MISSION_DIAMONDS);
	addXp(state, ctx, st.mission.xp);
	return OK;
}
// src/data/stories.ts
const STORY_ARCS = [
	{
		id: "skripsi_larut",
		chapters: [
			"cerita_skripsi_1",
			"cerita_skripsi_2",
			"cerita_skripsi_3"
		],
		endings: [
			{
				id: "syukuran",
				flag: "x_story_skripsi_end_syukuran"
			},
			{
				id: "hangat",
				flag: "x_story_skripsi_end_hangat"
			},
			{
				id: "formal",
				flag: "x_story_skripsi_end_formal"
			},
			{
				id: "lewat",
				flag: "x_story_skripsi_end_lewat"
			}
		]
	},
	{
		id: "penggusuran_gang",
		chapters: [
			"cerita_pengembang_1",
			"cerita_pengembang_2",
			"cerita_pengembang_3"
		],
		endings: [
			{
				id: "bangkit",
				flag: "x_story_gang_end_bangkit"
			},
			{
				id: "mandiri",
				flag: "x_story_gang_end_mandiri"
			},
			{
				id: "tenang",
				flag: "x_story_gang_end_tenang"
			},
			{
				id: "lewat",
				flag: "x_story_gang_end_lewat"
			}
		]
	},
	{
		id: "liputan_media",
		chapters: [
			"cerita_liputan_1",
			"cerita_liputan_2",
			"cerita_liputan_3"
		],
		endings: [
			{
				id: "privat",
				flag: "x_story_liputan_end_privat"
			},
			{
				id: "reuni",
				flag: "x_story_liputan_end_reuni"
			},
			{
				id: "terkenal",
				flag: "x_story_liputan_end_terkenal"
			},
			{
				id: "sederhana",
				flag: "x_story_liputan_end_sederhana"
			},
			{
				id: "lewat",
				flag: "x_story_liputan_end_lewat"
			}
		]
	},
	{
		id: "paguyuban_juragan",
		chapters: [
			"cerita_paguyuban_1",
			"cerita_paguyuban_2",
			"cerita_paguyuban_3"
		],
		endings: [
			{
				id: "mandiri",
				flag: "x_story_paguyuban_end_mandiri"
			},
			{
				id: "ketua",
				flag: "x_story_paguyuban_end_ketua"
			},
			{
				id: "aktif",
				flag: "x_story_paguyuban_end_aktif"
			},
			{
				id: "ringan",
				flag: "x_story_paguyuban_end_ringan"
			},
			{
				id: "lewat",
				flag: "x_story_paguyuban_end_lewat"
			}
		]
	}
];
Object.fromEntries(STORY_ARCS.map((s) => [s.id, s]));
// src/systems/stories.ts
const storiesSystem = {
	id: "stories",
	onDay(state, ctx) {
		for (const arc of STORY_ARCS) {
			const startKey = `story_started_${arc.id}`;
			const ch1 = arc.chapters[0];
			if ((state.events.seen[ch1] ?? 0) > 0 && !state.stats[startKey]) {
				state.stats[startKey] = 1;
				addJournal(state, {
					kind: "cerita",
					textKey: "journal.story_start",
					params: { story: `story.${arc.id}` }
				});
			}
			if (state.stories.completed[arc.id]) continue;
			const ended = arc.endings.find((e) => flagActive(state, e.flag));
			if (!ended) continue;
			state.stories.completed[arc.id] = {
				ending: ended.id,
				date: { ...state.clock.date }
			};
			addJournal(state, {
				kind: "cerita",
				textKey: "journal.story_end",
				params: {
					story: `story.${arc.id}`,
					ending: `storyend.${arc.id}.${ended.id}`
				}
			});
			pushMessage(state, ctx, {
				from: "Kabar Kost",
				kind: "info",
				textKey: "msg.story_done",
				params: { story: `story.${arc.id}` }
			});
			addXp(state, ctx, 50);
		}
	}
};
// src/data/achievements.ts
const TIER_XP = {
	perunggu: 20,
	perak: 40,
	emas: 80,
	legenda: 150
};
const ACHIEVEMENTS = [
	{
		id: "penuh_pertama",
		tier: "perunggu",
		check(state) {
			const rooms = allRooms(state);
			return rooms.length > 0 && rooms.every((r) => !!r.tenantId);
		}
	},
	{
		id: "tuan_rumah_hangat",
		tier: "perunggu",
		check: (state) => (state.stats.gatherings ?? 0) >= 5
	},
	{
		id: "bebas_utang",
		tier: "perunggu",
		check: (state) => (state.stats.loansTaken ?? 0) >= 1 && state.loans.length === 0 && state.credit >= 60
	},
	{
		id: "juragan_ramah",
		tier: "perak",
		check(state) {
			const active = livingTenants(state).filter((t) => t.status === "tinggal");
			if (active.length < 4) return false;
			return active.reduce((a, t) => a + t.satisfaction, 0) / active.length >= 85;
		}
	},
	{
		id: "bebas_tunggakan",
		tier: "perak",
		check(state) {
			if (Object.values(state.tenants).reduce((a, t) => a + t.record.onTime, 0) < 15) return false;
			return !state.invoices.some((i) => i.status === "open" && compareDate(i.due, state.clock.date) < 0);
		}
	},
	{
		id: "lulus_bareng",
		tier: "perak",
		check(state) {
			return Object.values(state.tenants).filter((t) => t.status === "pindah" && (t.leaveReason === "lulus" || t.leaveReason === "menikah")).length >= 3;
		}
	},
	{
		id: "serba_lengkap",
		tier: "perak",
		check: (state) => (state.properties[0]?.common.length ?? 0) >= 4
	},
	{
		id: "tim_solid",
		tier: "perak",
		check: (state) => state.staff.length >= 4
	},
	{
		id: "warung_laris",
		tier: "perak",
		check: (state) => state.warung.level >= 3
	},
	{
		id: "tahan_badai",
		tier: "emas",
		check: (state) => (state.stats.resesiProfit ?? 0) >= 1
	},
	{
		id: "raja_gang",
		tier: "emas",
		check: (state) => state.holdings.length >= 3 && state.holdings.some((h) => h.building === "cabang")
	},
	{
		id: "tanpa_kabur",
		tier: "emas",
		check(state) {
			if (state.clock.elapsedDays < 365 || state.reputation < 70) return false;
			return !Object.values(state.tenants).some((t) => t.leaveReason === "kabur" || t.leaveReason === "diusir");
		}
	},
	{
		id: "penulis_cerita",
		tier: "emas",
		check: (state) => Object.keys(state.stories.completed).length >= 2
	},
	{
		id: "legenda_kost",
		tier: "emas",
		check: (state) => levelOf$1(state.progress.xp) >= 10 && netWorth(state) >= 15e7 && state.reputation >= 85
	}
];
/** Target Legenda: sasaran jangka panjang setelah Juragan Legenda, supaya pemain lama tetap punya tujuan. */
ACHIEVEMENTS.push({
	id: "miliarder",
	tier: "legenda",
	check: (state) => netWorth(state) >= 1e9
}, {
	id: "taipan",
	tier: "legenda",
	check: (state) => netWorth(state) >= 5e9
}, {
	id: "lima_tahun",
	tier: "legenda",
	check: (state) => state.clock.elapsedDays >= 1825 && state.reputation >= 80
}, {
	id: "juragan_jogja",
	tier: "perak",
	check: (state) => state.branches.some((b) => b.cityId === "yogyakarta")
}, {
	id: "raja_angkringan",
	tier: "perak",
	check: (state) => state.holdings.some((h) => h.building === "angkringan" && lotCityId(h.lotId) === "yogyakarta")
}, {
	id: "juragan_kampus",
	tier: "emas",
	check: (state) => state.branches.some((b) => b.cityId === "yogyakarta") && state.holdings.filter((h) => h.building && lotCityId(h.lotId) === "yogyakarta").length >= 4
}, {
	id: "warga_aktif",
	tier: "perunggu",
	check: (state) => (state.world?.rtRep ?? 0) >= 20
}, {
	id: "tokoh_kampung",
	tier: "emas",
	check: (state) => (state.world?.rtRep ?? 0) >= 60
}, {
	id: "pemburu_momen",
	tier: "perak",
	check: (state) => (state.stats.moments ?? 0) >= 15
}, {
	id: "cabang_tiga",
	tier: "legenda",
	check: (state) => state.holdings.filter((h) => h.building === "cabang").length >= 3
}, {
	id: "gedung_penuh",
	tier: "legenda",
	check(state) {
		const rooms = allRooms(state);
		return rooms.length >= 20 && rooms.every((r) => !!r.tenantId);
	}
}, {
	id: "kost_sempurna",
	tier: "legenda",
	check(state) {
		if (allRooms(state).length < 10 || state.reputation < 90) return false;
		const active = livingTenants(state).filter((t) => t.status === "tinggal");
		if (active.length < 8) return false;
		return active.reduce((a, t) => a + t.satisfaction, 0) / active.length >= 90;
	}
}, {
	id: "mandiri_kaya",
	tier: "legenda",
	check: (state) => netWorth(state) >= 5e8 && state.loans.length === 0 && state.credit >= 80
});
Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
// src/systems/achievements.ts
function checkAchievements(state, ctx) {
	for (const def of ACHIEVEMENTS) {
		if (state.achievements.unlocked[def.id]) continue;
		if (!def.check(state)) continue;
		state.achievements.unlocked[def.id] = { ...state.clock.date };
		addJournal(state, {
			kind: "prestasi",
			textKey: "journal.achievement",
			params: { name: `ach.${def.id}` }
		});
		pushMessage(state, ctx, {
			from: "Kabar Kost",
			kind: "info",
			textKey: "msg.achievement_unlocked",
			params: {
				name: `ach.${def.id}`,
				xp: TIER_XP[def.tier]
			}
		});
		addXp(state, ctx, TIER_XP[def.tier]);
	}
}
const achievementsSystem = {
	id: "achievements",
	onDay(state, ctx) {
		checkAchievements(state, ctx);
	},
	onMonthStart(state, ctx) {
		const lastReport = state.finance.reports.at(-1);
		const lastMarket = state.market.history.at(-1);
		if (lastReport && lastReport.net > 0 && lastMarket?.regime === "resesi") bump(state, "resesiProfit");
		checkAchievements(state, ctx);
	}
};
// src/data/career.ts
/** Jenjang karier juragan: tujuan jangka panjang dari kost kecil sampai legenda kota. */
const CAREER_TIERS = [
	{
		id: "pemula",
		level: 1,
		netWorth: 0,
		reputation: 0,
		branches: 0,
		days: 0,
		reward: {
			cash: 0,
			xp: 0
		}
	},
	{
		id: "mapan",
		level: 4,
		netWorth: 4e7,
		reputation: 55,
		branches: 0,
		days: 0,
		reward: {
			cash: 2e6,
			xp: 80
		}
	},
	{
		id: "kota",
		level: 8,
		netWorth: 15e7,
		reputation: 65,
		branches: 1,
		days: 0,
		reward: {
			cash: 8e6,
			xp: 200
		}
	},
	{
		id: "taipan",
		level: 11,
		netWorth: 4e8,
		reputation: 75,
		branches: 2,
		days: 540,
		reward: {
			cash: 25e6,
			xp: 400
		}
	},
	{
		id: "legenda",
		level: 13,
		netWorth: 9e8,
		reputation: 85,
		branches: 3,
		days: 1095,
		reward: {
			cash: 1e8,
			xp: 1e3
		}
	}
];
// src/systems/career.ts
/** Tingkat karier berikutnya, atau null bila sudah di puncak. */
const nextTier = (state) => CAREER_TIERS[state.career.tier + 1] ?? null;
function criteriaFor(state, tier) {
	const have = {
		level: levelOf$1(state.progress.xp),
		netWorth: Math.round(netWorth(state)),
		reputation: Math.round(state.reputation),
		branches: state.branches.length,
		days: state.clock.elapsedDays
	};
	const need = {
		level: tier.level,
		netWorth: tier.netWorth,
		reputation: tier.reputation,
		branches: tier.branches,
		days: tier.days
	};
	return Object.keys(have).filter((k) => need[k] > 0).map((k) => ({
		key: k,
		have: have[k],
		need: need[k],
		met: have[k] >= need[k]
	}));
}
const careerSystem = {
	id: "career",
	onMonthStart(state, ctx) {
		for (let guard = 0; guard < CAREER_TIERS.length; guard++) {
			const next = nextTier(state);
			if (!next || !criteriaFor(state, next).every((c) => c.met)) break;
			state.career.tier += 1;
			state.career.reached[next.id] = state.clock.elapsedDays;
			if (next.reward.cash > 0) book(state, {
				kind: "income",
				category: "lain",
				amount: next.reward.cash,
				note: `karier_${next.id}`
			});
			if (next.reward.xp > 0) addXp(state, ctx, next.reward.xp);
			addJournal(state, {
				kind: "prestasi",
				textKey: "journal.career",
				params: { tier: `career.${next.id}` }
			});
			pushMessage(state, ctx, {
				from: "Kabar Kost",
				kind: "info",
				textKey: next.id === "legenda" ? "msg.career_legend" : "msg.career_up",
				params: {
					tier: `career.${next.id}`,
					cash: next.reward.cash,
					xp: next.reward.xp
				}
			});
		}
	}
};
/** Cuplikan keadaan kost hari ini. */
function snapshotOf(state) {
	const rooms = allRooms(state);
	const living = livingTenants(state).filter((t) => t.status === "tinggal");
	return {
		day: state.clock.elapsedDays,
		cash: state.finance.cash,
		netWorth: Math.round(netWorth(state)),
		occupied: rooms.filter((r) => r.tenantId).length,
		rooms: rooms.length,
		reputation: Math.round(state.reputation * 10) / 10,
		satisfaction: living.length ? Math.round(living.reduce((a, t) => a + t.satisfaction, 0) / living.length * 10) / 10 : 0
	};
}
// src/systems/index.ts
/** Urutan eksekusi tetap supaya simulasi deterministik. */
const SYSTEMS = [
	roomsSystem,
	facilitiesSystem,
	constructionSystem,
	householdSystem,
	tenantsSystem,
	rulesSystem,
	socialSystem,
	suppliesSystem,
	wellbeingSystem,
	billingSystem,
	eventsSystem,
	marketingSystem,
	prospectsSystem,
	reputationSystem,
	economySystem,
	investSystem,
	branchesSystem,
	branchOpsSystem,
	cityEventsSystem,
	loansSystem,
	warungSystem,
	automationSystem,
	financeSystem,
	staffSystem,
	progressSystem,
	storiesSystem,
	achievementsSystem,
	careerSystem,
	{
		id: "digest",
		onDay(state) {
			state.digest.push(snapshotOf(state));
			if (state.digest.length > 120) state.digest.splice(0, state.digest.length - 120);
		}
	}
];
// src/engine/game.ts
function makeCtx(state) {
	return {
		rng: new Rng(state.rng),
		out: []
	};
}
/** Majukan satu hari. Mengembalikan pesan baru yang muncul. */
function advanceDay(state) {
	const ctx = makeCtx(state);
	state.clock.date = addDays(state.clock.date, 1);
	state.clock.elapsedDays += 1;
	const monthStart = state.clock.date.d === 1;
	for (const s of SYSTEMS) s.onDay?.(state, ctx);
	if (monthStart) for (const s of SYSTEMS) s.onMonthStart?.(state, ctx);
	sweepInbox(state);
	return ctx.out;
}
// src/systems/cityMoments.ts
const MOMENTS = [
	{
		id: "bakso_gang",
		icon: "🍜",
		title: "Gerobak Bakso Lewat Gang",
		place: "Gang Mawar",
		desc: "Abang bakso langganan lewat depan gang! Ngobrol sebentar dan traktir warga bikin suasana gang makin akrab.",
		x: 10.5,
		y: 12.2,
		cash: 25e4,
		rep: 1,
		xp: 8
	},
	{
		id: "calon_mrt",
		icon: "🧳",
		title: "Perantau Baru di MRT Setiabudi",
		place: "Stasiun MRT Setiabudi",
		desc: "Beberapa pekerja baru turun di MRT sambil cari hunian sekitar. Bagi kartu nama kost biar makin dikenal!",
		x: 25,
		y: 9.2,
		cash: 0,
		rep: 2,
		xp: 10
	},
	{
		id: "ondel_tugu",
		icon: "🎭",
		title: "Atraksi Ondel-Ondel Bundaran",
		place: "Taman Tugu",
		desc: "Rombongan ondel-ondel menghibur warga sekitar bundaran. Ikut meramaikan sekaligus mempromosikan lingkungan kost.",
		x: 26,
		y: 12.4,
		cash: 0,
		rep: 2,
		xp: 12
	},
	{
		id: "promo_warteg",
		icon: "🍛",
		title: "Promo Kilat Warteg Bahari",
		place: "Warteg Bahari",
		desc: "Pemilik Warteg Bahari mengajak kerja sama kupon makan anak kost dengan bagi hasil harian yang lumayan!",
		x: 17,
		y: 13.2,
		cash: 35e4,
		rep: 0,
		xp: 8
	},
	{
		id: "olahraga_tebet",
		icon: "🌳",
		title: "Komunitas Lari Tebet Eco Park",
		place: "Tebet Eco Park",
		desc: "Kenalan dengan komunitas lari pagi di jembatan oranye Eco Park — banyak anak muda Jaksel yang tertarik dengan kostmu.",
		x: 28.5,
		y: 33.2,
		cash: 0,
		rep: 2,
		xp: 10
	},
	{
		id: "kopi_scbd",
		icon: "☕",
		title: "Ngopi Bareng Pekerja SCBD",
		place: "SCBD Timur",
		desc: "Jejaring dengan pekerja kantoran di kafe Rasuna menghasilkan rujukan penyewa baru dan komisi referensi.",
		x: 47.5,
		y: 13.2,
		cash: 45e4,
		rep: 1,
		xp: 12
	}
];
const mk = (id, icon, title, place, desc, x, y, cash, rep, xp) => ({
	id,
	icon,
	title,
	place,
	desc,
	x,
	y,
	cash,
	rep,
	xp
});
/** Momen tambahan Jakarta: warna sehari-hari lingkungan kost. */
const EXTRA_MOMENTS = [
	mk("tukang_sayur", "🥬", "Tukang Sayur Langganan", "Gang Mawar", "Mang Ujang tukang sayur lewat, ibu-ibu kost belanja bareng. Kamu ikut ngobrol dan dapat kabar siapa yang cari kamar.", 9.5, 12.2, 15e4, 1, 8),
	mk("kerja_bakti_rt", "🧹", "Kerja Bakti Minggu Pagi", "Gang Mawar", "Warga RT kerja bakti bersihkan selokan. Ikut turun tangan membuat pengurus RT makin menghargaimu.", 10, 12.4, 0, 2, 10),
	mk("arisan_rt", "🍵", "Arisan Bapak-Bapak RT", "Pos Ronda", "Pak RT mengundangmu ke arisan. Silaturahmi ini membuka rujukan penyewa dari keluarga sekitar.", 13.5, 12.4, 3e5, 1, 10),
	mk("ojol_mangkal", "🛵", "Ojol Mangkal Depan Gang", "Halte Sudirman", "Pengemudi ojol langganan menawarkan antar-jemput penghuni dengan harga bersahabat. Kost makin praktis!", 15.5, 17.6, 0, 2, 9),
	mk("kopi_keliling", "☕", "Kopi Keliling Pagi Hari", "Jl. Sudirman", "Penjual kopi sepeda berhenti dekat kostmu. Sambil ngopi kamu dapat info tren sewa di sekitar.", 17, 15.7, 2e5, 0, 8),
	mk("pengajian", "🕌", "Pengajian Rutin Warga", "Mushola Gang", "Kamu ikut menyumbang konsumsi pengajian warga. Nama kostmu makin harum di lingkungan.", 8.5, 20.5, 0, 3, 8),
	mk("futsal_warga", "⚽", "Futsal Malam Warga", "Lapangan Gang Mawar", "Anak kost diajak futsal melawan tim warga. Seru, akrab, dan kostmu jadi bahan obrolan.", 2, 20.5, 1e5, 1, 10),
	mk("banjir_kiriman", "🌧️", "Siaga Banjir Kiriman", "Kali Tebet", "Pengurus RT menyiapkan karung pasir. Kamu ikut menyumbang tenaga, warga mengingat kebaikanmu.", 14, 27.5, 0, 2, 12),
	mk("pasar_kaget", "🛒", "Pasar Kaget Akhir Pekan", "Jl. Rasuna", "Pasar kaget ramai pengunjung. Bagi brosur kost dan beli jajanan untuk anak kost.", 43.5, 15.8, 25e4, 1, 10),
	mk("mural_kampung", "🎨", "Mural Kampung Warna-Warni", "Dinding Gang", "Pemuda karang taruna melukis mural. Kamu ikut menyumbang cat, dinding gang jadi spot foto baru.", 9.5, 9.5, 0, 2, 10)
];
/** Hadiah festival tahunan Jakarta (sekali per tahun saat musimnya). */
const JAKARTA_FESTIVALS = [
	{
		...mk("fest_agustusan", "🎌", "Lomba 17-an Kampung", "Lapangan Gang Mawar", "Panjat pinang, balap karung, dan tarik tambang! Anak kostmu ikut lomba dan kampung makin guyub.", 2, 20.5, 6e5, 2, 25),
		rt: 5,
		festival: "agustusan"
	},
	{
		...mk("fest_ramadan", "🌙", "Bazar Takjil Ramadan", "Lapangan Gang Mawar", "Bazar takjil sore ramai pembeli. Kamu membeli takjil untuk penghuni dan ikut buka puasa bersama warga.", 2, 20.5, 4e5, 2, 22),
		rt: 5,
		festival: "ramadan"
	},
	{
		...mk("fest_imlek", "🏮", "Lampion & Barongsai Imlek", "Lapangan Gang Mawar", "Pertunjukan barongsai dan lampion merah menghias kampung. Warga berkumpul dan kostmu ikut kecipratan keramaian.", 2, 20.5, 45e4, 2, 22),
		rt: 4,
		festival: "imlek"
	},
	{
		...mk("fest_natal", "🎄", "Pohon Natal & Bazar Akhir Tahun", "Lapangan Gang Mawar", "Pohon natal raksasa dinyalakan dan bazar akhir tahun digelar. Suasana hangat membuat kostmu semakin dikenal.", 2, 20.5, 45e4, 2, 22),
		rt: 4,
		festival: "natal"
	}
];
const NORTH_MOMENT = {
	id: "startup_utara",
	icon: "💼",
	title: "Meetup Startup Kawasan Utara",
	place: "Menara Inovasi Utara",
	desc: "Acara komunitas startup di Kawasan Utara ramai dihadiri pekerja remote. Kerja sama rekomendasi kost langsung membuahkan hasil!",
	x: 11,
	y: 3.6,
	cash: 55e4,
	rep: 2,
	xp: 14
};
const YOGYA_MOMENTS = [
	{
		id: "kopi_joss_likman",
		icon: "🏮",
		title: "Ngopi Joss di Angkringan Lik Man",
		place: "Angkringan Lik Man",
		desc: "Ngobrol santai sambil menyeruput kopi joss bersama mahasiswa UGM di lesehan. Banyak yang langsung tanya kamar kosong di kostmu!",
		x: 40.5,
		y: 23.2,
		cash: 28e4,
		rep: 1,
		xp: 10
	},
	{
		id: "maba_ugm",
		icon: "🎓",
		title: "Mahasiswa Baru UGM Cari Kost",
		place: "Bundaran UGM",
		desc: "Beberapa mahasiswa baru dan orang tua sedang berkeliling mencari kost nyaman sekitar Bulaksumur. Bagikan brosur kostmu!",
		x: 17.5,
		y: 16.4,
		cash: 0,
		rep: 2,
		xp: 12
	},
	{
		id: "karawitan_joglo",
		icon: "🎶",
		title: "Latihan Karawitan Pendopo Joglo",
		place: "Pendopo Joglo Pogung",
		desc: "Warga Pogung berkumpul latihan gamelan sore di Pendopo Joglo. Ikut menyumbang teh hangat bikin nama kostmu harum di kampung.",
		x: 37.5,
		y: 15.8,
		cash: 0,
		rep: 2,
		xp: 10
	},
	{
		id: "panen_sawah",
		icon: "🌾",
		title: "Panen Padi Sawah Kaki Merapi",
		place: "Persawahan Sinduadi",
		desc: "Suasana panen raya di kaki Merapi ramai warga & pesepeda pagi. Borong hasil panen segar untuk dapur kost dan raih bonus komunitas.",
		x: 28.5,
		y: 4.5,
		cash: 35e4,
		rep: 1,
		xp: 10
	},
	{
		id: "wisata_monjali",
		icon: "🏛️",
		title: "Rombongan Wisatawan Monjali",
		place: "Monumen Jogja Kembali",
		desc: "Rombongan wisata pelajar dan keluarga mampir ke Monjali — peluang emas promosi penginapan & kost eksklusif cabang Yogyakarta!",
		x: 46.5,
		y: 5.5,
		cash: 42e4,
		rep: 1,
		xp: 12
	}
];
/** Momen acak deterministik untuk hari ini (maks. 1× per hari permainan, mulai hari ke-2). Null bila sudah diambil atau belum waktunya. */
function cityMomentOf(state, cityId) {
	const day = state.clock.elapsedDays;
	if (day < 1) return null;
	if (state.world?.lastMomentDay === day) return null;
	const activeCity = cityId ?? state.meta.cityId;
	let h = day * 97;
	for (const ch of String(state.meta.seed)) h = h * 31 + ch.charCodeAt(0) | 0;
	const seed = Math.abs(h);
	if (activeCity === "yogyakarta") return YOGYA_MOMENTS[seed % YOGYA_MOMENTS.length] ?? YOGYA_MOMENTS[0];
	const date = state.clock.date;
	const seasons = seasonsOn(date);
	const fest = JAKARTA_FESTIVALS.find((f) => seasons.has(f.festival) && state.world?.festivalClaims?.[f.festival] !== date.y);
	if (fest && activeCity === "jakarta") return fest;
	const base = [...MOMENTS, ...EXTRA_MOMENTS];
	const pool = state.world?.unlockedNorth ? [...base, NORTH_MOMENT] : base;
	return pool[seed % pool.length] ?? MOMENTS[0];
}
/** Ambil bonus momen kota di peta (tervalidasi replay & dibatasi 1× per hari permainan). */
function claimCityMoment(state, ctx, cityId) {
	const moment = cityMomentOf(state, cityId);
	if (!moment) return fail("err.moment_claimed");
	state.world.lastMomentDay = state.clock.elapsedDays;
	if (moment.festival) state.world.festivalClaims = {
		...state.world.festivalClaims ?? {},
		[moment.festival]: state.clock.date.y
	};
	state.world.rtRep = clamp((state.world.rtRep ?? 0) + (moment.rt ?? 1), 0, 100);
	state.stats.moments = (state.stats.moments ?? 0) + 1;
	if (moment.cash > 0) book(state, {
		kind: "income",
		category: "lainnya",
		amount: moment.cash,
		note: `momen_${moment.id}`
	});
	if (moment.rep > 0) state.reputation = clamp(state.reputation + moment.rep, 0, 100);
	if (moment.xp > 0) addXp(state, ctx, moment.xp);
	addDiamonds(state, CITY_MOMENT_DIAMONDS);
	addJournal(state, {
		kind: "cerita",
		textKey: "journal.city_moment",
		params: { title: moment.title }
	});
	return OK;
}
// src/systems/inbox.ts
/** Urusan pesan ini sudah selesai (kejadian dijawab/lewat, calon diterima/ditolak/kedaluwarsa, tagihan lunas). */
function isFinished(state, m) {
	if (!m.ref) return false;
	const { type, id } = m.ref;
	if (type === "event") return !state.events.pending.some((p) => p.id === id);
	if (type === "prospect") return !state.prospects.some((p) => p.id === id);
	if (type === "invoice") return !state.invoices.some((i) => i.id === id && i.status === "open");
	return false;
}
/** Hapus pesan yang sudah dibaca dan urusannya selesai. Mengembalikan jumlah yang dibuang. */
function clearFinished(state) {
	const before = state.inbox.length;
	state.inbox = state.inbox.filter((m) => !(m.read && isFinished(state, m)));
	return before - state.inbox.length;
}
// src/systems/grant.ts
const VISIT_BONUS_CASH = 1e5;
const MAX_CASH = 1e9;
const MAX_XP = 5e4;
const MAX_DIAMONDS = 1e5;
/** Isi Berkah: stok dan kondisi kamar penuh. Deterministik (tanpa acak). */
function applyBless(st) {
	if (st.supplies) {
		st.supplies.token = 100;
		st.supplies.galon = 100;
		st.supplies.gas = 100;
	}
	if (st.warung && st.warung.level > 0) st.warung.stock = 100;
	for (const h of st.holdings) if (h.building) h.stock = 100;
	for (const r of allRooms(st)) {
		r.cleanliness = 100;
		r.condition = 100;
	}
}
/**
* Terapkan hadiah luar-mesin sebagai perintah deterministik, sehingga bisa ikut diputar ulang server.
* Server mengganti angkanya dengan data resmi (absen, hadiah admin, Saweria, kode redeem, bonus kunjungan) sebelum memutar.
*/
function applyGrant(state, g) {
	const cash = Math.round(Number(g.cash));
	const xp = Math.round(Number(g.xp));
	const rep = Math.round(Number(g.rep));
	const diamonds = Math.round(Number(g.diamonds ?? 0));
	if (![
		"daily",
		"gift",
		"redeem",
		"visit"
	].includes(g.source) || !g.ref || String(g.ref).length > 80) return fail("err.grant_invalid");
	if (![
		cash,
		xp,
		rep,
		diamonds
	].every(Number.isFinite) || cash < 0 || xp < 0 || rep < 0 || diamonds < 0 || cash > MAX_CASH || xp > MAX_XP || rep > 10 || diamonds > MAX_DIAMONDS) return fail("err.grant_invalid");
	if (cash > 0) book(state, {
		kind: "income",
		category: "lainnya",
		amount: cash,
		note: `hadiah_${g.source}`
	});
	if (xp > 0) state.progress.xp += xp;
	if (rep > 0) state.reputation = clamp(state.reputation + rep, 0, 100);
	if (diamonds > 0) addDiamonds(state, diamonds);
	if (g.bless) applyBless(state);
	if (g.clearLoans) state.loans = [];
	return OK;
}
// src/engine/commands.ts
/** Penghitung tindakan yang dipakai misi. */
const STAT_OF = {
	start_campaign: "campaigns",
	screen_prospect: "screens",
	host_gathering: "gatherings",
	buy_upgrade: "upgrades",
	build_common: "upgrades",
	hire_staff: "hires",
	take_loan: "loansTaken",
	accept_prospect: "moveIns",
	set_rule: "rulesChanged",
	set_rent: "rentSet",
	clean_room: "roomManaged",
	repair_room: "roomManaged",
	care_all: "roomManaged",
	bulk_upgrade: "upgrades",
	upgrade_common: "upgrades",
	refill_supply: "suppliesRefilled",
	add_room: "expansions",
	add_floor: "expansions"
};
/** Terapkan aksi pemain ke state. Tindakan yang berhasil menambah XP dan penghitung misi. */
function applyCommand(state, cmd) {
	const ctx = makeCtx(state);
	const r = run(state, ctx, cmd);
	sweepInbox(state);
	if (r.ok) {
		const key = STAT_OF[cmd.type];
		if (key) bump(state, key);
		const baseXp = COMMAND_XP[cmd.type];
		if (baseXp) {
			const ev = getLiveEvent();
			addXp(state, ctx, ev.active && ev.xpMult > 1 ? Math.round(baseXp * ev.xpMult) : baseXp);
		}
		if (cmd.type === "buy_lot") addJournal(state, {
			kind: "keuangan",
			textKey: "journal.buy_lot",
			params: { lot: lotById(cmd.lotId)?.name ?? cmd.lotId }
		});
		else if (cmd.type === "build_on_lot") addJournal(state, {
			kind: "bangunan",
			textKey: "journal.build_on_lot",
			params: {
				kind: `building.${cmd.kind}`,
				lot: lotById(cmd.lotId)?.name ?? cmd.lotId
			}
		});
		else if (cmd.type === "build_warung") addJournal(state, {
			kind: "bangunan",
			textKey: "journal.build_warung",
			params: {}
		});
		else if (cmd.type === "upgrade_warung") addJournal(state, {
			kind: "bangunan",
			textKey: "journal.upgrade_warung",
			params: { level: state.warung.level }
		});
	}
	return r;
}
function run(state, ctx, cmd) {
	switch (cmd.type) {
		case "accept_prospect": return acceptProspect(state, ctx, cmd.id, cmd.roomId);
		case "set_registration":
			state.registrationClosed = cmd.closed;
			return OK;
		case "reject_prospect": return rejectProspect(state, cmd.id);
		case "screen_prospect": return screenProspect(state, ctx, cmd.id);
		case "start_campaign": return startCampaign(state, cmd.channel);
		case "stop_campaign": return stopCampaign(state, cmd.id);
		case "set_rule": return setRule(state, cmd.rule, cmd.option);
		case "warn_tenant": return warnTenant(state, ctx, cmd.tenantId);
		case "raise_rent": return raiseRent(state, ctx, cmd.tenantId, cmd.pct);
		case "host_gathering": return holdGathering(state, ctx, cmd.id);
		case "claim_mission": return claimMission(state, ctx, cmd.id);
		case "build_warung": return buildWarung(state);
		case "upgrade_warung": return upgradeWarung(state);
		case "buy_decor": return buyDecor(state, cmd.id);
		case "set_facade": return setFacade(state, cmd.color);
		case "upgrade_building": return upgradeBuilding(state);
		case "set_room_theme": return setRoomTheme(state, cmd.roomId, cmd.theme);
		case "set_sign": return setSign(state, cmd.style);
		case "rename_kost": return renameKost(state, cmd.name);
		case "take_loan": return takeLoan(state, cmd.kind, cmd.amount, cmd.months);
		case "repay_loan": return repayLoan(state, cmd.id, cmd.amount);
		case "buy_lot": return buyLot(state, cmd.lotId);
		case "sell_lot": return sellLot(state, cmd.lotId);
		case "open_branch": return openBranch(state, cmd.cityId);
		case "upgrade_branch": return upgradeBranch(state, cmd.cityId);
		case "branch_manager": return setBranchManager(state, cmd.cityId, cmd.hire);
		case "branch_accept": return acceptBranchProspect(state, cmd.cityId, cmd.prospectId, cmd.roomId);
		case "branch_reject": return rejectBranchProspect(state, cmd.cityId, cmd.prospectId);
		case "branch_rent": return setBranchRoomRent(state, cmd.cityId, cmd.roomId, cmd.rent);
		case "branch_clean": return cleanBranchRoom(state, cmd.cityId, cmd.roomId);
		case "branch_evict": return evictBranchTenant(state, cmd.cityId, cmd.roomId);
		case "branch_activity": return doBranchActivity(state, cmd.cityId, cmd.activity);
		case "build_on_lot": return buildOnLot(state, cmd.lotId, cmd.kind);
		case "upgrade_lot": return upgradeLotBuilding(state, cmd.lotId);
		case "biz_promo": return runBizPromo(state, cmd.lotId);
		case "buy_upgrade": return buyUpgrade(state, cmd.roomId, cmd.upgrade);
		case "build_common": return buildCommon(state, cmd.id);
		case "hire_staff": return hireStaff(state, cmd.candidateId);
		case "fire_staff": return fireStaff(state, cmd.staffId);
		case "raise_wage": return raiseWage(state, cmd.staffId);
		case "move_tenant": return moveTenant(state, cmd.tenantId, cmd.roomId);
		case "collect": return collectInvoice(state, ctx, cmd.invoiceId);
		case "collect_all":
			for (const inv of state.invoices.filter((i) => i.status === "open" && compareDate(i.due, state.clock.date) <= 0)) collectInvoice(state, ctx, inv.id);
			return OK;
		case "defer": return deferInvoice(state, ctx, cmd.invoiceId, cmd.days);
		case "relief": return reliefInvoice(state, ctx, cmd.invoiceId, cmd.pct);
		case "negotiate_rent": return negotiateInvoice(state, ctx, cmd.invoiceId, cmd.approach);
		case "evict": return evictTenant(state, ctx, cmd.tenantId);
		case "set_rent": return setRent(state, cmd.roomId, cmd.rent);
		case "set_auto_rent":
			state.autoRent = cmd.on;
			return OK;
		case "clean_room": return cleanRoom(state, cmd.roomId);
		case "choose_event": return chooseEvent(state, ctx, cmd.pendingId, cmd.choice);
		case "repair_room": return repairRoom(state, cmd.roomId);
		case "care_all": return careAll(state);
		case "bulk_upgrade": return bulkUpgrade(state, cmd.upgrades);
		case "upgrade_common": return upgradeCommon(state, cmd.id);
		case "grant": return applyGrant(state, cmd);
		case "read_message": {
			const m = state.inbox.find((x) => x.id === cmd.id);
			if (!m) return fail("err.no_message");
			m.read = true;
			return OK;
		}
		case "read_all":
			for (const m of state.inbox) m.read = true;
			return OK;
		case "clear_done_messages": return clearFinished(state) > 0 ? OK : fail("err.no_change");
		case "add_room": return addRoom(state, cmd.floor, cmd.bathroom);
		case "add_floor": return addFloor(state);
		case "unlock_district": return unlockDistrict(state, ctx);
		case "acquire_landmark": return acquireLandmark(state, ctx, cmd.id);
		case "refill_supply": return refillSupply(state, cmd.kind);
		case "restock_warung": return restockWarung(state);
		case "restock_business": return restockBusiness(state, cmd.lotId);
		case "restock_all_businesses": return restockAllBusinesses(state);
		case "restock_everything": return restockEverything(state);
		case "set_automation": return setAutomation(state, cmd.key, cmd.on);
		case "claim_monthly_mission": return claimMonthlyMission(state, ctx);
		case "claim_weekly_mission": return claimWeeklyMission(state, ctx);
		case "claim_seasonal_mission": return claimSeasonalMission(state, ctx);
		case "train_staff": return trainStaff(state, cmd.staffId);
		case "call_tukang": return callTukang(state, ctx);
		case "pay_thr": return payThr(state);
		case "claim_city_moment": return claimCityMoment(state, ctx, cmd.cityId);
		case "save_decor_preset": return saveDecorPreset(state, cmd.slot, cmd.name);
		case "apply_decor_preset": return applyDecorPreset(state, cmd.slot);
		case "redeem_diamond": return redeemDiamond(state, ctx, cmd.itemId, cmd);
	}
}
// src/engine/events/types.ts
const emptyEvents = () => ({
	cooldowns: {},
	seen: {},
	flags: {},
	queue: [],
	pending: [],
	promises: [],
	history: []
});
function buildRooms(type, rentMult = 1) {
	const rooms = [12, 9].map((size, i) => {
		const inside = size === 12;
		const baseRent = inside ? 85e4 : 6e5;
		return {
			id: `room_${i + 1}`,
			name: `Kamar ${i + 1}`,
			floor: 1,
			sizeM2: size,
			type,
			rent: Math.round(baseRent * rentMult / 1e4) * 1e4,
			cleanliness: 80,
			condition: 60,
			bathroom: inside ? "dalam" : "luar",
			facilities: inside ? [
				"kasur",
				"lemari",
				"ac",
				"meja"
			] : [
				"kasur",
				"lemari",
				"kipas"
			],
			tenantId: null,
			neighbors: [],
			kwhMonth: 0,
			kwhLast: 0,
			waterMonth: 0,
			waterLast: 0,
			renovation: null
		};
	});
	linkNeighbors(rooms);
	return rooms;
}
function createNewGame(opts) {
	const kostName = containsProfanity(opts.kostName) ? "Kost Santun" : opts.kostName;
	const startDate = opts.startDate ?? {
		y: 2026,
		m: 1,
		d: 5
	};
	const seed = opts.seed ?? `KOST-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
	const cityId = opts.cityId ?? "bandung";
	const city = CITY_BY_ID[cityId] ?? CITY_BY_ID["bandung"];
	const difficulty = opts.difficulty ?? "normal";
	const diff = DIFFICULTY[difficulty];
	const mode = opts.mode ?? "cerita";
	const startCash = city.startCash ?? diff.startCash;
	const state = {
		version: 15,
		meta: {
			seed,
			difficulty,
			mode,
			cityId,
			startDate
		},
		rng: createRngState(seed),
		clock: {
			date: { ...startDate },
			elapsedDays: 0
		},
		player: {
			name: containsProfanity(opts.playerName) ? "Juragan Santun" : opts.playerName,
			gender: opts.playerGender
		},
		finance: {
			cash: startCash,
			ledger: [],
			reports: [],
			accum: {
				occupiedRoomDays: 0,
				roomDays: 0
			}
		},
		properties: [{
			id: "prop_1",
			name: kostName,
			city: city.name,
			district: city.district,
			ageYears: 18,
			rooms: buildRooms(opts.kostType, city.rentMult),
			common: []
		}],
		tenants: {},
		invoices: [],
		prospects: [],
		inbox: [],
		reputation: 50,
		rules: { ...DEFAULT_RULES },
		campaigns: [],
		reviews: [],
		relations: {},
		community: { lastHeld: {} },
		staff: [],
		staffCandidates: [],
		market: {
			rentIndex: 1,
			demandIndex: 1,
			regime: "normal",
			regimeUntilDay: 150,
			history: []
		},
		rivals: initialRivals(ECONOMY.marketRent * city.rentMult).map((r) => ({
			...r,
			quality: clamp(r.quality + city.rivalQualityShift, 30, 95)
		})),
		loans: [],
		credit: 50,
		holdings: [],
		branches: [],
		digest: [],
		career: {
			tier: 0,
			reached: {}
		},
		progress: { xp: 0 },
		stats: {},
		missions: {
			claimed: [],
			monthly: null,
			weekly: null
		},
		projects: [],
		supplies: {
			token: 100,
			galon: 100,
			gas: 100,
			warned: {
				token: false,
				galon: false,
				gas: false
			}
		},
		world: { unlockedNorth: false },
		warung: {
			level: 0,
			lastProfit: 0
		},
		decor: {
			...DEFAULT_DECOR,
			owned: []
		},
		journal: { entries: [] },
		achievements: { unlocked: {} },
		stories: { completed: {} },
		events: emptyEvents(),
		counters: { nextId: 1 }
	};
	const ctx = makeCtx(state);
	const rng = ctx.rng;
	const rooms = state.properties[0]?.rooms ?? [];
	const startTenants = Math.min(rooms.length, difficulty === "normal" ? city.startTenants ?? diff.startTenants : diff.startTenants);
	for (let i = 0; i < startTenants; i++) {
		const room = rooms.find((r) => !r.tenantId);
		if (!room) break;
		let profile = generateProfile(rng, state, city.occMult);
		for (let tries = 0; tries < 30 && !roomFits(room, profile.gender); tries++) profile = generateProfile(rng, state, city.occMult);
		if (!roomFits(room, profile.gender)) continue;
		const lived = rng.int(1, 14);
		const t = moveInTenant(state, rng, profile, room, room.rent, {
			moveIn: addMonths(startDate, -lived),
			free: true
		});
		t.plannedStayMonths = Math.max(t.plannedStayMonths, lived + rng.int(3, 24));
	}
	refreshCandidates(state, ctx);
	pushMessage(state, ctx, {
		from: "Bu Sri (tetangga)",
		kind: "info",
		textKey: "msg.welcome",
		params: {
			bu: opts.playerGender === "ibu" ? "Bu" : "Pak",
			kost: kostName,
			deposit: ECONOMY.depositMonths
		}
	});
	addJournal(state, {
		kind: "bangunan",
		textKey: "journal.opened",
		params: { kost: kostName }
	});
	state.missions.monthly = createMonthlyMission(state);
	state.missions.weekly = createWeeklyMission(state);
	return state;
}
// src/data/dailyRewards.ts
const DAILY_REWARDS = [
	{
		day: 1,
		cash: 5e4,
		xp: 10,
		title: "Uang Saku Juragan",
		icon: "💰",
		desc: "Modal pembuka hari pertama"
	},
	{
		day: 2,
		cash: 75e3,
		xp: 15,
		title: "Kopi & Gorengan",
		icon: "☕",
		desc: "Penyemangat keliling cek kosan"
	},
	{
		day: 3,
		cash: 1e5,
		xp: 20,
		title: "Voucher Wi-Fi Kost",
		icon: "📶",
		desc: "Koneksi lancar penghuni betah"
	},
	{
		day: 4,
		cash: 15e4,
		xp: 25,
		title: "Subsidi Token Listrik",
		icon: "⚡",
		desc: "Meringankan beban utilitas"
	},
	{
		day: 5,
		cash: 2e5,
		xp: 30,
		title: "Insentif Kebersihan",
		icon: "🧹",
		desc: "Kost makin asri dan kinclong"
	},
	{
		day: 6,
		cash: 3e5,
		xp: 40,
		title: "Material Cat & Kuas",
		icon: "🎨",
		desc: "Peremajaan visual bangunan"
	},
	{
		day: 7,
		cash: 5e5,
		xp: 60,
		rep: 2,
		title: "Paket Sultan Nusantara",
		icon: "👑",
		desc: "Uang tunai jumbo & +2 Reputasi Kost!"
	}
];
// src/online/grants.ts
const isGrant = (c) => !!c && typeof c === "object" && c.type === "grant";
const hasGrants = (actions) => actions.some((a) => isGrant(a.cmd));
/**
* Memeriksa semua perintah `grant` pada replay terhadap data resmi server. Angkanya DIGANTI dengan nilai resmi
* (klien tak bisa menaikkannya). Mengembalikan null bila ada yang palsu, berlebih, atau ganda.
* `truth` kosong (mode lokal tanpa server) = diterima apa adanya.
*/
function sanitizeGrants(actions, truth) {
	if (!truth) return actions;
	const seen = /* @__PURE__ */ new Set();
	let daily = 0, visit = 0;
	const out = [];
	for (const a of actions) {
		if (!isGrant(a.cmd)) {
			out.push(a);
			continue;
		}
		const g = a.cmd;
		const key = `${g.source}:${g.ref}`;
		if (seen.has(key)) return null;
		seen.add(key);
		let fixed = null;
		if (g.source === "daily") {
			daily++;
			const r = DAILY_REWARDS.find((x) => x.cash === g.cash && x.xp === g.xp && (x.rep ?? 0) === g.rep);
			if (!r || g.bless || g.clearLoans || (g.diamonds ?? 0) > 0 || daily > truth.dailyTotal) return null;
			fixed = {
				cash: r.cash,
				xp: r.xp,
				rep: r.rep ?? 0,
				diamonds: 0,
				bless: false,
				clearLoans: false
			};
		} else if (g.source === "visit") {
			visit++;
			if (g.cash !== 1e5 || g.xp !== 5 || g.rep !== 0 || (g.diamonds ?? 0) > 0 || g.bless || g.clearLoans || visit > truth.visitTotal) return null;
			fixed = {
				cash: VISIT_BONUS_CASH,
				xp: 5,
				rep: 0,
				diamonds: 0,
				bless: false,
				clearLoans: false
			};
		} else if (g.source === "gift") {
			const t = truth.gifts[g.ref];
			if (!t) return null;
			fixed = {
				cash: t.cash,
				xp: t.xp,
				rep: 0,
				diamonds: t.diamonds ?? 0,
				bless: t.bless,
				clearLoans: t.clearLoans
			};
		} else if (g.source === "redeem") {
			const t = truth.redeems[g.ref];
			if (!t) return null;
			fixed = {
				cash: t.cash,
				xp: t.xp,
				rep: 0,
				diamonds: t.diamonds ?? 0,
				bless: t.bless,
				clearLoans: false
			};
		} else return null;
		out.push({
			day: a.day,
			cmd: {
				...g,
				...fixed
			}
		});
	}
	return out;
}
// src/online/validator.ts
const MAX_REPLAY_DAYS = 1460;
const MAX_REPLAY_ACTIONS = 3e3;
/**
* Validasi kewajaran di server untuk menolak manipulasi nilai ekstrem dari client.
*/
function validateSanity(req) {
	if (!req.kostName || req.kostName.trim().length < 2 || req.kostName.length > 40) return {
		ok: false,
		verified: false,
		reason: "err.cheat_invalid_payload"
	};
	if (containsProfanity(req.kostName)) return {
		ok: false,
		verified: false,
		reason: "err.auth_profanity"
	};
	if (!Number.isFinite(req.score) || !Number.isFinite(req.elapsedDays) || req.elapsedDays < 0) return {
		ok: false,
		verified: false,
		reason: "err.cheat_invalid_payload"
	};
	if (!Number.isFinite(req.roomsCount) || req.roomsCount < 1 || req.roomsCount > 25) return {
		ok: false,
		verified: false,
		reason: "err.cheat_invalid_payload"
	};
	if (req.reputation < 0 || req.reputation > 100 || req.level < 1 || req.level > MAX_LEVEL) return {
		ok: false,
		verified: false,
		reason: "err.cheat_sanity"
	};
	if (req.category !== "net_worth") return {
		ok: false,
		verified: false,
		reason: "err.cheat_invalid_payload"
	};
	switch (req.category) {
		case "net_worth": {
			const maxPlausible = 15e7 + req.elapsedDays * req.roomsCount * 65e4;
			if (req.score < -5e7 || req.score > maxPlausible) return {
				ok: false,
				verified: false,
				reason: "err.cheat_sanity"
			};
			return {
				ok: true,
				verified: false
			};
		}
	}
}
/**
* Putar ulang simulasi deterministik dari seed + log aksi pemain untuk memverifikasi skor asli.
*/
function verifyReplay(req, truth) {
	const replay = req.replay;
	if (!replay) return {
		ok: false,
		verified: false,
		reason: "err.cheat_invalid_payload"
	};
	if (replay.targetDays < 0 || replay.targetDays > 1460 || replay.actions.length > 3e3) return {
		ok: false,
		verified: false,
		reason: "err.cheat_sanity"
	};
	const actions = sanitizeGrants(replay.actions, truth);
	if (!actions) return {
		ok: false,
		verified: false,
		reason: "err.replay_mismatch"
	};
	const state = createNewGame(replay.options);
	const byDay = /* @__PURE__ */ new Map();
	for (const a of actions) {
		const list = byDay.get(a.day);
		if (list) list.push(a);
		else byDay.set(a.day, [a]);
	}
	for (const a of byDay.get(0) ?? []) applyCommand(state, a.cmd);
	for (let d = 1; d <= replay.targetDays; d++) {
		advanceDay(state);
		for (const a of byDay.get(d) ?? []) applyCommand(state, a.cmd);
	}
	const computedScore = Math.round(netWorth(state));
	if (Math.abs(computedScore - req.score) > 5e3) return {
		ok: false,
		verified: false,
		reason: "err.replay_mismatch",
		computedScore
	};
	return {
		ok: true,
		verified: true,
		computedScore
	};
}
function validateSubmission(req, truth) {
	const sanity = validateSanity(req);
	if (!sanity.ok) return sanity;
	if (req.replay && req.replay.rev === "66b78ed6123d") return verifyReplay(req, truth);
	return sanity;
}
function buildSubmissionFromState(state, category, replay) {
	const prop = state.properties[0];
	const roomsCount = allRooms(state).length;
	const level = levelOf$1(state.progress.xp);
	const reputation = Math.round(state.reputation);
	const scopeKey = state.meta.cityId;
	const score = Math.round(netWorth(state));
	const canAttachReplay = !!replay && replay.options.seed === state.meta.seed && replay.targetDays === state.clock.elapsedDays && replay.targetDays <= 1460 && replay.actions.length <= 3e3;
	return {
		category,
		scopeKey,
		kostName: prop.name,
		cityId: state.meta.cityId,
		seed: state.meta.seed,
		score,
		elapsedDays: state.clock.elapsedDays,
		roomsCount,
		level,
		reputation,
		...canAttachReplay ? { replay } : {}
	};
}
export { MAX_REPLAY_ACTIONS, MAX_REPLAY_DAYS, buildSubmissionFromState, hasGrants, validateSanity, validateSubmission, verifyReplay };
