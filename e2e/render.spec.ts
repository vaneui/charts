import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { box, chart, css, elementPixels, expect, pixels, rgbOf, test } from "./base";
import { distance, oklab, simulate, VISIONS } from "./color-vision";
import { PALETTE } from "./palette";
import { FIXTURE_PAGES, search, sections } from "./sections";
import { USER_MUTED, USER_MUTED_CHARTS, USER_MUTED_CLASS, USER_SURFACES, userMutedId } from "./user-colours";

// Colours the palette promises: slot 1 in light and dark, and a seed that replaces it.
const BLUE_LIGHT = "rgb(21, 93, 252)";
const BLUE_DARK = "rgb(43, 127, 255)";

test.describe("colours", () => {
  test("the first series takes slot 1 in light", async ({ page, open }) => {
    await open();
    expect(await css(chart(page, "line").locator(".vane-chart-line"), "stroke")).toBe(BLUE_LIGHT);
    expect(await css(chart(page, "bar").locator(".vane-chart-bar"), "background-color")).toBe(BLUE_LIGHT);
  });

  test("dark mode switches to the dark steps", async ({ page, open }) => {
    await open("?theme=dark");
    expect(await css(chart(page, "line").locator(".vane-chart-line"), "stroke")).toBe(BLUE_DARK);
    expect(await css(chart(page, "bar").locator(".vane-chart-bar"), "background-color")).toBe(BLUE_DARK);
  });

  test("the second series takes slot 2", async ({ page, open }) => {
    await open();
    const lines = chart(page, "line").locator(".vane-chart-line");
    // the colour --chart-2 holds in the chart, however the palette writes it
    const slot2 = await chart(page, "line").evaluate((root) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--chart-2)";
      root.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    });
    const second = await rgbOf(page, await css(lines.nth(1), "stroke"));
    const first = await rgbOf(page, await css(lines.nth(0), "stroke"));
    const expected = await rgbOf(page, slot2);
    expect(second, `the second line is rgb(${second}), --chart-2 is rgb(${expected})`).toEqual(expected);
    expect(second).not.toEqual(first);
  });

  test("an appearance colours a one-series chart", async ({ page, open }) => {
    await open();
    const stroke = await css(chart(page, "line-lg").locator(".vane-chart-line"), "stroke");
    expect(stroke).not.toBe(BLUE_LIGHT);
    expect(stroke).toMatch(/^(rgb|oklch|color)\(/);
  });

  for (const theme of ["light", "dark"]) {
    test(`dimmed bars, monochrome steps and their keys keep 3:1 on the card in ${theme}`, async ({ page, open }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(theme === "dark" ? "?theme=dark" : "");
      const luminance = ([r, g, b]: number[]) => {
        const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const ratio = (a: number[], b: number[]) => {
        const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
        return (x + 0.05) / (y + 0.05);
      };
      const card = page.locator('[data-fixture="tints"]');
      const shot = await elementPixels(card);
      const frame = await box(card);
      // the image has the page's device pixels (2 per CSS pixel in the WebKit project)
      const scale = shot.width / frame.width;
      const at = (x: number, y: number) => shot.data[Math.round((y - frame.y) * scale) * shot.width + Math.round((x - frame.x) * scale)];
      const surface = at(frame.x + frame.width - 12, frame.y + 12);
      const marks = [
        ["dimmed bars", card.locator('[data-testid="tints-highlight"] .vane-chart-bar[data-dim]')],
        ["monochrome bars", card.locator('[data-testid="tints-bars"] .vane-chart-bar')],
        ["monochrome bar keys", card.locator('[data-testid="tints-bars"] .vane-chart-key')],
        ["monochrome parts", card.locator(".vane-chart-split-part")],
        ["monochrome part keys", card.locator(".vane-chart-split-keys .vane-chart-key")],
      ] as const;
      for (const [name, locator] of marks) {
        expect(await locator.count(), name).toBeGreaterThan(1);
        for (let i = 0; i < (await locator.count()); i++) {
          const b = await box(locator.nth(i));
          const color = at(b.x + b.width / 2, b.y + b.height / 2);
          expect(ratio(color, surface), `${name} ${i}: rgb(${color}) on rgb(${surface})`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  // WCAG 1.4.11 asks 3:1 against the card for marks a reader needs, and the README promises it for
  // every mark that carries data: every palette slot and status colour, and the muted gray, in light
  // and in dark, with no exception (light slots 2, 3 and 4 and the warning colour were under it).
  for (const theme of ["light", "dark"]) {
    test(`every palette slot and status colour stands out from the card in ${theme}`, async ({ page, open }) => {
      await open(theme === "dark" ? "?theme=dark" : "");
      const tokens = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--chart-${n}`).concat(["--chart-success", "--chart-danger", "--chart-warning", "--chart-info", "--chart-muted"]);
      const measured = await chart(page, "line").evaluate((root, names) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const rgb = (color: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
        };
        const luminance = ([r, g, b]: number[]) => {
          const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
          return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        };
        const ratio = (a: number[], b: number[]) => {
          const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const card = rgb(getComputedStyle(root.closest(".vane-card")!).backgroundColor);
        // every probe in place before the first read, so the page's styles are worked out once
        const probes = names.map((name) => {
          const probe = document.createElement("span");
          probe.style.color = `var(${name})`;
          root.append(probe);
          return { name, probe };
        });
        const out: Record<string, number> = {};
        for (const { name, probe } of probes) out[name] = Math.round(ratio(rgb(getComputedStyle(probe).color), card) * 100) / 100;
        for (const { probe } of probes) probe.remove();
        return out;
      }, tokens);
      const tooFaint = Object.entries(measured)
        .filter(([, value]) => value < 3)
        .map(([name, value]) => `${name}: ${value}`);
      expect(tooFaint).toEqual([]);
    });
  }

  // A mark shows its series by its colour alone: the legend and the data table name the series, but
  // not on the plot. With typical vision and the three dichromacies simulated (color-vision.ts:
  // Machado 2009, OKLab distance times 100), two colours under 5 apart read as one. The first four slots are the colours
  // of every chart with up to four series, so each of them reads apart from the other three; every
  // slot reads apart from the one after it, and slot 8 from slot 1, where the ring of an eight-part
  // donut closes. The default palette, in light and dark: a seed is the app's own colour.
  const APART = 5;
  for (const theme of ["light", "dark"]) {
    test(`the first four slots and every two neighbours read apart with colour vision deficiencies in ${theme}`, async ({ page, open }) => {
      await open(theme === "dark" ? "?theme=dark" : "");
      const slots = await chart(page, "line").evaluate((root) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        // every probe in place before the first read, so the page's styles are worked out once
        const probes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
          const probe = document.createElement("span");
          probe.style.color = `var(--chart-${n})`;
          root.append(probe);
          return probe;
        });
        const slots = probes.map((probe) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = getComputedStyle(probe).color;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
        });
        for (const probe of probes) probe.remove();
        return slots;
      });
      // the colours measured are the palette of this scheme as charts.css declares it, so the check
      // below covers the dark palette in dark as it covers the light one in light
      const declared = await page.evaluate(
        (colors) => {
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          return colors.map((color) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
          });
        },
        [1, 2, 3, 4, 5, 6, 7, 8].map((n) => PALETTE[`--chart-${n}`][theme === "light" ? 0 : 1]),
      );
      expect(slots, `the slots of the ${theme} palette in charts.css`).toEqual(declared);
      // each pair once, as slot indexes from 0
      const pairs = new Map<string, [number, number]>();
      const pair = (a: number, b: number) => pairs.set(`${Math.min(a, b)}-${Math.max(a, b)}`, [Math.min(a, b), Math.max(a, b)]);
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) pair(i, j);
      for (let i = 0; i < 8; i++) pair(i, (i + 1) % 8);
      const alike: string[] = [];
      for (const vision of VISIONS)
        for (const [a, b] of pairs.values()) {
          const d = distance(slots[a], slots[b], vision);
          if (d < APART) alike.push(`${vision}: --chart-${a + 1} rgb(${slots[a]}) and --chart-${b + 1} rgb(${slots[b]}) ${d.toFixed(1)} apart`);
        }
      expect(alike).toEqual([]);
    });
  }

  // Two slots that are neither among the first four nor neighbours meet only in a chart of five or
  // more series, and some of them read alike for colour-blind readers. Whoever picks a palette for
  // such a chart needs to know which: the CHANGELOG (for the release that made them alike) or the
  // README names each such pair of the light palette, with the vision it reads alike under. A palette
  // change on a light card made slots 2 and 8 and slots 3 and 6 read alike under tritanopia and slots
  // 4 and 8 under protanopia and deuteranopia, and the CHANGELOG said only that the first four and
  // the neighbours read apart. Checked by the pair, not by its distance, so a palette change needs
  // only the words to follow it.
  test("the light slots that read alike for colour-blind readers are named in the CHANGELOG or the README", async ({ page, open }) => {
    await open();
    const slots = await chart(page, "line").evaluate((root) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      // every probe in place before the first read, so the page's styles are worked out once
      const probes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
        const probe = document.createElement("span");
        probe.style.color = `var(--chart-${n})`;
        root.append(probe);
        return probe;
      });
      const slots = probes.map((probe) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = getComputedStyle(probe).color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
      });
      for (const probe of probes) probe.remove();
      return slots;
    });
    const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
    const unreleased = changelog.slice(changelog.indexOf("## Unreleased"), changelog.indexOf("\n## ", changelog.indexOf("## Unreleased") + 1));
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    // a CHANGELOG entry or a README paragraph, on one line
    const passages = [...unreleased.split(/\n(?=- )/), ...readme.split(/\n\s*\n/)].map((text) => text.replace(/\s+/g, " "));
    const VISION_WORDS: Record<(typeof VISIONS)[number], RegExp> = {
      typical: /\btypical vision\b/i,
      protanopia: /\bprotanop/i,
      deuteranopia: /\bdeuteranop/i,
      tritanopia: /\btritanop/i,
    };
    const unnamed: string[] = [];
    for (let a = 0; a < 8; a++)
      for (let b = a + 1; b < 8; b++)
        for (const vision of VISIONS) {
          const d = distance(slots[a], slots[b], vision);
          if (d >= APART) continue;
          const pair = new RegExp(`\\b(?:${a + 1}\\s*(?:and|&|/)\\s*${b + 1}|${b + 1}\\s*(?:and|&|/)\\s*${a + 1})\\b`);
          if (!passages.some((text) => /\blight\b/i.test(text) && VISION_WORDS[vision].test(text) && pair.test(text))) {
            unnamed.push(`${vision}: slots ${a + 1} and ${b + 1}, ${d.toFixed(1)} apart in light`);
          }
        }
    expect(unnamed).toEqual([]);
  });

  // The same for the dark palette, and in the README, where a reader picks colours: every pair of
  // slots that reads alike (under 5 apart, color-vision.ts) with typical vision or a simulated
  // protanopia, deuteranopia or tritanopia, in light and in dark, is named there with its vision and
  // its scheme. Dark slot 3 moved to #00bba7 in this release and made dark slots 3 and 5 read alike
  // under deuteranopia, while the README named the light card's pairs only (dark slots 1 and 7, 2 and
  // 8, 3 and 5 and 6 and 8 under deuteranopia, 2 and 8 and 2 and 5 under tritanopia, 2 and 8 under
  // protanopia). The pairs are worked out from the palette src/charts.css declares (PALETTE), so a
  // palette change needs only the words to follow it. A pair is named in a clause of a README
  // paragraph (its text up to a ";" or the end of a sentence) that names the vision; its scheme is
  // the "light" or "dark" (or both) of that clause, or of the nearest clause before it in the
  // paragraph that names one.
  test("the README names every pair of slots that reads alike for colour-blind readers, in light and in dark", async ({ page, open }) => {
    await open();
    const schemes = ["light", "dark"] as const;
    const rgb = await page.evaluate(
      (colors) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        return colors.map((pair) =>
          pair.map((color) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
          }),
        );
      },
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => PALETTE[`--chart-${n}`]),
    );
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const VISION_WORDS: Record<(typeof VISIONS)[number], RegExp> = {
      typical: /\btypical vision\b/i,
      protanopia: /\bprotanop/i,
      deuteranopia: /\bdeuteranop/i,
      tritanopia: /\btritanop/i,
    };
    // each clause of each paragraph, with the schemes it speaks of
    const clauses: { text: string; schemes: Set<string> }[] = [];
    for (const paragraph of readme.split(/\n\s*\n/).map((text) => text.replace(/\s+/g, " "))) {
      let current = new Set<string>();
      for (const text of paragraph.split(/;|(?<=[.!?])\s+/)) {
        const named = new Set(Array.from(text.matchAll(/\b(light|dark)\b/gi), (m) => m[1].toLowerCase()));
        if (named.size) current = named;
        clauses.push({ text, schemes: current });
      }
    }
    const unnamed: string[] = [];
    let alikeCount = 0;
    for (const [s, scheme] of schemes.entries())
      for (let a = 0; a < 8; a++)
        for (let b = a + 1; b < 8; b++)
          for (const vision of VISIONS) {
            const d = distance(rgb[a][s], rgb[b][s], vision);
            if (d >= APART) continue;
            alikeCount++;
            const pair = new RegExp(`\\b(?:${a + 1}\\s*(?:and|&|/|-|\u2013)\\s*${b + 1}|${b + 1}\\s*(?:and|&|/|-|\u2013)\\s*${a + 1})\\b`);
            if (!clauses.some((c) => c.schemes.has(scheme) && VISION_WORDS[vision].test(c.text) && pair.test(c.text))) {
              unnamed.push(`${vision}: slots ${a + 1} and ${b + 1}, ${d.toFixed(1)} apart in ${scheme}`);
            }
          }
    // the palette has pairs that read alike in both schemes, so the check has something to check
    expect(alikeCount).toBeGreaterThan(0);
    expect(unnamed).toEqual([]);
  });

  // The checks above read the tokens, so a mark could still draw a colour other than its slot's (a
  // series that reads the wrong slot, a rule that paints one kind of mark, a colour written out), and
  // the screenshots would not show it: moving light slot 2 one step in lightness (#ff6900 to #f54900)
  // changes no pixel past their threshold. Every mark of a series is drawn in the colour charts.css
  // declares for its slot in the scheme, the slot of the series' place in the chart (data-pattern, the
  // place the forced-colours patterns follow), in each chart drawn in the default palette with more
  // than one series: lines, area fills, bars, donut and segmented bar parts, points and legend keys.
  // And a one-series chart in its appearance's colour, a status block in its status's.
  const SERIES_MARKS: [kind: string, selector: string, property: "background" | "stroke"][] = [
    ["lines", ".vane-chart-line[data-pattern]", "stroke"],
    ["bars", ".vane-chart-bar[data-pattern]:not([data-dim])", "background"],
    ["donut parts", ".vane-chart-segment[data-pattern]", "stroke"],
    ["segmented bar parts", ".vane-chart-split-part[data-pattern]", "background"],
    ["points", ".vane-chart-point[data-pattern]", "background"],
    ["legend keys", ".vane-chart-key[data-pattern]", "background"],
  ];
  const PALETTE_CHARTS = ["line", "area-stacked", "toggle", "bar-grouped", "bar-stacked", "bar-stacked-up", "combo", "scatter", "donut", "donut-plain", "split", "split-inline", "split-plain"];
  for (const theme of ["light", "dark"] as const) {
    test(`every mark is drawn in the colour charts.css declares for its slot in ${theme}`, async ({ page, open }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(theme === "dark" ? "?theme=dark" : "");
      const declared = Object.fromEntries(Object.entries(PALETTE).map(([name, pair]) => [name, pair[theme === "light" ? 0 : 1]]));
      const drawn = await page.evaluate(
        ({ charts, kinds, declared }) => {
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          const rgba = (color: string) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = "rgba(0, 0, 0, 0)";
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data);
          };
          // the colours of a gradient, outermost functions only
          const colorsIn = (value: string) => {
            const out: string[] = [];
            const re = /(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color-mix|color)\(/g;
            for (let m = re.exec(value); m; m = re.exec(value)) {
              let depth = 0;
              let end = m.index + m[0].length - 1;
              for (; end < value.length; end++) {
                if (value[end] === "(") depth++;
                else if (value[end] === ")" && --depth === 0) break;
              }
              out.push(value.slice(m.index, end + 1));
              re.lastIndex = end + 1;
            }
            return out;
          };
          // the colours that show, as written
          const colorsOf = (el: Element, property: "background" | "stroke" | "stop-color") => {
            const s = getComputedStyle(el);
            const written = property === "background" ? [s.backgroundColor, ...colorsIn(s.backgroundImage)] : [s.getPropertyValue(property)];
            return written.filter((c) => rgba(c)[3] > 0);
          };
          const off: string[] = [];
          const found = new Set<string>();
          const slots = new Set<number>();
          const statuses = new Set<string>();
          let marks = 0;
          const check = (at: string, el: Element, property: "background" | "stroke" | "stop-color", token: string) => {
            marks++;
            const want = rgba(declared[token]);
            const colors = colorsOf(el, property);
            if (colors.length === 0) off.push(`${at}: no colour, ${token} is ${declared[token]}`);
            for (const color of colors) {
              const got = rgba(color);
              if (got.some((v, i) => Math.abs(v - want[i]) > 2)) off.push(`${at}: ${color}, ${token} is ${declared[token]} (rgba ${want})`);
            }
          };
          const slotOf = (el: Element) => (Number(el.getAttribute("data-pattern")) % 8) + 1;
          const inChart = (el: Element) => !el.closest("table, .vane-chart-tip");
          for (const id of charts) {
            const root = document.querySelector(`[data-testid="${id}"]`);
            if (!root) {
              off.push(`${id}: no chart`);
              continue;
            }
            const own = new Set<number>();
            for (const [kind, selector, property] of kinds) {
              Array.from(root.querySelectorAll(selector))
                .filter(inChart)
                .forEach((el, n) => {
                  const slot = slotOf(el);
                  found.add(kind);
                  own.add(slot);
                  slots.add(slot);
                  check(`${id} ${kind} ${n} (slot ${slot})`, el, property, `--chart-${slot}`);
                });
            }
            if (own.size < 2) off.push(`${id}: its marks take ${own.size} slot(s), not one per series`);
            // an area fill is the gradient of the line drawn along its top, the line of the same series
            const areas = Array.from(root.querySelectorAll(".vane-chart-area")).filter(inChart);
            const lines = Array.from(root.querySelectorAll(".vane-chart-line[data-pattern]")).filter(inChart);
            if (areas.length && areas.length !== lines.length) off.push(`${id}: ${areas.length} area fills for ${lines.length} lines`);
            areas.forEach((area, n) => {
              const ref = /url\("?#([^")]+)"?\)/.exec(getComputedStyle(area).fill)?.[1];
              const stops = ref ? Array.from(root.querySelectorAll(`#${CSS.escape(ref)} stop`)) : [];
              if (stops.length === 0) off.push(`${id} area fill ${n}: no gradient`);
              const slot = lines[n] ? slotOf(lines[n]) : 0;
              found.add("area fills");
              stops.forEach((stop, k) => check(`${id} area fill ${n} stop ${k} (slot ${slot})`, stop, "stop-color", `--chart-${slot}`));
            });
          }
          // a one-series chart in its appearance (line-lg is danger), a status block in its status
          for (const line of Array.from(document.querySelectorAll('[data-testid="line-lg"] .vane-chart-line')).filter(inChart)) check("line-lg (danger) line", line, "stroke", "--chart-danger");
          for (const block of Array.from(document.querySelectorAll('[data-testid="tracker"] .vane-chart-block[data-status]')).filter(inChart)) {
            const status = block.getAttribute("data-status")!;
            if (status === "neutral") continue;
            statuses.add(status);
            check(`tracker ${status} block`, block, "background", `--chart-${status}`);
          }
          return { off, found: [...found], slots: [...slots].sort(), statuses: [...statuses].sort(), marks };
        },
        { charts: PALETTE_CHARTS, kinds: SERIES_MARKS, declared },
      );
      // every kind of mark is there, in the first four slots, and every status a block can show
      expect([...SERIES_MARKS.map(([kind]) => kind), "area fills"].filter((kind) => !drawn.found.includes(kind))).toEqual([]);
      expect(drawn.slots).toEqual([1, 2, 3, 4]);
      expect(drawn.statuses).toEqual(["danger", "success", "warning"]);
      expect(drawn.marks).toBeGreaterThan(100);
      expect(drawn.off).toEqual([]);
    });
  }

  test("an accent seed replaces slot 1", async ({ page, open }) => {
    await open("?seed=%237c3aed");
    // the same colour, however the browser writes it
    const stroke = await css(chart(page, "line").locator(".vane-chart-line"), "stroke");
    const [seed, drawn] = await page.evaluate((colours) => colours.map((c) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
    }), ["#7c3aed", stroke]);
    for (let i = 0; i < 3; i++) expect(Math.abs(drawn[i] - seed[i]), `channel ${i}: rgb(${drawn}) for rgb(${seed})`).toBeLessThanOrEqual(1);
  });

  // The contrast of a token in a chart, against the surface the chart sits on. Every probe is put in
  // before the first is read: a read after a change works the page's styles and layout out again,
  // and with hundreds of axis labels on the page that took a third of a second per token.
  const contrastOn = (root: Locator, names: string[]) =>
    root.evaluate((el, tokens) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
      };
      const luminance = ([r, g, b]: number[]) => {
        const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const ratio = (a: number[], b: number[]) => {
        const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
        return (x + 0.05) / (y + 0.05);
      };
      const surface = rgb(getComputedStyle(el.closest(".vane-card")!).backgroundColor);
      const probes = tokens.map((name) => {
        const probe = document.createElement("span");
        probe.style.color = name.startsWith("--") ? `var(${name})` : name;
        el.append(probe);
        return { name, probe };
      });
      const out: Record<string, number> = {};
      for (const { name, probe } of probes) out[name] = Math.round(ratio(rgb(getComputedStyle(probe).color), surface) * 100) / 100;
      for (const { probe } of probes) probe.remove();
      return out;
    }, names);
  const below3 = (measured: Record<string, number>, label: string) =>
    Object.entries(measured)
      .filter(([, value]) => value < 3)
      .map(([name, value]) => `${label} ${name}: ${value}`);

  // A seed is the app's brand or status colour, which may be dark (navy, forest) or light (a pale
  // yellow): the chart draws it at a lightness that keeps 3:1 on the card in each scheme.
  const SEEDS = ["#1e3a8a", "#14532d", "#111827", "#7c3aed", "#0891b2", "#fde047", "#a5f3fc", "#fbcfe8", "#f8fafc"];
  const STATUS_SEEDS = ["accent", "success", "danger", "warning", "info"];
  for (const theme of ["light", "dark"]) {
    test(`a seeded colour keeps 3:1 on the card in ${theme}`, async ({ page, open }) => {
      await open(theme === "dark" ? "?theme=dark" : "");
      const tokens = ["--chart-1", "--chart-success", "--chart-danger", "--chart-warning", "--chart-info"];
      const faint: string[] = [];
      for (const seed of SEEDS) {
        await page.evaluate(
          ({ seed, names }) => {
            for (const name of names) document.documentElement.style.setProperty(`--seed-${name}`, seed);
          },
          { seed, names: STATUS_SEEDS },
        );
        faint.push(...below3(await contrastOn(chart(page, "line"), tokens), seed));
      }
      expect(faint).toEqual([]);
    });
  }

  // On a filled surface (a filled Card of any appearance) the marks sit on the fill, not the card
  // colour the palette was checked on.
  const FILLS = ["primary", "secondary", "tertiary", "accent", "success", "danger", "warning", "info"];
  for (const theme of ["light", "dark"]) {
    test(`marks keep 3:1 on filled surfaces in ${theme}`, async ({ page, open }) => {
      // the filled Cards alone: a probe put in or taken out of a Card works out the styles of the
      // whole page again (a :has() rule of @vaneui/ui reaches every element around it)
      await open(search(sections("filled"), theme === "dark" ? "theme=dark" : ""));
      const tokens = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--chart-${n}`).concat(["--chart-success", "--chart-danger", "--chart-warning", "--chart-info", "--chart-muted"]);
      const faint: string[] = [];
      for (const appearance of FILLS) {
        const root = chart(page, `filled-${appearance}`);
        faint.push(...below3(await contrastOn(root, tokens), appearance));
        // the lines as drawn, every stroke read at once
        const strokes = await root.locator(".vane-chart-line").evaluateAll((lines) => lines.map((line) => getComputedStyle(line).getPropertyValue("stroke")));
        const drawn = await contrastOn(root, strokes);
        strokes.forEach((stroke, i) => faint.push(...below3({ [stroke]: drawn[stroke] }, `${appearance} line ${i}`)));
      }
      expect(faint).toEqual([]);
    });

    test(`the focus ring of a plot keeps 3:1 on filled surfaces in ${theme}`, async ({ page, open }) => {
      await open(theme === "dark" ? "?theme=dark" : "");
      const faint: string[] = [];
      for (const appearance of FILLS) {
        const plot = chart(page, `filled-${appearance}`).locator('[role="application"]');
        await plot.focus();
        await page.keyboard.press("ArrowRight");
        const ring = await css(plot, "outline-color");
        faint.push(...below3(await contrastOn(chart(page, `filled-${appearance}`), [ring]), `${appearance} ring`));
      }
      expect(faint).toEqual([]);
    });
  }

  for (const theme of ["light", "dark"]) {
    test(`the hover card on a filled surface shows keys at 3:1 against it in ${theme}`, async ({ page, open }) => {
      await open(theme === "dark" ? "?theme=dark" : "");
      const faint: string[] = [];
      for (const appearance of FILLS) {
        const root = chart(page, `filled-${appearance}`);
        await root.locator('[role="application"]').hover();
        const tip = root.locator(".vane-chart-tooltip");
        await expect(tip).toBeVisible();
        const keys = tip.locator(".vane-chart-key");
        expect(await keys.count()).toBeGreaterThan(1);
        const measured = await tip.evaluate((card) => {
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          const rgb = (color: string) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
          };
          const luminance = ([r, g, b]: number[]) => {
            const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
            return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          };
          const ratio = (a: number[], b: number[]) => {
            const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
            return (x + 0.05) / (y + 0.05);
          };
          const surface = rgb(getComputedStyle(card).backgroundColor);
          const keys = Array.from(card.querySelectorAll<HTMLElement>(".vane-chart-key")).map((k) => ratio(rgb(getComputedStyle(k).backgroundColor), surface));
          const text = ratio(rgb(getComputedStyle(card).color), surface);
          return { keys, text };
        });
        measured.keys.forEach((r, i) => r < 3 && faint.push(`${appearance} key ${i}: ${r.toFixed(2)}`));
        if (measured.text < 4.5) faint.push(`${appearance} text: ${measured.text.toFixed(2)}`);
        await page.mouse.move(0, 0);
      }
      expect(faint).toEqual([]);
    });
  }

  test("a chart in an outline card inside a filled one keeps the card's palette", async ({ page, open }) => {
    await open();
    const tokens = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--chart-${n}`).concat(["--chart-success", "--chart-muted"]);
    const colours = (id: string) =>
      chart(page, id).evaluate((el, names) => {
        // every probe in place before the first read, so the page's styles are worked out once
        const probes = names.map((name) => {
          const probe = document.createElement("span");
          probe.style.color = `var(${name})`;
          el.append(probe);
          return probe;
        });
        const colours = probes.map((probe) => getComputedStyle(probe).color);
        for (const probe of probes) probe.remove();
        return colours;
      }, tokens);
    expect(await colours("filled-outline")).toEqual(await colours("line"));
  });
});

