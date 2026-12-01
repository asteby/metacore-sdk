/**
 * A media query that is safe to write inside a server-rendered `<style>`: anything that could close the rule or the
 * element is rejected (the caller then falls back to its default layout).
 */
export function safeMediaQuery(q: string | undefined): string | undefined {
  return q && !/[{};]/.test(q) && !q.includes('</') ? q : undefined
}
