import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { approveTemplate, previewTemplateReplacement } from "../controllers/deviceController.js";
import { createProduct, previewProductCover, updateProduct } from "../controllers/productController.js";
import ModelTemplate from "../models/ModelTemplate.js";
import Product from "../models/Product.js";
import Setting from "../models/Setting.js";
import SideTemplate from "../models/SideTemplate.js";
import { COVER_PILOT_ID } from "../utils/coverPilot.js";
import { prepareCoverTemplate } from "../utils/coverTemplateRenderer.js";

const primary = "samsung-galaxy-s25-ultra";
const sameBrand = "samsung-galaxy-s24-ultra";
const otherBrand = "apple-iphone-11";
const templateSvg = (color) => Buffer.from(`<svg width="1000" height="2000" xmlns="http://www.w3.org/2000/svg">
  <path fill="${color}" fill-rule="evenodd" d="M100 80H900V1920H100Z M150 400H850V1850H150Z M200 150H400V300H200Z"/>
</svg>`);

const baseTemplate = await sharp(templateSvg("#232333")).png().toBuffer();
const differentTemplate = await sharp(templateSvg("#993333")).png().toBuffer();
const baseApproval = await prepareCoverTemplate(baseTemplate);
const alternative = await prepareCoverTemplate(differentTemplate);
const artwork = await sharp({
  create: { width: 1200, height: 2200, channels: 3, background: "#337799" },
}).png().toBuffer();

function response() {
  return {
    statusCode: 200,
    set() { return this; },
    status(status) { this.statusCode = status; return this; },
    json(body) { this.body = body; return this; },
  };
}

function coverRequest(overrides = {}) {
  return {
    params: {},
    body: {
      coverDraftId: randomUUID(), category: "Phone Cover", primaryDeviceId: "samsung", primaryModelId: primary,
      previewModelIds: JSON.stringify([sameBrand, otherBrand]), description: "Test cover",
      section: "top", oldRate: "1000", newRate: "750", status: "inactive", stock: "4", ...overrides,
    },
    user: { _id: "admin-fixture" },
    file: { buffer: artwork },
    files: { image: [{ buffer: artwork }] },
  };
}

function mockStorage(t) {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "cover-preview-test-secret";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const docs = new Map([primary, sameBrand, otherBrand].map((modelId) => [modelId, {
    modelId, _id: modelId, updatedAt: new Date(),
    template: { url: "https://test.invalid/" + modelId, publicId: modelId },
    coverApproval: modelId === sameBrand ? alternative : baseApproval,
  }]));
  const products = new Map();
  const images = new Map();
  const destroyed = [];
  let uploadCount = 0;
  let rejectedUpload = -1;
  let afterUpload = () => {};
  t.mock.method(ModelTemplate.collection, "find", (filter) => ({
    toArray: async () => [...docs.values()].filter((doc) => filter.modelId.$in.includes(doc.modelId)),
  }));
  t.mock.method(ModelTemplate.collection, "findOne", async ({ modelId }) => docs.get(modelId));
  t.mock.method(ModelTemplate, "findOne", (filter) => ({ select: async () => {
    const doc = docs.get(filter.modelId);
    return doc?.coverApproval?.version === filter["coverApproval.version"] ? doc : null;
  } }));
  t.mock.method(ModelTemplate, "find", ({ modelId }) => ({
    select: async () => [...docs.values()].filter((doc) => modelId.$in.includes(doc.modelId)),
  }));
  t.mock.method(ModelTemplate, "updateOne", async (filter, update) => {
    const current = docs.get(filter._id);
    if (current?.updatedAt !== filter.updatedAt) return { matchedCount: 0 };
    docs.set(filter._id, { ...current, ...update.$set, updatedAt: new Date(current.updatedAt.getTime() + 1) });
    return { matchedCount: 1 };
  });
  t.mock.method(SideTemplate, "find", async () => []);
  t.mock.method(Setting, "findOne", async () => null);
  t.mock.method(Product, "findById", (id) => ({ select: async () => products.get(id) }));
  t.mock.method(Product, "create", async (fields) => {
    if (products.has(fields._id)) throw Object.assign(new Error("duplicate _id"), { code: 11000 });
    const product = new Product({ ...fields, updatedAt: new Date() });
    assert.equal(product.validateSync(), undefined);
    products.set(product.id, product);
    return product;
  });
  t.mock.method(Product, "findOneAndUpdate", (filter, { $set }) => ({ select: async () => {
    const current = products.get(String(filter._id));
    if (current?.updatedAt !== filter.updatedAt) return null;
    const updated = new Product({ ...current.toObject(), ...$set, updatedAt: new Date(current.updatedAt.getTime() + 1) });
    assert.equal(updated.validateSync(), undefined);
    products.set(updated.id, updated);
    return updated;
  } }));
  t.mock.method(cloudinary.uploader, "upload_stream", ({ folder }, finish) => ({
    end(buffer) {
      const count = ++uploadCount;
      if (count === rejectedUpload) return finish(new Error("Storage failed"));
      const publicId = `${folder}/${count}`;
      images.set(publicId, buffer);
      afterUpload(count);
      finish(null, { secure_url: `https://test.invalid/${publicId}`, public_id: publicId });
    },
  }));
  t.mock.method(cloudinary.uploader, "destroy", async (publicId) => {
    destroyed.push(publicId);
    images.delete(publicId);
  });
  return {
    docs, products, images, destroyed,
    failUpload: (count) => { rejectedUpload = count; },
    onUpload: (handler) => { afterUpload = handler; },
  };
}