// The README tells an app to set `--chart-muted` "on the chart itself, in its `style` or in a rule for
// a `className` you give it, after the chart stylesheet", and the CHANGELOG says the same. A value
// given there is the app's: it wins on a filled surface as it does off one, and every mark that mixes
// with `--chart-muted` (the bars `highlight` dims, the steps of `monochrome` and their keys, a
// sparkline's dimmed bars) is drawn from it there as it is on an outline Card. Each chart in the
// `user-muted-<way>` cards (fixtures.tsx) is given the first of USER_MUTED, then the second; a mark
// drawn from the app's value moves in OKLab by a share of the step from the first to the second, the
// share of the value in its mix, and so it moves on a fill by the share the same mark moves by on the
// outline Card. A mark the value does not reach does not move at all. Checked by that share, not by
// today's mixes, so a change to how much of the gray a step takes needs no change here.
test.describe("a --chart-muted given to the chart itself", () => {
  type Rgb = number[];
  type Drawn = Record<string, { muted: Rgb; marks: Record<string, Rgb> }>;

  /** Every chart of the card: its `--chart-muted` as drawn, and each of its marks as drawn. */
  const readCharts = (page: Page, way: "style" | "class"): Promise<Drawn> =>
    page.evaluate((prefix) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const rgb = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
      };
      const charts = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`));
      // every probe in place before the first read, so the page's styles are worked out once
      const probes = charts.map((root) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--chart-muted)";
        root.append(probe);
        return probe;
      });
      const kinds: [kind: string, selector: string, property: string][] = [
        ["bar", ".vane-chart-bar", "background-color"],
        ["part", ".vane-chart-split-part", "background-color"],
        ["segment", ".vane-chart-segment", "stroke"],
        ["spark bar", ".vane-chart-spark-bar", "background-color"],
        ["key", ".vane-chart-key", "background-color"],
      ];
      const out: Record<string, { muted: number[]; marks: Record<string, number[]> }> = {};
      charts.forEach((root, i) => {
        const marks: Record<string, number[]> = {};
        for (const [kind, selector, property] of kinds) {
          // the marks on the plot and in the legend, not the ones a hover card or the data table holds
          const found = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => !el.closest("table, .vane-chart-tip"));
          found.forEach((el, n) => (marks[`${kind} ${n}${el.hasAttribute("data-dim") ? " (dimmed)" : ""}`] = rgb(getComputedStyle(el).getPropertyValue(property))));
        }
        out[root.dataset.testid!] = { muted: rgb(getComputedStyle(probes[i]).color), marks };
      });
      for (const probe of probes) probe.remove();
      return out;
    }, `um-${way}-`);

  const lab = (rgb: Rgb) => oklab(simulate(rgb, "typical"));
  const minus = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
  const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  /** How far a mark moved with the app's value: the share of the value's step, and what is left over. */
  const moved = (before: Rgb, after: Rgb, step: number[]) => {
    const change = minus(lab(after), lab(before));
    const share = dot(change, step) / dot(step, step);
    const rest = Math.hypot(...minus(change, step.map((v) => v * share)));
    return { share, rest };
  };

  for (const way of ["style", "class"] as const) {
    for (const theme of ["light", "dark"]) {
      const how = way === "style" ? "in the chart's style" : "by a rule for a className given to the chart, after the chart stylesheet";
      test(`a --chart-muted set ${how} wins on every filled surface as off one in ${theme}`, async ({ page, open }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await open(search(sections(`user-muted-${way}`), theme === "dark" ? "theme=dark" : ""));
        // The value a chart is given: through `style` the fixtures give the first value, as an app's
        // markup does, and the second as an app that renders the chart again with a new `style`; through
        // a className, a rule the page adds after the chart stylesheet, as an app's own stylesheet that
        // loads after it, then a second such rule.
        const give = async (value: string, initial: boolean) => {
          if (way === "class") {
            const rule = await page.addStyleTag({ content: `.${USER_MUTED_CLASS} { --chart-muted: ${value}; }` });
            // the last stylesheet of the page, after the one that holds the chart rules
            expect(await rule.evaluate((el) => Array.from(document.styleSheets).at(-1) === (el as HTMLStyleElement).sheet)).toBe(true);
          } else if (!initial)
            await page.evaluate(
              ({ prefix, value }) => {
                for (const root of Array.from(document.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`))) root.style.setProperty("--chart-muted", value);
              },
              { prefix: `um-${way}-`, value },
            );
        };
        const given = await page.evaluate((colors) => {
          const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          return colors.map((color) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
          });
        }, [...USER_MUTED]);
        await give(USER_MUTED[0], true);
        const first = await readCharts(page, way);
        await give(USER_MUTED[1], false);
        const second = await readCharts(page, way);
        const step = minus(lab(given[1]), lab(given[0]));

        const ids = USER_SURFACES.flatMap((surface) => USER_MUTED_CHARTS.map((name) => userMutedId(way, surface, name)));
        expect(Object.keys(first).sort(), "the charts of the card").toEqual([...ids].sort());

        // 1. the chart holds the app's value, as given, on every surface (one line per surface and value)
        const notGiven: string[] = [];
        for (const [i, read] of [first, second].entries())
          for (const surface of USER_SURFACES) {
            const off = USER_MUTED_CHARTS.map((name) => ({ name, muted: read[userMutedId(way, surface, name)].muted })).filter(({ muted }) =>
              muted.some((v, c) => Math.abs(v - given[i][c]) > 1),
            );
            if (off.length)
              notGiven.push(`${surface}: --chart-muted is ${[...new Set(off.map(({ muted }) => `rgb(${muted})`))].join(" or ")}, not ${USER_MUTED[i]}, on ${off.map(({ name }) => name).join(", ")}`);
          }
        expect.soft(notGiven, "the value the chart was given").toEqual([]);

        // 2. off a fill each chart draws marks from it: the dimmed bars and the weakest steps move
        // with it, by at least a fifth of its step
        const offFill: string[] = [];
        for (const name of USER_MUTED_CHARTS) {
          const id = userMutedId(way, "outline", name);
          const shares = Object.keys(first[id].marks).map((mark) => ({ mark, ...moved(first[id].marks[mark], second[id].marks[mark], step) }));
          if (!shares.some((s) => s.share >= 0.2)) offFill.push(`${id}: no mark moves with the value (${shares.map((s) => `${s.mark} ${s.share.toFixed(2)}`).join(", ")})`);
          for (const s of shares) if (s.mark.endsWith("(dimmed)") && s.share < 0.2) offFill.push(`${id} ${s.mark}: moves ${s.share.toFixed(2)} of the value's step`);
        }
        expect.soft(offFill, "the marks drawn from the value off a fill").toEqual([]);

        // 3. on each fill every mark moves with it as the same mark does off a fill
        const unlike: string[] = [];
        for (const surface of USER_SURFACES.filter((s) => s !== "outline"))
          for (const name of USER_MUTED_CHARTS) {
            const id = userMutedId(way, surface, name);
            const ref = userMutedId(way, "outline", name);
            expect(Object.keys(first[id].marks), `${id}: the marks of the chart off a fill`).toEqual(Object.keys(first[ref].marks));
            // one line per chart, with its first few marks that move otherwise
            const off: string[] = [];
            for (const mark of Object.keys(first[id].marks)) {
              const here = moved(first[id].marks[mark], second[id].marks[mark], step);
              const there = moved(first[ref].marks[mark], second[ref].marks[mark], step);
              if (Math.abs(here.share - there.share) > 0.06 || here.rest > 0.02)
                off.push(
                  `${mark} rgb(${first[id].marks[mark]}) then rgb(${second[id].marks[mark]}), ${here.share.toFixed(2)} of the value's step` +
                    ` (off a fill ${there.share.toFixed(2)})${here.rest > 0.02 ? `, ${here.rest.toFixed(3)} off its direction` : ""}`,
                );
            }
            if (off.length) unlike.push(`${id}: ${off.length} of ${Object.keys(first[id].marks).length} marks, ${off.slice(0, 3).join("; ")}${off.length > 3 ? "; ..." : ""}`);
          }
        expect.soft(unlike, "the marks drawn from the value on a fill, as off one").toEqual([]);
      });
    }
  }
});

