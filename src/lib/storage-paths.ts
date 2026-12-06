import path from "node:path";

export function getDataDir(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "kora-drive-data");
  }
  return path.join(process.cwd(), "data");
}

export function getUploadDir(): string {
  return path.join(getDataDir(), "uploads");
}
