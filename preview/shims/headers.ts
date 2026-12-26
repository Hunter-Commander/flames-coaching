// The browser's own cookies, where the real pages read them from the request.
export const cookies = async () => ({ get: (name: string) => { const v = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`)); return v ? { value: v.slice(name.length + 1) } : undefined; } });
