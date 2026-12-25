import path from 'path';
import { fileURLToPath } from 'url';

// 服务端代码位于 <项目根>/server/，项目根即其上一级。
export const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(SERVER_DIR, '..');
