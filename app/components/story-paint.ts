// draws what a page of the story shows onto a canvas, at one moment of its animations. A browser cannot save a part of a page by itself, and this way works the same on a phone.
// It knows only what the story uses: text, round boxes, pictures, and simple drawings

type Look = { fill: string; stroke: string; width: number; cap: CanvasLineCap; join: CanvasLineJoin; fillOpacity: number; strokeOpacity: number; size: number; weight: string; anchor: string; family: string; zoom: number };
type Edge = { right: number; dots: boolean };

// pictures that are already loaded, by their address
const pictures = new Map<string, Promise<HTMLImageElement>>();
const ready = new Map<string, HTMLImageElement>();
export const loadPictures = (addresses: string[]) => Promise.all(addresses.map((address) => {
  if (!pictures.has(address)) {
    const image = new Image();
    image.src = address;
    pictures.set(address, image.decode().then(() => { ready.set(address, image); return image; }, (problem) => { pictures.delete(address); throw problem; }));
  }
  return pictures.get(address);
}));

// what an animation does to an element now: how visible it is, and how it moves, grows, and turns
function motion(element: Element) {
  const style = getComputedStyle(element);
  const matrix = new DOMMatrix(style.transform === "none" ? "" : style.transform);
  return { style, alpha: Number(style.opacity), matrix, turn: ((parseFloat(style.rotate) || 0) * Math.PI) / 180 };
}

// each letter goes to the place where the browser shows it, so the spaces and lines are the same
function paintText(ctx: CanvasRenderingContext2D, node: Text, style: CSSStyleDeclaration, edge: Edge | null) {
  const text = node.data;
  if (!text.trim()) return;
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.fillStyle = style.color;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText("x");
  const spacing = parseFloat(style.letterSpacing) || 0;
  const dots = edge?.dots ? ctx.measureText("…").width : 0;
  const range = document.createRange();
  let index = 0;
  for (const letter of text) {
    range.setStart(node, index);
    range.setEnd(node, (index += letter.length));
    if (!letter.trim()) continue;
    const box = range.getBoundingClientRect();
    const y = box.top + (box.height - ascent - descent) / 2 + ascent;
    // a name that is too long ends with three dots. In Safari, the letters after them have no width
    if (edge && (box.right > edge.right - dots + 0.5 || (edge.dots && box.width < 0.5))) { if (edge.dots) ctx.fillText("…", box.left, y); return; }
    ctx.fillText(letter, box.left + (box.width - spacing - ctx.measureText(letter).width) / 2, y);
  }
}

function paintShape(ctx: CanvasRenderingContext2D, element: SVGGraphicsElement, from: Look) {
  const get = (name: string) => element.getAttribute(name);
  const number = (name: string) => Number(get(name) ?? 0);
  const look: Look = { fill: get("fill") ?? from.fill, stroke: get("stroke") ?? from.stroke, width: Number(get("stroke-width") ?? from.width), cap: (get("stroke-linecap") as CanvasLineCap) ?? from.cap, join: (get("stroke-linejoin") as CanvasLineJoin) ?? from.join, fillOpacity: Number(get("fill-opacity") ?? from.fillOpacity), strokeOpacity: Number(get("stroke-opacity") ?? from.strokeOpacity), size: Number(get("font-size") ?? from.size), weight: get("font-weight") ?? from.weight, anchor: get("text-anchor") ?? from.anchor, family: get("font-family") ?? from.family, zoom: from.zoom };
  ctx.save();
  const own = element.transform.baseVal.consolidate()?.matrix;
  if (own) ctx.transform(own.a, own.b, own.c, own.d, own.e, own.f);
  let drawn = 1;
  if (element.getAttribute("class")?.includes("story-")) {
    const { style, alpha, matrix, turn } = motion(element);
    ctx.globalAlpha *= alpha;
    const box = element.getBBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
    ctx.translate(-x, -y);
    if (element.classList.contains("story-draw")) drawn = 1 - (parseFloat(style.strokeDashoffset) || 0);
  }
  const alpha = ctx.globalAlpha;
  const tag = element.tagName;
  if (!alpha || tag === "title") { ctx.restore(); return; }
  if (tag === "g") for (const child of element.children) paintShape(ctx, child as SVGGraphicsElement, look);
  else if (tag === "image") { const image = ready.get(get("href")!); if (image) ctx.drawImage(image, number("x"), number("y"), number("width"), number("height")); }
  else if (tag === "text") {
    // in the size of the screen, because this font has other letters for small sizes
    ctx.font = `${look.weight} ${look.size * look.zoom}px ${look.family}`;
    ctx.scale(1 / look.zoom, 1 / look.zoom);
    ctx.fillStyle = look.fill;
    const letters = element as SVGTextElement;
    [...letters.textContent].forEach((letter, i) => { if (letter.trim()) { const place = letters.getStartPositionOfChar(i); ctx.fillText(letter, place.x * look.zoom, place.y * look.zoom); } });
  } else {
    const path = new Path2D(tag === "path" ? get("d")! : undefined);
    if (tag === "circle") path.arc(number("cx"), number("cy"), number("r"), 0, 2 * Math.PI);
    if (tag === "line") { path.moveTo(number("x1"), number("y1")); path.lineTo(number("x2"), number("y2")); }
    if (tag === "rect") path.rect(number("x"), number("y"), number("width"), number("height"));
    if (look.fill !== "none" && tag !== "line") { ctx.globalAlpha = alpha * look.fillOpacity; ctx.fillStyle = look.fill; ctx.fill(path); }
    if (look.stroke !== "none") {
      ctx.globalAlpha = alpha * look.strokeOpacity;
      Object.assign(ctx, { strokeStyle: look.stroke, lineWidth: look.width, lineCap: look.cap, lineJoin: look.join });
      if (drawn < 1) { const length = (element as SVGGeometryElement).getTotalLength(); ctx.setLineDash([length * drawn, length * 2]); }
      if (drawn > 0) ctx.stroke(path);
    }
  }
  ctx.restore();
}

