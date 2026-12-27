// reads the picture and description that a page offers for link previews, such as the cover of a book on Goodreads

export type Preview = { image: string; description: string };

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text: string) => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, number, name) => (hex || number ? String.fromCodePoint(hex ? parseInt(hex, 16) : Number(number)) : (entities[name] ?? all)));
const shorten = (text: string) => (text.length > 1500 ? `${text.slice(0, 1500).replace(/\s\S*$/, "")}…` : text);
const plain = (text: string) => decode(text.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

export function parsePreview(html: string, url: string): Preview {
  const meta: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const name = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1].toLowerCase();
    const content = tag.match(/content="([^"]*)"|content='([^']*)'/i);
    if (name && content) meta[name] ??= decode(content[1] ?? content[2]);
  }

  // the picture of some sites is only their logo
  let image = meta["og:image"] ?? "";
  if (image && URL.canParse(image, url)) image = new URL(image, url).href;
  if (!image.startsWith("https://") || /logo/i.test(image)) image = "";

  let description = plain(meta["og:description"] ?? meta.description ?? "");
  // Goodreads cuts the description short with "…", but has the full text in the data of the page
  if (/(…|\.\.\.)$/.test(description)) {
    const start = description.replace(/(…|\.\.\.)$/, "").trim();
    for (const [, json] of html.matchAll(/"description(?:[^"\\]|\\.)*":("(?:[^"\\]|\\.)*")/g)) {
      const full = plain(JSON.parse(json));
      if (full.startsWith(start) && full.length > description.length) description = full;
    }
  }
  return { image, description: shorten(description) };
}

const headers = { "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)" };

// the picture and description of a link, and for a book, Open Library fills in what the site does not give
export async function findPreview(link: string, bookTitle: string | null): Promise<Preview> {
  // the browser tests must not depend on other sites
  if (process.env.FAKE_PREVIEWS) return { image: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='56' height='84'/>", description: "A made-up description. ".repeat(20).trim() };
  const page = await fetchPreview(link);
  const book = bookTitle && !(page?.image && page.description) ? await fetchBook(bookTitle) : null;
  return { image: page?.image || book?.image || "", description: page?.description || book?.description || "" };
}

// returns null when the site does not answer or does not allow it
export async function fetchPreview(link: string): Promise<Preview | null> {
  try {
    // only public sites, never this server or its network
    const { hostname } = new URL(link);
    if (!/\.[a-z][a-z\d-]*$/i.test(hostname) || /\.(local|internal|localhost)$/i.test(hostname)) return null;
    const response = await fetch(link, { headers, signal: AbortSignal.timeout(5000) });
    // Goodreads answers 202 with a check for robots instead of the page
    if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) return null;
    return parsePreview(await response.text(), response.url);
  } catch {
    return null;
  }
}

type Edition = { title: string; cover_i?: number };
type Book = Edition & { key: string; editions?: { docs: Edition[] } };

// uses the English edition of each book, then the same title is the best match, or else the first result
export function pickBook(books: Book[], title: string) {
  const simple = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const withCover = books.map((b) => ({ key: b.key, title: b.editions?.docs[0]?.title ?? b.title, cover: b.editions?.docs[0]?.cover_i ?? b.cover_i })).filter((b) => b.cover);
  return withCover.find((b) => simple(b.title) === simple(title)) ?? withCover[0];
}

// Open Library is a free book site with a service for apps, and it only gets the title
async function fetchBook(title: string): Promise<Preview | null> {
  try {
    const getJson = async (path: string) => (await fetch(`https://openlibrary.org${path}`, { headers, signal: AbortSignal.timeout(5000) })).json();
    const book = pickBook((await getJson(`/search.json?${new URLSearchParams({ q: title, lang: "en", fields: "key,title,cover_i,editions,editions.title,editions.cover_i", limit: "5" })}`)).docs, title);
    if (!book) return null;
    const { description } = await getJson(`${book.key}.json`).catch(() => ({}));
    // some descriptions end with a line and a list of sources
    const text = String(description?.value ?? description ?? "").split(/-{5,}|\(\[source/i)[0];
    return { image: `https://covers.openlibrary.org/b/id/${book.cover}-M.jpg`, description: shorten(plain(text)) };
  } catch {
    return null;
  }
}
