import { describe, expect, it } from "vitest";
import {
  detectKey,
  hasInlineChords,
  isChord,
  isChordLine,
  isMarker,
  parseAboveLine,
  parseInline,
  parseSectionLabel,
  parseSong,
  transposeChord,
  transposeKey,
  transposeNote,
} from "../chords";

describe("chord detection", () => {
  it.each([
    "G",
    "Am",
    "F#m7b5",
    "E/G#",
    "Cadd9",
    "Bb",
    "Dm7",
    "C#m7",
    "Bbmaj7",
    "AM",
    "G7sus4",
    "C6/9",
    "CMaj7",
    "G(x2)",
    "|G|",
    "AM---F-G--",
  ])("accepts %s as a chord", (token) => {
    expect(isChord(token)).toBe(true);
  });

  it.each([
    "Amazing",
    "grace",
    "hello",
    "H",
    "F--cho..",
    "Verse 1",
    "God",
    "my",
    "",
    "N.C.",
  ])("rejects %s", (token) => {
    expect(isChord(token)).toBe(false);
  });

  it("recognises harmless markers", () => {
    for (const marker of ["x2", "(x2)", "[x2]", "2x", "|", "||", "-", "--", "N.C.", "N/C."]) {
      expect(isMarker(marker)).toBe(true);
    }
    expect(isMarker("Amazing")).toBe(false);
    expect(isMarker("G")).toBe(false);
  });
});

describe("line detection", () => {
  it("treats monospace chord lines as chord lines", () => {
    expect(isChordLine("G       D       Em")).toBe(true);
    expect(isChordLine("| G | D | Em |")).toBe(true);
    expect(isChordLine("AM---F-G--")).toBe(true);
    expect(isChordLine("G(x2)   D")).toBe(true);
  });

  it("rejects lyrics, inline chords and marker-only lines", () => {
    expect(isChordLine("[G]Amazing [D]grace")).toBe(false);
    expect(isChordLine("A man walked home")).toBe(false);
    expect(isChordLine("F--cho..")).toBe(false);
    expect(isChordLine("|")).toBe(false);
    expect(isChordLine("   ")).toBe(false);
  });

  it("detects inline bracket chords", () => {
    expect(hasInlineChords("[G]Amazing [D]grace")).toBe(true);
    expect(hasInlineChords("[G D]grace")).toBe(true);
    expect(hasInlineChords("[Verse 1]")).toBe(false);
    expect(hasInlineChords("[x2] at the end")).toBe(false);
  });
});

describe("section labels", () => {
  it("reads bracketed and colon labels", () => {
    expect(parseSectionLabel("[Verse 1]")).toBe("Verse 1");
    expect(parseSectionLabel("[Chorus]")).toBe("Chorus");
    expect(parseSectionLabel("Chorus:")).toBe("Chorus");
    expect(parseSectionLabel("Verse 2:")).toBe("Verse 2");
    expect(parseSectionLabel("[Pre-Chorus]")).toBe("Pre-Chorus");
  });

  it("ignores chords and ordinary text", () => {
    expect(parseSectionLabel("[G]Amazing")).toBeNull();
    expect(parseSectionLabel("Bridge over water")).toBeNull();
    expect(parseSectionLabel("Bridge")).toBeNull();
  });
});

describe("inline parsing", () => {
  it("splits chords onto the following words", () => {
    expect(parseInline("[G]Amazing [D]grace")).toEqual([
      { chord: "G", text: "Amazing " },
      { chord: "D", text: "grace" },
    ]);
  });

  it("keeps leading text and stacks adjacent chords", () => {
    expect(parseInline("Well [C]now [G][D]listen")).toEqual([
      { chord: "", text: "Well " },
      { chord: "C", text: "now " },
      { chord: "G D", text: "listen" },
    ]);
  });

  it("leaves non-chord brackets as literal text", () => {
    expect(parseInline("[G]Play [x2]")).toEqual([{ chord: "G", text: "Play [x2]" }]);
  });

  it("keeps a trailing chord with no lyric", () => {
    expect(parseInline("[C]")).toEqual([{ chord: "C", text: "" }]);
  });
});

describe("above-line parsing", () => {
  it("places chords above the aligned words", () => {
    expect(parseAboveLine("G       D", "Amazing grace")).toEqual([
      { chord: "G", text: "Amazing " },
      { chord: "D", text: "grace" },
    ]);
  });

  it("preserves indentation on the first segment", () => {
    expect(parseAboveLine("  G", "  Amazing")).toEqual([
      { chord: "G", text: "  Amazing" },
    ]);
  });

  it("handles chord-only lines", () => {
    expect(parseAboveLine("G   D", "")).toEqual([
      { chord: "G", text: "" },
      { chord: "D", text: "" },
    ]);
  });

  it("attaches a chord inside a word to that word", () => {
    expect(parseAboveLine("   G", "Amazing grace")).toEqual([
      { chord: "G", text: "Amazing " },
      { chord: "", text: "grace" },
    ]);
  });
});