test.describe("bars", () => {
  test("heights follow the values from a zero baseline", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar").locator(".vane-chart-bar");
    await expect(bars).toHaveCount(4);
    const heights = await Promise.all([0, 1, 2, 3].map(async (i) => (await box(bars.nth(i))).height));
    // 120, 180, 150, 210
    expect(heights[3] / heights[0]).toBeCloseTo(210 / 120, 1);
    expect(heights[1] / heights[0]).toBeCloseTo(180 / 120, 1);
    const bottoms = await Promise.all([0, 1, 2, 3].map(async (i) => {
      const b = await box(bars.nth(i));
      return b.y + b.height;
    }));
    for (const bottom of bottoms) expect(bottom).toBeCloseTo(bottoms[0], 0);
  });

  test("a bar is at most 24px wide at md", async ({ page, open }) => {
    await open();
    const b = await box(chart(page, "bar").locator(".vane-chart-bar").first());
    expect(b.width).toBeCloseTo(24, 0);
  });

  test("grouped bars keep a 2px gap", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar-grouped").locator(".vane-chart-bar");
    await expect(bars).toHaveCount(12);
    const a = await box(bars.nth(0));
    const b = await box(bars.nth(1));
    expect(b.x - (a.x + a.width)).toBeCloseTo(2, 0);
    expect(a.width).toBeCloseTo(b.width, 1);
  });

  test("stacked parts keep a 2px gap and only the top part is round", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar-stacked-up").locator(".vane-chart-bar");
    await expect(bars).toHaveCount(12);
    const first = await box(bars.nth(0));
    const second = await box(bars.nth(1));
    // The second series sits on top of the first, 2px above it.
    expect(first.y - (second.y + second.height)).toBeCloseTo(2, 0);
    expect(first.x).toBeCloseTo(second.x, 1);
    expect(await css(bars.nth(0), "border-top-left-radius")).toBe("0px");
    expect(await css(bars.nth(1), "border-top-left-radius")).not.toBe("0px");
  });

  test("losses hang below the zero line", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar-stacked").locator(".vane-chart-bar");
    const gain = await box(bars.nth(0));
    const loss = await box(bars.nth(1));
    expect(loss.y).toBeGreaterThanOrEqual(gain.y + gain.height - 0.5);
  });

  test("horizontal bars grow from the start edge", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar-horizontal").locator(".vane-chart-bar");
    const a = await box(bars.nth(0));
    const d = await box(bars.nth(3));
    expect(a.x).toBeCloseTo(d.x, 0);
    expect(d.width / a.width).toBeCloseTo(210 / 120, 1);
    expect(a.height).toBeCloseTo(24, 0);
  });

  test("a reference line sits at its value with its label", async ({ page, open }) => {
    await open();
    const c = chart(page, "bar");
    await expect(c.getByText("Goal")).toBeVisible();
    expect(await css(c.getByText("Goal"), "font-family")).toBe(await css(c.locator(".vane-chart-xlabel"), "font-family"));
  });

  test("a reference line label leaves the bars under it in sight", async ({ page, open }) => {
    await open();
    const c = chart(page, "ref-over");
    await c.scrollIntoViewIfNeeded();
    const label = await box(c.locator(".vane-chart-ref-label"));
    const bars = c.locator(".vane-chart-bar");
    const color = await rgbOf(page, await css(bars.first(), "background-color"));
    // The largest part of the label's box that a bar runs under (the tall Nov bar).
    let area = { x: 0, y: 0, width: 0, height: 0 };
    for (let i = 0; i < (await bars.count()); i++) {
      const b = await box(bars.nth(i));
      const x = Math.max(b.x, label.x);
      const y = Math.max(b.y, label.y);
      const width = Math.min(b.x + b.width, label.x + label.width) - x;
      const height = Math.min(b.y + b.height, label.y + label.height) - y;
      if (width > 0 && height > 0 && width * height > area.width * area.height) area = { x, y, width, height };
    }
    expect(area.width * area.height, "a bar runs under the label").toBeGreaterThan(100);
    // The bar shows between the letters: an opaque label box would leave none of its colour.
    const px = await pixels(page, area);
    const bar = px.filter((p) => Math.hypot(p[0] - color[0], p[1] - color[1], p[2] - color[2]) < 48).length;
    expect(bar / px.length).toBeGreaterThan(0.25);
  });
});

