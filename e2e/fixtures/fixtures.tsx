import { createContext, useContext, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import "@fontsource-variable/inter";
import "./fixtures.css";
import { Card, Col, Text, ThemeProvider } from "@vaneui/ui";
import {
  AreaChart,
  BarChart,
  BarList,
  ComboChart,
  DonutChart,
  FunnelChart,
  Gauge,
  Heatmap,
  LineChart,
  ScatterChart,
  SegmentedBar,
  Sparkline,
  StatusTracker,
} from "@vaneui/charts";
import { LABEL_SWEEPS, ON_REQUEST } from "../sections";
import { USER_MUTED, USER_MUTED_CLASS, USER_SURFACES, userMutedId } from "../user-colours";
// Short names in scripts whose letters the width tables leave out, which a bundled font draws wider
// than the em the axis gave each such letter, each letter one a bundled font draws: see
// ../script-names.ts, which src/tests/labels.test.tsx reads too.
import {
  arabicLetters,
  arabicNarrowDays,
  armenianMonths,
  georgianLetters,
  georgianMonths,
  hebrewMonths,
  hebrewNarrowDays,
  pashtoLetters,
  persianLetters,
  persianNarrowDays,
  polytonicNames,
  widePairs,
} from "../script-names";

export const visits = [
  { day: "Mon", visits: 120 },
  { day: "Tue", visits: 180 },
  { day: "Wed", visits: 150 },
  { day: "Thu", visits: 210 },
];
export const revenue = [42, 44, 41, 47.5, 52, 55.5].map((v, i) => ({
  month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"][i],
  thisYear: v * 1000,
  lastYear: (v - 4) * 1000,
}));
const year = Array.from({ length: 12 }, (_, i) => ({ month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i], value: 10 + i }));
const profit = [
  { quarter: "Q1", gain: 30, loss: -10 },
  { quarter: "Q2", gain: 40, loss: -5 },
];
const parts = [
  { label: "Europe", value: 48 },
  { label: "Americas", value: 36 },
  { label: "Asia", value: 16 },
];
const plans = [
  { label: "Enterprise", value: 48100 },
  { label: "Business", value: 32400 },
  { label: "Pro", value: 17800 },
  { label: "Starter", value: 6100 },
];
// 28 days from Monday, March 2, 2026 (UTC), with a weekly rhythm.
export const daily = Array.from({ length: 28 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 2, 2 + i)),
  visits: 400 + ((i * 37) % 90) + (i % 7 >= 5 ? -150 : 0) + i * 6,
}));
const growth = [3, 12, 40, 150, 610, 2300, 9800, 41000].map((users, i) => ({ month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"][i], users }));
const accounts = [
  { name: "Halcyon", usage: 0.92, mrr: 4200, seats: 100 },
  { name: "Northwind", usage: 0.71, mrr: 2400, seats: 60 },
  { name: "Acme", usage: 0.48, mrr: 900, seats: 25 },
  { name: "Globex", usage: 0.31, mrr: 1500, seats: 40 },
  { name: "Initech", usage: 0.15, mrr: 400, seats: 12 },
];
export const cities = [
  { city: "Lisbon", income: 21, rent: 1100, people: 0.55, region: "Europe" },
  { city: "Berlin", income: 34, rent: 1350, people: 3.7, region: "Europe" },
  { city: "Paris", income: 38, rent: 1650, people: 2.1, region: "Europe" },
  { city: "Austin", income: 52, rent: 1750, people: 0.97, region: "Americas" },
  { city: "Toronto", income: 44, rent: 1900, people: 2.8, region: "Americas" },
  { city: "Lima", income: 9, rent: 450, people: 10, region: "Americas" },
  { city: "Osaka", income: 31, rent: 800, people: 2.7, region: "Asia" },
  { city: "Seoul", income: 36, rent: 1000, people: 9.4, region: "Asia" },
];
const sales = [9100, 10200, 9700, 10900, 12400, 9600].map((sales, i) => ({ month: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i], sales }));
export const steps = [
  { label: "Visited", value: 12400 },
  { label: "Signed up", value: 3100 },
  { label: "Activated", value: 1850 },
  { label: "Paid", value: 420 },
];
// Keys that read as numbers ("10") come first in a JavaScript object, so `columns` sets the order.
export const hours = Array.from({ length: 12 }, (_, i) => ({ key: `${i * 2}`, label: `${i * 2}:00` }));
export const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, d) => {
  const row: Record<string, string | number> = { day };
  for (const { key } of hours) {
    const h = Number(key);
    row[key] = Math.round((d < 5 ? 40 : 12) * Math.max(0.05, Math.sin(((h - 6) / 24) * Math.PI * 2) + 0.4) + ((d * 7 + h) % 9));
  }
  return row;
});
export const uptime = Array.from({ length: 30 }, (_, i) => ({
  label: `Nov ${i + 1}`,
  status: (i === 11 ? "danger" : i === 20 || i === 21 ? "warning" : i === 4 ? "neutral" : "success") as "success" | "warning" | "danger" | "neutral",
  ...(i === 11 && { note: "Outage, 14 minutes" }),
}));

