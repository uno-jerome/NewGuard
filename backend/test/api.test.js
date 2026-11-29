import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

let server;
let baseUrl;
let uploadDir;

let adminToken;
let adminId;
let analystToken;
let analystId;

let tempUserId = null;
let tempUserToken = null;
let tempUserEmail = null;

let createdTrackingId = null;
let createdIncidentId = null;
let createdEvidenceId = null;
let storedFilename = null;

const sampleText = `NewGuard automated test payload ${Date.now()}`;

async function apiJson(urlPath, options = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, options);
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  return { status: res.status, headers: res.headers, data, text };
}

before(async () => {
  process.env.NODE_ENV = 'test';
  await import('dotenv/config');

  const [{ default: connectDB }, { getUploadDir }, { default: app }] = await Promise.all([
    import('../src/config/db.js'),
    import('../src/config/env.js'),
    import('../server.js'),
  ]);

  uploadDir = getUploadDir();
  await connectDB();

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const adminLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@newguard.local', password: 'Admin123!' }),
  });
  assert.equal(adminLogin.status, 200, 'Seeded admin account must log in cleanly (run npm run seed first)');
  assert.equal(adminLogin.data.user.password, undefined);
  adminToken = adminLogin.data.token;
  adminId = adminLogin.data.user.id;

  const analystLogin = await apiJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'analyst@newguard.local', password: 'Analyst123!' }),
  });
  assert.equal(analystLogin.status, 200, 'Seeded analyst account must log in cleanly');
  analystToken = analystLogin.data.token;
  analystId = analystLogin.data.user.id;
});

