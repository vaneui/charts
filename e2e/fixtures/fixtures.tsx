import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Card, Col, Text, ThemeProvider } from "@vaneui/ui";
import { AreaChart, BarChart, BarList, DonutChart, LineChart, Sparkline } from "@vaneui/charts";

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

/** A fixed-width card, so the geometry the specs measure does not depend on the viewport. */
function Fixture({ id, width = 600, children }: { id: string; width?: number; children: ReactNode }) {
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
      <Fixture id="spark" width={240}>
        <Sparkline data-testid="spark" data={[3, 5, 4, 8]} area success />
        <Sparkline data-testid="spark-bars" data={[2, 4, 8]} bars />
      </Fixture>
      <Fixture id="bar-list">
        <BarList data-testid="bar-list" aria-label="Top pages" data={[{ label: "/pricing", value: 1840 }, { label: "/docs", value: 920 }]} />
      </Fixture>
    </Col>
  );
}

export function mount() {
  const params = new URLSearchParams(location.search);
  if (params.get("theme") === "dark") document.documentElement.dataset.theme = "dark";
  if (params.get("seed")) document.documentElement.style.setProperty("--seed-accent", params.get("seed"));
  createRoot(document.getElementById("root") as HTMLElement).render(
    <ThemeProvider>
      <Fixtures />
    </ThemeProvider>,
  );
}
