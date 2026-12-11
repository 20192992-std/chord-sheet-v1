import { describe, expect, it } from "vitest";
import { decodeEntities, extractChartText, extractTitle } from "../extract";

describe("decodeEntities", () => {
  it("decodes named, decimal, and hex entities", () => {
    expect(decodeEntities("G&amp;D &#9837; &#x266F; &nbsp;x")).toBe("G&D ♭ ♯  x");
  });

  it("leaves unknown entities alone", () => {
    expect(decodeEntities("&notarealentity; &amp;")).toBe("&notarealentity; &");
  });
});

describe("extractTitle", () => {
  it("prefers the title element and strips tags", () => {
    const html =
      "<html><head><title>  Song &amp; Tune | Chords </title></head><body><h1>Other</h1></body></html>";
    expect(extractTitle(html)).toBe("Song & Tune | Chords");
  });

  it("falls back to the first h1", () => {
    expect(extractTitle("<h1><span>Paper</span> Lanterns</h1>")).toBe("Paper Lanterns");
  });

  it("returns null when there is no title", () => {
    expect(extractTitle("<p>text</p>")).toBeNull();
  });
});

describe("extractChartText", () => {
  it("prefers preformatted charts and preserves leading spaces", () => {
    const html = `
      <html><body>
        <nav>Home | Songs</nav>
        <pre>
  G       D
  Amazing grace
        </pre>
        <p>Footer junk</p>
      </body></html>`;
    expect(extractChartText(html)).toBe("  G       D\n  Amazing grace");
  });

  it("strips scripts, styles, and comments but keeps paragraphs", () => {
    const html = `
      <html><head><style>body{color:red}</style></head>
      <body>
        <script>alert("no")</script>
        <!-- tracking -->
        <div>Verse one</div><div>Verse two</div>
      </body></html>`;
    expect(extractChartText(html)).toBe("Verse one\nVerse two");
  });

  it("turns br tags into line breaks and decodes entities", () => {
    const html = "<p>[G]Hello&nbsp;&amp; [C]goodbye<br>[D]Again</p>";
    expect(extractChartText(html)).toBe("[G]Hello & [C]goodbye\n[D]Again");
  });

  it("falls back to textareas when there is no usable pre block", () => {
    const html = "<textarea>[G]Song [C]text\nG    C\nWords here</textarea>";
    expect(extractChartText(html)).toBe("[G]Song [C]text\nG    C\nWords here");
  });

  it("returns empty text for pages with no readable content", () => {
    expect(extractChartText("<html><head><title>x</title></head><body><script>1</script></body></html>")).toBe("");
  });
});