after(async () => {
  try {
    const db = mongoose.connection.db;
    if (db) {
      if (tempUserId) {
        await db.collection('users').deleteOne({ _id: new mongoose.Types.ObjectId(tempUserId) });
      }
      if (createdEvidenceId) {
        await db.collection('evidencefiles').deleteOne({ _id: new mongoose.Types.ObjectId(createdEvidenceId) });
      }
      if (createdIncidentId) {
        await db.collection('incidents').deleteOne({ _id: new mongoose.Types.ObjectId(createdIncidentId) });
      }
    }
    if (storedFilename && uploadDir) {
      const filePath = path.join(uploadDir, path.basename(storedFilename));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  }
});

describe('NewGuard API Security, RBAC, Forensics & Workflow', () => {
  it('rejects JWT signed with legacy hardcoded fallback secret', async () => {
    const forged = jwt.sign(
      { id: adminId, email: 'admin@newguard.local', role: 'ADMIN', name: 'System Administrator' },
      'supersecretjwtkey_change_in_production',
      { expiresIn: '5m' }
    );
    const res = await apiJson('/api/auth/users', {
      headers: { Authorization: `Bearer ${forged}` },
    });
    assert.equal(res.status, 401);
  });

  it('immediately revokes active JWT after staff deactivation', async () => {
    tempUserEmail = `autotest.${Date.now()}@newguard.local`;
    const reg = await apiJson('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'AutoTest Analyst',
        email: tempUserEmail,
        password: 'TempUser123!',
        role: 'ANALYST',
      }),
    });
    assert.equal(reg.status, 201);
    tempUserId = reg.data.user.id;

    const login = await apiJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: tempUserEmail, password: 'TempUser123!' }),
    });
    assert.equal(login.status, 200);
    tempUserToken = login.data.token;

    const deact = await apiJson(`/api/auth/users/${tempUserId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deact.status, 200);

    const activeJwtRes = await apiJson('/api/incidents', {
      headers: { Authorization: `Bearer ${tempUserToken}` },
    });
    assert.equal(activeJwtRes.status, 401);

    const reLoginRes = await apiJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: tempUserEmail, password: 'TempUser123!' }),
    });
    assert.equal(reLoginRes.status, 401);
  });

  it('returns 400 for disallowed upload extensions and invalid ObjectIds', async () => {
    const badForm = new FormData();
    badForm.set('title', 'Disallowed File');
    badForm.set('category', 'Phishing');
    badForm.set('narrative', 'Upload rejection test');
    badForm.append('files', new Blob(['binary'], { type: 'application/octet-stream' }), 'payload.exe');

    const badUpload = await apiJson('/api/incidents', { method: 'POST', body: badForm });
    assert.equal(badUpload.status, 400);

    const [badUser, badInc, badEv] = await Promise.all([
      apiJson('/api/auth/users/invalid-id', { method: 'DELETE', headers: { Authorization: `Bearer ${adminToken}` } }),
      apiJson('/api/incidents/invalid-id', { headers: { Authorization: `Bearer ${adminToken}` } }),
      apiJson('/api/evidence/invalid-id/verify', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` } }),
    ]);
    assert.equal(badUser.status, 400);
    assert.equal(badInc.status, 400);
    assert.equal(badEv.status, 400);
  });

  it('blocks analyst from admin routes with 403', async () => {
    const [usersRes, regRes, auditRes] = await Promise.all([
      apiJson('/api/auth/users', { headers: { Authorization: `Bearer ${analystToken}` } }),
      apiJson('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
        body: JSON.stringify({ name: 'X', email: 'x@newguard.local', password: 'Password1!' }),
      }),
      apiJson('/api/incidents/audit', { headers: { Authorization: `Bearer ${analystToken}` } }),
    ]);
    assert.equal(usersRes.status, 403);
    assert.equal(regRes.status, 403);
    assert.equal(auditRes.status, 403);
  });

  it('ingests public incident without trusting reportedBy and protects /track privacy', async () => {
    const form = new FormData();
    form.set('title', 'Automated API Test Case');
    form.set('category', 'Other');
    form.set('categoryDetails', 'Simulated Phishing');
    form.set('platform', 'Other');
    form.set('platformDetails', 'Test Channel');
    form.set('estimatedLoss', '500');
    form.set('suspectIdentifiers', 'suspect@example.test');
    form.set('narrative', 'End-to-end automated security verification.');
    form.set('complainantName', 'Hidden Citizen');
    form.set('complainantEmail', 'hidden.citizen@example.com');
    form.set('complainantContact', '+639170000000');
    form.set('reportedBy', adminId);
    form.append('files', new Blob([sampleText], { type: 'text/html' }), 'evidence.txt');

    const createRes = await apiJson('/api/incidents', { method: 'POST', body: form });
    assert.equal(createRes.status, 201);
    createdTrackingId = createRes.data.trackingId;
    assert.match(createdTrackingId, /^CASE-\d{4}-[A-Z0-9]{5}$/);

    const trackRes = await apiJson(`/api/incidents/track/${createdTrackingId}`);
    assert.equal(trackRes.status, 200);
    assert.ok(trackRes.data.incident.updatedAt);
    for (const privateField of ['complainantName', 'complainantEmail', 'complainantContact', 'evidenceFiles', 'assignedTo', 'narrative']) {
      assert.equal(privateField in trackRes.data.incident, false, `Public /track leaked ${privateField}`);
    }

    const adminList = await apiJson(`/api/incidents?trackingId=${createdTrackingId}&limit=1`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminList.status, 200);
    const inc = adminList.data.incidents[0];
    assert.ok(inc);
    assert.equal(inc.reportedBy, null, 'Public intake must ignore spoofed reportedBy');
    createdIncidentId = inc._id;
    createdEvidenceId = inc.evidenceFiles[0]._id;

    const fullInc = await apiJson(`/api/incidents/${createdIncidentId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    storedFilename = fullInc.data.incident.evidenceFiles[0].storedFilename;
  });

  it('enforces IDOR 403 for unassigned analyst across all case and evidence endpoints', async () => {
    const auth = { Authorization: `Bearer ${analystToken}` };
    const jsonAuth = { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` };
    const responses = await Promise.all([
      apiJson(`/api/incidents/${createdIncidentId}`, { headers: auth }),
      apiJson(`/api/incidents/${createdIncidentId}/status`, { method: 'PATCH', headers: jsonAuth, body: JSON.stringify({ status: 'Investigating' }) }),
      apiJson(`/api/incidents/${createdIncidentId}/notes`, { method: 'POST', headers: jsonAuth, body: JSON.stringify({ text: 'Nope' }) }),
      apiJson(`/api/incidents/${createdIncidentId}/dossier`, { headers: auth }),
      apiJson(`/api/incidents/${createdIncidentId}/assign`, { method: 'PATCH', headers: jsonAuth, body: JSON.stringify({ analystId }) }),
      apiJson(`/api/evidence/${createdEvidenceId}/verify`, { method: 'POST', headers: auth }),
      apiJson(`/api/evidence/${createdEvidenceId}/download`, { headers: auth }),
    ]);
    for (const res of responses) {
      assert.equal(res.status, 403);
    }
  });

  it('verifies SHA-256, serves safe inline Content-Type, and gates PDF export until Resolved', async () => {
    const assignRes = await apiJson(`/api/incidents/${createdIncidentId}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ analystId }),
    });
    assert.equal(assignRes.status, 200);

    const gatedPdf = await apiJson(`/api/incidents/${createdIncidentId}/dossier`, {
      headers: { Authorization: `Bearer ${analystToken}` },
    });
    assert.equal(gatedPdf.status, 409);

    const verifyRes = await apiJson(`/api/evidence/${createdEvidenceId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${analystToken}` },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.match, true);
    assert.equal(verifyRes.data.verificationStatus, 'verified');

    const streamRes = await fetch(`${baseUrl}/api/evidence/${createdEvidenceId}/download?disposition=inline`, {
      headers: { Authorization: `Bearer ${analystToken}` },
    });
    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.headers.get('x-content-type-options'), 'nosniff');
    assert.match(streamRes.headers.get('content-type') || '', /^text\/plain/i);
    assert.equal(await streamRes.text(), sampleText);

    const resolveRes = await apiJson(`/api/incidents/${createdIncidentId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
      body: JSON.stringify({ status: 'Resolved' }),
    });
    assert.equal(resolveRes.status, 200);

    const pdfRes = await fetch(`${baseUrl}/api/incidents/${createdIncidentId}/dossier`, {
      headers: { Authorization: `Bearer ${analystToken}` },
    });
    assert.equal(pdfRes.status, 200);
    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.match(pdfRes.headers.get('content-disposition') || '', new RegExp(`NewGuard-Case-Report-${createdTrackingId}\\.pdf`));
  });
});