async function review(req) {
  const res = response();
  await previewProductCover(req, res);
  return res.body;
}

test("legacy model assignments and uploaded side images can still create a cover", async (t) => {
  const { docs, images } = mockStorage(t);
  docs.clear();
  const res = response();
  await createProduct({
    body: {
      description: "Legacy cover", modelIds: JSON.stringify([primary, sameBrand]),
      section: "top", oldRate: "1000", newRate: "750", status: "active", stock: "4", sideSource: "uploaded",
    },
    files: { image: [{ buffer: artwork }], sideImage: [{ buffer: baseTemplate }] },
  }, res);

  assert.equal(res.statusCode, 201);
  assert.deepEqual([...res.body.modelIds], [primary, sameBrand]);
  assert.equal(res.body.coverVariantSet, undefined);
  assert.equal(res.body.images.side.source, "uploaded");
  assert.deepEqual(images.get(res.body.images.side.publicId), baseTemplate);
});

test("draft previews use each approved frame and concurrent save retries publish one product", async (t) => {
  const { products, images, destroyed } = mockStorage(t);
  const req = coverRequest({ showInModule: "false" });
  const previews = await review(req);
  assert.equal(products.size, 0);
  assert.equal(images.size, 0);
  const draftImage = Buffer.from(previews.previews[0].mainUrl.split(",")[1], "base64");
  const { width: draftWidth, height: draftHeight } = await sharp(draftImage).metadata();
  assert.deepEqual([draftWidth, draftHeight], [1000, 2000]);
  assert.equal(previews.previews[1].templateVersion, alternative.version);
  assert.equal(previews.previews[2].modelId, otherBrand);
  req.body.coverPreviewToken = previews.previewToken;

  const results = await Promise.all([response(), response()].map(async (res) => {
    await createProduct({ ...req, body: { ...req.body } }, res);
    return res;
  }));
  assert.deepEqual(results.map((res) => res.statusCode).sort(), [200, 201]);
  assert.equal(products.size, 1);
  assert.equal(images.size, 4);
  assert.equal(destroyed.length, 4);
  assert.equal(results[0].body.coverCreateFingerprint, undefined);
  assert.equal(String(results[0].body._id), String(results[1].body._id));
  const product = [...products.values()][0];
  assert.deepEqual([...product.modelIds], [primary]);
  assert.equal(product.status, "inactive");
  assert.equal(product.section, "top");
  assert.equal(product.showInModule, false);
  assert.deepEqual([...product.coverVariantSet.previewModelIds], [sameBrand, otherBrand]);
  assert.equal(product.coverVariantSet.variants.length, 3);

  const buffer = images.get(product.coverVariantSet.variants[0].main.publicId);
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [1000, 2000, 4]);
  const pixel = (x, y) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
  assert.equal(pixel(50, 500)[3], 0, "outside the fixed case");
  assert.deepEqual(pixel(125, 500), [35, 35, 51, 255], "fixed rim");
  assert.equal(pixel(250, 200)[3], 0, "separate camera opening");
  assert.deepEqual(pixel(200, 500), [51, 119, 153, 255], "artwork in the printable opening");

  const retry = response();
  await createProduct(req, retry);
  assert.equal(retry.statusCode, 200);
  await assert.rejects(createProduct({ ...req, body: { ...req.body, stock: "5" } }, response()), { status: 409 });
  await assert.rejects(createProduct({ ...req, body: { ...req.body, showInModule: "true" } }, response()), { status: 409 });
  assert.equal(images.size, 4);
});

