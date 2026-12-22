import assert from "node:assert/strict";
import test from "node:test";
import { readPreviewConfig, readWidgetConfig } from "../src/bootstrap/config/Config.ts";
import { readFileSync } from "node:fs";

const contract = {
    data: { title: "Nearby golf courses", defaultCenter: { lat: 52.3, lng: -1.2 }, country: "gb" },
    integration: { requires: ["golfcoursesApi"] },
    translations: { "Nearby golf courses": "Golfs à proximité", "Golf course finder": "Recherche de golfs" },
};
const golfcoursesApi = { api: "https://golf.example.test/api" };
const runtime = { integrations: { golfcoursesApi, unrelated: {} }, context: { store: "other" } };

test("preview and browser share frozen defaults and only the browser resolves the golf service", () => {
    const preview = readPreviewConfig(contract);
    const browser = readWidgetConfig(contract, runtime);
    assert.ok(Object.isFrozen(preview) && Object.isFrozen(browser));
    assert.deepEqual(preview, { ...contract, data: { ...contract.data, zoom: 7 } });
    assert.equal("integrations" in preview, false);
    assert.deepEqual(browser, { ...preview, integrations: { golfcoursesApi } });
});

test("Google Maps can accompany the golf service and HTTP is supported for local development", () => {
    const input = { ...contract, integration: { requires: ["googleMaps", "golfcoursesApi"] } };
    const integrations = { golfcoursesApi: { api: "http://localhost:4181" }, googleMaps: { apiKey: "test-key" } };
    const preview = readPreviewConfig(input);
    assert.deepEqual(readWidgetConfig(input, { integrations }), { ...preview, integrations });
});

test("both readers reject invalid map data and require exactly one golf service declaration", () => {
    const declarations = [
        undefined, [], ["other"], ["googleMaps"],
        ["golfcoursesApi", "golfcoursesApi"], ["golfcoursesApi", "googleMaps", "googleMaps"],
    ];
    const invalid = declarations.map(requires => ({ ...contract, integration: { requires } }));
    for (const input of [...invalid, { ...contract, integration: undefined }, { ...contract, data: { ...contract.data, zoom: 0 } }]) {
        assert.throws(() => readPreviewConfig(input));
        assert.throws(() => readWidgetConfig(input, runtime));
    }
});

test("the browser requires an HTTP or HTTPS golf service URL", () => {
    assert.throws(() => readWidgetConfig(contract, undefined));
    assert.throws(() => readWidgetConfig(contract, { integrations: {} }));
    for (const api of [undefined, "", "/api", "ftp://golf.example.test"]) {
        assert.throws(() => readWidgetConfig(contract, { integrations: { golfcoursesApi: { api } } }));
    }
});

test("the public contract works without a Google Maps key", () => {
    const defaults = JSON.parse(readFileSync("public/default.json", "utf8"));
    const config = readWidgetConfig(defaults, runtime);
    assert.deepEqual(config.integrations, { golfcoursesApi });
});
