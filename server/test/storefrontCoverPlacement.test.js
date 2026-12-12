import assert from "node:assert/strict";
import { test } from "node:test";
import { getPublic as getDeviceProducts } from "../controllers/deviceController.js";
import { getProductById, getProducts } from "../controllers/productController.js";
import { getCategories, getCategoryProducts } from "../controllers/sectionController.js";
import Cover from "../models/Cover.js";
import ModelTemplate from "../models/ModelTemplate.js";
import Product from "../models/Product.js";
import Setting from "../models/Setting.js";
import { COVER_PILOT_ID } from "../utils/coverPilot.js";

const primaryId = "samsung-galaxy-s25-ultra";
const otherId = "apple-iphone-11";
const missingId = "samsung-galaxy-s24-ultra";
const unsavedId = "apple-iphone-12";
const primaryUrl = "https://images.example/primary.png";
const main = (modelId, url) => ({ modelId, main: { url }, templateVersion: "version" });

function newCover(overrides = {}) {
  return new Product({
    _id: "65fdc0b1aef1be014a84c42c",
    category: "Phone Cover",
    name: "Printed case", description: "Printed case details",
    section: "top",
    brand: "samsung", modelId: primaryId, modelIds: [primaryId],
    image: { url: "https://images.example/artwork.png" },
    showInModule: true,
    coverVariantSet: {
      primaryModelId: primaryId, previewModelIds: [otherId, missingId],
      sourceArtwork: { url: "https://images.example/source.png" },
      variants: [
        { ...main(primaryId, primaryUrl), side: { url: "https://images.example/side.png" } },
        main(otherId, "https://images.example/iphone.png"),
        main(missingId, ""),
        main(unsavedId, "https://images.example/not-selected.png"),
      ],
    },
    ...overrides,
  });
}

function matches(product, filter) {
  return Object.entries(filter).every(([field, value]) => {
    if (field === "$or") return value.some((clause) => matches(product, clause));
    const actual = product[field];
    if (value instanceof RegExp) return value.test(actual);
    if (value?.$in) return value.$in.includes(actual);
    if (value && typeof value === "object" && "$ne" in value) return value.$ne !== actual;
    return Array.isArray(actual) ? actual.includes(value) : actual === value;
  });
}

function mockProducts(t, products) {
  const query = (results) => ({
    select(fields) { assert.match(fields, /\+coverVariantSet/); return this; },
    sort() { return this; },
    skip(count) { results = results.slice(count); return this; },
    limit(count) { results = results.slice(0, count); return this; },
    then(resolve, reject) { return Promise.resolve(results).then(resolve, reject); },
    catch(reject) { return Promise.resolve(results).catch(reject); },
  });
  t.mock.method(Product, "find", (filter) => query(products.filter((p) => matches(p, filter))));
  t.mock.method(Product, "findById", (id) => query(products.find((p) => p.id === id)));
  t.mock.method(Product, "countDocuments", async (filter) => products.filter((p) => matches(p, filter)).length);
  t.mock.method(Product, "aggregate", async ([{ $match }]) => {
    const counts = new Map();
    for (const product of products.filter((p) => matches(p, $match))) {
      counts.set(product.section, (counts.get(product.section) || 0) + 1);
    }
    return [...counts].map(([_id, n]) => ({ _id, n }));
  });
  t.mock.method(Setting, "findOne", async () => ({ customModules: [] }));
  t.mock.method(ModelTemplate, "findOne", async () => null);
  t.mock.method(Cover, "countDocuments", async () => 0);
  t.mock.method(Cover, "aggregate", async () => []);
}

async function call(handler, { params = {}, query = {} } = {}) {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = JSON.parse(JSON.stringify(body)); },
  };
  await handler({ params, query }, res);
  return res;
}

test("the module and primary device listings expose the same published image and product ID", async (t) => {
  const listed = newCover();
  const deviceOnly = newCover({ _id: "65fdc0b1aef1be014a84c42d", showInModule: false });
  const previouslySaved = newCover({ _id: "65fdc0b1aef1be014a84c42e", showInModule: undefined });
  const hidden = newCover({ _id: "65fdc0b1aef1be014a84c42f", hidden: true });
  mockProducts(t, [listed, deviceOnly, previouslySaved, hidden]);

  const module = await call(getProducts, { query: { section: "top" } });
  const device = await call(getDeviceProducts, { params: { modelId: primaryId } });
  assert.deepEqual(module.body.map((p) => p._id), [listed.id, previouslySaved.id]);
  assert.deepEqual(device.body.products.map((p) => p._id), [listed.id, deviceOnly.id, previouslySaved.id]);
  assert.equal(module.body[0].primaryMainUrl, primaryUrl);
  assert.equal(device.body.products[0].primaryMainUrl, primaryUrl);
  assert.equal(module.body[0].coverVariantSet, undefined);
  assert.equal(device.body.products[0].coverVariants, undefined);
  assert.equal((await call(getDeviceProducts, { params: { modelId: otherId } })).body.total, 0);

  const paged = await call(getProducts, { query: { limit: "1" } });
  assert.equal(paged.body.total, 2);
  assert.equal(paged.body.products[0]._id, listed.id);
  const categories = await call(getCategories);
  assert.equal(categories.body.find((c) => c.key === "top").count, 2);
  const category = await call(getCategoryProducts, { params: { key: "top" } });
  assert.deepEqual(category.body.products, module.body);
  const catalogue = await call(getProducts);
  assert.equal(catalogue.body.find((p) => p._id === deviceOnly.id).showInModule, false);
});

test("detail exposes only the primary and saved extras with a main view, alongside legacy responses", async (t) => {
  const modern = newCover({ showInModule: false });
  const pilot = newCover({ _id: COVER_PILOT_ID, coverVariantSet: {
    primaryModelId: primaryId,
    sourceArtwork: { url: "https://images.example/pilot-artwork.png" },
    variants: [main(primaryId, "https://images.example/pilot.png"), main(otherId, "https://images.example/pilot-extra.png")],
  } });
  const legacy = new Product({ _id: "65fdc0b1aef1be014a84c42d", name: "Existing product" });
  const inactive = newCover({ _id: "65fdc0b1aef1be014a84c42e", status: "inactive" });
  mockProducts(t, [modern, pilot, legacy, inactive]);

  const { body } = await call(getProductById, { params: { id: modern.id } });
  assert.equal(body._id, modern.id);
  assert.equal(body.coverVariantSet, undefined);
  assert.equal(body.primaryMainUrl, primaryUrl);
  assert.equal(body.primaryModelId, primaryId);
  assert.deepEqual(body.coverVariants.map((v) => v.modelId), [primaryId, otherId]);
  assert.equal(body.coverVariants[0].sideUrl, "https://images.example/side.png");
  assert.equal(body.coverVariants[1].sideUrl, undefined);
  assert.equal(body.description, modern.description);
  const pilotDetail = (await call(getProductById, { params: { id: pilot.id } })).body;
  assert.equal(pilotDetail.primaryMainUrl, undefined);
  assert.deepEqual(pilotDetail.coverVariants.map((v) => v.modelId), [primaryId, otherId]);
  const legacyDetail = (await call(getProductById, { params: { id: legacy.id } })).body;
  assert.equal(legacyDetail.name, "Existing product");
  assert.equal(legacyDetail.coverVariants, undefined);
  assert.equal((await call(getProductById, { params: { id: inactive.id } })).statusCode, 404);
});
