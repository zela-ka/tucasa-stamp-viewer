export function registrationAvailable(open: boolean, count: number, capacity: number | null) {
  return open && (capacity === null || count < capacity);
}
export function summitDatesValid(start: string, end: string) { return !end || end >= start; }
