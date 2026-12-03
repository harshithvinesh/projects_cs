import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from '../../../tests/helpers.js';

describe('tasks (F19 "To do")', () => {
  let app;
  let me;
  let other;
  let client;

  beforeAll(async () => {
    await resetDb();
    app = createApp();
    me = await signup(request, app, 'tasks@example.com');
    other = await signup(request, app, 'tasks-other@example.com');
    client = (await request(app).post('/api/clients').set(me.auth).send({ name: 'Meera S.' })).body.data;
  });
  afterAll(() => prisma.$disconnect());

  const createTask = (body, who = me) => request(app).post('/api/tasks').set(who.auth).send(body);

  it('creates a task, optionally for a client and with a due date', async () => {
    const res = await createTask({ title: 'Send invoice', clientId: client.id, dueDate: '2026-12-04T06:30:00Z' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: 'Send invoice', done: false, doneAt: null, client: { name: 'Meera S.' } });
    expect((await createTask({ title: 'Upload statement' })).status).toBe(201);
  });

  it('rejects an empty title and an unknown done filter', async () => {
    expect((await createTask({ title: '   ' })).status).toBe(400);
    expect((await createTask({})).status).toBe(400);
    expect((await request(app).get('/api/tasks?done=maybe').set(me.auth)).status).toBe(400);
  });

  it('ticking a task sets doneAt; unticking clears it; filters work', async () => {
    const task = (await createTask({ title: 'Prepare deck' })).body.data;
    const done = await request(app).patch(`/api/tasks/${task.id}`).set(me.auth).send({ done: true });
    expect(done.body.data.done).toBe(true);
    expect(done.body.data.doneAt).not.toBeNull();

    const open = await request(app).get('/api/tasks?done=false').set(me.auth);
    expect(open.body.data.every((t) => !t.done)).toBe(true);
    expect(open.body.data.find((t) => t.id === task.id)).toBeUndefined();

    const undone = await request(app).patch(`/api/tasks/${task.id}`).set(me.auth).send({ done: false });
    expect(undone.body.data).toMatchObject({ done: false, doneAt: null });
  });

  it('lists open tasks first, dated before undated', async () => {
    const res = await request(app).get('/api/tasks').set(me.auth);
    const firstDone = res.body.data.findIndex((t) => t.done);
    if (firstDone >= 0) expect(res.body.data.slice(firstDone).every((t) => t.done)).toBe(true);
    const open = res.body.data.filter((t) => !t.done);
    const firstUndated = open.findIndex((t) => !t.dueDate);
    if (firstUndated >= 0) expect(open.slice(firstUndated).every((t) => !t.dueDate)).toBe(true);
  });

  it("another user's task is 404, and they can't attach my client", async () => {
    const task = (await createTask({ title: 'Private' })).body.data;
    expect((await request(app).patch(`/api/tasks/${task.id}`).set(other.auth).send({ done: true })).status).toBe(404);
    expect((await request(app).delete(`/api/tasks/${task.id}`).set(other.auth)).status).toBe(404);
    expect((await createTask({ title: 'Sneaky', clientId: client.id }, other)).status).toBe(404);
    expect((await request(app).get('/api/tasks').set(other.auth)).body.data).toEqual([]);
  });

  it('deleting a client keeps its tasks, without the client', async () => {
    const temp = (await request(app).post('/api/clients').set(me.auth).send({ name: 'Short-term' })).body.data;
    const task = (await createTask({ title: 'Follow up', clientId: temp.id })).body.data;
    await request(app).delete(`/api/clients/${temp.id}`).set(me.auth);
    const after = await prisma.task.findUnique({ where: { id: task.id } });
    expect(after.clientId).toBeNull();
    expect((await request(app).delete(`/api/tasks/${task.id}`).set(me.auth)).status).toBe(204);
  });
});
