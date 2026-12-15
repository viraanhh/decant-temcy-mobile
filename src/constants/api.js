const configuredApiUrl = String(process.env.EXPO_PUBLIC_API_URL || "").trim();

if (!configuredApiUrl) {
  throw new Error("EXPO_PUBLIC_API_URL wajib dikonfigurasi.");
}

if (typeof __DEV__ !== "undefined" && !__DEV__ && !/^https:\/\//i.test(configuredApiUrl)) {
  throw new Error("Production Mobile App wajib menggunakan API URL HTTPS.");
}

export const API_BASE_URL = configuredApiUrl.replace(/\/+$/, "");

// Website melayani /uploads dari root domain, bukan dari prefix API mobile.
export const SERVER_BASE_URL = API_BASE_URL.replace(/\/(?:mobile-api\/)?api$/, "");

function uploadUrl(value, folder) {
  if (!value) return null;
  const upload = value.match(/^(?:https?:\/\/[^/]+)?\/?(?:mobile-api\/)?(uploads\/.+)$/i);
  if (upload) return `${SERVER_BASE_URL}/${upload[1]}`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${SERVER_BASE_URL}/uploads/${folder}/${value}`;
}

export function getProductImageUrl(filename) {
  return uploadUrl(filename, "products");
}

export function getAvatarUrl(filename) {
  return filename === "default-avatar.png" ? null : uploadUrl(filename, "avatars");
}