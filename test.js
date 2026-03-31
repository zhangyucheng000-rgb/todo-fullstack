// Integration test for the Todo API
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'test.db');

// Clean up test db
if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

const PORT = 3099;
const BASE = `http://localhost:${PORT}/api`;

// Start server
const server = spawn('node', ['server/index.js'], {
  cwd: __dirname,
  env: { ...process.env, PORT: String(PORT), DB_PATH },
  stdio: ['pipe', 'pipe', 'pipe'],
});

let output = '';
server.stdout.on('data', (d) => (output += d.toString()));
server.stderr.on('data', (d) => (output += d.toString()));

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    console.log(`  ✓ ${msg}`);
    passed++;
  } else {
    console.log(`  ✗ ${msg}`);
    failed++;
  }
}

async function runTests() {
  // Wait for server
  await sleep(1500);

  console.log('\n=== Health Check ===');
  const health = await request('/health');
  assert(health.status === 200, 'Health endpoint returns 200');

  console.log('\n=== Auth: Register ===');
  const reg = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username: 'testuser', password: 'password123' }),
  });
  assert(reg.status === 201, 'Register returns 201');
  assert(reg.data.token, 'Register returns token');
  assert(reg.data.user.username === 'testuser', 'Register returns username');

  console.log('\n=== Auth: Duplicate Register ===');
  const dup = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username: 'testuser', password: 'password123' }),
  });
  assert(dup.status === 409, 'Duplicate register returns 409');

  console.log('\n=== Auth: Login ===');
  const login = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'testuser', password: 'password123' }),
  });
  assert(login.status === 200, 'Login returns 200');
  assert(login.data.token, 'Login returns token');

  const token = login.data.token;
  const authHeaders = { Authorization: `Bearer ${token}` };

  console.log('\n=== Auth: Wrong Password ===');
  const wrongPw = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'testuser', password: 'wrong' }),
  });
  assert(wrongPw.status === 401, 'Wrong password returns 401');

  console.log('\n=== Todos: Unauthorized ===');
  const unauth = await request('/todos');
  assert(unauth.status === 401, 'Unauthorized request returns 401');

  console.log('\n=== Todos: Create ===');
  const t1 = await request('/todos', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Buy groceries', description: 'Milk, eggs, bread' }),
  });
  assert(t1.status === 201, 'Create todo returns 201');
  assert(t1.data.title === 'Buy groceries', 'Todo title matches');
  const todoId = t1.data.id;

  const t2 = await request('/todos', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Read a book' }),
  });
  assert(t2.status === 201, 'Create second todo');

  console.log('\n=== Todos: List ===');
  const list = await request('/todos', { headers: authHeaders });
  assert(list.status === 200, 'List todos returns 200');
  assert(list.data.length === 2, 'List returns 2 todos');

  console.log('\n=== Todos: Update (toggle complete) ===');
  const updated = await request(`/todos/${todoId}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ completed: true }),
  });
  assert(updated.status === 200, 'Update returns 200');
  assert(updated.data.completed === 1, 'Todo is now completed');

  console.log('\n=== Todos: Update (edit title) ===');
  const edited = await request(`/todos/${todoId}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Buy groceries (updated)' }),
  });
  assert(edited.data.title === 'Buy groceries (updated)', 'Title updated');

  console.log('\n=== Todos: Delete ===');
  const del = await request(`/todos/${todoId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });
  assert(del.status === 200, 'Delete returns 200');

  const afterDel = await request('/todos', { headers: authHeaders });
  assert(afterDel.data.length === 1, 'Only 1 todo remains');

  console.log('\n=== Todos: Sort ===');
  await sleep(1100); // ensure different timestamp
  await request('/todos', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ title: 'Third task' }),
  });
  const asc = await request('/todos?sort=asc', { headers: authHeaders });
  assert(asc.data[0].title === 'Read a book', 'ASC sort: oldest first');

  const desc = await request('/todos?sort=desc', { headers: authHeaders });
  assert(desc.data[0].title === 'Third task', 'DESC sort: newest first');

  // Summary
  console.log(`\n${'='.repeat(40)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log(`${'='.repeat(40)}\n`);

  // Cleanup
  server.kill();
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Test error:', err);
  server.kill();
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
  process.exit(1);
});