test("storefront visibility can be edited while keeping the published cover previews", async (t) => {
  const { docs, images, destroyed } = mockStorage(t);
  const req = coverRequest({ showInModule: "false" });
  req.body.coverPreviewToken = (await review(req)).previewToken;
  const created = response();
  await createProduct(req, created);
  const original = created.body;
  const id = String(original._id);
  const originalImages = [...images.keys()];
  docs.clear();

  const body = { ...req.body, showInModule: "true", status: "active" };
  delete body.coverPreviewToken;
  const edit = { params: { id }, body, files: {} };
  const updated = response();
  await updateProduct(edit, updated);
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.body.showInModule, true);
  assert.equal(updated.body.status, "active");
  assert.deepEqual(updated.body.coverVariantSet, original.coverVariantSet);
  assert.deepEqual(updated.body.images, original.images);
  assert.deepEqual([...images.keys()], originalImages);
  assert.deepEqual(destroyed, []);

  await assert.rejects(updateProduct({ ...edit, body: { ...body, previewModelIds: "[]" } }, response()), { status: 409 });
  await assert.rejects(updateProduct({ ...edit, files: req.files }, response()), { status: 409 });
});

test("missing templates, stale review tokens and storage errors do not publish a product", async (t) => {
  const { docs, products, images, failUpload, onUpload } = mockStorage(t);
  const req = coverRequest();
  const old = docs.get(sameBrand);
  docs.delete(sameBrand);
  const partial = await review(req);
  assert.equal(partial.previewToken, null);
  assert.match(partial.previews[1].error, /No approved back template/);

  docs.set(sameBrand, old);
  req.body.coverPreviewToken = (await review(req)).previewToken;
  docs.set(sameBrand, { ...old, coverApproval: baseApproval });
  await assert.rejects(createProduct(req, response()), { status: 409 });
  assert.equal(images.size, 0);
  docs.set(sameBrand, old);
  failUpload(3);
  await assert.rejects(createProduct(req, response()), { status: 502 });
  assert.equal(products.size, 0);
  assert.equal(images.size, 0);
  onUpload(() => {
    if (images.size === 4) docs.set(sameBrand, { ...old, coverApproval: baseApproval });
  });
  await assert.rejects(createProduct(req, response()), { status: 409 });
  assert.equal(products.size, 0);
  assert.equal(images.size, 0);
  docs.set(sameBrand, old);
  onUpload(() => {});
  await createProduct(req, response());
  assert.equal(products.size, 1);
  assert.equal(images.size, 4);
  await assert.rejects(review(coverRequest({ previewModelIds: JSON.stringify([primary]) })), { status: 400 });
  await assert.rejects(review(coverRequest({ primaryDeviceId: "apple" })), { status: 400 });
});