// Right-to-left names that end in a left-to-right word: each must read from its own first letter.
const quarters = ["רבעון Q1", "רבעון Q2", "רבעון Q3", "רבעון Q4"].map((quarter, i) => ({ quarter, sales: 40 - i * 8 }));

// Labels whose widest is not their longest. Beside the plot: "Jill" has the most letters and is the
// narrowest of the names, and a value axis that reads 1.5M, 1M, 500K, 0 has "500K" wider than
// "1.5M". Under it: years in tabular digits and weekdays in capitals, wider than most text of as many
// letters.
const reps = ["Jill", "Max", "Will", "Mo"].map((rep, i) => ({ rep, deals: [14, 22, 9, 17][i] }));
const repWeeks = reps.map(({ rep }, r) => {
  const row: Record<string, string | number> = { rep };
  for (let w = 1; w <= 6; w++) row[`w${w}`] = ((r * 5 + w * 3) % 11) + 2;
  return row;
});
const weeks = Array.from({ length: 6 }, (_, i) => ({ key: `w${i + 1}`, label: `W${i + 1}` }));
const signups = [200000, 380000, 610000, 840000, 1100000, 1400000].map((users, i) => ({ month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"][i], users }));
const contracts = [
  { seats: 12, arr: 120000 },
  { seats: 40, arr: 480000 },
  { seats: 75, arr: 910000 },
  { seats: 120, arr: 1400000 },
];
const years = Array.from({ length: 14 }, (_, i) => ({ year: String(2013 + i), revenue: 20 + i * 3 }));
const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((day, i) => ({ day, visits: [120, 180, 150, 210, 190, 90, 70][i] }));

// Category names that fit a wide plot whole, as many as the plot has room for: full weekday names,
// years in tabular digits, month names in lower case and in capitals, weekdays in capitals, in
// Japanese and abbreviated. Each set is drawn at several card widths by e2e/label-fit.spec.ts, which
// checks that the chart shows as many of them as fit, not fewer.
const fitData = (names: readonly string[], key: string) => names.map((name, i) => ({ [key]: name, value: 20 + ((i * 7) % 11) }));
const fullDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const capsDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const shortDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const japaneseDays = ["月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日", "日曜日"];
const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const yearColumns = years.map(({ year }) => ({ key: year, label: year }));
const yearRows = ["North", "South", "East"].map((region, r) => {
  const row: Record<string, string | number> = { region };
  for (const { key } of yearColumns) row[key] = ((Number(key) * 3 + r * 5) % 13) + 2;
  return row;
});

// Category names in other scripts, each with letters wider or narrower than Latin ones: Cyrillic in
// lower case and in capitals (Ш, Ж, Щ and М are wider than most capitals), Greek, Arabic (joined
// letters), Chinese and Korean (a full em each) and Devanagari (vowel signs that take room of their
// own, and ones that do not). No name is cut, in Inter, in the wider bundled fonts and in whatever
// font the machine draws the scripts Inter lacks with (e2e/whole-labels.spec.ts).
const cyrillicMonths = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const cyrillicCaps = ["ШАХТЫ", "ЖЕЛЕЗО", "ЩЕБЕНЬ", "МЕДЬ", "НИКЕЛЬ", "ШЕЛК", "ЖЕМЧУГ", "МРАМОР"];
const greekMonths = ["Ιαν", "Φεβ", "Μάρ", "Απρ", "Μάι", "Ιούν", "Ιούλ", "Αύγ", "Σεπ", "Οκτ", "Νοέ", "Δεκ"];
const greekDays = ["ΔΕΥΤΕΡΑ", "ΤΡΙΤΗ", "ΤΕΤΑΡΤΗ", "ΠΕΜΠΤΗ", "ΠΑΡΑΣΚΕΥΗ", "ΣΑΒΒΑΤΟ", "ΚΥΡΙΑΚΗ"];
const arabicMonths = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const chineseMonths = ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
const koreanDays = ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"];
const hindiMonths = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

// Names whose room is close to their width: on a plot just over 220px (bars) and just over 480px
// (a line) "REFERRER" has room for its width in Inter but not in a font with wider capitals, and
// "Submitted" not in one with wider lower case letters. In every bundled font each is shown whole or
// left out (e2e/whole-labels.spec.ts).
const sources = ["REFERRER", "SEARCH", "SOCIAL", "EMAIL", "DIRECT", "PAID"];
const states = ["Settled", "Queued", "Muted", "Limited", "Submitted", "Timed out"];

// Axes of more than 40 categories, which the markup cannot name one by one: every set of labels
// they show comes from one densest set, every k-th category for the smallest k that names at most
// 40, and a plot shows the set with the most labels it holds among that set's every 2k-th, 3k-th
// and so on. e2e/label-fit.spec.ts checks them at several card widths in each bundled font.
const manyDays = (n: number) => Array.from({ length: n }, (_, i) => ({ day: `Day ${i + 1}`, value: 20 + ((i * 7) % 11) }));
const manyColumns = Array.from({ length: 90 }, (_, i) => ({ key: `d${i}`, label: `Day ${i + 1}` }));
const manyRows = ["North", "South"].map((region, r) => {
  const row: Record<string, string | number> = { region };
  for (const [i, { key }] of manyColumns.entries()) row[key] = ((i * 3 + r * 5) % 13) + 2;
  return row;
});

// Charts that name one thing: a report filtered to one month or one plan, a chart of one date, and
// a time axis whose span holds one round time. The axis writes one label, under the chart's one bar
// or point (under the point at its time), centred on it where it fits, inside the plot at every
// width, whole while the plot holds it, and cut with its first letters kept when it is longer
// (e2e/rtl.spec.ts, phone.spec.ts, whole-labels.spec.ts). The plan's name is wider than a phone's
// plot and narrower than a 600px card's.
const oneMonth = [{ month: "Nov", revenue: 48100 }];
const onePlan = [{ plan: "Enterprise annual plan, billed yearly, for large organisations", revenue: 48100 }];
const oneDay = [{ date: new Date(Date.UTC(2026, 10, 1)), visits: 420 }];
// Every 30 seconds from 12:05:30 AM (UTC): over six and a half minutes the axis names 12:10 AM
// alone, the 10th point, at 69% of the plot; over five minutes on an xs chart, the same point at
// 90%, too near the plot's end for its label to centre on it on a phone.
const every30s = (count: number) => Array.from({ length: count }, (_, i) => ({ time: new Date(Date.UTC(2026, 0, 1, 0, 5, 30 + i * 30)), requests: 300 + ((i * 53) % 170) }));
// A point at 1:30:30 AM, then one every five minutes from 1:35 to 2:30 AM, in New York on the night
// its clocks go back (the first six points from 1:30:30 to 1:55 AM daylight time, the others from
// 1:00 AM standard time, as the clock runs from 1:00 to 2:00 AM twice): the axis names 2:00 AM, the
// 19th point, at 75% of the plot, and 2:30 AM at its end. A plot narrower than about 313px, a
// phone's or a 300px card's, shows 2:00 AM alone, past the middle of the plot, inside it and over
// its point (e2e/rtl.spec.ts, phone.spec.ts).
const nightClocksGoBack = [Date.UTC(2026, 10, 1, 5, 30, 30), ...Array.from({ length: 24 }, (_, i) => Date.UTC(2026, 10, 1, 5, 35 + i * 5))].map((t, i) => ({
  time: new Date(t),
  requests: 300 + ((i * 53) % 170),
}));

/** Whether the page draws the card with this id (see `?sections=` in `mount`). */
const Drawn = createContext<(id: string) => boolean>(() => true);

/** A fixed-width card, so the geometry the specs measure does not depend on the viewport. */
function Fixture({ id, width = 600, children }: { id: string; width?: number; children: ReactNode }) {
  if (!useContext(Drawn)(id)) return null;
  return (
    <Card data-fixture={id} style={{ width }}>
      <Text sm secondary>
        {id}
      </Text>
      {children}
    </Card>
  );
}

function Fixtures() {
  return (
    <Col style={{ padding: 24 }}>
      <Fixture id="line">
        <LineChart data-testid="line" data={revenue} x="month" />
      </Fixture>
      <Fixture id="line-lg">
        <LineChart data-testid="line-lg" data={visits} x="day" lg danger />
      </Fixture>
      <Fixture id="area-stacked">
        <AreaChart data-testid="area-stacked" data={revenue} x="month" stacked />
      </Fixture>
      <Fixture id="bar">
        <BarChart data-testid="bar" data={visits} x="day" referenceLines={[{ y: 200, label: "Goal" }]} />
      </Fixture>
      <Fixture id="bar-grouped">
        <BarChart data-testid="bar-grouped" data={revenue} x="month" />
      </Fixture>
      <Fixture id="bar-stacked">
        <BarChart data-testid="bar-stacked" data={profit} x="quarter" stacked pill />
      </Fixture>
      <Fixture id="bar-stacked-up">
        <BarChart data-testid="bar-stacked-up" data={revenue} x="month" stacked />
      </Fixture>
      <Fixture id="bar-horizontal">
        <BarChart data-testid="bar-horizontal" data={visits} x="day" horizontal />
      </Fixture>
      <Fixture id="narrow" width={360}>
        <LineChart data-testid="narrow" data={year} x="month" />
      </Fixture>
      <Fixture id="donut">
        <DonutChart data-testid="donut" data={parts}>
          <Text lg fontSemibold>100</Text>
        </DonutChart>
      </Fixture>
      <Fixture id="donut-plain">
        <DonutChart data-testid="donut-plain" data={parts} noLegend />
      </Fixture>
      <Fixture id="split">
        <SegmentedBar data-testid="split" data={plans} format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />
      </Fixture>
      <Fixture id="split-inline" width={360}>
        <SegmentedBar data-testid="split-inline" data={plans} inlineLegend pill sm />
        <SegmentedBar data-testid="split-plain" data={parts} noLegend lg />
      </Fixture>
      <Fixture id="spark" width={240}>
        <Sparkline data-testid="spark" data={[3, 5, 4, 8]} area success />
        <Sparkline data-testid="spark-bars" data={[2, 4, 8]} bars />
      </Fixture>
      <Fixture id="filled">
        {(["primary", "secondary", "tertiary", "accent", "success", "danger", "warning", "info"] as const).map((appearance) => (
          <Card key={appearance} filled {...{ [appearance]: true }} data-surface={appearance}>
            <LineChart data-testid={`filled-${appearance}`} data={revenue} x="month" />
          </Card>
        ))}
        <Card filled accent data-surface="outline-in-filled">
          <Card>
            <LineChart data-testid="filled-outline" data={revenue} x="month" />
          </Card>
        </Card>
      </Fixture>
      <Fixture id="tints" width={420}>
        <BarChart data-testid="tints-highlight" data={visits} x="day" highlight={2} />
        <BarChart data-testid="tints-bars" data={revenue} x="month" monochrome danger />
        <SegmentedBar data-testid="tints-split" data={plans} monochrome inlineLegend />
      </Fixture>
      <Fixture id="bar-list">
        <BarList data-testid="bar-list" aria-label="Top pages" data={[{ label: "/pricing", value: 1840 }, { label: "/docs", value: 920 }]} />
      </Fixture>
      <Fixture id="time">
        <LineChart
          data-testid="time"
          data={daily}
          x="date"
          referenceRanges={[{ x: [daily[5].date, daily[6].date], label: "Weekend" }, { y: [500, 600], color: "success" }]}
        />
      </Fixture>
      <Fixture id="ranges-narrow" width={320}>
        <LineChart
          data-testid="ranges-narrow"
          data={year}
          x="month"
          referenceRanges={[
            { x: ["Sep", "Oct"], label: "Pricing test" },
            { x: ["Feb", "Apr"], label: "Spring sale weeks" },
            { y: [12, 14], color: "success", label: "Target" },
          ]}
        />
      </Fixture>
      <Fixture id="log">
        <LineChart data-testid="log" data={growth} x="month" logScale dots />
      </Fixture>
      <Fixture id="toggle">
        <LineChart data-testid="toggle" data={revenue} x="month" legendToggle />
      </Fixture>
      <Fixture id="combo">
        <ComboChart data-testid="combo" data={revenue} x="month" bars={["thisYear"]} lines={[{ key: "lastYear", dashed: true }]} dots />
      </Fixture>
      <Fixture id="scatter">
        <ScatterChart data-testid="scatter" data={cities} x="income" y="rent" group="region" label="city" xFormat={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />
      </Fixture>
      <Fixture id="bubble">
        <ScatterChart data-testid="bubble" data={cities} x="income" y="rent" size="people" label="city" />
      </Fixture>
      <Fixture id="accounts" width={320}>
        <ScatterChart
          data-testid="accounts"
          data={accounts}
          x={{ key: "usage", label: "Weekly active seats" }}
          y={{ key: "mrr", label: "MRR" }}
          size={{ key: "seats", label: "Seats" }}
          label="name"
          format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
          xFormat={{ style: "percent" }}
        />
      </Fixture>
      <Fixture id="funnel">
        <FunnelChart data-testid="funnel" data={steps} />
      </Fixture>
      <Fixture id="heatmap">
        <Heatmap data-testid="heatmap" data={week} y="day" columns={hours} />
      </Fixture>
      <Fixture id="gauge" width={280}>
        <Gauge data-testid="gauge" value={72} aria-label="Storage used" format={{ style: "unit", unit: "percent" }} />
      </Fixture>
      <Fixture id="tracker">
        <StatusTracker data-testid="tracker" data={uptime} aria-label="API uptime, last 30 days" />
      </Fixture>
      <Fixture id="custom-tooltip">
        <BarChart
          data-testid="custom-tooltip"
          data={visits}
          x="day"
          animate
          renderTooltip={({ label, items }) => (
            <Text sm data-testid="custom-content">
              {label}: {items[0]?.text} visits
            </Text>
          )}
        />
      </Fixture>
      <Fixture id="ref-over" width={360}>
        <BarChart data-testid="ref-over" data={sales} x="month" referenceLines={[{ y: 8900, label: "Average" }]} />
      </Fixture>
      <Fixture id="bidi">
        <BarChart data-testid="bidi-bar" data={quarters} x="quarter" />
        <BarChart data-testid="bidi-horizontal" data={quarters} x="quarter" horizontal />
        <FunnelChart data-testid="bidi-funnel" data={quarters.map((q) => ({ label: q.quarter, value: q.sales }))} />
      </Fixture>
      <Fixture id="lone">
        <BarChart data-testid="lone-bar" data={oneMonth} x="month" />
        <BarChart data-testid="lone-bar-long" data={onePlan} x="plan" />
        <LineChart data-testid="lone-line-long" data={onePlan} x="plan" />
      </Fixture>
      <Fixture id="lone-time">
        <LineChart data-testid="lone-date" data={oneDay} x="date" />
        <LineChart data-testid="lone-tick" data={every30s(14)} x="time" />
        <LineChart data-testid="lone-tick-edge" data={every30s(11)} x="time" xs />
      </Fixture>
      <Fixture id="lone-first">
        <LineChart data-testid="lone-first" data={nightClocksGoBack} x="time" timeZone="America/New_York" />
      </Fixture>
      <Fixture id="label-widths">
        <BarChart data-testid="widths-horizontal" data={reps} x="rep" horizontal />
        <Heatmap data-testid="widths-heatmap" data={repWeeks} y="rep" columns={weeks} />
        <LineChart data-testid="widths-line" data={signups} x="month" />
        <BarChart data-testid="widths-bar" data={signups} x="month" />
        <ScatterChart data-testid="widths-scatter" data={contracts} x="seats" y="arr" />
        <BarChart data-testid="widths-years" data={years} x="year" />
        <BarChart data-testid="widths-caps" data={weekdays} x="day" />
      </Fixture>
      <Fixture id="label-fit">
        <BarChart data-testid="fit-days" data={fitData(fullDays, "day")} x="day" />
        <BarChart data-testid="fit-years" data={years} x="year" />
        <Heatmap data-testid="fit-years-heatmap" data={yearRows} y="region" columns={yearColumns} />
        <LineChart data-testid="fit-months" data={fitData(monthNames, "month")} x="month" />
        <LineChart data-testid="fit-months-caps" data={fitData(monthNames.map((m) => m.toUpperCase()), "month")} x="month" />
        <BarChart data-testid="fit-caps" data={fitData(capsDays, "day")} x="day" />
        <BarChart data-testid="fit-japanese" data={fitData(japaneseDays, "day")} x="day" />
        <BarChart data-testid="fit-short" data={fitData(shortDays, "day")} x="day" />
      </Fixture>
      <Fixture id="label-many">
        <BarChart data-testid="many-41" data={manyDays(41)} x="day" />
        <LineChart data-testid="many-81" data={manyDays(81)} x="day" />
        <Heatmap data-testid="many-90-heatmap" data={manyRows} y="region" columns={manyColumns} />
        <BarChart data-testid="many-120" data={manyDays(120)} x="day" />
        <LineChart data-testid="many-200" data={manyDays(200)} x="day" />
      </Fixture>
      <Fixture id="label-scripts">
        <BarChart data-testid="script-cyrillic" data={fitData(cyrillicMonths, "month")} x="month" />
        <BarChart data-testid="script-cyrillic-caps" data={fitData(cyrillicCaps, "metal")} x="metal" />
        <LineChart data-testid="script-greek" data={fitData(greekMonths, "month")} x="month" />
        <BarChart data-testid="script-greek-caps" data={fitData(greekDays, "day")} x="day" />
        <BarChart data-testid="script-arabic" data={fitData(arabicMonths, "month")} x="month" />
        <BarChart data-testid="script-chinese" data={fitData(chineseMonths, "month")} x="month" />
        <LineChart data-testid="script-korean" data={fitData(koreanDays, "day")} x="day" />
        <BarChart data-testid="script-devanagari" data={fitData(hindiMonths, "month")} x="month" />
        <BarChart data-testid="script-arabic-days" data={fitData(arabicNarrowDays, "day")} x="day" style={{ width: 144 }} />
        <BarChart data-testid="script-persian-days" data={fitData(persianNarrowDays, "day")} x="day" style={{ width: 144 }} />
        <BarChart data-testid="script-arabic-letters" data={fitData(arabicLetters, "letter")} x="letter" />
        <BarChart data-testid="script-persian-letters" data={fitData(persianLetters, "letter")} x="letter" />
        <BarChart data-testid="script-pashto-letters" data={fitData(pashtoLetters, "letter")} x="letter" />
        <BarChart data-testid="script-arabic-pairs" data={fitData(widePairs, "letters")} x="letters" />
        <BarChart data-testid="script-hebrew" data={fitData(hebrewMonths, "month")} x="month" />
        <LineChart data-testid="script-hebrew-days" data={fitData(hebrewNarrowDays, "day")} x="day" />
        <BarChart data-testid="script-georgian" data={fitData(georgianMonths, "month")} x="month" />
        <BarChart data-testid="script-georgian-letters" data={fitData(georgianLetters, "letter")} x="letter" />
        <LineChart data-testid="script-armenian" data={fitData(armenianMonths, "month")} x="month" />
        <BarChart data-testid="script-greek-polytonic" data={fitData(polytonicNames, "name")} x="name" />
      </Fixture>
      <Fixture id="label-tight">
        <BarChart data-testid="tight-sources-bar" data={fitData(sources, "source")} x="source" />
        <LineChart data-testid="tight-sources-line" data={fitData(sources, "source")} x="source" />
        <LineChart data-testid="tight-states-line" data={fitData(states, "state")} x="state" />
      </Fixture>
      <Phone />
      <Stress />
      <Clicks />
      <UserMuted way="style" />
      <UserMuted way="class" />
    </Col>
  );
}

/** Charts in a card as narrow as a phone's: their tooltips must stay inside the plot. */
function Phone() {
  const usd = { style: "currency", currency: "USD", notation: "compact" } as const;
  return (
    <Fixture id="phone" width={280}>
      <LineChart data-testid="phone-line" data={year} x="month" format={usd} />
      <BarChart data-testid="phone-bar" data={revenue} x="month" format={usd} />
      <BarChart data-testid="phone-horizontal" data={visits} x="day" horizontal />
      <ScatterChart data-testid="phone-scatter" data={cities} x="income" y="rent" label="city" />
      <FunnelChart data-testid="phone-funnel" data={steps} />
      <Heatmap data-testid="phone-heatmap" data={week.slice(0, 3)} y="day" columns={hours.slice(0, 8)} />
      <StatusTracker data-testid="phone-tracker" data={uptime} />
      <DonutChart data-testid="phone-donut" data={parts} noLegend sm />
      <SegmentedBar data-testid="phone-split" data={plans} noLegend />
    </Fixture>
  );
}

// Content a real dashboard brings: a month of days, hundreds of points, long names. Every chart
// with labels gets some, so the phone pass and the label checks see them.
const month = Array.from({ length: 30 }, (_, i) => ({ day: `Dec ${i + 1}`, orders: 40 + ((i * 17) % 23), returns: 5 + ((i * 7) % 9) }));
const many = Array.from({ length: 200 }, (_, i) => ({ point: `Day ${i + 1}`, load: 50 + Math.round(30 * Math.sin(i / 9)) + (i % 7) }));
const longNames = ["Enterprise annual plan", "Business monthly plan", "Professional with add-ons", "Starter for small teams", "Education and nonprofit", "Legacy grandfathered plan"];
const plansLong = longNames.map((plan, i) => ({ plan, revenue: [48100, 32400, 17800, 6100, 3900, 1200][i] }));
const hourly = Array.from({ length: 72 }, (_, i) => ({ time: new Date(Date.UTC(2026, 11, 1, i)), requests: 300 + ((i * 53) % 170) }));
const day24 = Array.from({ length: 24 }, (_, h) => ({ key: `${h}`, label: `${h}:00` }));
const regionsLong = ["North America and Canada", "Europe, Middle East and Africa", "Asia Pacific and Japan"].map((region, r) => {
  const row: Record<string, string | number> = { region };
  for (const { key } of day24) row[key] = ((Number(key) * 7 + r * 13) % 40) + 5;
  return row;
});
const quarter = Array.from({ length: 90 }, (_, i) => ({
  label: `${["October", "November", "December"][Math.floor(i / 30)]} ${(i % 30) + 1}, 2026`,
  status: (i % 29 === 3 ? "danger" : i % 17 === 5 ? "warning" : "success") as "success" | "warning" | "danger",
}));
const stepsLong = ["Visited the pricing page", "Started a free trial", "Invited a teammate", "Connected a data source", "Upgraded to a paid plan", "Renewed after a year"].map(
  (label, i) => ({ label, value: [12400, 5200, 3100, 1850, 420, 310][i] }),
);
const partsLong = longNames.slice(0, 4).map((label, i) => ({ label, value: [48, 26, 16, 10][i] }));
const citiesLong = cities.map((c) => ({ ...c, region: `${c.region} metropolitan areas` }));
// 30 and 200 categories named with 26 to 29 characters each, under the plot and beside it.
const longBases = ["Enterprise annual billing", "Business monthly invoices", "Professional seats add-on", "Starter plan, small teams", "Education and nonprofits", "Legacy grandfathered tier"];
const longCategory = (i: number) => `${longBases[i % longBases.length]} ${i + 1}`;
const long30 = Array.from({ length: 30 }, (_, i) => ({ name: longCategory(i), orders: 40 + ((i * 17) % 23), returns: 5 + ((i * 7) % 9) }));
const long200 = Array.from({ length: 200 }, (_, i) => ({ name: longCategory(i), load: 50 + Math.round(30 * Math.sin(i / 9)) + (i % 7) }));
const long30Columns = long30.map((d, i) => ({ key: `c${i}`, label: d.name }));
const long30Rows = ["North America and Canada", "Europe, Middle East and Africa"].map((region, r) => {
  const row: Record<string, string | number> = { region };
  for (const [i, { key }] of long30Columns.entries()) row[key] = ((i * 7 + r * 13) % 40) + 5;
  return row;
});

/** Stress content: each chart with labels, at the card's width and at a phone's in the phone pass. */
function Stress() {
  return (
    <>
      <Fixture id="stress-days">
        <LineChart data-testid="stress-line" data={month} x="day" />
        <BarChart data-testid="stress-bar" data={month} x="day" />
        <ComboChart data-testid="stress-combo" data={month} x="day" bars={["orders"]} lines={["returns"]} />
        <Heatmap data-testid="stress-heatmap" data={regionsLong} y="region" columns={day24} />
      </Fixture>
      <Fixture id="stress-many">
        <AreaChart data-testid="stress-area" data={many} x="point" />
        <LineChart data-testid="stress-time" data={hourly} x="time" />
        <StatusTracker data-testid="stress-tracker" data={quarter} />
      </Fixture>
      <Fixture id="stress-names">
        <BarChart data-testid="stress-bar-names" data={plansLong} x="plan" />
        <LineChart data-testid="stress-line-names" data={plansLong} x="plan" />
        <BarChart data-testid="stress-horizontal" data={plansLong} x="plan" horizontal />
        <BarChart data-testid="stress-horizontal-days" data={month} x="day" horizontal stacked />
        <FunnelChart data-testid="stress-funnel" data={stepsLong} />
        <ScatterChart data-testid="stress-scatter" data={citiesLong} x="income" y="rent" group="region" label="city" />
        <DonutChart data-testid="stress-donut" data={partsLong} />
        <SegmentedBar data-testid="stress-split" data={partsLong} />
        <BarList data-testid="stress-list" data={plansLong.map((d) => ({ label: d.plan, value: d.revenue }))} />
      </Fixture>
      <Fixture id="stress-long">
        <BarChart data-testid="stress-long-bar" data={long30} x="name" />
        <LineChart data-testid="stress-long-line" data={long200} x="name" />
        <Heatmap data-testid="stress-long-heatmap" data={long30Rows} y="region" columns={long30Columns} />
        <BarChart data-testid="stress-long-horizontal" data={long30} x="name" horizontal />
      </Fixture>
    </>
  );
}

/**
 * The charts that mix a colour with `--chart-muted` (the bars `highlight` dims, the steps of
 * `monochrome` and their keys, a sparkline's dimmed bars), each given a value of the app's own for
 * it, on an outline Card and on a filled Card of each appearance: through the chart's `style`
 * (`way="style"`, the first of `USER_MUTED`), or through a className (`way="class"`), which a rule
 * render.spec.ts adds after the chart stylesheet gives its value. Drawn on request only (`ON_REQUEST`
 * in ../sections.ts).
 */
function UserMuted({ way }: { way: "style" | "class" }) {
  const given = way === "style" ? { style: { "--chart-muted": USER_MUTED[0] } as CSSProperties } : { className: USER_MUTED_CLASS };
  return (
    <Fixture id={`user-muted-${way}`}>
      {USER_SURFACES.map((surface) => {
        const id = (chart: string) => userMutedId(way, surface, chart);
        const surfaceProps = surface === "outline" ? {} : { filled: true, [surface]: true };
        return (
          <Card key={surface} {...surfaceProps} data-surface={surface}>
            <BarChart data-testid={id("highlight")} data={visits} x="day" highlight={2} {...given} />
            <BarChart data-testid={id("bars")} data={revenue} x="month" monochrome danger {...given} />
            <SegmentedBar data-testid={id("split")} data={plans} monochrome {...given} />
            <DonutChart data-testid={id("donut")} data={parts} monochrome {...given} />
            <Sparkline data-testid={id("spark")} data={[2, 4, 8, 5]} bars {...given} />
          </Card>
        );
      })}
    </Fixture>
  );
}

/** Charts with onValueClick; the last value picked shows in a line of text. */
function Clicks() {
  const [picked, setPicked] = useState("none");
  const show = (v: { label: string; series?: string; index: number }) => setPicked(`${v.index} ${v.label}${v.series ? ` ${v.series}` : ""}`);
  return (
    <Fixture id="clicks">
      <Text data-testid="picked">{picked}</Text>
      <BarChart data-testid="click-bar" data={revenue} x="month" min={0} max={80000} onValueClick={show} />
      <DonutChart data-testid="click-donut" data={parts} onValueClick={show} />
      <BarList data-testid="click-list" data={parts} onValueClick={show} />
      <SegmentedBar data-testid="click-split" data={parts} onValueClick={show} />
      <Heatmap data-testid="click-heatmap" data={week.slice(0, 3)} y="day" columns={hours} onValueClick={show} />
      <StatusTracker data-testid="click-tracker" data={uptime.slice(0, 10)} onValueClick={show} />
    </Fixture>
  );
}

export function mount() {
  const params = new URLSearchParams(location.search);
  if (params.get("theme") === "dark") document.documentElement.dataset.theme = "dark";
  if (params.get("dir") === "rtl") document.documentElement.dir = "rtl";
  if (params.get("seed")) document.documentElement.style.setProperty("--seed-accent", params.get("seed"));
  // The labels in one of the wider bundled fonts (fixtures.css) instead of Inter.
  const fonts: Record<string, string> = { dejavu: "Fixture DejaVu Sans", liberation: "Fixture Liberation Sans" };
  const font = fonts[params.get("font") ?? ""];
  if (font) document.documentElement.style.setProperty("--font-sans", `"${font}", sans-serif`);
  // Every card at one width from the first paint (`auto`: the screen's), so nothing is measured
  // half way through a resize.
  const cards = params.get("cards");
  if (cards && /^(auto|\d+px)$/.test(cards)) {
    const style = document.createElement("style");
    style.textContent = `[data-fixture] { width: ${cards} !important; }`;
    document.head.append(style);
  }
  // The label sweeps (e2e/sections.ts) only where the page names them: `?sections=` lists the cards
  // to draw, by id, and the page draws those alone; without it, every card but the label sweeps.
  const named = params.get("sections")?.split(",").filter(Boolean);
  // The cards drawn on request (ON_REQUEST) likewise appear only where the page names them.
  const drawn = named ? (id: string) => named.includes(id) : (id: string) => !LABEL_SWEEPS.includes(id) && !ON_REQUEST.includes(id);
  const app = (
    <ThemeProvider>
      <Drawn.Provider value={drawn}>
        <Fixtures />
      </Drawn.Provider>
    </ThemeProvider>
  );
  const root = document.getElementById("root") as HTMLElement;
  if (params.has("hydrate")) {
    // Server markup first, then hydration over it: any difference React reports is a bug.
    root.innerHTML = renderToString(app);
    document.documentElement.dataset.serverMarkup = "";
    hydrateRoot(root, app, { onRecoverableError: (error) => console.error("recoverable:", error) });
  } else {
    createRoot(root).render(app);
  }
}
