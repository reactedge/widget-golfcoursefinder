import {expect, test, type Locator} from "@playwright/test";

const data = {title: "Explore local golf clubs", defaultCenter: {lat: 53.1, lng: -2.2}, zoom: 9, country: "gb"};
const postcode = "SW1A 1AA";
const originPoint = {lat: 51.501, lng: -0.142};
const courses = [
    {name: "Willow Park", postcode: "SW1P 3AA", distance_miles: 1.2, lat: 51.49, lng: -0.13},
    {name: "Abbey Links", town: "Westminster", distance_miles: 2.4, lat: 51.48, lng: -0.11},
    {name: "Green Hills", distance_miles: 4.7},
];
const endpoint = "**/golfcourses/nearby?*";
const health = "**/golfcourses/status";

// Observe calls at the Google Maps boundary. The widget supplies the positions,
// click handlers, geocoding request and contents of the info window.
const mapsScript = `
    const locations = {"SW1A 1AA": ${JSON.stringify(originPoint)}};
    window.google = {maps: {
        Map: class {
            constructor(element) {
                this.element = element;
                element.dataset.map = "ready";
            }
            setCenter(center) { this.element.dataset.center = JSON.stringify(center); }
            setZoom(value) { this.element.dataset.zoom = String(value); }
            setOptions() {}
        },
        Marker: class {
            constructor({map, position}) {
                this.pin = document.createElement("button");
                this.pin.textContent = "Marker";
                this.setPosition(position);
                this.setMap(map);
            }
            setPosition(position) { this.pin.dataset.position = JSON.stringify(position); }
            setMap(map) {
                if (map) map.element.append(this.pin);
                else this.pin.remove();
            }
            setOptions() {}
        },
        InfoWindow: class {
            setPosition(value) { this.position = value; }
            getPosition() { return this.position; }
            setContent(content) { this.content = content; }
            open(map) {
                this.content.dataset.info = "open";
                map.element.append(this.content);
            }
            close() { this.content.remove(); }
        },
        event: {
            addListener(target, name, handler) {
                target.pin?.addEventListener(name, handler);
                return {remove: () => target.pin?.removeEventListener(name, handler)};
            },
            removeListener(listener) { listener.remove(); }
        },
        GeocoderStatus: {OK: "OK"},
        Geocoder: class {
            geocode(request, done) {
                document.body.dataset.lookup = JSON.stringify(request);
                const point = locations[request.address];
                if (!point) return done([], "ZERO_RESULTS");
                const location = {lat: () => point.lat, lng: () => point.lng};
                done([{geometry: {location}}], "OK");
            }
        }
    }};
    window.initMap();
`;

let widget: Locator;
let map: Locator;
let markers: Locator;
let cards: Locator;
let radius: Locator;
let requests: URLSearchParams[];
let mapsEnabled: boolean;

test.beforeEach(async ({page}) => {
    requests = [];
    mapsEnabled = true;
    await page.route("**/default.json", route => route.fulfill({
        json: {data, integration: {requires: ["googleMaps", "golfcoursesApi"]}},
    }));
    await page.route("**/reactedge-runtime.json", route => route.fulfill({
        json: {integrations: {
            golfcoursesApi: {api: new URL(route.request().url()).origin},
            ...(mapsEnabled ? {googleMaps: {apiKey: "test-only"}} : {}),
        }},
    }));
    await page.route("https://maps.googleapis.com/**", route => route.fulfill({
        contentType: "application/javascript", body: mapsScript,
    }));
    await page.route(health, route => route.fulfill({json: {status: "ok"}}));
    await page.route(endpoint, route => {
        const params = new URL(route.request().url()).searchParams;
        requests.push(params);
        return route.fulfill({json: {
            postcode: params.get("postcode"), radius_miles: Number(params.get("radius_miles")),
            total: courses.length, courses,
        }});
    });
    await page.goto("/?reactedge_debug=eager");
    widget = page.locator("golfcoursefinder-widget");
    map = widget.locator("[data-map]");
    markers = map.locator("[data-position]");
    cards = widget.getByRole("article");
    radius = widget.getByLabel("Search radius");
    await expect(widget).toBeVisible();
    await expect(widget.getByLabel("UK postcode")).toBeVisible();
});

async function search(miles = 10) {
    await widget.getByLabel("UK postcode").fill(postcode);
    await radius.selectOption(String(miles));
    await widget.getByRole("button", {name: "Find golf courses"}).click();
}

test("Display the search title defined in the contract.", async () => {
    await expect(widget.getByRole("heading", {name: data.title, exact: true})).toBeVisible();
});

test("Allow visitors to search for golf courses using a UK postcode.", async () => {
    await search();
    await expect(cards).toHaveCount(courses.length);
    expect(requests[0]?.get("postcode")).toBe(postcode);
});

test("Allow visitors to select a search radius of 5, 10, 25 or 50 miles.", async () => {
    const distances = [5, 10, 25, 50];
    await expect(radius.getByRole("option")).toHaveText(distances.map(value => value + " miles"));
    for (const miles of distances) {
        await search(miles);
        await expect.poll(() => requests.at(-1)?.get("radius_miles")).toBe(String(miles));
    }
});

