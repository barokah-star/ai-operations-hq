import test from "node:test";
import assert from "node:assert/strict";
import { handlePrbApi } from "../src/prb-api.js";

const origin="https://admin.example.com";
const env={PRB_ADMIN_PASSWORD:"test-password",PRB_ADMIN_SESSION_SECRET:"x".repeat(48),PRB_ADMIN_ALLOWED_ORIGINS:origin,DB:{}};
const login=()=>handlePrbApi(new Request("https://api.example.workers.dev/api/prb/login",{
  method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},
  body:JSON.stringify({password:"test-password"})
}),env);

test("PRB login refuses unconfigured credentials",async()=>{
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/login",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:"{}"}),{PRB_ADMIN_ALLOWED_ORIGINS:origin});
  assert.equal(response.status,503);
});

test("PRB login rejects a wrong password",async()=>{
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/login",{
    method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({password:"wrong"})
  }),env);
  assert.equal(response.status,401);
});

test("PRB login issues a secure HttpOnly session cookie",async()=>{
  const response=await login();
  assert.equal(response.status,200);
  const cookie=response.headers.get("set-cookie");
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/Secure/);
  assert.match(cookie,/SameSite=Strict/);
  assert.match(cookie,/__Host-prb_session=/);
});

test("PRB API rejects requests without a valid session",async()=>{
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/bootstrap"),env);
  assert.equal(response.status,401);
});

test("PRB API accepts a valid signed session",async()=>{
  const loggedIn=await login();
  const cookie=loggedIn.headers.get("set-cookie").split(";")[0];
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/nope",{headers:{Cookie:cookie}}),env);
  assert.equal(response.status,404);
});

test("PRB API rejects mutation requests from an unapproved origin",async()=>{
  const loggedIn=await login();
  const cookie=loggedIn.headers.get("set-cookie").split(";")[0];
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/settings",{
    method:"POST",headers:{Cookie:cookie,Origin:"https://evil.example","Content-Type":"application/json"},
    body:JSON.stringify({key:"prices",value:{}})
  }),env);
  assert.equal(response.status,403);
});

test("PRB API returns credentialed CORS headers for the allowed origin",async()=>{
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/bootstrap",{
    method:"OPTIONS",headers:{Origin:origin}
  }),env);
  assert.equal(response.status,204);
  assert.equal(response.headers.get("access-control-allow-origin"),origin);
  assert.equal(response.headers.get("access-control-allow-credentials"),"true");
});

test("PRB logout clears the session cookie",async()=>{
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/logout",{
    method:"POST",headers:{Origin:origin}
  }),env);
  assert.equal(response.status,200);
  assert.match(response.headers.get("set-cookie"),/Max-Age=0/);
});

const authenticatedCookie=async()=>{
  const response=await login();
  return response.headers.get("set-cookie").split(";")[0];
};

test("PRB income rejects impossible calendar dates",async()=>{
  const cookie=await authenticatedCookie();
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/income",{
    method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({id:"test",date:"2026-02-31",branch:0,barber:"Rudi",qty:{},prices:{},total:0,cash:0,qris:0})
  }),env);
  assert.equal(response.status,400);
});

test("PRB cash rejects impossible calendar dates",async()=>{
  const cookie=await authenticatedCookie();
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/cash",{
    method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({id:"test",date:"2026-13-01",branch:0,type:"in",amount:1000,note:"Modal"})
  }),env);
  assert.equal(response.status,400);
});

test("PRB settings rejects malformed price structures",async()=>{
  const cookie=await authenticatedCookie();
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/settings",{
    method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({key:"prices",value:{adult:25000}})
  }),env);
  assert.equal(response.status,400);
});

test("PRB settings rejects malformed staff lists",async()=>{
  const cookie=await authenticatedCookie();
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/settings",{
    method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({key:"staff",value:[["Rudi"],"not-an-array",[]]})
  }),env);
  assert.equal(response.status,400);
});

test("PRB date validation rejects impossible calendar dates",async()=>{
  const loggedIn=await login();
  const cookie=loggedIn.headers.get("set-cookie").split(";")[0];
  const response=await handlePrbApi(new Request("https://api.example.workers.dev/api/prb/income",{
    method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":"application/json"},
    body:JSON.stringify({id:"x",date:"2026-02-31",branch:0,barber:"A",qty:{},prices:{},total:1,cash:1,qris:0})
  }),env);
  assert.equal(response.status,400);
});
