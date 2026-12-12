import type { ReactNode } from "react";
import { Badge, Button, Card, Code, Col, Container, Grid3, Grid4, PageTitle, Row, Section, SectionTitle, Text, Title } from "@vaneui/ui";
import { AreaChart, BarChart, BarList, DonutChart, LineChart, Sparkline } from "@vaneui/charts";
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

/** A dashboard of the six charts with sample data. */
function Dashboard() {
  return (
    <Grid3>
      <Card>
        <Head title="Active customers" note="Last 12 months" right={<Badge success>+26.9%</Badge>} />
        <AreaChart data={D.customers} x="month" />
      </Card>
      <Card>
        <Head title="Revenue" note="This year against last year" />
        <LineChart data={D.revenue} x="month" format={usd} series={["thisYear", { key: "lastYear", color: "tertiary", dashed: true }]} />
      </Card>
      <Card>
        <Head title="New MRR" note="Best month in the accent" />
        <BarChart data={D.newMrr} x="month" format={usd} highlight={10} referenceLines={[{ y: D.average, label: "Average" }]} />
      </Card>
      <Card>
        <Head title="MRR movements" note="Gains above zero, losses below" />
        <BarChart
          data={D.movements}
          x="month"
          format={usd}
          stacked
          series={[{ key: "new", color: 1 }, { key: "expansion", color: 3 }, { key: "contraction", color: 4 }, { key: "churn", color: 8 }]}
        />
      </Card>
      <Card>
        <Head title="MRR by region" />
        <DonutChart data={D.regions} format={usd}>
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
        <BarList data={D.sources} />
      </Card>
      <Card>
        <Head title="Net revenue retention" note="By plan, in percent" />
        <LineChart data={D.retention} x="quarter" referenceLines={[{ y: 100 }]} />
      </Card>
      <Card>
        <Head title="Revenue forecast" note="Measured, then forecast" />
        <AreaChart data={D.forecast} x="month" format={usd} series={["measured", { key: "forecast", dashed: true, color: "tertiary" }]} />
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
              <Sparkline sm area data={k.data} success={k.good} danger={!k.good} style={{ maxWidth: "7rem" }} />
              <Badge success={k.good} danger={!k.good}>
                {k.change}
              </Badge>
            </Row>
          ))}
        </Col>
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
  return (
    <Section>
      <Container itemsStretch style={{ maxWidth: "1232px" }}>
        <Row justifyBetween>
          <PageTitle>@vaneui/charts</PageTitle>
          <Button onClick={toggleTheme}>Light or dark</Button>
        </Row>
        <Dashboard />
        <SectionTitle>Props</SectionTitle>
        <Props />
      </Container>
    </Section>
  );
}
