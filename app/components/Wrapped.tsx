"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useRef, useState, type CSSProperties } from "react";
import { formatDate, formatNumber, peso, unitFor } from "@/lib/format";
import type { WrappedFacts } from "@/lib/wrapped";
import { Icon } from "./Icon";
import { SaveStory } from "./SaveStory";
import { StoryCard } from "./StoryCard";
import { allPictures, categoryPicture, foodPicture, goalPicture } from "./story-pictures";
import "./wrapped.css";

const dark = "#21201c";
const colors = {
  white: { background: "#ffffff", color: dark, line: dark, dot: "#2383e2" },
  dark: { background: dark, color: "#ffffff", line: "#ffffff", dot: "#4a9ae0" },
  blue: { background: "#1b63b5", color: "#ffffff", line: "#ffffff", dot: "#ffd23f" },
  yellow: { background: "#ffd23f", color: dark, line: dark, dot: "#1b63b5" },
  coral: { background: "#ff7f62", color: dark, line: dark, dot: "#ffffff" },
  green: { background: "#17593c", color: "#ffffff", line: "#a9e5bf", dot: "#ffd23f" },
  lilac: { background: "#cfbdf5", color: dark, line: dark, dot: "#1b63b5" },
};
type Color = (typeof colors)[keyof typeof colors];
export type Page = { key: string; color: Color; seconds: number; sides?: [string, string]; body: React.ReactNode };

const wait = (ms: number) => ({ "--wait": `${ms}ms` }) as CSSProperties;
const Rise = ({ at, className = "", children }: { at: number; className?: string; children: React.ReactNode }) => <div style={wait(at)} className={`story-rise ${className}`}>{children}</div>;
const longMonth = (year: number, i: number) => formatDate(`${year}-${String(i + 1).padStart(2, "0")}-01`, { month: "long" });
const day = (date: string) => formatDate(date, { month: "long", day: "numeric" });
const wholePeso = (amount: number) => peso(Math.round(amount)).replace(".00", "");
const times = (count: number) => `${formatNumber(count)} ${count === 1 ? "time" : "times"}`;

const file = (name: string) => `/wrapped/${name}.webp`;
// eslint-disable-next-line @next/next/no-img-element -- the pictures are already small, and all of them load before they are needed
const Picture = ({ name, style, className = "" }: { name: string; style?: CSSProperties; className?: string }) => <img src={file(name)} alt="" draggable={false} style={style} className={`story-picture ${className}`} />;
type Place = { name: string; x: number; y: number; size: number; turn?: number; at?: number };
const placed = ({ x, y, size, turn = 0, at = 500 }: Place) => ({ ...wait(at), "--x": `${x}%`, "--y": `${y}%`, "--size": size, "--turn": `${turn}deg` }) as CSSProperties;
// pictures in the free space between the title and the data. x, y, and size are a share of that space, and without enough space it stays empty. A wide screen has the pictures at its sides instead
const Scene = ({ pictures }: { pictures: Place[] }) => (
  <div aria-hidden className="story-scene min-h-0 flex-1 lg:invisible">{pictures.map((p) => <Picture key={p.name} name={p.name} style={placed(p)} className="absolute" />)}</div>
);
// one picture at the right side of the title
const Corner = ({ name, turn = 0, className = "top-0 w-[24cqw]" }: { name: string; turn?: number; className?: string }) => <Picture name={name} style={{ ...wait(450), "--turn": `${turn}deg` } as CSSProperties} className={`absolute right-0 ${className}`} />;
// a picture inside a drawing
const Drawn = ({ name, x, y, size, turn = 0, at = 500 }: Place) => <image href={file(name)} x={x} y={y} width={size} height={size} style={{ ...wait(at), "--turn": `${turn}deg` } as CSSProperties} className="story-picture" />;

// the time on a page that is being saved, in milliseconds. It is null on the screen, where the time goes by itself
export const Clock = createContext<number | null>(null);

