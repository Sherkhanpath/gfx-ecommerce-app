import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { v2 as cloudinary } from "cloudinary";
import express from "express";
import jwt from "jsonwebtoken";
import Cover from "../models/Cover.js";
import ModelTemplate from "../models/ModelTemplate.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Setting from "../models/Setting.js";
import SideTemplate from "../models/SideTemplate.js";
import User from "../models/User.js";
import orderRoutes from "../routes/orderRoutes.js";
import productRoutes from "../routes/productRoutes.js";

const id = (number) => number.toString(16).padStart(24, "0");
const asset = (publicId) => ({ publicId, url: `https://assets.example/${publicId}.png` });
const product = (number, fields) => ({ _id: id(number), name: `Product ${number}`, section: "top", ...fields });

function valuesAt(document, [key, ...rest]) {
  if (Array.isArray(document)) return document.flatMap((value) => valuesAt(value, [key, ...rest]));
  return rest.length ? valuesAt(document?.[key], rest) : [document?.[key]];
}

function mockReferences(t, model, documents) {
  t.mock.method(model.collection, "find", ({ $or }) => ({
    toArray: async () => documents().filter((doc) => $or.some((clause) => {
      const [[path, { $in }]] = Object.entries(clause);
      return valuesAt(doc, path.split(".")).some((value) => $in.includes(value));
    })),
  }));
}

test("admin bulk delete validates IDs, reports partial results and keeps shared assets and order history", async (t) => {
  const secret = "test-product-deletion-secret";
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const print = asset("products/shared-print");
  const side = asset("products/shared-side");
  const backTemplate = asset("ecommerce/templates/shared-back");
  const sideTemplate = asset("ecommerce/templates/shared-side");
  const flatCover = asset("ecommerce/covers/shared-flat");
  const preview = asset("products/cover-variants/unique-main");
  const artwork = asset("products/cover-variant-artwork/unique-artwork");
  const shirtImage = asset("products/shirt-image");
  const shirtMockup = asset("products/shirt-mockup");
  const legacy = product(10, { image: print, images: { side, back: backTemplate } });
  const shirt = product(11, { category: "T-Shirt", image: shirtImage, mockup: shirtMockup });
  const cover = product(12, {
    image: flatCover, images: { side: sideTemplate },
    coverVariantSet: { sourceArtwork: artwork, variants: [{ main: preview }] },
  });
  const failed = product(13, { image: { url: print.url } });
  const survivor = product(14, { coverVariantSet: { variants: [{ side }] } });
  const products = new Map([legacy, shirt, cover, failed, survivor].map((doc) => [doc._id, doc]));
  const order = { items: [{ product: legacy._id, name: legacy.name, price: 100, qty: 2 }] };
  const deletedAssets = [];
  const attemptedProducts = [];
  const databaseError = new Error("test write rejected");
  t.mock.method(Product, "findOneAndDelete", ({ _id }) => ({ select: () => ({ lean: async () => {
    attemptedProducts.push(_id);
    if (_id === failed._id) throw databaseError;
    const doc = products.get(_id);
    products.delete(_id);
    return doc || null;
  } }) }));
  t.mock.method(Product, "findById", (key) => ({ select: async () => products.get(key) }));
  t.mock.method(Product, "find", () => ({ select: () => ({ sort: async () => [...products.values()].map((doc) => Product.hydrate(doc)) }) }));
  t.mock.method(Setting, "findOne", async () => null);
  t.mock.method(User, "findById", (key) => ({ select: async () => ({ _id: key, role: key === id(2) ? "admin" : "user" }) }));
  t.mock.method(Order, "find", () => ({ sort: async () => [order] }));
  mockReferences(t, Product, () => [...products.values()]);
  mockReferences(t, Cover, () => [{ image: flatCover }]);
  mockReferences(t, ModelTemplate, () => [{ template: backTemplate }]);
  mockReferences(t, SideTemplate, () => [{ template: sideTemplate }]);
  t.mock.method(cloudinary.uploader, "destroy", async (publicId) => {
    deletedAssets.push(publicId);
    return { result: "ok" };
  });
  t.mock.method(console, "error", (_message, error) => assert.equal(error, databaseError));

  const app = express();
  app.use(express.json());
  app.use("/api/products", productRoutes);
  app.use("/api/orders", orderRoutes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const adminToken = jwt.sign({ id: id(2), admin: true }, secret);
  const headers = { Authorization: `Bearer ${adminToken}` };
  const bulk = (ids, token = adminToken) => fetch(`${base}/products/admin/bulk`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ ids }),
  });

  assert.equal((await bulk([legacy._id], null)).status, 401);
  assert.equal((await bulk([legacy._id], jwt.sign({ id: id(1) }, secret))).status, 403);
  assert.equal((await bulk([legacy._id], jwt.sign({ id: id(2) }, secret))).status, 403);
  for (const input of [undefined, [], legacy._id, [legacy._id, { $ne: null }], ["invalid"]]) {
    assert.equal((await bulk(input)).status, 400);
  }
  assert.deepEqual(attemptedProducts, []);

  const missingId = id(30);
  const response = await bulk([legacy._id, legacy._id.toUpperCase(), shirt._id, cover._id, failed._id, missingId]);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    deletedCount: 3, deletedIds: [legacy._id, shirt._id, cover._id],
    failed: [{ id: failed._id, reason: "Database could not delete this product" }, { id: missingId, reason: "Product not found" }],
    assetCleanupIncomplete: false,
  });
  assert.deepEqual(attemptedProducts, [legacy._id, shirt._id, cover._id, failed._id, missingId]);
  assert.deepEqual(deletedAssets.sort(), [preview, artwork, shirtImage, shirtMockup].map(({ publicId }) => publicId).sort());

  const admin = await fetch(`${base}/products/admin/all`, { headers });
  assert.deepEqual((await admin.json()).map(({ _id }) => _id), [failed._id, survivor._id]);
  const storefront = await fetch(`${base}/products`);
  assert.deepEqual((await storefront.json()).map(({ _id }) => _id), [failed._id, survivor._id]);
  assert.equal((await fetch(`${base}/products/${legacy._id}`)).status, 404);
  const history = await fetch(`${base}/orders/mine`, { headers });
  assert.deepEqual(await history.json(), [order]);

  assert.equal((await fetch(`${base}/products/${survivor._id}`, { method: "DELETE", headers })).status, 200);
  assert.equal((await fetch(`${base}/products/${survivor._id}`)).status, 404);
});
