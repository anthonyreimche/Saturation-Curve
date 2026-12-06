// The README's account of the panel must match what the panel does.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const README = join(dirname(fileURLToPath(import.meta.url)), "..", "README.md");

function bullet(label: string): string {
  const text = readFileSync(README, "utf8").replace(/\r\n/g, "\n");
  const start = text.indexOf(`- **${label}**`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = text.indexOf("\n- ", start + 1);
  return text.slice(start, end < 0 ? undefined : end).replace(/\s+/g, " ");
}

describe("README", () => {
  it("says the Picker marks the picked colour on the Select by axis, and not in a mask", () => {
    const picker = bullet("Picker");
    expect(picker).toMatch(/line at its value on the \*Select by\* axis: lightness, chroma or hue/);
    expect(picker).toMatch(/a mask's copy doesn't/);
  });

  it("says a new Select by puts every control back to its default, not only the curve", () => {
    expect(bullet("Select by")).toMatch(/every control goes back to its default/);
  });

  it("says a double-click on the graph also puts Interpolation method back to its default", () => {
    const text = readFileSync(README, "utf8").replace(/\s+/g, " ");
    const gesture = text.slice(text.indexOf("**double-click**"), text.indexOf("**arrow keys**"));
    expect(gesture).toMatch(/Interpolation method back to \*Centripetal spline\*/);
    expect(gesture).toMatch(/Process mode and Mix are kept/);
  });
});
