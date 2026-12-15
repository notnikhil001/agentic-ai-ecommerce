import path from 'path';
import fs from 'fs';
import ExcelJS from 'exceljs';

async function generateSamples() {
  const sampleDir = path.resolve(__dirname, '../../../sample-data');
  fs.mkdirSync(sampleDir, { recursive: true });

  // 1. Sample Inventory (directly uploadable through the app's Excel Import page)
  const inventoryRows = [
    {
      name: 'Veloce Marathon Carbon X',
      sku: 'VEL-FTW-101',
      brand: 'Veloce Athletics',
      category: 'Footwear',
      description: 'Race-day carbon fiber marathon shoe with ultralight mesh.',
      price: 8999,
      costPrice: 3900,
      availableQuantity: 35,
      reorderLevel: 10,
      status: 'ACTIVE',
    },
    {
      name: 'Veloce Tempo Knit Slip-On',
      sku: 'VEL-FTW-102',
      brand: 'Veloce Athletics',
      category: 'Footwear',
      description: 'Everyday recovery slip-on sneaker with cushioned EVA sole.',
      price: 3499,
      costPrice: 1400,
      availableQuantity: 52,
      reorderLevel: 15,
      status: 'ACTIVE',
    },
    {
      name: 'AeroVent Half-Zip Pullover',
      sku: 'VEL-APP-101',
      brand: 'Veloce Athletics',
      category: 'Apparel',
      description: 'Breathable thermal layer for early morning runs.',
      price: 2699,
      costPrice: 1050,
      availableQuantity: 28,
      reorderLevel: 10,
      status: 'ACTIVE',
    },
    {
      name: 'Veloce Seamless Studio Leggings',
      sku: 'VEL-APP-102',
      brand: 'Veloce Athletics',
      category: 'Apparel',
      description: 'High-waisted compressive training tights with side pocket.',
      price: 2199,
      costPrice: 820,
      availableQuantity: 9,
      reorderLevel: 12,
      status: 'ACTIVE',
    },
    {
      name: 'ProTrack GPS Armband',
      sku: 'VEL-ACC-101',
      brand: 'Veloce Athletics',
      category: 'Accessories',
      description: 'Sweatproof neoprene smartphone armband for runners.',
      price: 699,
      costPrice: 210,
      availableQuantity: 64,
      reorderLevel: 15,
      status: 'ACTIVE',
    },
    {
      name: 'CoreBalance Foam Roller 45cm',
      sku: 'VEL-EQP-101',
      brand: 'Veloce Athletics',
      category: 'Equipment',
      description: 'High-density EPP muscle recovery foam roller.',
      price: 1299,
      costPrice: 450,
      availableQuantity: 18,
      reorderLevel: 8,
      status: 'ACTIVE',
    },
  ];

  const invWorkbook = new ExcelJS.Workbook();
  const invSheet = invWorkbook.addWorksheet('Inventory');
  invSheet.columns = [
    { header: 'name', key: 'name', width: 32 },
    { header: 'sku', key: 'sku', width: 16 },
    { header: 'brand', key: 'brand', width: 20 },
    { header: 'category', key: 'category', width: 15 },
    { header: 'description', key: 'description', width: 45 },
    { header: 'price', key: 'price', width: 12 },
    { header: 'costPrice', key: 'costPrice', width: 12 },
    { header: 'availableQuantity', key: 'availableQuantity', width: 18 },
    { header: 'reorderLevel', key: 'reorderLevel', width: 15 },
    { header: 'status', key: 'status', width: 12 },
  ];
  invSheet.getRow(1).font = { bold: true };
  inventoryRows.forEach((r) => invSheet.addRow(r));

  await invWorkbook.xlsx.writeFile(path.join(sampleDir, 'sample-inventory.xlsx'));
  await invWorkbook.csv.writeFile(path.join(sampleDir, 'sample-inventory.csv'));

  // 2. Sample Sales
  const salesRows = [
    {
      orderNumber: 'ORD-SAMPLE-001',
      sku: 'VEL-FTW-001',
      productName: 'Veloce Stride Pro Running Shoe',
      quantitySold: 2,
      unitPrice: 6499,
      revenue: 12998,
      orderDate: '2026-12-01',
      channel: 'D2C Web',
      status: 'COMPLETED',
    },
    {
      orderNumber: 'ORD-SAMPLE-002',
      sku: 'VEL-APP-001',
      productName: 'DryFit Momentum Running Tee',
      quantitySold: 4,
      unitPrice: 1499,
      revenue: 5996,
      orderDate: '2026-12-03',
      channel: 'Mobile App',
      status: 'COMPLETED',
    },
    {
      orderNumber: 'ORD-SAMPLE-003',
      sku: 'VEL-FTW-004',
      productName: 'Veloce Court Classic Low',
      quantitySold: 3,
      unitPrice: 4299,
      revenue: 12897,
      orderDate: '2026-12-05',
      channel: 'D2C Web',
      status: 'COMPLETED',
    },
    {
      orderNumber: 'ORD-SAMPLE-004',
      sku: 'VEL-ACC-001',
      productName: 'ProGrip Compression Socks (3-Pack)',
      quantitySold: 10,
      unitPrice: 799,
      revenue: 7990,
      orderDate: '2026-12-08',
      channel: 'Marketplace',
      status: 'COMPLETED',
    },
    {
      orderNumber: 'ORD-SAMPLE-005',
      sku: 'VEL-EQP-001',
      productName: 'Align Pro TPE Yoga Mat 6mm',
      quantitySold: 5,
      unitPrice: 1899,
      revenue: 9495,
      orderDate: '2026-12-10',
      channel: 'B2B Direct',
      status: 'COMPLETED',
    },
  ];

  const salesWorkbook = new ExcelJS.Workbook();
  const salesSheet = salesWorkbook.addWorksheet('Sales');
  salesSheet.columns = [
    { header: 'orderNumber', key: 'orderNumber', width: 18 },
    { header: 'sku', key: 'sku', width: 16 },
    { header: 'productName', key: 'productName', width: 32 },
    { header: 'quantitySold', key: 'quantitySold', width: 14 },
    { header: 'unitPrice', key: 'unitPrice', width: 12 },
    { header: 'revenue', key: 'revenue', width: 12 },
    { header: 'orderDate', key: 'orderDate', width: 14 },
    { header: 'channel', key: 'channel', width: 14 },
    { header: 'status', key: 'status', width: 14 },
  ];
  salesSheet.getRow(1).font = { bold: true };
  salesRows.forEach((r) => salesSheet.addRow(r));

  await salesWorkbook.xlsx.writeFile(path.join(sampleDir, 'sample-sales.xlsx'));
  await salesWorkbook.csv.writeFile(path.join(sampleDir, 'sample-sales.csv'));

  console.log('Generated sample-inventory.xlsx, sample-inventory.csv, sample-sales.xlsx, sample-sales.csv in sample-data/');
}

generateSamples().catch((err) => {
  console.error(err);
  process.exit(1);
});
