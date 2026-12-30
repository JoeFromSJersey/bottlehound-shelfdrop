export type DropStatus = 'in_stock' | 'low_stock' | 'sold_out';

export interface Drop {
  id: string;
  storeId: string;
  bottleName: string;
  distillery: string;
  style: string;
  proof: string;
  ageStatement: string;
  priceCents: number | null;
  status: DropStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  hours: string;
  accentColor: string;
  webhookUrl: string | null;
  webhookSecret: string | null;
  isDemo: boolean;
  updatedAt: string;
}

export interface ExtractedBottle {
  bottleName: string;
  distillery: string;
  style: string;
  proof: string;
  ageStatement: string;
  priceCents: number | null;
}