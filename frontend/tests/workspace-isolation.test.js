import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_TEST_URL;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY || process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const configured = Boolean(url && publishableKey && secretKey);

let admin;
let userA;
let userB;
let userAClient;
let userBClient;
let userAId;
let userBId;
let userAEmail;
let userBEmail;
const password = `StockLab-Test-${randomUUID()}-Aa9!`;

before(async () => {
  if (!configured) return;
  admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  userA = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  userB = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const suffix = randomUUID();
  userAEmail = `stocklab-rls-a-${suffix}@example.com`;
  userBEmail = `stocklab-rls-b-${suffix}@example.com`;
  const createdA = await admin.auth.admin.createUser({ email: userAEmail, password, email_confirm: true });
  assert.ifError(createdA.error);
  userAId = createdA.data.user.id;
  const createdB = await admin.auth.admin.createUser({ email: userBEmail, password, email_confirm: true });
  assert.ifError(createdB.error);
  userBId = createdB.data.user.id;
  const signedA = await userA.auth.signInWithPassword({ email: userAEmail, password });
  assert.ifError(signedA.error);
  const signedB = await userB.auth.signInWithPassword({ email: userBEmail, password });
  assert.ifError(signedB.error);
  userAClient = userA;
  userBClient = userB;
});

after(async () => {
  await Promise.all([
    userA?.auth.signOut(),
    userB?.auth.signOut(),
  ]);
  if (admin) {
    if (userAId) await admin.auth.admin.deleteUser(userAId);
    if (userBId) await admin.auth.admin.deleteUser(userBId);
  }
});

test("integration prerequisites are explicitly configured", { skip: configured ? false : "Set SUPABASE_TEST_URL, SUPABASE_TEST_PUBLISHABLE_KEY and SUPABASE_TEST_SECRET_KEY to run live RLS tests." }, () => {
  assert.ok(configured);
});


test("authenticated inserts derive ownership and reject client-supplied user IDs", { skip: configured ? false : "Live Supabase credentials are not configured." }, async () => {
  assert.ok(userAClient && userBClient && userAId && userBId);

  const createdList = await userAClient.from("watchlists")
    .insert({ name: `A private list ${randomUUID().slice(0, 8)}` })
    .select("id,user_id,name").single();
  assert.ifError(createdList.error);
  assert.equal(createdList.data.user_id, userAId);

  const hiddenList = await userBClient.from("watchlists")
    .select("id").eq("id", createdList.data.id);
  assert.ifError(hiddenList.error);
  assert.deepEqual(hiddenList.data, []);

  const createdPortfolio = await userAClient.from("portfolios")
    .insert({ name: `A test portfolio ${randomUUID().slice(0, 8)}`, initial_capital: "250000.25" })
    .select("id,user_id,initial_capital").single();
  assert.ifError(createdPortfolio.error);
  assert.equal(createdPortfolio.data.user_id, userAId);
  assert.equal(Number(createdPortfolio.data.initial_capital), 250000.25);

  const hiddenPortfolio = await userBClient.from("portfolios")
    .select("id").eq("id", createdPortfolio.data.id);
  assert.ifError(hiddenPortfolio.error);
  assert.deepEqual(hiddenPortfolio.data, []);

  const spoofedList = await userBClient.from("watchlists")
    .insert({ name: "Spoofed owner", user_id: userAId }).select();
  assert.ok(spoofedList.error, "Client must not be allowed to supply user_id");

  const spoofedPortfolio = await userBClient.from("portfolios")
    .insert({ name: "Spoofed portfolio", initial_capital: "100000", user_id: userAId }).select();
  assert.ok(spoofedPortfolio.error, "Client must not be allowed to supply user_id");
});

