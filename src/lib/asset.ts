/** Resolve a file in /public against the build's base path. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`