describe("transposition", () => {
  it("moves single notes", () => {
    expect(transposeNote("C", 2)).toBe("D");
    expect(transposeNote("B", 1)).toBe("C");
    expect(transposeNote("C", -1)).toBe("B");
    expect(transposeNote("G#", -1)).toBe("G");
    expect(transposeNote("F", 1, true)).toBe("Gb");
  });

  it("moves chord roots, qualities and slash basses", () => {
    expect(transposeChord("E/G#", 1)).toBe("F/A");
    expect(transposeChord("Am7", 2)).toBe("Bm7");
    expect(transposeChord("F#m7b5", 1, true)).toBe("Gm7b5");
    expect(transposeChord("C/E", 1, true)).toBe("Db/F");
  });

  it("respell roots when the sharps/flats control changes", () => {
    expect(transposeChord("Bb", 0, false)).toBe("A#");
    expect(transposeChord("Bb", 0, true)).toBe("Bb");
    expect(transposeChord("A#", 0, true)).toBe("Bb");
  });

  it("transposes dash runs and repeat markers without losing separators", () => {
    expect(transposeChord("AM---F-G--", 2)).toBe("BM---G-A--");
    expect(transposeChord("G(x2)", 2)).toBe("A(x2)");
    expect(transposeChord("| G | D |", 2)).toBe("| A | E |");
  });

  it("transposes keys and rejects non-key text", () => {
    expect(transposeKey("G", 2)).toBe("A");
    expect(transposeKey("F#m", 1)).toBe("Gm");
    expect(transposeKey("", 2)).toBeNull();
    expect(transposeKey("G major", 2)).toBeNull();
  });
});

describe("whole-song parsing", () => {
  it("mixes labels, above-line chords, blanks and inline chords", () => {
    const chart = ["[Verse 1]", "G       D", "Amazing grace", "", "[C]How [G]sweet"].join(
      "\n",
    );
    const lines = parseSong(chart);

    expect(lines.map((line) => line.kind)).toEqual(["label", "content", "empty", "content"]);
    expect(lines[0]).toEqual({ kind: "label", text: "Verse 1" });
    expect(lines[1]).toEqual({
      kind: "content",
      segments: [
        { chord: "G", text: "Amazing " },
        { chord: "D", text: "grace" },
      ],
    });
    expect(lines[3]).toEqual({
      kind: "content",
      segments: [
        { chord: "C", text: "How " },
        { chord: "G", text: "sweet" },
      ],
    });
  });

  it("does not pair a chord line with a section label", () => {
    const lines = parseSong("G D\n[Chorus]");
    expect(lines[0]).toEqual({
      kind: "content",
      segments: [
        { chord: "G", text: "" },
        { chord: "D", text: "" },
      ],
    });
    expect(lines[1]).toEqual({ kind: "label", text: "Chorus" });
  });

  it("treats junk chord tokens without throwing", () => {
    const lines = parseSong("F--cho..\nstill a lyric");
    expect(lines[0]).toEqual({
      kind: "content",
      segments: [{ chord: "", text: "F--cho.." }],
    });
  });
});

describe("key detection", () => {
  it("finds E major from a worship chart in E", () => {
    const chart = [
      "[Intro]",
      "C#m  E  F#m7  G#m7",
      "",
      "[Verse 1]",
      "E",
      "I see the King of glory",
      "C#m",
      "Coming on the clouds with fire",
      "F#m                    B",
      "The whole earth shakes",
      "",
      "[Chorus]",
      "E/G# A        B   C#m",
      "Ho - sanna",
    ].join("\n");

    expect(detectKey(chart)).toBe("E");
  });

  it("finds G major from a chart that leans on G", () => {
    const chart = [
      "Verse1",
      "  G                      G",
      "Standing in awe of Your grace",
      " C                        Cm",
      "Setting my feet in Your ways",
      "  Em                  D",
      "Entering into Your presence",
      "    C                   D",
      "To behold You face to face",
    ].join("\n");

    expect(detectKey(chart)).toBe("G");
  });

  it("prefers the minor tonic when the progression starts there", () => {
    expect(detectKey("[Verse]\nAm  F  C  G\nWords here")).toBe("Am");
  });

  it("picks the relative major when the chart resolves to it", () => {
    const chart = [
      "[Verse]",
      "D  A  Bm  G",
      "Words here",
      "",
      "[Chorus]",
      "D  A  G  D",
      "Words here",
    ].join("\n");

    expect(detectKey(chart)).toBe("D");
  });

  it("returns null when the chart has no chords", () => {
    expect(detectKey("just a lyric\nwith no chords")).toBeNull();
  });
});