test("two authenticated users cannot read or mutate each other's workspace", { skip: configured ? false : "Live Supabase credentials are not configured." }, async () => {
  assert.ok(userAClient && userBClient && userAId && userBId);

  const profileA = await userAClient.from("profiles").select("id,display_name,role").eq("id", userAId).single();
  assert.ifError(profileA.error);
  assert.equal(profileA.data.id, userAId);
  assert.equal(profileA.data.role, "USER");

  const profileReadByB = await userBClient.from("profiles").select("id").eq("id", userAId);
  assert.ifError(profileReadByB.error);
  assert.deepEqual(profileReadByB.data, []);

  const profileUpdateByB = await userBClient.from("profiles").update({ display_name: "Unauthorized edit" }).eq("id", userAId).select();
  assert.ifError(profileUpdateByB.error);
  assert.deepEqual(profileUpdateByB.data, []);

  const listA = await userAClient.from("watchlists").select("id,name,is_default").eq("user_id", userAId).single();
  assert.ifError(listA.error);
  const listReadByB = await userBClient.from("watchlists").select("id").eq("id", listA.data.id);
  assert.ifError(listReadByB.error);
  assert.deepEqual(listReadByB.data, []);

  const listUpdateByB = await userBClient.from("watchlists").update({ name: "Hijacked" }).eq("id", listA.data.id).select();
  assert.ifError(listUpdateByB.error);
  assert.deepEqual(listUpdateByB.data, []);
  const listDeleteByB = await userBClient.from("watchlists").delete().eq("id", listA.data.id).select();
  assert.ifError(listDeleteByB.error);
  assert.deepEqual(listDeleteByB.data, []);

  const ownItem = await userAClient.from("watchlist_items")
    .insert({ watchlist_id: listA.data.id, symbol: `RLSA${randomUUID().slice(0, 8).toUpperCase()}`, exchange: "NSE" })
    .select("id,symbol,watchlist_id").single();
  assert.ifError(ownItem.error);
  const itemReadByB = await userBClient.from("watchlist_items").select("id").eq("id", ownItem.data.id);
  assert.ifError(itemReadByB.error);
  assert.deepEqual(itemReadByB.data, []);
  const itemUpdateByB = await userBClient.from("watchlist_items").update({ symbol: "HACKED" }).eq("id", ownItem.data.id).select();
  assert.ifError(itemUpdateByB.error);
  assert.deepEqual(itemUpdateByB.data, []);
  const itemDeleteByB = await userBClient.from("watchlist_items").delete().eq("id", ownItem.data.id).select();
  assert.ifError(itemDeleteByB.error);
  assert.deepEqual(itemDeleteByB.data, []);

  const crossOwnerItem = await userBClient.from("watchlist_items")
    .insert({ watchlist_id: listA.data.id, symbol: "RLSBLOCKTEST", exchange: "NSE" }).select();
  assert.ok(crossOwnerItem.error, "User B must not add an item to User A's watchlist");

  const portfolioA = await userAClient.from("portfolios").select("id,name,user_id").eq("user_id", userAId).single();
  assert.ifError(portfolioA.error);
  const portfolioReadByB = await userBClient.from("portfolios").select("id").eq("id", portfolioA.data.id);
  assert.ifError(portfolioReadByB.error);
  assert.deepEqual(portfolioReadByB.data, []);
  const portfolioUpdateByB = await userBClient.from("portfolios").update({ name: "Hijacked" }).eq("id", portfolioA.data.id).select();
  assert.ifError(portfolioUpdateByB.error);
  assert.deepEqual(portfolioUpdateByB.data, []);
  const portfolioDeleteByB = await userBClient.from("portfolios").delete().eq("id", portfolioA.data.id).select();
  assert.ifError(portfolioDeleteByB.error);
  assert.deepEqual(portfolioDeleteByB.data, []);

  const ownListB = await userBClient.from("watchlists").select("id").eq("user_id", userBId);
  assert.ifError(ownListB.error);
  assert.ok(ownListB.data.length >= 1, "User B retains their own default watchlist");
});
