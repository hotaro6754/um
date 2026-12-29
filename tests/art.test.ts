import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { art } from "../lib/art.ts";
import { SHAPES } from "../lib/shapes.ts";

test("everybody has a body from the first moment, also when their picture never comes", () => {
  for (const body of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
    assert.ok(fs.existsSync(`public/um/${body}.webp`), body);
    const [picture, plain] = art(body).split("), url(\"data:");
    assert.match(picture, new RegExp(`/um/${body}\\.webp`));
    assert.match(decodeURIComponent(plain), /<path fill='url\(#g\)' fill-rule='evenodd' d='M\d/, body);
  }
  // A picture used on its own is how Um became a pair of eyes in the dark.
  const names = Object.keys(SHAPES).join("|");
  for (const dir of ["app", "components"]) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".tsx"))) assert.doesNotMatch(fs.readFileSync(`${dir}/${f}`, "utf8"), new RegExp(`/um/(${names}|\\$\\{body\\})\\.webp|/um/plug`), f);
});
