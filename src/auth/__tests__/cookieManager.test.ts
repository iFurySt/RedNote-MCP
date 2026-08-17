import fs from 'fs';
import os from 'os';
import path from 'path';
import {Cookie} from 'playwright';
import {CookieManager} from '../cookieManager';

const cookie = {
  name: 'session',
  value: 'secret',
  domain: '.xiaohongshu.com',
  path: '/',
  expires: -1,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax'
} as Cookie;

describe('CookieManager', () => {
  let tempDir: string;
  let cookiePath: string;
  let manager: CookieManager;

  beforeEach(async () => {
    tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rednote-cookies-'));
    cookiePath = path.join(tempDir, 'private', 'cookies.json');
    manager = new CookieManager(cookiePath);
  });

  afterEach(async () => {
    await fs.promises.rm(tempDir, {recursive: true, force: true});
  });

  test('saves cookies atomically with owner-only permissions', async () => {
    await manager.saveCookies([cookie]);

    expect(await manager.loadCookies()).toEqual([cookie]);
    expect((await fs.promises.readdir(path.dirname(cookiePath))).sort()).toEqual([
      'cookies.json'
    ]);

    if (process.platform !== 'win32') {
      const mode = (await fs.promises.stat(cookiePath)).mode & 0o777;
      expect(mode).toBe(0o600);
    }
  });

  test('replaces an existing cookie file without preserving broad permissions', async () => {
    await manager.saveCookies([cookie]);
    if (process.platform !== 'win32') {
      await fs.promises.chmod(cookiePath, 0o644);
    }

    const updatedCookie = {...cookie, value: 'updated'};
    await manager.saveCookies([updatedCookie]);

    expect(await manager.loadCookies()).toEqual([updatedCookie]);
    if (process.platform !== 'win32') {
      const mode = (await fs.promises.stat(cookiePath)).mode & 0o777;
      expect(mode).toBe(0o600);
    }
  });

  test('rejects a cookie file that is not an array', async () => {
    await fs.promises.mkdir(path.dirname(cookiePath), {recursive: true});
    await fs.promises.writeFile(cookiePath, JSON.stringify({cookie}));

    await expect(manager.loadCookies()).rejects.toThrow('expected an array');
  });

  test('clears saved cookies', async () => {
    await manager.saveCookies([cookie]);
    await manager.clearCookies();

    await expect(fs.promises.access(cookiePath)).rejects.toThrow();
    await expect(manager.loadCookies()).resolves.toEqual([]);
  });
});