test("Indicate when a golf course search is in progress.", async ({page}) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route(endpoint, async route => {
        await pending;
        await route.fallback();
    });
    await search();
    const loading = widget.getByRole("status", {name: "Loading"});
    try {
        await expect(loading).toBeVisible();
    } finally {
        release();
    }
    await expect(cards).toHaveCount(courses.length);
    await expect(loading).toBeHidden();
});

test("Display matching golf courses in the proximity order supplied by the search service.", async () => {
    await search();
    await expect(cards.getByRole("heading")).toHaveText(courses.map(course => course.name));
});

test("Display each golf course's name, location when available and distance from the searched postcode.", async () => {
    await search();
    for (const course of courses) {
        const card = cards.filter({hasText: course.name});
        await expect(card.getByRole("heading")).toHaveText(course.name);
        await expect(card).toContainText(course.distance_miles + " miles");
        const location = course.postcode ?? course.town;
        if (location) await expect(card).toContainText(location);
    }
});

test("Allow visitors to expand and collapse a table comparing the matching golf courses and their distances.", async () => {
    await search();
    const toggle = widget.getByText("View results as a table");
    const table = widget.getByRole("table");
    await expect(toggle).toBeVisible();
    await expect(table).toBeHidden();
    await toggle.click();
    await expect(table.getByRole("columnheader")).toHaveText(["Course", "Location", "Distance"]);
    for (const course of courses) {
        const row = table.getByRole("row").filter({hasText: course.name});
        await expect(row.getByRole("cell")).toHaveText([
            course.name, course.postcode ?? course.town ?? "—", course.distance_miles + " miles",
        ]);
    }
    await toggle.click();
    await expect(table).toBeHidden();
    await expect(cards).toHaveCount(courses.length);
});

test("Display an interactive Google Map when the Google Maps integration is available.", async () => {
    await expect(map).toBeVisible();
    await search();
    await markers.first().click();
    await expect(map.getByRole("heading")).toBeVisible();
});

test("Apply the initial map centre and zoom level defined in the contract.", async () => {
    await expect(map).toHaveAttribute("data-center", JSON.stringify(data.defaultCenter));
    await expect(map).toHaveAttribute("data-zoom", String(data.zoom));
});

test("Centre the map on the searched postcode when its geographical coordinates can be resolved.", async ({page}) => {
    await expect(map).toBeVisible();
    await search();
    await expect(page.locator("body")).toHaveAttribute("data-lookup", JSON.stringify({
        address: postcode, componentRestrictions: {country: "gb"},
    }));
    await expect(map).toHaveAttribute("data-center", JSON.stringify(originPoint));
});

test("Display a map marker for each matching golf course with available geographical coordinates.", async () => {
    await expect(map).toBeVisible();
    await search();
    const located = courses.filter(course => course.lat !== undefined);
    await expect(markers).toHaveCount(located.length);
    const positions = await markers.evaluateAll(pins => pins.map(pin => pin.getAttribute("data-position")));
    expect(positions).toEqual(expect.arrayContaining(located.map(({lat, lng}) => JSON.stringify({lat, lng}))));
    await expect(cards).toHaveCount(courses.length);
});

test("Allow visitors to select a map marker to identify the corresponding golf course.", async () => {
    await expect(map).toBeVisible();
    await search();
    for (const {lat, lng, name} of courses.filter(course => course.lat !== undefined)) {
        await map.locator("[data-position='" + JSON.stringify({lat, lng}) + "']").click();
        await expect(map.getByRole("heading")).toHaveText(name);
    }
});

test("Indicate the number of matching golf courses above the map.", async () => {
    await expect(map).toBeVisible();
    await search();
    const count = widget.getByText(courses.length + " golf courses found", {exact: true});
    await expect(count).toBeVisible();
    const label = (await count.boundingBox())!;
    const surface = (await map.boundingBox())!;
    expect(label.y + label.height, "The result count should sit above the map").toBeLessThanOrEqual(surface.y);
});

test("Keep search results available when the Google Maps integration is unavailable.", async ({page}) => {
    mapsEnabled = false;
    await page.reload();
    await search();
    await expect(cards.getByRole("heading")).toHaveText(courses.map(course => course.name));
    await expect(map).toHaveCount(0);
    await widget.getByText("View results as a table").click();
    await expect(widget.getByRole("table")).toBeVisible();
});

test("Inform visitors when no golf courses are found within the selected radius.", async ({page}) => {
    await search();
    await expect(cards).toHaveCount(courses.length);
    await page.route(endpoint, route => route.fulfill({
        json: {postcode, radius_miles: 5, total: 0, courses: []},
    }));
    await search(5);
    await expect(widget.getByText("No golf courses found in this radius.")).toBeVisible();
    await expect(cards).toHaveCount(0);
    await expect(markers).toHaveCount(0);
});

test("Inform visitors when the search service is unavailable or a search fails.", async ({page}) => {
    await page.route(health, route => route.fulfill({status: 503}));
    await page.reload();
    const alert = widget.getByRole("alert");
    await expect(alert).toContainText("search service could not be reached");
    await page.route(endpoint, route => route.fulfill({status: 400, json: {error: "Postcode not recognised"}}));
    await search();
    await expect(alert).toHaveText("Postcode not recognised");
});
