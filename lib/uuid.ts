/**
 * Whether a value is a UUID, the shape of every booking id in this site's database.
 *
 * Checked before an id that came from outside (a checkout page's own booking) is looked up: Postgres refuses to
 * compare a uuid column with text that is not one, which would read as a database error.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}