// counts up to a number. A screen reader hears only the result
function CountUp({ to, format = formatNumber }: { to: number; format?: (n: number) => string }) {
  const clock = use(Clock);
  const [part, setPart] = useState(0);
  useEffect(() => {
    if (clock !== null) return;
    let frame = 0;
    const start = performance.now();
    const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1300;
    function step(now: number) {
      const next = Math.min(1, Math.max(0, now - start) / time);
      setPart(next);
      if (next < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [clock]);
  const share = 1 - (1 - (clock === null ? part : Math.min(1, clock / 1300))) ** 4;
  return <><span className="sr-only">{format(to)}</span><span aria-hidden>{format(share === 1 ? to : Math.round(to * share))}</span></>;
}

// a curve through the months, with a dot at one of them. Children get the place of the highest month, which is always 30 from the top
function MonthLine({ values, at, year, color, children }: { values: number[]; at: number; year: number; color: Color; children?: (x: number) => React.ReactNode }) {
  const top = Math.max(...values, 1);
  const x = (i: number) => (values.length === 1 ? 180 : 14 + (i * 332) / (values.length - 1));
  const y = (v: number) => 200 - (Math.max(0, v) / top) * 170;
  // each part leaves and arrives level, so the curve never goes past a value
  const path = values.map((v, i) => (i ? `C${(x(i - 1) + x(i)) / 2} ${y(values[i - 1])} ${(x(i - 1) + x(i)) / 2} ${y(v)} ${x(i)} ${y(v)}` : `M${x(0)} ${y(v)}`)).join("");
  return (
    <svg viewBox="0 0 360 232" aria-hidden className="w-full overflow-visible">
      <path d={path} pathLength={1} fill="none" stroke={color.line} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" style={{ ...wait(500), "--time": "1800ms" } as CSSProperties} className="story-draw" />
      <circle data-dot cx={x(at)} cy={y(values[at])} r="13" fill={color.dot} stroke={color.background} strokeWidth="5" style={wait(2100)} className="story-pop" />
      {children?.(x(values.indexOf(top)))}
      {values.map((_, i) => <text key={i} x={x(i)} y="230" textAnchor="middle" fontSize="13" fontWeight={i === at ? 800 : 500} fill={color.color}>{longMonth(year, i)[0]}</text>)}
    </svg>
  );
}

// a list where each name has a thick line for its share
function Lines({ items, color }: { items: { name: string; picture: string; value: number; text: React.ReactNode }[]; color: Color }) {
  const top = Math.max(...items.map((i) => i.value));
  return (
    <ul className="space-y-[3.5cqw]">
      {items.map((item, i) => (
        <li key={item.name} className="flex items-center gap-[3.5cqw]">
          <Picture name={item.picture} style={wait(350 + i * 130)} className="w-[12.5cqw] shrink-0" />
          <div className="min-w-0 flex-1">
          <Rise at={350 + i * 130} className="flex items-baseline justify-between gap-3"><span className="story-item min-w-0 truncate">{item.name}</span><span className="story-small shrink-0 tabular-nums">{item.text}</span></Rise>
          <svg viewBox="0 0 360 14" aria-hidden className="mt-[1.6cqw] block w-full"><line x1="6" y1="7" x2={6 + Math.max(0.001, item.value / top) * 348} y2="7" pathLength={1} stroke={i ? color.line : color.dot} strokeWidth="11" strokeLinecap="round" style={{ ...wait(450 + i * 130), "--time": "900ms" } as CSSProperties} className="story-draw" /></svg>
          </div>
        </li>
      ))}
    </ul>
  );
}

const Heading = ({ small, children }: { small?: string; children: React.ReactNode }) => <Rise at={150}>{small && <p className="story-text mb-[2cqw]">{small}</p>}<h2 className="story-title">{children}</h2></Rise>;

// two large pictures next to the page, only on a wide screen
const Sides = ({ pictures }: { pictures: [string, string] }) => <div aria-hidden className="absolute inset-0 hidden overflow-hidden lg:block">{pictures.map((name, i) => <Picture key={name} name={name} style={{ ...wait(500 + i * 250), "--turn": i ? "9deg" : "-9deg" } as CSSProperties} className={`absolute w-[min(17vw,16rem)] ${i ? "right-[7vw] bottom-[14%]" : "top-[16%] left-[7vw]"}`} />)}</div>;

const icons = {
  pause: "M8.5 5v14M15.5 5v14", play: "M8 5l11 7-11 7z", save: "M12 4v11M7.5 10.5L12 15l4.5-4.5M4 20h16", close: "M6 6l12 12M18 6L6 18", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11", silent: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
  shown: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z", hidden: "M4 4l16 16M9.5 6a9 9 0 0 1 2.5-.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.2 7.8A17 17 0 0 0 2.5 12S6 18.500 12 18.500a9 9 0 0 0 4-.9",
};

export function Wrapped({ facts }: { facts: WrappedFacts }) {
  const { year, money, goals, food, jobs } = facts;
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const music = useRef<HTMLAudioElement>(null);
  const pressed = useRef(0);
  const wasPaused = useRef(false);
  const [at, setAt] = useState(0);
  // the page before stays under the new one while that grows
  const [before, setBefore] = useState<number | null>(null);
  // where the new page starts to grow, the dot of the page before
  const [origin, setOrigin] = useState("50% 80%");
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [sound, setSound] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [guess, setGuess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = (n: number) => (hidden ? "₱•••" : wholePeso(n));
  const white = colors.white;
  const regular = money?.regulars[0];
  // three names to choose from, in the order of the alphabet, so the place does not give the answer away
  const choices = money?.regulars.slice(0, 3).map((r) => r.name).sort((a, b) => a.localeCompare(b)) ?? [];
  const hasQuiz = choices.length === 3 && money!.regulars[0].count > money!.regulars[1].count;
  const recorded = facts.days.filter(Boolean).length;

  // all pages, with the answer to the question or without it
  const storyOf = (guess: string | null): Page[] => ([
    {
      key: "start", color: white, seconds: 0, sides: ["burger", "shoe"], body: (
        <div className="flex h-full flex-col justify-between">
          <svg viewBox="0 0 360 330" preserveAspectRatio="xMinYMid" aria-hidden className="mt-[4cqw] min-h-0 w-full flex-1 overflow-visible">
            <g fill="none" stroke={dark} strokeWidth="50" strokeLinecap="round">
              <path d="M72 78l79 100" pathLength={1} style={{ ...wait(200), "--time": "600ms" } as CSSProperties} className="story-draw" />
              <path d="M95 262l97-141" pathLength={1} style={{ ...wait(650), "--time": "700ms" } as CSSProperties} className="story-draw" />
            </g>
            <circle data-dot cx="236" cy="57" r="38" fill={white.dot} style={wait(1300)} className="story-pop" />
            {[{ name: "badminton", x: 262, y: 86, size: 104, turn: 8 }, { name: "rice", x: 168, y: 200, size: 118, turn: -6 }, { name: "coffee", x: -8, y: 150, size: 84, turn: -10 }, { name: "purse", x: 284, y: 216, size: 84, turn: 10 }, { name: "trophy", x: 76, y: -24, size: 84, turn: 6 }].map((p, i) => <Drawn key={p.name} {...p} at={1500 + i * 130} />)}
          </svg>
          <div>
            <Rise at={900} className="mt-[6cqw]"><h1 className="story-title">Your {year}{facts.isOver ? "" : " so far"}, in one line</h1></Rise>
            <Rise at={1050}><p className="story-text mt-[3cqw]">What you spent, finished, ate, and tried.<span className="story-live"> It takes about two minutes.</span></p></Rise>
            <Rise at={1200} className="story-live mt-[6cqw] flex flex-wrap gap-2">
              <button onClick={() => { play(true); go(1); }} className="button button-primary"><Icon path={icons.sound} className="size-4" />Play with music</button>
              <button onClick={() => go(1)} className="button rounded-full">Play without music</button>
            </Rise>
          </div>
        </div>
      ),
    },
    recorded > 0 && {
      key: "days", color: colors.blue, seconds: 8, sides: ["pencil", "star"], body: <>
        <Corner name="calendar" turn={8} />
        <Heading small="It started with showing up.">You wrote something down on <CountUp to={recorded} /> of {facts.days.length} days</Heading>
        <Rise at={300}><p className="story-text mt-[3cqw]">{formatNumber(facts.records)} entries in all. Each dot is a day.</p></Rise>
        <Scene pictures={[{ name: "pencil", x: 76, y: 52, size: 62, turn: 6, at: 900 }]} />
        <svg viewBox="0 0 360 330" aria-hidden className="w-full shrink-0">
          {Array.from({ length: Math.ceil(facts.days.length / 7) }, (_, week) => (
            <g key={week} style={wait(500 + week * 28)} className="story-rise">
              {facts.days.slice(week * 7, week * 7 + 7).map((written, i) => {
                const [col, line] = [week % 27, Math.floor(week / 27) * 8 + i];
                const isLast = week * 7 + i === facts.days.length - 1;
                return <circle key={i} data-dot={isLast || undefined} cx={8 + col * 13.2} cy={14 + line * 20.500} r={isLast ? 7 : written ? 5 : 2} fill={isLast ? colors.blue.dot : "#ffffff"} fillOpacity={written || isLast ? 1 : 0.6} />;
              })}
            </g>
          ))}
        </svg>
      </>,
    },
    money && {
      key: "money", color: colors.yellow, seconds: 9, sides: ["bags", "receipt"], body: <>
        <Corner name="purse" turn={10} />
        <Heading small="Your money went out.">In {year} you spent</Heading>
        <p className="story-number mt-[3cqw]" style={{ fontSize: "16.500cqw" }}>{hidden ? "₱•••" : <CountUp to={Math.round(money.total)} format={wholePeso} />}</p>
        <Rise at={500}><p className="story-text mt-[3cqw]">{formatNumber(money.count)} expenses.{money.lessThanLastYear !== null && Math.abs(money.lessThanLastYear) >= 1 && ` That is ${amount(Math.abs(money.lessThanLastYear))} ${money.lessThanLastYear > 0 ? "less" : "more"} than in the same time of ${year - 1}.`}</p></Rise>
        <Scene pictures={[{ name: "bags", x: 24, y: 48, size: 72, turn: -6, at: 700 }, { name: "receipt", x: 55, y: 56, size: 62, turn: 8, at: 850 }, { name: "coin", x: 82, y: 40, size: 40, turn: 14, at: 1000 }]} />
        <div className="shrink-0">
          <MonthLine values={money.months} at={money.topMonth} year={year} color={colors.yellow} />
          <Rise at={2200}><p className="story-text mt-[4cqw]"><b>{longMonth(year, money.topMonth)}</b> was the highest, with {amount(money.months[money.topMonth])}.</p></Rise>
        </div>
      </>,
    },
    money && regular && hasQuiz && {
      key: "quiz", color: colors.coral, seconds: 6, sides: guess === regular.name ? ["party", "star"] : ["ball", "coin"], body: <>
        <Heading small="Take a guess.">What did you pay for most often?</Heading>
        <Scene pictures={[guess === regular.name ? { name: "party", x: 74, y: 50, size: 84, turn: 4, at: 0 } : { name: "ball", x: 74, y: 50, size: 84, turn: -6 }]} />
        <div className="shrink-0 space-y-[3cqw]">
          {choices.map((name, i) => {
            const isRight = name === regular.name;
            const count = money.regulars.find((r) => r.name === name)!.count;
            return (
              <Rise key={name} at={400 + i * 120}>
                <button onClick={() => setGuess(guess ?? name)} aria-disabled={!!guess} className={`story-item flex w-full items-center justify-between gap-3 rounded-full border-[3px] border-[#21201c] px-[6cqw] py-[4.5cqw] text-left ${guess ? (isRight ? "bg-[#21201c] text-white" : "") : "cursor-pointer hover:bg-[#ff9780]"}`}>
                  <span className="min-w-0 truncate">{name}</span>{guess && <span className="story-small shrink-0">{times(count)}</span>}
                </button>
              </Rise>
            );
          })}
        </div>
        <div aria-live="polite" className="mt-[6cqw] min-h-[27cqw]">{guess && <Rise at={100}><p className="story-text">{guess === regular.name ? "You know yourself." : `It was ${regular.name}.`} You paid for {regular.name} {times(regular.count)}, {amount(regular.total)} in all.</p></Rise>}</div>
      </>,
    },
    money && money.categories.length > 1 && {
      key: "categories", color: colors.dark, seconds: 8, sides: [categoryPicture(money.categories[0].name), categoryPicture(money.categories[1].name)], body: <>
        <Heading small="Where it all went.">{money.categories[0].name} came first</Heading>
        <Scene pictures={[{ name: categoryPicture(money.categories[0].name), x: 34, y: 50, size: 82, turn: -6 }, { name: "card", x: 74, y: 58, size: 58, turn: 12, at: 700 }]} />
        <div className="shrink-0"><Lines color={colors.dark} items={money.categories.map((c) => ({ name: c.name, picture: categoryPicture(c.name), value: c.total, text: amount(c.total) }))} /></div>
        <Rise at={1300}><p className="story-text mt-[7cqw]">That was {formatNumber(money.categories[0].count)} {money.categories[0].count === 1 ? "expense" : "expenses"}, and {Math.round((money.categories[0].total / money.total) * 100)}% of everything you spent.</p></Rise>
      </>,
    },
    money && {
      key: "day", color: colors.lilac, seconds: 8, sides: [categoryPicture(money.biggestDay.category), "receipt"], body: <>
        <Heading small="Your biggest day was">{day(money.biggestDay.date)}</Heading>
        <Rise at={350}><p className="story-text mt-[4cqw]">{amount(money.biggestDay.total)} in {money.biggestDay.count} {money.biggestDay.count === 1 ? "expense" : "expenses"}. The largest one was {money.biggestDay.top}.</p></Rise>
        <Scene pictures={[{ name: categoryPicture(money.biggestDay.category), x: 74, y: 50, size: 66, turn: 8 }]} />
        {money.daysWithout > 0 && <div className="relative shrink-0">
          {money.daysWithout < 100 && <><Corner name="purse" turn={-8} className="top-[17cqw] w-[24cqw]" /><Corner name="sleep" className="top-[4cqw] w-[15cqw]" /></>}
          <Rise at={1100}><p className="story-text">And then there were</p></Rise>
          <p className="story-number mt-[2cqw]" style={{ fontSize: "40cqw" }}><CountUp to={money.daysWithout} /></p>
          <Rise at={1300}><p className="story-title mt-[3cqw]">{money.daysWithout === 1 ? "day" : "days"} without a single expense</p></Rise>
        </div>}
      </>,
    },
    goals.done.length > 0 && {
      key: "goals", color: colors.green, seconds: 9, sides: ["trophy", "party"], body: <>
        <Heading small="Now the part to be proud of.">You finished {goals.done.length} {goals.done.length === 1 ? "goal" : "goals"}</Heading>
        <Scene pictures={[{ name: "trophy", x: 36, y: 50, size: 92, turn: -4, at: 1500 }, { name: "party", x: 76, y: 60, size: 62, turn: 8, at: 1750 }]} />
        <ol className="relative shrink-0 space-y-[8cqw] pl-[14cqw]">
          <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden className="absolute top-[4cqw] left-[3.2cqw] h-[calc(100%-4cqw)] w-[2.4cqw]"><line x1="5" y1="0" x2="5" y2="100" pathLength={1} stroke={colors.green.line} strokeWidth="10" style={{ ...wait(400), "--time": "1500ms" } as CSSProperties} className="story-draw" /></svg>
          {goals.done.slice(0, 5).map((goal, i) => (
            <li key={goal.title} className="relative">
              <svg viewBox="0 0 24 24" aria-hidden style={wait(600 + i * 300)} className="story-pop absolute top-0 -left-[14cqw] size-[8.8cqw]"><circle cx="12" cy="12" r="12" fill={colors.green.dot} /><path d="M7 12.500l3.500 3.500 7-8" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <Rise at={650 + i * 300}><p className="story-item line-clamp-3">{goal.title}</p>{goal.date && <p className="story-small mt-1">{day(goal.date)}</p>}</Rise>
            </li>
          ))}
        </ol>
        {goals.steps > 0 && <Rise at={1700}><p className="story-text mt-[9cqw]">You ticked off {goals.steps} {goals.steps === 1 ? "step" : "steps"} this year, also for goals that go on.</p></Rise>}
      </>,
    },
    goals.totals.length > 0 && {
      key: "totals", color: white, seconds: 8, sides: [goalPicture(goals.totals[0]), goalPicture(goals.totals[1] ?? { title: "", unit: "" })], body: <>
        <Heading small="You kept coming back.">And you did all this</Heading>
        <ul className="mt-auto space-y-[min(4cqw,1.6cqh)]">
          {goals.totals.map(({ title, unit, total }, i) => <li key={title} className="flex items-center gap-[2cqw]"><Picture name={goalPicture({ title, unit })} style={wait(350 + i * 170)} className="w-[min(16cqw,9cqh)] shrink-0" /><Rise at={350 + i * 170} className="flex min-w-0 flex-1 items-baseline gap-[3cqw]"><span style={{ fontSize: "min(20cqw, 8.5cqh)", color: i ? undefined : "#1b63b5" }} className="story-number min-w-[25cqw] text-right">{formatNumber(total)}</span><span className="min-w-0"><span className="story-item block">{unitFor(total, unit)}</span><span className="story-small block truncate">{title}</span></span></Rise></li>)}
        </ul>
      </>,
    },
    goals.saved && {
      key: "saved", color: colors.green, seconds: 8, sides: ["pig", "coin"], body: <>
        <Heading small="Money stayed, too.">You put away</Heading>
        <p className="story-number mt-[3cqw]" style={{ fontSize: "16.500cqw" }}>{hidden ? "₱•••" : <CountUp to={Math.round(goals.saved.total)} format={wholePeso} />}</p>
        <Rise at={500}><p className="story-text mt-[3cqw]">This is how your savings grew over the year.</p></Rise>
        <div className="mt-auto"><MonthLine values={goals.saved.months} at={goals.saved.months.length - 1} year={year} color={colors.green}>
          {(x) => { const left = Math.min(Math.max(x - 52, 0), 225); return <><Drawn name="pig" x={left} y={-71} size={104} at={2200} /><Drawn name="coin" x={left + 48} y={-114} size={40} turn={12} at={2700} /></>; }}
        </MonthLine></div>
      </>,
    },
    goals.places.length > 0 && {
      key: "places", color: colors.coral, seconds: 8, sides: ["burger", "plate"], body: <>
        <Heading small="Something new to eat.">{goals.places.length} new {goals.places.length === 1 ? "restaurant" : "restaurants"}</Heading>
        <div aria-hidden className="absolute right-0 bottom-0 flex w-[25cqw] flex-col gap-[3cqw]">{["noodles", "pizza", "sushi", "coffee"].map((name, i) => <Picture key={name} name={name} style={{ ...wait(500 + i * 180), "--turn": `${i % 2 ? 9 : -7}deg` } as CSSProperties} className="w-full" />)}</div>
        <ol className="mt-auto max-w-[60cqw] space-y-[1.8cqw]">
          {goals.places.slice(0, 12).map((name, i) => <li key={name + i}><Rise at={350 + i * 90}><span className="story-title block truncate" style={{ fontSize: "7.4cqw", lineHeight: 1.12 }}>{name}</span></Rise></li>)}
        </ol>
        {goals.places.length > 12 && <p className="story-text mt-[4cqw]">and {goals.places.length - 12} more</p>}
      </>,
    },
    food && food.rice >= 1 && {
      key: "rice", color: colors.dark, seconds: 9, sides: ["chopsticks", "rice"], body: <>
        <Heading small={`${formatNumber(food.count)} dishes and drinks on ${food.days} days.`}>You ate <CountUp to={Math.round(food.rice)} /> cups of rice</Heading>
        <Rise at={400}><p className="story-text mt-[3cqw]">About {formatNumber(Math.round((food.rice / food.days) * 10) / 10)} on each day you logged. Here they are, one grain for each cup.</p></Rise>
        <Scene pictures={[{ name: "rice", x: 40, y: 50, size: 94, turn: -4 }, { name: "chopsticks", x: 74, y: 48, size: 66, turn: 4, at: 750 }]} />
        <Grains count={Math.min(1200, Math.round(food.rice))} />
      </>,
    },
    food && food.proteins.length > 1 && {
      key: "protein", color: colors.yellow, seconds: 8, sides: [foodPicture(food.proteins[0].name), foodPicture(food.proteins[1].name)], body: <>
        <Heading small="On your plate, one thing won.">{food.proteins[0].name} was your number one</Heading>
        <Scene pictures={[{ name: "plate", x: 50, y: 50, size: 100 }, { name: foodPicture(food.proteins[0].name), x: 50, y: 50, size: 46, turn: -8, at: 900 }]} />
        <div className="shrink-0"><Lines color={colors.yellow} items={food.proteins.map((p) => ({ name: p.name, picture: foodPicture(p.name), value: p.count, text: times(p.count) }))} /></div>
        {food.drinks.length > 1 && <Rise at={1300}><p className="story-text mt-[7cqw]">To drink: {food.drinks.slice(0, 2).map((d) => `${d.name.toLowerCase()} ${times(d.count)}`).join(" and ")}.</p></Rise>}
      </>,
    },
    food && food.habits.length > 1 && {
      key: "habits", color: colors.lilac, seconds: 8, sides: ["vegetables", "soda"], body: <>
        <Heading small="Your food habits.">Out of {food.days} days, you had</Heading>
        <ul className="mt-auto grid grid-cols-2 gap-x-[4cqw] gap-y-[5cqw]">
          {food.habits.map((habit, i) => {
            const share = habit.days / food.days;
            return (
              <li key={habit.name}><Rise at={350 + i * 150}>
                <svg viewBox="0 0 100 100" aria-hidden className="w-[34cqw]">
                  <circle cx="50" cy="50" r="42" fill="none" stroke={dark} strokeOpacity="0.18" strokeWidth="12" />
                  <path d={arc(share)} fill="none" pathLength={1} stroke={i < 2 ? "#1b63b5" : dark} strokeWidth="12" strokeLinecap="round" style={wait(500 + i * 150)} className="story-draw" />
                  <Drawn name={foodPicture(habit.name)} x={25} y={25} size={50} at={700 + i * 150} />
                </svg>
                <p className="story-item mt-[2cqw]" style={{ fontSize: "max(1rem, 4.8cqw)" }}>{habit.name === "Sugary drink" ? "Sugary drinks" : habit.name}</p>
                <p className="story-small">{habit.days} {habit.days === 1 ? "day" : "days"}</p>
              </Rise></li>
            );
          })}
        </ul>
      </>,
    },
    jobs.length > 0 && {
      key: "jobs", color: colors.blue, seconds: 8, sides: ["laptop", "airplane"], body: <>
        <Heading small="Your work kept moving.">{jobs.length} {jobs.length === 1 ? "job" : "jobs"} in one year</Heading>
        <Scene pictures={[{ name: "laptop", x: 30, y: 55, size: 84, turn: -5 }, { name: "briefcase", x: 62, y: 62, size: 60, turn: 7, at: 700 }, { name: "airplane", x: 86, y: 30, size: 48, turn: 4, at: 900 }]} />
        <ul className="shrink-0 space-y-[7cqw]">
          {jobs.slice(-6).map((job, i) => {
            const place = (date: string) => 6 + Math.min(1, Math.max(0, (Date.parse(date) - Date.parse(`${year}-01-01`)) / (365 * 86_400_000))) * 348;
            const goesOn = !job.endDate || job.endDate > `${year}-12-31`;
            const [from, to] = [place(job.startDate), goesOn ? 354 : place(job.endDate!)];
            return (
              <li key={job.title + job.startDate}>
                <Rise at={350 + i * 200}><p className="story-item">{job.title}</p><p className="story-small mt-0.5">{job.startDate < `${year}-01-01` ? (goesOn ? "All year, and it goes on" : `Until ${day(job.endDate!)}`) : `From ${day(job.startDate)}${goesOn ? ", and it goes on" : ` to ${day(job.endDate!)}`}`}</p></Rise>
                <svg viewBox="0 0 360 14" aria-hidden className="mt-[2cqw] block w-full overflow-visible"><path d="M6 7H354" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="3" strokeLinecap="round" /><line x1={from} y1="7" x2={Math.max(from + 0.1, to)} y2="7" pathLength={1} stroke="#ffffff" strokeWidth="11" strokeLinecap="round" style={{ ...wait(500 + i * 200), "--time": "900ms" } as CSSProperties} className="story-draw" />{goesOn && <circle data-dot cx="354" cy="7" r="9" fill={colors.blue.dot} style={wait(1300 + i * 200)} className="story-pop" />}</svg>
              </li>
            );
          })}
        </ul>
        <div aria-hidden className="story-small mt-[5cqw] flex justify-between"><span>January</span><span>December</span></div>
      </>,
    },
    {
      key: "end", color: white, seconds: 0, sides: ["party", "trophy"], body: (
        <div className="flex h-full flex-col">
          <h2 className="sr-only">Your {year} on one page</h2>
          <Rise at={200} className="flex min-h-0 flex-1 justify-center"><StoryCard facts={facts} amount={amount} /></Rise>
          <Rise at={600} className="story-live mt-[4cqw] flex flex-wrap justify-center gap-2">
            <button onClick={save} className="button button-primary"><Icon path={icons.save} className="size-4" />Save</button>
            <button onClick={() => { setGuess(null); go(0); }} className="button rounded-full">Play again</button>
          </Rise>
        </div>
      ),
    },
  ] as (Page | false | null | undefined)[]).filter((p) => !!p);
  const story = storyOf(guess);
  const page = story[at];
  // the question waits for an answer
  const waits = page.key === "quiz" && !guess;
  const stopped = paused || held || waits;

  function go(to: number) {
    if (to < 0 || to >= story.length || to === at) return;
    const dot = dialog.current?.querySelector("[data-dot]")?.getBoundingClientRect();
    setOrigin(dot ? `${dot.x + dot.width / 2}px ${dot.y + dot.height / 2}px` : "50% 80%");
    setBefore(at);
    setAt(to);
    setPaused(false);
  }
  function play(on: boolean) {
    setSound(on);
    // a browser can refuse to play, and the story works without music
    if (on) music.current?.play().catch(() => setSound(false));
    else music.current?.pause();
  }
  function pause(on: boolean) {
    setPaused(on);
    if (on) music.current?.pause();
    else if (sound) music.current?.play().catch(() => setSound(false));
  }

  function save() {
    wasPaused.current = paused;
    pause(true);
    setSaving(true);
  }

  useEffect(() => { dialog.current?.showModal(); }, []);
  // all pictures are small, so they load at the start and no page has to wait
  useEffect(() => { for (const name of allPictures) new Image().src = file(name); }, []);
  // nothing goes on while another tab or app is open
  useEffect(() => {
    const song = music.current;
    function leave() {
      if (!document.hidden) return;
      setPaused(true);
      song?.pause();
    }
    document.addEventListener("visibilitychange", leave);
    return () => { document.removeEventListener("visibilitychange", leave); song?.pause(); };
  }, []);

  // on the window, because the button with the focus goes away with its page
  useEffect(() => {
    function press(event: KeyboardEvent) {
      if (saving) return;
      if (event.key === "ArrowRight") go(at + 1);
      else if (event.key === "ArrowLeft") go(at - 1);
      else if (event.key === " " && !(event.target as HTMLElement).closest("button")) pause(!paused);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });

  // a short tap goes on, or back on the left side, and holding stops the story
  function release(event: React.PointerEvent) {
    if (!held) return;
    setHeld(false);
    if (event.timeStamp - pressed.current > 300 || at === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    go(event.clientX < box.left + box.width * 0.3 ? at - 1 : at + 1);
  }

  const button = (label: string, path: string, onClick: () => void, className = "") => <button onClick={onClick} aria-label={label} title={label} className={`flex size-11 cursor-pointer items-center justify-center rounded-full [--icon:currentColor] hover:bg-black/10 focus-visible:outline-current ${className}`}><Icon path={path} className="size-5.5" /></button>;

  return (
    <dialog ref={dialog} aria-label={`${year} Wrapped`} data-paused={stopped} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); router.push(`/${year}`); }} className="story bg-white p-0">
      <audio ref={music} src="/wrapped.m4a" loop preload="none" />
      {/* taps count on the whole window, also while a new page is still growing */}
      <div onPointerDown={(e) => { if (e.button || (e.target as HTMLElement).closest("button")) return; pressed.current = e.timeStamp; setHeld(true); }} onPointerUp={release} onPointerCancel={() => setHeld(false)} onPointerLeave={() => setHeld(false)} className="absolute inset-0 touch-manipulation select-none">
        {before !== null && <div key={`${before}-before`} aria-hidden style={{ background: story[before].color.background }} className="absolute inset-0" />}
        <div key={at} style={{ background: page.color.background, color: page.color.color, "--origin": origin } as CSSProperties} className={`absolute inset-0 flex justify-center ${before === null ? "" : "story-reveal"}`}>
          {page.sides && <Sides pictures={page.sides} />}
          <div className="story-page relative h-full">
            <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto px-[7cqw] pt-[max(5.5rem,20cqw)] pb-[max(1.5rem,8cqw)]"><div className="relative flex min-h-full flex-1 flex-col">{page.body}</div></div>
          </div>
        </div>
      </div>

      <div style={{ color: page.color.color }} className="pointer-events-none absolute inset-0 flex justify-center">
        <div className="story-page relative h-full">
          <div className="absolute inset-x-[4cqw] top-3">
            <div role="img" aria-label={`Page ${at + 1} of ${story.length}`} className="flex gap-1">
              {story.map((p, i) => <span key={p.key} className="relative h-1 flex-1 overflow-hidden rounded-full"><span className="absolute inset-0 bg-current opacity-30" />{i < at || (i === at && !page.seconds) ? <span className="absolute inset-0 bg-current" /> : i === at && <span key={at} style={{ "--time": `${page.seconds}s` } as CSSProperties} onAnimationEnd={() => go(at + 1)} className="story-progress absolute inset-0 bg-current" />}</span>)}
            </div>
            <div className="pointer-events-auto mt-1 -mr-2 flex items-center">
              <p className="story-small mr-auto truncate font-semibold">{year} Wrapped</p>
              {page.seconds > 0 && button(paused ? "Go on" : "Pause", paused ? icons.play : icons.pause, () => pause(!paused))}
              {button(sound ? "Turn music off" : "Turn music on", sound ? icons.sound : icons.silent, () => play(!sound))}
              {(money || goals.saved) && button(hidden ? "Show amounts" : "Hide amounts", hidden ? icons.hidden : icons.shown, () => setHidden(!hidden))}
              {page.key !== "start" && page.key !== "end" && button("Save", icons.save, save)}
              {button("Close", icons.close, () => router.push(`/${year}`))}
            </div>
          </div>
        </div>
      </div>
      {/* a phone goes back and on with a tap, so there these two are only for the keyboard and a screen reader */}
      <div style={{ color: page.color.color }}>
        {at > 0 && button("Previous page", icons.back, () => go(at - 1), "absolute top-1/2 left-4 max-md:sr-only")}
        {at > 0 && at < story.length - 1 && button("Next page", icons.next, () => go(at + 1), "absolute top-1/2 right-4 max-md:sr-only")}
      </div>
      {saving && <SaveStory year={year} at={at} storyOf={storyOf} guess={guess} right={hasQuiz ? regular!.name : null} hidden={hidden} canHide={!!money || !!goals.saved} onHide={setHidden} onClose={() => { setSaving(false); pause(wasPaused.current); }} />}
    </dialog>
  );
}

// a part of a circle that starts at the top
function arc(share: number) {
  const angle = Math.min(0.9999, share) * 2 * Math.PI;
  return `M50 8A42 42 0 ${share > 0.5 ? 1 : 0} 1 ${50 + 42 * Math.sin(angle)} ${50 - 42 * Math.cos(angle)}`;
}

// one short line for each cup of rice, turned a little so they look poured out
function Grains({ count }: { count: number }) {
  const columns = Math.max(12, Math.ceil(Math.sqrt(count * 1.35)));
  const size = 360 / columns;
  const rows = Math.ceil(count / columns);
  return (
    <svg viewBox={`0 0 360 ${rows * size}`} aria-hidden className="max-h-[92cqw] w-full shrink-0">
      {Array.from({ length: rows }, (_, row) => (
        <g key={row} style={wait(500 + (rows - row) * 40)} className="story-rise">
          {Array.from({ length: Math.min(columns, count - row * columns) }, (_, i) => {
            // looks random, but is the same on the server and in the browser
            const random = (seed: number) => { const n = Math.sin(row * 127.1 + i * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
            const [x, y] = [i + 0.5 + (random(1) - 0.5) * 0.45, row + 0.5 + (random(2) - 0.5) * 0.45].map((n) => Math.round(n * size * 10) / 10);
            return <path key={i} d={`M${-size * 0.26} 0H${size * 0.26}`} transform={`translate(${x} ${y}) rotate(${Math.round(random(3) * 180)})`} stroke="#ffffff" strokeWidth={size * 0.3} strokeLinecap="round" />;
          })}
        </g>
      ))}
    </svg>
  );
}