test.describe("corners", () => {
  // --br-scale multiplies every @vaneui/ui corner; the charts follow it, so at 0 every corner is
  // square but a circle's (points, dots, the donut ring) and a pill's.
  test("--br-scale reaches every corner", async ({ page, open }) => {
    // every card: the label sweeps on their own page (e2e/sections.ts), the other cards on the default page
    const round: string[] = [];
    for (const fixtures of FIXTURE_PAGES) {
      await open(search(fixtures.query));
      await page.addStyleTag({ content: ":root { --br-scale: 0; }" });
      if (!fixtures.sweeps) {
        // a hover band on a bar chart and a focus ring on a line chart's plot
        await chart(page, "line").locator(".vane-chart-plot").focus();
        await chart(page, "bar").locator(".vane-chart-bar").first().hover();
        await expect(chart(page, "bar").locator(".vane-chart-band")).toBeVisible();
        await expect(chart(page, "line").locator(".vane-chart-plot")).toBeFocused();
      }
      round.push(...(await roundCorners(page)));
    }
    expect([...new Set(round)]).toEqual([]);
  });
});

/** Every corner in a chart that is round, with --br-scale at 0 on the page. */
const roundCorners = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    for (const root of Array.from(document.querySelectorAll(".vane-chart, .vane-chart-spark, .vane-chart-gauge"))) {
      if (root.closest('[data-testid="bar-stacked"], [data-testid="split-inline"]')) continue; // pill on purpose
      for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
        if (root.contains(el.closest(".vane-card"))) continue; // the tooltip card follows @vaneui/ui itself
        for (const pseudo of [null, "::before"]) {
          const r = getComputedStyle(el, pseudo).borderTopLeftRadius;
          const px = parseFloat(r);
          if (px > 0 && px < 500) found.push(`${el.closest("[data-testid]")?.getAttribute("data-testid")} ${el.getAttribute("class")}${pseudo ?? ""}: ${r}`);
        }
      }
    }
    return [...new Set(found)];
  });

