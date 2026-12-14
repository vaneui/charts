import { useState } from "react";
import type { ReactNode } from "react";
import { Badge, Button, Card, Code, Col, Container, Grid3, Grid4, PageTitle, Row, Section, SectionTitle, Text, Title } from "@vaneui/ui";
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
import * as D from "./data";

const usd = { style: "currency", currency: "USD", notation: "compact" } as const;

function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
}

function Head({ title, note, right }: { title: string; note?: string; right?: ReactNode }) {
  return (
    <Row justifyBetween itemsStart>
      <Col xs noGap>
        <Title>{title}</Title>
        {note && <Text sm secondary>{note}</Text>}
      </Col>
      {right}
    </Row>
  );
}

function Tile({ code, children }: { code: string; children: ReactNode }) {
  return (
    <Card sm>
      <Row>
        <Code sm whitespaceNormal breakWords>
          {code}
        </Code>
      </Row>
      {children}
    </Card>
  );
}

/** A dashboard of the charts with sample data. */
function Dashboard({ animate }: { animate: boolean }) {
  const a = { animate };
  return (
    <Grid3>
      <Card>
        <Head title="Active customers" note="Last 12 months" right={<Badge success>+26.9%</Badge>} />
        <AreaChart {...a} data={D.customers} x="month" />
      </Card>
      <Card>
        <Head title="Revenue" note="This year against last year" />
        <LineChart {...a} data={D.revenue} x="month" format={usd} series={["thisYear", { key: "lastYear", color: "tertiary", dashed: true }]} />
      </Card>
      <Card>
        <Head title="New MRR" note="Best month in the accent" />
        <BarChart {...a} data={D.newMrr} x="month" format={usd} highlight={10} referenceLines={[{ y: D.average, label: "Average" }]} />
      </Card>
      <Card>
        <Head title="MRR movements" note="Gains above zero, losses below" />
        <BarChart {...a}
          data={D.movements}
          x="month"
          format={usd}
          stacked
          series={[{ key: "new", color: 1 }, { key: "expansion", color: 3 }, { key: "contraction", color: 4 }, { key: "churn", color: 8 }]}
        />
      </Card>
      <Card>
        <Head title="MRR by region" />
        <DonutChart {...a} data={D.regions} format={usd}>
          <Text lg fontSemibold>
            $128k
          </Text>
          <Text xs secondary>
            MRR
          </Text>
        </DonutChart>
      </Card>
      <Card>
        <Head title="Trials by source" note="Last 30 days" />
        <BarList {...a} data={D.sources} />
      </Card>
      <Card>
        <Head title="Net revenue retention" note="By plan, in percent" />
        <LineChart {...a} data={D.retention} x="quarter" referenceLines={[{ y: 100 }]} />
      </Card>
      <Card>
        <Head title="Revenue forecast" note="Measured, then forecast" />
        <AreaChart {...a} data={D.forecast} x="month" format={usd} series={["measured", { key: "forecast", dashed: true, color: "tertiary" }]} />
      </Card>
      <Card>
        <Head title="Key numbers" note="Last 8 months" />
        <Col>
          {D.kpis.map((k) => (
            <Row key={k.name} justifyBetween>
              <Col xs noGap style={{ width: "8rem" }}>
                <Text sm secondary>
                  {k.name}
                </Text>
                <Text lg fontSemibold>
                  {k.value}
                </Text>
              </Col>
              <Sparkline {...a} sm area data={k.data} success={k.good} danger={!k.good} style={{ maxWidth: "7rem" }} />
              <Badge success={k.good} danger={!k.good}>
                {k.change}
              </Badge>
            </Row>
          ))}
        </Col>
      </Card>
      <Card>
        <Head title="Visitors" note="Daily, the campaign shaded" />
        <AreaChart {...a} data={D.visitors} x="date" referenceRanges={[{ x: D.campaign, label: "Campaign", color: "info" }]} />
      </Card>
      <Card>
        <Head title="Signups" note="Against the monthly target" />
        <ComboChart {...a} data={D.signups} x="month" lines={[{ key: "target", dashed: true, color: "tertiary" }]} />
      </Card>
      <Card>
        <Head title="Plans" note="Price against churn, sized by customers" />
        <ScatterChart
          {...a}
          data={D.plans}
          x="price"
          y="churn"
          size="customers"
          label="plan"
          xFormat={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
          format={{ maximumFractionDigits: 1 }}
        />
      </Card>
      <Card>
        <Head title="Trial funnel" note="Last 30 days" />
        <FunnelChart {...a} data={D.trialFunnel} />
      </Card>
      <Card>
        <Head title="Usage by hour" note="Requests, last week" />
        <Heatmap {...a} data={D.usage} y="day" columns={D.HOURS} sm />
      </Card>
      <Card>
        <Head title="Storage" note="Of the plan's 2TB" />
        <Row justifyCenter>
          <Gauge {...a} value={1.42} max={2} aria-label="Storage used" format={{ style: "unit", unit: "terabyte", maximumFractionDigits: 2 }} lg />
        </Row>
      </Card>
      <Card>
        <Head title="API uptime" note="Last 90 days" right={<Badge success>99.96%</Badge>} />
        <StatusTracker {...a} data={D.uptime} aria-label="API uptime, last 90 days" />
      </Card>
      <Card>
        <Head title="Users" note="Log scale: each line is ten times the one below" />
        <LineChart {...a} data={D.users} x="month" logScale dots />
      </Card>
      <Card>
        <Head title="Seats by plan" note="The legend switches a series off" />
        <BarChart {...a} data={D.seats} x="plan" legendToggle stacked referenceRanges={[{ y: [700, 900], label: "Target" }]} />
      </Card>
    </Grid3>
  );
}

const two = { data: D.sales, x: "week", series: ["orders", "returns"] } as const;
const one = { data: D.sales, x: "week", series: ["orders"] } as const;

/** Each boolean prop on its own. */
function Props() {
  return (
    <Col>
      <Grid4>
        <Tile code="<BarChart />"><BarChart {...one} sm /></Tile>
        <Tile code="<BarChart pill />"><BarChart {...one} sm pill /></Tile>
        <Tile code="<BarChart sharp success />"><BarChart {...one} sm sharp success /></Tile>
        <Tile code="<BarChart highlight={7} />"><BarChart {...one} sm highlight={7} /></Tile>
        <Tile code="<BarChart /> two series"><BarChart {...two} sm /></Tile>
        <Tile code="<BarChart stacked />"><BarChart {...two} sm stacked /></Tile>
        <Tile code="<BarChart horizontal />"><BarChart data={D.seats} x="plan" series={["used"]} sm horizontal /></Tile>
        <Tile code="<BarChart horizontal stacked />"><BarChart data={D.seats} x="plan" sm horizontal stacked /></Tile>
        <Tile code="<LineChart />"><LineChart {...two} sm /></Tile>
        <Tile code="<LineChart curveStep />"><LineChart {...two} sm curveStep /></Tile>
        <Tile code="<LineChart curveLinear dots primary />"><LineChart {...one} sm curveLinear dots primary /></Tile>
        <Tile code="<LineChart danger noGrid noYAxis />"><LineChart {...one} sm danger noGrid noYAxis /></Tile>
        <Tile code="<AreaChart />"><AreaChart {...one} sm /></Tile>
        <Tile code="<AreaChart success noGradient />"><AreaChart {...one} sm success noGradient /></Tile>
        <Tile code="<AreaChart stacked />"><AreaChart {...two} sm stacked /></Tile>
        <Tile code="<AreaChart info noXAxis noYAxis noGrid />"><AreaChart {...one} sm info noXAxis noYAxis noGrid /></Tile>
      </Grid4>
      <Grid3>
        <Tile code="<DonutChart />"><DonutChart sm data={D.regions} format={usd} /></Tile>
        <Tile code="<DonutChart monochrome />"><DonutChart sm monochrome data={D.regions} format={usd} /></Tile>
        <Tile code="<Sparkline xs | sm | md | lg | xl />">
          <Col>
            {(["xs", "sm", "md", "lg", "xl"] as const).map((s) => (
              <Row key={s}>
                <Text xs tertiary style={{ width: "1.5rem" }}>
                  {s}
                </Text>
                <Sparkline {...{ [s]: true }} area data={D.trend} />
              </Row>
            ))}
          </Col>
        </Tile>
        <Tile code="<SegmentedBar />"><SegmentedBar sm data={D.regions} format={usd} /></Tile>
        <Tile code="<SegmentedBar inlineLegend pill />"><SegmentedBar sm inlineLegend pill data={D.regions} /></Tile>
        <Tile code="<BarList />"><BarList sm data={D.sources} /></Tile>
        <Tile code="<BarList success pill />"><BarList sm success pill data={D.sources} /></Tile>
        <Tile code="<Sparkline bars /> and curves">
          <Col>
            <Sparkline bars data={D.trend} />
            <Sparkline curveStep warning data={D.trend} />
            <Sparkline primary area data={D.trend} />
          </Col>
        </Tile>
      </Grid3>
    </Col>
  );
}

export function App() {
  const [run, setRun] = useState(0);
  return (
    <Section>
      <Container itemsStretch style={{ maxWidth: "1232px" }}>
        <Row justifyBetween>
          <PageTitle>@vaneui/charts</PageTitle>
          <Row>
            <Button onClick={() => setRun((n) => n + 1)}>Animate</Button>
            <Button onClick={toggleTheme}>Light or dark</Button>
          </Row>
        </Row>
        <Dashboard key={run} animate={run > 0} />
        <SectionTitle>Props</SectionTitle>
        <Props />
      </Container>
    </Section>
  );
}
