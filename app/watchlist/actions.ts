"use server";

import { revalidatePath } from "next/cache";
import {
  addWatchlistItem,
  removeWatchlistItem,
  resolveVendorProducts,
  toggleWatchlistAlert,
  updateWatchlistItem,
  updateWatchlistItemVersion,
  bulkImportWatchlistFromAssetJson,
  type BulkAssetImportSummary,
} from "@/lib/db/repo/watchlist";
import { buildCpe23, type VendorProduct } from "@/lib/nvd/cpeSearch";

export async function searchVendorProductsAction(product: string): Promise<VendorProduct[]> {
  return resolveVendorProducts(product);
}

export async function addTechnologyAction(
  vendorProduct: VendorProduct,
  version: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!version.trim()) return { ok: false, error: "Version is required." };

  try {
    const cpe23 = buildCpe23(vendorProduct.part, vendorProduct.vendor, vendorProduct.product, version.trim());
    await addWatchlistItem(cpe23);
    revalidatePath("/watchlist");
    revalidatePath("/tracked");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export async function removeTechnologyAction(id: number): Promise<void> {
  await removeWatchlistItem(id);
  revalidatePath("/watchlist");
  revalidatePath("/tracked");
}

export async function setAlertEnabledAction(id: number, enabled: boolean): Promise<void> {
  await toggleWatchlistAlert(id, enabled);
  revalidatePath("/watchlist");
}

/**
 * Edits an existing entry. Pass a `vendorProduct` to change the technology
 * itself (as picked from the same search flow as "+ Add Technology");
 * pass `null` to keep the entry's current vendor/product and only change
 * the version.
 */
export async function editTechnologyAction(
  id: number,
  vendorProduct: VendorProduct | null,
  version: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!version.trim()) return { ok: false, error: "Version is required." };
  try {
    if (vendorProduct) {
      const cpe23 = buildCpe23(vendorProduct.part, vendorProduct.vendor, vendorProduct.product, version.trim());
      await updateWatchlistItem(id, cpe23);
    } else {
      await updateWatchlistItemVersion(id, version.trim());
    }
    revalidatePath("/watchlist");
    revalidatePath("/tracked");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export async function bulkImportWatchlistAction(
  jsonText: string,
): Promise<{ ok: boolean; summary?: BulkAssetImportSummary; error?: string }> {
  let result: BulkAssetImportSummary;
  try {
    result = await bulkImportWatchlistFromAssetJson(jsonText);
  } catch (err) {
    return { ok: false, error: String(err) };
  }
  if (result.added > 0) {
    revalidatePath("/watchlist");
    revalidatePath("/tracked");
  }
  return { ok: true, summary: result };
}
