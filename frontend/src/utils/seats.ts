// "Row 6: 7, 8; Row 7: 3" reads better than a bare seat count. label() is the translated "Row {{row}}: {{seats}}"
export function seatsByRow(seats: { rowNo: number; seatNo: number }[], label: (row: number, list: string) => string) {
  const rows = new Map<number, number[]>()
  for (const s of seats) rows.set(s.rowNo, [...(rows.get(s.rowNo) ?? []), s.seatNo])
  return [...rows.entries()].sort(([a], [b]) => a - b)
    .map(([row, nums]) => label(row, [...nums].sort((x, y) => x - y).join(', ')))
    .join('; ')
}