function paintDrawing(ctx: CanvasRenderingContext2D, svg: SVGSVGElement, style: CSSStyleDeclaration) {
  const box = svg.getBoundingClientRect();
  const view = svg.viewBox.baseVal;
  const fit = svg.getAttribute("preserveAspectRatio") ?? "";
  let [x, y] = [box.width / view.width, box.height / view.height];
  if (fit !== "none") x = y = Math.min(x, y);
  ctx.translate(box.left + (fit.startsWith("xMin") ? 0 : (box.width - view.width * x) / 2), box.top + (box.height - view.height * y) / 2);
  ctx.scale(x, y);
  ctx.translate(-view.x, -view.y);
  const look: Look = { fill: "#000000", stroke: "none", width: 1, cap: "butt", join: "miter", fillOpacity: 1, strokeOpacity: 1, size: 16, weight: "400", anchor: "start", family: style.fontFamily, zoom: x };
  for (const child of svg.children) paintShape(ctx, child as SVGGraphicsElement, look);
}

function paintElement(ctx: CanvasRenderingContext2D, element: Element, edge: Edge | null) {
  if (element.classList.contains("sr-only")) return;
  const { style, alpha, matrix, turn } = motion(element);
  if (style.display === "none" || style.visibility === "hidden" || !alpha) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const box = element.getBoundingClientRect();
  if (element instanceof SVGSVGElement) paintDrawing(ctx, element, style);
  else if (element instanceof HTMLImageElement) {
    const image = ready.get(element.getAttribute("src")!);
    const [width, height] = [element.offsetWidth * matrix.a, element.offsetHeight * matrix.d];
    ctx.translate(box.left + box.width / 2, box.top + box.height / 2);
    ctx.rotate(turn);
    if (image) ctx.drawImage(image, -width / 2, -height / 2, width, height);
  } else {
    const border = parseFloat(style.borderTopWidth) || 0;
    const isFilled = !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor);
    if (border || isFilled) {
      ctx.beginPath();
      const [w, h] = [box.width - border, box.height - border];
      ctx.roundRect(box.left + border / 2, box.top + border / 2, w, h, Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2));
      if (isFilled) { ctx.fillStyle = style.backgroundColor; ctx.fill(); }
      if (border) { ctx.strokeStyle = style.borderTopColor; ctx.lineWidth = border; ctx.stroke(); }
    }
    const inner = style.textOverflow === "ellipsis" ? { right: box.right, dots: element.scrollWidth > element.clientWidth } : edge;
    for (const child of element.childNodes) {
      if (child instanceof Text) paintText(ctx, child, style, inner);
      else if (child instanceof Element) paintElement(ctx, child, inner);
    }
  }
  ctx.restore();
}

// fills the canvas with the page. scale is how many dots of the canvas there are for one of the screen
export function paint(ctx: CanvasRenderingContext2D, page: HTMLElement, scale: number) {
  const box = page.getBoundingClientRect();
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-box.left, -box.top);
  paintElement(ctx, page, null);
  ctx.restore();
}
