export type GroupedPickerLegacy = {
  groupingEnabled: boolean;
  mode: 'legacy_list';
};

export type GroupedPickerGrouped = {
  groupingEnabled: true;
  mode: 'grouped';
  group: {
    id: string;
    productId: string;
    label: string;
    primaryVariantId: string | null;
    sellingPrice: number;
    axes: number[];
    sphMin: number;
    sphMax: number;
    cylMin: number;
    cylMax: number;
  };
  sphValues: number[];
  allowedCylBySph: Record<string, number[]>;
  allowedCylBySphByAxis: Record<string, Record<string, number[]>>;
};

export type GroupedPickerDto = GroupedPickerLegacy | GroupedPickerGrouped;

export type ResolveSelectionResult = {
  lensProductPowerId: string | null;
  variantId: string;
  groupId: string;
  sellingPrice: number;
  available: number;
  sph: number;
  cyl: number;
  axis: number | null;
  addition: number | null;
  eye: string | null;
  name: string;
};
