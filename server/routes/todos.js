import { Router } from 'express';
import { getDb } from '../db.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();
router.use(authMiddleware);

// 获取所有 Todo（按日期排序）
router.get('/', (req, res) => {
  const db = getDb();
  const { sort = 'desc', completed } = req.query;
  const order = sort === 'asc' ? 'ASC' : 'DESC';

  let query = 'SELECT * FROM todos WHERE user_id = ?';
  const params = [req.user.id];

  if (completed !== undefined) {
    query += ' AND completed = ?';
    params.push(completed === 'true' ? 1 : 0);
  }

  query += ` ORDER BY created_at ${order}`;
  const todos = db.prepare(query).all(...params);
  res.json(todos);
});

// 创建 Todo
router.post('/', (req, res) => {
  const db = getDb();
  const { title, description = '' } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: '标题不能为空' });
  }

  const result = db.prepare(
    'INSERT INTO todos (user_id, title, description) VALUES (?, ?, ?)'
  ).run(req.user.id, title.trim(), description.trim());

  const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(todo);
});

// 更新 Todo
router.put('/:id', (req, res) => {
  const db = getDb();
  const todo = db.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!todo) {
    return res.status(404).json({ error: 'Todo 不存在' });
  }

  const { title, description, completed } = req.body;
  const updates = {
    title: title !== undefined ? title.trim() : todo.title,
    description: description !== undefined ? description.trim() : todo.description,
    completed: completed !== undefined ? (completed ? 1 : 0) : todo.completed,
  };

  db.prepare(
    'UPDATE todos SET title = ?, description = ?, completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(updates.title, updates.description, updates.completed, req.params.id);

  const updated = db.prepare('SELECT * FROM todos WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// 删除 Todo
router.delete('/:id', (req, res) => {
  const db = getDb();
  const todo = db.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!todo) {
    return res.status(404).json({ error: 'Todo 不存在' });
  }

  db.prepare('DELETE FROM todos WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

export default router;
