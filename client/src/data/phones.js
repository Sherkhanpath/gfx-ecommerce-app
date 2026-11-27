// Phone brands and recent models (text names only, no logos).
export const PHONES = {
  Apple: [
    "iPhone 17 Pro Max", "iPhone 17 Pro", "iPhone Air", "iPhone 17", "iPhone 16e", "iPhone 16 Pro Max",
    "iPhone 16 Pro", "iPhone 16 Plus", "iPhone 16", "iPhone 15 Pro Max", "iPhone 15 Pro", "iPhone 15 Plus",
    "iPhone 15", "iPhone 14", "iPhone 13",
  ],
  Samsung: [
    "Galaxy S25 Ultra", "Galaxy S25+", "Galaxy S25", "Galaxy S25 FE", "Galaxy S24 Ultra", "Galaxy S24 FE",
    "Galaxy Z Fold6", "Galaxy Z Flip6", "Galaxy A56", "Galaxy A36", "Galaxy A26", "Galaxy M56",
  ],
  OnePlus: [
    "OnePlus 13", "OnePlus 13R", "OnePlus 12", "OnePlus 12R", "OnePlus Nord 5", "OnePlus Nord CE5",
    "OnePlus Nord 4", "OnePlus Nord CE4",
  ],
  Xiaomi: [
    "Xiaomi 15 Ultra", "Xiaomi 15", "Xiaomi 14T Pro", "Xiaomi 14T", "Xiaomi 14 Ultra", "Xiaomi 14",
    "Xiaomi 13T Pro", "Xiaomi 13T",
  ],
  Redmi: [
    "Redmi Note 14 Pro+", "Redmi Note 14 Pro", "Redmi Note 14", "Redmi Note 13 Pro+", "Redmi Note 13 Pro",
    "Redmi Note 13", "Redmi 14C", "Redmi 13C", "Redmi 13", "Redmi A4",
  ],
  Poco: [
    "Poco F7", "Poco F6 Pro", "Poco F6", "Poco X7 Pro", "Poco X7", "Poco X6 Pro", "Poco M7 Pro", "Poco M7", "Poco C75",
  ],
  Vivo: [
    "Vivo X200 Pro", "Vivo X200", "Vivo X200 FE", "Vivo V50", "Vivo V50e", "Vivo V40 Pro", "Vivo V40",
    "Vivo T4 5G", "Vivo T3 5G", "Vivo Y300",
  ],
  iQOO: [
    "iQOO 13", "iQOO 12", "iQOO Neo 10", "iQOO Neo 10R", "iQOO Neo 9 Pro", "iQOO Z10", "iQOO Z9s", "iQOO Z9x",
  ],
  Oppo: [
    "Oppo Find X8 Pro", "Oppo Find X8", "Oppo Reno 13 Pro", "Oppo Reno 13", "Oppo Reno 12 Pro", "Oppo Reno 12",
    "Oppo F29 Pro", "Oppo F27 Pro+", "Oppo A5 Pro", "Oppo K13",
  ],
  Realme: [
    "Realme GT 7 Pro", "Realme GT 7", "Realme 14 Pro+", "Realme 14 Pro", "Realme 14x", "Realme 13 Pro+",
    "Realme 13 Pro", "Realme Narzo 80 Pro", "Realme P3 Pro", "Realme P3x",
  ],
  "Google Pixel": [
    "Google Pixel 10 Pro XL", "Google Pixel 10 Pro", "Google Pixel 10", "Google Pixel 9 Pro XL", "Google Pixel 9 Pro",
    "Google Pixel 9", "Google Pixel 9a", "Google Pixel 8 Pro", "Google Pixel 8", "Google Pixel 8a",
  ],
  Motorola: [
    "Motorola Edge 60 Pro", "Motorola Edge 60 Fusion", "Motorola Edge 50 Pro", "Motorola Edge 50 Fusion",
    "Motorola Razr 60 Ultra", "Motorola Razr 50", "Moto G96", "Moto G85", "Moto G84", "Moto G64",
  ],
  Nothing: [
    "Nothing Phone (3)", "Nothing Phone (3a) Pro", "Nothing Phone (3a)", "Nothing Phone (2a) Plus",
    "Nothing Phone (2a)", "Nothing Phone (2)", "CMF Phone 2 Pro", "CMF Phone 1",
  ],
  Infinix: [
    "Infinix GT 30 Pro", "Infinix GT 20 Pro", "Infinix Note 50x", "Infinix Note 40 Pro", "Infinix Hot 60 Pro",
    "Infinix Hot 50 Pro+", "Infinix Zero 40", "Infinix Smart 9",
  ],
  Tecno: [
    "Tecno Camon 40 Pro", "Tecno Camon 40", "Tecno Camon 30 Premier", "Tecno Camon 30 Pro", "Tecno Spark 30 Pro",
    "Tecno Spark 30", "Tecno Pova 7 Pro", "Tecno Pova 6 Pro", "Tecno Phantom V Fold2",
  ],
};

export const BRANDS = Object.keys(PHONES);

// "Apple iPhone 15" / "Samsung Galaxy S25"; no brand repeat when the model already has it
export function deviceLabel(device) {
  if (!device) return "";
  const first = device.brand.split(" ")[0].toLowerCase();
  return device.model.toLowerCase().includes(first) ? device.model : `${device.brand} ${device.model}`;
}
