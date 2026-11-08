import test from "node:test";
import assert from "node:assert/strict";
import {teamsMeetingUrl} from "../lib/teams-meetings.ts";
import {staffAllowed} from "../lib/staff-permissions.ts";
import {tsLoader} from "./helpers/load-ts.mjs";
import * as security from "../lib/request-security.ts";

const meeting = "https://teams.live.com/meet/123456789?p=testPasscode";

test("personal and business Teams links retain passcodes and meeting context", () => {
  for (const url of [meeting, "https://teams.microsoft.com/meet/123456789?p=abc", "https://teams.cloud.microsoft/meet/123456789?p=abc", "https://teams.microsoft.com/l/meetup-join/19%3ameeting_test%40thread.v2/0?context=%7B%22Tid%22%3A%22test%22%7D"]) {
    assert.equal(teamsMeetingUrl(url), new URL(url).toString());
  }
});

test("meeting URLs reject spoofed hosts, credentials, scripts, generic websites and redirect parameters", () => {
  for (const url of [undefined, "", "https://teams.live.com/", "http://teams.live.com/meet/123", "https://teams.live.com.evil.test/meet/123", "https://teams.live.com@evil.test/meet/123", "https://user:pass@teams.live.com/meet/123", "https://teams.live.com:8443/meet/123", "javascript:alert(1)", "https://teams.live.com/meet/123?redirect=https://evil.test", "https://teams.live.com/meet/123#fragment", "https://teams.live.com/meet/123\n?x=a", "https://meet.jit.si/test"]) {
    assert.equal(teamsMeetingUrl(url), null, String(url));
  }
});

test("operators can read and join meetings, without access to publishing controls", () => {
  for (const path of ["/api/admin/calls", "/api/admin/calls/join"]) {
    assert.equal(staffAllowed("operator", "GET", path), true);
    assert.equal(staffAllowed("operator", "POST", path), false);
    assert.equal(staffAllowed("customer", "GET", path), false);
  }
  assert.equal(staffAllowed("operator", "POST", "/api/owner/calls"), false);
});

function fixture() {
  const state = {owner: true, admin: true, reads: 0, writes: [], meetingUrl: meeting, conflict: false};
  const row = () => ({room_id: "equipo", meeting_url: state.meetingUrl, version: 1, updated_at: "2026-11-08T12:00:00Z"});
  const db = {listTeamCalls: async () => {state.reads++; return [row()];}, findTeamCall: async () => {state.reads++; return row();},
    saveTeamCall: async (...args) => {state.writes.push(args); return state.conflict ? undefined : {...row(), meeting_url: args[1], version: args[2] + 1};}};
  const overrides = {};
  for (const prefix of ["../../../../", "../../../../../"]) {
    overrides[`${prefix}lib/owner-request`] = {ownerRequest: async () => state.owner};
    overrides[`${prefix}lib/admin-auth`] = {isAdminRequest: async () => state.admin};
    overrides[`${prefix}lib/request-security`] = security;
    overrides[`${prefix}db/team-calls`] = db;
  }
  const load = tsLoader(overrides);
  return {state, owner: load("app/api/owner/calls/route.ts"), join: load("app/api/admin/calls/join/route.ts"), list: load("app/api/admin/calls/route.ts")};
}
function saveRequest(url = meeting, extra = {}) {
  return new Request("https://rahy.test/api/owner/calls", {method: "POST", headers: {origin: "https://rahy.test", "Content-Type": "application/json"}, body: JSON.stringify({roomId: "equipo", meetingUrl: url, version: 0, ...extra})});
}

test("only the owner publishes, and invalid links or cross-site requests never write", async () => {
  const {state, owner} = fixture(); state.owner = false;
  assert.equal((await owner.POST(saveRequest())).status, 403);
  state.owner = true;
  assert.equal((await owner.POST(saveRequest("https://evil.test/meet/123"))).status, 400);
  assert.equal((await owner.POST(saveRequest(meeting, {version: -1}))).status, 400);
  assert.equal((await owner.POST(new Request("https://rahy.test/api/owner/calls", {method: "POST", headers: {origin: "https://evil.test"}, body: "{}"}))).status, 403);
  assert.equal(state.writes.length, 0);
});

test("publish, conflict and retiring an access link have explicit results", async () => {
  const {state, owner} = fixture();
  const response = await owner.POST(saveRequest());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).meeting.available, true);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  state.conflict = true;
  assert.equal((await owner.POST(saveRequest())).status, 409);
  state.conflict = false;
  const cleared = await owner.POST(saveRequest("", {version: 1}));
  assert.equal((await cleared.json()).meeting.available, false);
  assert.deepEqual(state.writes.at(-1), ["equipo", "", 1]);
});

test("listing and joining reject unauthenticated requests before consulting meetings", async () => {
  const {state, list, join} = fixture(); state.admin = false;
  assert.equal((await list.GET(new Request("https://rahy.test/api/admin/calls"))).status, 403);
  assert.equal((await join.GET(new Request("https://rahy.test/api/admin/calls/join?sala=equipo"))).status, 403);
  assert.equal(state.reads, 0);
});

test("only owner listings include the editable Teams URL; team listings expose availability", async () => {
  const {state, list} = fixture();
  const request = () => new Request("https://rahy.test/api/admin/calls");
  assert.equal((await (await list.GET(request())).json()).meetings[0].meetingUrl, meeting);
  state.owner = false;
  const data = await (await list.GET(request())).json();
  assert.equal(data.meetings[0].available, true);
  assert.equal(Object.hasOwn(data.meetings[0], "meetingUrl"), false);
});

test("join resolves the current saved meeting and validates it again before redirecting", async () => {
  const {state, join} = fixture();
  const request = () => new Request("https://rahy.test/api/admin/calls/join?sala=equipo");
  const response = await join.GET(request());
  assert.equal(response.status, 303); assert.equal(response.headers.get("location"), meeting);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  for (const invalid of ["", "https://evil.test/meet/123"]) {
    state.meetingUrl = invalid;
    const failed = await join.GET(request());
    assert.equal(failed.status, 404); assert.equal(failed.headers.has("location"), false);
  }
  assert.equal((await join.GET(new Request("https://rahy.test/api/admin/calls/join?sala=unknown"))).status, 400);
});
