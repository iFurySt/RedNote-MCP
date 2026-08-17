import fs from 'fs';
import path from 'path';
import {randomUUID} from 'crypto';
import {Cookie} from 'playwright';
import logger from '../utils/logger';

export class CookieManager {
  private readonly cookiePath: string;

  constructor(cookiePath: string) {
    logger.info(`Initializing CookieManager with path: ${cookiePath}`);
    this.cookiePath = cookiePath;
  }

  async saveCookies(cookies: Cookie[]): Promise<void> {
    logger.info(`Saving ${cookies.length} cookies to ${this.cookiePath}`);
    const dir = path.dirname(this.cookiePath);
    logger.info(`Ensuring cookie directory exists: ${dir}`);
    await fs.promises.mkdir(dir, {recursive: true, mode: 0o700});

    const tempPath = `${this.cookiePath}.${randomUUID()}.tmp`;
    try {
      await fs.promises.writeFile(tempPath, JSON.stringify(cookies, null, 2), {
        encoding: 'utf-8',
        mode: 0o600,
        flag: 'wx'
      });
      await fs.promises.rename(tempPath, this.cookiePath);
      if (process.platform !== 'win32') {
        await fs.promises.chmod(this.cookiePath, 0o600);
      }
      logger.info('Cookies saved successfully');
    } catch (error) {
      await fs.promises.unlink(tempPath).catch(() => undefined);
      throw error;
    }
  }

  async loadCookies(): Promise<Cookie[]> {
    if (!fs.existsSync(this.cookiePath)) {
      logger.info('No cookies file found, returning empty array');
      return [];
    }
    logger.info(`Loading cookies from ${this.cookiePath}`);
    const data = await fs.promises.readFile(this.cookiePath, 'utf-8');
    const cookies = JSON.parse(data);
    if (!Array.isArray(cookies)) {
      throw new Error(`Invalid cookie file at ${this.cookiePath}: expected an array`);
    }
    logger.info(`Loaded ${cookies.length} cookies`);
    return cookies;
  }

  async clearCookies(): Promise<void> {
    if (fs.existsSync(this.cookiePath)) {
      logger.info(`Clearing cookies at ${this.cookiePath}`);
      await fs.promises.unlink(this.cookiePath);
      logger.info('Cookies cleared successfully');
    } else {
      logger.info('No cookies file found to clear');
    }
  }
}