test.describe("labels", () => {
  test("label text is 12px at md and 14px at lg", async ({ page, open }) => {
    await open();
    expect(await css(chart(page, "line").locator(".vane-chart-xlabel"), "font-size")).toBe("12px");
    expect(await css(chart(page, "line").locator(".vane-chart-tick"), "font-size")).toBe("12px");
    expect(await css(chart(page, "line-lg").locator(".vane-chart-xlabel"), "font-size")).toBe("14px");
  });

  test("labels never overflow the chart", async ({ page, open }) => {
    await open();
    for (const id of ["line", "bar-grouped", "narrow"]) {
      const c = chart(page, id);
      const frame = await box(c);
      const labels = c.locator(".vane-chart-xlabel:visible");
      for (let i = 0; i < (await labels.count()); i++) {
        const b = await box(labels.nth(i));
        expect(b.x).toBeGreaterThanOrEqual(frame.x - 0.5);
        expect(b.x + b.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
      }
    }
  });

  test("a narrow chart thins its category labels", async ({ page, open }) => {
    await open();
    const labels = chart(page, "narrow").locator(".vane-chart-xlabel");
    await expect(labels).toHaveCount(12);
    await expect(labels.locator("visible=true")).not.toHaveCount(12);
    await expect(labels.filter({ hasText: /^Jan$/ })).toBeVisible();
    // Visible labels do not touch each other.
    const visible = chart(page, "narrow").locator(".vane-chart-xlabel:visible");
    const boxes = [];
    for (let i = 0; i < (await visible.count()); i++) boxes.push(await box(visible.nth(i)));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x + boxes[i - 1].width);
    // A wide chart shows every label.
    await expect(chart(page, "line").locator(".vane-chart-xlabel:visible")).toHaveCount(6);
  });

  test("a narrow scatter chart thins its value labels, so they keep a gap", async ({ page, open }) => {
    await open();
    for (const id of ["accounts", "phone-scatter"]) {
      const labels = chart(page, id).locator(".vane-chart-xlabel");
      const visible = chart(page, id).locator(".vane-chart-xlabel:visible");
      expect(await visible.count(), id).toBeLessThan(await labels.count());
      await expect(labels.first(), id).toBeVisible();
      const boxes = [];
      for (let i = 0; i < (await visible.count()); i++) boxes.push(await box(visible.nth(i)));
      boxes.sort((a, b) => a.x - b.x);
      for (let i = 1; i < boxes.length; i++) expect(boxes[i].x - (boxes[i - 1].x + boxes[i - 1].width), id).toBeGreaterThanOrEqual(8);
    }
    // A wide one shows every value label.
    const wide = chart(page, "scatter").locator(".vane-chart-xlabel");
    await expect(wide.locator("visible=true")).toHaveCount(await wide.count());
  });
});

