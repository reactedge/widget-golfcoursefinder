import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { checkNpmPackage } from "../../../packages/widget-build/shared-resources/widget-preset/testNpmPackage.mjs";
import { WidgetComponent } from "../dist/npm/ssr.js";

const id = checkNpmPackage({ css: false });
const contract = JSON.parse(readFileSync("public/default.json", "utf8"));
const html = renderToStaticMarkup(createElement(WidgetComponent, { contract }));
assert.ok(html.includes(`reactedge-${id}`));
assert.ok(html.includes("Find golf courses near you"));

const translations = {
    "Golf course finder": "Recherche de golfs",
    "Find golf courses near you": "Golfs à proximité",
};
const translated = renderToStaticMarkup(createElement(WidgetComponent, {
    contract: { ...contract, translations },
}));
assert.match(translated, /aria-label="Recherche de golfs"/);
assert.match(translated, /<h2[^>]*>Golfs à proximité<\/h2>/);
assert.match(translated, /Search radius/);
assert.match(translated, /<fieldset[^>]*disabled/);
assert.throws(() => renderToStaticMarkup(createElement(WidgetComponent, {
    contract: { ...contract, integration: { requires: ["googleMaps"] } },
})));
