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

export interface WebhookDelivery {
  id: string;
  storeId: string;
  event: string;
  payload: Record<string, unknown>;
  success: boolean;
  statusCode: number | null;
  responseBody: string;
  createdAt: string;
}

export interface ExtractedBottle {
  bottleName: string;
  distillery: string;
  style: string;
  proof: string;
  ageStatement: string;
  priceCents: number | null;
}

export interface PublicStoreFeed {
  name: string;
  slug: string;
  city: string;
  state: string;
  updatedAt: string;
  drops: Array<{
    id: string;
    bottleName: string;
    distillery: string;
    style: string;
    proof: string;
    ageStatement: string;
    priceCents: number | null;
    status: DropStatus;
    updatedAt: string;
  }>;
}