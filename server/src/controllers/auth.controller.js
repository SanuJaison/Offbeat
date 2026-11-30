import { User } from '../models/User.js';
import * as authService from '../services/auth.service.js';
import { ApiError } from '../utils/ApiError.js';

export async function register(req, res) {
  const result = await authService.register(req.body, req);
  res.status(201).json({ success: true, data: result });
}

export async function login(req, res) {
  const result = await authService.login(req.body, req);
  res.json({ success: true, data: result });
}

export async function refresh(req, res) {
  const result = await authService.refresh(req.body.refreshToken, req);
  res.json({ success: true, data: result });
}

export async function logout(req, res) {
  await authService.logout(req.body.refreshToken);
  res.status(204).send();
}

export async function me(req, res) {
  // The owner may see their own email; public user endpoints never select it.
  const user = await User.findById(req.user.id).select('+email');
  if (!user) throw ApiError.unauthorized('This account no longer exists');
  res.json({ success: true, data: { user } });
}
