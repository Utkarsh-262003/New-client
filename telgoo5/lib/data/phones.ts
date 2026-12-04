/**
 * SAMPLE phone catalogue. Prices and stock are illustrative only.
 */

export interface Phone {
  id: string;
  brand: string;
  name: string;
  price: number;
  storage: string;
  condition: "New" | "Renewed";
  esim: boolean;
  fiveG: boolean;
  screen: string;
  camera: string;
  battery: string;
  colors: { name: string; swatch: string }[];
  blurb: string;
  /** Simple silhouette hint for the line drawing. */
  shape: "rounded" | "square" | "pill";
}

export const PHONES: Phone[] = [
  {
    id: "moto-g-5g",
    brand: "Motorola",
    name: "moto g 5G",
    price: 149,
    storage: "128 GB",
    condition: "New",
    esim: true,
    fiveG: true,
    screen: '6.7" 120 Hz',
    camera: "50 MP",
    battery: "5,000 mAh",
    colors: [
      { name: "Forest Gray", swatch: "#3f4a45" },
      { name: "Lavender", swatch: "#b9b2c9" },
    ],
    blurb: "Big battery, big screen, small price.",
    shape: "rounded",
  },
  {
    id: "galaxy-a16",
    brand: "Samsung",
    name: "Galaxy A16 5G",
    price: 179,
    storage: "128 GB",
    condition: "New",
    esim: true,
    fiveG: true,
    screen: '6.7" AMOLED',
    camera: "50 MP",
    battery: "5,000 mAh",
    colors: [
      { name: "Blue Black", swatch: "#1f2833" },
      { name: "Light Green", swatch: "#c9dccb" },
    ],
    blurb: "Six years of software updates.",
    shape: "rounded",
  },
  {
    id: "pixel-9a",
    brand: "Google",
    name: "Pixel 9a",
    price: 449,
    storage: "128 GB",
    condition: "New",
    esim: true,
    fiveG: true,
    screen: '6.3" OLED',
    camera: "48 MP",
    battery: "Up to 30 hrs",
    colors: [
      { name: "Obsidian", swatch: "#202124" },
      { name: "Porcelain", swatch: "#e9e4da" },
    ],
    blurb: "The camera punches well above the price.",
    shape: "pill",
  },
  {
    id: "iphone-15-renewed",
    brand: "Apple",
    name: "iPhone 15 (Renewed)",
    price: 449,
    storage: "128 GB",
    condition: "Renewed",
    esim: true,
    fiveG: true,
    screen: '6.1" OLED',
    camera: "48 MP",
    battery: "Up to 20 hrs video",
    colors: [
      { name: "Black", swatch: "#2b2c2e" },
      { name: "Green", swatch: "#d5e0cf" },
    ],
    blurb: "Inspected, graded A, with a 1-year warranty.",
    shape: "square",
  },
  {
    id: "iphone-16e",
    brand: "Apple",
    name: "iPhone 16e",
    price: 599,
    storage: "128 GB",
    condition: "New",
    esim: true,
    fiveG: true,
    screen: '6.1" OLED',
    camera: "48 MP",
    battery: "Up to 26 hrs video",
    colors: [
      { name: "Black", swatch: "#232426" },
      { name: "White", swatch: "#f2f1ec" },
    ],
    blurb: "eSIM only — set up in minutes, no card to wait for.",
    shape: "square",
  },
  {
    id: "galaxy-s25",
    brand: "Samsung",
    name: "Galaxy S25",
    price: 799,
    storage: "256 GB",
    condition: "New",
    esim: true,
    fiveG: true,
    screen: '6.2" 120 Hz',
    camera: "50 MP",
    battery: "4,000 mAh",
    colors: [
      { name: "Navy", swatch: "#263040" },
      { name: "Icyblue", swatch: "#cfdbe6" },
    ],
    blurb: "Flagship camera in a hand-sized phone.",
    shape: "rounded",
  },
];

export function getPhone(id: string): Phone | undefined {
  return PHONES.find((p) => p.id === id);
}
