import jwt from 'jsonwebtoken';
import { jwtSecret } from '../config/index.js';

export function generateToken(id) {
  return jwt.sign({ id }, jwtSecret, { algorithm: 'HS256', expiresIn: '3d' });
}

export function verifyToken(token) {
  return jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
}
