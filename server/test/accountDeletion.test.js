import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import AccountDeletion from "../models/AccountDeletion.js";
import User from "../models/User.js";
import authRoutes from "../routes/authRoutes.js";

// Run against a disposable local replica set. Never read the app's MONGO_URI.
const port = Number(process.env.ACCOUNT_TEST_MONGO_PORT);
test("deletion requires recent verification in this session and commits exactly once", {
  skip: !port && "Set ACCOUNT_TEST_MONGO_PORT to the local replica set port",
}, async (t) => {
  process.env.JWT_SECRET = randomUUID();
  const dbName = "deletion_test_" + randomUUID();
  await mongoose.connect(`mongodb://127.0.0.1:${port}/${dbName}?directConnection=true`);
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([User.init(), AccountDeletion.init()]);
  const app = express();
  app.use(express.json(), authRoutes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const request = async (method, path, token, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };

  const password = randomUUID();
  const email = "customer@example.invalid";
  const customer = await User.create({ name: "Customer", email, password: await bcrypt.hash(password, 10) });
  const admin = await User.create({ name: "Admin", email: "admin@example.invalid", password: customer.password, role: "admin" });
  const login = async () => (await request("POST", "/login", "", { email, password })).data.token;
  const [first, second] = await Promise.all([login(), login()]);
  assert.ok(first && second && first !== second);
  const verify = (token, currentPassword) => request("POST", "/me/deletion/verify", token, { currentPassword });
  const remove = (token, proof, reason) => request("DELETE", "/me", token, { reason, proof, id: admin.id });
  const adminToken = jwt.sign({ id: admin.id, admin: true }, process.env.JWT_SECRET);
  assert.equal((await verify(adminToken, password)).status, 403);
  assert.equal((await verify(first, "incorrect")).status, 400);
  assert.equal((await remove(first, undefined, "test")).status, 400);
  const { proof } = (await verify(first, password)).data;
  assert.ok(proof);
  assert.equal((await request("GET", "/me", proof)).status, 401);
  assert.equal((await remove(second, proof, "test")).status, 400);
  assert.equal((await remove(first, proof, "   ")).status, 400);
  const expired = jwt.sign({ ...jwt.decode(proof), exp: Math.floor(Date.now() / 1000) - 1 }, process.env.JWT_SECRET);
  assert.equal((await remove(first, expired, "test")).data.expired, true);
  assert.equal(await AccountDeletion.countDocuments(), 0);

  const failure = t.mock.method(AccountDeletion, "create", async () => { throw new Error("write failed"); });
  assert.equal((await remove(first, proof, "test")).status, 500);
  failure.mock.restore();
  assert.ok(await User.exists({ _id: customer.id }));
  assert.equal(await AccountDeletion.countDocuments(), 0);

  const result = await remove(first, proof, "  test  ");
  assert.equal(result.status, 200);
  assert.equal(result.data.message, "Your account has been deleted.");
  assert.equal(await User.exists({ _id: customer.id }), null);
  assert.ok(await User.exists({ _id: admin.id }));
  for (const token of [first, second]) assert.equal((await request("GET", "/me", token)).status, 401);
  assert.equal((await remove(first, proof, "duplicate")).status, 401);
  const records = await AccountDeletion.find().lean();
  assert.equal(records.length, 1);
  assert.deepEqual(Object.keys(records[0]).sort(), ["_id", "deletedAt", "reason"]);
  assert.equal(records[0].reason, "test");
  assert.ok(records[0].deletedAt instanceof Date);
});
