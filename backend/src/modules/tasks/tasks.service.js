const prisma = require('../../config/prisma');
const { findOwned } = require('../../lib/common');

// F19 "To do": a deliberately small checklist (title, optional client and due date, done).

const withClient = { client: { select: { id: true, name: true } } };

async function checkClient(userId, clientId) {
  if (clientId) await findOwned(prisma.client, userId, clientId);
}

function listTasks(userId, { done }) {
  return prisma.task.findMany({
    where: { userId, ...(done !== 'all' && { done: done === 'true' }) },
    include: withClient,
    // Open first; soonest due on top, undated after; newest first within that.
    orderBy: [{ done: 'asc' }, { dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
  });
}

async function createTask(userId, data) {
  await checkClient(userId, data.clientId);
  return prisma.task.create({ data: { ...data, userId }, include: withClient });
}

async function updateTask(userId, taskId, { done, ...data }) {
  await findOwned(prisma.task, userId, taskId);
  await checkClient(userId, data.clientId);
  const doneFields = done === undefined ? {} : { done, doneAt: done ? new Date() : null };
  return prisma.task.update({ where: { id: taskId }, data: { ...data, ...doneFields }, include: withClient });
}

async function removeTask(userId, taskId) {
  await findOwned(prisma.task, userId, taskId);
  await prisma.task.delete({ where: { id: taskId } });
}

module.exports = { listTasks, createTask, updateTask, removeTask };
