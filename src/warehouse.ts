export const columns = [72, 228, 384, 540];
export const rows = [42, 130, 218, 306, 394];
export const entrance = '0:4';
export const nodeId = (column: number, row: number) => `${column}:${row}`;

export const nodes = new Map(
  rows.flatMap((y, row) =>
    columns.map((x, column) => [nodeId(column, row), { x, y }] as const),
  ),
);

export const aisles = rows.flatMap((_, row) =>
  columns.flatMap((__, column) => {
    const from = nodeId(column, row);
    const destinations = [];
    if (column + 1 < columns.length) destinations.push(nodeId(column + 1, row));
    if (row + 1 < rows.length) destinations.push(nodeId(column, row + 1));
    return destinations.map((to) => ({ id: `${from}-${to}`, from, to }));
  }),
);

const shelfProducts = [
  ['USB-C Adapter', 'HDMI Cable', 'Wall Charger'],
  ['Laptop Stand', 'Mouse Pad', 'Cable Organizer'],
  ['Wireless Mouse', 'Webcam Cover', 'Desk Mat'],
  ['Keyboard Wrist Rest', 'Screen Wipes', 'Travel Pouch'],
];

export const shelves = shelfProducts.flatMap((products, row) =>
  products.map((product, column) => ({
    id: `${'ABCD'[row]}${column + 1}`,
    product,
    x: columns[column] + 22,
    y: rows[row] + 18,
    access: nodeId(column + (column === 2 ? 1 : 0), row + 1),
  })),
);

export type OrderItem = { shelfId: string; quantity: number };
export const orders = [
  {
    id: 'PK-1042',
    name: 'Downtown replenishment',
    items: [
      { shelfId: 'D3', quantity: 2 },
      { shelfId: 'A2', quantity: 3 },
      { shelfId: 'C1', quantity: 1 },
      { shelfId: 'B3', quantity: 2 },
      { shelfId: 'D1', quantity: 1 },
    ],
  },
  {
    id: 'PK-1043',
    name: 'Express accessories',
    items: [
      { shelfId: 'A3', quantity: 1 },
      { shelfId: 'D2', quantity: 2 },
      { shelfId: 'B2', quantity: 1 },
    ],
  },
  {
    id: 'PK-1044',
    name: 'Workstation restock',
    items: [
      { shelfId: 'C3', quantity: 2 },
      { shelfId: 'B1', quantity: 3 },
      { shelfId: 'A1', quantity: 1 },
      { shelfId: 'C2', quantity: 2 },
    ],
  },
];