test.describe("hover and keyboard", () => {
  test("hovering the plot shows the values at the nearest point", async ({ page, open }) => {
    await open();
    const c = chart(page, "line");
    const plot = c.locator(".vane-chart-plot");
    const b = await box(plot);
    await page.mouse.move(b.x + 2, b.y + b.height / 2);
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toBeVisible();
    await expect(tip).toContainText("Jan");
    await expect(tip).toContainText("42,000");
    await expect(c.locator(".vane-chart-crosshair")).toBeVisible();
    await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
    await expect(tip).toContainText("Jun");
    // The card opens away from the end edge, so it stays inside the chart.
    const t = await box(tip);
    const frame = await box(c);
    expect(t.x).toBeGreaterThanOrEqual(frame.x);
    expect(t.x + t.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    await page.mouse.move(0, 0);
    await expect(tip).toHaveCount(0);
  });

  test("hovering a bar shows its value over a band", async ({ page, open }) => {
    await open();
    const c = chart(page, "bar");
    const bar = c.locator(".vane-chart-bar").nth(3);
    await bar.hover();
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Thu");
    await expect(c.locator(".vane-chart-tooltip")).toContainText("210");
    await expect(c.locator(".vane-chart-band")).toBeVisible();
  });

  test("hovering a donut segment shows its share", async ({ page, open }) => {
    await open();
    const c = chart(page, "donut-plain");
    // Just right of 12 o'clock, on the ring: the first part starts there and runs clockwise.
    // hover() with a position scrolls the chart into view and checks what takes the pointer.
    const ring = c.locator(".vane-chart-ring");
    const { width } = await box(ring);
    await ring.hover({ position: { x: width / 2 + 15, y: 12 } });
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Europe");
    await expect(c.locator(".vane-chart-tooltip")).toContainText("48%");
    await expect(c.locator(".vane-chart-segment[data-active]")).toHaveCount(1);
    await expect(c.locator(".vane-chart-segment[data-dim]")).toHaveCount(2);
  });

  test("hovering a segmented bar shows the part under the pointer", async ({ page, open }) => {
    await open();
    const c = chart(page, "split-plain");
    const plot = c.locator(".vane-chart-split-plot");
    const { width, height } = await box(plot);
    // Europe takes the first 48% of the bar, Americas the next 36%.
    await plot.hover({ position: { x: width * 0.6, y: height / 2 } });
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Americas");
    await expect(c.locator(".vane-chart-tooltip")).toContainText("36%");
    await expect(c.locator(".vane-chart-split-part[data-active]")).toHaveCount(1);
    await expect(c.locator(".vane-chart-split-part[data-dim]")).toHaveCount(2);
  });

  test("keyboard moves between the points and announces them", async ({ page, open }) => {
    await open();
    const c = chart(page, "line");
    const plot = c.locator(".vane-chart-plot");
    // Keyboard focus shows the first point at once.
    await plot.focus();
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Jan");
    await expect(c.locator("[aria-live]")).toHaveText(/Jan: This year 42,000, Last year 38,000/);
    await page.keyboard.press("ArrowRight");
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Feb");
    await expect(c.locator("[aria-live]")).toHaveText(/Feb: This year 44,000, Last year 40,000/);
    await page.keyboard.press("End");
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Jun");
    await page.keyboard.press("Escape");
    await expect(c.locator(".vane-chart-tooltip")).toHaveCount(0);
  });

  test("the tooltip stays inside the plot of a narrow chart, from the keys and the pointer", async ({ page, open }) => {
    // the phone card alone: a step that adds or takes away a row of a tooltip works out the styles
    // of the whole page again (a :has() rule of @vaneui/ui reaches every element around the card),
    // a tenth of a second a step on the fixtures page, and the walk takes about three hundred steps
    await open(search(sections("phone")));
    // Inside the plot; a donut's card opens beside its ring, inside the chart. The plot and the card
    // are read together, once the card is there: one trip to the page per step, not one per box.
    const inside = async (id: string) => {
      const { plot, tip } = await chart(page, id)
        .locator(".vane-chart-tooltip")
        .evaluate((card, id) => {
          const root = card.closest(`[data-testid="${id}"]`)!;
          const plots = id === "phone-donut" ? [root] : Array.from(root.querySelectorAll('[role="application"]'));
          if (plots.length !== 1) throw new Error(`${id}: ${plots.length} plots`);
          // the border box, as the element's box; none when it is not rendered
          const rect = (el: Element) => {
            if (el.getClientRects().length === 0) throw new Error(`${id}: ${el.className} has no box`);
            const r = el.getBoundingClientRect();
            return { x: r.x, width: r.width };
          };
          return { plot: rect(plots[0]), tip: rect(card) };
        }, id);
      expect(tip.x, `${id} starts inside the plot`).toBeGreaterThanOrEqual(plot.x - 0.5);
      expect(tip.x + tip.width, `${id} ends inside the plot`).toBeLessThanOrEqual(plot.x + plot.width + 0.5);
    };
    for (const id of ["phone-line", "phone-bar", "phone-horizontal", "phone-scatter", "phone-funnel", "phone-heatmap", "phone-tracker", "phone-donut", "phone-split"]) {
      const plot = chart(page, id).locator('[role="application"]');
      await plot.focus();
      await page.keyboard.press("Control+Home");
      // Every point, one arrow press at a time; the longest chart (the tracker) has 30. The arrows
      // stop at the end of a heatmap's row, so its rows are walked one by one (3 of 8 cells).
      for (let row = 0; row < (id === "phone-heatmap" ? 3 : 1); row++) {
        for (let i = 0; i < (id === "phone-heatmap" ? 8 : 30); i++) {
          await inside(id);
          await page.keyboard.press("ArrowRight");
        }
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Home");
      }
      await page.keyboard.press("Escape");
    }
    // The pointer, across the plot of a line chart in small steps.
    const c = chart(page, "phone-line");
    const plot = c.locator(".vane-chart-plot");
    await plot.scrollIntoViewIfNeeded();
    const b = await box(plot);
    // from 1px inside the start edge to 1px inside the end edge: Firefox can leave a pointer on the
    // edge itself outside the plot
    for (let f = 0; f <= 1.001; f += 0.05) {
      await page.mouse.move(b.x + 1 + (b.width - 2) * f, b.y + b.height / 2);
      await expect(c.locator(".vane-chart-tooltip")).toBeVisible();
      await inside("phone-line");
    }
  });

  test("the tooltip is a raised card in dark mode", async ({ page, open }) => {
    await open("?theme=dark");
    const c = chart(page, "line");
    const b = await box(c.locator(".vane-chart-plot"));
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toBeVisible();
    const bg = await css(tip, "background-color");
    expect(bg).toBe(await css(page.locator('[data-fixture="line"]'), "background-color"));
    expect(bg).not.toBe("rgba(0, 0, 0, 0)");
    // It takes no room: the row that places it is out of the flow.
    expect(await css(c.locator(".vane-chart-tip"), "position")).toBe("absolute");
  });
});

test.describe("simple charts", () => {
  test("donut parts follow the palette order", async ({ page, open }) => {
    await open();
    const segments = chart(page, "donut").locator(".vane-chart-segment");
    await expect(segments).toHaveCount(3);
    expect(await segments.first().evaluate((el) => getComputedStyle(el).stroke)).toBe(BLUE_LIGHT);
    await expect(chart(page, "donut").getByText("100")).toBeVisible();
  });

  test("a segmented bar splits its track by share, in palette order", async ({ page, open }) => {
    await open();
    const c = chart(page, "split");
    const parts = c.locator(".vane-chart-split-part");
    await expect(parts).toHaveCount(4);
    expect(await css(parts.first(), "background-color")).toBe(BLUE_LIGHT);
    const track = await box(c.locator(".vane-chart-split-track"));
    const first = await box(parts.first());
    // Enterprise is 46% of the total; the 2px gaps between parts come off the widths.
    expect(first.width / track.width).toBeGreaterThan(0.44);
    expect(first.width / track.width).toBeLessThan(0.47);
    await expect(c.locator(".vane-chart-split-parts")).toContainText("$48,100");
    await expect(chart(page, "split-inline").locator(".vane-chart-split-keys")).toContainText("Starter6%");
  });

  test("a sparkline is drawn without axes", async ({ page, open }) => {
    await open();
    const s = chart(page, "spark");
    await expect(s.locator(".vane-chart-line")).toHaveCount(1);
    await expect(s.locator(".vane-chart-xlabel")).toHaveCount(0);
    const bars = chart(page, "spark-bars").locator(".vane-chart-spark-bar");
    await expect(bars).toHaveCount(3);
    const h = await Promise.all([0, 2].map(async (i) => (await box(bars.nth(i))).height));
    expect(h[1] / h[0]).toBeCloseTo(4, 0);
  });

  test("bar list bars are relative to the largest value", async ({ page, open }) => {
    await open();
    const bars = chart(page, "bar-list").locator(".vane-chart-list-bar");
    const a = await box(bars.nth(0));
    const b = await box(bars.nth(1));
    expect(b.width / a.width).toBeCloseTo(0.5, 1);
  });
});

test.describe("clicks", () => {
  test("a bar click gives its row and series", async ({ page, open }) => {
    await open();
    const c = chart(page, "click-bar");
    await c.scrollIntoViewIfNeeded();
    // Apr is the 4th group; its first bar is this year's.
    await c.locator(".vane-chart-bar").nth(6).click();
    await expect(page.getByTestId("picked")).toHaveText("3 Apr thisYear");
    expect(await css(c.locator(".vane-chart-plot"), "cursor")).toBe("pointer");
  });

  test("Enter picks the active point", async ({ page, open }) => {
    await open();
    const plot = chart(page, "click-bar").locator(".vane-chart-plot");
    await plot.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("picked")).toHaveText("1 Feb");
  });

  test("min and max set the value axis", async ({ page, open }) => {
    await open();
    const t = chart(page, "click-bar").locator(".vane-chart-tick");
    await expect(t.first()).toHaveText("80K");
    await expect(t.last()).toHaveText("0");
  });

  test("a donut part, a segment and a bar list row can be picked", async ({ page, open }) => {
    await open();
    const donut = chart(page, "click-donut");
    const ring = donut.locator(".vane-chart-ring");
    const { width, height } = await box(ring);
    await ring.click({ position: { x: width / 2 + 15, y: 12 } });
    await expect(page.getByTestId("picked")).toHaveText("0 Europe");
    await donut.locator(".vane-chart-part").nth(1).click();
    await expect(page.getByTestId("picked")).toHaveText("1 Americas");
    // The hole picks nothing.
    await ring.click({ position: { x: width / 2, y: height / 2 } });
    await expect(page.getByTestId("picked")).toHaveText("1 Americas");

    const split = chart(page, "click-split");
    const track = split.locator(".vane-chart-split-plot");
    const t = await box(track);
    await track.click({ position: { x: t.width * 0.9, y: t.height / 2 } });
    await expect(page.getByTestId("picked")).toHaveText("2 Asia");
    await split.locator(".vane-chart-part").first().click();
    await expect(page.getByTestId("picked")).toHaveText("0 Europe");

    const list = chart(page, "click-list");
    await list.getByRole("button", { name: /Asia/ }).click();
    await expect(page.getByTestId("picked")).toHaveText("2 Asia");
    await list.getByRole("button", { name: /Europe/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("picked")).toHaveText("0 Europe");
    // The whole row is the button, not only its text.
    const row = list.locator(".vane-chart-list-row").nth(1);
    const r = await box(row);
    await row.click({ position: { x: r.width - 2, y: r.height - 2 } });
    await expect(page.getByTestId("picked")).toHaveText("1 Americas");
  });
});
