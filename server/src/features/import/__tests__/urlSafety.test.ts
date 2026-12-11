import { describe, expect, it } from "vitest";
import { assertImportableUrl, isBlockedIp } from "../urlSafety";

describe("isBlockedIp", () => {
  it.each([
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.20.5.4",
    "192.0.2.10",
    "192.168.1.20",
    "198.18.0.1",
    "198.51.100.7",
    "203.0.113.9",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "fe80::1",
    "fd00::1234",
    "ff02::1",
    "2001:db8::1",
    "100::1",
  ])("blocks %s", (address) => {
    expect(isBlockedIp(address)).toBe(true);
  });

  it.each([
    "8.8.8.8",
    "93.184.216.34",
    "172.32.0.1",
    "2606:4700:4700::1111",
    "2001:4860:4860::8888",
  ])("allows public address %s", (address) => {
    expect(isBlockedIp(address)).toBe(false);
  });
});

describe("assertImportableUrl", () => {
  it("accepts ordinary public http and https URLs", () => {
    expect(assertImportableUrl("https://example.com/chords/42").href).toBe(
      "https://example.com/chords/42",
    );
    expect(assertImportableUrl("http://example.com").protocol).toBe("http:");
  });

  it.each([
    "file:///etc/passwd",
    "ftp://example.com/song.txt",
    "javascript:alert(1)",
    "https://user:secret@example.com/song",
    "http://localhost/song",
    "http://song.localhost/",
    "http://printer.local/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://192.168.0.10/",
    "http://169.254.169.254/latest/meta-data/",
    "http://example.com:8080/song",
    "",
  ])("rejects %j", (url) => {
    expect(() => assertImportableUrl(url)).toThrow();
  });

  it("rejects very long URLs", () => {
    const long = `https://example.com/${"a".repeat(2100)}`;
    expect(() => assertImportableUrl(long)).toThrow();
  });
});
