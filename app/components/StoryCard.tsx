import { formatNumber } from "@/lib/format";
import type { WrappedFacts } from "@/lib/wrapped";
import { yearPictures } from "./story-pictures";

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

// the whole year on one picture. All styles are attributes, because the saved picture does not have the styles of the page
export function StoryCard({ facts, amount }: { facts: WrappedFacts; amount: (n: number) => string }) {
  const { money, goals, food, year } = facts;
  const rows = [
    money && [amount(money.total), "spent"],
    goals.saved && [amount(goals.saved.total), "saved"],
    goals.done.length > 0 && [String(goals.done.length), `${goals.done.length === 1 ? "goal" : "goals"} finished`],
    goals.steps > 0 && [String(goals.steps), `${goals.steps === 1 ? "step" : "steps"} done`],
    goals.places.length > 0 && [String(goals.places.length), `new ${goals.places.length === 1 ? "restaurant" : "restaurants"}`],
    food && food.rice >= 1 && [formatNumber(Math.round(food.rice)), "cups of rice"],
    [String(facts.days.filter(Boolean).length), "days written down"],
  ].filter((r) => !!r);
  const step = 1010 / rows.length;
  const pictures = yearPictures(facts);
  return (
    <svg id="story-card" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" role="img" aria-label={`Your ${year}: ${rows.map((r) => r.join(" ")).join(", ")}`} className="h-full max-w-full">
      <rect width="1080" height="1920" fill="#ffd23f" />
      <g fontFamily={font} fill="#21201c">
        <text x="90" y="300" fontSize="230" fontWeight="800" letterSpacing="-12">{year}</text>
        <path d="M770 150l79 100M793 334l97-141" fill="none" stroke="#21201c" strokeWidth="50" strokeLinecap="round" />
        <circle cx="934" cy="129" r="38" fill="#1b63b5" />
        {rows.map(([value, name], i) => (
          <g key={name} transform={`translate(0 ${560 + i * step})`}>
            {i > 0 && <path d={`M90 ${-step + 42}H990`} stroke="#21201c" strokeWidth="6" strokeLinecap="round" />}
            <text x="90" y="0" fontSize="112" fontWeight="800" letterSpacing="-5">{value}</text>
            <text x="990" y="0" fontSize="48" fontWeight="600" textAnchor="end">{name}</text>
          </g>
        ))}
        {pictures.map((name, i) => <image key={name} href={`/wrapped/${name}.webp`} x={90 + i * 152} y="1555" width="136" height="136" transform={`rotate(${i % 2 ? 7 : -7} ${158 + i * 152} 1623)`} />)}
        <text x="90" y="1810" fontSize="44" fontWeight="700">Yearline Wrapped</text>
      </g>
    </svg>
  );
}

// draws the card on a canvas and downloads it as a PNG
export async function savePicture(year: number) {
  const card = document.getElementById("story-card")!.cloneNode(true) as SVGElement;
  card.setAttribute("width", "1080");
  card.setAttribute("height", "1920");
  // a picture made from a drawing cannot load files, so they go inside it
  await Promise.all([...card.querySelectorAll("image")].map(async (picture) => {
    const blob = await (await fetch(picture.getAttribute("href")!)).blob();
    picture.setAttribute("href", await new Promise<string>((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result as string); reader.onerror = fail; reader.readAsDataURL(blob); }));
  }));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(card))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [1080, 1920];
  canvas.getContext("2d")!.drawImage(image, 0, 0, 1080, 1920);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `yearline-${year}.png`;
  link.click();
}
