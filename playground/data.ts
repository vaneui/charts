// Sample data for the playground: a revenue tool over a year.
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const customers = [1012, 1034, 1051, 1068, 1090, 1112, 1138, 1160, 1187, 1215, 1233, 1284].map((v, i) => ({ month: MONTHS[i], customers: v }));

export const newMrr = [6.2, 7.1, 5.8, 8.4, 7.9, 9.2, 8.8, 10.4, 9.6, 11.2, 12.8, 9.4].map((v, i) => ({ month: MONTHS[i], newMrr: v * 1000 }));
export const average = newMrr.reduce((a, d) => a + d.newMrr, 0) / newMrr.length;

export const revenue = [
  [42, 38], [44, 40], [47, 41], [46, 43], [51, 44], [55, 47], [58, 49], [57, 52], [62, 54], [66, 55], [71, 58], [74, 61],
].map(([a, b], i) => ({ month: MONTHS[i], thisYear: a * 1000, lastYear: b * 1000 }));

export const retention = [
  [112, 104, 96], [114, 103, 97], [113, 106, 95], [116, 105, 99], [118, 108, 98], [117, 110, 101], [121, 109, 103], [124, 112, 102],
].map(([e, b, p], i) => ({ quarter: ["Q1 25", "Q2", "Q3", "Q4", "Q1 26", "Q2", "Q3", "Q4"][i], enterprise: e, business: b, pro: p }));

export const movements = [
  [8.8, 3.1, -1.2, -3.4], [10.4, 2.6, -0.9, -2.8], [9.6, 4.2, -1.6, -4.1], [11.2, 3.8, -1.1, -3.0], [12.8, 4.6, -2.0, -9.8], [9.4, 3.9, -1.4, -3.2],
].map(([n, e, c, ch], i) => ({ month: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i], new: n * 1000, expansion: e * 1000, contraction: c * 1000, churn: ch * 1000 }));

export const regions = [
  { label: "North America", value: 54120 },
  { label: "Europe", value: 46230 },
  { label: "Asia Pacific", value: 19260 },
  { label: "Latin America", value: 8820 },
];

export const sources = [
  { label: "Organic search", value: 412 },
  { label: "Direct", value: 268 },
  { label: "App marketplace", value: 190 },
  { label: "LinkedIn", value: 122 },
  { label: "Referral program", value: 84 },
];

export const forecast = [
  { month: "Jul", measured: 58, forecast: null, }, { month: "Aug", measured: 61, forecast: null }, { month: "Sep", measured: 63, forecast: null },
  { month: "Oct", measured: 66, forecast: null }, { month: "Nov", measured: 71, forecast: null }, { month: "Dec", measured: 74, forecast: 74 },
  { month: "Jan", measured: null, forecast: 77 }, { month: "Feb", measured: null, forecast: 80 }, { month: "Mar", measured: null, forecast: 84 },
  { month: "Apr", measured: null, forecast: 87 }, { month: "May", measured: null, forecast: 91 }, { month: "Jun", measured: null, forecast: 95 },
].map((d) => ({ ...d, measured: d.measured && d.measured * 1000, forecast: d.forecast && d.forecast * 1000 }));

export const seats = [
  { plan: "Starter", used: 180, available: 60 },
  { plan: "Growth", used: 420, available: 140 },
  { plan: "Business", used: 610, available: 90 },
  { plan: "Enterprise", used: 960, available: 240 },
];

export const kpis = [
  { name: "Recurring revenue", value: "$74.2k", change: "+4.2%", good: true, data: [58, 61, 60, 63, 66, 68, 71, 74] },
  { name: "Churn rate", value: "2.9%", change: "+0.6 pt", good: false, data: [2.1, 2.3, 2.2, 2.4, 2.3, 2.6, 2.7, 2.9] },
  { name: "Trials started", value: "1,076", change: "+12%", good: true, data: [810, 790, 860, 902, 880, 940, 1010, 1076] },
];

export const sales = [32, 41, 38, 52, 47, 61, 58, 66].map((v, i) => ({ week: `W${i + 1}`, orders: v, returns: Math.round(v * 0.28) }));
export const trend = [12, 14, 13, 17, 16, 19, 18, 22, 21, 25, 24, 28];
