import path from 'path';

const DEV_FALLBACK_SECRET = 'newguard_local_dev_only_secret_set_env';

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return DEV_FALLBACK_SECRET;
};

export const getUploadDir = () =>
  path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));

export default {
  getJwtSecret,
  getUploadDir,
};