test("an unusable optional side template does not block a reviewed main preview", async (t) => {
  const { images, products } = mockStorage(t);
  let sideUrl = "https://res.cloudinary.com/cover-test/image/upload/first.png";
  const previousCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = "cover-test";
  t.after(() => {
    if (previousCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = previousCloudName;
  });
  t.mock.method(SideTemplate, "find", async () => [{ kind: "samsung", template: { url: sideUrl } }]);
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  const req = coverRequest({ previewModelIds: "[]" });
  const preview = await review(req);
  assert.ok(preview.previewToken);
  assert.match(preview.previews[0].sideError, /Side preview unavailable/);
  assert.equal(preview.previews[0].sideUrl, undefined);
  req.body.coverPreviewToken = preview.previewToken;

  sideUrl = "https://res.cloudinary.com/cover-test/image/upload/second.png";
  await assert.rejects(createProduct(req, response()), { status: 409 });
  req.body.coverPreviewToken = (await review(req)).previewToken;
  await createProduct(req, response());
  assert.equal(images.size, 2);
  assert.equal([...products.values()][0].coverVariantSet.variants[0].side, undefined);
});

test("reviewing a replacement makes no changes and approval preserves published images", async (t) => {
  const { docs, products, images } = mockStorage(t);
  const req = coverRequest({ previewModelIds: "[]" });
  req.body.coverPreviewToken = (await review(req)).previewToken;
  const saved = response();
  await createProduct(req, saved);
  const id = String(saved.body._id);
  const originalImage = products.get(id).coverVariantSet.variants[0].main.publicId;

  const candidateReq = { params: { modelId: primary }, body: {}, files: {
    template: [{ buffer: differentTemplate }], image: [{ buffer: artwork }],
  } };
  const candidate = response();
  await previewTemplateReplacement(candidateReq, candidate);
  assert.match(candidate.body.mainUrl, /^data:image\/png/);
  assert.equal(docs.get(primary).coverApproval.version, baseApproval.version);

  const edit = { ...req, params: { id }, body: { ...req.body } };
  edit.body.coverPreviewToken = (await review(edit)).previewToken;
  const approvalReq = {
    params: candidateReq.params, file: candidateReq.files.template[0],
    body: { expectedVersion: baseApproval.version, templateVersion: candidate.body.templateVersion },
  };
  await approveTemplate(approvalReq, response());
  assert.equal(docs.get(primary).coverApproval.version, alternative.version);
  assert.equal(products.get(id).coverVariantSet.variants[0].main.publicId, originalImage);
  assert.equal(images.has(originalImage), true);
  await assert.rejects(approveTemplate(approvalReq, response()), { status: 409 });
  await assert.rejects(updateProduct(edit, response()), { status: 409 });
  edit.body.coverPreviewToken = (await review(edit)).previewToken;
  await updateProduct(edit, response());
  assert.equal(products.get(id).coverVariantSet.variants[0].templateVersion, alternative.version);
  assert.equal(images.has(originalImage), false);

  products.set(COVER_PILOT_ID, new Product({ _id: COVER_PILOT_ID, modelId: primary, updatedAt: new Date() }));
  const pilotReq = { ...coverRequest({ modelIds: JSON.stringify([primary, sameBrand]) }), params: { id: COVER_PILOT_ID } };
  const pilot = await review(pilotReq);
  assert.match(pilot.previewToken, /^[a-f0-9]{64}$/);
  assert.match(pilot.previews[0].mainUrl, /^data:image\/png/);
  pilotReq.body.coverPreviewToken = pilot.previewToken;
  await updateProduct(pilotReq, response());
  assert.deepEqual([...products.get(COVER_PILOT_ID).modelIds], [primary, sameBrand]);
  assert.equal(products.get(COVER_PILOT_ID).coverVariantSet.previewModelIds, undefined);
});
