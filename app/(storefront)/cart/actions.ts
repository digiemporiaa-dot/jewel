'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ensureSessionToken, getSessionToken } from '@/lib/session';
import { addToCart, updateCartItem, removeCartItem, CartError } from '@/lib/cart';

const addSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

export type CartActionResult = { ok: boolean; error?: string };

export async function addToCartAction(input: { productId: string; variantId: string; quantity?: number }): Promise<CartActionResult> {
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid item' };
  const token = await ensureSessionToken();
  try {
    await addToCart(token, parsed.data.productId, parsed.data.variantId, parsed.data.quantity);
    revalidatePath('/cart');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof CartError ? e.message : 'Could not add to cart' };
  }
}

export async function updateCartItemAction(itemId: string, quantity: number): Promise<CartActionResult> {
  const token = await getSessionToken();
  if (!token) return { ok: false, error: 'Cart not found' };
  try {
    await updateCartItem(token, itemId, quantity);
    revalidatePath('/cart');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof CartError ? e.message : 'Could not update cart' };
  }
}

export async function removeCartItemAction(itemId: string): Promise<CartActionResult> {
  const token = await getSessionToken();
  if (!token) return { ok: true };
  await removeCartItem(token, itemId);
  revalidatePath('/cart');
  return { ok: true };
}

/** What the add-to-bag drawer shows: the bag's pieces and the items total. */
export type CartPreview = {
  lines: { itemId: string; variantId: string | null; name: string; slug: string; variantLabel: string | null; image: string | null; quantity: number; lineTotal: string }[];
  itemCount: number;
  itemsTotal: string;
  freeShippingEligible: boolean;
};

export async function getCartPreviewAction(): Promise<CartPreview> {
  const { getCart } = await import('@/lib/cart');
  const cart = await getCart(await getSessionToken());
  return {
    lines: cart.lines.map((l) => ({
      itemId: l.itemId, variantId: l.variantId, name: l.name, slug: l.slug,
      variantLabel: l.variantLabel, image: l.image, quantity: l.quantity, lineTotal: l.lineTotal,
    })),
    itemCount: cart.itemCount,
    itemsTotal: cart.itemsTotal,
    freeShippingEligible: cart.freeShippingEligible,
  };
}
