import { expect, test } from "vitest";
import { fetchPreview, parsePreview, pickBook } from "../lib/preview.ts";

test("a book page gives its cover and its full description", () => {
  const html = `<meta property="og:image" content="https://images.example.com/books/4069.jpg"/><meta property="og:description" content="Viktor Frankl&#x27;s memoir has riveted…"/>
    <script>{"description":"Another text","description({\\"stripped\\":true})":"Viktor Frankl's memoir has riveted readers.\\n\\nIt is \\"short\\"."}</script>`;
  expect(parsePreview(html, "https://books.example.com/4069")).toEqual({ image: "https://images.example.com/books/4069.jpg", description: `Viktor Frankl's memoir has riveted readers. It is "short".` });
});

test("logos are skipped, and other pictures can have a short address", () => {
  const page = (image: string) => parsePreview(`<meta content='${image}' property='og:image'><meta name="description" content="Tom &amp; Jerry">`, "https://example.com/a/b");
  expect(page("/static/site-logo.png")).toEqual({ image: "", description: "Tom & Jerry" });
  expect(page("/covers/1.jpg").image).toBe("https://example.com/covers/1.jpg");
  expect(page("javascript:alert(1)").image).toBe("");
  expect(parsePreview("<p>Nothing here</p>", "https://example.com")).toEqual({ image: "", description: "" });
});

test("addresses inside a private network are never opened", async () => {
  for (const link of ["http://localhost:3000", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest", "http://printer.local/", "not a link"]) expect(await fetchPreview(link)).toBeNull();
});

test("a book is found by its title, and books without a cover are skipped", () => {
  const books = [{ key: "a", title: "Notes and The Dream", cover_i: 1 }, { key: "b", title: "The Dream", cover_i: 2 }, { key: "c", title: "Other" }, { key: "d", title: "Сон", cover_i: 3, editions: { docs: [{ title: "A Dream", cover_i: 4 }] } }];
  expect(pickBook(books, "the dream!")?.key).toBe("b");
  expect(pickBook(books, "Other")?.key).toBe("a");
  expect(pickBook(books, "A dream")).toEqual({ key: "d", title: "A Dream", cover: 4 });
  expect(pickBook([], "Other")).toBeUndefined();
});
